// Same-origin relay for the Chat AI web endpoint (browser connection mode, kind
// "chatai", see src/apis/connection.js).
//
// chat-ai.academiccloud.de authenticates its web API with the login session
// cookie `mod_auth_openidc_session` and answers cross-origin requests without
// CORS headers. A page can neither attach a cookie to another site's request nor
// read such an answer, so the dev and preview servers forward these calls:
//
//   /__chatai/models        -> https://chat-ai.academiccloud.de/models
//   /__chatai/user          -> https://chat-ai.academiccloud.de/user
//   /__chatai/<anything>    -> https://chat-ai.academiccloud.de/api/<anything>
//   /__chatai/__health      -> answered here, so the UI can tell the relay exists
//
// The session value arrives in the `x-chatai-session` request header and is sent
// upstream as the cookie; nothing is stored. The upstream origin is fixed, so the
// relay cannot be pointed at another host. A static build (`mode: "build"`) has no
// server and therefore no relay; the setup screen says so.

import { Readable } from "node:stream";

export const RELAY_PATH = "/__chatai";
const UPSTREAM = "https://chat-ai.academiccloud.de";
const SESSION_HEADER = "x-chatai-session";
const COOKIE_NAME = "mod_auth_openidc_session";
// Copied back to the browser; everything else (cookies, CSP, …) stays upstream.
const PASS_RESPONSE_HEADERS = /^(content-type|cache-control|retry-after|x-should-retry|x-ratelimit-.*|ratelimit-.*)$/i;

export function upstreamPath(relayPath) {
  const path = relayPath.split("?")[0] || "/";
  const query = relayPath.includes("?") ? relayPath.slice(relayPath.indexOf("?")) : "";
  if (path === "/models" || path === "/user") return `${path}${query}`;
  return `/api${path}${query}`;
}

const sendJson = (res, status, body) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
};

const errorBody = (message, code) => ({ error: { message, type: "relay_error", code } });

/** Connect middleware; `req.url` is relative to RELAY_PATH. */
export function chataiRelayMiddleware({ fetchImpl = globalThis.fetch } = {}) {
  return async (req, res) => {
    const url = req.url || "/";
    if (url === "/__health" || url.startsWith("/__health?")) {
      sendJson(res, 200, { relay: "chatai", upstream: UPSTREAM });
      return;
    }
    const session = String(req.headers[SESSION_HEADER] || "").trim();
    // A cookie value never contains these; refusing them keeps the header intact.
    if (!session || /[\s;,]/.test(session)) {
      sendJson(res, 401, errorBody("No Chat AI session. Paste your mod_auth_openidc_session cookie in the connection settings.", "missing_session"));
      return;
    }

    const headers = {
      accept: req.headers.accept || "application/json",
      cookie: `${COOKIE_NAME}=${session}`,
      // The web endpoint expects this literal value next to the session cookie.
      authorization: "Bearer Missing Key",
    };
    if (req.headers["content-type"]) headers["content-type"] = req.headers["content-type"];

    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) controller.abort();
    });

    const method = req.method || "GET";
    let upstream;
    try {
      upstream = await fetchImpl(`${UPSTREAM}${upstreamPath(url)}`, {
        method,
        headers,
        body: method === "GET" || method === "HEAD" ? undefined : Readable.toWeb(req),
        duplex: "half",
        redirect: "manual",
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      sendJson(res, 502, errorBody(`Chat AI is not reachable: ${error?.message || error}`, "upstream_unreachable"));
      return;
    }

    // Without a session the gateway redirects to the login page; with an
    // invalid one Apache answers its own HTML 401 page. Both mean "log in again".
    if ((upstream.status >= 300 && upstream.status < 400) || upstream.status === 401) {
      await upstream.body?.cancel().catch(() => {});
      sendJson(res, 401, errorBody("The Chat AI session has expired or is invalid. Log in to chat-ai.academiccloud.de again and paste the new mod_auth_openidc_session cookie.", "session_expired"));
      return;
    }
    // Any other gateway error page is HTML the app cannot read.
    if (upstream.status >= 400 && /text\/html/i.test(upstream.headers.get("content-type") || "")) {
      await upstream.body?.cancel().catch(() => {});
      sendJson(res, upstream.status, errorBody(`Chat AI answered HTTP ${upstream.status}.`, "upstream_error"));
      return;
    }

    res.statusCode = upstream.status;
    upstream.headers.forEach((value, name) => {
      if (PASS_RESPONSE_HEADERS.test(name)) res.setHeader(name, value);
    });
    if (!upstream.body) {
      res.end();
      return;
    }
    Readable.fromWeb(upstream.body)
      .on("error", () => res.destroy())
      .pipe(res);
  };
}

export function chataiRelay(options) {
  // Must return nothing: Vite runs a function returned from these hooks as a
  // post-middleware hook, and `use()` returns the connect app.
  const mount = (server) => {
    server.middlewares.use(RELAY_PATH, chataiRelayMiddleware(options));
  };
  return {
    name: "chatai-session-relay",
    configureServer: mount,
    configurePreviewServer: mount,
  };
}
