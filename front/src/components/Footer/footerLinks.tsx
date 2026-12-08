import type React from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";

import { useBrand } from "../../config/BrandProvider";
import { localizeBrandValue, withBase } from "../../config/brands";

/**
 * A footer URL that is a route of this app rather than an external address. A
 * brand `help` file resolves to a same-origin asset (`/assets/…pdf`), which
 * starts with `/` as well; that is a download, not a route, so a path with a
 * file extension stays a normal link.
 */
export const isInternalUrl = (url: string) =>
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
export function FooterLinkItem({
  url,
  label,
  className = "whitespace-nowrap hover:text-base-content hover:underline",
}: {
  url: string;
  label: React.ReactNode;
  className?: string;
}) {
  if (isInternalUrl(url)) {
    return (
      <Link to={url} className={className}>
        {label}
      </Link>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {label}
    </a>
  );
}

/**
 * The brand's help file (if any) and its legal/docs links. The bar footer no
 * longer prints them; the header's Help menu and the phone drawer do.
 */
export function useFooterLinks() {
  const { t, i18n } = useTranslation();
  const { brand } = useBrand();
  const configured = brand?.footer?.links ?? DEFAULT_FOOTER_LINKS;
  const helpUrl: string | null = brand?.footer?.help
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
  return { helpUrl, links };
}
