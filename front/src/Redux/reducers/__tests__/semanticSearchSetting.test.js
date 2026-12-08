import { describe, expect, it } from "vitest";

import userSettingsReducer, {
  getDefaultUserSettings,
  importUserSettings,
  selectSemanticSearch,
  setSemanticSearch,
} from "../userSettingsReducer";
import { getMetaActionProposals } from "../../../utils/metaActions";

const read = (state) => selectSemanticSearch({ user_settings: state });

describe("semantic_search user setting", () => {
  it("is off by default and toggles", () => {
    let state = getDefaultUserSettings();
    expect(state.semantic_search).toBe(false);
    expect(read(state)).toBe(false);
    state = userSettingsReducer(state, setSemanticSearch(true));
    expect(read(state)).toBe(true);
  });

  it("imports only booleans", () => {
    let state = getDefaultUserSettings();
    state = userSettingsReducer(state, importUserSettings({ semantic_search: "yes" }));
    expect(read(state)).toBe(false);
    state = userSettingsReducer(state, importUserSettings({ semantic_search: true }));
    expect(read(state)).toBe(true);
    state = userSettingsReducer(state, importUserSettings({ semantic_search: 1 }));
    expect(read(state)).toBe(true);
    state = userSettingsReducer(state, importUserSettings({ semantic_search: false }));
    expect(read(state)).toBe(false);
  });

  it("treats a profile without the key as off", () => {
    expect(selectSemanticSearch({ user_settings: {} })).toBe(false);
  });

  it("can be proposed by the Meta chat with a boolean value only", () => {
    const valid = getMetaActionProposals(
      '[[SET_SETTING:{"key":"semantic_search","value":true}]]',
    );
    expect(valid).toEqual([
      expect.objectContaining({ type: "setting", key: "semantic_search", value: true }),
    ]);
    expect(
      getMetaActionProposals('[[SET_SETTING:{"key":"semantic_search","value":"on"}]]'),
    ).toEqual([]);
  });
});
