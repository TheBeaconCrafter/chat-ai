### Settings: calmer layout and a settings search

- Every tab of User Profile Settings now uses one row shape (label and description on the left,
  control on the right) inside small headed groups with thin dividers.
- The default model is a compact button that opens the composer's model picker in a popover,
  replacing the embedded list with its own scroll box.
- A search field at the top of the tab rail finds settings across all tabs by label or
  description, in English and German. ArrowUp/ArrowDown move, Enter opens the setting's tab and
  highlights it, Escape clears. Settings are listed in `modals/UserSettings/settingsRegistry.js`;
  each row carries a matching `data-setting` anchor.
- New feature guide `settings_search`.
