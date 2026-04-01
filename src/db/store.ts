import { hasDatabase, hasRedis } from "../config/env.js";
import type { WalletScore } from "../scoring/types.js";
import { memGet, memSet, memGetAll, memStats } from "./memory-store.js";

// Lazy imports for optional dependencies
let pgStore: typeof import("./wallet-store.js") | null = null;
let redisCache: typeof import("./cache.js") | null = null;

async function getPgStore() {
  if (!hasDatabase) return null;
  if (!pgStore) pgStore = await import("./wallet-store.js");
  return pgStore;
}

async function getRedisCache() {
  if (!hasRedis) return null;
  if (!redisCache) redisCache = await import("./cache.js");
  return redisCache;
}

export async function getScore(address: string): Promise<WalletScore | null> {
  // Try Redis
  const redis = await getRedisCache();
  if (redis) {
    const cached = await redis.getCachedRedis(address);
    if (cached) return cached;
  }

  // Try Postgres
  const pg = await getPgStore();
  if (pg) {
    const dbCached = await pg.getCachedScore(address);
    if (dbCached) {
      if (redis) await redis.setCachedRedis(dbCached);
      return dbCached;
    }
  }

  // Try in-memory
  return memGet(address);
}

export async function saveScore(score: WalletScore): Promise<void> {
  // Always save to memory
  memSet(score);

  // Save to Postgres if available
  const pg = await getPgStore();
  if (pg) await pg.upsertScore(score);

  // Save to Redis if available
  const redis = await getRedisCache();
  if (redis) await redis.setCachedRedis(score);
}

export async function getAllScores(): Promise<WalletScore[]> {
  return memGetAll();
}

export async function getStats() {
  return memStats();
}
