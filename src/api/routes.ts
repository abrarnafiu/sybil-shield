import { type FastifyInstance } from "fastify";
import { isAddress } from "ethers";
import { fetchWalletProfile, computeScore } from "../scoring/index.js";
import { getScore, saveScore, getStats } from "../db/store.js";

export async function registerRoutes(app: FastifyInstance) {
  app.get("/health", async () => ({ status: "ok" }));

  // Score a single wallet
  app.get<{ Params: { address: string } }>(
    "/api/score/:address",
    async (request, reply) => {
      const { address } = request.params;

      if (!isAddress(address)) {
        return reply.status(400).send({ error: "Invalid Ethereum address" });
      }

      const normalized = address.toLowerCase();

      // Check cache
      const cached = await getScore(normalized);
      if (cached) return cached;

      // Compute fresh score
      const profile = await fetchWalletProfile(normalized);
      const score = computeScore(profile);
      await saveScore(score);

      return score;
    }
  );

  // Score multiple wallets
  app.post<{ Body: { addresses: string[] } }>(
    "/api/score/batch",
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

      const results = await Promise.all(
        addresses.map(async (addr) => {
          const normalized = addr.toLowerCase();
          const cached = await getScore(normalized);
          if (cached) return cached;

          const profile = await fetchWalletProfile(normalized);
          const score = computeScore(profile);
          await saveScore(score);
          return score;
        })
      );

      return { results, count: results.length };
    }
  );

  // Aggregate stats
  app.get("/api/stats", async () => {
    return getStats();
  });
}
