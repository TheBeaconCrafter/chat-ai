import { COMPOSER_ICON_SIZE, COMPOSER_TOOL_CLASS } from "../Prompt/composerTool";
import { Fragment, useCallback, useState } from "react";
import { Popover, PopoverButton, PopoverPanel, Transition } from "@headlessui/react";
import { useTranslation } from "react-i18next";
import { SettingsAdjust } from "@carbon/icons-react";
import Tooltip from "../Others/Tooltip";
import SettingsContent from "../SettingsPanel/SettingsContent";
import { isBrandLocked } from "../../config/brandPolicy";

export default function SettingsButton({ localState, setLocalState, userData, modelsData }) {
    const { t } = useTranslation();
    // Room between the app header and the button. Headless UI sizes the panel to
    // the whole space above the button, which lets it climb over the header.
    const [room, setRoom] = useState(null);
    const measure = useCallback((button) => {
        if (!button) return;
        const header = document.querySelector("nav")?.getBoundingClientRect().bottom ?? 0;
        setRoom(Math.max(160, button.getBoundingClientRect().top - header - 16));
    }, []);
    // A brand may fix the chat settings (temperature, top_p, reasoning effort,
    // memory mode, the system prompt). The panel would only show controls that
    // the institution overrides, so the entry point is not rendered at all.
    if (isBrandLocked("chat_settings")) return null;
    return (
        <Popover className="settings-toggle relative flex">
            <Tooltip text={t("settings.chat_settings")}>
                <PopoverButton
                    className={COMPOSER_TOOL_CLASS}
                    aria-label={t("settings.chat_settings")}
                    onClick={(event) => measure(event.currentTarget)}
                >
                    <SettingsAdjust size={COMPOSER_ICON_SIZE} />
                </PopoverButton>
            </Tooltip>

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
                    // z sits above the header (z-[995]) and below modals (z-[1000]);
                    // the important max-height keeps the panel between header and button.
                    anchor={{ to: "top", gap: 8, padding: 12 }}
                    style={room ? { "--settings-room": `${room}px` } : undefined}
                    className="z-[997] flex w-[25rem] max-w-[calc(100vw-1.5rem)] !max-h-[min(70vh,var(--settings-room,70vh))] flex-col overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-xl dark:shadow-dark"
                >
                    <SettingsContent
                        localState={localState}
                        setLocalState={setLocalState}
                        userData={userData}
                        modelsData={modelsData}
                    />
                </PopoverPanel>
            </Transition>
        </Popover>
    );
}
