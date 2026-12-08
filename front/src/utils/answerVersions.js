// Answer versions: regenerating an answer keeps the previous ones on the new
// assistant message, so the user can step back with `< 1/3 >` instead of
// losing them. Everything lives in the message's `meta` (unindexed in Dexie,
// so no schema change): `meta.alternatives` holds the other versions and
// `meta.versionIndex` the position of the shown one in the full list.

export const MAX_ANSWER_VERSIONS = 10;

const ownMeta = (meta) => {
  if (!meta) return {};
  const { alternatives: _alternatives, versionIndex: _versionIndex, ...rest } = meta;
  return rest;
};

/** One stored version of an assistant message. */
export const snapshotAnswer = (message) => ({
  content: message?.content ?? [],
  meta: ownMeta(message?.meta),
  createdAt: message?.createdAt ?? Date.now(),
  feedback: message?.feedback ?? {},
});

const hasAnswer = (message) =>
  message?.role === "assistant" &&
  !message.loading &&
  Array.isArray(message.content) &&
  message.content.some(
    (item) => (item?.type === "text" && item.text?.trim()) || item?.type === "file",
  );

/** All versions of a message in display order; the shown one included. */
export function versionsOf(message) {
  const alternatives = Array.isArray(message?.meta?.alternatives)
    ? message.meta.alternatives
    : [];
  const current = snapshotAnswer(message);
  const at = Number.isInteger(message?.meta?.versionIndex)
    ? Math.min(Math.max(message.meta.versionIndex, 0), alternatives.length)
    : alternatives.length;
  return [...alternatives.slice(0, at), current, ...alternatives.slice(at)];
}

/** Position of the shown version and the total count. */
export function versionPosition(message) {
  const total = (message?.meta?.alternatives?.length ?? 0) + 1;
  const index = Number.isInteger(message?.meta?.versionIndex)
    ? Math.min(Math.max(message.meta.versionIndex, 0), total - 1)
    : total - 1;
  return { index, total };
}

/**
 * The versions a regenerated answer inherits from the answer it replaces, or
 * null when there is nothing worth keeping (no answer, still streaming, empty).
 * The oldest versions are dropped beyond MAX_ANSWER_VERSIONS - 1, leaving room
 * for the new answer.
 */
export function inheritedVersions(previous) {
  if (!hasAnswer(previous)) return null;
  const versions = versionsOf(previous);
  return versions.slice(-(MAX_ANSWER_VERSIONS - 1));
}

/** The message showing version `target` instead of the current one. */
export function showVersion(message, target) {
  const versions = versionsOf(message);
  if (target < 0 || target >= versions.length) return message;
  const chosen = versions[target];
  const alternatives = versions.filter((_, index) => index !== target);
  return {
    ...message,
    content: chosen.content,
    createdAt: chosen.createdAt,
    feedback: chosen.feedback ?? {},
    meta: { ...chosen.meta, alternatives, versionIndex: target },
  };
}
