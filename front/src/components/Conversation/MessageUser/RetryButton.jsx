import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSendMessage } from "../../../hooks/useSendMessage";
import { useModal } from "../../../modals/ModalContext";
import Tooltip from "../../Others/Tooltip";
import { ACTION_BUTTON, ACTION_ICON } from "../messageActions";
import { inheritedVersions } from "../../../utils/answerVersions";

export default function RetryButton({
  localState,
  setLocalState,
  message_index,
}) {
  const { t } = useTranslation();
  const sendMessage = useSendMessage();
  const { confirmAction } = useModal();

  // Replace the answer with a new one, keeping the old answer as a version
  // (`< 1/2 >`). Later turns are still dropped, so only that case asks first.
  const regenerate = () => {
    const previous = localState.messages[message_index + 1];
    const alternatives = inheritedVersions(previous);
    const newMessages = [...localState.messages];
    newMessages.splice(message_index + 1);
    const newState = { ...localState, messages: newMessages, flush: true };
    setLocalState(newState);
    sendMessage({ localState: newState, setLocalState, alternatives });
  };

  // Messages after the answer (and the empty draft) would be lost.
  const dropsLaterTurns = localState.messages.length > message_index + 3;

  const handleRetry = () =>
    dropsLaterTurns
      ? confirmAction(
          {
            warningKey: "warn_regenerate",
            messageKey: "alert.regenerate_confirm",
            confirmKey: "alert.regenerate_yes",
            danger: true,
          },
          regenerate
        )
      : regenerate();

  return (
    <Tooltip text={t("common.regenerate")}>
      <button onClick={handleRetry} aria-label={t("common.regenerate")} className={ACTION_BUTTON}>
        <RotateCw
          className={ACTION_ICON}
          alt="icon_retry"
        />
      </button>
    </Tooltip>
  );
}
