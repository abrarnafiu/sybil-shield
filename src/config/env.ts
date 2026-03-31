import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  ETH_RPC_URL: z.string().url(),
  ARB_RPC_URL: z.string().url().optional(),
  BASE_RPC_URL: z.string().url().optional(),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  PORT: z.coerce.number().default(3000),
  API_KEY_SECRET: z.string().min(8),
  ORACLE_ADDRESS: z.string().optional(),
  ORACLE_PRIVATE_KEY: z.string().optional(),
});

export const env = envSchema.parse(process.env);
