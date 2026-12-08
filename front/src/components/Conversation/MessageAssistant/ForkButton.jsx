import { Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ACTION_BUTTON, ACTION_ICON } from "../messageActions";

export default function ForkButton({ handleForkConversation }) {
    const { t } = useTranslation();
    return (
        <button onClick={handleForkConversation} data-guide="fork-button" title={t("common.fork")} aria-label={t("common.fork")} className={ACTION_BUTTON}>
            <Workflow
                className={ACTION_ICON}
                alt="fork_icon"
            />
        </button>
    );
}
