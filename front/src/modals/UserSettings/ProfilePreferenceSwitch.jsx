import { useId } from "react";

export default function ProfilePreferenceSwitch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  className = "",
  // `row` is the shape inside a `SettingsSection` group (SettingsLayout.jsx):
  // full width, no rounding, the group's padding; the group draws the dividers.
  variant = "default",
  // The settings search anchor (`data-setting`, see settingsRegistry.js).
  setting,
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const descriptionId = `${id}-description`;
  const row = variant === "row";

  return (
    <button
      type="button"
      role="switch"
      disabled={disabled}
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={description ? descriptionId : undefined}
      data-setting={setting}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={`flex w-full cursor-pointer items-center justify-between text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent ${
        row
          ? "gap-6 px-4 py-3 hover:bg-base-200/60 focus-visible:ring-inset"
          : "min-h-14 gap-4 rounded-lg px-2 py-2 hover:bg-base-200"
      } ${className}`}
    >
      <span className="min-w-0">
        <span
          id={labelId}
          className="block text-sm font-medium text-base-content"
        >
          {label}
        </span>
        {description && (
          <span
            id={descriptionId}
            className={`mt-0.5 block text-xs ${
              row ? "text-base-content/60" : "text-base-content/70"
            }`}
          >
            {description}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        aria-hidden="true"
        tabIndex={-1}
        readOnly
        disabled={disabled}
        checked={checked}
        className="toggle toggle-accent pointer-events-none shrink-0"
      />
    </button>
  );
}
