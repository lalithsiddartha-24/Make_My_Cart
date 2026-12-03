import type { Retailer } from "./requirements";

export type Plan = "GUEST" | "FREE" | "PRO";

export interface PlanLimits {
  /** Agent tasks allowed per period. */
  tasks: number;
  /** "lifetime" for guests (no reset), "month" for accounts. */
  period: "lifetime" | "month";
  /** Hard cap on live-browser time per task. */
  browserSecondsPerTask: number;
  /** Hard cap on agent loop iterations per task. */
  maxAgentSteps: number;
  retailers: readonly Retailer[];
  /** Chat messages per minute (abuse guard, not a billing limit). */
  chatPerMinute: number;
}

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  GUEST: {
    tasks: 2,
    period: "lifetime",
    browserSecondsPerTask: 120,
    maxAgentSteps: 15,
    retailers: ["BESTBUY"],
    chatPerMinute: 6,
  },
  FREE: {
    tasks: 5,
    period: "month",
    browserSecondsPerTask: 180,
    maxAgentSteps: 20,
    retailers: ["BESTBUY"],
    chatPerMinute: 10,
  },
  PRO: {
    tasks: 50,
    period: "month",
    browserSecondsPerTask: 480,
    maxAgentSteps: 40,
    retailers: ["BESTBUY", "EBAY"],
    chatPerMinute: 20,
  },
};

/**
 * Start of the usage period that `now` falls in. Monthly periods start at
 * 00:00 UTC on the 1st; guests have a single lifetime period (epoch).
 */
export function periodStart(plan: Plan, now: Date = new Date()): Date {
  if (PLAN_LIMITS[plan].period === "lifetime") return new Date(0);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/** When the current period ends, or null for lifetime plans. */
export function periodEnd(plan: Plan, now: Date = new Date()): Date | null {
  if (PLAN_LIMITS[plan].period === "lifetime") return null;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

export interface QuotaStatus {
  plan: Plan;
  used: number;
  limit: number;
  remaining: number;
  resetsAt: Date | null;
}

export function quotaStatus(plan: Plan, used: number, now: Date = new Date()): QuotaStatus {
  const limit = PLAN_LIMITS[plan].tasks;
  return {
    plan,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    resetsAt: periodEnd(plan, now),
  };
}
