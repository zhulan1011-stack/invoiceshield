import { assessAll } from "./risk-engine.js";
import { SEEDED_INVOICES } from "./seeded.js";

for (const [inv, a] of SEEDED_INVOICES.map((i, idx) => [i, assessAll(SEEDED_INVOICES)[idx]] as const)) {
  console.log(
    `${inv.id}  ${inv.payerName} -> ${inv.supplierName}  $${inv.amountUsd.toLocaleString()}` +
      `\n  score=${a.score}  verdict=${a.verdict}  advance=${Math.round(a.terms.advanceRate * 100)}%` +
      `  fee=${a.terms.feeBps}bps  lock=${a.terms.lockDays}d  upfront=${a.terms.upfrontPct}%  tranches=${a.terms.tranches}` +
      `\n  top factors: ${a.reasons.join(" | ")}\n`,
  );
}
