import { describe, expect, it } from "vitest";

import { PLAN_LIMITS, periodEnd, periodStart, quotaStatus } from "./plans";

describe("plan limits", () => {
  it("matches the agreed quota table", () => {
    expect(PLAN_LIMITS.GUEST).toMatchObject({ tasks: 2, period: "lifetime", browserSecondsPerTask: 120, maxAgentSteps: 15 });
    expect(PLAN_LIMITS.FREE).toMatchObject({ tasks: 5, period: "month", browserSecondsPerTask: 180, maxAgentSteps: 20 });
    expect(PLAN_LIMITS.PRO).toMatchObject({ tasks: 50, period: "month", browserSecondsPerTask: 480, maxAgentSteps: 40 });
    expect(PLAN_LIMITS.PRO.retailers).toContain("EBAY");
    expect(PLAN_LIMITS.FREE.retailers).not.toContain("EBAY");
  });
});

describe("periods", () => {
  const now = new Date("2026-12-31T23:59:59Z");

  it("monthly periods start on the 1st at 00:00 UTC", () => {
    expect(periodStart("FREE", now).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(periodEnd("PRO", now)?.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("guest usage never resets", () => {
    expect(periodStart("GUEST", now).getTime()).toBe(0);
    expect(periodEnd("GUEST", now)).toBeNull();
  });
});

describe("quotaStatus", () => {
  it("never reports negative remaining", () => {
    expect(quotaStatus("GUEST", 3)).toMatchObject({ used: 3, limit: 2, remaining: 0 });
    expect(quotaStatus("FREE", 1)).toMatchObject({ remaining: 4 });
  });
});
