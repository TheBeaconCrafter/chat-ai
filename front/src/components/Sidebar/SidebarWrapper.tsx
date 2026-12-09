import { useDispatch, useSelector } from "react-redux";
import SidebarRail from "./SidebarRail";
import { selectShowSidebar, toggleSidebar, closeSidebar } from "../../Redux/reducers/interfaceSettingsSlice";

import { useWindowSize } from "../../hooks/useWindowSize";

import SidebarPanel from "./SidebarPanel";
import SidebarContent from "./SidebarContent";
import { useCallback, useEffect, useRef } from "react";
import SidebarDrawer from "./SidebarDrawer";
import {
  createNewChatConversation,
  isReusableEmptyChat,
} from "../../workspace/newChat";
import { useChatWorkspaces } from "../../db/workspaceDb";
import { pruneDraftConversations } from "../../db";
import { getDefaultConversation } from "../../utils/conversationUtils";
import { useLocation, useNavigate } from "react-router";
import { selectUserSettings } from "../../Redux/reducers/userSettingsReducer";
import { useActiveWorkspaceId } from "../../hooks/useActiveWorkspaceId";

export default function SidebarWrapper({ 
  localState, 
  setLocalState, 
  userData, 
  modelsData 
}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const showSidebar = useSelector(selectShowSidebar);
  const userSettings = useSelector(selectUserSettings);
  // A new chat belongs to the workspace the user is in, just as it inherits the
  // open chat's topic. Without a selected workspace nothing changes.
  const activeWorkspaceId = useActiveWorkspaceId(localState?.id);
  const openChatLinks = useChatWorkspaces(localState?.id);
  // Read at click time; localState changes on every keystroke and must not
  // re-bind the shortcut listener each time.
  const localStateRef = useRef(localState);
  localStateRef.current = localState;
  const { isDesktop, hasDockedSidebar } = useWindowSize();

  useEffect(() => {
    if (!isDesktop) {
      // on tablet or mobile default sidebar to closed
      dispatch(closeSidebar());
    }
  }, [isDesktop, dispatch]);

  const focusPromptInput = useCallback(() => {
    requestAnimationFrame(() => {
      const textarea =
        document.querySelector<HTMLTextAreaElement>("textarea[data-composer]") ??
        document.querySelector<HTMLTextAreaElement>("textarea[name='prompt']");
      if (textarea) {
        textarea.focus();
        const valueLength = textarea.value.length;
        textarea.setSelectionRange(valueLength, valueLength);
      }
    });
  }, []);

  const handleNewConversation = useCallback(async (folderId: string | null = null) => {
    // The open chat is still empty: keep it instead of piling up another
    // draft. Only on its own page, so the composer is the one shown.
    const openChat = localStateRef.current;
    const onOpenChat =
      !!openChat?.id &&
      location.pathname.replace(/\/+$/, "") === `/chat/${openChat.id}`;
    if (
      onOpenChat &&
      isReusableEmptyChat(openChat, {
        workspaceId: activeWorkspaceId,
        chatWorkspaceIds: (openChatLinks || []).map((link) => link.workspaceId),
        folderId,
      })
    ) {
      if (!hasDockedSidebar) dispatch(closeSidebar());
      focusPromptInput();
      void pruneDraftConversations([openChat.id]).catch(() => {});
      return;
    }
    const newConversation = getDefaultConversation(userSettings, folderId ?? null);
    const { id, attached } = await createNewChatConversation(
      activeWorkspaceId,
      newConversation,
    );
    // A chat created in a workspace opens its Files panel, like the workspace
    // row's "+" does.
    navigate(`/chat/${id}`, attached ? { state: { openWorkspacePanel: true } } : undefined);
    focusPromptInput();
    // Drafts left behind are not chats: only the new one and the page being
    // left (still saving) stay; the next run removes the latter.
    void pruneDraftConversations([id, openChat?.id]).catch(() => {});
  }, [
    userSettings,
    navigate,
    focusPromptInput,
    activeWorkspaceId,
    location.pathname,
    openChatLinks,
    hasDockedSidebar,
    dispatch,
  ]);

  useEffect(() => {
    let shortcutLocked = false;
    let unlockTimer: ReturnType<typeof setTimeout> | null = null;

    const startCooldown = () => {
      shortcutLocked = true;
      if (unlockTimer) {
        clearTimeout(unlockTimer);
      }
      unlockTimer = setTimeout(() => {
        shortcutLocked = false;
        unlockTimer = null;
      }, 800);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || !event.shiftKey) {
        return;
      }

      if (event.key.toLowerCase() !== "o") {
        return;
      }

      if (event.repeat || shortcutLocked) {
        return;
      }

      event.preventDefault();
      startCooldown();

      handleNewConversation().catch((error) => {
        console.error("Failed to start new conversation from shortcut", error);
      });
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (unlockTimer) {
        clearTimeout(unlockTimer);
      }
    };
  }, [handleNewConversation]);

  const sidebarContent = (
    <SidebarContent
      localState={localState}
      setLocalState={setLocalState}
      handleNewConversation={handleNewConversation}
      activeWorkspaceId={activeWorkspaceId}
      userData={userData}
      modelsData={modelsData}
    />
  );

  return (
    <>
      <div className="hidden md:flex md:row-span-2 relative min-w-[3.25rem] min-h-0">
        {/**<div className={`hidden h-full md:flex ${showSidebar && isDesktop && "md:hidden"}`}> */}
        <div className={`h-full absolute
                      transition-all duration-300 ease-in-out
                      ${showSidebar && hasDockedSidebar ? "w-[13vw] opacity-0 pointer-events-none" : "w-[3.25rem] opacity-100"}
        `}>
          <SidebarRail 
            localState={localState}
            setLocalState={setLocalState}
            userData={userData}
            modelsData={modelsData}
            activeWorkspaceId={activeWorkspaceId}
            onOpen={() => { dispatch(toggleSidebar()) }}
            handleNewConversation={handleNewConversation} />
        </div>

        {hasDockedSidebar && (

          <div className={`h-full
                        transition-all duration-300 ease-in-out overflow-hidden
          ${showSidebar ? "opacity-100 w-[15rem]" : "w-[3.25rem] opacity-0 pointer-events-none"}`}>
            <SidebarPanel>{sidebarContent}</SidebarPanel>
          </div>
        )}
      </div>
      {!hasDockedSidebar && (
          <SidebarDrawer>{sidebarContent}</SidebarDrawer>
        )}
    </>
  );
}
