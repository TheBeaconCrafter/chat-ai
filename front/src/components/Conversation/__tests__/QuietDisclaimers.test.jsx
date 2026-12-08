import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { configureStore } from "@reduxjs/toolkit";
import interfaceSettingsReducer from "../../../Redux/reducers/interfaceSettingsSlice";
import userSettingsReducer from "../../../Redux/reducers/userSettingsReducer";
import HallucinationWarning from "../HallucinationWarning";
import { ModalProvider, useModal } from "../../../modals/ModalContext";

function makeStore(quiet) {
  const store = configureStore({
    reducer: {
      interface_settings: interfaceSettingsReducer,
      user_settings: userSettingsReducer,
    },
  });
  store.dispatch({
    type: "user_settings/setQuietDisclaimers",
    payload: quiet,
  });
  return store;
}

function renderWith(store, ui) {
  return render(
    <Provider store={store}>
      <MemoryRouter>{ui}</MemoryRouter>
    </Provider>,
  );
}

describe("quiet notices", () => {
  it("shows the hallucination banner by default", () => {
    renderWith(makeStore(false), <HallucinationWarning />);
    expect(screen.getByText(/Hallucination/i)).toBeInTheDocument();
  });

  it("hides the hallucination banner when quiet notices are on", () => {
    const { container } = renderWith(makeStore(true), <HallucinationWarning />);
    expect(container).toBeEmptyDOMElement();
  });

  function Probe({ warningKey, onConfirm }) {
    const { confirmAction } = useModal();
    return (
      <button
        type="button"
        onClick={() =>
          confirmAction({ warningKey, messageKey: "alert.fork_confirm" }, onConfirm)
        }
      >
        go
      </button>
    );
  }

  it("skips the non-destructive fork confirmation but keeps destructive ones", () => {
    const store = makeStore(true);
    const onFork = vi.fn();
    const onClear = vi.fn();
    renderWith(
      store,
      <ModalProvider>
        <Probe warningKey="warn_fork" onConfirm={onFork} />
        <Probe warningKey="warn_clear_history" onConfirm={onClear} />
      </ModalProvider>,
    );
    const [fork, clear] = screen.getAllByRole("button", { name: "go" });
    fork.click();
    expect(onFork).toHaveBeenCalledTimes(1);
    clear.click();
    expect(onClear).not.toHaveBeenCalled();
  });
});
