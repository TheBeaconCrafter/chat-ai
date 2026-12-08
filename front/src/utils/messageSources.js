// Web sources an answer used, stored on the assistant message as
// `meta.sources = [{ url, title?, snippet? }]` and shown by
// `MessageAssistant/SourcesList`. Two producers feed it:
// - the plain chat path: the tool gateway's `websearch.event` stream events
//   that name a page it read (`websearch_page_cache`, `fetch`);
// - the browser agent: the result text of its `web_search` tool.

export const MAX_SOURCES = 20;

const isHttpUrl = (value) => {
  try {
    const url = new URL(String(value));
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

/** Adds a source unless its URL is already listed; returns the list. */
export function addSource(list, source) {
  if (!source?.url || !isHttpUrl(source.url)) return list;
  if (list.length >= MAX_SOURCES) return list;
  const existing = list.find((entry) => entry.url === source.url);
  if (existing) {
    if (!existing.title && source.title) existing.title = source.title;
    if (!existing.snippet && source.snippet) existing.snippet = source.snippet;
    return list;
  }
  list.push({
    url: source.url,
    ...(source.title ? { title: source.title } : {}),
    ...(source.snippet ? { snippet: source.snippet } : {}),
  });
  return list;
}

/** The source a gateway `websearch.event` names, or null. */
export function sourceFromWebsearchEvent(arg) {
  if (!arg || typeof arg !== "object") return null;
  if (arg.event !== "websearch_page_cache" && arg.event !== "fetch") return null;
  if (!arg.url) return null;
  return { url: String(arg.url), ...(arg.title ? { title: String(arg.title) } : {}) };
}

/**
 * Parses the agent's `web_search` result text:
 * "1. Title\n   https://url\n   snippet" blocks separated by blank lines.
 */
export function sourcesFromSearchText(text) {
  const sources = [];
  const blocks = String(text || "").split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    const head = lines[0]?.match(/^\d+\.\s+(.*)$/);
    if (!head) continue;
    const url = lines[1];
    if (!isHttpUrl(url)) continue;
    addSource(sources, { url, title: head[1], snippet: lines.slice(2).join(" ") });
  }
  return sources;
}

const textOf = (message) =>
  (message?.content || [])
    .filter((item) => item?.type === "text")
    .map((item) => item.text || "")
    .join("\n");

/** Sources from the agent messages of one turn. */
export function sourcesFromAgentMessages(agentMessages = []) {
  const sources = [];
  for (const message of agentMessages || []) {
    if (message?.role !== "toolResult" || message.isError) continue;
    if (!/web_search/i.test(message.toolName || "")) continue;
    for (const source of sourcesFromSearchText(textOf(message))) {
      addSource(sources, source);
    }
  }
  return sources;
}

/** "https://www.example.org/a" → "example.org" */
export const sourceDomain = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
