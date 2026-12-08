import { Fragment } from "react";
import { Popover, PopoverButton, PopoverPanel, Transition } from "@headlessui/react";
import { useTranslation } from "react-i18next";
import { ChevronDown, Launch } from "@carbon/icons-react";

import { FooterLinkItem, isInternalUrl, useFooterLinks } from "../Footer/footerLinks";

/**
 * The header's Help entry: the brand's help file plus the docs and legal pages
 * that used to fill the footer bar. Nothing renders when the brand has none.
 */
export default function HelpMenu({ docsUrl = null }) {
  const { t } = useTranslation();
  const { helpUrl, links } = useFooterLinks();

  const entries = [
    ...(helpUrl ? [{ id: "help", label: t("footer.help"), url: helpUrl }] : []),
    // Docs first: it is what someone pressing Help is most likely after.
    ...links.filter((link) => link.id === "docs"),
    ...links.filter((link) => link.id !== "docs"),
  ];
  if (!entries.length && docsUrl) {
    entries.push({ id: "docs", label: t("footer.docs"), url: docsUrl });
  }
  if (!entries.length) return null;

  return (
    <Popover className="relative hidden md:block">
      <PopoverButton
        className="btn btn-ghost btn-sm gap-1 px-2 font-normal text-base-content/80 hover:text-base-content"
        data-guide="help-menu"
      >
        {t("shell.help")}
        <ChevronDown size={14} className="text-base-content/50" />
      </PopoverButton>
      <Transition
        as={Fragment}
        enter="transition ease-out duration-150"
        enterFrom="opacity-0 -translate-y-1"
        enterTo="opacity-100 translate-y-0"
        leave="transition ease-in duration-100"
        leaveFrom="opacity-100 translate-y-0"
        leaveTo="opacity-0 -translate-y-1"
      >
        <PopoverPanel
          anchor={{ to: "bottom end", gap: 6, padding: 12 }}
          className="z-[997] w-56 rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg dark:shadow-dark"
        >
          <nav aria-label={t("footer.links")} className="flex flex-col">
            {entries.map((entry) => (
              <FooterLinkItem
                key={entry.id}
                url={entry.url}
                label={
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="truncate">{entry.label}</span>
                    {!isInternalUrl(entry.url) && (
                      <Launch size={12} className="shrink-0 text-base-content/40" />
                    )}
                  </span>
                }
                className="flex items-center rounded-lg px-3 py-2 text-sm text-base-content/80 hover:bg-base-200 hover:text-base-content"
              />
            ))}
          </nav>
        </PopoverPanel>
      </Transition>
    </Popover>
  );
}
