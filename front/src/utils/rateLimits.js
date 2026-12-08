// Remaining request quota, read from the headers the SAIA gateway sets on every
// answer (`x-ratelimit-limit-<window>` / `x-ratelimit-remaining-<window>`, plus
// `ratelimit-reset`) and the extra ones of a 429 (`x-ratelimit-scope`,
// `retry-after`, `x-should-retry`). `back` forwards and exposes them.
//
// The SAIA gateway names its request windows `requests-10s`, `requests-hour`
// and `requests-day` (`x-ratelimit-limit-requests-day`, with a per-window
// `x-ratelimit-reset-requests-day` in seconds); the bare form
// (`x-ratelimit-limit-day`) is accepted as well.
//
// The store is a tiny module-level snapshot for `useSyncExternalStore`. The last
// snapshot is kept in localStorage (`chatai.rateLimits`) so the Usage tab has
// something to show after a reload; it is a per-viewer cache, nothing reads it
// but this module.

export const RATE_LIMIT_WINDOWS = ["10s", "minute", "hour", "day", "month"];

// Seconds per window: used to pick the binding limit (the longest exhausted one).
const WINDOW_SECONDS = { "10s": 10, minute: 60, hour: 3600, day: 86400, month: 2592000 };

const headerNames = (kind, window) => [
  `x-ratelimit-${kind}-requests-${window}`,
  `x-ratelimit-${kind}-${window}`,
];

const firstHeader = (headers, names) => {
  for (const name of names) {
    const value = readHeader(headers, name);
    if (value !== null && value !== undefined && value !== "") return value;
  }
  return null;
};

const readHeader = (headers, name) => {
  if (!headers) return null;
  if (typeof headers.get === "function") return headers.get(name);
  if (typeof headers === "object") {
    const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
    return key ? headers[key] : null;
  }
  return null;
};

const toInt = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number.parseFloat(String(value).split(",")[0]);
  return Number.isFinite(number) ? Math.max(0, Math.round(number)) : null;
};

// `Retry-After` is either seconds or an HTTP date; `ratelimit-reset` is seconds
// until the reset (IETF draft) but some gateways send an epoch timestamp.
export function parseSeconds(value, now = Date.now()) {
  if (value === null || value === undefined || value === "") return null;
  const text = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(text)) {
    const number = Number.parseFloat(text);
    // An epoch (seconds) rather than a delta
    if (number > 1e9) return Math.max(0, Math.round(number - now / 1000));
    return Math.max(0, Math.round(number));
  }
  const date = Date.parse(text);
  if (Number.isFinite(date)) return Math.max(0, Math.round((date - now) / 1000));
  return null;
}

/**
 * Parses the quota headers of one response. Returns `null` when the response
 * carried none, so a caller never shows an empty meter.
 */
export function parseRateLimitHeaders(headers, now = Date.now()) {
  if (!headers) return null;
  const windows = {};
  for (const window of RATE_LIMIT_WINDOWS) {
    const limit = toInt(firstHeader(headers, headerNames("limit", window)));
    const remaining = toInt(firstHeader(headers, headerNames("remaining", window)));
    if (limit === null && remaining === null) continue;
    const reset = parseSeconds(firstHeader(headers, headerNames("reset", window)), now);
    windows[window] = reset === null ? { limit, remaining } : { limit, remaining, reset };
  }
  const scope = readHeader(headers, "x-ratelimit-scope");
  const reset = parseSeconds(readHeader(headers, "ratelimit-reset"), now);
  const retryAfter = parseSeconds(readHeader(headers, "retry-after"), now);
  const shouldRetryRaw = readHeader(headers, "x-should-retry");
  const info = {
    windows,
    scope: scope ? String(scope).trim().toLowerCase() : null,
    reset,
    retryAfter,
    shouldRetry: shouldRetryRaw == null ? null : String(shouldRetryRaw) === "true",
  };
  const empty =
    !Object.keys(windows).length &&
    !info.scope &&
    info.reset === null &&
    info.retryAfter === null &&
    info.shouldRetry === null;
  return empty ? null : info;
}

// ---- store ---------------------------------------------------------------

const STORAGE_KEY = "chatai.rateLimits";
const emptySnapshot = () => ({ windows: {}, updatedAt: null, limited: null });

const loadSnapshot = () => {
  try {
    const stored = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? "null");
    if (stored && typeof stored.windows === "object" && stored.windows) {
      return { windows: stored.windows, updatedAt: stored.updatedAt ?? null, limited: null };
    }
  } catch {
    // An unreadable cache is just an empty meter
  }
  return emptySnapshot();
};

const saveSnapshot = (value) => {
  try {
    globalThis.localStorage?.setItem(
      STORAGE_KEY,
      JSON.stringify({ windows: value.windows, updatedAt: value.updatedAt }),
    );
  } catch {
    // Storage can be unavailable (private mode); the meter still works in memory
  }
};

let snapshot = loadSnapshot();
const listeners = new Set();

const emit = () => listeners.forEach((listener) => listener());

export function subscribeRateLimits(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getRateLimitSnapshot() {
  return snapshot;
}

export function resetRateLimits() {
  snapshot = emptySnapshot();
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  emit();
}

/**
 * Records the quota headers of a response. Windows that this response did not
 * report keep their last value; a 429 is remembered as `limited` so a caller
 * whose error lost the headers (the agent's model client) can still explain it.
 */
export function recordRateLimits(headers, status, now = Date.now()) {
  const info = parseRateLimitHeaders(headers, now);
  if (!info) return null;
  const resetAt = info.reset !== null ? now + info.reset * 1000 : null;
  const windows = { ...snapshot.windows };
  for (const [name, value] of Object.entries(info.windows)) {
    const ownReset = value.reset !== undefined ? now + value.reset * 1000 : resetAt;
    windows[name] = { limit: value.limit, remaining: value.remaining, resetAt: ownReset };
  }
  snapshot = {
    windows,
    updatedAt: now,
    limited: status === 429 ? { ...info, at: now } : snapshot.limited,
  };
  saveSnapshot(snapshot);
  emit();
  return info;
}

/** A fetch that records the quota headers of every answer it returns. */
export function rateLimitRecordingFetch(baseFetch = (...args) => globalThis.fetch(...args)) {
  return async (input, init) => {
    const response = await baseFetch(input, init);
    try {
      recordRateLimits(response?.headers, response?.status);
    } catch {
      // Quota bookkeeping must never break a request
    }
    return response;
  };
}

/** The last 429 seen within `maxAgeMs`, or null. */
export function recentRateLimitHit(maxAgeMs = 15000, now = Date.now()) {
  const hit = snapshot.limited;
  return hit && now - hit.at <= maxAgeMs ? hit : null;
}

// ---- messages ------------------------------------------------------------

/** The window that blocked the request: the longest one with nothing left. */
export function exhaustedWindow(info) {
  const entries = Object.entries(info?.windows ?? {}).filter(
    ([, value]) => value?.remaining === 0
  );
  if (!entries.length) return null;
  entries.sort(([a], [b]) => WINDOW_SECONDS[b] - WINDOW_SECONDS[a]);
  return entries[0][0];
}

/** Seconds until the limit resets: Retry-After first, then ratelimit-reset. */
export function resetSeconds(info) {
  if (!info) return null;
  if (info.retryAfter !== null && info.retryAfter !== undefined) return info.retryAfter;
  if (info.reset !== null && info.reset !== undefined) return info.reset;
  return null;
}

/** "45 s", "12 min", "4 h", "2 d" through the `rate_limits.time.*` keys. */
export function formatDuration(seconds, t) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s < 60) return t("rate_limits.time.seconds", { count: Math.max(1, s) });
  if (s < 3600) return t("rate_limits.time.minutes", { count: Math.round(s / 60) });
  if (s < 86400) return t("rate_limits.time.hours", { count: Math.round(s / 3600) });
  return t("rate_limits.time.days", { count: Math.round(s / 86400) });
}

const SCOPES = ["user", "organisation", "token"];
const normaliseScope = (scope) => {
  if (!scope) return "unknown";
  if (scope === "organization" || scope === "org") return "organisation";
  return SCOPES.includes(scope) ? scope : "unknown";
};

/**
 * A readable sentence for a 429, e.g. "Your organisation's daily limit is
 * reached. It resets in 4 h." Falls back to a generic sentence when the
 * response carried no quota headers.
 */
export function buildRateLimitMessage(info, t) {
  const window = exhaustedWindow(info) ?? "generic";
  const scope = normaliseScope(info?.scope);
  const reached = t("rate_limits.reached", {
    subject: t(`rate_limits.subject.${scope}`),
    window: t(`rate_limits.window.${window}`),
  })
    .replace(/\s+/g, " ")
    .trim();
  const seconds = resetSeconds(info);
  if (seconds === null) return reached;
  return `${reached} ${t("rate_limits.resets_in", { time: formatDuration(seconds, t) })}`;
}

/** True for an error that is an HTTP 429. */
export function isRateLimitError(error) {
  const status = Number(error?.status ?? error?.code);
  if (status === 429) return true;
  const text = String(error?.message ?? error ?? "");
  return /^429\b/.test(text) || /\b429\b.*(rate|limit|too many)/i.test(text);
}

/**
 * The 429 text for an error, or null when it is not one. Reads the error's own
 * headers, otherwise the last 429 the store saw.
 */
export function rateLimitErrorMessage(error, t, now = Date.now()) {
  if (!isRateLimitError(error)) return null;
  const info = parseRateLimitHeaders(error?.headers, now) ?? recentRateLimitHit(15000, now);
  return buildRateLimitMessage(info, t);
}
