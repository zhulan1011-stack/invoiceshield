# Architecture

```
invoice + payer history ──┐
Horizon account/payments ─┼─> risk engine (TS, deterministic)
                          │     score 0..100, 10 attributed factors,
                          │     hard gates override
                          │           │
                          │     verdict + escrow terms
                          │           │
                          └─> escrow layer
                                ├─ classic: claimable balance with
                                │  time predicates (SHIPPED, testnet-proven)
                                └─ Soroban contract: + dispute/arbiter,
                                   on-chain invoice-hash registry (source)
mobile web UI ──> local API server (same risk engine, no duplicated logic)
```

## Why claimable balances first
They are native Stellar operations: no contract deployment, no WASM, fees
are fractions of a cent, and the time-lock is enforced by validators, not
by our server. The two predicates map exactly to invoice escrow:
beneficiary-after-due-date, funder-reclaim-after-grace.

## Why Soroban next
Claimable balances cannot express disputes, partial/arbiter splits, or a
shared double-financing registry. The contract adds all three while
keeping the same verdict/terms interface, so the risk engine is unchanged.

## Trust boundaries
- The risk engine is advisory input to terms; it never holds keys.
- Signing happens only in `scripts/testnet-escrow.mjs` with ephemeral
  in-memory testnet keys, or by the funder's own wallet in production.
- The UI simulates escrow terms only; it cannot submit transactions.
- Duplicate-invoice detection in the MVP is an input flag; production
  replaces it with the Soroban hash registry + off-chain registry checks.

## Roadmap
1. Compile/deploy Soroban contract to testnet, wire UI to it via Freighter.
2. USDC (issued asset) escrow instead of native XLM; trustline checks.
3. Payer/supplier onboarding, KYC provider, invoice document hashing.
4. Backtest risk weights against labelled invoice outcomes; publish calibration.
5. Mainnet pilot with capped ticket sizes and licensed financing partner.
