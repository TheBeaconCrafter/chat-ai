// The app's global keyboard shortcuts. One list feeds the handler
// (`hooks/useGlobalShortcuts`) and the help sheet (`modals/Help/ShortcutsModal`),
// so the sheet can never advertise a key that does nothing.
//
// `mod` is Ctrl on Windows/Linux and Cmd on macOS.
export const SHORTCUTS = [
  { id: "search", mod: true, key: "k", labelKey: "shortcuts.search" },
  { id: "new_chat", mod: true, shift: true, key: "o", labelKey: "shortcuts.new_chat" },
  { id: "toggle_sidebar", mod: true, shift: true, key: "s", labelKey: "shortcuts.toggle_sidebar" },
  { id: "focus_composer", shift: true, key: "Escape", labelKey: "shortcuts.focus_composer" },
  { id: "copy_last", mod: true, shift: true, key: "c", labelKey: "shortcuts.copy_last" },
  { id: "stop", key: "Escape", labelKey: "shortcuts.stop" },
  { id: "help", mod: true, key: "/", labelKey: "shortcuts.help" },
];

export const isMacPlatform = () =>
  typeof navigator !== "undefined" &&
  /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent || "");

/** Display keys for one shortcut, e.g. ["Ctrl", "Shift", "K"]. */
export function shortcutKeys(shortcut, mac = isMacPlatform()) {
  const keys = [];
  if (shortcut.mod) keys.push(mac ? "⌘" : "Ctrl");
  if (shortcut.shift) keys.push(mac ? "⇧" : "Shift");
  keys.push(shortcut.key === "Escape" ? "Esc" : shortcut.key.toUpperCase());
  return keys;
}

/** The shortcut an event triggers, or null. Exact modifiers are required. */
export function matchShortcut(event) {
  const mod = event.ctrlKey || event.metaKey;
  const key = String(event.key || "");
  return (
    SHORTCUTS.find(
      (shortcut) =>
        !!shortcut.mod === mod &&
        !!shortcut.shift === !!event.shiftKey &&
        !event.altKey &&
        (shortcut.key.length === 1
          ? key.toLowerCase() === shortcut.key
          : key === shortcut.key),
    ) || null
  );
}
