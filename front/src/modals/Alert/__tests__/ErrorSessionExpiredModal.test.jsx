import { fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const openModal = vi.fn();
vi.mock("../../ModalContext", () => ({ useModal: () => ({ openModal }) }));

const browserMode = vi.hoisted(() => ({ value: false }));
vi.mock("../../../apis/connection", () => ({
  isBrowserConnectionMode: () => browserMode.value,
}));

import ErrorSessionExpiredModal from "../ErrorSessionExpiredModal";

describe("ErrorSessionExpiredModal", () => {
  afterEach(() => {
    openModal.mockClear();
    browserMode.value = false;
  });

  it("just reloads in a normal deployment (no reconnect)", () => {
    render(<ErrorSessionExpiredModal isOpen />);
    // The browser-mode reconnect control is absent; the action is the reload button.
    expect(document.querySelector('[data-guide="session-reconnect"]')).toBeNull();
    expect(document.querySelector(".btn-accent")).not.toBeNull();
    expect(openModal).not.toHaveBeenCalled();
  });

  it("opens the connection form instead of looping in browser connection mode", () => {
    browserMode.value = true;
    render(<ErrorSessionExpiredModal isOpen />);
    const reconnect = document.querySelector('[data-guide="session-reconnect"]');
    expect(reconnect).not.toBeNull();
    fireEvent.click(reconnect);
    expect(openModal).toHaveBeenCalledWith("connectionSettings");
  });
});
