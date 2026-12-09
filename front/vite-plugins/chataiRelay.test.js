import { Readable, Writable } from "node:stream";

import { describe, expect, it, vi } from "vitest";

import { chataiRelayMiddleware, upstreamPath } from "./chataiRelay.js";

function request({ url, method = "GET", headers = {}, body = "" }) {
  const req = Readable.from(body ? [Buffer.from(body)] : []);
  Object.assign(req, { url, method, headers });
  return req;
}

function response() {
  const chunks = [];
  const res = new Writable({
    write(chunk, _enc, done) {
      chunks.push(Buffer.from(chunk));
      done();
    },
  });
  res.statusCode = 200;
  res.headers = {};
  res.setHeader = (name, value) => {
    res.headers[name.toLowerCase()] = value;
  };
  const finished = new Promise((resolve) => res.on("finish", resolve));
  const origEnd = res.end.bind(res);
  res.end = (data) => origEnd(data);
  res.text = async () => {
    await finished;
    return Buffer.concat(chunks).toString("utf8");
  };
  return res;
}

describe("chatai relay", () => {
  it("turns the gateway's HTML 401 page into a JSON session error", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response("<html>401 Unauthorized</html>", { status: 401, headers: { "content-type": "text/html" } }),
    );
    const res = response();
    await chataiRelayMiddleware({ fetchImpl })(
      request({ url: "/models", headers: { "x-chatai-session": "bad" } }),
      res,
    );
    expect(res.statusCode).toBe(401);
    expect(JSON.parse(await res.text()).error.code).toBe("session_expired");
  });

  it("maps the web app's routes onto the upstream paths", () => {
    expect(upstreamPath("/models")).toBe("/models");
    expect(upstreamPath("/user")).toBe("/user");
    expect(upstreamPath("/chat/completions")).toBe("/api/chat/completions");
    expect(upstreamPath("/documents/convert/file?x=1")).toBe("/api/documents/convert/file?x=1");
  });

  it("answers its own health check without calling upstream", async () => {
    const fetchImpl = vi.fn();
    const res = response();
    await chataiRelayMiddleware({ fetchImpl })(request({ url: "/__health" }), res);
    expect(JSON.parse(await res.text())).toEqual(
      expect.objectContaining({ relay: "chatai" }),
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("refuses a request without a usable session", async () => {
    const fetchImpl = vi.fn();
    for (const session of [undefined, "a b", "a;b=c"]) {
      const res = response();
      await chataiRelayMiddleware({ fetchImpl })(
        request({ url: "/models", headers: session ? { "x-chatai-session": session } : {} }),
        res,
      );
      expect(res.statusCode).toBe(401);
      await res.text();
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("forwards the session as the cookie and streams the answer back", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response("data: {\"x\":1}\n\n", {
        status: 200,
        headers: { "content-type": "text/event-stream", "set-cookie": "nope=1", "x-ratelimit-remaining-requests-day": "9" },
      }),
    );
    const res = response();
    await chataiRelayMiddleware({ fetchImpl })(
      request({
        url: "/chat/completions",
        method: "POST",
        headers: { "x-chatai-session": "abc123", "content-type": "application/json" },
        body: JSON.stringify({ model: "m", stream: true }),
      }),
      res,
    );
    expect(await res.text()).toBe("data: {\"x\":1}\n\n");
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://chat-ai.academiccloud.de/api/chat/completions");
    expect(init.headers.cookie).toBe("mod_auth_openidc_session=abc123");
    expect(init.redirect).toBe("manual");
    expect(res.headers["content-type"]).toBe("text/event-stream");
    expect(res.headers["x-ratelimit-remaining-requests-day"]).toBe("9");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("turns the login redirect of an expired session into a 401", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 302, headers: { location: "https://keycloak.example/auth" } }));
    const res = response();
    await chataiRelayMiddleware({ fetchImpl })(
      request({ url: "/models", headers: { "x-chatai-session": "old" } }),
      res,
    );
    expect(res.statusCode).toBe(401);
    expect(JSON.parse(await res.text()).error.code).toBe("session_expired");
  });
});

