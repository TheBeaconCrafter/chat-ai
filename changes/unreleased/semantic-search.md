### Semantic chat search (opt-in)

- New user setting **Semantic chat search** (Settings → Chat, default off). When on, Search chats
  shows a **Related** section with messages that match the meaning of the query, and the Meta chat's
  `search_messages` tool adds those hits too.
- Message text is sent to the SAIA `/embeddings` endpoint (new `back` route `POST /embeddings`);
  vectors are cached locally in IndexedDB (`message_embeddings`, Dexie v20) and refreshed
  incrementally. Switching the setting off deletes the local index.
- New `front.json` key `embeddingModel` (default `e5-mistral-7b-instruct`).
- Deployments without an `/embeddings` route keep working: the section simply stays hidden.
- New feature guide `semantic_search`.
