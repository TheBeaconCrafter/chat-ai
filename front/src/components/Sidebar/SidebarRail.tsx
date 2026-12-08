import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { Bot, Edit, Grid, Search, SidePanelOpen, User } from "@carbon/icons-react";

import { useModal } from "../../modals/ModalContext";
import ShortcutTooltip from "./ShortcutTooltip";
import ChattyLogo from "../Others/ChattyLogo";
import { isFeatureEnabled } from "../../config/deployment";

const initialsOf = (username?: string) => {
  if (!username) return "";
  if (username.includes(".")) {
    const [first, last] = username.split(".");
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
  }
  return username.slice(0, 2).toUpperCase();
};

/** One icon of the collapsed rail: a quiet square with a tooltip to the right. */
function RailButton({
  label,
  shortcut,
  onClick,
  active = false,
  dataGuide,
  children,
}: {
  label: string;
  shortcut?: string;
  onClick: () => void;
  active?: boolean;
  dataGuide?: string;
  children: ReactNode;
}) {
  return (
    <ShortcutTooltip label={label} shortcut={shortcut} enterDelay={150}>
      <button
        type="button"
        onClick={onClick}
        data-guide={dataGuide}
        aria-label={label}
        className={`grid h-9 w-9 place-items-center rounded-lg transition-colors ${
          active
            ? "bg-base-300/70 text-base-content"
            : "text-base-content/60 hover:bg-base-300/50 hover:text-base-content"
        }`}
        style={{ WebkitTapHighlightColor: "transparent" }}
      >
        {children}
      </button>
    </ShortcutTooltip>
  );
}

/**
 * The collapsed desktop sidebar: a narrow column of icons, like the rails of
 * other chat apps. It only offers what is always useful — open the sidebar,
 * new chat, search, Chatty, workspaces and personas — and the profile at the
 * bottom. Everything else lives in the open sidebar.
 */
export default function SidebarRail({
  localState,
  userData,
  modelsData,
  activeWorkspaceId = null,
  onOpen,
  handleNewConversation,
}: {
  localState: any;
  setLocalState?: any;
  userData: any;
  modelsData: any;
  /** The workspace a new chat and its imports are created in, if one is open. */
  activeWorkspaceId?: string | null;
  onOpen: () => void;
  handleNewConversation: (folderId?: string | null) => Promise<void>;
}) {
  const { openModal } = useModal();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const initials = initialsOf(userData?.username);

  return (
    <div className="brand-sidebar flex h-full flex-col items-center justify-between border-r border-base-300 bg-base-200 py-2">
      <div className="flex flex-col items-center gap-1">
        <RailButton label={t("sidebar.expand")} onClick={() => onOpen?.()}>
          <SidePanelOpen size={18} />
        </RailButton>
        <div className="h-2" />
        <RailButton
          label={t("sidebar.new_conversation")}
          shortcut={t("sidebar.shortcut_new_conversation")}
          onClick={() => {
            void handleNewConversation(localState?.folderId ?? null);
          }}
          dataGuide="new-chat"
        >
          <Edit size={18} />
        </RailButton>
        <RailButton
          label={t("shell.search_chats")}
          shortcut="Ctrl K"
          onClick={() =>
            openModal("searchChats", { currentId: localState?.id ?? null })
          }
        >
          <Search size={18} />
        </RailButton>
        {isFeatureEnabled("meta_chat") && (
          <RailButton
            label={t("meta_chat.help_label")}
            onClick={() => navigate("/meta")}
            active={location.pathname === "/meta"}
          >
            <ChattyLogo className="h-[18px] w-[18px]" />
          </RailButton>
        )}
        {isFeatureEnabled("workspaces") && (
          <RailButton
            label={t("workspace.sidebar_title")}
            onClick={() => onOpen?.()}
            active={location.pathname.startsWith("/workspace")}
          >
            <Grid size={18} />
          </RailButton>
        )}
        <RailButton
          label={t("sidebar.import_persona")}
          onClick={() =>
            openModal("importPersona", {
              topicId: localState?.folderId ?? null,
              workspaceId: activeWorkspaceId,
            })
          }
          dataGuide="import-persona"
        >
          <Bot size={18} />
        </RailButton>
      </div>

      {/* The empty middle opens the sidebar, as a large, quiet target. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => onOpen?.()}
        className="w-full flex-1 cursor-e-resize"
      />

      <ShortcutTooltip label={t("user_settings.title")} enterDelay={150}>
        <button
          type="button"
          onClick={() =>
            openModal("userSettings", { localState, userData, modelsData })
          }
          aria-label={t("user_settings.title")}
          data-guide="user-settings"
          className="grid h-9 w-9 place-items-center rounded-full bg-base-300 text-xs font-medium text-base-content/80 transition hover:ring-2 hover:ring-base-300"
          style={{ WebkitTapHighlightColor: "transparent" }}
        >
          {initials || <User size={16} />}
        </button>
      </ShortcutTooltip>
    </div>
  );
}
