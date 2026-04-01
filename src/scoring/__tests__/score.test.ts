import { describe, it, expect } from "vitest";
import { computeScore } from "../score.js";
import type { WalletProfile } from "../types.js";

function makeProfile(overrides: Partial<WalletProfile> = {}): WalletProfile {
  return {
    address: "0x1234567890abcdef1234567890abcdef12345678",
    firstSeenTimestamp: Math.floor(Date.now() / 1000) - 86400 * 400,
    totalTxCount: 100,
    uniqueContractsInteracted: 25,
    uniqueDaysActive: 40,
    fundingSources: ["0xabc", "0xdef"],
    avgTimeBetweenTxs: 7200,
    chainsActive: ["ethereum", "arbitrum", "base"],
    tokenTransferCount: 30,
    nftInteractions: 5,
    ...overrides,
  };
}

describe("computeScore", () => {
  it("returns a score between 0 and 100", () => {
    const result = computeScore(makeProfile());
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("labels high scores as human", () => {
    const result = computeScore(makeProfile());
    expect(result.label).toBe("human");
    expect(result.score).toBeGreaterThanOrEqual(60);
  });

  it("labels fresh wallets with low activity as likely_bot", () => {
    const result = computeScore(
      makeProfile({
        firstSeenTimestamp: Math.floor(Date.now() / 1000) - 86400 * 2, // 2 days old
        totalTxCount: 3,
        uniqueContractsInteracted: 1,
        uniqueDaysActive: 1,
        fundingSources: [],
        chainsActive: ["ethereum"],
        tokenTransferCount: 0,
        nftInteractions: 0,
      })
    );
    expect(result.label).toBe("likely_bot");
    expect(result.score).toBeLessThan(30);
  });

  it("labels medium-activity wallets as suspicious", () => {
    const result = computeScore(
      makeProfile({
        firstSeenTimestamp: Math.floor(Date.now() / 1000) - 86400 * 60, // 60 days old
        totalTxCount: 15,
        uniqueContractsInteracted: 5,
        uniqueDaysActive: 8,
        chainsActive: ["ethereum"],
        tokenTransferCount: 5,
        nftInteractions: 0,
      })
    );
    expect(result.label).toBe("suspicious");
    expect(result.score).toBeGreaterThanOrEqual(30);
    expect(result.score).toBeLessThan(60);
  });

  it("includes correct breakdown keys", () => {
    const result = computeScore(makeProfile());
    expect(result.breakdown).toHaveProperty("walletAge");
    expect(result.breakdown).toHaveProperty("activityPattern");
    expect(result.breakdown).toHaveProperty("transactionDiversity");
    expect(result.breakdown).toHaveProperty("fundingSource");
    expect(result.breakdown).toHaveProperty("crossChainPresence");
  });

  it("each signal scores 0-20", () => {
    const result = computeScore(makeProfile());
    for (const val of Object.values(result.breakdown)) {
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(20);
    }
  });

  it("score equals sum of breakdown values", () => {
    const result = computeScore(makeProfile());
    const sum = Object.values(result.breakdown).reduce((a, b) => a + b, 0);
    expect(result.score).toBe(sum);
  });

  it("confidence is between 0 and 1", () => {
    const result = computeScore(makeProfile());
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });

  it("confidence is higher when more signals are available", () => {
    const rich = computeScore(makeProfile());
    const poor = computeScore(
      makeProfile({
        totalTxCount: 0,
        uniqueContractsInteracted: 0,
        uniqueDaysActive: 0,
        fundingSources: [],
        chainsActive: ["ethereum"],
        tokenTransferCount: 0,
        nftInteractions: 0,
      })
    );
    expect(rich.confidence).toBeGreaterThan(poor.confidence);
  });

  it("wallet age scoring tiers work correctly", () => {
    const now = Math.floor(Date.now() / 1000);

    const fresh = computeScore(makeProfile({ firstSeenTimestamp: now - 86400 * 1 }));
    expect(fresh.breakdown.walletAge).toBe(0);

    const month = computeScore(makeProfile({ firstSeenTimestamp: now - 86400 * 15 }));
    expect(month.breakdown.walletAge).toBe(4);

    const quarter = computeScore(makeProfile({ firstSeenTimestamp: now - 86400 * 60 }));
    expect(quarter.breakdown.walletAge).toBe(8);

    const halfYear = computeScore(makeProfile({ firstSeenTimestamp: now - 86400 * 120 }));
    expect(halfYear.breakdown.walletAge).toBe(12);

    const year = computeScore(makeProfile({ firstSeenTimestamp: now - 86400 * 300 }));
    expect(year.breakdown.walletAge).toBe(16);

    const old = computeScore(makeProfile({ firstSeenTimestamp: now - 86400 * 500 }));
    expect(old.breakdown.walletAge).toBe(20);
  });

  it("cross-chain scoring rewards multi-chain activity", () => {
    const single = computeScore(makeProfile({ chainsActive: ["ethereum"] }));
    const dual = computeScore(makeProfile({ chainsActive: ["ethereum", "arbitrum"] }));
    const triple = computeScore(makeProfile({ chainsActive: ["ethereum", "arbitrum", "base"] }));

    expect(dual.breakdown.crossChainPresence).toBeGreaterThan(single.breakdown.crossChainPresence);
    expect(triple.breakdown.crossChainPresence).toBeGreaterThan(dual.breakdown.crossChainPresence);
  });

  it("includes analyzedAt timestamp", () => {
    const result = computeScore(makeProfile());
    expect(result.analyzedAt).toBeDefined();
    expect(new Date(result.analyzedAt).getTime()).not.toBeNaN();
  });

  it("preserves the address in the result", () => {
    const addr = "0xdeadbeef12345678deadbeef12345678deadbeef";
    const result = computeScore(makeProfile({ address: addr }));
    expect(result.address).toBe(addr);
  });
});
