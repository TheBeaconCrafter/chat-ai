import { COMPOSER_ICON_SIZE, COMPOSER_TOOL_CLASS } from "./composerTool";
import { AudioWaveform } from "lucide-react";
import { useTranslation } from "react-i18next";

import Tooltip from "../Others/Tooltip";

export default function SpeechModeButton({ onClick, disabled = false }) {
  const { t } = useTranslation();
  return (
    <Tooltip text={t("conversation.speech_mode_button")}>
      <button
        type="button"
        data-guide="speech-mode"
        className={COMPOSER_TOOL_CLASS}
        onClick={onClick}
        disabled={disabled}
        aria-label={t("conversation.speech_mode_button")}
      >
        <AudioWaveform size={COMPOSER_ICON_SIZE} />
      </button>
    </Tooltip>
  );
}
