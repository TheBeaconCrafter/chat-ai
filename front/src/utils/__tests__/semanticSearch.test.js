import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  cosineSimilarity,
  hashText,
  isSemanticSearchUnavailable,
  prepareEmbeddingText,
  rankByVector,
  refreshEmbeddingIndex,
  resetSemanticSearchState,
  semanticSearchMessages,
} from "../semanticSearch";

// A tiny deterministic "embedding": counts of three topic words.
const TOPICS = ["cat", "tax", "pasta"];
const fakeVector = (text) => {
  const lower = String(text).toLowerCase();
  return TOPICS.map((word) => (lower.includes(word) ? 1 : 0)).concat([0.01]);
};

function makeDeps(messages) {
  const store = new Map();
  const deps = {
    embed: vi.fn(async (texts) => texts.map(fakeVector)),
    listMessages: vi.fn(async () => messages),
    listEmbeddings: vi.fn(async () => [...store.values()]),
    putEmbeddings: vi.fn(async (rows) => rows.forEach((row) => store.set(row.messageId, row))),
    deleteEmbeddings: vi.fn(async (ids) => ids.forEach((id) => store.delete(id))),
    model: () => "e5-test",
    now: () => 1000,
  };
  return { deps, store };
}

const message = (messageId, text, extra = {}) => ({
  messageId,
  conversationId: extra.conversationId ?? "chat-1",
  conversationTitle: "Chat",
  folderId: null,
  role: "user",
  createdAt: extra.createdAt ?? 1,
  text,
});

beforeEach(() => resetSemanticSearchState());
afterEach(() => vi.restoreAllMocks());

describe("semantic search ranking", () => {
  it("computes cosine similarity and handles degenerate vectors", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosineSimilarity([1, 1], [-1, -1])).toBeCloseTo(-1);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
    expect(cosineSimilarity([1, 2], [1, 2, 3])).toBe(0);
    expect(cosineSimilarity(new Float32Array([2, 0]), [1, 0])).toBeCloseTo(1);
  });

  it("ranks best first, drops weak matches and honours the limit", () => {
    const rows = [
      { messageId: "a", vector: [1, 0, 0] },
      { messageId: "b", vector: [0.9, 0.1, 0] },
      { messageId: "c", vector: [0, 0, 1] },
    ];
    const ranked = rankByVector([1, 0, 0], rows, { limit: 5, minScore: 0.3 });
    expect(ranked.map((entry) => entry.row.messageId)).toEqual(["a", "b"]);
    expect(rankByVector([1, 0, 0], rows, { limit: 1 })).toHaveLength(1);
  });

  it("strips reasoning and bounds the indexed text", () => {
    expect(prepareEmbeddingText("<think>secret plan</think> Hello   world")).toBe(
      "Hello world",
    );
    expect(prepareEmbeddingText("Answer <think>unterminated")).toBe("Answer");
    expect(prepareEmbeddingText("x".repeat(5000))).toHaveLength(3000);
    expect(hashText("abc")).not.toBe(hashText("abd"));
  });
});

describe("incremental indexing", () => {
  it("embeds only new or changed messages and removes deleted ones", async () => {
    const messages = [message("m1", "my cat"), message("m2", "tax return")];
    const { deps, store } = makeDeps(messages);

    expect(await refreshEmbeddingIndex({ deps })).toEqual({
      embedded: 2,
      removed: 0,
      pending: 0,
    });
    expect(store.get("m1").vector).toBeInstanceOf(Float32Array);
    expect(store.get("m1").model).toBe("e5-test");

    deps.embed.mockClear();
    expect(await refreshEmbeddingIndex({ deps })).toMatchObject({ embedded: 0 });
    expect(deps.embed).not.toHaveBeenCalled();

    messages[1] = message("m2", "pasta recipe");
    messages.push(message("m3", "another cat"));
    messages.shift();
    const result = await refreshEmbeddingIndex({ deps });
    expect(result).toEqual({ embedded: 2, removed: 1, pending: 0 });
    expect(deps.embed).toHaveBeenCalledTimes(1);
    expect(deps.embed.mock.calls[0][0].sort()).toEqual(["another cat", "pasta recipe"]);
    expect([...store.keys()].sort()).toEqual(["m2", "m3"]);
  });

  it("batches requests, newest first, and caps one refresh", async () => {
    const messages = Array.from({ length: 5 }, (_, i) =>
      message(`m${i}`, `cat ${i}`, { createdAt: i }),
    );
    const { deps } = makeDeps(messages);
    const result = await refreshEmbeddingIndex({ deps, batchSize: 2, maxMessages: 3 });
    expect(result).toEqual({ embedded: 3, removed: 0, pending: 2 });
    expect(deps.embed.mock.calls.map((call) => call[0])).toEqual([
      ["cat 4", "cat 3"],
      ["cat 2"],
    ]);
  });

  it("re-embeds rows from another model", async () => {
    const messages = [message("m1", "cat")];
    const { deps, store } = makeDeps(messages);
    store.set("m1", { messageId: "m1", hash: hashText("cat"), model: "old", vector: [1] });
    await refreshEmbeddingIndex({ deps });
    expect(deps.embed).toHaveBeenCalledTimes(1);
    expect(store.get("m1").model).toBe("e5-test");
  });
});

describe("semanticSearchMessages", () => {
  it("returns ranked hits in the keyword search shape, minus excluded ids", async () => {
    const messages = [
      message("m1", "my cat sleeps", { conversationId: "c1" }),
      message("m2", "tax deadline", { conversationId: "c2" }),
      message("m3", "the cat again", { conversationId: "c3" }),
    ];
    const { deps } = makeDeps(messages);
    const hits = await semanticSearchMessages("cat", { deps, excludeMessageIds: ["m3"] });
    expect(hits.map((hit) => hit.messageId)).toEqual(["m1"]);
    expect(hits[0]).toMatchObject({
      conversationId: "c1",
      conversationTitle: "Chat",
      role: "user",
      snippet: "my cat sleeps",
    });
    expect(hits[0].score).toBeGreaterThan(0.9);
  });

  it("fails soft: no hits, one log line, and no further requests for a while", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { deps } = makeDeps([message("m1", "cat")]);
    deps.embed.mockRejectedValue(new Error("Embedding request failed with status 404"));

    expect(await semanticSearchMessages("cat", { deps })).toEqual([]);
    expect(isSemanticSearchUnavailable(1000)).toBe(true);
    const calls = deps.embed.mock.calls.length;
    expect(await semanticSearchMessages("cat again", { deps })).toEqual([]);
    expect(deps.embed.mock.calls.length).toBe(calls);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
