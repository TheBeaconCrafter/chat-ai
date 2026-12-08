// Token and cost bookkeeping of one chat, read from the `meta.usage` every
// answer already stores, plus the model's advertised context window.

/** "128k" → 128000, "1M" → 1000000, "32768" → 32768, otherwise null. */
export function parseContextLength(value) {
  if (typeof value === "number") return value > 0 ? value : null;
  const match = String(value ?? "")
    .trim()
    .replace(/[,_\s]/g, "")
    .match(/^(\d+(?:\.\d+)?)([kKmM]?)/);
  if (!match) return null;
  const number = Number(match[1]);
  const unit = match[2].toLowerCase();
  const scaled = unit === "k" ? number * 1000 : unit === "m" ? number * 1_000_000 : number;
  return scaled > 0 ? Math.round(scaled) : null;
}

/**
 * Totals of a chat: tokens and cost summed over every answer, and the size of
 * the latest request (prompt + answer), which is what the next turn resends.
 */
export function conversationUsage(messages = []) {
  let totalTokens = 0;
  let cost = 0;
  let hasCost = false;
  let lastContextTokens = 0;
  for (const message of messages) {
    if (message?.role !== "assistant") continue;
    const usage = message.meta?.usage;
    if (!usage) continue;
    const prompt = Number(usage.prompt_tokens) || 0;
    const completion = Number(usage.completion_tokens) || 0;
    totalTokens += Number(usage.total_tokens) || prompt + completion;
    if (typeof usage.cost === "number" && Number.isFinite(usage.cost)) {
      cost += usage.cost;
      hasCost = true;
    }
    if (prompt + completion > 0) lastContextTokens = prompt + completion;
  }
  return { totalTokens, cost: hasCost ? cost : null, lastContextTokens };
}

/** Share of the context window in use (0–1), or null when unknown. */
export function contextShare(messages, contextLength) {
  const limit = parseContextLength(contextLength);
  if (!limit) return null;
  const { lastContextTokens } = conversationUsage(messages);
  if (!lastContextTokens) return null;
  return Math.min(lastContextTokens / limit, 1);
}

export const LONG_CHAT_SHARE = 0.8;

export const formatTokens = (value) =>
  value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k` : String(value);
