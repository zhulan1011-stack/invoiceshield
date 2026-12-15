import type { HorizonSignals } from "./types.js";

export const HORIZON_TESTNET = "https://horizon-testnet.stellar.org";
export const HORIZON_PUBLIC = "https://horizon.stellar.org";

/** Pure summariser (unit-testable) over Horizon JSON payloads. */
export function summarizeHorizon(
  account: any | null,
  payments: any[] = [],
  now = new Date(),
): HorizonSignals {
  if (!account) return { accountExists: false };
  const balances: any[] = account.balances ?? [];
  const balanceUsd = balances.reduce((sum, b) => {
    // Native XLM priced at a caller-supplied rough rate is out of scope;
    // stablecoins (USDC) count 1:1, XLM counted at 0 for conservatism
    // unless asset_code is a known dollar stablecoin.
    const code = b.asset_code ?? (b.asset_type === "native" ? "XLM" : "");
    return code === "USDC" || code === "USD" ? sum + Number(b.balance) : sum;
  }, 0);
  const times = payments
    .map((p) => Date.parse(p.created_at))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);
  const day = 86_400_000;
  return {
    accountExists: true,
    balanceUsd,
    txCount: Number(account.sequence ? payments.length : payments.length),
    trustlineCount: balances.filter((b) => b.asset_type !== "native").length,
    observedAgeDays: times.length
      ? Math.floor((now.getTime() - times[0]) / day)
      : undefined,
    paymentsLast90d: times.filter((t) => now.getTime() - t <= 90 * day).length,
  };
}

/** Live lookup against Horizon. Returns accountExists:false on 404. */
export async function fetchHorizonSignals(
  accountId: string,
  base = HORIZON_TESTNET,
  fetchFn: typeof fetch = fetch,
): Promise<HorizonSignals> {
  const accRes = await fetchFn(`${base}/accounts/${accountId}`);
  if (accRes.status === 404) return { accountExists: false };
  if (!accRes.ok) throw new Error(`Horizon account lookup ${accRes.status}`);
  const account = await accRes.json();
  const payRes = await fetchFn(
    `${base}/accounts/${accountId}/payments?limit=100&order=desc`,
  );
  const payments = payRes.ok
    ? ((await payRes.json())?._embedded?.records ?? [])
    : [];
  return summarizeHorizon(account, payments);
}
