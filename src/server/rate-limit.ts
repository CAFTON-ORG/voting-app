import "server-only";

import { env } from "@/lib/env";

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };
type Options = { limit: number; windowMs: number };

type Entry = { count: number; resetAt: number };
const globalForLimits = globalThis as unknown as { __rateLimits?: Map<string, Entry> };
const entries = (globalForLimits.__rateLimits ??= new Map<string, Entry>());
/** How many counters are kept before the finished ones are cleared out. */
const SWEEP_AT = 10_000;

function sweep(now: number) {
  if (entries.size < SWEEP_AT) return;
  for (const [key, entry] of entries) if (entry.resetAt <= now) entries.delete(key);
}

/** Fixed window, per process. Fine for one server; use Upstash (below) for several. */
function memoryLimit(key: string, { limit, windowMs }: Options, now: number): RateLimitResult {
  const entry = entries.get(key);

  if (!entry || entry.resetAt <= now) {
    sweep(now);
    entries.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  entry.count += 1;
  return {
    allowed: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
    retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
  };
}

/**
 * Fixed window shared across instances, in Redis over Upstash's HTTP API (so it also works on
 * serverless/edge where raw TCP Redis does not). One round trip: INCR, set the expiry only on the
 * first hit (NX), read the remaining TTL.
 */
async function upstashLimit(key: string, { limit, windowMs }: Options): Promise<RateLimitResult> {
  const response = await fetch(`${env.UPSTASH_REDIS_REST_URL}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["INCR", `rl:${key}`],
      ["PEXPIRE", `rl:${key}`, windowMs, "NX"],
      ["PTTL", `rl:${key}`],
    ]),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Upstash responded ${response.status}`);

  const [incr, , pttl] = (await response.json()) as { result: number }[];
  const count = incr.result;
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: Math.max(1, Math.ceil(pttl.result / 1000)),
  };
}

/**
 * Count one attempt against `key`. Uses Redis when UPSTASH_REDIS_REST_* is set, otherwise memory.
 * If Redis is unreachable it falls back to memory and logs, rather than locking everyone out
 * of sign-in because of an infrastructure blip.
 */
export async function rateLimit(key: string, options: Options, now = Date.now()): Promise<RateLimitResult> {
  if (env.UPSTASH_REDIS_REST_URL) {
    try {
      return await upstashLimit(key, options);
    } catch (error) {
      console.error("[rate-limit] Redis unavailable, using memory", error);
    }
  }
  return memoryLimit(key, options, now);
}

/**
 * Whether `key` has already used up its limit, without counting this look. For limits that count only failures: check
 * first, and call `rateLimit` only when the attempt turns out to be wrong.
 */
export async function checkLimit(key: string, { limit }: Options, now = Date.now()): Promise<RateLimitResult> {
  const of = (count: number, seconds: number): RateLimitResult => ({
    allowed: count < limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: count < limit ? 0 : Math.max(1, seconds),
  });
  if (env.UPSTASH_REDIS_REST_URL) {
    try {
      const response = await fetch(`${env.UPSTASH_REDIS_REST_URL}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify([
          ["GET", `rl:${key}`],
          ["PTTL", `rl:${key}`],
        ]),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`Upstash responded ${response.status}`);
      const [count, pttl] = (await response.json()) as { result: string | number | null }[];
      return of(Number(count.result ?? 0), Math.ceil(Number(pttl.result ?? 0) / 1000));
    } catch (error) {
      console.error("[rate-limit] Redis unavailable, using memory", error);
    }
  }
  const entry = entries.get(key);
  if (!entry || entry.resetAt <= now) return of(0, 0);
  return of(entry.count, Math.ceil((entry.resetAt - now) / 1000));
}

/** Forget a key, e.g. after a successful sign-in. */
export async function resetRateLimit(key: string): Promise<void> {
  entries.delete(key);
  if (!env.UPSTASH_REDIS_REST_URL) return;
  try {
    await fetch(`${env.UPSTASH_REDIS_REST_URL}/del/${encodeURIComponent(`rl:${key}`)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` },
      cache: "no-store",
    });
  } catch (error) {
    console.error("[rate-limit] could not reset key", error);
  }
}
