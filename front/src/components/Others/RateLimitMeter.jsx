import { useTranslation } from "react-i18next";
import useRateLimits from "../../hooks/useRateLimits";
import { RATE_LIMIT_WINDOWS } from "../../utils/rateLimits";

// Remaining requests per window, as the gateway reported them with the last
// answer ("This minute 58 / 60", "Today 940 / 1000", …). Purely presentational:
// it renders only the windows whose headers were actually seen and nothing at
// all before the first answer. `variant="compact"` is the sidebar size.
export function RateLimitRows({ windows, variant = "profile" }) {
  const { t } = useTranslation();
  const rows = RATE_LIMIT_WINDOWS.filter((name) => {
    const entry = windows?.[name];
    return entry && Number.isFinite(entry.limit) && entry.limit > 0 && Number.isFinite(entry.remaining);
  });
  if (!rows.length) return null;
  const compact = variant === "compact";
  const text = compact ? "text-[11px]" : "text-sm";

  return (
    <ul className={`flex flex-col ${compact ? "gap-1.5" : "gap-2.5"}`} data-guide="rate-limit-meter">
      {rows.map((name) => {
        const { limit, remaining } = windows[name];
        const left = Math.min(remaining, limit);
        const low = left / limit <= 0.1;
        const label = t(`rate_limits.window_label.${name}`);
        return (
          <li key={name} className="min-w-0" data-window={name}>
            <div className="flex items-baseline justify-between gap-3">
              <span className={`${text} text-base-content/60`}>{label}</span>
              <span className={`${text} tabular-nums text-base-content/60`}>
                {t("rate_limits.window_value", { remaining: left, limit })}
              </span>
            </div>
            <progress
              className={`progress h-1.5 w-full ${low ? "progress-warning" : ""}`}
              value={left}
              max={limit}
              aria-label={`${t("rate_limits.requests_left")}: ${label}`}
            />
          </li>
        );
      })}
    </ul>
  );
}

export default function RateLimitMeter({ variant = "profile", showTitle = false }) {
  const { t } = useTranslation();
  const { windows } = useRateLimits();
  const hasAny = RATE_LIMIT_WINDOWS.some((name) => windows?.[name]?.limit > 0);
  if (!hasAny) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {showTitle && (
        <span className="text-xs font-medium text-base-content/50">{t("rate_limits.requests_left")}</span>
      )}
      <RateLimitRows windows={windows} variant={variant} />
    </div>
  );
}
