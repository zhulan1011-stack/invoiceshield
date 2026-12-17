import test from "node:test";
import assert from "node:assert/strict";
import { assessInvoice, assessAll } from "../dist/risk-engine.js";
import { SEEDED_INVOICES } from "../dist/seeded.js";
import { planEscrow } from "../dist/escrow.js";
import { summarizeHorizon } from "../dist/horizon.js";
import { readFileSync } from "node:fs";

test("seeded demo yields all four verdicts in order", () => {
  assert.deepEqual(assessAll(SEEDED_INVOICES).map((a) => a.verdict),
    ["ACCEPT", "HAIRCUT", "CONVERT", "REJECT"]);
});

test("scores are bounded and factors sum to score", () => {
  for (const a of assessAll(SEEDED_INVOICES)) {
    assert.ok(a.score >= 0 && a.score <= 100, `score ${a.score}`);
    const sum = a.factors.reduce((s, f) => s + f.points, 0);
    assert.ok(Math.abs(sum - a.score) < 0.05);
    assert.equal(a.factors.reduce((s, f) => s + f.maxPoints, 0), 100);
  }
});

test("duplicate invoice is hard-gated to REJECT even if payer is perfect", () => {
  const inv = structuredClone(SEEDED_INVOICES[0]);
  inv.duplicateFlag = true;
  const a = assessInvoice(inv);
  assert.equal(a.verdict, "REJECT");
  assert.match(a.hardGate, /Duplicate/);
  assert.equal(a.terms.mode, "none");
});

test("unverified payer above limit is hard-gated", () => {
  const inv = structuredClone(SEEDED_INVOICES[0]);
  inv.payer.kycVerified = false;
  inv.amountUsd = 30_000;
  assert.equal(assessInvoice(inv).verdict, "REJECT");
});

test("terms tighten as verdict worsens", () => {
  const [accept, haircut, convert] = assessAll(SEEDED_INVOICES);
  assert.ok(accept.terms.advanceRate > haircut.terms.advanceRate);
  assert.ok(haircut.terms.advanceRate > convert.terms.advanceRate);
  assert.ok(convert.terms.upfrontPct > 0 && convert.terms.tranches > 1);
  assert.ok(accept.terms.feeBps < haircut.terms.feeBps);
});

test("escrow plan: advance amount, claim before reclaim, REJECT throws", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  const a = assessInvoice(SEEDED_INVOICES[0]);
  const plan = planEscrow(a, SEEDED_INVOICES[0].amountUsd, "GF", "GB", now);
  assert.equal(Number(plan.amount),
    Math.round(SEEDED_INVOICES[0].amountUsd * a.terms.advanceRate * 1e7) / 1e7);
  assert.ok(Date.parse(plan.beneficiaryClaimAfter) < Date.parse(plan.funderReclaimAfter));
  assert.throws(() => planEscrow(assessInvoice(SEEDED_INVOICES[3]), 100, "GF", "GB", now),
    /REJECT/);
});

test("horizon summariser: missing account, USDC balance, payment recency", () => {
  assert.deepEqual(summarizeHorizon(null), { accountExists: false });
  const now = new Date("2026-12-15T00:00:00Z");
  const s = summarizeHorizon(
    { balances: [
      { asset_type: "native", balance: "5000" },
      { asset_type: "credit_alphanum4", asset_code: "USDC", balance: "1234.5" },
    ], sequence: "9" },
    [{ created_at: "2026-01-01T00:00:00Z" }, { created_at: "2026-12-01T00:00:00Z" }],
    now,
  );
  assert.equal(s.accountExists, true);
  assert.equal(s.balanceUsd, 1234.5);
  assert.equal(s.trustlineCount, 1);
  assert.equal(s.paymentsLast90d, 1);
  assert.ok(s.observedAgeDays > 300);
});

test("determinism: same input, same assessment", () => {
  assert.deepEqual(assessInvoice(SEEDED_INVOICES[1]), assessInvoice(SEEDED_INVOICES[1]));
});

test("Pages demo data stays in sync with the risk engine", () => {
  const html = readFileSync(new URL("../docs/index.html", import.meta.url), "utf8");
  const match = html.match(/window\.INVOICESHIELD_DEMO_DATA=(\[[\s\S]*?\]);<\/script>/);
  assert.ok(match, "embedded demo data present");
  const embedded = JSON.parse(match[1]);
  assert.deepEqual(embedded.map((x) => x.assessment), JSON.parse(JSON.stringify(assessAll(SEEDED_INVOICES))));
  assert.doesNotMatch(html, /Manual test:/);
});
