import { ThumbsUp, ThumbsDown, MessageCircleReply } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ACTION_BUTTON, ACTION_ICON } from "../messageActions";

/**
 * Rating controls under an assistant message.
 *
 * A click posts the rating through `sendFeedbackFunc`, which stores it on the
 * message and sends it to the deployment's feedback receiver; it never starts a
 * model turn. Clicking the same thumb again clears the rating.
 */
export default function FeedbackButtons({
  localState,
  message_index,
  setFeedbackMode,
  sendFeedbackFunc,
}) {
  const { t } = useTranslation();
  const msg = localState.messages[message_index];

  const sendFeedbackThumbsUp = () => {
    sendFeedbackFunc(
      msg?.feedback?.rating == 1 ? undefined : 1,
      msg?.feedback?.comment,
      msg?.feedback?.result,
    );
  };

  const sendFeedbackThumbsDown = () => {
    sendFeedbackFunc(
      msg?.feedback?.rating == -1 ? undefined : -1,
      msg?.feedback?.comment,
      msg?.feedback?.result,
    );
  };

  const editFeedback = () => {
    setFeedbackMode(true);
  };

  return (
    <div className="flex shrink-0 items-center gap-0.5" data-guide="feedback">
      <button type="button" onClick={sendFeedbackThumbsUp} title={t("feedback.thumbsup")} aria-label={t("feedback.thumbsup")} className={ACTION_BUTTON}>
        <ThumbsUp
          className={`${ACTION_ICON} ${msg?.feedback?.rating == 1 ? "text-primary" : ""}`}
          alt={t("feedback.thumbsup")}
        />
      </button>
      <button type="button" onClick={sendFeedbackThumbsDown} title={t("feedback.thumbsdown")} aria-label={t("feedback.thumbsdown")} className={ACTION_BUTTON}>
        <ThumbsDown
          className={`${ACTION_ICON} ${msg?.feedback?.rating == -1 ? "text-primary" : ""}`}
          alt={t("feedback.thumbsdown")}
        />
      </button>
      <button type="button" onClick={editFeedback} title={t("feedback.send")} aria-label={t("feedback.send")} className={ACTION_BUTTON}>
        <MessageCircleReply
          className={`${ACTION_ICON} ${msg?.feedback?.comment ? "text-primary" : ""}`}
          alt={t("feedback.send")}
        />
      </button>
    </div>
  );
}
