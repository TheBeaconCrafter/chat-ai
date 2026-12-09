import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CircleCheck, ExternalLink, TriangleAlert } from "lucide-react";

import {
  CHATAI_WEB_ORIGIN,
  DEFAULT_OPENAI_BASE_URL,
  extractSessionCookie,
  isChataiRelayAvailable,
  normalizeConnection,
  saveConnection,
  testConnection,
} from "../../apis/connection.js";

/**
 * Enter the API this browser talks to (browser connection mode, see
 * apis/connection.js): an OpenAI-compatible endpoint with an optional key, or the
 * Chat AI web endpoint with the login session cookie. "Test" lists the models;
 * "Save" stores the connection in this browser and reloads, because the model
 * list and every client read it once at start.
 */
export default function ConnectionForm({ initial = null, onCancel = null }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState(initial?.kind || "openai");
  const [baseUrl, setBaseUrl] = useState(
    initial?.kind === "openai" ? initial.baseUrl : DEFAULT_OPENAI_BASE_URL,
  );
  const [apiKey, setApiKey] = useState(initial?.kind === "openai" ? initial.apiKey : "");
  const [session, setSession] = useState(initial?.kind === "chatai" ? initial.session : "");
  const [relay, setRelay] = useState("checking");
  const [test, setTest] = useState(null);
  const [testing, setTesting] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let cancelled = false;
    isChataiRelayAvailable().then((available) => {
      if (!cancelled) setRelay(available ? "available" : "missing");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const draft =
    kind === "chatai"
      ? { kind, session: extractSessionCookie(session) }
      : { kind, baseUrl, apiKey };
  const valid = Boolean(normalizeConnection(draft)) && !(kind === "chatai" && relay === "missing");

  const switchKind = (next) => {
    setKind(next);
    setTest(null);
    setSaveError("");
  };

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    setTest(await testConnection(draft));
    setTesting(false);
  };

  const save = (event) => {
    event.preventDefault();
    try {
      saveConnection(draft);
    } catch {
      setSaveError(t("connection.invalid"));
      return;
    }
    window.location.reload();
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-4" data-guide="connection-form">
      <div role="group" aria-label={t("connection.kind_label")} className="tabs tabs-box tabs-sm grid grid-cols-2">
        {["openai", "chatai"].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            data-guide={`connection-kind-${value}`}
            onClick={() => switchKind(value)}
            className={`tab text-xs font-medium ${kind === value ? "tab-active" : ""}`}
          >
            {t(`connection.kind_${value}`)}
          </button>
        ))}
      </div>

      {kind === "openai" ? (
        <>
          <p className="text-xs text-base-content/70">{t("connection.openai_hint")}</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t("connection.base_url")}</span>
            <input
              type="url"
              required
              className="input w-full"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder={DEFAULT_OPENAI_BASE_URL}
              autoComplete="url"
              spellCheck={false}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t("connection.api_key")}</span>
            <input
              type="password"
              className="input w-full"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={t("connection.api_key_placeholder")}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        </>
      ) : (
        <>
          <p className="text-xs text-base-content/70">
            {t("connection.chatai_hint", { endpoint: `${CHATAI_WEB_ORIGIN}/api/chat/completions` })}
          </p>
          <a
            href={CHATAI_WEB_ORIGIN}
            target="_blank"
            rel="noreferrer"
            className="btn btn-sm btn-outline w-fit gap-2"
            data-guide="connection-chatai-login"
          >
            <ExternalLink className="h-4 w-4" />
            {t("connection.chatai_open_login")}
          </a>
          <ol className="list-decimal space-y-1 pl-5 text-xs text-base-content/70">
            <li>{t("connection.chatai_step_login_after")}</li>
            <li>{t("connection.chatai_step_devtools")}</li>
            <li>{t("connection.chatai_step_copy")}</li>
          </ol>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">{t("connection.session")}</span>
            <input
              type="password"
              required
              className="input w-full font-mono"
              value={session}
              onChange={(event) => setSession(event.target.value)}
              placeholder="mod_auth_openidc_session"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          {relay === "missing" && (
            <div role="alert" className="alert alert-warning alert-soft text-xs">
              <TriangleAlert className="h-4 w-4 shrink-0" />
              <span>{t("connection.relay_missing")}</span>
            </div>
          )}
        </>
      )}

      <p className="text-xs text-base-content/60">{t("connection.storage_note")}</p>

      {test && (
        <div
          role="status"
          className={`alert alert-soft text-xs ${test.ok ? "alert-success" : "alert-error"}`}
          data-guide="connection-test-result"
        >
          {test.ok ? <CircleCheck className="h-4 w-4 shrink-0" /> : <TriangleAlert className="h-4 w-4 shrink-0" />}
          <span>
            {test.ok
              ? t("connection.test_ok", { count: test.count })
              : t("connection.test_failed", { message: test.message })}
          </span>
        </div>
      )}
      {saveError && <p className="text-xs text-error">{saveError}</p>}

      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            {t("common.cancel")}
          </button>
        )}
        <button
          type="button"
          className="btn btn-sm"
          onClick={runTest}
          disabled={!valid || testing}
          data-guide="connection-test"
        >
          {testing && <span className="loading loading-spinner loading-xs" />}
          {t("connection.test")}
        </button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={!valid} data-guide="connection-save">
          {t("connection.save")}
        </button>
      </div>
    </form>
  );
}
