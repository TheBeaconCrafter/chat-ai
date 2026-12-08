import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";

import { setTimeoutTime } from "../../Redux/reducers/userSettingsReducer";
import { SettingRow } from "./SettingsLayout";

export default function TimeoutSetter() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const timeoutTime = useSelector((state) => state.user_settings.timeout);

  useEffect(() => {
    if (!timeoutTime || timeoutTime === 0) {
      dispatch(setTimeoutTime(300000));
    }
  }, [timeoutTime, dispatch]);

  const timeoutInSeconds = timeoutTime ? Math.round(timeoutTime / 1000) : 300;

  const handleTimeoutChange = (event) => {
    const newTimeoutSeconds = parseInt(event.target.value, 10) || 30;
    dispatch(setTimeoutTime(newTimeoutSeconds * 1000));
  };

  return (
    <SettingRow
      setting="timeout"
      labelId="request-timeout-label"
      label={t("user_settings.timeout.title")}
      description={`${t("user_settings.timeout.description")} ${t(
        "user_settings.timeout.range",
      )}`}
    >
      <label className="input input-sm w-32">
        <input
          id="request-timeout-seconds"
          type="number"
          min="5"
          max="900"
          step="5"
          value={timeoutInSeconds}
          onChange={handleTimeoutChange}
          aria-label={t("user_settings.timeout.seconds")}
          className="grow text-sm"
        />
        <span className="text-xs text-base-content/60">
          {t("user_settings.timeout.seconds_short")}
        </span>
      </label>
    </SettingRow>
  );
}
