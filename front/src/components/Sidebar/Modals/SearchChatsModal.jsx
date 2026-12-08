import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Chat, Search } from "@carbon/icons-react";

import BaseModal from "../../../modals/BaseModal";
import { useConversationList } from "../../../db";

// The dialog shows the newest chats first and stops at a page that still
// scrolls comfortably; the query is what narrows a long history down.
const MAX_RESULTS = 50;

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

  const open = (id) => {
    onClose?.();
    if (id === currentId) return;
    // A chat that lives in a workspace opens its Files panel too, as from the list.
    navigate(`/chat/${id}`, { state: { openWorkspacePanel: true } });
  };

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
          onKeyDown={(event) => {
            if (event.key === "Enter" && results[0]) {
              event.preventDefault();
              open(results[0].id);
            }
          }}
          placeholder={t("shell.search_placeholder")}
          aria-label={t("shell.search_chats")}
          className="grow"
        />
      </label>

      <ul className="-mx-2 max-h-80 overflow-y-auto" role="listbox">
        {results.length === 0 ? (
          <li className="px-2 py-6 text-center text-sm text-base-content/60">
            {normalized
              ? t("shell.search_no_results", { query: query.trim() })
              : t("shell.search_empty")}
          </li>
        ) : (
          results.map((conversation) => (
            <li key={conversation.id}>
              <button
                type="button"
                role="option"
                aria-selected={conversation.id === currentId}
                onClick={() => open(conversation.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-base-200 ${
                  conversation.id === currentId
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

      <p className="border-t border-base-300 pt-3 text-xs text-base-content/50">
        {t("shell.search_scope")}
      </p>
    </BaseModal>
  );
}
