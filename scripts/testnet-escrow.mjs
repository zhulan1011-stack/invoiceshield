/**
 * Real Stellar TESTNET escrow proof.
 * Generates two ephemeral keypairs IN MEMORY ONLY (secrets are never
 * written to disk or printed), funds them via Friendbot, then creates a
 * claimable-balance escrow: beneficiary may claim after +90s, funder may
 * reclaim after +1h. Writes public evidence to evidence/testnet.json.
 * Testnet XLM has no value. Never run this pattern with mainnet keys.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import {
  Asset, Claimant, Horizon, Keypair, Networks, Operation, TransactionBuilder,
} from "@stellar/stellar-sdk";

const server = new Horizon.Server("https://horizon-testnet.stellar.org");
const funder = Keypair.random();
const beneficiary = Keypair.random();

async function friendbot(pub) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${pub}`);
  if (!r.ok) throw new Error(`friendbot ${r.status} for ${pub}`);
}
console.log("funding ephemeral testnet accounts via Friendbot…");
await friendbot(funder.publicKey());
await friendbot(beneficiary.publicKey());

const now = Math.floor(Date.now() / 1000);
const claimAfter = now + 90;
const reclaimAfter = now + 3600;
const source = await server.loadAccount(funder.publicKey());
const tx = new TransactionBuilder(source, {
  fee: "1000", networkPassphrase: Networks.TESTNET,
})
  .addOperation(Operation.createClaimableBalance({
    asset: Asset.native(),
    amount: "25",
    claimants: [
      new Claimant(beneficiary.publicKey(),
        Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(claimAfter)))),
      new Claimant(funder.publicKey(),
        Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(reclaimAfter)))),
    ],
  }))
  .setTimeout(300)
  .build();
tx.sign(funder);
const res = await server.submitTransaction(tx);
console.log("submitted", res.hash, "ledger", res.ledger);

// Resolve the claimable balance id from Horizon (by claimant).
let balanceId = null;
for (let i = 0; i < 10 && !balanceId; i++) {
  const page = await server.claimableBalances()
    .claimant(beneficiary.publicKey()).limit(10).call();
  balanceId = page.records[0]?.id ?? null;
  if (!balanceId) await new Promise((r) => setTimeout(r, 2000));
}

const evidence = {
  network: "stellar-testnet",
  createdAt: new Date().toISOString(),
  funder: funder.publicKey(),
  beneficiary: beneficiary.publicKey(),
  amountXlm: "25",
  beneficiaryClaimAfter: new Date(claimAfter * 1000).toISOString(),
  funderReclaimAfter: new Date(reclaimAfter * 1000).toISOString(),
  txHash: res.hash,
  ledger: res.ledger,
  claimableBalanceId: balanceId,
  explorer: `https://stellar.expert/explorer/testnet/tx/${res.hash}`,
  note: "Ephemeral testnet keys generated in memory; secrets never saved or printed. Testnet XLM has no value.",
};
mkdirSync(new URL("../evidence", import.meta.url), { recursive: true });
writeFileSync(new URL("../evidence/testnet.json", import.meta.url),
  JSON.stringify(evidence, null, 2) + "\n");
console.log(JSON.stringify(evidence, null, 2));
