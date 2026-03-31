import type { WalletProfile, ScoreBreakdown, WalletScore } from "./types.js";

/**
 * Compute a humanity score (0-100) from a wallet profile.
 * Each signal contributes 0-20 points. Higher = more likely human.
 *
 * This is the heuristic v1 — designed to be replaced with ML scoring
 * once we have labeled training data from known Sybil lists.
 */
export function computeScore(profile: WalletProfile): WalletScore {
  const breakdown = {
    walletAge: scoreWalletAge(profile),
    activityPattern: scoreActivityPattern(profile),
    transactionDiversity: scoreTransactionDiversity(profile),
    fundingSource: scoreFundingSource(profile),
    crossChainPresence: scoreCrossChain(profile),
  };

  const score = Object.values(breakdown).reduce((sum, v) => sum + v, 0);
  const confidence = computeConfidence(profile);

  return {
    address: profile.address,
    score,
    label: labelFromScore(score),
    breakdown,
    confidence,
    analyzedAt: new Date().toISOString(),
  };
}

// --- Individual signal scorers ---

function scoreWalletAge(p: WalletProfile): number {
  const now = Math.floor(Date.now() / 1000);
  const ageDays = (now - p.firstSeenTimestamp) / 86400;

  // Bots are typically fresh wallets. Older = more likely human.
  if (ageDays < 7) return 0;
  if (ageDays < 30) return 4;
  if (ageDays < 90) return 8;
  if (ageDays < 180) return 12;
  if (ageDays < 365) return 16;
  return 20;
}

function scoreActivityPattern(p: WalletProfile): number {
  // More transactions spread over more days = more human-like
  const txScore = Math.min(p.totalTxCount / 50, 1) * 10;
  const dayScore = Math.min(p.uniqueDaysActive / 30, 1) * 10;
  return Math.round(txScore + dayScore);
}

function scoreTransactionDiversity(p: WalletProfile): number {
  // Interacting with many different contracts suggests real usage
  const contractScore = Math.min(p.uniqueContractsInteracted / 20, 1) * 10;
  const tokenScore = Math.min(p.tokenTransferCount / 30, 1) * 5;
  const nftScore = p.nftInteractions > 0 ? 5 : 0;
  return Math.round(Math.min(contractScore + tokenScore + nftScore, 20));
}

function scoreFundingSource(p: WalletProfile): number {
  // Placeholder — in production this checks:
  // 1. Did funds come from a known bot cluster?
  // 2. Was the wallet funded right before an airdrop announcement?
  // 3. Does the funding pattern match known Sybil patterns (e.g., funder → 100 wallets)?
  //
  // Without indexer data, give a neutral score.
  if (p.fundingSources.length === 0) return 10; // neutral
  return 10;
}

function scoreCrossChain(p: WalletProfile): number {
  // Real users tend to be active on multiple chains
  const chainCount = p.chainsActive.length;
  if (chainCount <= 1) return 4;
  if (chainCount === 2) return 10;
  if (chainCount === 3) return 16;
  return 20;
}

function computeConfidence(p: WalletProfile): number {
  // Confidence in our score — higher when we have more data signals
  let signals = 0;
  if (p.totalTxCount > 0) signals++;
  if (p.uniqueContractsInteracted > 0) signals++;
  if (p.uniqueDaysActive > 0) signals++;
  if (p.fundingSources.length > 0) signals++;
  if (p.chainsActive.length > 1) signals++;
  if (p.tokenTransferCount > 0) signals++;
  if (p.nftInteractions > 0) signals++;
  return Math.round((signals / 7) * 100) / 100;
}

function labelFromScore(score: number): "human" | "suspicious" | "likely_bot" {
  if (score >= 60) return "human";
  if (score >= 30) return "suspicious";
  return "likely_bot";
}
