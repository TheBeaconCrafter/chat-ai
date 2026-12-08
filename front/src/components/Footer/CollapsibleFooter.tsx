import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Debug, Keyboard } from "@carbon/icons-react";

import VersionDisplay from "./VersionDisplay";
import LanguageSelector from "./LanguageSelector";
import InstallAppButton from "./InstallAppButton";
import ThemeToggle from "../Header/ThemeToggle";
import { useBrand } from "../../config/BrandProvider";
import { localizeBrandValue, withBase } from "../../config/brands";
import { isFeedbackReportEnabled } from "../../apis/feedback";
import { useModal } from "../../modals/ModalContext";

/**
 * A footer URL that is a route of this app rather than an external address. A
 * brand `help` file resolves to a same-origin asset (`/assets/…pdf`), which
 * starts with `/` as well; that is a download, not a route, so a path with a
 * file extension stays a normal link.
 */
const isInternalUrl = (url: string) =>
  url.startsWith("/") &&
  !url.startsWith("//") &&
  !/\.[a-z0-9]{2,5}(?:[?#]|$)/i.test(url);

// Links every brand gets unless its profile replaces the `footer.links` map.
const DEFAULT_FOOTER_LINKS: Record<string, Record<string, unknown>> = {
  imprint: {},
  privacy: {},
  terms: {},
  docs: {},
};

type FooterLink = {
  id: string;
  label: string;
  url: string;
};

/**
 * A footer entry may carry a literal label or an object keyed by language, so a
 * brand can name its own legal pages without adding keys to the global i18n
 * files. Anything it does not name falls back to `footer.<id>`.
 */
function footerLabel(
  entry: any,
  id: string,
  t: (key: string) => string,
  language: string,
) {
  if (!entry?.label) return t(`footer.${id}`);
  if (typeof entry.label === "string") return entry.label;
  const languageCode = (language || "en").split("-")[0];
  return (
    entry.label[languageCode] ??
    entry.label.en ??
    Object.values(entry.label)[0] ??
    t(`footer.${id}`)
  );
}

/**
 * One footer entry. An app route (`/about`, `/sitemap`, `/accessibility`) is a
 * router `Link` and opens in place; anything else is an external address and
 * opens in a new tab, as the legal pages always did.
 */
function FooterLinkItem({ url, label }: { url: string; label: string }) {
  if (isInternalUrl(url)) {
    return (
      <Link to={url} className="whitespace-nowrap hover:text-base-content hover:underline">
        {label}
      </Link>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="whitespace-nowrap hover:text-base-content hover:underline"
    >
      {label}
    </a>
  );
}

/**
 * The app's footer. `bar` is the quiet row under the page on tablets and
 * desktops; a phone has no room for it, so the same links and toggles are
 * rendered as the `drawer` variant at the bottom of the sidebar drawer.
 */
export default function CollapsibleFooter({
  className = "",
  variant = "bar",
}: {
  className?: string;
  variant?: "bar" | "drawer";
}) {
  const { t, i18n } = useTranslation();
  const { brand } = useBrand();
  const { openModal } = useModal();

  const configured = brand?.footer?.links ?? DEFAULT_FOOTER_LINKS;
  const helpUrl = brand?.footer?.help
    ? withBase(localizeBrandValue(brand.footer.help, i18n.language))
    : null;
  const links: FooterLink[] = Object.entries(configured)
    .map(([id, entry]: [string, any]) => ({
      id,
      label: footerLabel(entry, id, t, i18n.language),
      url: localizeBrandValue(entry?.url ?? brand?.links?.[id], i18n.language),
      visible: entry?.visible !== false,
    }))
    .filter((link) => link.visible && Boolean(link.url));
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
      <div className="flex min-h-9 items-center justify-between gap-3 px-3 md:px-6">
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

        <div className="interface-toggles flex shrink-0 items-center gap-1">
          <nav className="mr-1 flex items-center gap-2 overflow-hidden" aria-label={t("footer.links")}>
            {linkItems}
          </nav>
          {toggles}
        </div>
      </div>
    </footer>
  );
}
