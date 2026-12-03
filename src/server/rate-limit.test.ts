import { afterEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
  UPSTASH_REDIS_REST_URL: undefined as string | undefined,
  UPSTASH_REDIS_REST_TOKEN: undefined as string | undefined,
}));
vi.mock("@/lib/env", () => ({ env }));

import { checkLimit, rateLimit, resetRateLimit } from "./rate-limit";

const options = { limit: 3, windowMs: 60_000 };

afterEach(() => {
  env.UPSTASH_REDIS_REST_URL = undefined;
  env.UPSTASH_REDIS_REST_TOKEN = undefined;
});

describe("rateLimit (memory)", () => {
  it("allows up to the limit, then blocks with a retry time", async () => {
    const key = "test-a";
    const now = 1_000_000;
    expect((await rateLimit(key, options, now)).allowed).toBe(true);
    expect((await rateLimit(key, options, now)).allowed).toBe(true);
    expect((await rateLimit(key, options, now)).allowed).toBe(true);

    const blocked = await rateLimit(key, options, now + 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(59);
  });

  it("starts a fresh window after it elapses", async () => {
    const key = "test-b";
    for (let i = 0; i < 4; i++) await rateLimit(key, options, 0);
    expect((await rateLimit(key, options, 0)).allowed).toBe(false);
    expect((await rateLimit(key, options, 60_001)).allowed).toBe(true);
  });

  it("tracks keys independently and can be reset", async () => {
    for (let i = 0; i < 5; i++) await rateLimit("test-c", options, 0);
    expect((await rateLimit("test-c", options, 0)).allowed).toBe(false);
    expect((await rateLimit("test-d", options, 0)).allowed).toBe(true);

    await resetRateLimit("test-c");
    expect((await rateLimit("test-c", options, 0)).allowed).toBe(true);
  });
});

describe("rateLimit (Upstash Redis)", () => {
  function useRedis() {
    env.UPSTASH_REDIS_REST_URL = "https://redis.example.upstash.io";
    env.UPSTASH_REDIS_REST_TOKEN = "secret-token";
  }
  const reply = (count: number, pttlMs: number) =>
    new Response(JSON.stringify([{ result: count }, { result: 1 }, { result: pttlMs }]), { status: 200 });

  it("counts in Redis with one pipelined call and an expiry set only on the first hit", async () => {
    useRedis();
    const fetchMock = vi.fn().mockResolvedValue(reply(1, 60_000));
    vi.stubGlobal("fetch", fetchMock);

    const result = await rateLimit("redis-a", options);

    expect(result).toEqual({ allowed: true, remaining: 2, retryAfterSeconds: 60 });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://redis.example.upstash.io/pipeline");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret-token");
    expect(JSON.parse(init.body as string)).toEqual([
      ["INCR", "rl:redis-a"],
      ["PEXPIRE", "rl:redis-a", 60_000, "NX"],
      ["PTTL", "rl:redis-a"],
    ]);
  });

  it("blocks once Redis reports the limit exceeded, with the key's remaining TTL", async () => {
    useRedis();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(4, 12_400)));

    expect(await rateLimit("redis-b", options)).toEqual({ allowed: false, remaining: 0, retryAfterSeconds: 13 });
  });

  it("falls back to memory (and logs) when Redis is down, instead of locking everyone out", async () => {
    useRedis();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));

    const result = await rateLimit("redis-c", options);

    expect(result.allowed).toBe(true);
  });
});

describe("checkLimit", () => {
  it("looks without counting, so only failures need be counted", async () => {
    const key = "test-wrong-codes";
    for (let i = 0; i < 20; i++) expect((await checkLimit(key, options, 0)).allowed).toBe(true);
    for (let i = 0; i < 3; i++) await rateLimit(key, options, 0);
    expect(await checkLimit(key, options, 1000)).toMatchObject({ allowed: false, retryAfterSeconds: 59 });
    expect((await checkLimit(key, options, 60_001)).allowed).toBe(true);
  });
});
