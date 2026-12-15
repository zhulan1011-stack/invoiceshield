/**
 * InvoiceShield Soroban deploy + end-to-end proof on Stellar TESTNET.
 *
 * Ephemeral keypairs are generated IN MEMORY ONLY (secrets never written
 * or printed), funded via Friendbot (testnet XLM has no value).
 * Steps proven on-chain:
 *  1. Upload WASM + deploy InvoiceShield contract -> contract ID.
 *  2. Deploy the Stellar Asset Contract for a test-issued USDC asset
 *     (issuer is an ephemeral testnet account — NOT Circle USDC).
 *  3. Escrow #0: deposit 250 test-USDC, early release rejected (lock),
 *     duplicate invoice-hash deposit rejected (double-financing guard),
 *     release after lock pays beneficiary.
 *  4. Escrow #1: deposit 10 XLM (native SAC), dispute freezes, arbiter
 *     resolves 70/30 split.
 *  5. Classic claimable-balance escrow in the same test-USDC asset,
 *     claimed by beneficiary after its time predicate.
 * Public evidence -> evidence/soroban-testnet.json (no secrets).
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import {
  Address, Asset, Claimant, Contract, Horizon, Keypair, Networks, Operation,
  TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr,
} from "@stellar/stellar-sdk";

const RPC_URL = "https://soroban-testnet.stellar.org";
const server = new rpc.Server(RPC_URL);
const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const funder = Keypair.random();
const beneficiary = Keypair.random();
const arbiter = Keypair.random();
const issuer = Keypair.random();

async function friendbot(pub) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${pub}`);
  if (!r.ok) throw new Error(`friendbot ${r.status}`);
}
for (const kp of [funder, beneficiary, arbiter, issuer]) await friendbot(kp.publicKey());
console.log("funded ephemeral accounts");

async function submitSoroban(sourceKp, operation) {
  const account = await server.getAccount(sourceKp.publicKey());
  const tx = new TransactionBuilder(account, {
    fee: "1000000", networkPassphrase: Networks.TESTNET,
  }).addOperation(operation).setTimeout(120).build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(sourceKp);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR") throw new Error(`send ERROR ${JSON.stringify(sent.errorResult)}`);
  let got = await server.getTransaction(sent.hash);
  for (let i = 0; i < 30 && got.status === "NOT_FOUND"; i++) {
    await sleep(2000); got = await server.getTransaction(sent.hash);
  }
  if (got.status !== "SUCCESS") throw new Error(`tx ${sent.hash} status ${got.status}`);
  return { hash: sent.hash, ledger: got.ledger, returnValue: got.returnValue };
}

/** Simulate-only invoke; returns {ok, error?} without submitting. */
async function simulateInvoke(sourceKp, contractId, method, args) {
  const account = await server.getAccount(sourceKp.publicKey());
  const tx = new TransactionBuilder(account, {
    fee: "1000000", networkPassphrase: Networks.TESTNET,
  }).addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(120).build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) return { ok: false, error: String(sim.error).slice(0, 300) };
  return { ok: true };
}

const addr = (kp) => nativeToScVal(kp.publicKey(), { type: "address" });
const addrStr = (s) => nativeToScVal(s, { type: "address" });
const verdict = (v) => xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(v)]);
const invoiceHash = (label) => createHash("sha256").update(label).digest();

// 1. Upload + deploy InvoiceShield
const wasm = readFileSync(new URL(
  "../contracts/invoiceshield/target/wasm32v1-none/release/invoiceshield.wasm",
  import.meta.url));
const wasmHash = createHash("sha256").update(wasm).digest();
const upload = await submitSoroban(funder, Operation.uploadContractWasm({ wasm }));
console.log("wasm uploaded", upload.hash);
const deploy = await submitSoroban(funder, Operation.createCustomContract({
  address: new Address(funder.publicKey()), wasmHash, salt: randomBytes(32),
}));
const contractId = scValToNative(deploy.returnValue);
console.log("contract deployed", contractId, deploy.hash);

// 2. Test-issued USDC: trustlines + issuance + SAC deploy
const usdc = new Asset("USDC", issuer.publicKey());
async function classicTx(sourceKp, ops) {
  const account = await horizon.loadAccount(sourceKp.publicKey());
  const b = new TransactionBuilder(account, {
    fee: "1000", networkPassphrase: Networks.TESTNET,
  });
  for (const op of ops) b.addOperation(op);
  const tx = b.setTimeout(120).build();
  tx.sign(sourceKp);
  return horizon.submitTransaction(tx);
}
await classicTx(funder, [Operation.changeTrust({ asset: usdc })]);
await classicTx(beneficiary, [Operation.changeTrust({ asset: usdc })]);
await classicTx(issuer, [Operation.payment({
  destination: funder.publicKey(), asset: usdc, amount: "1000",
})]);
const sacDeploy = await submitSoroban(funder,
  Operation.createStellarAssetContract({ asset: usdc }));
const usdcSacId = scValToNative(sacDeploy.returnValue);
console.log("USDC SAC deployed", usdcSacId, sacDeploy.hash);
const nativeSacId = new Asset("XLM").contractId(Networks.TESTNET);

// 3. Escrow #0 — 250 test-USDC, lock proof, duplicate guard, release
const now = Math.floor(Date.now() / 1000);
const hash0 = invoiceHash("INV-2026-001|Pacific Retail Group|18400");
const deposit0 = await submitSoroban(funder, new Contract(contractId).call(
  "deposit", addr(funder), addr(beneficiary), addr(arbiter), addrStr(usdcSacId),
  nativeToScVal(250_0000000n, { type: "i128" }),
  nativeToScVal(hash0, { type: "bytes" }),
  verdict("Accept"), nativeToScVal(9741, { type: "u32" }),
  nativeToScVal(BigInt(now + 45), { type: "u64" }),
  nativeToScVal(BigInt(now + 3600), { type: "u64" }),
));
const escrow0Id = Number(scValToNative(deposit0.returnValue));
console.log("escrow0 deposited id", escrow0Id, deposit0.hash);

const earlyRelease = await simulateInvoke(beneficiary, contractId, "release",
  [nativeToScVal(BigInt(escrow0Id), { type: "u64" })]);
console.log("early release rejected:", !earlyRelease.ok);

const dup = await simulateInvoke(funder, contractId, "deposit", [
  addr(funder), addr(beneficiary), addr(arbiter), addrStr(usdcSacId),
  nativeToScVal(1_0000000n, { type: "i128" }),
  nativeToScVal(hash0, { type: "bytes" }),
  verdict("Accept"), nativeToScVal(9741, { type: "u32" }),
  nativeToScVal(BigInt(now + 45), { type: "u64" }),
  nativeToScVal(BigInt(now + 3600), { type: "u64" })]);
console.log("duplicate invoice rejected:", !dup.ok);

console.log("waiting for lock expiry…");
await sleep(50_000);
const release0 = await submitSoroban(beneficiary, new Contract(contractId).call(
  "release", nativeToScVal(BigInt(escrow0Id), { type: "u64" })));
console.log("escrow0 released", release0.hash);

// 4. Escrow #1 — 10 XLM dispute + arbiter 70/30 resolve
const now1 = Math.floor(Date.now() / 1000);
const hash1 = invoiceHash("INV-2026-002|Meridian Apparel Co|42000");
const deposit1 = await submitSoroban(funder, new Contract(contractId).call(
  "deposit", addr(funder), addr(beneficiary), addr(arbiter), addrStr(nativeSacId),
  nativeToScVal(100_0000000n, { type: "i128" }),
  nativeToScVal(hash1, { type: "bytes" }),
  verdict("Haircut"), nativeToScVal(7153, { type: "u32" }),
  nativeToScVal(BigInt(now1 + 3600), { type: "u64" }),
  nativeToScVal(BigInt(now1 + 7200), { type: "u64" }),
));
const escrow1Id = Number(scValToNative(deposit1.returnValue));
const dispute1 = await submitSoroban(funder, new Contract(contractId).call(
  "dispute", nativeToScVal(BigInt(escrow1Id), { type: "u64" }), addr(funder)));
const resolve1 = await submitSoroban(arbiter, new Contract(contractId).call(
  "resolve", nativeToScVal(BigInt(escrow1Id), { type: "u64" }),
  nativeToScVal(7000, { type: "u32" })));
console.log("escrow1 dispute+resolve", dispute1.hash, resolve1.hash);

// 5. Classic claimable-balance escrow in test-USDC, then claim
const claimAfter = Math.floor(Date.now() / 1000) + 30;
const cbTx = await classicTx(funder, [Operation.createClaimableBalance({
  asset: usdc, amount: "100",
  claimants: [
    new Claimant(beneficiary.publicKey(),
      Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(claimAfter)))),
    new Claimant(funder.publicKey(),
      Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(claimAfter + 3600)))),
  ],
})]);
let balanceId = null;
for (let i = 0; i < 10 && !balanceId; i++) {
  const page = await horizon.claimableBalances()
    .claimant(beneficiary.publicKey()).limit(10).call();
  balanceId = page.records.find((r) => r.asset === `USDC:${issuer.publicKey()}`)?.id ?? null;
  if (!balanceId) await sleep(2000);
}
console.log("USDC claimable balance", balanceId, cbTx.hash, "waiting to claim…");
await sleep(35_000);
const claimTx = await classicTx(beneficiary,
  [Operation.claimClaimableBalance({ balanceId })]);
console.log("USDC claimable claimed", claimTx.hash);

// Verify beneficiary USDC balance: 250 (release) + 100 (claim) = 350
const benAcct = await horizon.loadAccount(beneficiary.publicKey());
const benUsdc = benAcct.balances.find(
  (b) => b.asset_code === "USDC" && b.asset_issuer === issuer.publicKey());
console.log("beneficiary USDC balance", benUsdc?.balance);

const evidence = {
  network: "stellar-testnet",
  createdAt: new Date().toISOString(),
  contractId,
  wasmHash: wasmHash.toString("hex"),
  wasmBytes: wasm.length,
  deployTx: deploy.hash,
  uploadTx: upload.hash,
  deployer: funder.publicKey(),
  beneficiary: beneficiary.publicKey(),
  arbiter: arbiter.publicKey(),
  testUsdc: {
    note: "Test-issued USDC (ephemeral testnet issuer, NOT Circle USDC)",
    issuer: issuer.publicKey(), sacId: usdcSacId, sacDeployTx: sacDeploy.hash,
  },
  nativeSacId,
  escrow0: {
    id: escrow0Id, asset: "250 test-USDC", verdict: "Accept", scoreBps: 9741,
    depositTx: deposit0.hash, releaseTx: release0.hash,
    earlyReleaseRejected: !earlyRelease.ok,
    duplicateInvoiceRejected: !dup.ok,
  },
  escrow1: {
    id: escrow1Id, asset: "100 XLM", verdict: "Haircut", scoreBps: 7153,
    depositTx: deposit1.hash, disputeTx: dispute1.hash, resolveTx: resolve1.hash,
    arbiterSplitBeneficiaryBps: 7000,
  },
  classicUsdcEscrow: {
    amount: "100 test-USDC", claimableBalanceId: balanceId,
    createTx: cbTx.hash, claimTx: claimTx.hash,
  },
  beneficiaryUsdcBalanceAfter: benUsdc?.balance ?? null,
  explorer: `https://stellar.expert/explorer/testnet/contract/${contractId}`,
  note: "Ephemeral testnet keys generated in memory; secrets never saved or printed. Testnet assets have no value.",
};
mkdirSync(new URL("../evidence", import.meta.url), { recursive: true });
writeFileSync(new URL("../evidence/soroban-testnet.json", import.meta.url),
  JSON.stringify(evidence, null, 2) + "\n");
console.log(JSON.stringify(evidence, null, 2));
