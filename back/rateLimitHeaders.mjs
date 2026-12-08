// Quota headers the SAIA gateway sets on every answer (also on successful ones) and
// the extra ones it adds to a 429. The browser reads them to show the remaining
// quota and a readable "limit reached" message, so every proxied route forwards them.
export const RATE_LIMIT_HEADER_PATTERN = /^(x-ratelimit-|ratelimit-)/i;
export const RATE_LIMIT_EXTRA_HEADERS = ["retry-after", "x-should-retry"];

// Names the browser may read cross-origin (CORS `exposedHeaders`). A wildcard is not
// valid with credentials, so the known names are listed explicitly.
export const EXPOSED_RATE_LIMIT_HEADERS = [
  ...["minute", "hour", "day", "month"].flatMap((window) => [
    `x-ratelimit-limit-${window}`,
    `x-ratelimit-remaining-${window}`,
  ]),
  "x-ratelimit-scope",
  "ratelimit-reset",
  "ratelimit-limit",
  "ratelimit-remaining",
  "ratelimit-policy",
  ...RATE_LIMIT_EXTRA_HEADERS,
];

export function isRateLimitHeader(name) {
  const key = String(name || "").toLowerCase();
  return RATE_LIMIT_HEADER_PATTERN.test(key) || RATE_LIMIT_EXTRA_HEADERS.includes(key);
}

function entriesOf(headers) {
  if (!headers) return [];
  if (typeof headers.forEach === "function" && typeof headers.get === "function") {
    const out = [];
    headers.forEach((value, key) => out.push([key, value]));
    return out;
  }
  if (typeof headers === "object") return Object.entries(headers);
  return [];
}

// Copies the quota headers of an upstream answer (a fetch `Headers`, or the plain
// object the openai SDK attaches to an APIError) onto an Express response. Does
// nothing once the response has started.
export function copyRateLimitHeaders(source, res) {
  if (!res || res.headersSent) return 0;
  let copied = 0;
  for (const [key, value] of entriesOf(source)) {
    if (value == null || !isRateLimitHeader(key)) continue;
    res.setHeader(key, String(value));
    copied += 1;
  }
  return copied;
}
