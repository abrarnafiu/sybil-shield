import { env } from "../config/env.js";

const BASE_URL = "https://api.etherscan.io/api";

interface EtherscanTx {
  blockNumber: string;
  timeStamp: string;
  from: string;
  to: string;
  value: string;
  contractAddress: string;
  isError: string;
}

interface EtherscanResponse {
  status: string;
  result: EtherscanTx[] | string;
}

async function etherscanFetch(params: Record<string, string>): Promise<EtherscanTx[]> {
  if (!env.ETHERSCAN_API_KEY) return [];
  const url = new URL(BASE_URL);
  url.searchParams.set("apikey", env.ETHERSCAN_API_KEY);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url.toString());
  const data = (await res.json()) as EtherscanResponse;
  if (data.status !== "1" || !Array.isArray(data.result)) return [];
  return data.result;
}

export async function getTransactionHistory(address: string) {
  const [normalTxs, tokenTxs, nftTxs] = await Promise.all([
    etherscanFetch({
      module: "account",
      action: "txlist",
      address,
      startblock: "0",
      endblock: "99999999",
      sort: "asc",
    }),
    etherscanFetch({
      module: "account",
      action: "tokentx",
      address,
      startblock: "0",
      endblock: "99999999",
      sort: "asc",
    }),
    etherscanFetch({
      module: "account",
      action: "tokennfttx",
      address,
      startblock: "0",
      endblock: "99999999",
      sort: "asc",
    }),
  ]);

  // First seen timestamp
  const allTxs = [...normalTxs, ...tokenTxs, ...nftTxs];
  const timestamps = allTxs.map((tx) => parseInt(tx.timeStamp)).filter(Boolean);
  const firstSeen = timestamps.length > 0 ? Math.min(...timestamps) : Math.floor(Date.now() / 1000);

  // Unique contracts interacted with
  const contracts = new Set<string>();
  for (const tx of normalTxs) {
    if (tx.to && tx.to !== address.toLowerCase()) contracts.add(tx.to.toLowerCase());
  }

  // Unique days active
  const days = new Set<string>();
  for (const tx of normalTxs) {
    const date = new Date(parseInt(tx.timeStamp) * 1000).toISOString().slice(0, 10);
    days.add(date);
  }

  // Average time between transactions
  let avgTimeBetween = 0;
  if (timestamps.length > 1) {
    const sorted = [...timestamps].sort((a, b) => a - b);
    const diffs = sorted.slice(1).map((t, i) => t - sorted[i]);
    avgTimeBetween = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  }

  // Funding sources — first few incoming txs
  const incoming = normalTxs
    .filter((tx) => tx.to?.toLowerCase() === address.toLowerCase() && tx.value !== "0")
    .slice(0, 5)
    .map((tx) => tx.from.toLowerCase());

  return {
    firstSeenTimestamp: firstSeen,
    totalTxCount: normalTxs.length,
    uniqueContractsInteracted: contracts.size,
    uniqueDaysActive: days.size,
    fundingSources: [...new Set(incoming)],
    avgTimeBetweenTxs: avgTimeBetween,
    tokenTransferCount: tokenTxs.length,
    nftInteractions: nftTxs.length,
  };
}
