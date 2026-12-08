import { beforeEach, describe, expect, it } from "vitest";

import { createConversation, db, deleteConversation } from "../index";
import {
  listEmbeddableMessages,
  listMessageEmbeddings,
  putMessageEmbeddings,
} from "../messageEmbeddings";

const settings = { model: { id: "m", name: "M" }, temperature: 0.5, top_p: 0.5, tools: {} };

const text = (value) => [{ type: "text", text: value }];

beforeEach(async () => {
  await Promise.all([
    db.conversations.clear(),
    db.messages.clear(),
    db.content_items.clear(),
    db.message_embeddings.clear(),
  ]);
});

describe("message embedding storage", () => {
  it("lists user and assistant text outside the Meta chat", async () => {
    await createConversation({
      id: "chat-1",
      title: "Cats",
      settings,
      messages: [
        { idx: 0, role: "system", content: text("system prompt") },
        { idx: 1, role: "user", content: text("my cat") },
        { idx: 2, role: "assistant", content: text("nice cat") },
      ],
    });
    await createConversation({
      id: "meta-chat",
      title: "Meta",
      isMetaChat: true,
      settings,
      messages: [{ idx: 0, role: "user", content: text("meta question") }],
    });

    const messages = await listEmbeddableMessages();
    expect(messages.map((entry) => entry.text).sort()).toEqual(["my cat", "nice cat"]);
    expect(messages.every((entry) => entry.conversationTitle === "Cats")).toBe(true);
  });

  it("deletes a conversation's vectors with the conversation", async () => {
    await createConversation({
      id: "chat-1",
      title: "A",
      settings,
      messages: [{ idx: 0, role: "user", content: text("hello") }],
    });
    const [entry] = await listEmbeddableMessages();
    await putMessageEmbeddings([
      {
        messageId: entry.messageId,
        conversationId: "chat-1",
        hash: "h",
        model: "e5",
        vector: new Float32Array([1, 0]),
        updatedAt: 1,
      },
      {
        messageId: "other",
        conversationId: "chat-2",
        hash: "h",
        model: "e5",
        vector: new Float32Array([0, 1]),
        updatedAt: 1,
      },
    ]);

    await deleteConversation("chat-1");
    const rows = await listMessageEmbeddings();
    expect(rows.map((row) => row.messageId)).toEqual(["other"]);
  });
});
