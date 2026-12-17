# InvoiceShield — DoraHacks submission package (field-ready copy)

Event: **Stellar Hacks: Full Orbit** (DoraHacks)
Deadline: **29 Dec 2026, 20:00 UTC = 30 Dec 2026, 03:00 WIB**
Internal submit target: **night of 29 Dec 2026 WIB** (do not wait for the deadline hour)
Status: **NOT registered, NOT submitted.** This file is copy to paste; sumo submits from his own account.

> Repository and demo URLs are filled below. `[VIDEO_URL]` remains until the
> 90-second video is recorded/uploaded. Official Rules were verified live:
> Indonesia is not excluded, solo entry is allowed, no interview/live pitch,
> video is optional, and winners complete Didit KYC + W-8BEN within 14 days
> before XLM payout.

---

## 1. Project name (paste exactly)

```
InvoiceShield
```

## 2. Tagline / one-liner (paste exactly)

```
Risk-gated invoice escrow on Stellar: an explainable 0–100 risk engine decides ACCEPT, HAIRCUT, CONVERT or REJECT — and the verdict sets the escrow terms.
```

Short variant (if the field is character-limited):

```
Explainable invoice-risk scoring that sets the terms of a Stellar escrow — good invoices get funded, duplicates never reach escrow.
```

## 3. Description (main body — paste exactly, fill the 3 placeholders)

```
Suppliers ship goods today and get paid in 30–90 days. Financiers who could advance that money fear one thing above all: the invoice is fake, duplicated, or the payer never pays. So small suppliers get declined, or charged punitive rates.

InvoiceShield puts a deterministic, explainable risk gate in front of a Stellar escrow. Every invoice is scored 0–100 across 10 weighted factors — on-time payment rate, average delay, track record, disputes and defaults, account age, ticket-size anomaly, payer concentration, tenor, KYC/jurisdiction, and Horizon on-chain signals (live lookup implemented; demo values fictional). Every point is attributed: the factors sum to the score, so a financier can see exactly why a verdict was reached. No black box.

The verdict — not a salesperson — sets the escrow terms:

• ACCEPT (score ≥75): escrow funded at an 88–96% advance, 60 bps fee.
• HAIRCUT (55–74): escrow funded at a reduced 62–80% advance, 160 bps, longer lock.
• CONVERT (40–54): the deal is converted, not declined — the payer pays 30% upfront and the remainder escrows in 3 tranches at a 50% advance.
• REJECT (<40 or any hard gate): no escrow is created. Ever.

Hard gates override any score: a duplicate invoice hash (double financing), a recorded default with poor history, a dispute rate above 30%, or an unverified payer above $25,000.

The seeded demo shows one invoice per verdict: Pacific Retail Group scores 97.41 (ACCEPT, 96% advance), Meridian Apparel Co 71.53 (HAIRCUT), HarbourBuild Ltd 52.14 (CONVERT, 30% upfront + tranches), and QuickFlip Trading 24.43 (REJECT — duplicate-invoice hard gate).

First users: Indonesian SME suppliers selling to larger buyers on 30–90 day terms, and the local financiers and factoring desks who decline them because duplicate-invoice and payer-default risk cannot be priced cheaply. Unlike generic escrow tooling, the escrow terms themselves — advance %, fee, lock, tranches, or outright rejection — are set by the explainable risk verdict.

Demo: https://zhulan1011-stack.github.io/invoiceshield/
Video (90 seconds): [VIDEO_URL]
Source: https://github.com/zhulan1011-stack/invoiceshield
```

## 4. How it uses Stellar (paste exactly)

```
Two escrow rails, both proven on Stellar testnet:

1. Soroban contract CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO — deposit / release / refund / dispute / arbiter-split, with an on-chain invoice-hash registry so the same invoice can never be financed twice. Proven end-to-end: a 250 test-USDC escrow released after its lock (early release and a duplicate invoice-hash deposit were rejected in testnet simulation), and a 100 XLM escrow that was disputed, frozen, and arbiter-resolved 70/30.

2. Classic claimable balances with time predicates — the beneficiary can claim after the lock date and the funder can reclaim after the reclaim date, enforced by the network, not by our server. Proven with a 25 XLM claimable-balance creation and a 100 test-USDC escrow claimed by the beneficiary (final balance 350 test-USDC).

Horizon API lookup is implemented for payer account/payment signals as one of the 10 risk factors; seeded demo signal values are fictional.

Explorer: https://stellar.expert/explorer/testnet/contract/CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO
All transaction hashes are in evidence/soroban-testnet.json and evidence/testnet.json in the repo.

Note: test-USDC is issued by an ephemeral testnet issuer — it is not Circle USDC. The same code path takes any issued asset. No mainnet activity and no real funds are used.
```

## 5. What's built / what's mocked (honest status — paste exactly)

```
Real and verifiable:
• TypeScript risk engine (10 factors, hard gates, deterministic — same input, same score), 9/9 tests passing.
• Soroban escrow contract deployed on testnet with Rust unit tests (deposit, release, refund, dispute, arbiter split, duplicate-hash rejection, early-release rejection).
• Classic claimable-balance escrow proven on testnet (XLM and test-USDC).
• Horizon enrichment for payer on-chain signals.
• Mobile-first web demo: four seeded invoices, one per verdict, full factor breakdowns, escrow-term simulation.

Mocked / not done yet (stated plainly):
• Demo companies, invoices and payer histories are fictional seeded data.
• The web UI simulates escrow terms; it does not yet connect a wallet or submit escrows from the browser. On-chain submission is proven by the scripts in scripts/ against testnet.
• No real payer/supplier integrations, KYC provider, or invoice-registry lookup yet — those are inputs to the engine, stubbed as fields.
• No mainnet, no real funds, no user accounts. Risk weights are hand-set and explainable, not trained or backtested on default data.
```

## 6. How to run (paste exactly)

```
npm install
npm test            # build + 9 tests
npm run demo        # four seeded verdicts in the terminal
npm run serve       # mobile UI + API at http://localhost:4173
cargo test --manifest-path contracts/invoiceshield/Cargo.toml   # Soroban contract tests

Judge quickstart (60 seconds): open the demo, tap "Why this verdict?" on Pacific Retail Group (ACCEPT 97.41) and QuickFlip Trading (REJECT, duplicate-invoice hard gate), then verify the contract on Stellar Expert testnet.
```

## 7. Links block (fill, then paste)

```
Repository: https://github.com/zhulan1011-stack/invoiceshield
Live demo: https://zhulan1011-stack.github.io/invoiceshield/
Demo video: [VIDEO_URL]
Soroban contract (testnet): CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO
Explorer: https://stellar.expert/explorer/testnet/contract/CCHXCMDGMTY66TWWGXGQTCVKVWJYIITOMNPNJ33RYBJ3QNNG5EWL6OLO
```

Key evidence transactions (also in `evidence/`):

| Proof | Tx hash |
|---|---|
| Soroban deploy | `c1526dfb47390a2dce610bf61543bcf2dab8f118b05b206fc9daa2eff06b6ec8` |
| 250 test-USDC escrow deposit | `427147fddab6c1e22fca445add4bf126ee4e8dea2f75920b8a64ceb36763ff42` |
| 250 test-USDC release after lock | `6260fe3c3156510d0a8564d6d6bc0140606c85e2c6de81ee903f95e1928f9d14` |
| 100 XLM dispute | `83505ea8c05c3345a2527027b35b3dfe6bf804602b109fd680b10fbe7134697d` |
| Arbiter resolve 70/30 | `8b038ab11120cf8e1f7c099a0f51a52166883c38115abfdda7d6f26257bb05a1` |
| Classic 100 test-USDC create / claim | `1785fa20769b8a72017b46107c6181cf562376db7f83b02034e99939f718a322` / `1af9dcde94c64a7b852af70e218fd02a8ba8a45c092c1e3236e835e165eeb404` |
| Classic 25 XLM claimable balance | `70c1d2e897963f33882b805ea681c005eea9a0551ee6e330220ffc5839b730a7` |

## 8. Prior-work disclosure (paste if asked; keep in README regardless)

```
Built fresh for this Stellar submission. The builder previously shipped LongTail Scout (Superteam × CoinGecko "Long Tail" hackathon, submitted 15 Dec 2026): a Solana token due-diligence agent with a transparent, itemised 0–100 risk score. InvoiceShield reuses that design philosophy — deterministic scoring where every point is attributable and missing data is surfaced, never guessed — applied to a different problem (invoice financing) on a different chain (Stellar). No LongTail code, data, or branding is reused; the risk engine, escrow logic, UI, and contract here are new.
```

## 9. Suggested tags / categories (pick the closest the form offers)

`Stellar` · `Soroban` · `DeFi` · `Payments` · `Real-World Assets` · `SME Finance` · `Escrow` · `Risk`

---

## Checklist before submitting (in order)

- [x] **Official Rules verified live:** Indonesia not excluded, solo allowed, no interview/live pitch, video optional, winner Didit KYC + W-8BEN within 14 days, XLM payout.
- [x] Approved redesign applied to the demo (hero → verdict selector → assessment → terms → proof); QA at 320/390/430px.
- [ ] Push public repo; confirm README renders, judge quickstart works from a clean clone, `npm test` 9/9, contract tests pass. Fill `https://github.com/zhulan1011-stack/invoiceshield`.
- [ ] Host demo (e.g. GitHub Pages `docs/index.html`); open it logged-out on a phone. Fill `https://zhulan1011-stack.github.io/invoiceshield/`.
- [ ] Record + upload the 90s video from `VIDEO_SCRIPT.md` with captions (`captions.srt`); watch it end-to-end. Fill `[VIDEO_URL]`.
- [ ] Re-check every number in this file against the live demo (97.41 / 71.53 / 52.14 / 24.43) and every tx hash against `evidence/`.
- [ ] No secrets anywhere in repo/video/form (testnet keys were ephemeral, never saved — keep it that way).
- [ ] Sumo reviews the filled form field-by-field and presses submit himself, target night of 29 Dec WIB.
- [ ] Screenshot/save the submission confirmation + submission URL immediately after submitting.

## Remaining sumo actions (ringkas, untuk sumo)

1. **Cek redesign live** di HP setelah push; laporkan bila ada tampilan yang perlu digeser.
2. **Akun DoraHacks**: buat/login sendiri; Muse tidak membuat akun atau submit atas nama sumo.
3. **Review + submit**: sumo cek isian form (copy sudah siap di file ini) dan tekan submit, target malam 29 Des WIB; deadline 30 Des 03:00 WIB.
4. **Jika menang**: selesaikan KYC Didit + W-8BEN dalam 14 hari dan siapkan wallet Stellar untuk payout XLM.
5. Tidak ada biaya/paid entry dalam rencana ini; jangan bayar apa pun yang mengaku dari panitia lewat DM.
