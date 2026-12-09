import { describe, expect, it } from "vitest";

import userSettingsReducer, {
  getDefaultUserSettings,
  importUserSettings,
  setDefaultModel,
  setRememberedTools,
} from "../userSettingsReducer";
import { getDefaultSettings } from "../../../utils/conversationUtils";

describe("remembered chat defaults", () => {
  it("starts with nothing remembered, so the deployment defaults apply", () => {
    const state = getDefaultUserSettings();
    expect(state.tools).toBeNull();
    expect(state.enable_tools).toBeNull();
    const settings = getDefaultSettings(state);
    expect(settings.tools.web_search).toBe(false);
    expect(settings.enable_tools).toBe(false);
  });

  it("starts a new chat with the last chosen model and tool switches", () => {
    let state = getDefaultUserSettings();
    state = userSettingsReducer(state, setDefaultModel({ id: "qwen3-30b", name: "Qwen 3 30B" }));
    state = userSettingsReducer(
      state,
      setRememberedTools({ tools: { web_search: true, create_docx: false }, enable_tools: true }),
    );
    // A later change adds to the remembered switches instead of replacing them.
    state = userSettingsReducer(state, setRememberedTools({ tools: { image_generation: false } }));

    const settings = getDefaultSettings(state);
    expect(settings.model.id).toBe("qwen3-30b");
    expect(settings.enable_tools).toBe(true);
    expect(settings.tools.web_search).toBe(true);
    expect(settings.tools.create_docx).toBe(false);
    expect(settings.tools.image_generation).toBe(false);
    // Switches never touched keep their defaults.
    expect(settings.tools.browser_storage).toBe(true);
  });

  it("keeps only boolean switches, also on import", () => {
    let state = getDefaultUserSettings();
    state = userSettingsReducer(
      state,
      setRememberedTools({ tools: { web_search: "yes", mcp: true }, enable_tools: "on" }),
    );
    expect(state.tools).toEqual({ mcp: true });
    expect(state.enable_tools).toBeNull();

    state = userSettingsReducer(
      state,
      importUserSettings({ tools: { arcana: false, evil: { nested: true } }, enable_tools: false }),
    );
    expect(state.tools).toEqual({ arcana: false });
    expect(state.enable_tools).toBe(false);
  });
});
