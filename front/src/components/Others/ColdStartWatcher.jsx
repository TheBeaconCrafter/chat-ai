import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";

import { getColdStartSnapshot, subscribeColdStart } from "../../utils/coldStart";
import { selectDarkMode } from "../../Redux/reducers/interfaceSettingsSlice";

const TOAST_ID = "model-cold-start";

const useColdStart = () =>
  useSyncExternalStore(subscribeColdStart, getColdStartSnapshot, getColdStartSnapshot);

// The toast's body follows the store on its own, so the countdown ticks without
// the toast being re-created.
export function ColdStartNotice() {
  const { t } = useTranslation();
  const state = useColdStart();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!state) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state]);
  if (!state) return null;
  const seconds = Math.max(0, Math.ceil((state.nextRetryAt - now) / 1000));
  return (
    <div className="flex flex-col gap-0.5" role="status" aria-live="polite">
      <span className="text-sm">
        {t("model_status.cold_start", { model: state.model || t("model_status.the_model") })}
      </span>
      <span className="text-xs text-base-content/60 tabular-nums">
        {t("model_status.cold_start_detail", { attempt: state.attempt, seconds })}
      </span>
    </div>
  );
}

/**
 * Shows "<model> is starting on the cluster — retrying…" while a request waits
 * for a cold-starting model (utils/coldStart.js). The stop button aborts that
 * wait like any other request; the toast then disappears with the state.
 */
export default function ColdStartWatcher() {
  const state = useColdStart();
  const darkMode = useSelector(selectDarkMode);
  const waiting = !!state;

  useEffect(() => {
    if (!waiting) {
      toast.dismiss(TOAST_ID);
      return;
    }
    if (!toast.isActive(TOAST_ID)) {
      toast.info(<ColdStartNotice />, {
        toastId: TOAST_ID,
        className: darkMode ? "dark-toast" : "light-toast",
        autoClose: false,
        closeOnClick: false,
        draggable: false,
        position: "top-right",
      });
    }
  }, [waiting, darkMode]);

  useEffect(() => () => toast.dismiss(TOAST_ID), []);

  return null;
}
