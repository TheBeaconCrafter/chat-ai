import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { describe, expect, it, vi } from "vitest";

import i18n from "../../../i18n";
import userSettingsReducer from "../../../Redux/reducers/userSettingsReducer";
import interfaceSettingsReducer from "../../../Redux/reducers/interfaceSettingsSlice";
import UserSettingsModal from "../UserSettingsModal";
import { SETTINGS_REGISTRY, searchSettings } from "../settingsRegistry";

vi.mock("../../ModalContext", () => ({
  useModal: () => ({ openModal: vi.fn() }),
}));
vi.mock("../../../hooks/useToast", () => ({
  useToast: () => ({ notifySuccess: vi.fn(), notifyError: vi.fn() }),
}));
vi.mock("../DefaultModelSelector", () => ({
  default: () => <div data-setting="default_model" />,
}));

const translators = [i18n.getFixedT("en"), i18n.getFixedT("de")];

const renderModal = (initialTab = "profile") => {
  const store = configureStore({
    reducer: {
      user_settings: userSettingsReducer,
      interface_settings: interfaceSettingsReducer,
    },
  });
  render(
    <Provider store={store}>
      <UserSettingsModal
        isOpen
        onClose={() => {}}
        userData={{ username: "user" }}
        modelsData={[]}
        localState={{ settings: {} }}
        initialTab={initialTab}
      />
    </Provider>,
  );
  return screen.getByRole("combobox", { name: "Search settings" });
};

describe("settings registry", () => {
  it("gives every entry a unique id and existing i18n keys in both languages", () => {
    const ids = SETTINGS_REGISTRY.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of SETTINGS_REGISTRY) {
      for (const key of [entry.labelKey, entry.descriptionKey].filter(Boolean)) {
        expect(i18n.exists(key, { lng: "en" }), key).toBe(true);
        expect(i18n.exists(key, { lng: "de" }), key).toBe(true);
      }
    }
  });

  it("matches labels and descriptions in either language", () => {
    const english = searchSettings("timestamps", { translators });
    expect(english[0].id).toBe("timestamps");

    // A German word finds the setting even when the UI is English.
    const german = searchSettings("zeitstempel", { translators });
    expect(german.map((entry) => entry.id)).toContain("timestamps");

    // Every word must match; description text counts too.
    expect(
      searchSettings("date time sent", { translators }).map((e) => e.id),
    ).toContain("timestamps");
    expect(searchSettings("qwertzuiop", { translators })).toEqual([]);
    expect(searchSettings("   ", { translators })).toEqual([]);
  });

  it("leaves out settings that are not available", () => {
    const results = searchSettings("timestamps", {
      translators,
      isAvailable: (entry) => entry.id !== "timestamps",
    });
    expect(results.map((entry) => entry.id)).not.toContain("timestamps");
  });
});

describe("settings search in the modal", () => {
  it("lists matching settings with their tab", () => {
    const input = renderModal();
    fireEvent.change(input, { target: { value: "timestamps" } });

    const list = screen.getByRole("listbox", { name: "Search results" });
    const option = within(list).getAllByRole("option")[0];
    expect(option).toHaveTextContent("Show message timestamps");
    expect(option).toHaveTextContent("Chat");
    expect(option).toHaveAttribute("aria-selected", "true");
  });

  it("opens the result's tab on Enter and highlights the setting", async () => {
    const input = renderModal("profile");
    fireEvent.change(input, { target: { value: "timestamps" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "Chat" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const panel = screen.getByRole("region", { name: "Chat preferences" });
    const row = panel.querySelector('[data-setting="timestamps"]');
    expect(row).not.toBeNull();
    await waitFor(() => expect(row).toHaveClass("ring-accent"));
  });

  it("moves through the results with the arrow keys", () => {
    const input = renderModal();
    fireEvent.change(input, { target: { value: "render" } });
    const options = within(
      screen.getByRole("listbox", { name: "Search results" }),
    ).getAllByRole("option");
    expect(options.length).toBeGreaterThan(1);

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(options[options.length - 1]).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("clears the query on Escape and shows an empty state for no match", () => {
    const input = renderModal();
    fireEvent.change(input, { target: { value: "qwertzuiop" } });
    expect(screen.getByText("No settings match “qwertzuiop”.")).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue("");
    expect(
      screen.queryByRole("listbox", { name: "Search results" }),
    ).not.toBeInTheDocument();
  });
});
