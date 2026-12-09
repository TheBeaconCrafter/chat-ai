import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Brain,
  ChartColumn,
  Database,
  Lock,
  Settings2,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";

import BaseModal from "../BaseModal";
import DefaultModelSelector from "./DefaultModelSelector";
import ProfileSettings from "./ProfileSettings";
import TimeoutSetter from "./TimeoutSetter";
import UserMemoryContainer from "./UserMemoryContainer";
import {
  AdvancedModePreference,
  ConversationSummaryPreference,
  DocumentConversionPreference,
  HtmlRenderPreference,
  McpToolPolicyPreference,
  MemoryPreference,
  MessageDisplayPreference,
  RenderingPreferences,
  SubmissionPreference,
  SuggestionPreference,
} from "./ChatPreferences";
import DataSettings from "./DataSettings";
import UsageSettings from "./UsageSettings";
import SemanticSearchPreference from "./SemanticSearchPreference";
import EncryptionSettings from "./EncryptionSettings";
import { SettingRow, SettingsSection } from "./SettingsLayout";
import { SettingsSearchInput, SettingsSearchResults } from "./SettingsSearch";
import { searchSettings } from "./settingsRegistry";
import {
  isAgentsEnabled,
  isChoicesEnabled,
  isToolsEnabled,
} from "../../utils/modules";
import { isFeatureEnabled } from "../../config/deployment";
import { isBrandLocked } from "../../config/brandPolicy";
import { useBrand } from "../../config/BrandProvider";

const PROFILE_TABS = [
  {
    id: "profile",
    icon: UserRound,
    labelKey: "user_settings.tabs.profile.label",
    titleKey: "user_settings.tabs.profile.title",
    descriptionKey: "user_settings.tabs.profile.description",
  },
  {
    id: "usage",
    icon: ChartColumn,
    labelKey: "user_settings.tabs.usage.label",
    titleKey: "user_settings.usage.title",
    descriptionKey: "user_settings.usage.description",
  },
  {
    id: "chat",
    icon: SlidersHorizontal,
    labelKey: "user_settings.tabs.chat.label",
    titleKey: "user_settings.tabs.chat.title",
    descriptionKey: "user_settings.tabs.chat.description",
  },
  {
    id: "advanced",
    icon: Settings2,
    labelKey: "user_settings.tabs.advanced.label",
    titleKey: "user_settings.tabs.advanced.title",
    descriptionKey: "user_settings.tabs.advanced.description",
  },
  {
    id: "memories",
    icon: Brain,
    labelKey: "user_settings.tabs.memories.label",
    titleKey: "user_settings.tabs.memories.title",
    descriptionKey: "user_settings.tabs.memories.description",
  },
  {
    id: "encryption",
    icon: Lock,
    labelKey: "user_settings.tabs.encryption.label",
    titleKey: "user_settings.tabs.encryption.title",
    descriptionKey: "user_settings.tabs.encryption.description",
  },
  {
    id: "data",
    icon: Database,
    labelKey: "user_settings.tabs.data.label",
    titleKey: "user_settings.tabs.data.title",
    descriptionKey: "user_settings.tabs.data.description",
  },
];

const DATA_SUBSECTIONS = new Set(["manage", "backup", "sync"]);
const PROFILE_SUBSECTIONS = new Set([
  "user",
  "connection",
  "institution",
  "feedback",
  "consents",
]);

// A tab that only holds one feature's preferences disappears with that feature,
// so a deployment or brand never shows a control whose module is switched off.
const TAB_FEATURES = {
  memories: "memories",
  encryption: "e2ee",
};

/**
 * `"data"` opens the Data tab; `"data/backup"` also picks a section. The Profile
 * tab works the same way (`"profile/institution"`), so a link can land on the
 * institution screen directly.
 */
const parseInitialTab = (tab) => {
  if (typeof tab !== "string") return { tab: null, section: null };
  const [section, sub] = tab.split("/");
  if (!sub) return { tab: section, section: null };
  if (section === "data") {
    return { tab: "data", section: DATA_SUBSECTIONS.has(sub) ? sub : null };
  }
  if (section === "profile") {
    return {
      tab: "profile",
      section: PROFILE_SUBSECTIONS.has(sub) ? sub : null,
    };
  }
  return { tab: section, section: null };
};

// The highlight a search result leaves on the setting it opened. The classes
// are written out here so Tailwind generates them; they are added to the row's
// DOM node, inset because a row sits inside a rounded, clipped group.
const SETTING_HIGHLIGHT_CLASSES = [
  "ring-2",
  "ring-inset",
  "ring-accent",
  "bg-accent/10",
];
const HIGHLIGHT_MS = 1800;

export default function UserSettingsModal({
  isOpen,
  onClose,
  userData,
  modelsData,
  localState,
  initialTab = null,
}) {
  const { t, i18n } = useTranslation();
  const { brand } = useBrand();
  const choicesModule = isChoicesEnabled();
  // Advanced mode only toggles the sidebar's Agents and MCP Servers sections.
  const advancedModeUseful =
    isAgentsEnabled() || isFeatureEnabled("mcp_servers");
  const availableTabs = PROFILE_TABS.filter((tab) => {
    const feature = TAB_FEATURES[tab.id];
    return !feature || isFeatureEnabled(feature);
  });
  const resolveTab = (tab) =>
    availableTabs.some((entry) => entry.id === tab) ? tab : "profile";
  const initialSelection = parseInitialTab(initialTab);
  const [activeTab, setActiveTab] = useState(() =>
    resolveTab(initialSelection.tab),
  );
  // The active tab's own section, if it has one: Profile (`user`/`institution`)
  // or Data (`manage`/`backup`/`sync`). Each screen ignores a value that is not
  // one of its own, so one state is enough for both.
  const [section, setSection] = useState(initialSelection.section);
  const [highlightActiveTab, setHighlightActiveTab] = useState(false);
  const activeTabConfig =
    availableTabs.find((tab) => tab.id === activeTab) ?? availableTabs[0];

  // Settings search: the query, the keyboard-active result, and the setting a
  // result opened, which the effect below scrolls to and highlights. `jump`
  // remounts the pane, so a Profile or Data section that the user changed by
  // hand follows the result's section again.
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [pendingSetting, setPendingSetting] = useState(null);
  const [jump, setJump] = useState(0);
  const paneRef = useRef(null);
  const searching = query.trim().length > 0;

  const results = useMemo(() => {
    if (!searching) return [];
    const tabIds = new Set(availableTabs.map((tab) => tab.id));
    const languages = [
      ...new Set([i18n.language, "en", "de"].filter(Boolean)),
    ];
    return searchSettings(query, {
      translators: languages.map((lng) => i18n.getFixedT(lng)),
      tabLabelKey: (tabId) =>
        PROFILE_TABS.find((tab) => tab.id === tabId)?.labelKey ?? null,
      isAvailable: (entry) =>
        tabIds.has(entry.tab) && (entry.available?.({ brand }) ?? true),
    });
    // `availableTabs` follows build-time feature flags.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, searching, i18n, i18n.language, brand]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const selection = parseInitialTab(initialTab);
    setActiveTab(resolveTab(selection.tab));
    setSection(selection.section);
    setQuery("");
    setHighlightActiveTab(Boolean(initialTab));
    if (!initialTab) return undefined;
    const timer = setTimeout(() => setHighlightActiveTab(false), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!pendingSetting) return undefined;
    let attempts = 0;
    let highlighted = null;
    let removeTimer;
    // A tab can render its row a moment later (loaded data, a lazy section),
    // so look for the anchor a few times before giving up.
    const findTimer = setInterval(() => {
      attempts += 1;
      const node = paneRef.current?.querySelector(
        `[data-setting="${pendingSetting}"]`,
      );
      if (!node && attempts < 20) return;
      // `pendingSetting` stays set: clearing it would rerun this effect and
      // its cleanup would drop the highlight at once. `jump` reruns it.
      clearInterval(findTimer);
      if (!node) return;
      node.scrollIntoView?.({ block: "center", behavior: "smooth" });
      node.classList.add(...SETTING_HIGHLIGHT_CLASSES);
      highlighted = node;
      removeTimer = setTimeout(() => {
        node.classList.remove(...SETTING_HIGHLIGHT_CLASSES);
        highlighted = null;
      }, HIGHLIGHT_MS);
    }, 50);
    return () => {
      clearInterval(findTimer);
      clearTimeout(removeTimer);
      highlighted?.classList.remove(...SETTING_HIGHLIGHT_CLASSES);
    };
  }, [pendingSetting, jump]);

  useEffect(() => {
    if (!highlightActiveTab) return undefined;
    const timer = setTimeout(() => setHighlightActiveTab(false), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlightActiveTab, jump]);

  const openSetting = (entry) => {
    setQuery("");
    setActiveTab(entry.tab);
    setSection(entry.section ?? null);
    setJump((value) => value + 1);
    setPendingSetting(entry.id);
    setHighlightActiveTab(true);
  };

  const selectTab = (tabId) => {
    setQuery("");
    setActiveTab(tabId);
    setSection(null);
  };

  const renderTabContent = () => {
    if (activeTab === "profile") {
      return (
        <ProfileSettings
          userData={userData}
          modelsData={modelsData}
          initialSection={section}
        />
      );
    }

    if (activeTab === "usage") {
      return <UsageSettings userData={userData} />;
    }

    if (activeTab === "advanced") {
      const mcpPolicyUseful =
        isToolsEnabled() && isFeatureEnabled("mcp_servers");
      return (
        <div className="flex flex-col gap-6">
          {advancedModeUseful && (
            <SettingsSection title={t("user_settings.sections.sidebar")}>
              <AdvancedModePreference />
            </SettingsSection>
          )}
          {mcpPolicyUseful && (
            <SettingsSection title={t("user_settings.sections.tools")}>
              <McpToolPolicyPreference />
            </SettingsSection>
          )}
          <SettingsSection
            title={t("user_settings.chat_preferences.rendering.label")}
            data-guide="rendering-preference"
          >
            <RenderingPreferences />
          </SettingsSection>
          <SettingsSection title={t("user_settings.sections.html")}>
            <HtmlRenderPreference />
          </SettingsSection>
        </div>
      );
    }

    if (activeTab === "chat") {
      return (
        <div className="flex flex-col gap-6">
          {!isBrandLocked("model") && (
            <SettingsSection title={t("user_settings.sections.model")}>
              {modelsData ? (
                <DefaultModelSelector modelsData={modelsData} />
              ) : (
                <SettingRow
                  setting="default_model"
                  label={t("user_settings.default_model.title")}
                  description={t("common.loading")}
                />
              )}
            </SettingsSection>
          )}
          <SettingsSection title={t("user_settings.sections.composer")}>
            <div data-guide="submission-preference">
              <SubmissionPreference />
            </div>
            {choicesModule && <SuggestionPreference />}
          </SettingsSection>
          <SettingsSection title={t("user_settings.sections.messages")}>
            <ConversationSummaryPreference />
            <SemanticSearchPreference />
            <MessageDisplayPreference />
          </SettingsSection>
          <SettingsSection title={t("user_settings.sections.documents")}>
            <div data-guide="document-conversion-preference">
              <DocumentConversionPreference />
            </div>
            <TimeoutSetter />
          </SettingsSection>
        </div>
      );
    }

    if (activeTab === "memories") {
      return (
        <div className="flex flex-col gap-6">
          <SettingsSection title={t("user_settings.sections.memory")}>
            <MemoryPreference />
          </SettingsSection>
          <div data-setting="memories_list">
            <UserMemoryContainer localState={localState} />
          </div>
        </div>
      );
    }

    if (activeTab === "encryption" && isFeatureEnabled("e2ee")) {
      return (
        <div data-setting="encryption">
          <EncryptionSettings modelsData={modelsData} />
        </div>
      );
    }

    if (activeTab === "data") {
      return (
        <DataSettings userData={userData} initialSection={section} />
      );
    }

    return null;
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      titleKey="user_settings.title"
      maxWidth="max-w-5xl"
      contentClassName="min-h-0 p-0"
    >
      <div className="flex h-[min(72dvh,650px)] min-h-0 flex-col overflow-hidden border-t border-base-300 md:flex-row">
        <div className="flex shrink-0 flex-col gap-2 border-b border-base-300 bg-base-200 p-2 md:w-56 md:border-r md:border-b-0 md:p-3">
          <SettingsSearchInput
            query={query}
            onQueryChange={setQuery}
            results={results}
            activeIndex={activeIndex}
            onActiveIndexChange={setActiveIndex}
            onOpen={openSetting}
          />
          <nav
            aria-label={t("user_settings.tabs.navigation_label")}
            className="flex gap-1 overflow-x-auto md:min-h-0 md:flex-col md:overflow-y-auto"
          >
            {availableTabs.map((tab) => {
              const Icon = tab.icon;
              const selected = !searching && tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => selectTab(tab.id)}
                  aria-pressed={selected}
                  data-guide={`settings-tab-${tab.id}`}
                  className={`flex min-h-10 min-w-max items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 md:w-full ${
                    selected
                      ? "bg-base-300/70 text-base-content"
                      : "text-base-content/70 hover:bg-base-300/40 hover:text-base-content"
                  } ${
                    selected && highlightActiveTab
                      ? "ring-2 ring-accent ring-offset-2 ring-offset-base-200"
                      : ""
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t(tab.labelKey)}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <section
          key={searching ? "search" : `${activeTab}-${jump}`}
          ref={paneRef}
          aria-label={
            searching
              ? t("user_settings.search.results")
              : t(activeTabConfig.titleKey)
          }
          className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-base-100"
        >
          <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
            {searching ? (
              <SettingsSearchResults
                query={query}
                results={results}
                activeIndex={activeIndex}
                onActiveIndexChange={setActiveIndex}
                onOpen={openSetting}
                tabs={availableTabs}
              />
            ) : (
              <>
                <header className="border-b border-base-300 pb-4">
                  <h2 className="text-base font-semibold text-base-content">
                    {t(activeTabConfig.titleKey)}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-base-content/60">
                    {t(activeTabConfig.descriptionKey)}
                  </p>
                </header>
                <div className="pt-6">{renderTabContent()}</div>
              </>
            )}
          </div>
        </section>
      </div>
    </BaseModal>
  );
}
