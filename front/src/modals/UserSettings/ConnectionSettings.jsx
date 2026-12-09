import { useTranslation } from "react-i18next";

import { clearConnection, describeConnection } from "../../apis/connection.js";
import { useModal } from "../ModalContext";
import { SettingRow, SettingsSection } from "./SettingsLayout";

/**
 * Profile → Connection, only in browser connection mode: which API this browser
 * uses, a way to change it and a way to forget it. The key and the session
 * cookie are never shown.
 */
export default function ConnectionSettings() {
  const { t } = useTranslation();
  const { openModal } = useModal();
  const info = describeConnection();
  if (info.mode !== "browser") return null;

  const disconnect = () => {
    openModal("confirmAction", {
      messageKey: "connection.disconnect_confirm",
      confirmKey: "connection.disconnect",
      danger: true,
      showDontShowAgain: false,
      onConfirm: () => {
        clearConnection();
        window.location.reload();
      },
    });
  };

  return (
    <SettingsSection data-guide="connection-settings">
      <SettingRow
        setting="connection"
        label={t(info.kind === "chatai" ? "connection.kind_chatai" : "connection.kind_openai")}
        description={
          info.kind === "openai"
            ? `${info.endpoint} · ${t(info.hasKey ? "connection.with_key" : "connection.without_key")}`
            : info.endpoint
        }
      >
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-sm"
            data-guide="connection-change"
            onClick={() => openModal("connectionSettings")}
          >
            {t("connection.change")}
          </button>
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={disconnect}>
            {t("connection.disconnect")}
          </button>
        </div>
      </SettingRow>
    </SettingsSection>
  );
}
