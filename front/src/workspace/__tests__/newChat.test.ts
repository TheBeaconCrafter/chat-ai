import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createConversation: vi.fn(async () => "plain-chat"),
  createAttachedChat: vi.fn(async () => "workspace-chat"),
}));

vi.mock("../../db", () => ({
  createConversation: mocks.createConversation,
}));

vi.mock("../../db/workspaceDb", () => ({
  createAttachedChat: mocks.createAttachedChat,
}));

import { createNewChatConversation, isReusableEmptyChat } from "../newChat";

const conversation = { title: "New chat" } as never;

describe("createNewChatConversation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates the chat in the selected workspace", async () => {
    const result = await createNewChatConversation("ws-1", conversation);

    expect(mocks.createAttachedChat).toHaveBeenCalledWith("ws-1", conversation);
    expect(mocks.createConversation).not.toHaveBeenCalled();
    expect(result).toEqual({ id: "workspace-chat", attached: true });
  });

  it("creates an unassigned chat without a selected workspace", async () => {
    const result = await createNewChatConversation(null, conversation);

    expect(mocks.createConversation).toHaveBeenCalledWith(conversation);
    expect(mocks.createAttachedChat).not.toHaveBeenCalled();
    expect(result).toEqual({ id: "plain-chat", attached: false });
  });
});

describe("isReusableEmptyChat", () => {
  const empty = {
    id: "c1",
    hasFirstPrompt: false,
    folderId: null,
    messages: [
      { role: "system", content: [{ type: "text", text: "You are helpful." }] },
      { role: "user", content: [{ type: "text", text: "" }] },
    ],
  };
  const none = { workspaceId: null, chatWorkspaceIds: [] as string[] };

  it("keeps a plain empty chat", () => {
    expect(isReusableEmptyChat(empty, none)).toBe(true);
    expect(isReusableEmptyChat({ ...empty, messages: [] }, none)).toBe(true);
  });

  it("refuses a chat with a prompt, a draft, an attachment or an answer", () => {
    expect(isReusableEmptyChat({ ...empty, hasFirstPrompt: true }, none)).toBe(false);
    expect(
      isReusableEmptyChat(
        { ...empty, messages: [{ role: "user", content: [{ type: "text", text: "hi" }] }] },
        none,
      ),
    ).toBe(false);
    expect(
      isReusableEmptyChat(
        { ...empty, messages: [{ role: "user", content: [{ type: "file", fileId: "f" }] }] },
        none,
      ),
    ).toBe(false);
    expect(
      isReusableEmptyChat(
        { ...empty, messages: [{ role: "assistant", content: "Hello" }] },
        none,
      ),
    ).toBe(false);
  });

  it("refuses persona chats, the Meta chat and missing chats", () => {
    expect(isReusableEmptyChat({ ...empty, persona: { name: "Analyst" } }, none)).toBe(false);
    expect(isReusableEmptyChat({ ...empty, id: "meta-chat" }, none)).toBe(false);
    expect(isReusableEmptyChat(null, none)).toBe(false);
  });

  it("matches the target workspace and topic", () => {
    expect(
      isReusableEmptyChat(empty, { workspaceId: "ws-1", chatWorkspaceIds: [] }),
    ).toBe(false);
    expect(
      isReusableEmptyChat(empty, { workspaceId: "ws-1", chatWorkspaceIds: ["ws-1"] }),
    ).toBe(true);
    expect(
      isReusableEmptyChat(empty, { workspaceId: null, chatWorkspaceIds: ["ws-2"] }),
    ).toBe(false);
    expect(isReusableEmptyChat(empty, { ...none, folderId: "topic-1" })).toBe(false);
    expect(
      isReusableEmptyChat({ ...empty, folderId: "topic-1" }, { ...none, folderId: "topic-1" }),
    ).toBe(true);
  });
});
