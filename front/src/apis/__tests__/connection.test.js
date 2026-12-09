import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authHeaders } from "../authHeaders";
import {
  CONNECTION_STORAGE_KEY,
  backendEndpoint,
  clearConnection,
  describeConnection,
  isBrowserConnectionMode,
  modelsEndpoint,
  needsConnectionSetup,
  normalizeConnection,
  saveConnection,
  testConnection,
  extractSessionCookie,
  userDataEndpoint,
  withConnectionHeaders,
} from "../connection";
import { resolveBaseURL } from "../openaiClient";

const browserMode = () => {
  vi.stubEnv("VITE_BACKEND_ENDPOINT", "");
  vi.stubEnv("VITE_MODELS_ENDPOINT", "");
  vi.stubEnv("VITE_USERDATA_ENDPOINT", "");
  vi.stubEnv("VITE_API_KEY", "");
  vi.stubEnv("VITE_FAKE_AUTH_HEADERS", "");
};

describe("browser connection mode", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("is off for a deployment with a backend or an API key", () => {
    vi.stubEnv("VITE_BACKEND_ENDPOINT", "http://localhost:8081");
    vi.stubEnv("VITE_MODELS_ENDPOINT", "http://localhost:8081/models");
    expect(isBrowserConnectionMode()).toBe(false);
    expect(backendEndpoint()).toBe("http://localhost:8081");
    expect(modelsEndpoint()).toBe("http://localhost:8081/models");
    // A stored connection is ignored while the deployment decides.
    localStorage.setItem(
      CONNECTION_STORAGE_KEY,
      JSON.stringify({ kind: "openai", baseUrl: "https://other.example/v1", apiKey: "x" }),
    );
    expect(backendEndpoint()).toBe("http://localhost:8081");

    vi.stubEnv("VITE_BACKEND_ENDPOINT", "");
    vi.stubEnv("VITE_API_KEY", "secret");
    expect(isBrowserConnectionMode()).toBe(false);
  });

  it("asks for a connection until one is stored", () => {
    browserMode();
    expect(needsConnectionSetup()).toBe(true);
    saveConnection({ kind: "openai", baseUrl: "https://chat-ai.academiccloud.de/v1/", apiKey: " k " });
    expect(needsConnectionSetup()).toBe(false);
    clearConnection();
    expect(needsConnectionSetup()).toBe(true);
  });

  it("sends an OpenAI-compatible connection's key to its own base URL", () => {
    browserMode();
    saveConnection({ kind: "openai", baseUrl: "https://api.example/v1/", apiKey: "sk-1" });
    expect(backendEndpoint()).toBe("https://api.example/v1");
    expect(resolveBaseURL()).toBe("https://api.example/v1");
    expect(modelsEndpoint()).toBe("https://api.example/v1/models");
    expect(userDataEndpoint()).toBe("");
    expect(authHeaders()).toEqual({ Authorization: "Bearer sk-1" });
  });

  it("routes a Chat AI session through the same-origin relay", () => {
    browserMode();
    saveConnection({ kind: "chatai", session: "abc" });
    expect(backendEndpoint()).toBe("/__chatai");
    expect(modelsEndpoint()).toBe("/__chatai/models");
    expect(userDataEndpoint()).toBe("/__chatai/user");
    expect(authHeaders()).toEqual({ "x-chatai-session": "abc" });
  });

  it("extracts the session value from whatever is pasted", () => {
    expect(extractSessionCookie("abc")).toBe("abc");
    expect(extractSessionCookie("mod_auth_openidc_session=abc")).toBe("abc");
    expect(extractSessionCookie("Cookie: foo=1; mod_auth_openidc_session=abc; bar=2")).toBe("abc");
    expect(extractSessionCookie("foo=1; bar=2")).toBe("");
    expect(extractSessionCookie("  ")).toBe("");
  });

  it("rejects malformed connections and never describes a secret", () => {
    expect(normalizeConnection({ kind: "openai", baseUrl: "ftp://x" })).toBeNull();
    expect(normalizeConnection({ kind: "chatai", session: "  " })).toBeNull();
    expect(normalizeConnection({ kind: "other" })).toBeNull();
    browserMode();
    saveConnection({ kind: "openai", baseUrl: "https://api.example/v1", apiKey: "sk-secret" });
    expect(JSON.stringify(describeConnection())).not.toContain("sk-secret");
    saveConnection({ kind: "chatai", session: "cookie-secret" });
    expect(JSON.stringify(describeConnection())).not.toContain("cookie-secret");
  });

  it("injects the session header into a fetch that only carries a key", async () => {
    browserMode();
    saveConnection({ kind: "chatai", session: "abc" });
    const inner = vi.fn(async () => new Response("{}"));
    const wrapped = withConnectionHeaders(inner);
    await wrapped("/__chatai/chat/completions", {
      headers: { Authorization: "Bearer set-by-backend" },
    });
    const sent = new Headers(inner.mock.calls[0][1].headers);
    expect(sent.get("x-chatai-session")).toBe("abc");
    expect(sent.get("authorization")).toBe("Bearer set-by-backend");
  });

  it("leaves a deployment fetch untouched", async () => {
    vi.stubEnv("VITE_BACKEND_ENDPOINT", "http://localhost:8081");
    const inner = vi.fn(async () => new Response("{}"));
    const init = { headers: { a: "b" } };
    await withConnectionHeaders(inner)("/x", init);
    expect(inner).toHaveBeenCalledWith("/x", init);
  });

  it("tests a connection by listing its models", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ id: "a" }, { id: "b" }] }), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      testConnection({ kind: "openai", baseUrl: "https://api.example/v1", apiKey: "k" }),
    ).resolves.toEqual(expect.objectContaining({ ok: true, count: 2 }));
    expect(fetchMock).toHaveBeenCalledWith("https://api.example/v1/models", {
      headers: { Authorization: "Bearer k" },
    });

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 }),
    );
    await expect(
      testConnection({ kind: "openai", baseUrl: "https://api.example/v1" }),
    ).resolves.toEqual(expect.objectContaining({ ok: false, message: "Unauthorized" }));
  });
});
