import { useTranslation } from "react-i18next";
import { Debug, Keyboard } from "@carbon/icons-react";

import VersionDisplay from "./VersionDisplay";
import LanguageSelector from "./LanguageSelector";
import InstallAppButton from "./InstallAppButton";
import ThemeToggle from "../Header/ThemeToggle";
import { useBrand } from "../../config/BrandProvider";
import { FooterLinkItem, useFooterLinks } from "./footerLinks";
import AiNote from "./AiNote";
import { isFeedbackReportEnabled } from "../../apis/feedback";
import { useModal } from "../../modals/ModalContext";

/**
 * The app's footer. `bar` is the quiet row under the page on tablets and
 * desktops: version, the AI notice in the middle, and the toggles. Its legal
 * and docs links live in the header's Help menu. A phone has no room for the
 * bar or that menu, so the `drawer` variant at the bottom of the sidebar
 * drawer still lists the links.
 */
export default function CollapsibleFooter({
  className = "",
  variant = "bar",
}: {
  className?: string;
  variant?: "bar" | "drawer";
}) {
  const { t } = useTranslation();
  const { brand } = useBrand();
  const { openModal } = useModal();

  const { helpUrl, links } = useFooterLinks();
  // The ISO 27001 certificate is GWDG's; a sub-brand switches it off.
  const showIso = brand?.footer?.isoCertified !== false;

  const linkItems = (
    <>
      {helpUrl && <FooterLinkItem url={helpUrl} label={t("footer.help")} />}
      {links.map((link, index) => (
        <span key={link.id} className="flex items-center gap-2">
          {(index > 0 || helpUrl) && <span aria-hidden="true">·</span>}
          <FooterLinkItem url={link.url} label={link.label} />
        </span>
      ))}
    </>
  );

  const toggles = (
    <>
      <ThemeToggle />
      <InstallAppButton />
      {isFeedbackReportEnabled() && (
        <button
          type="button"
          className="btn btn-ghost btn-xs btn-square touch-manipulation"
          data-guide="bug-report"
          title={t("bug_report.title")}
          aria-label={t("bug_report.title")}
          onClick={() => openModal("bugReport")}
          style={{ WebkitTapHighlightColor: "transparent" }}
        >
          <Debug size={16} className="flex-shrink-0" />
        </button>
      )}
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square hidden touch-manipulation md:inline-flex"
        data-guide="shortcuts-button"
        title={t("shortcuts.title")}
        aria-label={t("shortcuts.title")}
        onClick={() => openModal("shortcuts")}
      >
        <Keyboard size={16} className="flex-shrink-0" />
      </button>
      <LanguageSelector />
    </>
  );

  if (variant === "drawer") {
    return (
      <footer
        className={`border-t border-base-300 px-4 py-3 text-xs text-base-content/50 md:hidden ${className}`}
      >
        <nav
          className="flex flex-wrap items-center gap-x-2 gap-y-1"
          aria-label={t("footer.links")}
        >
          {linkItems}
        </nav>
        <AiNote className="mt-2 block" />
        <div className="interface-toggles mt-2 flex items-center gap-1">
          <VersionDisplay />
          <span className="flex-1" />
          {toggles}
        </div>
      </footer>
    );
  }

  return (
    <footer
      className={`hidden border-t border-base-300 bg-base-100 text-xs text-base-content/50 md:block ${className}`}
    >
      <div className="grid min-h-9 grid-cols-[1fr_auto_1fr] items-center gap-3 px-3 md:px-6">
        <div className="flex min-w-0 items-center gap-2 truncate">
          <span className="hidden md:inline">
            <VersionDisplay />
          </span>
          {showIso ? (
            <>
              <span aria-hidden="true" className="hidden lg:inline">·</span>
              <span className="hidden truncate lg:inline">{t("footer.iso_certified")}</span>
            </>
          ) : null}
        </div>

        <AiNote className="truncate text-center" />

        <div className="interface-toggles flex shrink-0 items-center justify-end gap-1">
          {toggles}
        </div>
      </div>
    </footer>
  );
}
