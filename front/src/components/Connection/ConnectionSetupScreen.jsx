import { useTranslation } from "react-i18next";
import { PlugZap } from "lucide-react";

import BrandLogo from "../Others/BrandLogo";
import ConnectionForm from "./ConnectionForm";

/**
 * First screen of an instance without a configured backend (browser connection
 * mode) until the user has entered an API. Nothing else of the app renders
 * before that, because every request would go nowhere.
 */
export default function ConnectionSetupScreen() {
  const { t } = useTranslation();
  return (
    <main
      className="flex min-h-dvh items-center justify-center bg-base-200 px-4 py-10"
      data-guide="connection-setup"
    >
      <div className="flex w-full max-w-lg flex-col gap-5 rounded-2xl border border-base-300 bg-base-100 p-6 shadow-sm">
        <BrandLogo variant="small" className="h-8 w-auto self-start" />
        <div className="flex flex-col gap-1.5">
          <h1 className="flex items-center gap-2 text-lg font-semibold">
            <PlugZap className="h-5 w-5 text-accent" aria-hidden="true" />
            {t("connection.setup_title")}
          </h1>
          <p className="text-sm text-base-content/70">{t("connection.setup_intro")}</p>
        </div>
        <ConnectionForm />
      </div>
    </main>
  );
}
