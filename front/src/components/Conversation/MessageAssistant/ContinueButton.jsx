import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";

/** Shown under an answer that stopped at the model's output limit. */
export default function ContinueButton({ onContinue, disabled }) {
  const { t } = useTranslation();
  return (
    <div className="mt-2 flex items-center gap-2 text-xs text-base-content/60" data-guide="continue-answer">
      <span>{t("conversation.continue_hint")}</span>
      <button
        type="button"
        className="btn btn-xs gap-1"
        onClick={onContinue}
        disabled={disabled}
      >
        {t("conversation.continue")}
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
