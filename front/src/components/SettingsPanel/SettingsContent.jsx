 
//Libraries
import { useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ChevronDown } from "lucide-react";
import { useSelector } from "react-redux";

//Components

import AudioSettingsContainer from "./AudioSettingsContainer";
import ShareSettingsButton from "./ShareSettingsButton";
import SystemPromptContainer from "./SystemPromptContainer";
import TemperatureSlider from "./TemperatureSlider";
import TopPSlider from "./TopPSlider";
import MemoryModeContainer from "./MemoryModeContainer";

//Redux
import { selectUserSettings } from "../../Redux/reducers/userSettingsReducer";

// Hooks
import { useToast } from "../../hooks/useToast";
import {DataSafetyText} from "../Header/WarningExternalModel";

import { useConversationList } from "../../db";
import { getDefaultSettings } from "../../utils/conversationUtils";
import ReasoningEffortContainer from "./ReasoningEffortContainer";
import { getSpeechModule } from "../../utils/speechAudio";
import { isFeatureEnabled } from "../../config/deployment";

const sleep = (delay) => new Promise((resolve) => setTimeout(resolve, delay));
const SPEECH_MODULE_ENABLED = Boolean(getSpeechModule());

const SettingsPanel = ({ localState, setLocalState, userData, modelsData }) => {
  const conversations = useConversationList();
  const { t } = useTranslation();

  //Hooks
  const userSettings = useSelector(selectUserSettings);
  const settings = localState.settings;
  const tools = settings?.tools || {};
  const { notifySuccess, notifyError } = useToast();

  //Local useStates
  const [isOpen, setIsOpen] = useState(false);
  const [direction, setDirection] = useState("down");

  // Reset settings to default values
  const resetDefault = () => {
    const defaultSettings = getDefaultSettings(userSettings);

    // Update system prompt in conversation history
    let updatedMessages = localState.messages.map((item) => {
      if (item.role === "system") {
        return {
          ...item,
          content: [
            {
              type: "text",
              text:
                defaultSettings?.system_prompt || "You are a helpful assistant",
            },
          ],
        };
      } else {
        return item;
      }
    });

    // Reset temperature, top_p, and system prompt to defaults
    setLocalState((prev) => ({
      ...prev,
      messages: updatedMessages,
      settings: {
        ...prev.settings,
        ...defaultSettings,
      },
    }));
  };

  const dropdownRef = useRef(null);
  // Calculate dropdown direction based on available space
  useEffect(() => {
    if (dropdownRef.current) {
      // Get dropdown position relative to viewport
      const rect = dropdownRef.current.getBoundingClientRect();
      // Calculate available space above and below
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      // Set direction based on which has more space
      setDirection(spaceBelow > spaceAbove ? "down" : "up");
    }
  }, [isOpen]); // Only recalculate when dropdown opens/closes

  return (
    <>
      <div className="flex relative w-full h-full flex-col text-base-content min-w-0 min-h-0 max-h-full" data-guide="conversation-settings-panel">
        <div className="shrink-0 border-b border-base-300 px-4 pt-3.5 pb-3">
          <p className="text-sm font-semibold">{t("settings.chat_settings")}</p>
          <p className="text-xs text-base-content/50">{t("settings.chat_settings_hint")}</p>
        </div>
        {/* Settings Panel: one section per concern, separated by hairlines */}
        <div className="flex h-full w-full min-h-0 flex-col divide-y divide-base-300 overflow-y-auto px-4 [&>*]:py-3.5">
          {/* Warning for external models */}
          <div className="empty:hidden">
            <DataSafetyText localState={localState} userData={userData} />
          </div>
          {isFeatureEnabled("memories") && (
            <MemoryModeContainer
              localState={localState}
              setLocalState={setLocalState}
            />
          )}
          <ReasoningEffortContainer
            localState={localState}
            setLocalState={setLocalState}
          />
          <SystemPromptContainer
            localState={localState}
            setLocalState={setLocalState}
          />
          {/* Sampling and voice are rarely changed per chat, so they sit behind
              one disclosure instead of crowding the panel. */}
          <details className="group" data-guide="conversation-settings-more">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-base-content/70 hover:text-base-content [&::-webkit-details-marker]:hidden">
              {t("settings.more_settings")}
              <ChevronDown
                className="h-4 w-4 text-base-content/50 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-3 flex flex-col gap-4">
              <div className="flex flex-col gap-3">
                <TemperatureSlider
                  localState={localState}
                  setLocalState={setLocalState}
                />
                <TopPSlider localState={localState} setLocalState={setLocalState} />
              </div>
              {SPEECH_MODULE_ENABLED && (
                <AudioSettingsContainer
                  localState={localState}
                  setLocalState={setLocalState}
                />
              )}
            </div>
          </details>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-1 border-t border-base-300 px-3 py-2">
          <ShareSettingsButton localState={localState} />
          <button
            className="btn btn-ghost btn-sm select-none"
            type="reset"
            onClick={resetDefault}
          >
            <Trans i18nKey="settings.reset_default" />
          </button>
        </div>
      </div>
    </>
  );
};

export default SettingsPanel;
