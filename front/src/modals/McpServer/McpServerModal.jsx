import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import {
  ExternalLink,
  FlaskConical,
  Loader2,
  Radar,
  Trash2,
  X,
} from "lucide-react";

import BaseModal from "../BaseModal";
import { newId } from "../../db";
import {
  addMcpServer,
  removeMcpServer,
  selectGlobalMcpServers,
  updateMcpServer,
} from "../../Redux/reducers/userSettingsReducer";
import { normalizeMcpUrl, testMcpServer } from "../../agent/mcp";
import {
  CHAT_AI_TOOLS_REPO_URL,
  KNOWN_LOCAL_MCP_SERVERS,
  localMcpScanTotal,
  scanLocalMcpServers,
} from "../../agent/mcpScan";
import { useToast } from "../../hooks/useToast";

// The chat-ai-tools servers offered as one-click presets. Each fills the URL at the server's
// default port (they listen on 127.0.0.1); the user still saves, and can test first.
const PRESET_IDS = [
  "browser-mcp",
  "local-folder-mcp",
  "thunderbird-mcp",
  "calendar-mcp",
  "outlook-calendar-mcp",
  "crm-mcp",
];

const MCP_PRESETS = PRESET_IDS.map((id) => {
  const known = KNOWN_LOCAL_MCP_SERVERS.find((entry) => entry.id === id);
  return {
    id,
    key: id.replace(/-mcp$/, "").replace(/-/g, "_"),
    port: known?.port,
    url: `http://127.0.0.1:${known?.port}/mcp`,
  };
});

export default function McpServerModal({ isOpen, onClose, server }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { notifySuccess, notifyError } = useToast();
  const globalServers = useSelector(selectGlobalMcpServers) ?? [];
  const [name, setName] = useState(server?.name ?? "");
  const [url, setUrl] = useState(server?.url ?? "");
  const [authorization, setAuthorization] = useState(
    server?.headers?.Authorization ?? "",
  );
  const [testing, setTesting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(null);
  const scanController = useRef(null);

  // Closing the dialog while the ports are still being probed stops the scan.
  useEffect(() => () => scanController.current?.abort(), []);

  const headers = authorization
    ? { ...(server?.headers ?? {}), Authorization: authorization }
    : Object.fromEntries(
        Object.entries(server?.headers ?? {}).filter(
          ([key]) => key !== "Authorization",
        ),
      );

  const save = () => {
    if (!url.trim()) {
      notifyError(t("settings.mcp_test_invalid_url"));
      return;
    }
    if (!normalizeMcpUrl(url)) {
      notifyError(t("settings.mcp_test_invalid_url"));
      return;
    }
    const patch = {
      name: name.trim() || undefined,
      url: url.trim(),
      ...(Object.keys(headers).length ? { headers } : { headers: undefined }),
    };
    if (server?.id) {
      dispatch(updateMcpServer({ id: server.id, patch }));
    } else {
      dispatch(addMcpServer({ id: newId(), ...patch }));
    }
    onClose();
  };

  const test = async () => {
    if (testing) return;
    setTesting(true);
    try {
      const result = await testMcpServer({
        url: url.trim(),
        headers,
      });
      if (result.name) setName(result.name);
      notifySuccess(
        t("settings.mcp_test_success", {
          name: result.name,
          count: result.toolCount,
        }),
      );
    } catch (error) {
      notifyError(
        t("settings.mcp_test_failed", {
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    } finally {
      setTesting(false);
    }
  };

  const remove = () => {
    if (!server?.id) return;
    dispatch(removeMcpServer(server.id));
    onClose();
  };

  const cancelScan = () => scanController.current?.abort();

  // A preset fills the URL and, unless the user typed one, the name; nothing is saved yet.
  const applyPreset = (preset) => {
    const presetNames = new Set(
      MCP_PRESETS.map((entry) => t(`mcp_presets.${entry.key}.name`)),
    );
    if (!name.trim() || presetNames.has(name.trim())) {
      setName(t(`mcp_presets.${preset.key}.name`));
    }
    setUrl(preset.url);
  };

  const scan = async () => {
    if (scanning) return;
    const controller = new AbortController();
    scanController.current = controller;
    const total = localMcpScanTotal();
    setScanning(true);
    setScanProgress({ scanned: 0, total, found: 0 });
    try {
      // Servers that are already configured stay untouched, also when the scan finds them.
      const known = new Set(
        globalServers
          .filter((item) => item?.url)
          .map((item) => normalizeMcpUrl(item.url))
          .filter(Boolean),
      );
      const ownPort = Number(window.location.port);
      let added = 0;
      const addFound = (entry) => {
        if (entry.port === ownPort) return;
        const entryUrl = normalizeMcpUrl(entry.url);
        if (!entryUrl || known.has(entryUrl)) return;
        known.add(entryUrl);
        dispatch(
          addMcpServer({
            id: newId(),
            name: entry.name
              ? t("mcp_presets.scan_server_name_known", {
                  name: entry.name,
                  port: entry.port,
                })
              : t("mcp.scan_server_name", { port: entry.port }),
            url: entryUrl,
          }),
        );
        added += 1;
      };
      await scanLocalMcpServers({
        signal: controller.signal,
        onProgress: setScanProgress,
        onFound: addFound,
      });
      if (added) {
        notifySuccess(t("mcp.scan_done", { servers: added }));
      } else if (!controller.signal.aborted) {
        notifyError(t("mcp.scan_empty"), { autoClose: 4000 });
      }
    } catch (error) {
      notifyError(
        t("mcp.scan_failed", {
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    } finally {
      scanController.current = null;
      setScanning(false);
      setScanProgress(null);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      titleKey={server?.id ? "mcp.edit_title" : "mcp.add"}
    >
      <div className="flex flex-col gap-3 pb-2 text-sm">
        {!server?.id && (
          <div
            data-guide="mcp-scan"
            className="rounded-xl border border-base-300 bg-base-200/40 p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold">
                  {t("mcp.scan_title")}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-base-content/60">
                  {t("mcp.scan_hint")}
                </p>
              </div>
              <button
                type="button"
                onClick={scanning ? cancelScan : scan}
                className="btn btn-sm shrink-0"
              >
                {scanning ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Radar className="h-4 w-4" />
                )}
                {scanning ? t("mcp.scan_cancel") : t("mcp.scan_action")}
              </button>
            </div>
            {scanning && scanProgress && (
              <div className="mt-2">
                <progress
                  className="progress progress-accent w-full"
                  value={scanProgress.scanned}
                  max={scanProgress.total || 1}
                />
                <p className="mt-1 text-[11px] text-base-content/60">
                  {t("mcp.scan_progress", {
                    scanned: scanProgress.scanned,
                    total: scanProgress.total,
                    found: scanProgress.found,
                  })}
                </p>
              </div>
            )}
          </div>
        )}
        {!server?.id && (
          <div
            data-guide="mcp-presets"
            className="rounded-xl border border-base-300 p-3"
          >
            <p className="text-xs font-semibold">{t("mcp_presets.title")}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-base-content/60">
              {t("mcp_presets.hint")}{" "}
              <a
                href={CHAT_AI_TOOLS_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="link inline-flex items-center gap-0.5"
              >
                {t("mcp_presets.install_link")}
                <ExternalLink className="h-3 w-3" />
              </a>
            </p>
            <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
              {MCP_PRESETS.map((preset) => {
                const label = t(`mcp_presets.${preset.key}.name`);
                const active = url.trim() === preset.url;
                return (
                  <li key={preset.id}>
                    <button
                      type="button"
                      onClick={() => applyPreset(preset)}
                      aria-pressed={active}
                      className={`btn btn-ghost btn-sm h-auto w-full flex-col items-start gap-0 py-1.5 text-left font-normal ${active ? "btn-active" : ""}`}
                    >
                      <span className="text-xs font-medium">
                        {label}
                        <span className="ml-1 text-base-content/50">
                          :{preset.port}
                        </span>
                      </span>
                      <span className="text-[11px] leading-snug text-base-content/60">
                        {t(`mcp_presets.${preset.key}.description`)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-base-content/70">
            {t("mcp.name_label")}
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("mcp.name_placeholder")}
            className="input input-bordered w-full"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-base-content/70">
            {t("mcp.url_label")}
          </span>
          <input
            data-guide="mcp-input"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={t("settings.placeholder_mcp_url")}
            className="input input-bordered w-full"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-base-content/70">
            {t("mcp.auth_label")}
          </span>
          <input
            type="password"
            autoComplete="off"
            value={authorization}
            onChange={(event) => setAuthorization(event.target.value)}
            placeholder={t("settings.placeholder_mcp_auth")}
            className="input input-bordered w-full"
          />
        </label>
        <div className="mt-1 flex flex-wrap justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={test}
              disabled={testing || !url.trim()}
              className="btn btn-sm"
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FlaskConical className="h-4 w-4" />
              )}
              {t("mcp.test")}
            </button>
            {server?.id && (
              <button
                type="button"
                onClick={remove}
                className="btn btn-sm btn-error"
              >
                <Trash2 className="h-4 w-4" />
                {t("mcp.remove")}
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn" onClick={onClose}>
              {t("common.cancel")}
            </button>
            <button type="button" className="btn btn-accent" onClick={save}>
              {t("common.save")}
            </button>
          </div>
        </div>
      </div>
    </BaseModal>
  );
}
