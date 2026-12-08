import { describe, expect, it } from "vitest";

import {
  MAX_ANSWER_VERSIONS,
  inheritedVersions,
  showVersion,
  versionPosition,
  versionsOf,
} from "../answerVersions";
import {
  contextShare,
  conversationUsage,
  formatTokens,
  parseContextLength,
} from "../chatUsage";
import {
  addSource,
  sourceDomain,
  sourceFromWebsearchEvent,
  sourcesFromAgentMessages,
  sourcesFromSearchText,
} from "../messageSources";
import { matchShortcut, shortcutKeys } from "../shortcuts";
import { appendDictation } from "../dictation";

const answer = (text, extra = {}) => ({
  role: "assistant",
  content: [{ type: "text", text }],
  createdAt: 1,
  ...extra,
});

describe("answer versions", () => {
  it("keeps the replaced answer and shows the new one last", () => {
    const first = answer("one", { meta: { model: "a" } });
    const alternatives = inheritedVersions(first);
    expect(alternatives).toHaveLength(1);
    const second = answer("two", { meta: { model: "b", alternatives } });
    expect(versionPosition(second)).toEqual({ index: 1, total: 2 });
    expect(versionsOf(second).map((v) => v.content[0].text)).toEqual(["one", "two"]);
  });

  it("switches versions without losing any", () => {
    const second = answer("two", {
      meta: { model: "b", alternatives: inheritedVersions(answer("one", { meta: { model: "a" } })) },
    });
    const back = showVersion(second, 0);
    expect(back.content[0].text).toBe("one");
    expect(back.meta.model).toBe("a");
    expect(versionPosition(back)).toEqual({ index: 0, total: 2 });
    const forth = showVersion(back, 1);
    expect(forth.content[0].text).toBe("two");
    expect(versionsOf(forth).map((v) => v.content[0].text)).toEqual(["one", "two"]);
  });

  it("does not keep empty, loading or failed answers and caps the count", () => {
    expect(inheritedVersions(answer(""))).toBeNull();
    expect(inheritedVersions(answer("x", { loading: true }))).toBeNull();
    expect(inheritedVersions(undefined)).toBeNull();
    let message = answer("v0");
    for (let i = 1; i < 15; i += 1) {
      message = answer(`v${i}`, { meta: { alternatives: inheritedVersions(message) } });
    }
    expect(versionPosition(message).total).toBe(MAX_ANSWER_VERSIONS);
  });
});

describe("chat usage", () => {
  it("parses context lengths", () => {
    expect(parseContextLength("128k")).toBe(128000);
    expect(parseContextLength("1M")).toBe(1000000);
    expect(parseContextLength("32768")).toBe(32768);
    expect(parseContextLength("")).toBeNull();
    expect(parseContextLength(undefined)).toBeNull();
  });

  it("sums tokens and cost and measures the last request", () => {
    const messages = [
      { role: "user" },
      answer("a", { meta: { usage: { prompt_tokens: 100, completion_tokens: 50, cost: 0.01 } } }),
      answer("b", { meta: { usage: { prompt_tokens: 300, completion_tokens: 100, total_tokens: 400, cost: 0.02 } } }),
    ];
    const usage = conversationUsage(messages);
    expect(usage.totalTokens).toBe(550);
    expect(usage.cost).toBeCloseTo(0.03);
    expect(usage.lastContextTokens).toBe(400);
    expect(contextShare(messages, "1k")).toBeCloseTo(0.4);
    expect(contextShare(messages, "")).toBeNull();
    expect(conversationUsage([answer("x")]).cost).toBeNull();
    expect(formatTokens(12400)).toBe("12k");
    expect(formatTokens(1500)).toBe("1.5k");
  });
});

describe("message sources", () => {
  it("collects gateway page events once per URL", () => {
    const list = [];
    addSource(list, sourceFromWebsearchEvent({ event: "fetch", url: "https://a.org/x" }));
    addSource(list, sourceFromWebsearchEvent({ event: "websearch_page_cache", url: "https://a.org/x" }));
    addSource(list, sourceFromWebsearchEvent({ event: "begin", query: "q" }));
    addSource(list, { url: "javascript:alert(1)" });
    expect(list).toEqual([{ url: "https://a.org/x" }]);
  });

  it("parses the agent's web_search result", () => {
    const text = "1. Example\n   https://www.example.org/page\n   A snippet\n\n2. Other\n   https://other.net";
    expect(sourcesFromSearchText(text)).toEqual([
      { url: "https://www.example.org/page", title: "Example", snippet: "A snippet" },
      { url: "https://other.net", title: "Other" },
    ]);
    const agent = [
      { role: "toolResult", toolName: "web_search", content: [{ type: "text", text }] },
      { role: "toolResult", toolName: "read", content: [{ type: "text", text }] },
    ];
    expect(sourcesFromAgentMessages(agent)).toHaveLength(2);
    expect(sourceDomain("https://www.example.org/page")).toBe("example.org");
  });
});

describe("shortcuts", () => {
  const key = (k, mods = {}) => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });
  it("matches exact modifiers only", () => {
    expect(matchShortcut(key("k", { ctrlKey: true }))?.id).toBe("search");
    expect(matchShortcut(key("K", { metaKey: true }))?.id).toBe("search");
    expect(matchShortcut(key("k", { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(matchShortcut(key("Escape"))?.id).toBe("stop");
    expect(matchShortcut(key("Escape", { shiftKey: true }))?.id).toBe("focus_composer");
    expect(matchShortcut(key("C", { ctrlKey: true, shiftKey: true }))?.id).toBe("copy_last");
    expect(matchShortcut(key("a"))).toBeNull();
  });
  it("shows platform keys", () => {
    expect(shortcutKeys({ mod: true, shift: true, key: "o" }, false)).toEqual(["Ctrl", "Shift", "O"]);
    expect(shortcutKeys({ mod: true, key: "k" }, true)).toEqual(["⌘", "K"]);
  });
});

describe("dictation", () => {
  it("appends to the draft and keeps its attachments", () => {
    const state = {
      messages: [
        { role: "user", content: [{ type: "text", text: "Hello " }, { type: "file", fileId: "f" }] },
      ],
    };
    const next = appendDictation(state, "world");
    expect(next.messages[0].content).toEqual([
      { type: "text", text: "Hello world" },
      { type: "file", fileId: "f" },
    ]);
    expect(appendDictation({ messages: [{ role: "user", content: [] }] }, "hi").messages[0].content[0].text).toBe("hi");
  });
});
