import { describe, it, expect } from "vitest";
import { fetchWalletProfile } from "../fetch-profile.js";

describe("fetchWalletProfile (mock/dev mode)", () => {
  it("returns a profile for any address", async () => {
    const profile = await fetchWalletProfile(
      "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"
    );
    expect(profile.address).toBe(
      "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"
    );
    expect(profile.totalTxCount).toBeGreaterThanOrEqual(0);
    expect(profile.chainsActive.length).toBeGreaterThanOrEqual(1);
  });

  it("returns deterministic results for the same address", async () => {
    const addr = "0x1234567890abcdef1234567890abcdef12345678";
    const p1 = await fetchWalletProfile(addr);
    const p2 = await fetchWalletProfile(addr);
    expect(p1.totalTxCount).toBe(p2.totalTxCount);
    expect(p1.uniqueContractsInteracted).toBe(p2.uniqueContractsInteracted);
  });

  it("generates different profiles for different addresses", async () => {
    const p1 = await fetchWalletProfile(
      "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
    );
    const p2 = await fetchWalletProfile(
      "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
    );
    // Profiles should differ (statistically)
    const same =
      p1.totalTxCount === p2.totalTxCount &&
      p1.uniqueContractsInteracted === p2.uniqueContractsInteracted;
    expect(same).toBe(false);
  });

  it("includes all required profile fields", async () => {
    const profile = await fetchWalletProfile(
      "0x0000000000000000000000000000000000000001"
    );
    expect(profile).toHaveProperty("address");
    expect(profile).toHaveProperty("firstSeenTimestamp");
    expect(profile).toHaveProperty("totalTxCount");
    expect(profile).toHaveProperty("uniqueContractsInteracted");
    expect(profile).toHaveProperty("uniqueDaysActive");
    expect(profile).toHaveProperty("fundingSources");
    expect(profile).toHaveProperty("avgTimeBetweenTxs");
    expect(profile).toHaveProperty("chainsActive");
    expect(profile).toHaveProperty("tokenTransferCount");
    expect(profile).toHaveProperty("nftInteractions");
  });
});
