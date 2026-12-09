// Where the app sends its API calls.
//
// A deployment names its backend in front.json (`backendPath`, `modelsPath`,
// `userDataPath`, optionally `apiKey`), and everything below simply returns those
// values. An instance without a `backendPath` runs in **browser connection mode**:
// the user enters the API themselves and it is kept in this browser only
// (localStorage, never synced, exported or backed up). Two kinds exist:
//
// - `openai`: any OpenAI-compatible endpoint (`<baseUrl>/models`,
//   `<baseUrl>/chat/completions`) with an optional bearer key. The browser calls
//   it directly, so the endpoint must allow cross-origin requests; GWDG's SAIA
//   API (`https://chat-ai.academiccloud.de/v1`) does.
// - `chatai`: the Chat AI web endpoint (`https://chat-ai.academiccloud.de/api/…`),
//   authenticated by the login session cookie `mod_auth_openidc_session`. A page
//   cannot attach a cookie to another site's request, and that endpoint sends no
//   CORS headers, so these calls go through the same-origin relay the Vite
//   dev/preview server provides (`vite-plugins/chataiRelay.js`, at
//   `CHATAI_RELAY_PATH`). The session value travels to it in `CHATAI_SESSION_HEADER`.

export const CONNECTION_STORAGE_KEY = "chatai.connection.v1";
export const CHATAI_WEB_ORIGIN = "https://chat-ai.academiccloud.de";
export const CHATAI_RELAY_PATH = "/__chatai";
export const CHATAI_SESSION_HEADER = "x-chatai-session";
export const DEFAULT_OPENAI_BASE_URL = "https://chat-ai.academiccloud.de/v1";
export const CONNECTION_KINDS = ["openai", "chatai"];

const trimSlash = (value) => String(value || "").trim().replace(/\/+$/, "");

/**
 * True when front.json names neither a backend nor an API key, so the user
 * configures the API here.
 */
export function isBrowserConnectionMode() {
  return (
    !String(import.meta.env.VITE_BACKEND_ENDPOINT || "").trim() &&
    !String(import.meta.env.VITE_API_KEY || "").trim()
  );
}

/** Accepts only the stored shape; anything else reads as "not configured". */
export function normalizeConnection(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (value.kind === "openai") {
    const baseUrl = trimSlash(value.baseUrl);
    if (!/^https?:\/\//i.test(baseUrl)) return null;
    return {
      kind: "openai",
      baseUrl,
      apiKey: typeof value.apiKey === "string" ? value.apiKey.trim() : "",
    };
  }
  if (value.kind === "chatai") {
    const session = typeof value.session === "string" ? value.session.trim() : "";
    if (!session) return null;
    return { kind: "chatai", session };
  }
  return null;
}

/**
 * Pulls the Chat AI session value out of whatever the user pasted: a bare value,
 * `mod_auth_openidc_session=…`, or a whole `Cookie:` header with several cookies.
 * The login cookie is HttpOnly on chat-ai.academiccloud.de, so this is the one
 * value a signed-in user can copy by hand; a page can never read it for them.
 */
export function extractSessionCookie(pasted) {
  const text = String(pasted || "").trim().replace(/^cookie:\s*/i, "");
  if (!text) return "";
  const pairs = text.split(";");
  for (const pair of pairs) {
    const eq = pair.indexOf("=");
    if (eq === -1) continue;
    if (pair.slice(0, eq).trim() === "mod_auth_openidc_session") {
      return pair.slice(eq + 1).trim();
    }
  }
  // A bare value with no name: accept it only when it is a single token.
  return pairs.length === 1 && !/[\s=]/.test(text) ? text : "";
}

export function readConnection() {
  if (!isBrowserConnectionMode()) return null;
  try {
    const raw = globalThis.localStorage?.getItem(CONNECTION_STORAGE_KEY);
    return raw ? normalizeConnection(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveConnection(connection) {
  const normalized = normalizeConnection(connection);
  if (!normalized) throw new Error("Invalid connection");
  globalThis.localStorage?.setItem(CONNECTION_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function clearConnection() {
  try {
    globalThis.localStorage?.removeItem(CONNECTION_STORAGE_KEY);
  } catch {
    // Storage blocked: nothing was stored either.
  }
}

/** Browser mode without a stored connection: the app shows the setup screen. */
export function needsConnectionSetup() {
  return isBrowserConnectionMode() && !readConnection();
}

/** The base every OpenAI-style route hangs off (`/chat/completions`, `/audio/…`). */
export function backendEndpointFor(connection) {
  if (!connection) return "";
  return connection.kind === "chatai" ? CHATAI_RELAY_PATH : connection.baseUrl;
}

export function backendEndpoint() {
  if (!isBrowserConnectionMode()) return String(import.meta.env.VITE_BACKEND_ENDPOINT || "");
  return backendEndpointFor(readConnection());
}

export function modelsEndpointFor(connection) {
  const base = backendEndpointFor(connection);
  return base ? `${base}/models` : "";
}

export function modelsEndpoint() {
  if (!isBrowserConnectionMode()) return String(import.meta.env.VITE_MODELS_ENDPOINT || "");
  return modelsEndpointFor(readConnection());
}

/** Only the Chat AI web app has a profile route; an OpenAI endpoint has none. */
export function userDataEndpoint() {
  if (!isBrowserConnectionMode()) return String(import.meta.env.VITE_USERDATA_ENDPOINT || "");
  return readConnection()?.kind === "chatai" ? `${CHATAI_RELAY_PATH}/user` : "";
}

export function connectionApiKeyFor(connection) {
  return connection?.kind === "openai" ? connection.apiKey : "";
}

export function connectionApiKey() {
  if (!isBrowserConnectionMode()) return import.meta.env.VITE_API_KEY || "";
  return connectionApiKeyFor(readConnection());
}

/** Extra request headers of a connection (the relay's session header). */
export function connectionHeadersFor(connection) {
  return connection?.kind === "chatai"
    ? { [CHATAI_SESSION_HEADER]: connection.session }
    : {};
}

export function connectionHeaders() {
  return isBrowserConnectionMode() ? connectionHeadersFor(readConnection()) : {};
}

/**
 * Wraps a fetch so every request carries the connection's extra headers (the
 * relay's session header). The browser agent builds its own model client that
 * only sends the API key, so the `chatai` session header would otherwise be
 * dropped on chat requests. A no-op outside browser connection mode.
 */
export function withConnectionHeaders(baseFetch) {
  return (input, init = {}) => {
    const extra = connectionHeaders();
    if (!Object.keys(extra).length) return baseFetch(input, init);
    const headers = new Headers(init.headers || {});
    for (const [name, value] of Object.entries(extra)) headers.set(name, value);
    return baseFetch(input, { ...init, headers });
  };
}

/** What the UI and the Meta chat may show: never the key or the session. */
export function describeConnection(connection = readConnection()) {
  if (!isBrowserConnectionMode()) return { mode: "deployment" };
  if (!connection) return { mode: "browser", configured: false };
  return connection.kind === "chatai"
    ? { mode: "browser", configured: true, kind: "chatai", endpoint: `${CHATAI_WEB_ORIGIN}/api/chat/completions` }
    : { mode: "browser", configured: true, kind: "openai", endpoint: connection.baseUrl, hasKey: !!connection.apiKey };
}

/** True when this server provides the Chat AI relay (dev and preview servers do). */
export async function isChataiRelayAvailable() {
  try {
    const response = await fetch(`${CHATAI_RELAY_PATH}/__health`, { cache: "no-store" });
    if (!response.ok) return false;
    const body = await response.json().catch(() => null);
    return body?.relay === "chatai";
  } catch {
    return false;
  }
}

/**
 * Lists the models a connection answers with, for the setup form's test.
 * Resolves `{ ok, count, models, status, message }` and never throws.
 */
export async function testConnection(connection) {
  const normalized = normalizeConnection(connection);
  if (!normalized) return { ok: false, message: "invalid" };
  const headers = { ...connectionHeadersFor(normalized) };
  const key = connectionApiKeyFor(normalized);
  if (key) headers.Authorization = `Bearer ${key}`;
  try {
    const response = await fetch(modelsEndpointFor(normalized), { headers });
    const body = await response.json().catch(() => null);
    const models = Array.isArray(body?.data) ? body.data : null;
    if (!response.ok || !models) {
      const message =
        body?.error?.message || body?.message || body?.detail || `HTTP ${response.status}`;
      return { ok: false, status: response.status, message: String(message) };
    }
    return { ok: true, count: models.length, models };
  } catch (error) {
    return { ok: false, message: error?.message || String(error) };
  }
}

// --- Login-helper browser extension (extensions/chatai-login) -----------------
//
// Fully automatic federated login into a localhost app is impossible: the login
// cookie is HttpOnly (a page cannot read it) and Keycloak only redirects back to
// chat-ai.academiccloud.de. The optional extension is the one safe way around the
// manual paste: the user logs into Chat AI normally (their own SSO), and the
// extension — which has cookie access for that one domain — hands this app the
// `mod_auth_openidc_session` value on request. The exchange is a `window`
// postMessage handshake with the extension's content script; nothing leaves the
// browser.

const EXT_PAGE = "chatai-login-page";
const EXT_SOURCE = "chatai-login-extension";

const canMessage = () =>
  typeof window !== "undefined" && typeof window.postMessage === "function";

/** Resolves true if the login-helper extension answers within `timeout` ms. */
export function pingConnectionExtension(timeout = 400) {
  if (!canMessage()) return Promise.resolve(false);
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      resolve(value);
    };
    const onMessage = (event) => {
      // event.source is null in jsdom; only reject a genuinely different window.
      if (event.source && event.source !== window) return;
      if (event.data?.source === EXT_SOURCE && event.data?.type === "available") {
        finish(true);
      }
    };
    window.addEventListener("message", onMessage);
    window.postMessage({ source: EXT_PAGE, type: "ping" }, window.location.origin);
    setTimeout(() => finish(false), timeout);
  });
}

/**
 * Asks the extension for the current Chat AI session cookie. Resolves
 * `{ ok, session }` or `{ ok: false, reason }` ("not_logged_in", "no_extension",
 * "extension_error", "timeout"). Never throws.
 */
export function requestSessionFromExtension(timeout = 4000) {
  if (!canMessage()) return Promise.resolve({ ok: false, reason: "no_extension" });
  return new Promise((resolve) => {
    const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      resolve(value);
    };
    const onMessage = (event) => {
      if (event.source && event.source !== window) return;
      const data = event.data;
      if (data?.source !== EXT_SOURCE || data?.type !== "session" || data?.nonce !== nonce) return;
      if (data.ok && typeof data.session === "string" && data.session.trim()) {
        finish({ ok: true, session: data.session.trim() });
      } else {
        finish({ ok: false, reason: data.reason || "extension_error" });
      }
    };
    window.addEventListener("message", onMessage);
    window.postMessage({ source: EXT_PAGE, type: "get-session", nonce }, window.location.origin);
    setTimeout(() => finish({ ok: false, reason: "timeout" }), timeout);
  });
}
