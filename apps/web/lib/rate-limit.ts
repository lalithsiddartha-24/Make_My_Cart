/**
 * Fixed-window rate limiter on Redis: one counter per (key, window).
 * INCR + PEXPIRE run in one MULTI so a counter can never be left without a TTL.
 *
 * Fixed windows allow up to 2x the limit across a window boundary; that's
 * fine for an abuse guard. Billing limits use the quota service instead.
 */

/** The subset of ioredis this needs, so tests can pass a fake. */
export interface RateLimitPipeline {
  incr(key: string): RateLimitPipeline;
  pexpire(key: string, ms: number, mode: "NX"): RateLimitPipeline;
  pttl(key: string): RateLimitPipeline;
  exec(): Promise<[Error | null, unknown][] | null>;
}
export interface RateLimitRedis {
  multi(): RateLimitPipeline;
}

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  /** Milliseconds until the window resets. */
  retryAfterMs: number;
}

export async function rateLimit(
  redis: RateLimitRedis,
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const bucket = `rl:${key}`;
  const results = await redis
    .multi()
    .incr(bucket)
    .pexpire(bucket, windowMs, "NX")
    .pttl(bucket)
    .exec();
  if (!results) throw new Error("rate limit transaction aborted");
  const [[incrErr, count], , [, ttl]] = results;
  if (incrErr) throw incrErr;
  const used = Number(count);
  const ms = Number(ttl);
  return {
    ok: used <= limit,
    limit,
    remaining: Math.max(0, limit - used),
    retryAfterMs: ms > 0 ? ms : windowMs,
  };
}
