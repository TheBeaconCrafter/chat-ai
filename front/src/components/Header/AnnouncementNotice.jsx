import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Popover, PopoverButton, PopoverPanel, Transition } from "@headlessui/react";
import { Information } from "@carbon/icons-react";

/**
 * The deployment's announcement (`announcement` in front.json), shown as a
 * quiet pill in the app header instead of a full-width bar. The text is the
 * operator's HTML, exactly as the old bar rendered it; it opens in a popover.
 * Without an announcement the header shows nothing here.
 */
export default function AnnouncementNotice() {
  const { t } = useTranslation();
  const announcement = import.meta.env.VITE_ANNOUNCEMENT;
  if (!announcement || announcement === "") return null;

  return (
    <Popover className="relative">
      <PopoverButton
        className="btn btn-sm h-8 min-h-8 gap-1.5 rounded-lg border-base-300 bg-transparent px-3 font-semibold text-warning shadow-none hover:border-warning/60 hover:bg-warning/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-warning/40"
        data-guide="announcement"
      >
        <Information size={16} className="shrink-0" />
        <span className="truncate">{t("shell.notice")}</span>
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
          className="announcement-text z-[1000] w-80 max-w-[calc(100vw-1rem)] rounded-xl border border-base-300 bg-base-100 p-3 text-sm text-base-content shadow-xl"
        >
          <div dangerouslySetInnerHTML={{ __html: announcement }} />
        </PopoverPanel>
      </Transition>
    </Popover>
  );
}
