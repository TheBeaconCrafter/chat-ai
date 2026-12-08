// Readable texts for the two model errors a user can act on: a reached quota (429,
// with the limit that was hit and when it resets) and a model that did not finish
// starting on the cluster within the cold-start wait. Everything else keeps the
// caller's generic "<type>: <message> (<status>)" text.
import { rateLimitErrorMessage } from "./rateLimits";
import { isColdStartError } from "./coldStart";

export function friendlyModelError(error, { t, model } = {}) {
  if (!error || typeof t !== "function") return null;
  const rateLimit = rateLimitErrorMessage(error, t);
  if (rateLimit) return rateLimit;
  if (isColdStartError(error)) {
    return t("model_status.cold_start_failed", { model: model || t("model_status.the_model") });
  }
  return null;
}
