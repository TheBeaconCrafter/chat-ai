import { createConversation } from "../db";
import { createAttachedChat } from "../db/workspaceDb";

export type NewChatTarget = {
  id: string;
  /** True when the chat was linked to a workspace while it was created. */
  attached: boolean;
};

/**
 * Creates the chat "New chat" starts in.
 *
 * A selected workspace wins: the chat is linked to it in the same step, the way
 * the workspace row's "+" does it, so it does not land under "Unsorted chats"
 * as an unassigned chat. Without a workspace the call keeps the old behaviour.
 */
export async function createNewChatConversation(
  workspaceId: string | null,
  conversation: Parameters<typeof createConversation>[0],
): Promise<NewChatTarget> {
  if (!workspaceId) {
    return { id: await createConversation(conversation), attached: false };
  }
  return {
    id: await createAttachedChat(workspaceId, conversation),
    attached: true,
  };
}

type OpenChat = {
  id?: string | null;
  isMetaChat?: boolean;
  persona?: unknown;
  hasFirstPrompt?: boolean;
  folderId?: string | null;
  messages?: Array<{ role?: string; content?: unknown }>;
} | null | undefined;

/**
 * Whether "New chat" can keep the chat that is open instead of creating
 * another one.
 *
 * Only a draft qualifies: nothing sent (text typed into the composer is fine,
 * it stays), no persona, not the Meta chat. It must also sit where the new
 * chat would go — the requested topic (when one is named) and exactly the
 * target workspace: attached to it while a workspace is selected, attached to
 * none otherwise.
 */
export function isReusableEmptyChat(
  chat: OpenChat,
  {
    workspaceId,
    chatWorkspaceIds,
    folderId,
  }: {
    workspaceId: string | null;
    chatWorkspaceIds: string[];
    folderId?: string | null;
  },
): boolean {
  if (!chat?.id) return false;
  if (chat.isMetaChat || chat.id === "meta-chat") return false;
  if (chat.persona) return false;
  if (chat.hasFirstPrompt === true) return false;
  const messages = Array.isArray(chat.messages) ? chat.messages : [];
  const last = messages.length - 1;
  for (const [index, message] of messages.entries()) {
    if (message?.role === "system") continue;
    // Only the composer's draft may follow: a greeting or a sent prompt means
    // the chat has started.
    if (index !== last || message?.role !== "user") return false;
  }
  if (folderId != null && folderId !== (chat.folderId ?? null)) return false;
  if (workspaceId) return chatWorkspaceIds.includes(workspaceId);
  return chatWorkspaceIds.length === 0;
}

/** True while the open page is a draft chat, i.e. the "New chat" view. */
export function isOnDraftChat(chat: OpenChat, pathname: string): boolean {
  if (!chat?.id) return false;
  if (chat.isMetaChat || chat.id === "meta-chat") return false;
  if (chat.hasFirstPrompt !== false) return false;
  return pathname.replace(/\/+$/, "") === `/chat/${chat.id}`;
}
