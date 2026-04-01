import type { WalletScore } from "../scoring/types.js";

/** In-memory store for development without Postgres/Redis */
const scores = new Map<string, { score: WalletScore; updatedAt: number }>();
const CACHE_TTL_MS = 3600_000; // 1 hour

export function memGet(address: string): WalletScore | null {
  const entry = scores.get(address.toLowerCase());
  if (!entry) return null;
  if (Date.now() - entry.updatedAt > CACHE_TTL_MS) {
    scores.delete(address.toLowerCase());
    return null;
  }
  return entry.score;
}

export function memSet(score: WalletScore): void {
  scores.set(score.address.toLowerCase(), {
    score,
    updatedAt: Date.now(),
  });
}

export function memGetAll(): WalletScore[] {
  return Array.from(scores.values()).map((e) => e.score);
}

export function memStats() {
  const all = Array.from(scores.values()).map((e) => e.score);
  return {
    total: all.length,
    human: all.filter((s) => s.label === "human").length,
    suspicious: all.filter((s) => s.label === "suspicious").length,
    likely_bot: all.filter((s) => s.label === "likely_bot").length,
    avgScore:
      all.length > 0
        ? Math.round(all.reduce((sum, s) => sum + s.score, 0) / all.length)
        : 0,
  };
}
