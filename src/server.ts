import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { env } from "./config/env.js";
import { registerRoutes } from "./api/routes.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = Fastify({ logger: true });

await app.register(rateLimit, {
  max: 1000,
  timeWindow: "1 day",
});

// Serve the frontend dashboard
app.get("/", async (_request, reply) => {
  const html = readFileSync(
    join(__dirname, "..", "public", "index.html"),
    "utf-8"
  );
  reply.type("text/html").send(html);
});

await registerRoutes(app);

app.listen({ port: env.PORT, host: "0.0.0.0" }, (err, address) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
  console.log(`Sybil Shield running at ${address}`);
});
