import { useTranslation } from "react-i18next";

const formatCost = (value) =>
    value.toLocaleString(undefined, { maximumSignificantDigits: 4 });

export default function MetaBox({ meta }) {
    const { t } = useTranslation();
    // Function to truncate the model name
    const truncateModel = (text, length) => {
        if (!text) return "";
        return text.length > length ? text.slice(0, length) + "..." : text;
    };
    let parts = [];
    if (meta?.model) {
        // Truncate very long model names — adjust as needed
        parts.push(truncateModel(meta.model, 30));
    }
    if (meta?.usage) {
        const promptTokens = meta.usage?.prompt_tokens ?? "N/A";
        const completionTokens = meta.usage?.completion_tokens ?? "N/A";
        parts.push(`${promptTokens} + ${completionTokens} ${t("conversation.meta_tokens")}`);
        const cost = meta.usage?.cost;
        if (typeof cost === "number" && Number.isFinite(cost)) {
            parts.push(`${formatCost(cost)} ${t("conversation.meta_cost")}`);
        }
    }
    // Combine with non-breaking spaces around dot
    const displayText = parts.join(" \u00A0•\u00A0 ");

    return (
        <div className="hidden min-w-0 shrink px-1 sm:block max-w-[400px] md:max-w-[800px]">
            <p
                className="
 text-xs text-base-content/60
                    truncate
                "
            >
                {displayText}
            </p>
        </div>
    );
}