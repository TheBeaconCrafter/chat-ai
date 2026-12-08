import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "i18next";
import {
  buildRateLimitMessage,
  exhaustedWindow,
  getRateLimitSnapshot,
  isRateLimitError,
  parseRateLimitHeaders,
  parseSeconds,
  rateLimitErrorMessage,
  rateLimitRecordingFetch,
  recentRateLimitHit,
  recordRateLimits,
  resetRateLimits,
  subscribeRateLimits,
} from "../rateLimits";

const t = (key, options) => i18n.getFixedT("en")(key, options);
const NOW = 1_700_000_000_000;

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
beforeEach(() => resetRateLimits());

describe("parseRateLimitHeaders", () => {
  it("reads every documented window", () => {
    const info = parseRateLimitHeaders(
      new Headers({
        "x-ratelimit-limit-minute": "60",
        "x-ratelimit-remaining-minute": "58",
        "x-ratelimit-limit-day": "1000",
        "x-ratelimit-remaining-day": "940",
        "ratelimit-reset": "42",
      }),
      NOW
    );
    expect(info.windows).toEqual({
      minute: { limit: 60, remaining: 58 },
      day: { limit: 1000, remaining: 940 },
    });
    expect(info.reset).toBe(42);
    expect(info.scope).toBeNull();
  });

  it("reads the 429 extras from a plain object", () => {
    const info = parseRateLimitHeaders(
      { "X-RateLimit-Scope": "Organisation", "Retry-After": "120", "x-should-retry": "false" },
      NOW
    );
    expect(info.scope).toBe("organisation");
    expect(info.retryAfter).toBe(120);
    expect(info.shouldRetry).toBe(false);
  });

  it("returns null when no quota header is present", () => {
    expect(parseRateLimitHeaders(new Headers({ "content-type": "text/plain" }))).toBeNull();
    expect(parseRateLimitHeaders(undefined)).toBeNull();
  });

  it("accepts seconds, epoch seconds and HTTP dates", () => {
    expect(parseSeconds("30", NOW)).toBe(30);
    expect(parseSeconds(String(NOW / 1000 + 90), NOW)).toBe(90);
    expect(parseSeconds(new Date(NOW + 60_000).toUTCString(), NOW)).toBe(60);
    expect(parseSeconds("soon", NOW)).toBeNull();
  });
});

describe("store", () => {
  it("records windows, keeps unseen ones and notifies subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeRateLimits(listener);
    recordRateLimits(
      new Headers({ "x-ratelimit-limit-day": "1000", "x-ratelimit-remaining-day": "940" }),
      200,
      NOW
    );
    recordRateLimits(
      new Headers({ "x-ratelimit-limit-minute": "60", "x-ratelimit-remaining-minute": "59" }),
      200,
      NOW + 1
    );
    const snap = getRateLimitSnapshot();
    expect(snap.windows.day.remaining).toBe(940);
    expect(snap.windows.minute.remaining).toBe(59);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("ignores answers without quota headers", () => {
    const before = getRateLimitSnapshot();
    recordRateLimits(new Headers(), 200, NOW);
    expect(getRateLimitSnapshot()).toBe(before);
  });

  it("remembers a 429 for callers whose error lost the headers", () => {
    recordRateLimits(new Headers({ "x-ratelimit-scope": "user", "retry-after": "5" }), 429, NOW);
    expect(recentRateLimitHit(15000, NOW + 1000)?.scope).toBe("user");
    expect(recentRateLimitHit(15000, NOW + 60_000)).toBeNull();
  });

  it("records through the fetch wrapper and returns the response untouched", async () => {
    const response = new Response("ok", {
      headers: { "x-ratelimit-limit-hour": "100", "x-ratelimit-remaining-hour": "10" },
    });
    const wrapped = rateLimitRecordingFetch(vi.fn().mockResolvedValue(response));
    expect(await wrapped("/chat/completions", {})).toBe(response);
    expect(getRateLimitSnapshot().windows.hour).toMatchObject({ limit: 100, remaining: 10 });
  });
});

describe("429 messages", () => {
  it("names the scope, the exhausted window and the reset", () => {
    const info = parseRateLimitHeaders(
      {
        "x-ratelimit-scope": "organisation",
        "x-ratelimit-limit-minute": "60",
        "x-ratelimit-remaining-minute": "0",
        "x-ratelimit-limit-day": "1000",
        "x-ratelimit-remaining-day": "0",
        "retry-after": String(4 * 3600),
      },
      NOW
    );
    expect(exhaustedWindow(info)).toBe("day");
    expect(buildRateLimitMessage(info, t)).toBe(
      "Your organisation's daily limit is reached. It resets in 4 h."
    );
  });

  it("falls back to ratelimit-reset and a generic window", () => {
    const info = parseRateLimitHeaders({ "x-ratelimit-scope": "user", "ratelimit-reset": "45" }, NOW);
    expect(buildRateLimitMessage(info, t)).toBe("Your request limit is reached. It resets in 45 s.");
  });

  it("still says something without any header", () => {
    expect(buildRateLimitMessage(null, t)).toBe("Your request limit is reached.");
  });

  it("detects 429 errors from status or message", () => {
    expect(isRateLimitError({ status: 429 })).toBe(true);
    expect(isRateLimitError(new Error("429 Too Many Requests"))).toBe(true);
    expect(isRateLimitError({ status: 500, message: "boom" })).toBe(false);
  });

  it("uses the error's headers, else the last recorded 429", () => {
    const withHeaders = Object.assign(new Error("429 limit"), {
      status: 429,
      headers: new Headers({
        "x-ratelimit-scope": "token",
        "x-ratelimit-limit-month": "10",
        "x-ratelimit-remaining-month": "0",
      }),
    });
    expect(rateLimitErrorMessage(withHeaders, t)).toBe("This API key's monthly limit is reached.");

    recordRateLimits(
      new Headers({
        "x-ratelimit-scope": "user",
        "x-ratelimit-limit-hour": "50",
        "x-ratelimit-remaining-hour": "0",
        "retry-after": "600",
      }),
      429
    );
    expect(rateLimitErrorMessage(new Error("429 status code (no body)"), t)).toBe(
      "Your hourly limit is reached. It resets in 10 min."
    );
    expect(rateLimitErrorMessage(new Error("500 boom"), t)).toBeNull();
  });

  it("builds a German sentence", () => {
    const de = (key, options) => i18n.getFixedT("de")(key, options);
    const info = parseRateLimitHeaders(
      { "x-ratelimit-scope": "organisation", "x-ratelimit-limit-day": "5", "x-ratelimit-remaining-day": "0", "retry-after": "7200" },
      NOW
    );
    expect(buildRateLimitMessage(info, de)).toBe(
      "Das Tageslimit Ihrer Organisation ist erreicht. Es wird in 2 h zurückgesetzt."
    );
  });
});

describe("SAIA gateway header names", () => {
  it("reads the requests-<window> headers and their own resets", () => {
    const info = parseRateLimitHeaders(
      new Headers({
        "x-ratelimit-limit-requests-10s": "10",
        "x-ratelimit-remaining-requests-10s": "9",
        "x-ratelimit-limit-requests-day": "800",
        "x-ratelimit-remaining-requests-day": "767",
        "x-ratelimit-reset-requests-day": "8217",
      }),
    );
    expect(info.windows["10s"]).toEqual({ limit: 10, remaining: 9 });
    expect(info.windows.day).toEqual({ limit: 800, remaining: 767, reset: 8217 });
  });
});
