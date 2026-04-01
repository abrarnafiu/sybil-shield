import { describe, it, expect, beforeEach } from "vitest";
import { memGet, memSet, memGetAll, memStats } from "../memory-store.js";
import type { WalletScore } from "../../scoring/types.js";

function makeScore(overrides: Partial<WalletScore> = {}): WalletScore {
  return {
    address: "0x1234567890abcdef1234567890abcdef12345678",
    score: 75,
    label: "human",
    breakdown: {
      walletAge: 16,
      activityPattern: 15,
      transactionDiversity: 14,
      fundingSource: 10,
      crossChainPresence: 20,
    },
    confidence: 0.71,
    analyzedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("memory-store", () => {
  it("stores and retrieves scores", () => {
    const score = makeScore({ address: "0xtest1" });
    memSet(score);
    const retrieved = memGet("0xtest1");
    expect(retrieved).not.toBeNull();
    expect(retrieved!.score).toBe(75);
  });

  it("returns null for unknown addresses", () => {
    expect(memGet("0xunknown")).toBeNull();
  });

  it("is case-insensitive", () => {
    memSet(makeScore({ address: "0xABCD" }));
    expect(memGet("0xabcd")).not.toBeNull();
  });

  it("tracks stats correctly", () => {
    memSet(makeScore({ address: "0xstat1", label: "human" }));
    memSet(makeScore({ address: "0xstat2", label: "likely_bot", score: 10 }));
    memSet(makeScore({ address: "0xstat3", label: "suspicious", score: 40 }));

    const stats = memStats();
    expect(stats.total).toBeGreaterThanOrEqual(3);
    expect(stats.human).toBeGreaterThanOrEqual(1);
    expect(stats.likely_bot).toBeGreaterThanOrEqual(1);
    expect(stats.suspicious).toBeGreaterThanOrEqual(1);
  });
});
