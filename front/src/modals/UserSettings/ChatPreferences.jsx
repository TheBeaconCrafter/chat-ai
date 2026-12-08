import { HelpCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";

import {
  selectMemoryMode,
  selectSetTitleOnce,
  selectSuggestUserPrompts,
  setMemoryMode,
  setSetTitleOnce,
  selectRenderLatex,
  selectRenderTypst,
  selectRenderGraphviz,
  selectRenderVega,
  selectRenderChartjs,
  selectCollapseReasoningWhileStreaming,
  setRenderLatex,
  setRenderTypst,
  setRenderGraphviz,
  setRenderVega,
  setRenderChartjs,
  setCollapseReasoningWhileStreaming,
  setSuggestUserPrompts,
  selectHtmlRenderMode,
  setHtmlRenderMode,
  selectHtmlLoadExternal,
  setHtmlLoadExternal,
  selectHtmlSanitization,
  setHtmlSanitization,
  selectDocumentConversionMode,
  setDocumentConversionMode,
  selectConversationSummaries,
  setConversationSummaries,
  selectShowTimestamps,
  selectQuietDisclaimers,
  setQuietDisclaimers,
  setShowTimestamps,
  setSendWithEnter,
  selectAdvancedMode,
  setAdvancedMode,
  selectMcpToolPolicy,
  setMcpToolPolicy,
} from "../../Redux/reducers/userSettingsReducer";
import { isToolsEnabled } from "../../utils/modules";
import { isBrandExternalAllowed } from "../../config/brandPolicy";
import { isFeatureEnabled } from "../../config/deployment";
import { useModal } from "../ModalContext";
import { useSendWithEnter } from "../../hooks/useSendWithEnter";
import ProfilePreferenceSwitch from "./ProfilePreferenceSwitch";
import { SegmentedControl, SettingRow } from "./SettingsLayout";

/**
 * Every preference here renders one or more rows for a `SettingsSection`
 * (SettingsLayout.jsx); the modal decides which section a row belongs to. A
 * component that renders several rows returns a fragment, so the section's
 * dividers fall between them.
 */

const MEMORY_OPTIONS = [
  { value: 0, key: "none" },
  { value: 1, key: "recall" },
  { value: 2, key: "learn" },
];

const HTML_RENDER_OPTIONS = [
  { value: "render", key: "render" },
  { value: "code", key: "code" },
  { value: "off", key: "off" },
];

const HTML_SANITIZATION_OPTIONS = [
  { value: "strict", key: "strict" },
  { value: "relaxed", key: "relaxed" },
];

const DOCUMENT_CONVERSION_OPTIONS = [
  { value: "server", key: "server" },
  { value: "browser", key: "browser" },
  { value: "choice", key: "choice" },
];

const MCP_TOOL_POLICY_OPTIONS = [
  { value: "ask", key: "ask" },
  { value: "always", key: "always" },
  { value: "never", key: "never" },
];

const P = "user_settings.chat_preferences";

export function AdvancedModePreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const advancedMode = useSelector(selectAdvancedMode);

  return (
    <div data-guide="profile-advanced-mode-preference">
      <ProfilePreferenceSwitch
        variant="row"
        setting="advanced_mode"
        label={t(`${P}.sidebar.advanced.label`)}
        description={t(`${P}.sidebar.advanced.description`)}
        checked={advancedMode}
        onChange={(checked) => dispatch(setAdvancedMode(checked))}
      />
    </div>
  );
}

export function MemoryPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { openModal } = useModal();
  const memoryMode = useSelector(selectMemoryMode);

  // A deployment or brand without the memories feature has no memory mode to
  // choose and no account memories to manage.
  if (!isFeatureEnabled("memories")) return null;

  const selectedMemoryOption =
    MEMORY_OPTIONS.find((option) => option.value === memoryMode) ??
    MEMORY_OPTIONS[0];

  return (
    <div
      data-setting="memory_mode"
      className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <span
            id="global-memory-mode-label"
            className="text-sm font-medium text-base-content"
          >
            {t(`${P}.memory.label`)}
          </span>
          <button
            type="button"
            onClick={() => openModal("helpMemory")}
            aria-label={t(`${P}.memory.help_label`)}
            title={t(`${P}.memory.help_label`)}
            className="btn btn-ghost btn-xs btn-square text-base-content/40 hover:text-base-content/70"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-base-content/60" aria-live="polite">
          {t(`${P}.memory.options.${selectedMemoryOption.key}.description`)}
        </p>
      </div>
      <div
        role="group"
        aria-labelledby="global-memory-mode-label"
        className="tabs tabs-box tabs-xs shrink-0"
      >
        {MEMORY_OPTIONS.map((option) => {
          const selected = option.value === memoryMode;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => dispatch(setMemoryMode(option.value))}
              className={`tab text-xs font-medium ${selected ? "tab-active" : ""}`}
            >
              {t(`${P}.memory.options.${option.key}.label`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SuggestionPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const suggestUserPrompts = useSelector(selectSuggestUserPrompts);
  const setTitleOnce = useSelector(selectSetTitleOnce);

  return (
    <>
      <ProfilePreferenceSwitch
        variant="row"
        setting="suggestions"
        label={t(`${P}.suggestions.label`)}
        description={t(`${P}.suggestions.description`)}
        checked={suggestUserPrompts}
        onChange={(checked) => dispatch(setSuggestUserPrompts(checked))}
      />
      <ProfilePreferenceSwitch
        variant="row"
        setting="title_once"
        label={t(`${P}.suggestions.title_once.label`)}
        description={t(`${P}.suggestions.title_once.description`)}
        checked={setTitleOnce}
        onChange={(checked) => dispatch(setSetTitleOnce(checked))}
      />
    </>
  );
}

export function SubmissionPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const sendWithEnter = useSendWithEnter();

  const options = [
    {
      value: true,
      label: t(`${P}.submission.options.enter.label`),
      description: t(`${P}.submission.options.enter.description`),
    },
    {
      value: false,
      label: t(`${P}.submission.options.shift_enter.label`),
      description: t(`${P}.submission.options.shift_enter.description`),
    },
  ];
  const selectedOption =
    options.find((option) => option.value === sendWithEnter) ?? options[0];

  return (
    <SegmentedPreference
      setting="send_key"
      label={t(`${P}.submission.label`)}
      description={selectedOption.description}
      options={options}
      value={sendWithEnter}
      onChange={(value) => dispatch(setSendWithEnter(value))}
    />
  );
}

export function ConversationSummaryPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const conversationSummaries = useSelector(selectConversationSummaries);

  return (
    <ProfilePreferenceSwitch
      variant="row"
      setting="summaries"
      label={t(`${P}.summaries.label`)}
      description={t(`${P}.summaries.description`)}
      checked={conversationSummaries}
      onChange={(checked) => dispatch(setConversationSummaries(checked))}
    />
  );
}

export function MessageDisplayPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const showTimestamps = useSelector(selectShowTimestamps);
  const quietDisclaimers = useSelector(selectQuietDisclaimers);

  return (
    <>
      <div data-guide="message-timestamps-preference">
        <ProfilePreferenceSwitch
          variant="row"
          setting="timestamps"
          label={t(`${P}.messages.timestamps.label`)}
          description={t(`${P}.messages.timestamps.description`)}
          checked={showTimestamps}
          onChange={(checked) => dispatch(setShowTimestamps(checked))}
        />
      </div>
      <div data-guide="quiet-disclaimers-preference">
        <ProfilePreferenceSwitch
          variant="row"
          setting="quiet_disclaimers"
          label={t(`${P}.messages.quiet_disclaimers.label`)}
          description={t(`${P}.messages.quiet_disclaimers.description`)}
          checked={quietDisclaimers}
          onChange={(checked) => dispatch(setQuietDisclaimers(checked))}
        />
      </div>
    </>
  );
}

export function HtmlRenderPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const htmlRenderMode = useSelector(selectHtmlRenderMode);
  const htmlLoadExternal = useSelector(selectHtmlLoadExternal);
  const htmlSanitization = useSelector(selectHtmlSanitization);
  const selectedOption =
    HTML_RENDER_OPTIONS.find((option) => option.value === htmlRenderMode) ??
    HTML_RENDER_OPTIONS[0];
  const selectedSanitizationOption =
    HTML_SANITIZATION_OPTIONS.find(
      (option) => option.value === htmlSanitization,
    ) ?? HTML_SANITIZATION_OPTIONS[0];

  return (
    <>
      <SegmentedPreference
        setting="html_render"
        label={t(`${P}.html_render.label`)}
        description={t(
          `${P}.html_render.options.${selectedOption.key}.description`,
        )}
        options={HTML_RENDER_OPTIONS.map((option) => ({
          value: option.value,
          label: t(`${P}.html_render.options.${option.key}.label`),
        }))}
        value={htmlRenderMode}
        onChange={(value) => dispatch(setHtmlRenderMode(value))}
      />
      {isBrandExternalAllowed("external_references") && (
        <ProfilePreferenceSwitch
          variant="row"
          setting="html_external"
          label={t(`${P}.html_render.external_references.label`)}
          description={t(`${P}.html_render.external_references.description`)}
          checked={htmlLoadExternal}
          onChange={(checked) => dispatch(setHtmlLoadExternal(checked))}
        />
      )}
      <SegmentedPreference
        setting="html_sanitization"
        label={t(`${P}.html_render.sanitization.label`)}
        description={t(
          `${P}.html_render.sanitization.options.${selectedSanitizationOption.key}.description`,
        )}
        options={HTML_SANITIZATION_OPTIONS.map((option) => ({
          value: option.value,
          label: t(`${P}.html_render.sanitization.options.${option.key}.label`),
        }))}
        value={htmlSanitization}
        onChange={(value) => dispatch(setHtmlSanitization(value))}
      />
    </>
  );
}

function SegmentedPreference({
  setting,
  label,
  description,
  options,
  value,
  onChange,
  ...rest
}) {
  return (
    <SettingRow
      setting={setting}
      label={label}
      description={description}
      {...rest}
    >
      <SegmentedControl
        label={label}
        options={options}
        value={value}
        onChange={onChange}
      />
    </SettingRow>
  );
}

export function DocumentConversionPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const documentConversionMode = useSelector(selectDocumentConversionMode);
  const selectedOption =
    DOCUMENT_CONVERSION_OPTIONS.find(
      (option) => option.value === documentConversionMode,
    ) ?? DOCUMENT_CONVERSION_OPTIONS[2];

  return (
    <SegmentedPreference
      setting="document_conversion"
      label={t(`${P}.document_conversion.label`)}
      description={t(
        `${P}.document_conversion.options.${selectedOption.key}.description`,
      )}
      options={DOCUMENT_CONVERSION_OPTIONS.map((option) => ({
        value: option.value,
        label: t(`${P}.document_conversion.options.${option.key}.label`),
      }))}
      value={documentConversionMode}
      onChange={(value) => dispatch(setDocumentConversionMode(value))}
    />
  );
}

export function McpToolPolicyPreference() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const policy = useSelector(selectMcpToolPolicy);

  // The policy only concerns the MCP servers the user added; without the tools
  // module or the MCP feature there is no MCP UI at all.
  if (!isToolsEnabled() || !isFeatureEnabled("mcp_servers")) return null;

  const selectedOption =
    MCP_TOOL_POLICY_OPTIONS.find((option) => option.value === policy) ??
    MCP_TOOL_POLICY_OPTIONS[0];

  return (
    <SegmentedPreference
      data-guide="mcp-tool-policy"
      setting="mcp_tool_policy"
      label={t(`${P}.mcp_tools.label`)}
      description={
        <>
          {t(`${P}.mcp_tools.options.${selectedOption.key}.description`)}
          <span className="mt-1 block">{t(`${P}.mcp_tools.note`)}</span>
        </>
      }
      options={MCP_TOOL_POLICY_OPTIONS.map((option) => ({
        value: option.value,
        label: t(`${P}.mcp_tools.options.${option.key}.label`),
      }))}
      value={policy}
      onChange={(value) => dispatch(setMcpToolPolicy(value))}
    />
  );
}

/** The rendering switches; the HTML rows are `HtmlRenderPreference`. */
export function RenderingPreferences() {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const renderTypst = useSelector(selectRenderTypst);
  const renderLatex = useSelector(selectRenderLatex);
  const renderGraphviz = useSelector(selectRenderGraphviz);
  const renderVega = useSelector(selectRenderVega);
  const renderChartjs = useSelector(selectRenderChartjs);
  const collapseReasoningWhileStreaming = useSelector(
    selectCollapseReasoningWhileStreaming,
  );

  const switches = [
    ["render_typst", "typst", renderTypst, setRenderTypst],
    ["render_latex", "latex", renderLatex, setRenderLatex],
    ["render_graphviz", "graphviz", renderGraphviz, setRenderGraphviz],
    ["render_vega", "vega", renderVega, setRenderVega],
    ["render_chartjs", "chartjs", renderChartjs, setRenderChartjs],
  ];

  return (
    <>
      <div data-guide="reasoning-streaming-preference">
        <ProfilePreferenceSwitch
          variant="row"
          setting="reasoning_streaming"
          label={t(`${P}.reasoning_streaming.label`)}
          description={t(`${P}.reasoning_streaming.description`)}
          checked={collapseReasoningWhileStreaming}
          onChange={(checked) =>
            dispatch(setCollapseReasoningWhileStreaming(checked))
          }
        />
      </div>
      {switches.map(([setting, key, checked, action]) => (
        <ProfilePreferenceSwitch
          key={setting}
          variant="row"
          setting={setting}
          label={t(`${P}.${key}.label`)}
          description={t(`${P}.${key}.description`)}
          checked={checked}
          onChange={(value) => dispatch(action(value))}
        />
      ))}
    </>
  );
}
