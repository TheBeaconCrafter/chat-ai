import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, Download, RotateCw } from "lucide-react";

export const EXTENSION_ZIP_URL = "/chatai-login-extension.zip";

/**
 * The extensions page of the browser the user is on. A web page cannot link to
 * it (browsers block navigation to chrome:// URLs), so the card offers a copy
 * button instead.
 */
export function browserExtensionsPage(userAgent = globalThis.navigator?.userAgent || "") {
  if (/Edg\//.test(userAgent)) return "edge://extensions";
  if (/Firefox\//.test(userAgent)) return "about:debugging#/runtime/this-firefox";
  return "chrome://extensions";
}

/**
 * Offers the Chat AI Login Helper as one download plus the shortest install the
 * browsers allow: they refuse one-click installs from a web page for an
 * extension that is not in their store, so "Load unpacked" is the step left.
 */
export default function ExtensionInstallCard() {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const page = browserExtensionsPage();
  const firefox = page.startsWith("about:");

  const copyPage = async () => {
    try {
      await navigator.clipboard.writeText(page);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="flex flex-col gap-3 rounded-lg border border-base-300 bg-base-200/50 p-3"
      data-guide="connection-ext-install"
    >
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium">{t("connection.ext_install_title")}</p>
        <p className="text-xs text-base-content/60">{t("connection.ext_install_intro")}</p>
      </div>

      <a
        href={EXTENSION_ZIP_URL}
        download="chatai-login-extension.zip"
        className="btn btn-primary btn-sm w-fit gap-2"
        data-guide="connection-ext-download"
      >
        <Download className="h-4 w-4" />
        {t("connection.ext_download")}
      </a>

      <ol className="list-decimal space-y-1.5 pl-5 text-xs text-base-content/70">
        <li>{t("connection.ext_step_unzip")}</li>
        <li>
          <span>{t(firefox ? "connection.ext_step_open_firefox" : "connection.ext_step_open")} </span>
          <button
            type="button"
            onClick={copyPage}
            className="btn btn-ghost btn-xs gap-1 align-middle font-mono"
            data-guide="connection-ext-copy-page"
            title={t("connection.ext_copy_page")}
          >
            {page}
            {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
          </button>
        </li>
        <li>{t(firefox ? "connection.ext_step_load_firefox" : "connection.ext_step_load")}</li>
        <li>{t("connection.ext_step_back")}</li>
      </ol>

      <button
        type="button"
        className="btn btn-ghost btn-sm w-fit gap-2"
        onClick={() => window.location.reload()}
        data-guide="connection-ext-installed"
      >
        <RotateCw className="h-4 w-4" />
        {t("connection.ext_installed")}
      </button>
    </div>
  );
}
