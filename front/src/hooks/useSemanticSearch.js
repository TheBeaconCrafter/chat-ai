import { useContext, useEffect, useState, useSyncExternalStore } from "react";
import { ReactReduxContext } from "react-redux";

import {
  isSemanticSearchUnavailable,
  semanticSearchMessages,
} from "../utils/semanticSearch";

export const SEMANTIC_SEARCH_DELAY_MS = 500;
export const SEMANTIC_MIN_QUERY_LENGTH = 3;

const noopSubscribe = () => () => {};

/**
 * `user_settings.semantic_search`, read without requiring a Redux provider:
 * the search dialog is also rendered in tests and shells without a store, and
 * then the opt-in feature simply stays off.
 */
export function useSemanticSearchEnabled() {
  const store = useContext(ReactReduxContext)?.store;
  return useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    () => store?.getState?.()?.user_settings?.semantic_search === true,
    () => false,
  );
}

/**
 * Debounced semantic hits for `query`. Returns `{ hits, loading }`; any failure
 * of the embedding service yields no hits (the util logs it once).
 */
export function useSemanticHits(query, { enabled, limit = 8 } = {}) {
  const [state, setState] = useState({ hits: [], loading: false });
  const text = String(query || "").trim();
  // After a failure the service is not asked again for a while, and the
  // section stays hidden instead of flashing a spinner.
  const active =
    Boolean(enabled) &&
    text.length >= SEMANTIC_MIN_QUERY_LENGTH &&
    !isSemanticSearchUnavailable();

  useEffect(() => {
    if (!active) {
      setState({ hits: [], loading: false });
      return undefined;
    }
    let cancelled = false;
    setState((previous) => ({ hits: previous.hits, loading: true }));
    const timer = setTimeout(() => {
      semanticSearchMessages(text, { limit })
        .then((hits) => {
          if (!cancelled) setState({ hits: hits || [], loading: false });
        })
        .catch(() => {
          if (!cancelled) setState({ hits: [], loading: false });
        });
    }, SEMANTIC_SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, text, limit]);

  return state;
}
