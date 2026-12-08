import { Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";

export const SETTINGS_SEARCH_LISTBOX_ID = "settings-search-results";
const optionId = (id) => `settings-search-option-${id}`;

/**
 * The search field at the top of the settings tab rail. It only reports the
 * query and keys; the modal owns the results and what opening one does.
 * ArrowUp/ArrowDown move through the results, Enter opens the active one, and
 * Escape clears the query (and stays inside the field, so the first Escape
 * does not close the whole dialog).
 */
export function SettingsSearchInput({
  query,
  onQueryChange,
  results,
  activeIndex,
  onActiveIndexChange,
  onOpen,
}) {
  const { t } = useTranslation();
  const searching = query.trim().length > 0;
  const active = results[activeIndex];

  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown" && results.length > 0) {
      event.preventDefault();
      onActiveIndexChange((activeIndex + 1) % results.length);
    } else if (event.key === "ArrowUp" && results.length > 0) {
      event.preventDefault();
      onActiveIndexChange((activeIndex - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && active) {
      event.preventDefault();
      onOpen(active);
    } else if (event.key === "Escape" && query) {
      event.preventDefault();
      event.stopPropagation();
      onQueryChange("");
    }
  };

  return (
    <label className="input input-sm w-full" data-guide="settings-search">
      <Search className="h-4 w-4 shrink-0 text-base-content/50" aria-hidden="true" />
      <input
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("user_settings.search.placeholder")}
        aria-label={t("user_settings.search.label")}
        aria-expanded={searching}
        aria-controls={SETTINGS_SEARCH_LISTBOX_ID}
        aria-activedescendant={
          searching && active ? optionId(active.id) : undefined
        }
        className="grow"
      />
      {query && (
        <button
          type="button"
          onClick={() => onQueryChange("")}
          aria-label={t("user_settings.search.clear")}
          className="btn btn-ghost btn-xs btn-square text-base-content/50"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </label>
  );
}

/** The results, shown in the settings pane while the query is not empty. */
export function SettingsSearchResults({
  query,
  results,
  activeIndex,
  onActiveIndexChange,
  onOpen,
  tabs,
}) {
  const { t } = useTranslation();
  const tabById = Object.fromEntries(tabs.map((tab) => [tab.id, tab]));

  return (
    <div className="flex flex-col gap-3">
      <header className="border-b border-base-300 pb-4">
        <h2 className="text-base font-semibold text-base-content">
          {t("user_settings.search.results")}
        </h2>
        <p className="mt-1 text-xs text-base-content/60">
          {results.length > 0
            ? t("user_settings.search.hint")
            : t("user_settings.search.no_results", { query: query.trim() })}
        </p>
      </header>
      {results.length > 0 && (
        <ul
          id={SETTINGS_SEARCH_LISTBOX_ID}
          role="listbox"
          aria-label={t("user_settings.search.results")}
          className="divide-y divide-base-300 overflow-hidden rounded-xl border border-base-300"
        >
          {results.map((entry, index) => {
            const tab = tabById[entry.tab];
            const Icon = tab?.icon;
            const selected = index === activeIndex;
            return (
              <li
                key={entry.id}
                id={optionId(entry.id)}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => onActiveIndexChange(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onOpen(entry)}
                className={`flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors ${
                  selected ? "bg-base-200" : "hover:bg-base-200/60"
                }`}
              >
                {Icon && (
                  <Icon
                    className="mt-0.5 h-4 w-4 shrink-0 text-base-content/50"
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-base-content">
                    {t(entry.labelKey)}
                  </span>
                  {entry.descriptionKey && (
                    <span className="mt-0.5 block truncate text-xs text-base-content/60">
                      {t(entry.descriptionKey)}
                    </span>
                  )}
                </span>
                {tab && (
                  <span className="badge badge-ghost badge-sm shrink-0">
                    {t(tab.labelKey)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
