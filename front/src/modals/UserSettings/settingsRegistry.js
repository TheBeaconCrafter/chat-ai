import { isChatFeedbackEnabled } from "../../apis/feedback";
import {
  hasBrandInstitute,
  isBrandExternalAllowed,
  isBrandLocked,
} from "../../config/brandPolicy";
import { brandConsentGate } from "../../config/consent";
import { isFeatureEnabled } from "../../config/deployment";
import { isBrowserConnectionMode } from "../../apis/connection.js";
import {
  isAgentsEnabled,
  isChoicesEnabled,
  isSyncEnabled,
  isToolsEnabled,
} from "../../utils/modules";

/**
 * The searchable settings of the User Profile Settings modal.
 *
 * One entry per setting: the tab (and, for Profile and Data, the section) it
 * lives in, the i18n keys of its label and description, optional `extraKeys`
 * whose text is searched as well (option labels), and an `available`
 * predicate for a setting that a deployment or brand can switch off. The row
 * itself carries `data-setting="<id>"`, which is where the search scrolls to.
 *
 * Add an entry whenever a tab gets a new setting; a missing entry is simply not
 * found, a wrong `id` is found but cannot be scrolled to.
 */

const P = "user_settings.chat_preferences";

export const SETTINGS_REGISTRY = [
  // Profile
  {
    id: "profile_user",
    tab: "profile",
    section: "user",
    labelKey: "user_settings.profile.sections.user",
    descriptionKey: "user_settings.tabs.profile.description",
  },
  {
    id: "connection",
    tab: "profile",
    section: "connection",
    labelKey: "user_settings.profile.sections.connection",
    descriptionKey: "connection.setup_intro",
    extraKeys: ["connection.kind_openai", "connection.kind_chatai", "connection.api_key"],
    available: () => isBrowserConnectionMode(),
  },
  {
    id: "institution",
    tab: "profile",
    section: "institution",
    labelKey: "user_settings.profile.sections.institution",
    available: ({ brand }) => hasBrandInstitute(brand),
  },
  {
    id: "feedback",
    tab: "profile",
    section: "feedback",
    labelKey: `${P}.feedback.label`,
    descriptionKey: `${P}.feedback.description`,
    available: () => isChatFeedbackEnabled(),
  },
  {
    id: "feedback_transcripts",
    tab: "profile",
    section: "feedback",
    labelKey: `${P}.feedback.transcript.label`,
    descriptionKey: `${P}.feedback.transcript.description`,
    available: () => isChatFeedbackEnabled(),
  },
  {
    id: "feedback_history",
    tab: "profile",
    section: "feedback",
    labelKey: "user_settings.profile.feedback.label",
    descriptionKey: "user_settings.profile.feedback.description",
    available: () => isChatFeedbackEnabled(),
  },
  {
    id: "consents",
    tab: "profile",
    section: "consents",
    labelKey: "user_settings.profile.sections.consents",
    available: ({ brand }) => Boolean(brandConsentGate(brand)),
  },

  // Usage
  {
    id: "usage_limits",
    tab: "usage",
    labelKey: "user_settings.usage.title",
    descriptionKey: "user_settings.usage.description",
  },
  {
    id: "sidebar_usage",
    tab: "usage",
    labelKey: "user_settings.sidebar_usage.label",
    descriptionKey: "user_settings.sidebar_usage.description",
  },

  // Chat
  {
    id: "default_model",
    tab: "chat",
    labelKey: "user_settings.default_model.title",
    descriptionKey: "user_settings.default_model.description",
    available: () => !isBrandLocked("model"),
  },
  {
    id: "send_key",
    tab: "chat",
    labelKey: `${P}.submission.label`,
    descriptionKey: `${P}.submission.options.enter.description`,
    extraKeys: [
      `${P}.submission.options.enter.label`,
      `${P}.submission.options.shift_enter.label`,
      `${P}.submission.options.shift_enter.description`,
    ],
  },
  {
    id: "suggestions",
    tab: "chat",
    labelKey: `${P}.suggestions.label`,
    descriptionKey: `${P}.suggestions.description`,
    available: () => isChoicesEnabled(),
  },
  {
    id: "title_once",
    tab: "chat",
    labelKey: `${P}.suggestions.title_once.label`,
    descriptionKey: `${P}.suggestions.title_once.description`,
    available: () => isChoicesEnabled(),
  },
  {
    id: "summaries",
    tab: "chat",
    labelKey: `${P}.summaries.label`,
    descriptionKey: `${P}.summaries.description`,
  },
  {
    id: "semantic_search",
    tab: "chat",
    labelKey: "semantic_search.setting_label",
    descriptionKey: "semantic_search.setting_description",
  },
  {
    id: "timestamps",
    tab: "chat",
    labelKey: `${P}.messages.timestamps.label`,
    descriptionKey: `${P}.messages.timestamps.description`,
  },
  {
    id: "quiet_disclaimers",
    tab: "chat",
    labelKey: `${P}.messages.quiet_disclaimers.label`,
    descriptionKey: `${P}.messages.quiet_disclaimers.description`,
  },
  {
    id: "document_conversion",
    tab: "chat",
    labelKey: `${P}.document_conversion.label`,
    descriptionKey: `${P}.document_conversion.options.choice.description`,
    extraKeys: [
      `${P}.document_conversion.options.server.label`,
      `${P}.document_conversion.options.browser.label`,
    ],
  },
  {
    id: "timeout",
    tab: "chat",
    labelKey: "user_settings.timeout.title",
    descriptionKey: "user_settings.timeout.description",
  },

  // Advanced
  {
    id: "advanced_mode",
    tab: "advanced",
    labelKey: `${P}.sidebar.advanced.label`,
    descriptionKey: `${P}.sidebar.advanced.description`,
    available: () => isAgentsEnabled() || isFeatureEnabled("mcp_servers"),
  },
  {
    id: "mcp_tool_policy",
    tab: "advanced",
    labelKey: `${P}.mcp_tools.label`,
    descriptionKey: `${P}.mcp_tools.note`,
    available: () => isToolsEnabled() && isFeatureEnabled("mcp_servers"),
  },
  {
    id: "reasoning_streaming",
    tab: "advanced",
    labelKey: `${P}.reasoning_streaming.label`,
    descriptionKey: `${P}.reasoning_streaming.description`,
  },
  ...["typst", "latex", "graphviz", "vega", "chartjs"].map((key) => ({
    id: `render_${key}`,
    tab: "advanced",
    labelKey: `${P}.${key}.label`,
    descriptionKey: `${P}.${key}.description`,
    extraKeys: [`${P}.rendering.label`],
  })),
  {
    id: "html_render",
    tab: "advanced",
    labelKey: `${P}.html_render.label`,
    descriptionKey: `${P}.html_render.options.render.description`,
  },
  {
    id: "html_external",
    tab: "advanced",
    labelKey: `${P}.html_render.external_references.label`,
    descriptionKey: `${P}.html_render.external_references.description`,
    available: () => isBrandExternalAllowed("external_references"),
  },
  {
    id: "html_sanitization",
    tab: "advanced",
    labelKey: `${P}.html_render.sanitization.label`,
    descriptionKey: `${P}.html_render.sanitization.options.strict.description`,
  },

  // Memories (the tab disappears with the feature)
  {
    id: "memory_mode",
    tab: "memories",
    labelKey: `${P}.memory.label`,
    descriptionKey: `${P}.memory.description`,
  },
  {
    id: "memories_list",
    tab: "memories",
    labelKey: "user_settings.memory.title",
    descriptionKey: "user_settings.tabs.memories.description",
  },

  // Encryption (the tab disappears with the feature)
  {
    id: "encryption",
    tab: "encryption",
    labelKey: "user_settings.tabs.encryption.title",
    descriptionKey: "user_settings.tabs.encryption.description",
  },

  // Data
  {
    id: "data_import",
    tab: "data",
    section: "manage",
    labelKey: "user_settings.import_data_button",
    descriptionKey: "user_settings.data.description",
  },
  {
    id: "data_export",
    tab: "data",
    section: "manage",
    labelKey: "user_settings.export_data_button",
    descriptionKey: "user_settings.data.description",
  },
  {
    id: "data_clear",
    tab: "data",
    section: "manage",
    labelKey: "user_settings.clear_data_button",
    descriptionKey: "user_settings.data.description",
  },
  {
    id: "backup",
    tab: "data",
    section: "backup",
    labelKey: "user_settings.data.backup.title",
    descriptionKey: "user_settings.data.backup.description",
  },
  {
    id: "sync",
    tab: "data",
    section: "sync",
    labelKey: "user_settings.data.sync.title",
    descriptionKey: "user_settings.data.sync.description",
    available: () => isSyncEnabled(),
  },
];

const fold = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Filters the registry by `query`. Every word of the query must appear in the
 * entry's label, description, extra text or tab label, in any of the given
 * translators (the UI language plus English and German), so a German user who
 * types an English term still finds the setting. Label matches rank first.
 *
 * @param {string} query
 * @param {object} options
 * @param {Function[]} options.translators  `t` functions; the first one is the
 *   UI language and also produces the shown label.
 * @param {(entry) => boolean} [options.isAvailable]
 * @param {(tab: string) => string} [options.tabLabelKey]
 */
export function searchSettings(
  query,
  { translators, isAvailable = () => true, tabLabelKey = () => null },
) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const results = [];
  SETTINGS_REGISTRY.forEach((entry, order) => {
    if (!isAvailable(entry)) return;
    const labels = [];
    const rest = [];
    for (const t of translators) {
      labels.push(fold(t(entry.labelKey)));
      if (entry.descriptionKey) rest.push(fold(t(entry.descriptionKey)));
      for (const key of entry.extraKeys ?? []) rest.push(fold(t(key)));
      const tabKey = tabLabelKey(entry.tab);
      if (tabKey) rest.push(fold(t(tabKey)));
    }
    const labelText = labels.join(" \n ");
    const haystack = `${labelText} \n ${rest.join(" \n ")}`;
    if (!words.every((word) => haystack.includes(word))) return;
    const inLabel = words.every((word) => labelText.includes(word));
    const startsLabel = labels.some((label) => label.startsWith(words[0]));
    results.push({
      entry,
      rank: (startsLabel ? 0 : inLabel ? 1 : 2) * 1000 + order,
    });
  });

  return results.sort((a, b) => a.rank - b.rank).map(({ entry }) => entry);
}
