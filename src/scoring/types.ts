export interface WalletProfile {
  address: string;
  firstSeenTimestamp: number;
  totalTxCount: number;
  uniqueContractsInteracted: number;
  uniqueDaysActive: number;
  fundingSources: string[];
  avgTimeBetweenTxs: number;
  chainsActive: string[];
  tokenTransferCount: number;
  nftInteractions: number;
}

export interface ScoreBreakdown {
  walletAge: number; // 0-20
  activityPattern: number; // 0-20
  transactionDiversity: number; // 0-20
  fundingSource: number; // 0-20
  crossChainPresence: number; // 0-20
}

export interface WalletScore {
  address: string;
  score: number; // 0-100
  label: "human" | "suspicious" | "likely_bot";
  breakdown: ScoreBreakdown;
  confidence: number; // 0-1
  analyzedAt: string;
}
