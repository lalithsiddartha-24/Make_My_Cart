import { describe, expect, it } from "vitest";

import { rateLimit, type RateLimitPipeline, type RateLimitRedis } from "../rate-limit";

/** In-memory stand-in for the Redis commands the limiter uses. */
function fakeRedis(now: () => number): RateLimitRedis {
  const store = new Map<string, { count: number; expiresAt: number | null }>();
  const get = (k: string) => {
    const e = store.get(k);
    if (e?.expiresAt != null && e.expiresAt <= now()) store.delete(k);
    return store.get(k);
  };
  return {
    multi() {
      const ops: (() => unknown)[] = [];
      const p: RateLimitPipeline = {
        incr(k) {
          ops.push(() => {
            const e = get(k) ?? { count: 0, expiresAt: null };
            e.count++;
            store.set(k, e);
            return e.count;
          });
          return p;
        },
        pexpire(k, ms) {
          ops.push(() => {
            const e = get(k);
            if (e && e.expiresAt == null) e.expiresAt = now() + ms; // NX
            return 1;
          });
          return p;
        },
        pttl(k) {
          ops.push(() => {
            const e = get(k);
            return e?.expiresAt != null ? e.expiresAt - now() : -1;
          });
          return p;
        },
        async exec() {
          return ops.map((op) => [null, op()] as [null, unknown]);
        },
      };
      return p;
    },
  };
}

describe("rateLimit", () => {
  it("allows up to the limit, then blocks until the window resets", async () => {
    let t = 1_000;
    const redis = fakeRedis(() => t);
    for (let i = 0; i < 3; i++) {
      expect((await rateLimit(redis, "u1", 3, 60_000)).ok).toBe(true);
    }
    const blocked = await rateLimit(redis, "u1", 3, 60_000);
    expect(blocked).toMatchObject({ ok: false, remaining: 0 });
    expect(blocked.retryAfterMs).toBe(60_000);

    t += 30_000;
    expect((await rateLimit(redis, "u1", 3, 60_000)).retryAfterMs).toBe(30_000);

    t += 30_000;
    expect(await rateLimit(redis, "u1", 3, 60_000)).toMatchObject({ ok: true, remaining: 2 });
  });

  it("keeps separate counters per key", async () => {
    const redis = fakeRedis(() => 0);
    await rateLimit(redis, "a", 1, 1000);
    expect((await rateLimit(redis, "a", 1, 1000)).ok).toBe(false);
    expect((await rateLimit(redis, "b", 1, 1000)).ok).toBe(true);
  });

  it("surfaces Redis errors instead of silently allowing", async () => {
    const redis: RateLimitRedis = {
      multi() {
        const p: RateLimitPipeline = {
          incr: () => p,
          pexpire: () => p,
          pttl: () => p,
          exec: async () => [[new Error("down"), null], [null, 1], [null, -1]],
        };
        return p;
      },
    };
    await expect(rateLimit(redis, "x", 1, 1000)).rejects.toThrow("down");
  });
});
