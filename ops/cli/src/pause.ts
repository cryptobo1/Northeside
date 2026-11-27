import type { Address } from "viem";

/** Contracts the CLI can pause. IdentityAdapter v1 on mainnet has no pause, so it is not listed. */
export const PAUSE_TARGETS = ["matchweeks", "rewards", "nsd", "badges"] as const;
export type PauseTarget = (typeof PAUSE_TARGETS)[number];

interface PauseDeployment {
  matchweeks: Address;
  hostRewards: Address;
  nsdRewards?: Address;
  badges?: Address;
}

export interface PausePlan {
  target: PauseTarget;
  address: Address;
  /** Which generated ABI to call `pause`/`unpause` on. */
  abi: "matchweeks" | "hostRewards" | "nsdRewards" | "badges";
  /**
   * The v1 Matchweeks and HostRewards on mainnet let the pauser unpause. NSDRewards and
   * NorthesideBadges were deployed with admin-only unpause, and the admin key never sits in an env.
   */
  pauserCanUnpause: boolean;
  /** The operator holds PAUSER_ROLE only on the v1 Matchweeks and HostRewards. */
  operatorIsPauser: boolean;
}

export function pausePlan(target: string | undefined, d: PauseDeployment): PausePlan {
  switch (target) {
    case "matchweeks":
      return { target, address: d.matchweeks, abi: "matchweeks", pauserCanUnpause: true, operatorIsPauser: true };
    case "rewards":
      return { target, address: d.hostRewards, abi: "hostRewards", pauserCanUnpause: true, operatorIsPauser: true };
    case "nsd":
      if (!d.nsdRewards) throw new Error("NSD_REWARDS_ADDRESS (or NEXT_PUBLIC_NSD_REWARDS_ADDRESS) is not set");
      return { target, address: d.nsdRewards, abi: "nsdRewards", pauserCanUnpause: false, operatorIsPauser: false };
    case "badges":
      if (!d.badges) throw new Error("BADGES_ADDRESS (or NEXT_PUBLIC_BADGES_ADDRESS) is not set");
      return { target, address: d.badges, abi: "badges", pauserCanUnpause: false, operatorIsPauser: false };
    default:
      throw new Error(`pause target must be one of: ${PAUSE_TARGETS.join(", ")}`);
  }
}

/**
 * Picks the key for a pause or unpause, or explains why the CLI cannot do it. The operator key is a
 * fallback only where the operator really holds PAUSER_ROLE (v1 Matchweeks and HostRewards).
 */
export function pauseKey(
  plan: PausePlan,
  action: "pause" | "unpause",
  env: { PAUSER_PRIVATE_KEY?: string; OPERATOR_PRIVATE_KEY?: string },
): `0x${string}` {
  if (action === "unpause" && !plan.pauserCanUnpause) {
    throw new Error(
      `only the admin can unpause ${plan.target}: call unpause() on ${plan.address} from the admin wallet (the admin key never goes in an env)`,
    );
  }
  const key = env.PAUSER_PRIVATE_KEY || (plan.operatorIsPauser ? env.OPERATOR_PRIVATE_KEY : undefined);
  if (!key) {
    throw new Error(
      plan.operatorIsPauser
        ? "PAUSER_PRIVATE_KEY or OPERATOR_PRIVATE_KEY is required"
        : `PAUSER_PRIVATE_KEY is required: the operator does not hold PAUSER_ROLE on ${plan.target}`,
    );
  }
  return key as `0x${string}`;
}
