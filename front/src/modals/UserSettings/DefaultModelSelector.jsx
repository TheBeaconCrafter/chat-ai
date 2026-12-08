import { Fragment } from "react";
import {
  Popover,
  PopoverButton,
  PopoverPanel,
  Transition,
} from "@headlessui/react";
import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";

import ModelSelectorWrapper from "../../components/Header/ModelSelectorWrapper";
import ProviderMark from "../../components/Header/ProviderMark";
import E2eeLock from "../../components/Others/E2eeLock";
import {
  selectDefaultModel,
  setDefaultModel,
} from "../../Redux/reducers/userSettingsReducer";
import { isBrandLocked } from "../../config/brandPolicy";
import { SettingRow } from "./SettingsLayout";

/**
 * The default model as one settings row: the current model on a button that
 * opens the composer's model picker (`Header/ModelPicker.jsx`) in a popover.
 * The popover portals out of the settings pane, so the list never becomes a
 * second scroll box inside the modal's own; its z-index sits above
 * BaseModal's z-[1000] because the panel is portalled beside the dialog.
 */
export default function DefaultModelSelector({ modelsData }) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const currentDefaultModel = useSelector(selectDefaultModel);

  // A brand that pins the model has no default to choose: every chat uses it.
  if (isBrandLocked("model")) return null;

  const selectedModel =
    modelsData?.find((m) => m.id === currentDefaultModel?.id) || null;
  const shown = selectedModel || currentDefaultModel;

  const handleChange = (model) => {
    dispatch(
      setDefaultModel({
        name: model.name,
        id: model.id,
      }),
    );
  };

  return (
    <SettingRow
      setting="default_model"
      label={t("user_settings.default_model.title")}
      description={t("user_settings.default_model.description")}
    >
      <Popover className="relative flex min-w-0">
        <PopoverButton
          aria-label={t("user_settings.default_model.change")}
          title={shown?.name || t("user_settings.default_model.change")}
          data-guide="default-model-button"
          className="btn btn-sm h-9 max-w-[16rem] justify-start gap-2 border-base-300 bg-base-100 font-medium hover:bg-base-200 data-[open]:bg-base-200"
        >
          {shown && <ProviderMark model={shown} />}
          <span className="min-w-0 truncate">
            {shown?.name || t("user_settings.default_model.none")}
          </span>
          {shown?.id && <E2eeLock modelId={shown.id} size={12} />}
          <ChevronDown
            className="h-4 w-4 shrink-0 text-base-content/60"
            aria-hidden="true"
          />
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
            anchor={{ to: "bottom end", gap: 8, padding: 8 }}
            className="z-[1100] flex w-[24rem] max-w-[calc(100vw-1rem)] flex-col rounded-xl border border-base-300 bg-base-100 shadow-xl dark:shadow-dark"
          >
            {({ close }) => (
              <ModelSelectorWrapper
                modelsData={modelsData}
                localState={undefined}
                setLocalState={undefined}
                selectedModel={selectedModel}
                onChange={handleChange}
                onSelected={close}
                inHeader={false}
                listOnly
                compact
              />
            )}
          </PopoverPanel>
        </Transition>
      </Popover>
    </SettingRow>
  );
}
