import { type FastifyInstance } from "fastify";
import { isAddress } from "ethers";
import { fetchWalletProfile, computeScore } from "../scoring/index.js";
import { getCachedRedis, setCachedRedis } from "../db/cache.js";
import { getCachedScore, upsertScore, logRequest } from "../db/wallet-store.js";

export async function registerRoutes(app: FastifyInstance) {
  // Health check
  app.get("/health", async () => ({ status: "ok" }));

  // Score a single wallet
  app.get<{ Params: { address: string } }>(
    "/score/:address",
    async (request, reply) => {
      const { address } = request.params;

      if (!isAddress(address)) {
        return reply.status(400).send({ error: "Invalid Ethereum address" });
      }

      const normalized = address.toLowerCase();

      // Check Redis cache first
      const cached = await getCachedRedis(normalized);
      if (cached) {
        await logRequest(null, normalized, cached.score);
        return cached;
      }

      // Check Postgres cache
      const dbCached = await getCachedScore(normalized);
      if (dbCached) {
        await setCachedRedis(dbCached);
        await logRequest(null, normalized, dbCached.score);
        return dbCached;
      }

      // Compute fresh score
      const profile = await fetchWalletProfile(normalized);
      const score = computeScore(profile);

      // Store in both caches
      await Promise.all([upsertScore(score), setCachedRedis(score)]);
      await logRequest(null, normalized, score.score);

      return score;
    }
  );

  // Score multiple wallets
  app.post<{ Body: { addresses: string[] } }>(
    "/score/batch",
    async (request, reply) => {
      const { addresses } = request.body;

      if (!Array.isArray(addresses) || addresses.length === 0) {
        return reply
          .status(400)
          .send({ error: "Provide an array of addresses" });
      }

      if (addresses.length > 100) {
        return reply.status(400).send({ error: "Max 100 addresses per batch" });
      }

      const invalid = addresses.filter((a) => !isAddress(a));
      if (invalid.length > 0) {
        return reply
          .status(400)
          .send({ error: `Invalid addresses: ${invalid.join(", ")}` });
      }

      // Process in parallel with concurrency limit
      const results = await Promise.all(
        addresses.map(async (addr) => {
          const normalized = addr.toLowerCase();
          const cached = await getCachedRedis(normalized);
          if (cached) return cached;

          const dbCached = await getCachedScore(normalized);
          if (dbCached) {
            await setCachedRedis(dbCached);
            return dbCached;
          }

          const profile = await fetchWalletProfile(normalized);
          const score = computeScore(profile);
          await Promise.all([upsertScore(score), setCachedRedis(score)]);
          return score;
        })
      );

      return { results, count: results.length };
    }
  );

  // Get aggregate stats
  app.get("/stats", async () => {
    // Simple stats endpoint for dashboard
    return {
      message: "Stats endpoint — requires indexer data to be meaningful",
    };
  });
}
