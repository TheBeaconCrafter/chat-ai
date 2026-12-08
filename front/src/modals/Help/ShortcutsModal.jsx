import { useTranslation } from "react-i18next";

import BaseModal from "../BaseModal";
import { SHORTCUTS, shortcutKeys } from "../../utils/shortcuts";

export default function ShortcutsModal({ isOpen, onClose }) {
  const { t } = useTranslation();
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      titleKey="shortcuts.title"
      maxWidth="max-w-md"
    >
      <ul className="divide-y divide-base-300" data-guide="shortcuts-list">
        {SHORTCUTS.map((shortcut) => (
          <li
            key={shortcut.id}
            className="flex items-center justify-between gap-4 py-2 text-sm"
          >
            <span className="text-base-content/80">{t(shortcut.labelKey)}</span>
            <span className="flex shrink-0 gap-1">
              {shortcutKeys(shortcut).map((key) => (
                <kbd key={key} className="kbd kbd-sm">
                  {key}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </BaseModal>
  );
}
