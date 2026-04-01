import { JsonRpcProvider } from "ethers";
import { env } from "./env.js";

export interface ChainConfig {
  name: string;
  chainId: number;
  provider: JsonRpcProvider;
}

export const chains: ChainConfig[] = [
  ...(env.ETH_RPC_URL
    ? [
        {
          name: "ethereum",
          chainId: 1,
          provider: new JsonRpcProvider(env.ETH_RPC_URL),
        },
      ]
    : []),
  ...(env.ARB_RPC_URL
    ? [
        {
          name: "arbitrum",
          chainId: 42161,
          provider: new JsonRpcProvider(env.ARB_RPC_URL),
        },
      ]
    : []),
  ...(env.BASE_RPC_URL
    ? [
        {
          name: "base",
          chainId: 8453,
          provider: new JsonRpcProvider(env.BASE_RPC_URL),
        },
      ]
    : []),
];
