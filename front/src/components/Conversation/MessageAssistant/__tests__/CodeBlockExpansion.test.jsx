import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

let settings = {};
vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({ user_settings: settings, interface_settings: {} }),
}));

import Code from "../Code";
import MarkdownRenderer from "../MarkdownRenderer";
import { MessageStreamingContext } from "../messageStreamingContext";

const LONG_CODE = Array.from({ length: 15 }, (_, i) => `line ${i + 1}`).join("\n");

const toggleOf = (container) => container.querySelector("button[aria-expanded]");

const withStreaming = (streaming, node) => (
  <MessageStreamingContext.Provider value={streaming}>{node}</MessageStreamingContext.Provider>
);

describe("Code block expansion", () => {
  it("collapses a long block by default", () => {
    const { container } = render(<Code language="js">{LONG_CODE}</Code>);
    expect(toggleOf(container)).toHaveAttribute("aria-expanded", "false");
  });

  it("shows a long block expanded while the message streams", () => {
    const { container } = render(withStreaming(true, <Code language="js">{LONG_CODE}</Code>));
    expect(toggleOf(container)).toHaveAttribute("aria-expanded", "true");
  });

  it("stays expanded after streaming and keeps the user toggle working", () => {
    const { container, rerender } = render(
      withStreaming(true, <Code language="js">{LONG_CODE}</Code>),
    );
    rerender(withStreaming(false, <Code language="js">{LONG_CODE}</Code>));
    expect(toggleOf(container)).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(toggleOf(container));
    expect(toggleOf(container)).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggleOf(container));
    expect(toggleOf(container)).toHaveAttribute("aria-expanded", "true");
  });

  it("starts expanded with defaultOpen", () => {
    const { container } = render(
      <Code language="js" defaultOpen>
        {LONG_CODE}
      </Code>,
    );
    expect(toggleOf(container)).toHaveAttribute("aria-expanded", "true");
  });
});

describe("HTML block Show code", () => {
  it("switches from the rendered preview to an expanded code block", () => {
    settings = { html_render_mode: "render", html_sanitization: "strict" };
    const html = Array.from({ length: 12 }, (_, i) => `<p>row ${i}</p>`).join("\n");
    const { container } = render(
      <MarkdownRenderer isLoading={false}>{`\`\`\`html\n${html}\n\`\`\``}</MarkdownRenderer>,
    );
    const frame = container.querySelector("iframe");
    expect(frame).not.toBeNull();
    expect(frame.className).toContain("border-base-300");

    fireEvent.click(screen.getByRole("button", { pressed: true }));

    expect(container.querySelector("iframe")).toBeNull();
    expect(toggleOf(container)).toHaveAttribute("aria-expanded", "true");
  });
});
