import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";

import { useModal } from "../modals/ModalContext";
import { abortRequest } from "../apis/chatCompletions";
import { toggleSidebar } from "../Redux/reducers/interfaceSettingsSlice";
import { stripThinking } from "../utils/thinking";
import { matchShortcut } from "../utils/shortcuts";
import { useToast } from "./useToast";
import { useTranslation } from "react-i18next";

const isGenerating = (messages = []) => {
  const candidate = messages[messages.length - 2];
  return candidate?.role === "assistant" && !!candidate?.loading;
};

/** Text of the newest finished assistant answer, without reasoning. */
export const lastAnswerText = (messages = []) => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "assistant" || message.loading) continue;
    const text = (message.content || [])
      .filter((item) => item?.type === "text" && item.text)
      .map((item) => item.text)
      .join("\n\n");
    if (text.trim()) return stripThinking(text).trim();
  }
  return "";
};

/**
 * Global shortcuts of a chat page (see `utils/shortcuts.js`). New chat keeps its
 * own handler in `SidebarWrapper`; the entry here only documents it.
 */
export function useGlobalShortcuts({ localState } = {}) {
  const openModal = useModal()?.openModal;
  const dispatch = useDispatch();
  const { notifySuccess } = useToast();
  const { t } = useTranslation();
  const stateRef = useRef(localState);
  stateRef.current = localState;

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.defaultPrevented || event.isComposing) return;
      const shortcut = matchShortcut(event);
      if (!shortcut || shortcut.id === "new_chat") return;
      const messages = stateRef.current?.messages || [];

      switch (shortcut.id) {
        case "search":
          if (!openModal) return;
          event.preventDefault();
          openModal("searchChats", { currentId: stateRef.current?.id ?? null });
          break;
        case "help":
          if (!openModal) return;
          event.preventDefault();
          openModal("shortcuts");
          break;
        case "toggle_sidebar":
          event.preventDefault();
          dispatch(toggleSidebar());
          break;
        case "focus_composer": {
          const composer = document.querySelector("textarea[data-composer]");
          if (!composer) return;
          event.preventDefault();
          composer.focus();
          break;
        }
        case "copy_last": {
          // Leave a real text selection to the browser's own copy.
          if (window.getSelection?.()?.toString()) return;
          const text = lastAnswerText(messages);
          if (!text) return;
          event.preventDefault();
          navigator.clipboard
            ?.writeText(text)
            .then(() => notifySuccess(t("shortcuts.copied")))
            .catch(() => {});
          break;
        }
        case "stop":
          // Escape only stops a running answer; a dialog keeps its own Escape.
          if (!isGenerating(messages)) return;
          if (document.querySelector("[role='dialog'], dialog[open]")) return;
          abortRequest();
          break;
        default:
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openModal, dispatch, notifySuccess, t]);
}
