import { sql } from "./client.js";
import type { WalletScore } from "../scoring/types.js";

export async function getCachedScore(
  address: string
): Promise<WalletScore | null> {
  const rows = await sql`
    SELECT address, score, label, breakdown, confidence, analyzed_at
    FROM wallet_scores
    WHERE address = ${address.toLowerCase()}
      AND updated_at > NOW() - INTERVAL '1 hour'
  `;
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    address: row.address,
    score: row.score,
    label: row.label as WalletScore["label"],
    breakdown: row.breakdown,
    confidence: row.confidence,
    analyzedAt: row.analyzed_at,
  };
}

export async function upsertScore(score: WalletScore): Promise<void> {
  await sql`
    INSERT INTO wallet_scores (address, score, label, breakdown, confidence, analyzed_at, updated_at)
    VALUES (
      ${score.address.toLowerCase()},
      ${score.score},
      ${score.label},
      ${JSON.stringify(score.breakdown)},
      ${score.confidence},
      ${score.analyzedAt},
      NOW()
    )
    ON CONFLICT (address) DO UPDATE SET
      score = EXCLUDED.score,
      label = EXCLUDED.label,
      breakdown = EXCLUDED.breakdown,
      confidence = EXCLUDED.confidence,
      analyzed_at = EXCLUDED.analyzed_at,
      updated_at = NOW()
  `;
}

export async function logRequest(
  apiKeyId: number | null,
  address: string,
  score: number | null
): Promise<void> {
  await sql`
    INSERT INTO score_requests (api_key_id, address, score)
    VALUES (${apiKeyId}, ${address.toLowerCase()}, ${score})
  `;
}
