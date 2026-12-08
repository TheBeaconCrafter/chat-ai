import Tooltip from "../Others/Tooltip";
import { Trans, useTranslation } from "react-i18next";
import { useToast } from "../../hooks/useToast";
import { useSendMessage } from "../../hooks/useSendMessage";
import { useSendWithEnter } from "../../hooks/useSendWithEnter";
import { ArrowUp } from "@carbon/icons-react";
import { isAgentEnabled } from "../../apis/agentEndpoints";

export default function SendButton({localState, setLocalState, handleSend, prompt}) {
    const { t, i18n } = useTranslation();
    const { notifySuccess, notifyError } = useToast();
    const sendWithEnter = useSendWithEnter();
    const sendShortcutKey = sendWithEnter
        ? "common.send_shortcut"
        : "common.send_shortcut_shift_enter";

    function isSafeSettings(localState) {
        const modelName = localState?.settings?.model?.name;
        const isExternalModel =
            typeof modelName === "string" &&
            modelName.toLowerCase().includes("external");

        // The agent does not use the gateway web search; it calls MCP servers itself (agent/mcp.ts)
        const toolsEnabled = !!localState?.settings?.enable_tools && !isAgentEnabled();
        const tools = localState?.settings?.tools || {};

        // Web search should only trigger warnings when the toolset is active
        const webSearchEnabled =
            toolsEnabled &&
            (localState?.settings?.enable_web_search ||
            !!tools.web_search ||
            !!tools.fetch_url);

        const mcpEnabled = !!tools.mcp;

        return !(isExternalModel || webSearchEnabled || mcpEnabled);
    }

    const loading = localState.messages[localState.messages.length - 2]?.role === "assistant"
    ? localState.messages[localState.messages.length - 2]?.loading || false
    : false;
    const attachments = localState.messages[localState.messages.length - 1].content.slice(1);
    const isSafe = isSafeSettings(localState);

    if (loading) return null;
    const canSend = prompt !== "" || attachments.length > 0;
    // A square accent button; the warning tone says that this request can
    // leave GWDG (external model, web search, MCP), as the old icon did.
    const tone = isSafe
        ? canSend
            ? "bg-accent text-accent-content hover:bg-accent/85"
            : "bg-accent/15 text-accent/60"
        : canSend
            ? "bg-warning text-warning-content hover:bg-warning/85"
            : "bg-warning/15 text-warning/60";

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
