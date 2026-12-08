// A parameter count such as "30B", "8b", "1.5B" or "235B".
const SIZE_TOKEN = /^\d+(?:\.\d+)?[bm]$/i;

/**
 * The short label of a model for the composer's pill: its name up to and
 * including the parameter count ("Qwen 3 30B A3B Instruct 2507" → "Qwen 3 30B").
 * A name without a count keeps its first three words. The full name stays in
 * the picker and in the pill's title, so nothing is lost.
 */
export function shortModelName(model) {
  const name = (model?.name || model?.id || "").trim();
  if (!name) return "";
  const words = name.split(/\s+/);
  const sizeIndex = words.findIndex((word) => SIZE_TOKEN.test(word));
  if (sizeIndex >= 0) return words.slice(0, sizeIndex + 1).join(" ");
  return words.slice(0, 3).join(" ");
}
