import { useContext, useState, useEffect} from "react";
import { useTranslation } from "react-i18next";

import AbortButton from "./AbortButton";
import SendButton from "./SendButton";
import MicButton from "./MicButton";
import AttachmentsContainer from "./AttachmentsContainer";
import SettingsButton from "../Header/SettingsButton";
import WarningExternalModel from "../Header/WarningExternalModel";
import ModelButton from "./ModelButton";
import ToolsButton from "./ToolsButton";
import AttachButton from "./AttachButton";
import WorkspaceAttachButton from "./WorkspaceAttachButton";
import { isFeatureEnabled } from "../../config/deployment";
import AttachMediaButton from "./AttachMediaButton";
import PromptTextArea from "./PromptTextArea";
import ModelNoToolsWarning from "./ModelNoToolsWarning";
import SpeechModeButton from "./SpeechModeButton";
import SpeechModePanel from "./SpeechModePanel";
import { Close, OverflowMenuHorizontal } from "@carbon/icons-react";
import { COMPOSER_ICON_SIZE, COMPOSER_TOOL_CLASS } from "./composerTool";
import { isAgentEnabled } from "../../apis/agentEndpoints";
import { isToolsEnabled } from "../../utils/modules";
import { isBrandLocked } from "../../config/brandPolicy";

import { useSendMessage } from "../../hooks/useSendMessage";
import { useSpeechSession } from "../../hooks/useSpeechSession";
import { loadFileMeta } from "../../db";
import { getFileType } from "../../utils/attachments";
import { modelSupportsFileType } from "../../utils/modelCapabilities";
import { getSpeechModule } from "../../utils/speechAudio";
import { useModal } from "../../modals/ModalContext";
import { useDebounce } from "../../hooks/useDebounce";
import UndoButton from "../Conversation/UndoButton";
import { MetaChatSendContext } from "../../context/MetaChatContext";
import { useBrand } from "../../config/BrandProvider";
import { localizeBrandValue } from "../../config/brands";

export default function Prompt({
  localState,
  setLocalState,
  userData,
  modelsData,
  placeholder,
  sendMessage: sendMessageOverride,
  modelPlacement = "top",
}) {
  const { t, i18n } = useTranslation();
  const { brand } = useBrand();
  const brandName =
    localizeBrandValue(brand?.name, i18n.language) || "Chat AI";
  const metaChatSend = useContext(MetaChatSendContext);
  const defaultSendMessage = useSendMessage();
  const sendMessage = sendMessageOverride ?? defaultSendMessage;
  const { openModal } = useModal();
  const speechModeAvailable = Boolean(getSpeechModule()) && !sendMessageOverride;
  // Mirrors the null-render conditions of WorkspaceAttachButton/ToolsButton, so
  // the phone's "more" toggle only appears when it actually hides something.
  const workspacesAvailable = isFeatureEnabled("workspaces");
  const toolsAvailable =
    !isBrandLocked("tools") && (isToolsEnabled() || isAgentEnabled());
  const [trayOpen, setTrayOpen] = useState(false);
  const hasTrayItems =
    speechModeAvailable ||
    (!metaChatSend && (workspacesAvailable || toolsAvailable));
  const speechSession = useSpeechSession({
    localState,
    setLocalState,
    sendMessage,
    enabled: speechModeAvailable,
  });
  const [shouldSend, setShouldSend] = useState(false);
  const [ignoreChanges, setIgnoreChanges] = useState(false);
  const [speechModeOpen, setSpeechModeOpen] = useState(false);
  const lastMessage = localState.messages[localState.messages.length - 1];
  if (lastMessage?.content == undefined){
    // return to a valid conversation
    localState.messages = [{"content" : [{"text" : ""}]}];
  }
  const [prompt, setPrompt] = useState(lastMessage?.content[0]?.text || "");

  const attachments = lastMessage.content.slice(1);
  
  // Update partial local state while preserving other values
  const savePrompt = (nextPrompt = prompt, { clearChoices = false } = {}) => {
    setIgnoreChanges(true);
    setLocalState((prev) => {
      const messages = [...prev.messages]; // shallow copy
      messages[messages.length - 1] = {
        role: "user",
        content: [ { // Replace first content item
            type: "text",
            text: nextPrompt
          }, // Keep other content items
          ...prev.messages[messages.length - 1].content.slice(1)
        ]
      };
      return {
        ...prev,
        messages,
        ...(clearChoices ? { choices: [] } : {}),
      };
    });
  };

  // Effect, watch for changes to prompt in localState
  useEffect(() => {
    if (shouldSend) {
      sendMessage({localState, setLocalState});
      setShouldSend(false);
      setIgnoreChanges(false);
      setPrompt("");
    } else if (ignoreChanges) {
      setIgnoreChanges(false); // Ignored once
    } else {
      setPrompt(
        lastMessage?.content[0]?.text || ""
      );
    }
  }, [localState.messages]);

  // Handle changes to the prompt
  const debouncedSave = useDebounce(savePrompt, 300);
  const handleChange = (e) => {
    setPrompt(e.target.value);
    debouncedSave();
  };
  
  const hasUnprocessedFile = async () => {
    for (const attachment of attachments) {
      if (attachment?.type !== "file" || !attachment.fileId) continue;
      const meta = await loadFileMeta(attachment.fileId);
      if (!meta) continue;
      const fileType = getFileType(meta);
      if (
        (fileType === "pdf" || fileType === "docx") &&
        !modelSupportsFileType(localState.settings.model, fileType)
      ) {
        return true;
      }
    }
    return false;
  };

  // Handle form submission with prompt and files
  const handleSend = async (event, nextPrompt) => {
      event.preventDefault();
      const promptToSend = typeof nextPrompt === "string" ? nextPrompt : prompt;
      if (promptToSend?.trim() === "" && attachments.length === 0) return;
      if (await hasUnprocessedFile()) {
        openModal("unprocessedFiles");
        return;
      }
      debouncedSave.cancel();
      savePrompt(promptToSend, { clearChoices: true });
      setShouldSend(true);
  };
  
  const openSpeechMode = () => {
    setSpeechModeOpen(true);
    void speechSession.start();
  };

  const closeSpeechMode = () => {
    speechSession.stop();
    setSpeechModeOpen(false);
  };

  return (
    <>
    {speechModeOpen && (
      <SpeechModePanel
        phase={speechSession.phase}
        level={speechSession.level}
        error={speechSession.error}
        notice={speechSession.notice}
        onClose={closeSpeechMode}
        onInterrupt={speechSession.interrupt}
        onSendNow={speechSession.sendNow}
        onRetry={speechSession.retry}
      />
    )}
    <div className="prompt-area mx-auto flex w-full max-w-3xl flex-shrink-0 flex-col justify-center overflow-x-hidden rounded-2xl border border-base-300 bg-base-100 text-base-content shadow-sm mobile:h-fit sm:overflow-y-auto">
        {/* Attachments Container */}
        <AttachmentsContainer
          localState={localState}
          setLocalState={setLocalState}
        />
        <ModelNoToolsWarning localState={localState} />
        <div className="relative flex w-full select-none flex-col rounded-2xl bg-base-100 text-base-content">
        {/* Prompt Text Area */}
        <PromptTextArea
          localState={localState}
          setLocalState={setLocalState}
          handleSend={handleSend}
          handleChange={handleChange}
          prompt={prompt}
          placeholder={
            placeholder ??
            (metaChatSend
              ? t("meta_chat.prompt_placeholder")
              : t("shell.prompt_placeholder", { name: brandName }))
          }
        />

        {/* Toolbar: one row. Attach, voice and the chat settings are always
            visible; on a phone the rarer controls (speech mode, workspace,
            tools) sit behind a "more" toggle that swaps them in for the model
            pill, so the row never wraps. From md up everything is inline. */}
        <div className="relative flex w-full items-center gap-1 rounded-b-2xl bg-base-100 px-2 pt-1 pb-2 md:gap-1.5 md:px-3 md:pb-3">
          <div className="flex shrink-0 items-center gap-1 md:gap-1.5">
            <AttachButton
              localState={localState}
              setLocalState={setLocalState}
            />
            <MicButton
              localState={localState}
              setLocalState={setLocalState}
            />
            {hasTrayItems && (
              <div
                data-testid="composer-tray"
                className={`${trayOpen ? "flex" : "hidden"} items-center gap-1 md:flex md:gap-1.5`}
              >
                {speechModeAvailable && <SpeechModeButton onClick={openSpeechMode} />}
                {!metaChatSend && (
                  <>
                    {workspacesAvailable && (
                      <WorkspaceAttachButton
                        localState={localState}
                        setLocalState={setLocalState}
                      />
                    )}
                    {toolsAvailable && (
                      <ToolsButton
                        localState={localState}
                        setLocalState={setLocalState}
                      />
                    )}
                  </>
                )}
              </div>
            )}
            <SettingsButton
              localState={localState}
              setLocalState={setLocalState}
              userData={userData}
              modelsData={modelsData}
            />
            {hasTrayItems && (
              <button
                type="button"
                className={`${COMPOSER_TOOL_CLASS} md:hidden`}
                aria-expanded={trayOpen}
                aria-label={trayOpen ? t("shell.less_tools") : t("shell.more_tools")}
                title={trayOpen ? t("shell.less_tools") : t("shell.more_tools")}
                onClick={() => setTrayOpen((open) => !open)}
              >
                {trayOpen ? (
                  <Close size={COMPOSER_ICON_SIZE} />
                ) : (
                  <OverflowMenuHorizontal size={COMPOSER_ICON_SIZE} />
                )}
              </button>
            )}
          </div>
          <div className="ml-auto flex min-w-0 shrink items-center justify-end gap-1.5 md:gap-2">
            <div className={`${trayOpen ? "hidden md:flex" : "flex"} min-w-0 items-center gap-1.5 md:gap-2`}>
              {/* Data safety indicator */}
              <WarningExternalModel
                localState={localState}
                userData={userData}
                portalPanel
                compact
              />
              <ModelButton
                localState={localState}
                setLocalState={setLocalState}
                modelsData={modelsData}
                placement={modelPlacement}
              />
            </div>
            <AbortButton
              localState={localState}
              setLocalState={setLocalState}
            />
            <SendButton
              localState={localState}
              setLocalState={setLocalState}
              handleSend={handleSend}
              prompt={prompt}
            />
          </div>
        </div>
      </div>
      </div>
    </>
  );
}
