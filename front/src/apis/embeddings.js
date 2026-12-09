import { authHeaders } from "./authHeaders";
import { backendEndpoint } from "./connection.js";

// The documented SAIA embedding model. It is not listed in `/models`, so it is
// configured (`embeddingModel` in front.json) rather than discovered.
export const DEFAULT_EMBEDDING_MODEL = "e5-mistral-7b-instruct";

export function embeddingModel() {
  return import.meta.env.VITE_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL;
}

export class EmbeddingError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "EmbeddingError";
    this.status = status;
  }
}

/**
 * Embeds a batch of texts through the OpenAI-compatible `/embeddings` route.
 * Returns one vector per input, in input order.
 */
export async function createEmbeddings(
  input,
  { model = embeddingModel(), signal, timeout = 60000 } = {},
) {
  const texts = Array.isArray(input) ? input : [input];
  if (texts.length === 0) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const onAbort = () => controller.abort();
  signal?.addEventListener?.("abort", onAbort);
  try {
    const response = await fetch(
      `${backendEndpoint()}/embeddings`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ model, input: texts, encoding_format: "float" }),
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      throw new EmbeddingError(
        `Embedding request failed with status ${response.status}`,
        response.status,
      );
    }
    const body = await response.json();
    const data = Array.isArray(body?.data) ? body.data : null;
    if (!data || data.length !== texts.length) {
      throw new EmbeddingError("Embedding response has an unexpected shape");
    }
    const vectors = new Array(texts.length);
    data.forEach((entry, position) => {
      const index = Number.isInteger(entry?.index) ? entry.index : position;
      vectors[index] = entry?.embedding;
    });
    if (vectors.some((vector) => !Array.isArray(vector) || vector.length === 0)) {
      throw new EmbeddingError("Embedding response is missing vectors");
    }
    return vectors;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", onAbort);
  }
}
