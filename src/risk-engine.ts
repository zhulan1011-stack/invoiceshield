import type {
  EscrowTerms,
  FactorScore,
  InvoiceInput,
  RiskAssessment,
  Verdict,
} from "./types.js";

/**
 * InvoiceShield risk engine.
 *
 * Deterministic, explainable scoring (0..100, higher = safer). Every point
 * is attributed to a named factor so a supplier/payer can see *why* a
 * verdict was reached — no black box. Hard gates (duplicate financing,
 * recent default, extreme dispute rate) override the numeric score.
 *
 * Verdicts:
 *  ACCEPT  (>=75) fund into escrow at a high advance rate
 *  HAIRCUT (55-74) fund, but advance less / charge more / lock longer
 *  CONVERT (40-54) do not fund as-is; convert terms: payer upfront share,
 *                  split into tranches, shorter effective tenor
 *  REJECT  (<40 or hard gate) do not fund
 */

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

function hardGate(inv: InvoiceInput): string | undefined {
  if (inv.duplicateFlag)
    return "Duplicate invoice hash already financed — double-financing risk.";
  if (inv.payer.defaults > 0 && inv.payer.onTimeRate < 0.6)
    return "Payer has a recorded default and poor on-time history.";
  if (
    inv.payer.invoicesPaid >= 5 &&
    inv.payer.disputes / inv.payer.invoicesPaid > 0.3
  )
    return "Dispute rate above 30% of paid invoices.";
  if (!inv.payer.kycVerified && inv.amountUsd > 25_000)
    return "Unverified payer above the $25,000 unverified limit.";
  if (inv.amountUsd <= 0) return "Invoice amount must be positive.";
  return undefined;
}

export function assessInvoice(inv: InvoiceInput): RiskAssessment {
  const p = inv.payer;
  const factors: FactorScore[] = [];
  const add = (factor: string, points: number, max: number, note: string) =>
    factors.push({ factor, points: round2(clamp(points, 0, max)), maxPoints: max, note });

  // Payment behaviour — the strongest signal (30 pts)
  add("On-time payment rate", p.onTimeRate * 30, 30,
    `${Math.round(p.onTimeRate * 100)}% of ${p.invoicesPaid} invoices paid on time`);
  // Delay severity (10)
  add("Average delay", 10 * clamp(1 - p.avgDelayDays / 45, 0, 1), 10,
    `Pays on average ${p.avgDelayDays}d late`);
  // Track record depth (10)
  add("Track record depth", 10 * clamp(Math.log10(p.invoicesPaid + 1) / 2, 0, 1), 10,
    `${p.invoicesPaid} invoices paid historically`);
  // Disputes / defaults (10)
  const disputeRate = p.invoicesPaid > 0 ? p.disputes / p.invoicesPaid : 0;
  add("Disputes & defaults",
    10 * clamp(1 - disputeRate * 3 - p.defaults * 0.4, 0, 1), 10,
    `${p.disputes} disputes, ${p.defaults} defaults`);
  // Account / relationship age (8)
  add("Account age", 8 * clamp(p.accountAgeDays / 730, 0, 1), 8,
    `Payer account ${p.accountAgeDays}d old`);
  // Ticket-size anomaly (10): invoice far above payer's norm is a fraud flag
  const ticketRatio = p.avgTicket > 0 ? inv.amountUsd / p.avgTicket : 1;
  add("Ticket-size fit",
    ticketRatio <= 1.5 ? 10 : 10 * clamp(1 - (ticketRatio - 1.5) / 3.5, 0, 1), 10,
    `Invoice is ${ticketRatio.toFixed(1)}x payer's average ticket`);
  // Concentration (7)
  add("Payer concentration", 7 * clamp(1 - inv.payerConcentration, 0, 1), 7,
    `${Math.round(inv.payerConcentration * 100)}% of supplier revenue from this payer`);
  // Tenor (5): longer due dates carry more risk
  add("Tenor", 5 * clamp(1 - Math.max(0, inv.dueInDays - 30) / 90, 0, 1), 5,
    `Due in ${inv.dueInDays} days`);
  // KYC + jurisdiction (5)
  add("KYC & jurisdiction",
    (p.kycVerified ? 3 : 0) + [2, 1, 0][p.countryRiskTier], 5,
    `${p.kycVerified ? "KYC verified" : "KYC not verified"}, country tier ${p.countryRiskTier}`);
  // Horizon on-chain signals (5) — optional enrichment
  if (inv.horizon) {
    const h = inv.horizon;
    let pts = 0;
    if (h.accountExists) pts += 1.5;
    if ((h.observedAgeDays ?? 0) >= 180) pts += 1;
    if ((h.paymentsLast90d ?? 0) >= 6) pts += 1;
    if ((h.balanceUsd ?? 0) >= inv.amountUsd * 0.25) pts += 1;
    if ((h.trustlineCount ?? 0) >= 1) pts += 0.5;
    add("Horizon on-chain signals", pts, 5,
      h.accountExists
        ? `Account live, ${h.paymentsLast90d ?? 0} payments/90d, ~$${Math.round(h.balanceUsd ?? 0)} balance`
        : "No Stellar account found for payer");
  } else {
    add("Horizon on-chain signals", 2.5, 5, "No Horizon data supplied — neutral");
  }

  const score = round2(factors.reduce((s, f) => s + f.points, 0));
  const gate = hardGate(inv);

  let verdict: Verdict;
  if (gate) verdict = "REJECT";
  else if (score >= 75) verdict = "ACCEPT";
  else if (score >= 55) verdict = "HAIRCUT";
  else if (score >= 40) verdict = "CONVERT";
  else verdict = "REJECT";

  const reasons = [...factors]
    .sort((a, b) => a.points / a.maxPoints - b.points / b.maxPoints)
    .slice(0, 3)
    .map((f) => `${f.factor}: ${f.note} (${f.points}/${f.maxPoints})`);
  if (gate) reasons.unshift(`Hard gate: ${gate}`);

  return {
    invoiceId: inv.id,
    score,
    verdict,
    hardGate: gate,
    factors,
    reasons,
    terms: termsFor(verdict, score, inv),
  };
}

function termsFor(verdict: Verdict, score: number, inv: InvoiceInput): EscrowTerms {
  const base = {
    mode: "claimable-balance" as const,
    beneficiaryClaimAfterDays: inv.dueInDays,
    funderReclaimAfterDays: inv.dueInDays + 30,
  };
  switch (verdict) {
    case "ACCEPT": {
      const advanceRate = round2(clamp(0.88 + (score - 75) / 250, 0.88, 0.96));
      return { ...base, advanceRate, haircutPct: round2((1 - advanceRate) * 100),
        feeBps: 60, lockDays: inv.dueInDays, upfrontPct: 0, tranches: 1 };
    }
    case "HAIRCUT": {
      const advanceRate = round2(clamp(0.62 + (score - 55) / 100, 0.62, 0.8));
      return { ...base, advanceRate, haircutPct: round2((1 - advanceRate) * 100),
        feeBps: 160, lockDays: inv.dueInDays + 7, upfrontPct: 0, tranches: 1,
        beneficiaryClaimAfterDays: inv.dueInDays + 7,
        funderReclaimAfterDays: inv.dueInDays + 45 };
    }
    case "CONVERT":
      // Convert the deal instead of declining outright: payer proves
      // commitment with an upfront share, remainder escrows in tranches.
      return { ...base, advanceRate: 0.5, haircutPct: 50, feeBps: 260,
        lockDays: Math.min(inv.dueInDays, 45), upfrontPct: 30, tranches: 3,
        beneficiaryClaimAfterDays: Math.min(inv.dueInDays, 45),
        funderReclaimAfterDays: Math.min(inv.dueInDays, 45) + 30 };
    case "REJECT":
      return { ...base, mode: "none", advanceRate: 0, haircutPct: 100,
        feeBps: 0, lockDays: 0, upfrontPct: 0, tranches: 0,
        beneficiaryClaimAfterDays: 0, funderReclaimAfterDays: 0 };
  }
}

export function assessAll(invoices: InvoiceInput[]): RiskAssessment[] {
  return invoices.map(assessInvoice);
}
