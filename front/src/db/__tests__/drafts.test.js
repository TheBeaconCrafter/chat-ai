import { beforeEach, describe, expect, it } from "vitest";
import {
  createConversation,
  db,
  isDraftConversation,
  pruneDraftConversations,
  updateConversation,
  getConversationMeta,
} from "../index";

const settings = {
  model: { id: "test-model", name: "Test Model" },
  temperature: 0.5,
  top_p: 0.5,
  tools: {},
};

const text = (role, value) => ({ role, content: [{ type: "text", text: value }] });

beforeEach(async () => {
  await db.conversations.clear();
  await db.messages.clear();
  await db.content_items.clear();
});

describe("draft chats", () => {
  it("does not count text typed into the composer as a sent prompt", async () => {
    const id = await createConversation({
      title: "",
      settings,
      messages: [text("system", "Be brief."), text("user", "")],
    });
    expect((await getConversationMeta(id)).hasFirstPrompt).toBe(false);

    const meta = await getConversationMeta(id);
    await updateConversation(id, {
      title: "",
      settings,
      messages: [text("system", "Be brief."), text("user", "typed, not sent")],
      lastModified: meta.lastModified,
    });
    expect((await getConversationMeta(id)).hasFirstPrompt).toBe(false);
  });

  it("counts a sent prompt once an answer follows it", async () => {
    const id = await createConversation({
      title: "Chat",
      settings,
      messages: [text("user", "hello"), text("assistant", "hi"), text("user", "")],
    });
    expect((await getConversationMeta(id)).hasFirstPrompt).toBe(true);
  });

  it("recognises drafts, never the Meta chat", () => {
    expect(isDraftConversation({ id: "a", hasFirstPrompt: false })).toBe(true);
    expect(isDraftConversation({ id: "a", hasFirstPrompt: true })).toBe(false);
    expect(isDraftConversation({ id: "a" })).toBe(false);
    expect(isDraftConversation({ id: "meta-chat", hasFirstPrompt: false })).toBe(false);
  });

  it("prunes old drafts, keeping the named ones, recent ones and real chats", async () => {
    const now = 1_000_000_000;
    const row = (id, extra) => ({
      id,
      title: "",
      settings,
      messageCount: 0,
      folderId: null,
      createdAt: now - 3_600_000,
      lastModified: now - 3_600_000,
      ...extra,
    });
    await db.conversations.bulkPut([
      row("old-draft", { hasFirstPrompt: false }),
      row("kept-draft", { hasFirstPrompt: false }),
      row("fresh-draft", { hasFirstPrompt: false, lastModified: now - 1000 }),
      row("real-chat", { hasFirstPrompt: true }),
      row("meta-chat", { hasFirstPrompt: false, isMetaChat: true }),
    ]);

    const removed = await pruneDraftConversations(["kept-draft"], { now });

    expect(removed).toBe(1);
    const ids = (await db.conversations.toArray()).map((c) => c.id).sort();
    expect(ids).toEqual(["fresh-draft", "kept-draft", "meta-chat", "real-chat"]);
  });
});
