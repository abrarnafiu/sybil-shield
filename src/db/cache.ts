import { Redis } from "ioredis";
import { env } from "../config/env.js";
import type { WalletScore } from "../scoring/types.js";

export const redis = new Redis(env.REDIS_URL!);

const CACHE_TTL = 3600; // 1 hour

export async function getCachedRedis(
  address: string
): Promise<WalletScore | null> {
  const data = await redis.get(`score:${address.toLowerCase()}`);
  return data ? JSON.parse(data) : null;
}

export async function setCachedRedis(score: WalletScore): Promise<void> {
  await redis.set(
    `score:${score.address.toLowerCase()}`,
    JSON.stringify(score),
    "EX",
    CACHE_TTL
  );
}
