import { useSyncExternalStore } from "react";
import { getRateLimitSnapshot, subscribeRateLimits } from "../utils/rateLimits";

/** The quota windows this tab has seen in API responses (utils/rateLimits.js). */
export default function useRateLimits() {
  return useSyncExternalStore(subscribeRateLimits, getRateLimitSnapshot, getRateLimitSnapshot);
}
