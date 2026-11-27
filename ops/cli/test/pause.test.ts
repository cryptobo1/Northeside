import { describe, expect, it } from "vitest";
import { pauseKey, pausePlan } from "../src/pause";

const deployment = {
  matchweeks: "0x0000000000000000000000000000000000000001",
  hostRewards: "0x0000000000000000000000000000000000000002",
  nsdRewards: "0x0000000000000000000000000000000000000003",
  badges: "0x0000000000000000000000000000000000000004",
} as const;
const PAUSER = "0x" + "aa".repeat(32);
const OPERATOR = "0x" + "bb".repeat(32);

describe("cli pause targets", () => {
  it("maps every target to its contract", () => {
    expect(pausePlan("matchweeks", deployment)).toMatchObject({ address: deployment.matchweeks, abi: "matchweeks" });
    expect(pausePlan("rewards", deployment)).toMatchObject({ address: deployment.hostRewards, abi: "hostRewards" });
    expect(pausePlan("nsd", deployment)).toMatchObject({ address: deployment.nsdRewards, abi: "nsdRewards" });
    expect(pausePlan("badges", deployment)).toMatchObject({ address: deployment.badges, abi: "badges" });
  });

  it("refuses unknown targets and contracts that are not configured", () => {
    expect(() => pausePlan("identity", deployment)).toThrow(/matchweeks, rewards, nsd, badges/);
    expect(() => pausePlan(undefined, deployment)).toThrow();
    expect(() => pausePlan("nsd", { matchweeks: deployment.matchweeks, hostRewards: deployment.hostRewards })).toThrow(/NSD_REWARDS_ADDRESS/);
    expect(() => pausePlan("badges", { matchweeks: deployment.matchweeks, hostRewards: deployment.hostRewards })).toThrow(/BADGES_ADDRESS/);
  });

  it("prefers the pauser key and falls back to the operator only where it holds PAUSER_ROLE", () => {
    const mw = pausePlan("matchweeks", deployment);
    expect(pauseKey(mw, "pause", { PAUSER_PRIVATE_KEY: PAUSER, OPERATOR_PRIVATE_KEY: OPERATOR })).toBe(PAUSER);
    expect(pauseKey(mw, "pause", { OPERATOR_PRIVATE_KEY: OPERATOR })).toBe(OPERATOR);
    expect(() => pauseKey(mw, "pause", {})).toThrow(/PAUSER_PRIVATE_KEY or OPERATOR_PRIVATE_KEY/);

    const nsd = pausePlan("nsd", deployment);
    expect(pauseKey(nsd, "pause", { PAUSER_PRIVATE_KEY: PAUSER })).toBe(PAUSER);
    expect(() => pauseKey(nsd, "pause", { OPERATOR_PRIVATE_KEY: OPERATOR })).toThrow(/operator does not hold PAUSER_ROLE/);
  });

  it("leaves unpausing NSDRewards and badges to the admin wallet", () => {
    expect(() => pauseKey(pausePlan("nsd", deployment), "unpause", { PAUSER_PRIVATE_KEY: PAUSER })).toThrow(/only the admin/);
    expect(() => pauseKey(pausePlan("badges", deployment), "unpause", { PAUSER_PRIVATE_KEY: PAUSER })).toThrow(/only the admin/);
    expect(pauseKey(pausePlan("rewards", deployment), "unpause", { PAUSER_PRIVATE_KEY: PAUSER })).toBe(PAUSER);
  });
});
