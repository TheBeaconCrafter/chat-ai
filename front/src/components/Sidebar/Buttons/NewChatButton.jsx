import { useTranslation } from "react-i18next";
import { AddFilled, Edit } from "@carbon/icons-react";
import { useToast } from "../../../hooks/useToast";
import ShortcutTooltip from "../ShortcutTooltip";
import { useModal } from "../../../modals/ModalContext";


export default function NewChatButton({
  variant = "icon",
  topicId = null,
  onNewConversation = null,
  // The open page is a draft chat: this row is where the user is.
  active = false,
}) {
  const { t } = useTranslation();
  const { notifySuccess, notifyError } = useToast();
  const { openModal } = useModal();

  if (variant === "icon") {
    return (
      <button
        onClick={() => {onNewConversation(topicId);}}
        data-guide="new-chat"
        className="text-accent cursor-pointer flex-shrink-0 p-1.5 gap-1.5 rounded-2xl hover:bg-base-200 transition-all duration-200 flex items-center justify-center"
      >
        <AddFilled size={18} className="text-accent" />
        <span className="truncate text-xs font-semibold py-1 pr-1">
          {t("sidebar.new_conversation")}
        </span>
      </button>
    )
  }

  if (variant === "rail") {
    return (
      <ShortcutTooltip
        label={t("sidebar.new_conversation")}
        shortcut={t("sidebar.shortcut_new_conversation")}
      >
        <button
          onClick={() => {onNewConversation(topicId);}}
          data-guide="new-chat"
          className={`cursor-pointer p-2.5 hover:bg-info/10 hover:text-info rounded-2xl flex items-center justify-center`}
          aria-label={t("sidebar.new_conversation")}
        >
          <AddFilled size={22} className="text-accent" />
        </button>
      </ShortcutTooltip>
    )
  }

  // Render sidebar button variant (with text)
  if (variant === "sidebar") {
    return (
      <>
        <button
          onClick={() => {onNewConversation(topicId);}}
          data-guide="new-chat"
          aria-current={active ? "page" : undefined}
          className={`flex min-h-9 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-left text-sm text-base-content transition touch-manipulation ${
            active ? "bg-base-300/70 font-medium" : "hover:bg-base-300/50"
          }`}
          style={{
            WebkitTapHighlightColor: "transparent"
          }}
        >
          <Edit size={16} className="shrink-0 text-base-content/70" />
          <span className="truncate">
            {t("sidebar.new_conversation")}
          </span>
        </button>
      </>
    );
  }

  // Default fallback
  return null;
}
