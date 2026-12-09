import BaseModal from "../BaseModal";
import ConnectionForm from "../../components/Connection/ConnectionForm";
import { readConnection } from "../../apis/connection.js";

/** Change the browser connection; saving reloads the app (see ConnectionForm). */
export default function ConnectionModal({ isOpen, onClose }) {
  return (
    <BaseModal isOpen={isOpen} onClose={onClose} titleKey="connection.change_title" maxWidth="max-w-lg">
      <ConnectionForm initial={readConnection()} onCancel={onClose} />
    </BaseModal>
  );
}
