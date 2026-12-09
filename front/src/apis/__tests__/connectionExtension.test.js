import { afterEach, describe, expect, it, vi } from "vitest";

import {
  pingConnectionExtension,
  requestSessionFromExtension,
} from "../connection";

// A fake content script: answers "ping" with "available" and "get-session" with
// a scripted reply, echoing the nonce like the real extension does.
function installFakeExtension(reply) {
  const handler = (event) => {
    const data = event.data;
    if (data?.source !== "chatai-login-page") return;
    if (data.type === "ping") {
      window.postMessage({ source: "chatai-login-extension", type: "available" }, "*");
    } else if (data.type === "get-session") {
      window.postMessage(
        { source: "chatai-login-extension", type: "session", nonce: data.nonce, ...reply },
        "*",
      );
    }
  };
  window.addEventListener("message", handler);
  return () => window.removeEventListener("message", handler);
}

describe("connection login extension handshake", () => {
  afterEach(() => vi.restoreAllMocks());

  it("detects the extension via ping, and reports absence on timeout", async () => {
    const remove = installFakeExtension({ ok: true, session: "x" });
    await expect(pingConnectionExtension(500)).resolves.toBe(true);
    remove();
    await expect(pingConnectionExtension(50)).resolves.toBe(false);
  });

  it("returns the session the extension supplies", async () => {
    const remove = installFakeExtension({ ok: true, session: "cookie-value" });
    await expect(requestSessionFromExtension(500)).resolves.toEqual({
      ok: true,
      session: "cookie-value",
    });
    remove();
  });

  it("passes a 'not logged in' reason through", async () => {
    const remove = installFakeExtension({ ok: false, reason: "not_logged_in" });
    await expect(requestSessionFromExtension(500)).resolves.toEqual({
      ok: false,
      reason: "not_logged_in",
    });
    remove();
  });

  it("times out when no extension answers", async () => {
    await expect(requestSessionFromExtension(50)).resolves.toEqual({
      ok: false,
      reason: "timeout",
    });
  });
});
