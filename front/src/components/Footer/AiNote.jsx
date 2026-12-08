import { useTranslation } from "react-i18next";

const HALLUCINATION_URL =
  "https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)";

/**
 * The standing reminder that answers can be wrong. It used to be a dismissible
 * banner above every chat; it is now one quiet line in the footer, so it is
 * always there without asking to be closed.
 */
export default function AiNote({ className = "" }) {
  const { t } = useTranslation();
  return (
    <p className={`text-xs text-base-content/50 ${className}`} data-guide="ai-note">
      <a
        href={HALLUCINATION_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-base-content/30 underline-offset-2 hover:text-base-content"
      >
        {t("footer.ai_note_link")}
      </a>{" "}
      {t("footer.ai_note_rest")}
    </p>
  );
}
