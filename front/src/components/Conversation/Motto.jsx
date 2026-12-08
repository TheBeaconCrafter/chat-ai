import { useTranslation } from "react-i18next";
import { ChevronRight, Locked } from "@carbon/icons-react";

import { useModal } from "../../modals/ModalContext";

/**
 * The quiet line under the empty chat's composer: where the history lives,
 * and a way into a persona chat for someone who does not know what to ask.
 */
export default function Motto({ topicId = null, showPersona = true }) {
  const { t } = useTranslation();
  const { openModal } = useModal();

  return (
    <div className="flex w-full select-none flex-col items-center gap-4 pt-5">
      <p className="flex items-center gap-2 text-sm text-base-content/50">
        <Locked size={14} className="shrink-0" />
        {t("shell.local_history")}
      </p>
      {showPersona && (
        <button
          type="button"
          onClick={() => openModal("importPersona", { topicId })}
          className="btn btn-sm h-9 gap-1.5 rounded-lg border-base-300 bg-transparent px-4 font-medium text-base-content/80 shadow-none hover:bg-base-300/40"
        >
          {t("shell.persona_cta")}
          <ChevronRight size={14} />
        </button>
      )}
    </div>
  );
}
