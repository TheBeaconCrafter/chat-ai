import Tooltip from "../Others/Tooltip";
import { Trans, useTranslation } from "react-i18next";
import { useToast } from "../../hooks/useToast";
import { useSendMessage } from "../../hooks/useSendMessage";
import { useSendWithEnter } from "../../hooks/useSendWithEnter";
import { ArrowUp } from "@carbon/icons-react";

export default function SendButton({localState, setLocalState, handleSend, prompt}) {
    const { t, i18n } = useTranslation();
    const { notifySuccess, notifyError } = useToast();
    const sendWithEnter = useSendWithEnter();
    const sendShortcutKey = sendWithEnter
        ? "common.send_shortcut"
        : "common.send_shortcut_shift_enter";

    const loading = localState.messages[localState.messages.length - 2]?.role === "assistant"
    ? localState.messages[localState.messages.length - 2]?.loading || false
    : false;
    const attachments = localState.messages[localState.messages.length - 1].content.slice(1);

    if (loading) return null;
    const canSend = prompt !== "" || attachments.length > 0;
    // A square accent button, blue in every state. The data-safety triangle
    // beside it marks a request that can leave GWDG, so the send button does
    // not also turn yellow.
    const tone = canSend
        ? "bg-accent text-accent-content hover:bg-accent/85"
        : "bg-accent/15 text-accent/60";

    return (
        <Tooltip text={t(sendShortcutKey)}>
            <button
                type="button"
                data-guide="send"
                aria-label={t("common.send")}
                aria-disabled={!canSend}
                onClick={canSend ? handleSend : undefined}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                    canSend ? "cursor-pointer" : "cursor-default"
                } ${tone}`}
            >
                <ArrowUp size={18} />
            </button>
        </Tooltip>
    );
}
