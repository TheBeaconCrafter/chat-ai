import { db } from './index'
import type { MessageEmbeddingRow } from './dbTypes'

/**
 * Storage for the opt-in semantic chat search (`utils/semanticSearch.js`).
 *
 * Raw table access stays inside `db/` (AGENTS.md §4.2): the search logic only
 * sees these functions. The index is a cache derived from the messages, so it
 * is never synced, exported or backed up.
 */

export type EmbeddableMessage = {
  messageId: string
  conversationId: string
  conversationTitle: string
  folderId: string | null
  role: string
  createdAt: number
  text: string
}

const INDEXED_ROLES = new Set(['user', 'assistant'])

/** Every user/assistant message with text, outside the Meta chat. */
export async function listEmbeddableMessages(): Promise<EmbeddableMessage[]> {
  const [conversations, messages, contentItems] = await Promise.all([
    db.conversations.toArray(),
    db.messages.toArray(),
    db.content_items.where('type').equals('text').toArray(),
  ])
  const conversationById = new Map(
    conversations
      .filter((conversation) => !conversation.isMetaChat && conversation.id !== 'meta-chat')
      .map((conversation) => [conversation.id, conversation]),
  )
  const textByMessage = new Map<string, { idx: number; text: string }[]>()
  for (const item of contentItems) {
    if (!item.text) continue
    const parts = textByMessage.get(item.messageId) || []
    parts.push({ idx: item.idx ?? 0, text: item.text })
    textByMessage.set(item.messageId, parts)
  }

  const result: EmbeddableMessage[] = []
  for (const message of messages) {
    if (!INDEXED_ROLES.has(message.role)) continue
    const conversation = conversationById.get(message.conversationId)
    if (!conversation) continue
    const parts = textByMessage.get(message.id)
    if (!parts?.length) continue
    const text = parts
      .sort((first, second) => first.idx - second.idx)
      .map((part) => part.text)
      .join('\n')
    result.push({
      messageId: message.id,
      conversationId: conversation.id,
      conversationTitle: (conversation.title || '').trim() || 'Untitled Chat',
      folderId: conversation.folderId ?? null,
      role: message.role,
      createdAt: message.createdAt ?? conversation.lastModified ?? 0,
      text,
    })
  }
  return result
}

export async function listMessageEmbeddings(): Promise<MessageEmbeddingRow[]> {
  return db.message_embeddings.toArray()
}

export async function putMessageEmbeddings(rows: MessageEmbeddingRow[]) {
  if (rows.length) await db.message_embeddings.bulkPut(rows)
}

export async function deleteMessageEmbeddings(messageIds: string[]) {
  if (messageIds.length) await db.message_embeddings.bulkDelete(messageIds)
}

export async function clearMessageEmbeddings() {
  await db.message_embeddings.clear()
}
