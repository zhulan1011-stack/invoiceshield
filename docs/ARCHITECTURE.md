# Architecture

```
invoice + payer history ──┐
Horizon signals* ─────────┼─> risk engine (TS, deterministic)
                          │     score 0..100, 10 attributed factors,
                          │     hard gates override
                          │           │
                          │     verdict + escrow terms
                          │           │
                          └─> escrow layer
                                ├─ classic: claimable balance with
                                │  time predicates (SHIPPED, testnet-proven)
                                └─ Soroban contract: + dispute/arbiter,
                                   on-chain invoice-hash registry
                                   (DEPLOYED, testnet-proven)
mobile web UI ──> local API server (same risk engine, no duplicated logic)
```

## Why claimable balances first
They are native Stellar operations: no contract deployment, no WASM, fees
are fractions of a cent, and the time-lock is enforced by validators, not
by our server. The two predicates map exactly to invoice escrow:
beneficiary-after-due-date, funder-reclaim-after-grace.

## Why Soroban as well
Claimable balances cannot express disputes, partial/arbiter splits, or a
shared double-financing registry. The deployed Soroban contract
`CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO` adds all three
while keeping the same verdict/terms interface. Submitted testnet proof:
250 test-USDC released after lock and a disputed 100 XLM escrow resolved
70/30. Early-release and duplicate-hash rejections were verified in testnet
simulation, not as submitted transactions.

\* Live Horizon lookup is implemented in `src/horizon.ts`; the seeded demo
signal values are fictional.

## Trust boundaries
- The risk engine is advisory input to terms; it never holds keys.
- Signing happens only in `scripts/testnet-escrow.mjs` with ephemeral
  in-memory testnet keys, or by the funder's own wallet in production.
- The UI simulates escrow terms only; it cannot submit transactions.
- Duplicate-invoice detection in the MVP is an input flag; production
  replaces it with the Soroban hash registry + off-chain registry checks.

## Roadmap
1. Wire the UI to the deployed contract via Freighter or another Stellar wallet.
2. Payer/supplier onboarding, KYC provider, invoice document hashing.
3. Backtest risk weights against labelled invoice outcomes; publish calibration.
4. Mainnet pilot with capped ticket sizes and licensed financing partner.
