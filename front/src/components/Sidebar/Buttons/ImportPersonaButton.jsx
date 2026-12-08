import { useTranslation } from "react-i18next";
import { Bot } from "@carbon/icons-react";
import { useToast } from "../../../hooks/useToast";
import ShortcutTooltip from "../ShortcutTooltip";
import { useModal } from "../../../modals/ModalContext";


export default function ImportPersonaButton({
  variant = "icon",
  topicId = null,
  workspaceId = null,
}) {
  const { t } = useTranslation();
  const { notifySuccess, notifyError } = useToast();
  const { openModal } = useModal();

  if (variant === "icon") {
    return (
      <ShortcutTooltip label={t("sidebar.import_persona")}>
        <button
          onClick={() => {
            openModal("importPersona", {
              topicId: topicId,
              workspaceId: workspaceId,
            });
          }}
          data-guide="import-persona"
          aria-label={t("sidebar.import_persona")}
          className="cursor-pointer flex-shrink-0 p-1.5 rounded-2xl hover:bg-base-200 transition-all duration-200 flex items-center justify-center"
          style={{ WebkitTapHighlightColor: "transparent" }}
        >
          <Bot size={20} className="text-accent" />
        </button>
      </ShortcutTooltip>
    )
  }

  if (variant === "rail") {
    return (
      <ShortcutTooltip label={t("sidebar.import_persona")}>
        <button
          onClick={() => {
            openModal("importPersona", {
              topicId: topicId,
              workspaceId: workspaceId,
            });
          }}
          data-guide="import-persona"
          aria-label={t("sidebar.import_persona")}
          className={`cursor-pointer p-2.5 hover:bg-success/10 hover:text-success rounded-2xl transition-all duration-200 flex items-center justify-center`}
          style={{ WebkitTapHighlightColor: "transparent" }}
        >
          <Bot size={22} className="text-accent" />
        </button>
      </ShortcutTooltip>
    )
  }

  // Render sidebar button variant (with text)
  if (variant === "sidebar") {
    return (
      <>
        <ShortcutTooltip label={t("sidebar.import_persona")}>
          <button
          onClick={() => {
            openModal("importPersona", {
              topicId: topicId,
              workspaceId: workspaceId,
            });
          }}
          data-guide="import-persona"
          aria-label={t("sidebar.import_persona")}
          className="cursor-pointer flex-shrink-0 p-2 rounded-2xl transition-all duration-200 flex items-center justify-center
 hover:bg-base-200 text-base-content"
          style={{ WebkitTapHighlightColor: "transparent" }}
        >
          <Bot size={24} className="text-accent" />
        </button>
      </ShortcutTooltip>
      </>
    );
  }

  // A labelled row in the sidebar's Workspace tools group.
  if (variant === "row") {
    return (
      <button
        type="button"
        onClick={() => {
          openModal("importPersona", {
            topicId: topicId,
            workspaceId: workspaceId,
          });
        }}
        data-guide="import-persona"
        className="flex min-h-9 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-left text-sm text-base-content/80 transition hover:bg-base-300/50 hover:text-base-content"
        style={{ WebkitTapHighlightColor: "transparent" }}
      >
        <Bot size={16} className="shrink-0 text-base-content/60" />
        <span className="truncate">{t("sidebar.import_persona")}</span>
      </button>
    );
  }

  // Default fallback
  return null;
}
