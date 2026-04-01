import { env, hasRpc } from "../config/env.js";
import { chains } from "../config/chains.js";
import { getTransactionHistory } from "./etherscan.js";
import type { WalletProfile } from "./types.js";

/**
 * Fetch wallet profile using the best available data source:
 * 1. Etherscan API (richest data)
 * 2. RPC providers (basic on-chain data)
 * 3. Mock data (dev mode)
 */
export async function fetchWalletProfile(
  address: string
): Promise<WalletProfile> {
  if (env.ETHERSCAN_API_KEY) {
    return fetchViaEtherscan(address);
  }

  if (hasRpc && chains.length > 0) {
    return fetchViaRpc(address);
  }

  return generateMockProfile(address);
}

async function fetchViaEtherscan(address: string): Promise<WalletProfile> {
  const history = await getTransactionHistory(address);

  let chainsActive = ["ethereum"];
  if (hasRpc && chains.length > 1) {
    const chainResults = await Promise.all(
      chains.map(async (chain) => {
        try {
          const count = await chain.provider.getTransactionCount(address);
          return { chain: chain.name, txCount: count };
        } catch {
          return { chain: chain.name, txCount: 0 };
        }
      })
    );
    chainsActive = chainResults
      .filter((c) => c.txCount > 0)
      .map((c) => c.chain);
    if (chainsActive.length === 0) chainsActive = ["ethereum"];
  }

  return {
    address,
    firstSeenTimestamp: history.firstSeenTimestamp,
    totalTxCount: history.totalTxCount,
    uniqueContractsInteracted: history.uniqueContractsInteracted,
    uniqueDaysActive: history.uniqueDaysActive,
    fundingSources: history.fundingSources,
    avgTimeBetweenTxs: history.avgTimeBetweenTxs,
    chainsActive,
    tokenTransferCount: history.tokenTransferCount,
    nftInteractions: history.nftInteractions,
  };
}

async function fetchViaRpc(address: string): Promise<WalletProfile> {
  const chainResults = await Promise.all(
    chains.map(async (chain) => {
      try {
        const count = await chain.provider.getTransactionCount(address);
        return { chain: chain.name, txCount: count };
      } catch {
        return { chain: chain.name, txCount: 0 };
      }
    })
  );

  const totalTx = chainResults.reduce((sum, c) => sum + c.txCount, 0);
  const chainsActive = chainResults
    .filter((c) => c.txCount > 0)
    .map((c) => c.chain);

  return {
    address,
    firstSeenTimestamp: Math.floor(Date.now() / 1000) - 86400 * 30,
    totalTxCount: totalTx,
    uniqueContractsInteracted: 0,
    uniqueDaysActive: 0,
    fundingSources: [],
    avgTimeBetweenTxs: 0,
    chainsActive: chainsActive.length > 0 ? chainsActive : ["ethereum"],
    tokenTransferCount: 0,
    nftInteractions: 0,
  };
}

/**
 * Generate a deterministic mock profile from the address hash.
 * Makes dev mode functional without any external APIs.
 */
function generateMockProfile(address: string): WalletProfile {
  const seed = parseInt(address.slice(2, 10), 16);
  const seed2 = parseInt(address.slice(10, 18), 16);
  const isBot = seed % 3 === 0;
  const now = Math.floor(Date.now() / 1000);

  if (isBot) {
    return {
      address,
      firstSeenTimestamp: now - 86400 * (seed % 5),
      totalTxCount: 2 + (seed % 8),
      uniqueContractsInteracted: 1 + (seed % 2),
      uniqueDaysActive: 1 + (seed % 2),
      fundingSources: ["0x" + "a".repeat(40)],
      avgTimeBetweenTxs: 60 + (seed % 300),
      chainsActive: ["ethereum"],
      tokenTransferCount: seed % 3,
      nftInteractions: 0,
    };
  }

  return {
    address,
    firstSeenTimestamp: now - 86400 * (30 + (seed % 700)),
    totalTxCount: 20 + (seed % 200),
    uniqueContractsInteracted: 5 + (seed2 % 40),
    uniqueDaysActive: 10 + (seed2 % 60),
    fundingSources: [
      "0x" + seed.toString(16).padStart(40, "b"),
      "0x" + seed2.toString(16).padStart(40, "c"),
    ],
    avgTimeBetweenTxs: 3600 + (seed % 86400),
    chainsActive: ["ethereum", "arbitrum", "base"].slice(0, 1 + (seed2 % 3)),
    tokenTransferCount: 5 + (seed % 50),
    nftInteractions: seed2 % 10,
  };
}
