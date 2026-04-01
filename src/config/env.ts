import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  ETH_RPC_URL: z.string().url().optional(),
  ARB_RPC_URL: z.string().url().optional(),
  BASE_RPC_URL: z.string().url().optional(),
  ETHERSCAN_API_KEY: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  PORT: z.coerce.number().default(3000),
  API_KEY_SECRET: z.string().default("dev-secret-change-me"),
  ORACLE_ADDRESS: z.string().optional(),
  ORACLE_PRIVATE_KEY: z.string().optional(),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
});

export const env = envSchema.parse(process.env);

export const isDev = env.NODE_ENV === "development";
export const hasDatabase = !!env.DATABASE_URL;
export const hasRedis = !!env.REDIS_URL;
export const hasRpc = !!env.ETH_RPC_URL;
