import { Fragment } from "react";
import { Popover, PopoverButton, PopoverPanel, Transition } from "@headlessui/react";
import { useTranslation } from "react-i18next";
import { ChevronDown } from "@carbon/icons-react";
import DemandIndicator from "../Header/DemandIndicator";
import ProviderMark from "../Header/ProviderMark";
import E2eeLock from "../Others/E2eeLock";
import ModelSelectorWrapper from "../Header/ModelSelectorWrapper";
import { isBrandLocked, isBrandUiVisible } from "../../config/brandPolicy";
import { shortModelName } from "../../utils/modelNames";

/**
 * The model pill in the prompt box: family mark, short name, load, chevron.
 *
 * The list is a Headless UI PopoverPanel, which portals to the body — the
 * prompt box is an overflow container, so anything positioned inside it would
 * be clipped. `placement` follows the composer: the empty-chat hero opens the
 * list below the card, the docked composer above it.
 */
export default function ModelButton({
  localState,
  setLocalState,
  modelsData,
  rememberChoice = true,
  placement = "top",
}) {
  const { t } = useTranslation();
  const selectedModel = localState?.settings?.model;

  // A brand may leave the model control out entirely (the deployment sets the
  // model) or pin it: the chip can name a pinned model, but a hidden control has
  // no chip at all.
  if (!isBrandUiVisible("model_selector")) return null;
  if (isBrandLocked("model")) {
    return (
      <div className="model-selector relative flex min-w-0">
        <ModelSelectorWrapper
          localState={localState}
          setLocalState={setLocalState}
          modelsData={modelsData}
        />
      </div>
    );
  }

  return (
    <Popover className="model-selector relative flex min-w-0">
      <PopoverButton
        title={selectedModel?.name || t("model_selector.change_model")}
        aria-label={t("model_selector.change_model")}
        className="flex h-9 min-w-0 max-w-[15rem] cursor-pointer items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-2.5 text-sm text-base-content transition-colors hover:bg-base-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 data-[open]:bg-base-200"
      >
        <ProviderMark model={selectedModel} />
        <span className="min-w-0 truncate font-medium">
          {shortModelName(selectedModel)}
        </span>
        <E2eeLock modelId={selectedModel?.id} size={13} />
        <span aria-hidden="true" className="h-4 w-px shrink-0 bg-base-300" />
        <span className="flex shrink-0 items-center">
          <DemandIndicator
            demand={selectedModel?.demand}
            status={selectedModel?.status}
          />
        </span>
        <ChevronDown size={14} className="shrink-0 text-base-content/60" />
      </PopoverButton>

      <Transition
        as={Fragment}
        enter="transition ease-out duration-150"
        enterFrom="opacity-0 translate-y-1"
        enterTo="opacity-100 translate-y-0"
        leave="transition ease-in duration-100"
        leaveFrom="opacity-100 translate-y-0"
        leaveTo="opacity-0 translate-y-1"
      >
        <PopoverPanel
          anchor={{
            to: placement === "bottom" ? "bottom end" : "top end",
            gap: 10,
            padding: 8,
          }}
          className="z-50 flex w-[24rem] max-w-[calc(100vw-1rem)] flex-col rounded-xl border border-base-300 bg-base-100 shadow-xl dark:shadow-dark"
        >
          {({ close }) => (
            <ModelSelectorWrapper
              localState={localState}
              setLocalState={setLocalState}
              modelsData={modelsData}
              rememberChoice={rememberChoice}
              listOnly
              compact
              onSelected={close}
            />
          )}
        </PopoverPanel>
      </Transition>
    </Popover>
  );
}
