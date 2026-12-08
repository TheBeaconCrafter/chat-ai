// Cold-starting models. The HPC scheduler answers a model that is not running yet
// with HTTP 503 "Model Not Loaded. Please try again in a few minutes." That is not
// a failure worth two quick retries: the model is being started, so the request is
// repeated every 10–15 s for up to two minutes, visibly, and stays abortable.
//
// The waiting state is a module store (`useSyncExternalStore`) so a watcher can
// show "<model> is starting on the cluster — retrying…" while it lasts.

export const COLD_START_PATTERN = /model\s+not\s+loaded/i;
export const COLD_START_MAX_WAIT_MS = 120_000;
const DELAYS_MS = [10_000, 12_000, 15_000];

export function isColdStartText(text) {
  return COLD_START_PATTERN.test(String(text ?? ""));
}

/** True for a 503 whose body says the model is not loaded. */
export function isColdStartResponse(status, text) {
  return Number(status) === 503 && isColdStartText(text);
}

/** True for an error produced by a cold-start answer (any client). */
export function isColdStartError(error) {
  if (!error) return false;
  if (error.coldStart) return true;
  const text = [
    error?.message,
    error?.error?.message,
    typeof error?.error === "string" ? error.error : "",
    typeof error === "string" ? error : "",
  ].join(" ");
  if (!isColdStartText(text)) return false;
  const status = Number(error?.status ?? error?.code);
  return !Number.isFinite(status) || status === 503 || /\b503\b/.test(text) || status === 0;
}

/** Delay before retry number `attempt` (0-based). */
export function coldStartDelay(attempt) {
  return DELAYS_MS[Math.min(attempt, DELAYS_MS.length - 1)];
}

// ---- store ---------------------------------------------------------------

let state = null;
let nextId = 1;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

export function subscribeColdStart(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getColdStartSnapshot() {
  return state;
}

function setWaiting(id, model, startedAt, attempt, nextRetryAt) {
  state = { id, model, startedAt, attempt, nextRetryAt };
  emit();
}

function clearWaiting(id) {
  if (state?.id !== id) return;
  state = null;
  emit();
}

export function resetColdStart() {
  state = null;
  emit();
}

/** Resolves true after `ms`, or false as soon as `signal` aborts. */
export function abortableSleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve(false);
    const timer = setTimeout(() => {
      signal?.removeEventListener?.("abort", onAbort);
      resolve(true);
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    signal?.addEventListener?.("abort", onAbort, { once: true });
  });
}

/**
 * One cold-start wait for a request. `next()` reports the wait, sleeps and
 * returns true when the caller should retry, false when the two minutes are up;
 * it throws `abortError()` when the signal aborts. `done()` clears the notice.
 */
export function createColdStartWait({ model, signal, now = () => Date.now(), abortError }) {
  const id = nextId++;
  const startedAt = now();
  let attempt = 0;
  return {
    async next() {
      const delay = coldStartDelay(attempt);
      if (now() - startedAt + delay > COLD_START_MAX_WAIT_MS) return false;
      attempt += 1;
      setWaiting(id, model, startedAt, attempt, now() + delay);
      const slept = await abortableSleep(delay, signal);
      if (!slept) {
        clearWaiting(id);
        throw abortError ? abortError() : new DOMException("The operation was aborted.", "AbortError");
      }
      return true;
    },
    get attempts() {
      return attempt;
    },
    done() {
      clearWaiting(id);
    },
  };
}

/**
 * A fetch that waits for a cold-starting model instead of failing at once. Used
 * by the browser agent, whose model client (pi-ai) has no hook of its own: the
 * wrapper sits below it, so the client only sees the final answer.
 */
export function coldStartFetch(baseFetch = (...args) => globalThis.fetch(...args), { model } = {}) {
  return async (input, init) => {
    let wait = null;
    try {
      for (;;) {
        const response = await baseFetch(input, init);
        if (response.status !== 503) return response;
        const text = await response
          .clone()
          .text()
          .catch(() => "");
        if (!isColdStartText(text)) return response;
        wait ??= createColdStartWait({ model, signal: init?.signal });
        if (!(await wait.next())) return response;
      }
    } finally {
      wait?.done();
    }
  };
}
