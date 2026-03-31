import { JsonRpcProvider } from "ethers";
import { chains } from "../config/chains.js";
import type { WalletProfile } from "./types.js";

/** Fetch on-chain data for a wallet across configured chains. */
export async function fetchWalletProfile(
  address: string
): Promise<WalletProfile> {
  const primaryProvider = chains[0].provider;

  // Fetch data in parallel across chains
  const [txCount, balance, chainResults] = await Promise.all([
    primaryProvider.getTransactionCount(address),
    primaryProvider.getBalance(address),
    Promise.all(
      chains.map(async (chain) => {
        const count = await chain.provider.getTransactionCount(address);
        return { chain: chain.name, txCount: count };
      })
    ),
  ]);

  // Estimate wallet age from nonce heuristics
  // In production, we'd use an indexer (Etherscan API, Dune, etc.) for exact first-seen
  const estimatedAge = await estimateWalletAge(address, primaryProvider);
  const chainsActive = chainResults
    .filter((c) => c.txCount > 0)
    .map((c) => c.chain);

  return {
    address,
    firstSeenTimestamp: estimatedAge,
    totalTxCount: txCount,
    uniqueContractsInteracted: 0, // requires indexer — placeholder
    uniqueDaysActive: 0, // requires indexer — placeholder
    fundingSources: [], // requires trace analysis — placeholder
    avgTimeBetweenTxs: 0, // requires indexer — placeholder
    chainsActive,
    tokenTransferCount: 0, // requires indexer — placeholder
    nftInteractions: 0, // requires indexer — placeholder
  };
}

async function estimateWalletAge(
  address: string,
  provider: JsonRpcProvider
): Promise<number> {
  // Binary search for the first block where the wallet had a nonce > 0.
  // This is a rough heuristic — production would use an indexer API.
  const currentBlock = await provider.getBlockNumber();
  const nonce = await provider.getTransactionCount(address);

  if (nonce === 0) {
    // Never transacted — use current time as "first seen"
    return Math.floor(Date.now() / 1000);
  }

  // Simple estimate: assume roughly uniform activity
  // A real implementation would use Etherscan's API or binary search blocks
  const blocksPerDay = 7200; // ~12s per block on Ethereum
  const estimatedFirstBlock = Math.max(
    0,
    currentBlock - nonce * blocksPerDay * 0.5
  );
  const block = await provider.getBlock(Math.floor(estimatedFirstBlock));
  return block?.timestamp ?? Math.floor(Date.now() / 1000);
}
