import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import {
  LONG_CHAT_SHARE,
  contextShare,
  conversationUsage,
  formatTokens,
} from "../../utils/chatUsage";

const modelOf = (settings, modelsData) => {
  const model = settings?.model;
  const id = typeof model === "string" ? model : model?.id;
  const list = Array.isArray(modelsData) ? modelsData : [];
  return list.find((entry) => entry?.id === id) || (typeof model === "object" ? model : null);
};

/** Tokens, cost and context use of a chat, from the answers' stored usage. */
export function useChatUsage(localState, modelsData) {
  return useMemo(() => {
    const messages = localState?.messages || [];
    const usage = conversationUsage(messages);
    const model = modelOf(localState?.settings, modelsData);
    const share = contextShare(messages, model?.contextLength);
    return { ...usage, share };
  }, [localState?.messages, localState?.settings, modelsData]);
}

/** One quiet line under the chat title: "12.4k tokens · 0.0312 cost · 18 % context". */
export function ChatUsageLine({ usage }) {
  const { t } = useTranslation();
  if (!usage?.totalTokens) return null;
  const parts = [`${formatTokens(usage.totalTokens)} ${t("conversation.meta_tokens")}`];
  if (usage.cost !== null && usage.cost !== undefined) {
    parts.push(
      `${usage.cost.toLocaleString(undefined, { maximumSignificantDigits: 3 })} ${t("conversation.meta_cost")}`,
    );
  }
  return (
    <p
      className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-base-content/50"
      data-guide="chat-usage"
    >
      <span>{parts.join(" · ")}</span>
      {usage.share !== null && usage.share !== undefined && (
        <span
          className="inline-flex items-center gap-1.5"
          title={t("conversation.context_tooltip")}
        >
          <progress
            className={`progress h-1 w-14 ${usage.share >= LONG_CHAT_SHARE ? "progress-warning" : ""}`}
            value={Math.round(usage.share * 100)}
            max="100"
            aria-label={t("conversation.context_label")}
          />
          {t("conversation.context_used", { percent: Math.round(usage.share * 100) })}
        </span>
      )}
    </p>
  );
}

/** Shown after the last message once the chat fills most of the context window. */
export function LongChatNotice({ usage, onSummarize }) {
  const { t } = useTranslation();
  if (usage?.share === null || usage?.share === undefined || usage.share < LONG_CHAT_SHARE) {
    return null;
  }
  return (
    <div
      className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-base-300 bg-base-100 px-3 py-2 text-xs text-base-content/70"
      data-guide="long-chat-notice"
      role="status"
    >
      <span className="min-w-0 flex-1">{t("conversation.long_chat")}</span>
      <button type="button" className="btn btn-xs" onClick={onSummarize}>
        {t("conversation.summarize_continue")}
      </button>
    </div>
  );
}
