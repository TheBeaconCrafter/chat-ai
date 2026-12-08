// Opt-in semantic search over the user's own chats (`user_settings.semantic_search`).
//
// Message text is sent to the embedding service (`/embeddings`), which is
// GWDG-internal but cannot be end-to-end encrypted, so nothing here runs unless
// the caller checked the setting. The index (`message_embeddings`, Dexie v20)
// is a cache: it is built lazily on the first search, refreshed incrementally
// (only messages whose text hash or model changed) and never includes the Meta
// chat. Every failure is soft: the search returns no semantic hits, logs once
// and stops asking the endpoint for the rest of the session window.

import { createEmbeddings, embeddingModel } from "../apis/embeddings";
import {
  deleteMessageEmbeddings,
  listEmbeddableMessages,
  listMessageEmbeddings,
  putMessageEmbeddings,
} from "../db/messageEmbeddings";

export const MAX_EMBED_CHARS = 3000;
export const EMBED_BATCH_SIZE = 32;
export const MAX_MESSAGES_PER_REFRESH = 512;
export const MIN_SEMANTIC_SCORE = 0.3;
const RETRY_AFTER_FAILURE_MS = 10 * 60 * 1000;

// e5 models expect an instruction on the query side only.
const QUERY_INSTRUCTION =
  "Instruct: Given a search query, retrieve relevant messages from past chat conversations\nQuery: ";

const defaultDeps = {
  embed: (texts) => createEmbeddings(texts),
  listMessages: listEmbeddableMessages,
  listEmbeddings: listMessageEmbeddings,
  putEmbeddings: putMessageEmbeddings,
  deleteEmbeddings: deleteMessageEmbeddings,
  model: () => embeddingModel(),
  now: () => Date.now(),
};

let failedAt = 0;
let loggedFailure = false;
let refreshInFlight = null;

/** Test hook: forget the failure window and any running refresh. */
export function resetSemanticSearchState() {
  failedAt = 0;
  loggedFailure = false;
  refreshInFlight = null;
}

export function isSemanticSearchUnavailable(now = Date.now()) {
  return failedAt > 0 && now - failedAt < RETRY_AFTER_FAILURE_MS;
}

function reportFailure(error, now) {
  failedAt = now;
  if (!loggedFailure) {
    loggedFailure = true;
    console.warn("Semantic search is unavailable:", error?.message || error);
  }
}

/** Text that represents a message in the index: no reasoning, collapsed, bounded. */
export function prepareEmbeddingText(text) {
  const clean = String(text || "")
    .replace(/<think>[\s\S]*?(<\/think>|$)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > MAX_EMBED_CHARS ? clean.slice(0, MAX_EMBED_CHARS) : clean;
}

/** FNV-1a (32 bit) plus the length: enough to tell an edited message apart. */
export function hashText(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${(hash >>> 0).toString(16)}:${text.length}`;
}

export function cosineSimilarity(first, second) {
  if (!first || !second || first.length !== second.length || first.length === 0) {
    return 0;
  }
  let dot = 0;
  let normFirst = 0;
  let normSecond = 0;
  for (let i = 0; i < first.length; i += 1) {
    dot += first[i] * second[i];
    normFirst += first[i] * first[i];
    normSecond += second[i] * second[i];
  }
  if (normFirst === 0 || normSecond === 0) return 0;
  return dot / (Math.sqrt(normFirst) * Math.sqrt(normSecond));
}

/** Rank stored rows against a query vector, best first, dropping weak matches. */
export function rankByVector(queryVector, rows, { limit = 8, minScore = MIN_SEMANTIC_SCORE } = {}) {
  return rows
    .map((row) => ({ row, score: cosineSimilarity(queryVector, row.vector) }))
    .filter((entry) => entry.score >= minScore)
    .sort((first, second) => second.score - first.score)
    .slice(0, Math.max(1, limit));
}

/**
 * Bring the index up to date: embed new or changed messages (newest first, at
 * most `maxMessages` per call, in batches) and drop rows of messages that are
 * gone. Returns `{ embedded, removed, pending }`. Throws on an endpoint error.
 */
export async function refreshEmbeddingIndex(options = {}) {
  const deps = { ...defaultDeps, ...options.deps };
  const maxMessages = options.maxMessages ?? MAX_MESSAGES_PER_REFRESH;
  const batchSize = options.batchSize ?? EMBED_BATCH_SIZE;
  const model = deps.model();

  const [messages, stored] = await Promise.all([deps.listMessages(), deps.listEmbeddings()]);
  const storedById = new Map(stored.map((row) => [row.messageId, row]));
  const liveIds = new Set();
  const stale = [];
  for (const message of messages) {
    const text = prepareEmbeddingText(message.text);
    if (!text) continue;
    liveIds.add(message.messageId);
    const hash = hashText(text);
    const row = storedById.get(message.messageId);
    if (row && row.hash === hash && row.model === model) continue;
    stale.push({ message, text, hash });
  }

  const removedIds = stored
    .filter((row) => !liveIds.has(row.messageId))
    .map((row) => row.messageId);
  await deps.deleteEmbeddings(removedIds);

  stale.sort((first, second) => (second.message.createdAt ?? 0) - (first.message.createdAt ?? 0));
  const work = stale.slice(0, Math.max(0, maxMessages));
  let embedded = 0;
  for (let start = 0; start < work.length; start += batchSize) {
    const batch = work.slice(start, start + batchSize);
    const vectors = await deps.embed(batch.map((entry) => entry.text));
    const now = deps.now();
    await deps.putEmbeddings(
      batch.map((entry, index) => ({
        messageId: entry.message.messageId,
        conversationId: entry.message.conversationId,
        hash: entry.hash,
        model,
        vector: Float32Array.from(vectors[index]),
        updatedAt: now,
      })),
    );
    embedded += batch.length;
  }
  return { embedded, removed: removedIds.length, pending: stale.length - embedded };
}

function snippetOf(text) {
  const clean = prepareEmbeddingText(text);
  return clean.length > 320 ? `${clean.slice(0, 320).trim()}…` : clean;
}

/**
 * Semantic hits for `query` in the same shape as `searchMessages`
 * (`MessageSearchResult`) plus `score`. Returns `[]` on any failure.
 */
export async function semanticSearchMessages(query, options = {}) {
  const deps = { ...defaultDeps, ...options.deps };
  const text = String(query || "").trim();
  if (!text) return [];
  const now = deps.now();
  if (isSemanticSearchUnavailable(now)) return [];
  try {
    if (!refreshInFlight) {
      refreshInFlight = refreshEmbeddingIndex({ ...options, deps }).finally(() => {
        refreshInFlight = null;
      });
    }
    const [[queryVector]] = await Promise.all([
      deps.embed([`${QUERY_INSTRUCTION}${text}`]),
      refreshInFlight,
    ]);
    const model = deps.model();
    const [messages, stored] = await Promise.all([deps.listMessages(), deps.listEmbeddings()]);
    const messageById = new Map(messages.map((message) => [message.messageId, message]));
    const rows = stored.filter((row) => row.model === model && messageById.has(row.messageId));
    const excluded = new Set(options.excludeMessageIds || []);
    return rankByVector(
      queryVector,
      rows.filter((row) => !excluded.has(row.messageId)),
      { limit: options.limit ?? 8, minScore: options.minScore },
    ).map(({ row, score }) => {
      const message = messageById.get(row.messageId);
      return {
        conversationId: message.conversationId,
        conversationTitle: message.conversationTitle,
        folderId: message.folderId,
        messageId: message.messageId,
        role: message.role,
        createdAt: message.createdAt,
        snippet: snippetOf(message.text),
        score,
      };
    });
  } catch (error) {
    reportFailure(error, now);
    return [];
  }
}
