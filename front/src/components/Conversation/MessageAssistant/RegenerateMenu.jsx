import { useEffect, useMemo, useRef } from "react";
import { RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";

import ProviderMark from "../../Header/ProviderMark";
import { ACTION_BUTTON, ACTION_ICON } from "../messageActions";

const modelId = (model) => (typeof model === "string" ? model : model?.id);

/**
 * Regenerate this answer, with the chat's model or once with another one. The
 * chat's own model setting is not changed by the second option.
 */
export default function RegenerateMenu({ modelsData, currentModel, onRegenerate, disabled }) {
  const { t } = useTranslation();
  const detailsRef = useRef(null);
  const models = useMemo(
    () =>
      (Array.isArray(modelsData) ? modelsData : []).filter(
        (model) => model?.id && model.status !== "offline" && model.status !== "unavailable",
      ),
    [modelsData],
  );
  const currentId = modelId(currentModel);

  // <details> stays open on its own; close it on an outside click or Escape.
  useEffect(() => {
    const close = (event) => {
      const details = detailsRef.current;
      if (!details?.open) return;
      if (event.type === "keydown" ? event.key === "Escape" : !details.contains(event.target)) {
        details.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  const pick = (model) => {
    if (detailsRef.current) detailsRef.current.open = false;
    onRegenerate(model);
  };

  return (
    <details ref={detailsRef} className="dropdown dropdown-top dropdown-center" data-guide="regenerate-answer">
      <summary
        className={`${ACTION_BUTTON} list-none ${disabled ? "btn-disabled" : ""}`}
        title={t("common.regenerate")}
        aria-label={t("common.regenerate")}
      >
        <RotateCw className={ACTION_ICON} />
      </summary>
      <ul className="menu dropdown-content z-30 mb-1 max-h-72 w-56 flex-nowrap overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1 text-sm shadow-lg">
        <li>
          <button type="button" onClick={() => pick(null)}>
            <RotateCw className="h-4 w-4" />
            {t("conversation.regenerate_same")}
          </button>
        </li>
        {models.length > 1 && (
          <li className="menu-title px-3 pt-2 text-xs font-medium text-base-content/50">
            {t("conversation.regenerate_with")}
          </li>
        )}
        {models.length > 1 &&
          models
            .filter((model) => model.id !== currentId)
            .map((model) => (
              <li key={model.id}>
                <button type="button" onClick={() => pick(model)} className="min-w-0">
                  <ProviderMark model={model} size={14} />
                  <span className="truncate">{model.name || model.id}</span>
                </button>
              </li>
            ))}
      </ul>
    </details>
  );
}
