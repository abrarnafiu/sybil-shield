import { Contract, Wallet } from "ethers";
import { chains } from "../config/chains.js";
import { env } from "../config/env.js";
import { sql } from "../db/client.js";

const ORACLE_ABI = [
  "function updateScore(address wallet, uint8 score) external",
  "function updateScores(address[] wallets, uint8[] scores) external",
  "function getScore(address wallet) external view returns (uint8)",
];

/**
 * Push wallet scores from the database to the on-chain oracle.
 * Called periodically or triggered after scoring new wallets.
 */
export async function syncScoresToOracle(addresses?: string[]) {
  if (!env.ORACLE_ADDRESS || !env.ORACLE_PRIVATE_KEY) {
    console.warn("Oracle not configured — skipping on-chain sync");
    return;
  }

  const provider = chains[0].provider;
  const wallet = new Wallet(env.ORACLE_PRIVATE_KEY, provider);
  const oracle = new Contract(env.ORACLE_ADDRESS, ORACLE_ABI, wallet);

  // Fetch scores to sync
  const rows = addresses
    ? await sql`
        SELECT address, score FROM wallet_scores
        WHERE address = ANY(${addresses.map((a) => a.toLowerCase())})
      `
    : await sql`
        SELECT address, score FROM wallet_scores
        WHERE updated_at > NOW() - INTERVAL '1 hour'
        LIMIT 500
      `;

  if (rows.length === 0) {
    console.log("No scores to sync");
    return;
  }

  // Batch update in chunks of 100
  const chunkSize = 100;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const wallets = chunk.map((r) => r.address);
    const scores = chunk.map((r) => r.score);

    const tx = await oracle.updateScores(wallets, scores);
    console.log(
      `Synced ${chunk.length} scores to oracle — tx: ${tx.hash}`
    );
    await tx.wait();
  }
}
