import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search } from "@carbon/icons-react";
import { Brain, Image, Mic, TriangleAlert, Video } from "lucide-react";

import DemandIndicator from "./DemandIndicator";
import ProviderMark from "./ProviderMark";
import E2eeLock from "../Others/E2eeLock";
import { isModelOffline } from "../../utils/modelStatus";
import { modelSupportsReasoning } from "../../utils/modelCapabilities";

/** Input capabilities shown as quiet icons beside the model name. */
const CAPABILITIES = [
  { key: "image", Icon: Image, has: (model) => hasInput(model, "image") },
  { key: "video", Icon: Video, has: (model) => hasInput(model, "video") },
  { key: "audio", Icon: Mic, has: (model) => hasInput(model, "audio") },
  { key: "thinking", Icon: Brain, has: (model) => modelSupportsReasoning(model) },
];

function hasInput(model, kind) {
  return Array.isArray(model?.input) && model.input.includes(kind);
}

function ModelCapabilities({ model }) {
  const { t } = useTranslation();
  const present = CAPABILITIES.filter((capability) => capability.has(model));
  if (present.length === 0) return null;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-base-content/45" data-guide="model-capabilities">
      {present.map(({ key, Icon }) => (
        <Icon key={key} size={13} aria-label={t(`shell.capability_${key}`)}>
          <title>{t(`shell.capability_${key}`)}</title>
        </Icon>
      ))}
    </span>
  );
}

/**
 * The composer's model list: a search field and one row per model with its
 * family mark, full name, input capabilities and current load; the selected
 * one is marked by its row background.
 *
 * It only lists and reports a choice; `ModelSelectorWrapper` owns what a
 * selection does (offline warning, conversation settings). An external model
 * keeps the yellow triangle, because choosing it sends the chat outside GWDG,
 * and a keyed model keeps its green E2EE lock.
 */
export default function ModelPicker({ modelsData = [], selectedModel, onChange, onSelected }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();

  const models = useMemo(() => {
    const list = Array.isArray(modelsData) ? modelsData : [];
    if (!normalized) return list;
    return list.filter((model) =>
      [model?.name, model?.id, model?.company]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized)),
    );
  }, [modelsData, normalized]);

  const choose = (model) => {
    onChange?.(model);
    onSelected?.();
  };

  return (
    <div className="flex max-h-[min(26rem,70vh)] flex-col" data-guide="model-picker">
      <div className="flex items-center justify-between px-4 pt-3 pb-2 text-xs font-medium text-base-content/50">
        <span>{t("shell.models")}</span>
        <span>{t("shell.load")}</span>
      </div>
      <div className="px-3 pb-2">
        <label className="input input-sm h-9 w-full gap-2 rounded-lg border-base-300 bg-base-200">
          <Search size={14} className="shrink-0 text-base-content/50" />
          <input
            type="text"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && models[0]) {
                event.preventDefault();
                choose(models[0]);
              }
            }}
            placeholder={t("shell.search_models")}
            aria-label={t("shell.search_models")}
            className="grow"
          />
        </label>
      </div>
      <ul role="listbox" aria-label={t("shell.models")} className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-1.5">
        {models.length === 0 ? (
          <li className="px-3 py-4 text-center text-sm text-base-content/60">
            {t("shell.no_models")}
          </li>
        ) : (
          models.map((model) => {
            const selected = model?.id === selectedModel?.id;
            return (
              <li key={model.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => choose(model)}
                  title={model.name}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition hover:bg-base-200 ${
                    selected ? "bg-base-200 text-base-content" : "text-base-content/85"
                  } ${isModelOffline(model) ? "opacity-60" : ""}`}
                >
                  <ProviderMark model={model} />
                  <span className="min-w-0 flex-1 truncate">{model.name}</span>
                  {model?.external === true && (
                    <TriangleAlert
                      size={14}
                      className="shrink-0 text-warning"
                      aria-label={t("shell.model_external")}
                    >
                      <title>{t("shell.model_external")}</title>
                    </TriangleAlert>
                  )}
                  <E2eeLock modelId={model.id} size={13} />
                  <ModelCapabilities model={model} />
                  <DemandIndicator demand={model?.demand} status={model?.status} />
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
