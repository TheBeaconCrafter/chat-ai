import { useTranslation } from "react-i18next";
import { Chat, ChevronRight, Locked } from "@carbon/icons-react";

import { useModal } from "../../modals/ModalContext";

/**
 * The quiet line under the empty chat's composer: where the history lives,
 * and a way into a persona chat for someone who does not know what to ask.
 */
export default function Motto({ topicId = null, showPersona = true }) {
  const { t } = useTranslation();
  const { openModal } = useModal();

  return (
    <div className="flex w-full select-none flex-col items-start gap-4 px-1 pt-2.5 md:items-center md:px-0 md:pt-5">
      <p className="flex items-center gap-2 text-sm text-base-content/50">
        <Locked size={14} className="shrink-0" />
        {t("shell.local_history")}
      </p>
      {showPersona && (
        <button
          type="button"
          onClick={() => openModal("importPersona", { topicId })}
          className="btn btn-sm hidden h-9 gap-1.5 rounded-lg border-base-300 bg-transparent px-4 font-medium text-base-content/80 shadow-none hover:bg-base-300/40 md:inline-flex"
        >
          {t("shell.persona_cta")}
          <ChevronRight size={14} />
        </button>
      )}
    </div>
  );
}

/**
 * On a phone the persona entry is a full-width row between the hero and the
 * composer, where a thumb reaches it; `Motto` keeps the desktop button.
 */
export function PersonaStartRow({ topicId = null }) {
  const { t } = useTranslation();
  const { openModal } = useModal();

  return (
    <button
      type="button"
      onClick={() => openModal("importPersona", { topicId })}
      className="flex w-full items-center gap-3 rounded-xl border border-base-300 px-4 py-3 text-left text-sm font-medium text-base-content transition hover:bg-base-300/40 md:hidden"
    >
      <Chat size={18} className="shrink-0 text-base-content/70" />
      <span className="min-w-0 flex-1 truncate">{t("shell.persona_cta")}</span>
      <ChevronRight size={16} className="shrink-0 text-base-content/60" />
    </button>
  );
}
