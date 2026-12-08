import { useTranslation } from "react-i18next";

/**
 * The empty chat's hero above the composer. The brand mark already sits in
 * the app header, so the hero is only the invitation.
 */
export default function EmptyConversation() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto flex w-full max-w-3xl select-none flex-col items-start px-4 text-left md:items-center md:text-center">
      <h1 className="text-3xl font-semibold tracking-tight text-base-content md:text-4xl">
        {t("shell.hero_title")}
      </h1>
      <p className="mt-3 max-w-xl text-base text-base-content/60">
        {t("shell.hero_subtitle")}
      </p>
    </div>
  );
}
