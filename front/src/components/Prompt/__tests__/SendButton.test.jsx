import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SendButton from "../SendButton";

const handleSend = vi.fn();
vi.mock("../../../hooks/useSendMessage", () => ({
  useSendMessage: () => vi.fn(),
}));
vi.mock("../../../hooks/useSendWithEnter", () => ({
  useSendWithEnter: () => true,
}));
vi.mock("../../../hooks/useToast", () => ({
  useToast: () => ({ notifySuccess: vi.fn(), notifyError: vi.fn() }),
}));

const makeState = (settings) => ({
  settings: {
    model: { name: "Internal", input: [] },
    tools: {},
    ...settings,
  },
  messages: [
    { role: "user", content: [{ type: "text", text: "hello" }] },
  ],
});

describe("SendButton", () => {
  it("shows the safe tone and sends on click", () => {
    const { container } = render(
      <SendButton
        localState={makeState({})}
        setLocalState={vi.fn()}
        handleSend={handleSend}
        prompt="hello"
      />,
    );
    const icon = container.querySelector('[data-guide="send"]');
    expect(icon).toHaveClass("bg-accent");
    fireEvent.click(icon);
    expect(handleSend).toHaveBeenCalled();
  });

  it("stays blue even with MCP enabled (the triangle marks the risk)", () => {
    const { container } = render(
      <SendButton
        localState={makeState({ tools: { mcp: true } })}
        setLocalState={vi.fn()}
        handleSend={vi.fn()}
        prompt="hello"
      />,
    );
    const btn = container.querySelector('[data-guide="send"]');
    expect(btn).toHaveClass("bg-accent");
    expect(btn).not.toHaveClass("bg-warning");
  });

  it("stays in place but does nothing while the prompt is empty", () => {
    const onSend = vi.fn();
    const { container } = render(
      <SendButton
        localState={makeState({})}
        setLocalState={vi.fn()}
        handleSend={onSend}
        prompt=""
      />,
    );
    const button = container.querySelector('[data-guide="send"]');
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveClass("bg-accent/15");
    fireEvent.click(button);
    expect(onSend).not.toHaveBeenCalled();
  });
});
