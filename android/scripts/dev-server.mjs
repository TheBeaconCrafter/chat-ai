#!/usr/bin/env node
// Local endpoint for trying the Android app in an emulator, which reaches the host as
// http://10.0.2.2:<port>. Connect the app with "Use an API key", base URL
// http://10.0.2.2:8787/v1 and no key.
//
//   node android/scripts/dev-server.mjs            mock models + scripted streaming answers
//   node android/scripts/dev-server.mjs --proxy    forward to SAIA, adding APIKEY from ../.env
//
// The key is read from the repository's .env and only ever sent upstream; it is never
// logged and never reaches the app.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const port = Number(args[args.indexOf("--port") + 1]) || 8787;
const proxy = args.includes("--proxy");
const upstream = process.env.UPSTREAM || "https://chat-ai.academiccloud.de/v1";

function apiKey() {
  const file = path.resolve(here, "../../.env");
  const line = fs.readFileSync(file, "utf8").split(/\r?\n/).find((l) => l.startsWith("APIKEY="));
  if (!line) throw new Error("No APIKEY= line in .env");
  return line.slice("APIKEY=".length).trim().replace(/^["']|["']$/g, "");
}

const MODELS = [
  { id: "qwen3.5-397b-a17b", name: "Qwen 3.5 397B", company: "Alibaba", input: ["text", "image"], output: ["text", "thought"], demand: 1, status: "ready", external: false, contextLength: 262144, description: "x" },
  { id: "glm-5.3", name: "GLM 5.3", company: "Zhipu", input: ["text"], output: ["text", "thought"], demand: 2, status: "ready", external: false, contextLength: 200000, description: "x" },
  { id: "gemma-4-31b-it", name: "Gemma 4 31B", company: "Google", input: ["text", "image"], output: ["text"], demand: 4, status: "ready", external: false, contextLength: 131072, description: "x" },
  { id: "mistral-large-4-1t-a52b", name: "Mistral Large 4", company: "Mistral", input: ["text"], output: ["text"], demand: 7, status: "ready", external: false, contextLength: 131072, description: "x" },
  { id: "deepseek-v4.1-flash-1017", name: "DeepSeek V4.1 Flash", company: "DeepSeek", input: ["text"], output: ["text", "thought"], demand: 1, status: "ready", external: false, contextLength: 131072, description: "x" },
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", company: "Anthropic", input: ["text", "image"], output: ["text", "thought"], demand: 0, status: "ready", external: true, contextLength: 1000000, description: "x" },
  { id: "openai-gpt6-sol", name: "GPT-6 Sol", company: "OpenAI", input: ["text", "image"], output: ["text"], demand: 0, status: "ready", external: true, contextLength: 400000, description: "x" },
];

const ANSWER = `Here is a quick way to **reverse a string** in Python:

\`\`\`python
def reverse(text: str) -> str:
    # Slicing with a negative step walks backwards
    return text[::-1]

print(reverse("Chat AI"))  # IA tahC
\`\`\`

- Works for any sequence, not only strings
- Runs in *O(n)* time

| Approach | Readable | Fast |
| --- | --- | --- |
| \`[::-1]\` | yes | yes |
| \`"".join(reversed(s))\` | yes | almost |`;

const REASONING = "The user wants a short, idiomatic example. Slicing is the clearest option; I'll add a note on complexity and a small comparison table.";

function sse(res) {
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  return (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
}

async function mockChat(body, res) {
  if (!body.stream) {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: "Reverse a string" } }] }));
    return;
  }
  const send = sse(res);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const model = body.model;
  const thinks = MODELS.find((m) => m.id === model)?.output.includes("thought");
  if (body.enable_tools && body.tools?.some((t) => t.type === "web_search")) {
    const tc = (args) => send({ choices: [{ delta: { tool_calls: [{ function: { name: "websearch.event", arguments: JSON.stringify(args) } }] } }] });
    tc({ event: "begin", query: "reverse string python" });
    tc({ event: "config", "search-engine": "duckduckgo" });
    await wait(300);
    tc({ event: "fetch", url: "https://docs.python.org/3/library/stdtypes.html", title: "Built-in Types — Python docs" });
    tc({ event: "fetch", url: "https://realpython.com/reverse-string-python/", title: "Reverse Strings in Python" });
    tc({ event: "websearch_done", selected: 2 });
  }
  if (thinks) {
    for (const word of REASONING.split(/(?<= )/)) { send({ choices: [{ delta: { reasoning: word } }] }); await wait(25); }
  }
  for (const piece of ANSWER.match(/[\s\S]{1,6}/g)) { send({ choices: [{ delta: { content: piece } }] }); await wait(12); }
  send({ choices: [{ delta: {}, finish_reason: "stop" }] });
  send({ choices: [], usage: { prompt_tokens: 42, completion_tokens: 180, total_tokens: 222 } });
  res.end("data: [DONE]\n\n");
}

async function forward(req, res, body) {
  const target = upstream + req.url.replace(/^\/v1/, "");
  const r = await fetch(target, {
    method: req.method,
    // Keep the caller's content type and bytes: multipart uploads (/images/edits) break as text.
    headers: {
      "content-type": req.headers["content-type"] || "application/json",
      accept: req.headers.accept || "*/*",
      authorization: `Bearer ${apiKey()}`,
    },
    body: req.method === "GET" ? undefined : body,
  });
  const headers = {};
  r.headers.forEach((v, k) => { if (!["content-encoding", "content-length", "transfer-encoding"].includes(k)) headers[k] = v; });
  res.writeHead(r.status, headers);
  if (!r.body) return res.end();
  for await (const chunk of r.body) res.write(chunk);
  res.end();
}

http.createServer(async (req, res) => {
  const parts = [];
  for await (const c of req) parts.push(c);
  const bytes = Buffer.concat(parts);
  const raw = bytes.toString("utf8");
  console.log(new Date().toISOString(), req.method, req.url);
  try {
    if (proxy) return await forward(req, res, bytes);
    if (req.url.endsWith("/models")) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ object: "list", data: MODELS }));
    }
    if (req.url.endsWith("/chat/completions")) return await mockChat(JSON.parse(raw || "{}"), res);
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: "Not found" } }));
  } catch (error) {
    res.writeHead(502, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: String(error?.message || error) } }));
  }
}).listen(port, () => console.log(`Android dev endpoint on :${port} (${proxy ? "proxy to " + upstream : "mock"})`));
