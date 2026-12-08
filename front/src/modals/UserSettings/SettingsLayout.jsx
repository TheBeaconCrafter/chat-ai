/**
 * The building blocks of every settings tab: a small section heading over a
 * bordered group whose rows are separated by thin dividers. A row is the label
 * and a one-line description on the left and its control on the right (or
 * below it, for a wide control such as a group of choices on a phone).
 *
 * `setting` becomes `data-setting`, the anchor the settings search scrolls to
 * (see `settingsRegistry.js`).
 */

export function SettingsSection({ title, description, children, ...rest }) {
  return (
    <section className="flex flex-col gap-2" {...rest}>
      {(title || description) && (
        <div className="px-1">
          {title && (
            <h3 className="text-xs font-medium text-base-content/60">
              {title}
            </h3>
          )}
          {description && (
            <p className="mt-0.5 text-xs text-base-content/60">{description}</p>
          )}
        </div>
      )}
      <div className="divide-y divide-base-300 overflow-hidden rounded-xl border border-base-300 bg-base-100">
        {children}
      </div>
    </section>
  );
}

export function SettingRow({
  setting,
  label,
  labelId,
  description,
  children,
  stacked = false,
  className = "",
  ...rest
}) {
  return (
    <div
      data-setting={setting}
      className={`flex flex-col gap-3 px-4 py-3 ${
        stacked ? "" : "sm:flex-row sm:items-center sm:justify-between sm:gap-6"
      } ${className}`}
      {...rest}
    >
      <div className="min-w-0">
        <span
          id={labelId}
          className="block text-sm font-medium text-base-content"
        >
          {label}
        </span>
        {description && (
          <span className="mt-0.5 block text-xs text-base-content/60">
            {description}
          </span>
        )}
      </div>
      {children && <div className="min-w-0 shrink-0">{children}</div>}
    </div>
  );
}

/** One segmented choice (daisyUI `tabs-box`), used by several rows. */
export function SegmentedControl({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="tabs tabs-box tabs-xs">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`tab text-xs font-medium ${selected ? "tab-active" : ""}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
