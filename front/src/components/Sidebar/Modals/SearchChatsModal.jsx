import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Chat, Search } from "@carbon/icons-react";

import BaseModal from "../../../modals/BaseModal";
import { searchMessages, useConversationList } from "../../../db";
import {
  useSemanticHits,
  useSemanticSearchEnabled,
} from "../../../hooks/useSemanticSearch";

// The dialog shows the newest chats first and stops at a page that still
// scrolls comfortably; the query is what narrows a long history down.
const MAX_RESULTS = 50;
const MAX_MESSAGE_RESULTS = 12;
const MESSAGE_SEARCH_DELAY_MS = 200;

const lastActivity = (conversation) =>
  conversation.lastModified ??
  conversation.lastOpenedAt ??
  conversation.createdAt ??
  0;

/**
 * Title search over the chats stored in this browser. It replaces the inline
 * search field of the sidebar; the input keeps `data-guide="search-input"`, so
 * the `search_chats` tour opens this dialog through the sidebar row and then
 * waits for a query here.
 */
export default function SearchChatsModal({ isOpen, onClose, currentId = null }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const conversations = useConversationList() || [];
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const untitled = t("conversation.untitled", { defaultValue: "Untitled Chat" });

  const results = useMemo(() => {
    const sorted = [...conversations].sort(
      (first, second) => lastActivity(second) - lastActivity(first),
    );
    const matching = normalized
      ? sorted.filter((conversation) =>
          (conversation.title || untitled).toLowerCase().includes(normalized),
        )
      : sorted;
    return matching.slice(0, MAX_RESULTS);
  }, [conversations, normalized, untitled]);

  // Message text is searched in IndexedDB, debounced so typing stays fluid.
  const [messageHits, setMessageHits] = useState([]);
  useEffect(() => {
    if (normalized.length < 2) {
      setMessageHits([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchMessages(normalized, MAX_MESSAGE_RESULTS)
        .then((hits) => {
          if (!cancelled) setMessageHits(hits || []);
        })
        .catch(() => {
          if (!cancelled) setMessageHits([]);
        });
    }, MESSAGE_SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalized]);

  // Opt-in semantic hits ("Related"), without the messages the keyword search
  // already lists. An unavailable embedding service simply yields none.
  const semanticEnabled = useSemanticSearchEnabled();
  const { hits: semanticHits, loading: semanticLoading } = useSemanticHits(
    normalized,
    { enabled: semanticEnabled },
  );
  const relatedHits = useMemo(() => {
    const listed = new Set(messageHits.map((hit) => hit.messageId));
    return semanticHits.filter((hit) => !listed.has(hit.messageId));
  }, [messageHits, semanticHits]);

  const openMessage = (hit) => {
    onClose?.();
    navigate(
      `/chat/${hit.conversationId}?message=${encodeURIComponent(hit.messageId)}`,
    );
  };

  const open = (id) => {
    onClose?.();
    if (id === currentId) return;
    // A chat that lives in a workspace opens its Files panel too, as from the list.
    navigate(`/chat/${id}`, { state: { openWorkspacePanel: true } });
  };

  // One flat order across the three sections, so the arrow keys walk from the
  // chat titles into the message hits and the related hits.
  const items = useMemo(
    () => [
      ...results.map((conversation) => ({ kind: "chat", conversation })),
      ...messageHits.map((hit) => ({ kind: "message", hit })),
      ...relatedHits.map((hit) => ({ kind: "related", hit })),
    ],
    [results, messageHits, relatedHits],
  );
  const listboxId = useId();
  const optionId = (index) => `${listboxId}-option-${index}`;
  const [activeIndex, setActiveIndex] = useState(0);
  // Typing starts over at the first result.
  useEffect(() => setActiveIndex(0), [normalized]);
  const active = items.length
    ? Math.min(Math.max(activeIndex, 0), items.length - 1)
    : -1;

  useEffect(() => {
    if (active < 0 || typeof document === "undefined") return;
    document
      .getElementById(optionId(active))
      ?.scrollIntoView?.({ block: "nearest" });
    // optionId only depends on the stable listbox id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const activate = (item) => {
    if (!item) return;
    if (item.kind === "chat") open(item.conversation.id);
    else openMessage(item.hit);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!items.length) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((items.length + active + step) % items.length);
    } else if (event.key === "Enter") {
      if (event.nativeEvent?.isComposing) return;
      const item = items[active];
      if (!item) return;
      event.preventDefault();
      activate(item);
    }
  };

  const optionProps = (index) => ({
    id: optionId(index),
    role: "option",
    tabIndex: -1,
    "aria-selected": index === active,
    onMouseMove: () => {
      if (index !== active) setActiveIndex(index);
    },
  });

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      titleKey="shell.search_chats"
      maxWidth="max-w-lg"
      contentClassName="flex flex-col gap-3 p-5 pt-0"
    >
      <p className="-mt-2 text-sm text-base-content/60">
        {t("shell.search_description")}
      </p>
      <label className="input input-sm h-10 w-full gap-2 rounded-lg border-base-300 bg-base-200">
        <Search size={16} className="shrink-0 text-base-content/50" />
        <input
          type="text"
          data-guide="search-input"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t("shell.search_placeholder")}
          aria-label={t("shell.search_chats")}
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          className="grow"
        />
      </label>

      <div
        id={listboxId}
        role="listbox"
        aria-label={t("shell.search_chats")}
        className="-mx-2 max-h-96 overflow-y-auto"
      >
      {normalized && results.length > 0 && (
        <p role="presentation" className="px-2 pb-1 text-xs font-medium text-base-content/50">
          {t("shell.search_chats_section")}
        </p>
      )}
      <ul role="group" aria-label={t("shell.search_chats_section")}>
        {items.length === 0 && !semanticLoading ? (
          <li role="presentation" className="px-2 py-6 text-center text-sm text-base-content/60">
            {normalized
              ? t("shell.search_no_results", { query: query.trim() })
              : t("shell.search_empty")}
          </li>
        ) : (
          results.map((conversation, index) => (
            <li key={conversation.id} role="presentation">
              <button
                type="button"
                {...optionProps(index)}
                aria-current={conversation.id === currentId ? "page" : undefined}
                onClick={() => open(conversation.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition ${
                  index === active
                    ? "bg-base-200 text-base-content"
                    : conversation.id === currentId
                      ? "bg-accent/10 text-base-content"
                      : "text-base-content/80"
                }`}
              >
                <Chat size={16} className="shrink-0 text-base-content/50" />
                <span className="min-w-0 flex-1 truncate">
                  {conversation.title || untitled}
                </span>
              </button>
            </li>
          ))
        )}
      </ul>
      {messageHits.length > 0 && (
        <>
          <p role="presentation" className="px-2 pb-1 pt-3 text-xs font-medium text-base-content/50">
            {t("shell.search_messages_section")}
          </p>
          <ul
            role="group"
            aria-label={t("shell.search_messages_section")}
            data-guide="search-message-results"
          >
            <MessageHitItems
              hits={messageHits}
              offset={results.length}
              active={active}
              optionProps={optionProps}
              onOpen={openMessage}
              untitled={untitled}
            />
          </ul>
        </>
      )}
      {semanticEnabled && (relatedHits.length > 0 || semanticLoading) && (
        <>
          <p role="presentation" className="flex items-center gap-2 px-2 pb-1 pt-3 text-xs font-medium text-base-content/50">
            {t("semantic_search.related_section")}
            {semanticLoading && (
              <span
                className="loading loading-spinner loading-xs"
                aria-label={t("semantic_search.searching")}
              />
            )}
          </p>
          <ul
            role="group"
            aria-label={t("semantic_search.related_section")}
            data-guide="search-related-results"
          >
            <MessageHitItems
              hits={relatedHits}
              offset={results.length + messageHits.length}
              active={active}
              optionProps={optionProps}
              onOpen={openMessage}
              untitled={untitled}
            />
          </ul>
        </>
      )}
      </div>

      <p className="border-t border-base-300 pt-3 text-xs text-base-content/50">
        {t("shell.search_scope")}
      </p>
    </BaseModal>
  );
}

function MessageHitItems({ hits, offset, active, optionProps, onOpen, untitled }) {
  const { t } = useTranslation();
  return hits.map((hit, position) => {
    const index = offset + position;
    return (
      <li key={hit.messageId} role="presentation">
        <button
          type="button"
          {...optionProps(index)}
          onClick={() => onOpen(hit)}
          className={`flex w-full flex-col gap-0.5 rounded-lg px-2 py-2 text-left transition ${
            index === active ? "bg-base-200" : ""
          }`}
        >
          <span className="truncate text-sm text-base-content/80">
            {hit.conversationTitle || untitled}
          </span>
          <span className="line-clamp-2 text-xs text-base-content/60">
            <span className="font-medium">
              {hit.role === "user"
                ? t("shell.search_role_user")
                : t("shell.search_role_assistant")}
              {": "}
            </span>
            {hit.snippet}
          </span>
        </button>
      </li>
    );
  });
}
