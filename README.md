# InvoiceShield — risk-gated invoice escrow on Stellar

Suppliers wait 30–90 days to get paid. Financiers who advance that money
fear one thing above all: the invoice is fake, duplicated, or the payer
never pays. InvoiceShield puts a **deterministic, explainable risk gate**
in front of a **Stellar escrow**: every invoice is scored factor-by-factor,
and the verdict — not a salesperson — sets the escrow terms.

| Verdict | Score | What happens |
|---|---|---|
| **ACCEPT** | ≥75 | Escrow funded, 88–96% advance, 60 bps fee |
| **HAIRCUT** | 55–74 | Escrow funded at a reduced advance (62–80%), 160 bps, longer lock |
| **CONVERT** | 40–54 | Deal converted, not declined: payer pays 30% upfront, remainder escrows in 3 tranches at 50% advance |
| **REJECT** | <40 or hard gate | No escrow is created. Ever. |

Hard gates override any score: duplicate invoice hash (double financing),
recorded default with poor history, >30% dispute rate, or an unverified
payer above $25,000.

**Live demo:** https://zhulan1011-stack.github.io/invoiceshield/  
**Repository:** https://github.com/zhulan1011-stack/invoiceshield


## Judge quickstart (60 seconds)

1. Open the [hosted demo](https://zhulan1011-stack.github.io/invoiceshield/)
   or `docs/index.html` locally — four invoices, one per verdict, no key.
2. Use the verdict selector, then tap **Why this verdict? All 10 factors**
   on Pacific Retail Group (ACCEPT 97.41) and QuickFlip Trading
   (REJECT, duplicate-invoice hard gate). Tap **Review escrow terms**
   for the readable term simulation and **Verify testnet proof** for tx links.
3. Verify on-chain: contract
   `CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO` on
   Stellar testnet; every tx hash is in `evidence/soroban-testnet.json`.
4. `npm ci && npm test` (9 tests) and
   `cargo test --manifest-path contracts/invoiceshield/Cargo.toml`.

## Who it's for first

Indonesian SME suppliers selling to larger buyers on 30–90 day terms,
and the local financiers/factoring desks who decline them because
duplicate-invoice and payer-default risk can't be priced cheaply.
InvoiceShield prices that risk deterministically and locks the advance
in escrow, so a small supplier's first financed invoice doesn't need a
bank relationship. Unlike generic escrow tooling (e.g. Trustless
Work), the escrow terms themselves — advance %, fee, lock, tranches,
or outright rejection — are set by the explainable risk verdict.

## What's real in this MVP

- **TypeScript risk engine** (`src/risk-engine.ts`) — 10 weighted factors
  (on-time rate, delay, track record, disputes/defaults, account age,
  ticket-size anomaly, concentration, tenor, KYC/jurisdiction, Horizon
  on-chain signals). Every point is attributed; factors sum to the score.
- **Horizon enrichment** (`src/horizon.ts`) — live account/payment lookup
  on Stellar testnet (or public Horizon) is implemented and summarised into
  risk signals; the seeded demo values are fictional, not live lookups.
- **Classic Stellar escrow, proven on testnet** (`src/escrow.ts`,
  `scripts/testnet-escrow.mjs`) — a claimable balance where the
  beneficiary can claim after the lock date and the funder can reclaim
  after the reclaim date. Time predicates are enforced by the network.
  Real transaction + claimable-balance ID: [`evidence/testnet.json`](evidence/testnet.json).
- **Soroban contract deployed on testnet** — contract
  `CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO`
  ([explorer](https://stellar.expert/explorer/testnet/contract/CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO)).
  Proven end-to-end in [`evidence/soroban-testnet.json`](evidence/soroban-testnet.json):
  250 test-USDC escrow released after lock (early release and duplicate
  invoice-hash deposit rejected in testnet simulation before submission), 100 XLM escrow disputed
  and arbiter-resolved 70/30, plus a classic 100 test-USDC
  claimable-balance escrow claimed by the beneficiary (final balance
  350 test-USDC). Test-USDC is issued by an ephemeral testnet issuer —
  it is not Circle USDC; the same code path takes any issued asset.
- **Mobile-first web UI** (`web/`, served by `src/server.ts`) — seeded
  demo with one invoice per verdict, factor breakdowns, escrow-term
  simulation (unsigned, never submitted from the UI).
- **Soroban contract** (`contracts/invoiceshield/`, soroban-sdk 30) —
  deposit / release / refund / dispute / arbiter-split, with an on-chain
  double-financing guard (one escrow per invoice hash) and Rust unit
  tests (`cargo test`).
- **Tests** — 9 passing (`npm test`), covering verdicts, hard gates,
  term tightening, escrow planning, Horizon summarising, determinism, and
  Pages demo-data sync with the engine.

## What's NOT done yet (honest list)

- The web UI simulates escrow terms; it does not yet connect a wallet or
  submit escrows from the browser. On-chain submission is proven by the
  scripts in `scripts/` against testnet.
- Demo invoices are **fictional seeded data**. No real payer/supplier
  integrations, KYC provider, or invoice-registry lookup yet — those are
  inputs to the engine, stubbed as fields.
- No mainnet activity, no real funds, no user accounts. Testnet keys in
  the proof script are ephemeral, generated in memory, never saved.
- Risk weights are hand-set and explainable, not trained on default data.

## Prior work disclosure

Built fresh for this Stellar submission. The builder previously shipped
**LongTail Scout** (Superteam × CoinGecko "Long Tail" hackathon, submitted
15 Dec 2026): a Solana token due-diligence agent with a transparent,
itemised 0–100 risk score. InvoiceShield reuses that *design philosophy*
— deterministic scoring where every point is attributable and missing
data is surfaced, never guessed — applied to a different problem
(invoice financing) on a different chain (Stellar). No LongTail code,
data, or branding is reused; the risk engine, escrow logic, UI, and
contract here are new.

## Run it

```bash
npm install
npm test          # build + 9 tests
npm run build:pages # regenerate docs/index.html from web/ + engine data
npm run demo      # seeded verdicts in the terminal
npm run serve     # mobile UI + API at http://localhost:4173
npm run testnet:escrow   # real testnet claimable-balance escrow proof
node scripts/deploy-soroban-testnet.mjs  # deploy + prove Soroban escrow (needs built WASM)
```

API: `GET /api/demo`, `POST /api/assess`, `POST /api/escrow/plan`,
`GET /api/horizon/<accountId>`.

## How the escrow works

1. Invoice + payer history (+ optional Horizon signals) → risk assessment.
2. REJECT → stop. Otherwise terms (advance %, fee, lock, upfront, tranches)
   are derived from the score.
3. Funder creates a claimable balance for the advance amount:
   beneficiary claims after `dueInDays` (+7 on HAIRCUT), funder reclaims
   after a further grace window if unclaimed.
4. Soroban path: same flow, plus dispute freeze and arbiter split,
   and the invoice hash is permanently marked as financed on-chain.

See `docs/ARCHITECTURE.md`, `submission/SUBMISSION.md`, and
`submission/VIDEO_SCRIPT.md`.
