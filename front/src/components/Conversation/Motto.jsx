import { useTranslation } from "react-i18next";
import { Locked } from "@carbon/icons-react";

/**
 * The quiet line under the empty chat's composer: where the history lives.
 * Persona chats start from the sidebar, so the empty chat offers no second entry.
 */
export default function Motto() {
  const { t } = useTranslation();

  return (
    <div className="flex w-full select-none flex-col items-start gap-4 px-1 pt-2.5 md:items-center md:px-0 md:pt-5">
      <p className="flex items-center gap-2 text-sm text-base-content/50">
        <Locked size={14} className="shrink-0" />
        {t("shell.local_history")}
      </p>
    </div>
  );
}
