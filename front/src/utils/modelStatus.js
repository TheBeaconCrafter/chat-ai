// Model availability from the `/models` `status` field. The SAIA docs name
// `ready` and `unavailable`; older responses (and this app's code) used
// `offline`. Both mean the same to the UI: the model is not running right now,
// so it is greyed out and selecting it shows the "model offline" notice.
export const OFFLINE_STATUSES = new Set(["offline", "unavailable"]);

export function normaliseModelStatus(status) {
  return typeof status === "string" ? status.trim().toLowerCase() : "";
}

export function isOfflineStatus(status) {
  return OFFLINE_STATUSES.has(normaliseModelStatus(status));
}

export function isModelOffline(model) {
  return isOfflineStatus(model?.status);
}
