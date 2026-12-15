import {
  Asset,
  Claimant,
  Horizon,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import type { RiskAssessment } from "./types.js";
import { HORIZON_TESTNET } from "./horizon.js";

/**
 * Classic Stellar escrow fallback (no Soroban required):
 * a claimable balance funded by the payer/funder where
 *  - the beneficiary (supplier/financier) can claim after the lock date, and
 *  - the funder can reclaim after the reclaim date if never claimed.
 * Time predicates are enforced by the network itself.
 *
 * The Soroban contract in contracts/ adds dispute/arbiter logic on top;
 * this path works today on testnet and mainnet with plain operations.
 */
export interface EscrowPlan {
  amount: string;
  assetCode: string;
  beneficiary: string;
  funder: string;
  beneficiaryClaimAfter: string; // ISO
  funderReclaimAfter: string; // ISO
  verdict: string;
}

export function planEscrow(
  assessment: RiskAssessment,
  amountUsd: number,
  funder: string,
  beneficiary: string,
  now = new Date(),
  assetCode = "XLM",
): EscrowPlan {
  if (assessment.verdict === "REJECT")
    throw new Error("REJECT verdict: no escrow may be created");
  const day = 86_400_000;
  const advanced = amountUsd * assessment.terms.advanceRate;
  return {
    amount: advanced.toFixed(7),
    assetCode,
    beneficiary,
    funder,
    beneficiaryClaimAfter: new Date(
      now.getTime() + assessment.terms.beneficiaryClaimAfterDays * day,
    ).toISOString(),
    funderReclaimAfter: new Date(
      now.getTime() + assessment.terms.funderReclaimAfterDays * day,
    ).toISOString(),
    verdict: assessment.verdict,
  };
}

/** Build (but do not sign/submit) the create-claimable-balance transaction. */
export async function buildEscrowTx(
  plan: EscrowPlan,
  opts: { horizonUrl?: string; networkPassphrase?: string; assetIssuer?: string } = {},
) {
  const server = new Horizon.Server(opts.horizonUrl ?? HORIZON_TESTNET);
  const source = await server.loadAccount(plan.funder);
  const asset =
    plan.assetCode === "XLM"
      ? Asset.native()
      : new Asset(plan.assetCode, opts.assetIssuer!);
  const claimants = [
    new Claimant(
      plan.beneficiary,
      Claimant.predicateNot(
        Claimant.predicateBeforeAbsoluteTime(
          String(Math.floor(Date.parse(plan.beneficiaryClaimAfter) / 1000)),
        ),
      ),
    ),
    new Claimant(
      plan.funder,
      Claimant.predicateNot(
        Claimant.predicateBeforeAbsoluteTime(
          String(Math.floor(Date.parse(plan.funderReclaimAfter) / 1000)),
        ),
      ),
    ),
  ];
  return new TransactionBuilder(source, {
    fee: "1000",
    networkPassphrase: opts.networkPassphrase ?? Networks.TESTNET,
  })
    .addOperation(
      Operation.createClaimableBalance({
        asset,
        amount: plan.amount,
        claimants,
      }),
    )
    .setTimeout(300)
    .build();
}

/** Sign + submit. Caller supplies the funder keypair; never persisted here. */
export async function submitEscrow(
  plan: EscrowPlan,
  funderKeypair: Keypair,
  opts: { horizonUrl?: string; networkPassphrase?: string; assetIssuer?: string } = {},
) {
  const tx = await buildEscrowTx(plan, opts);
  tx.sign(funderKeypair);
  const server = new Horizon.Server(opts.horizonUrl ?? HORIZON_TESTNET);
  const res: any = await server.submitTransaction(tx);
  const balanceId = res?.claimable_balance_id ?? null;
  return { hash: res.hash, ledger: res.ledger, claimableBalanceId: balanceId };
}
