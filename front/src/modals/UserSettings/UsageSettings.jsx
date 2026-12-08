import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";

import {
  selectShowUsageInSidebar,
  setShowUsageInSidebar,
} from "../../Redux/reducers/interfaceSettingsSlice";
import UserLimitsDisplay from "./UserLimitsDisplay";
import OrgLimitsDisplay from "./OrgLimitsDisplay";
import ProfilePreferenceSwitch from "./ProfilePreferenceSwitch";
import SidebarUsageSummary, { buildUsageSummary } from "./SidebarUsageSummary";
import { SettingsSection } from "./SettingsLayout";
import { RateLimitRows } from "../../components/Others/RateLimitMeter";
import useRateLimits from "../../hooks/useRateLimits";

// Remaining requests per window, only once an API answer reported them
function RequestLimits() {
  const { t } = useTranslation();
  const { windows } = useRateLimits();
  const hasAny = Object.values(windows ?? {}).some((entry) => entry?.limit > 0);
  if (!hasAny) return null;
  return (
    <section
      className="flex flex-col gap-2"
      data-guide="usage-rate-limits"
      data-setting="rate_limits"
    >
      <div>
        <h3 className="text-sm font-medium text-base-content">{t("rate_limits.title")}</h3>
        <p className="text-xs text-base-content/60">{t("rate_limits.description")}</p>
      </div>
      <RateLimitRows windows={windows} />
    </section>
  );
}

// The Usage tab: the monthly and organization budgets, the request limits the API
// reported with its last answer, plus the switch that repeats the budgets in the
// sidebar.
export default function UsageSettings({ userData }) {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const showUsageInSidebar = useSelector(selectShowUsageInSidebar);
  const limits = userData?.limits;
  // A gateway that reports per-scope budgets (`external` / `internal`) has no
  // `limits` object; the sidebar already showed those, so the tab must too.
  const scoped = !limits?.user && !limits?.org && buildUsageSummary(userData, t);

  const sidebarSwitch = (
    <SettingsSection title={t("user_settings.sections.display")}>
      <ProfilePreferenceSwitch
        variant="row"
        setting="sidebar_usage"
        label={t("user_settings.sidebar_usage.label")}
        description={t("user_settings.sidebar_usage.description")}
        checked={showUsageInSidebar}
        onChange={(checked) => dispatch(setShowUsageInSidebar(checked))}
      />
    </SettingsSection>
  );

  if (scoped) {
    return (
      <div className="flex flex-col gap-5">
        <div className="rounded-xl border border-base-300" data-setting="usage_limits">
          <SidebarUsageSummary data={userData} defaultOpen />
        </div>
        <RequestLimits />
        {sidebarSwitch}
      </div>
    );
  }

  if (!limits) {
    return (
      <div className="flex flex-col gap-5">
        <p className="text-sm text-base-content/70" data-setting="usage_limits">
          {t("user_settings.usage.empty")}
        </p>
        <RequestLimits />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3" data-setting="usage_limits">
        <UserLimitsDisplay limits={limits} />
        <OrgLimitsDisplay limits={limits} />
      </div>
      <RequestLimits />
      {sidebarSwitch}
    </div>
  );
}
