// Looks for MCP servers running on this device. A server that speaks Streamable HTTP answers
// `/mcp`; the scan therefore probes the default ports of the GWDG companion servers
// (github.com/gwdg/chat-ai-tools) first, then every port above 5000, and keeps the ports where
// that path answers like an MCP endpoint. Nothing leaves the machine: every request goes to
// localhost.

/** The first port of the range scan. Ports 1-5000 are skipped: they need privileges or host services. */
export const LOCAL_MCP_SCAN_FIRST_PORT = 5001;
/** The last port of the scan. */
export const LOCAL_MCP_SCAN_LAST_PORT = 65535;

const MCP_PATH = "/mcp";

/** Where the companion servers live; the add dialog links here for installation. */
export const CHAT_AI_TOOLS_REPO_URL = "https://github.com/gwdg/chat-ai-tools";

export interface KnownLocalMcpServer {
  /** The directory name in chat-ai-tools, which is also the server's `serverInfo.name`. */
  id: string;
  /** Display name used for a server found on this port. */
  name: string;
  port: number;
}

/**
 * Default ports of the chat-ai-tools servers, all served at `http://127.0.0.1:<port>/mcp`.
 * chromium-mcp and crm-mcp share 8766, so a hit there is labelled with both names.
 */
export const KNOWN_LOCAL_MCP_SERVERS: readonly KnownLocalMcpServer[] = [
  { id: "local-folder-mcp", name: "Local folder", port: 3921 },
  { id: "browser-mcp", name: "Browser", port: 3922 },
  { id: "thunderbird-mcp", name: "Thunderbird", port: 8765 },
  { id: "chromium-mcp", name: "Chromium", port: 8766 },
  { id: "crm-mcp", name: "CRM", port: 8766 },
  { id: "calendar-mcp", name: "Calendar (CalDAV)", port: 8767 },
  { id: "outlook-calendar-mcp", name: "Outlook calendar", port: 8768 },
];

/** The known ports, in probe order, without duplicates. */
export const KNOWN_LOCAL_MCP_PORTS: readonly number[] = [
  ...new Set(KNOWN_LOCAL_MCP_SERVERS.map((server) => server.port)),
];

/** The companion server(s) whose default port this is, joined for a label ("Chromium / CRM"). */
export function knownLocalMcpServerName(port: number): string | undefined {
  const names = KNOWN_LOCAL_MCP_SERVERS.filter((server) => server.port === port).map(
    (server) => server.name,
  );
  return names.length ? names.join(" / ") : undefined;
}

function buildPortOrder(
  knownPorts: readonly number[],
  first: number,
  last: number,
): number[] {
  const order: number[] = [];
  const seen = new Set<number>();
  for (const port of knownPorts) {
    const value = Math.trunc(port);
    if (!(value >= 1 && value <= 65535) || seen.has(value)) continue;
    seen.add(value);
    order.push(value);
  }
  for (let port = first; port <= last; port += 1) {
    if (!seen.has(port)) order.push(port);
  }
  return order;
}

/** How many ports a scan probes: the known ports plus the range, without overlap. */
export function localMcpScanTotal(
  knownPorts: readonly number[] = KNOWN_LOCAL_MCP_PORTS,
  firstPort = LOCAL_MCP_SCAN_FIRST_PORT,
  lastPort = LOCAL_MCP_SCAN_LAST_PORT,
): number {
  return buildPortOrder(knownPorts, firstPort, lastPort).length;
}

// Probes run side by side; a connection refused fails immediately, so a modest number of
// workers already covers the whole range quickly without exhausting the browser.
const DEFAULT_CONCURRENCY = 64;
// A local server answers in a few milliseconds; anything slower is not worth waiting for.
const DEFAULT_TIMEOUT_MS = 750;

export interface LocalMcpServer {
  port: number;
  /** `http://<host>:<port>/mcp`, ready for the server list. */
  url: string;
  /**
   * A readable name: the name the probe reported (a server's own `serverInfo.name`), otherwise
   * the chat-ai-tools server whose default port this is. Absent for an unknown port.
   */
  name?: string;
}

/** What a probe reports: a plain hit/miss, or a hit with the name the server announced. */
export type LocalMcpProbeResult = boolean | { found: boolean; name?: string };

export interface LocalMcpScanProgress {
  scanned: number;
  total: number;
  found: number;
}

export interface LocalMcpScanOptions {
  firstPort?: number;
  lastPort?: number;
  /**
   * Ports probed before the range, in this order. Defaults to the chat-ai-tools ports, most of
   * which lie below the range; pass `[]` to scan the range only.
   */
  knownPorts?: readonly number[];
  /** Defaults to `localhost`, which covers IPv4 and IPv6 on this machine. */
  host?: string;
  concurrency?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (progress: LocalMcpScanProgress) => void;
  /** Called as soon as a server is found, so the list can grow while the scan runs. */
  onFound?: (server: LocalMcpServer) => void;
  /** Lets tests replace the network call. */
  probe?: (port: number) => Promise<LocalMcpProbeResult>;
}

// A GET on the MCP endpoint of a Streamable HTTP server is answered with an SSE stream, a
// JSON-RPC error (`405` when only POST is served, `400` for a bad request) or an auth error.
// A `404` means the port has an HTTP server but no MCP endpoint there, and a 5xx is a broken
// server, not a usable one.
const MCP_ERROR_STATUS = new Set([400, 401, 403, 405, 406, 415]);
const MCP_CONTENT_TYPE = /(application|text)\/(json|event-stream|x-ndjson)/i;

/** Whether a response to `GET /mcp` looks like an MCP endpoint rather than an unrelated server. */
export function isMcpEndpointResponse(response: Response): boolean {
  if (response.status === 404 || response.status >= 500) return false;
  if (!response.ok && !MCP_ERROR_STATUS.has(response.status)) return false;
  if (response.headers.get("mcp-session-id")) return true;
  if (MCP_ERROR_STATUS.has(response.status)) return true;
  return MCP_CONTENT_TYPE.test(response.headers.get("content-type") ?? "");
}

// The probe is a single GET. `serverInfo.name` only arrives with a POST `initialize`, which
// would add a CORS preflight and a session per port, so the default probe does not ask for it;
// the known-port table supplies the name instead.
async function probePort(
  port: number,
  host: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<boolean> {
  if (signal?.aborted) return false;
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, timeoutMs);
  signal?.addEventListener("abort", abort, { once: true });
  try {
    const response = await fetch(`http://${host}:${port}${MCP_PATH}`, {
      method: "GET",
      headers: { Accept: "application/json, text/event-stream" },
      signal: controller.signal,
      cache: "no-store",
      redirect: "follow",
    });
    return isMcpEndpointResponse(response);
  } catch {
    // Refused connection, timeout, CORS or mixed content: not a server we can use.
    return false;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
    // A Streamable HTTP server answers GET with a long-lived SSE stream; the answer is
    // classified from its headers, so the body is not needed and the socket can close.
    controller.abort();
  }
}

/**
 * Probes the known companion ports first, then every port in the range, in parallel, and
 * returns the ones that answer `GET /mcp` like an MCP endpoint, sorted by port. Aborting the
 * signal stops the scan and keeps what was found.
 */
export async function scanLocalMcpServers(
  options: LocalMcpScanOptions = {},
): Promise<LocalMcpServer[]> {
  const host = options.host ?? "localhost";
  const first = Math.max(1, Math.trunc(options.firstPort ?? LOCAL_MCP_SCAN_FIRST_PORT));
  const last = Math.min(65535, Math.trunc(options.lastPort ?? LOCAL_MCP_SCAN_LAST_PORT));
  const ports = buildPortOrder(options.knownPorts ?? KNOWN_LOCAL_MCP_PORTS, first, last);
  const total = ports.length;
  if (!total) return [];
  const concurrency = Math.max(1, Math.trunc(options.concurrency ?? DEFAULT_CONCURRENCY));
  const timeoutMs = Math.max(1, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const probe =
    options.probe ?? ((port: number) => probePort(port, host, timeoutMs, options.signal));

  const found: LocalMcpServer[] = [];
  let scanned = 0;
  let next = 0;
  const report = () =>
    options.onProgress?.({ scanned, total, found: found.length });

  report();
  const worker = async () => {
    while (!options.signal?.aborted) {
      if (next >= total) return;
      const port = ports[next];
      next += 1;
      let result: LocalMcpProbeResult = false;
      try {
        result = await probe(port);
      } catch {
        result = false;
      }
      scanned += 1;
      const hit = typeof result === "object" && result ? !!result.found : !!result;
      if (hit) {
        const announced =
          typeof result === "object" && typeof result.name === "string"
            ? result.name.trim()
            : "";
        const name = announced || knownLocalMcpServerName(port);
        const server: LocalMcpServer = {
          port,
          url: `http://${host}:${port}${MCP_PATH}`,
          ...(name ? { name } : {}),
        };
        found.push(server);
        options.onFound?.(server);
        report();
      } else if (scanned % 25 === 0 || scanned === total) {
        report();
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, total) }, () => worker()),
  );
  report();
  return found.sort((left, right) => left.port - right.port);
}
