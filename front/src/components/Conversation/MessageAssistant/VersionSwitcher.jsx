import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { showVersion, versionPosition } from "../../../utils/answerVersions";
import { ACTION_BUTTON, ACTION_ICON } from "../messageActions";

/** `< 2/3 >` between the kept versions of a regenerated answer. */
export default function VersionSwitcher({ message, message_index, setLocalState, disabled }) {
  const { t } = useTranslation();
  const { index, total } = versionPosition(message);
  if (total < 2) return null;

  const go = (target) =>
    setLocalState((prev) => {
      const messages = [...prev.messages];
      const current = messages[message_index];
      if (!current || current.loading) return prev;
      messages[message_index] = showVersion(current, target);
      return { ...prev, messages, flush: true };
    });

  return (
    <span className="inline-flex items-center" data-guide="answer-versions">
      <button
        type="button"
        className={ACTION_BUTTON}
        onClick={() => go(index - 1)}
        disabled={disabled || index === 0}
        title={t("conversation.versions.previous")}
        aria-label={t("conversation.versions.previous")}
      >
        <ChevronLeft className={ACTION_ICON} />
      </button>
      <span
        className="min-w-8 text-center text-xs tabular-nums"
        aria-label={t("conversation.versions.position", { index: index + 1, total })}
      >
        {index + 1}/{total}
      </span>
      <button
        type="button"
        className={ACTION_BUTTON}
        onClick={() => go(index + 1)}
        disabled={disabled || index === total - 1}
        title={t("conversation.versions.next")}
        aria-label={t("conversation.versions.next")}
      >
        <ChevronRight className={ACTION_ICON} />
      </button>
    </span>
  );
}
