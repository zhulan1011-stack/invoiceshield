# Submission package — InvoiceShield

**One-liner:** Risk-gated invoice escrow on Stellar — an explainable
0–100 risk engine decides ACCEPT / HAIRCUT / CONVERT / REJECT, and the
verdict sets the terms of a time-locked Stellar escrow.

**Problem:** SME suppliers wait 30–90 days for payment; invoice financiers
fear duplicate/fake invoices and payer default, so they either decline
small suppliers or charge punitive rates.

**Solution:** Deterministic factor scoring (payment history, ticket-size
anomaly, concentration, tenor, KYC, live Horizon signals) with hard gates
for double financing and defaults. Good invoices get up to 96% advance;
mediocre ones get a haircut; weak-but-viable ones are converted (30%
payer upfront + tranches) instead of declined; bad ones never reach escrow.

**Stellar usage:** Horizon API for payer on-chain signals; Soroban
contract `CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO`
deployed on testnet (deposit/release/refund/dispute/arbiter-split,
on-chain invoice-hash registry) proven with 250 test-USDC released
after lock, duplicate-hash and early-release rejections, and a 100 XLM
dispute resolved 70/30; classic claimable balances with time predicates
as a second escrow rail (XLM and test-USDC proofs in `evidence/`).
Test-USDC uses an ephemeral testnet issuer, not Circle USDC.

**Demo:** `npm run serve` → mobile UI, 4 seeded invoices, one per verdict,
factor breakdowns, escrow-term simulation.

**Evidence:** 8/8 TypeScript tests + Rust contract tests; terminal demo
scores 97.4 ACCEPT / 71.5 HAIRCUT / 52.1 CONVERT / 24.4 REJECT
(hard-gated duplicate); Soroban + classic escrow tx hashes in
`evidence/soroban-testnet.json` and `evidence/testnet.json`.

**Honest status:** demo data fictional; web UI simulates escrow terms
(no wallet connect yet — on-chain submission proven via scripts);
no mainnet, no real funds; risk weights hand-set, not backtested.
Prior work: LongTail Scout (Solana token due diligence, Superteam,
submitted 15 Dec 2026) — same transparent-scoring philosophy, no code reuse.

**Checklist before submitting anywhere:**
- [ ] Confirm event eligibility, deadline, required fields/links
- [ ] Push repo, verify README renders, add live demo link if hosted
- [ ] Record video from `VIDEO_SCRIPT.md`, upload, add link
- [ ] Re-run `npm test` + fresh testnet escrow, update evidence
- [ ] Human approves final submit (no auto-submission)
