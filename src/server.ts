import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { env } from "./config/env.js";
import { registerRoutes } from "./api/routes.js";

const app = Fastify({ logger: true });

// Rate limiting — free tier: 1000 requests/day
await app.register(rateLimit, {
  max: 1000,
  timeWindow: "1 day",
});

await registerRoutes(app);

app.listen({ port: env.PORT, host: "0.0.0.0" }, (err, address) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
  console.log(`Sybil Shield API running at ${address}`);
});
