import { Trans } from "react-i18next";
import BaseModal from "../BaseModal";
import { useModal } from "../ModalContext";
import { isBrowserConnectionMode } from "../../apis/connection";

/**
 * Shown when an upstream answers 401. A normal deployment re-authenticates
 * through the OIDC gateway on reload, so the only action is Refresh. In browser
 * connection mode a reload cannot fix an expired Chat AI cookie (it would loop),
 * so the action instead reopens the connection form to log in again.
 */
export default function ErrorSessionExpiredModal({ isOpen }) {
  const { openModal } = useModal();
  const browserMode = isBrowserConnectionMode();

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={() => {}} // Disabled because isForceAction=true
      titleKey="common.notice"
      isForceAction={true}
    >
      <div className="flex flex-col gap-2">
        <div className="pt-0 pb-2">
          <p className="text-base-content text-justify text-sm">
            <Trans
              i18nKey={browserMode ? "alert.session_reconnect" : "alert.session_expired"}
            />
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-2 justify-center w-full">
          {browserMode ? (
            <button
              className="btn btn-accent md:w-fit w-full min-w-[150px] select-none"
              onClick={() => openModal("connectionSettings")}
              data-guide="session-reconnect"
            >
              <Trans i18nKey="connection.reconnect" />
            </button>
          ) : (
            <button
              className="btn btn-accent md:w-fit w-full min-w-[150px] select-none"
              onClick={() => location.reload()}
            >
              <Trans i18nKey="common.refresh" />
            </button>
          )}
        </div>
      </div>
    </BaseModal>
  );
}
