import test from "node:test";
import assert from "node:assert/strict";
import {
  copyRateLimitHeaders,
  EXPOSED_RATE_LIMIT_HEADERS,
  isRateLimitHeader,
} from "./rateLimitHeaders.mjs";

function fakeRes() {
  const headers = {};
  return {
    headersSent: false,
    headers,
    setHeader(key, value) {
      headers[key.toLowerCase()] = value;
    },
  };
}

test("recognises the quota headers only", () => {
  assert.ok(isRateLimitHeader("X-RateLimit-Remaining-Minute"));
  assert.ok(isRateLimitHeader("ratelimit-reset"));
  assert.ok(isRateLimitHeader("Retry-After"));
  assert.ok(isRateLimitHeader("x-should-retry"));
  assert.ok(!isRateLimitHeader("content-type"));
  assert.ok(!isRateLimitHeader("authorization"));
});

test("copies from a fetch Headers object", () => {
  const res = fakeRes();
  const upstream = new Headers({
    "x-ratelimit-limit-minute": "60",
    "x-ratelimit-remaining-minute": "58",
    "content-type": "text/event-stream",
    "set-cookie": "secret=1",
  });
  assert.equal(copyRateLimitHeaders(upstream, res), 2);
  assert.deepEqual(res.headers, {
    "x-ratelimit-limit-minute": "60",
    "x-ratelimit-remaining-minute": "58",
  });
});

test("copies from a plain object (openai APIError.headers)", () => {
  const res = fakeRes();
  copyRateLimitHeaders({ "retry-after": "30", "x-ratelimit-scope": "user", server: "x" }, res);
  assert.deepEqual(res.headers, { "retry-after": "30", "x-ratelimit-scope": "user" });
});

test("does nothing once headers are sent", () => {
  const res = fakeRes();
  res.headersSent = true;
  assert.equal(copyRateLimitHeaders({ "retry-after": "1" }, res), 0);
});

test("exposes the documented names", () => {
  assert.ok(EXPOSED_RATE_LIMIT_HEADERS.includes("x-ratelimit-remaining-day"));
  assert.ok(EXPOSED_RATE_LIMIT_HEADERS.includes("retry-after"));
});
