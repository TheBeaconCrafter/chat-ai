import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-redux", () => ({
  useSelector: () => false,
}));
vi.mock("react-router", () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));
vi.mock("../../../modals/ModalContext", () => ({
  useModal: () => ({ confirmAction: vi.fn() }),
}));
vi.mock("../../../db", () => ({
  deleteConversation: vi.fn(),
}));
vi.mock("../../Prompt/Prompt", () => ({
  default: () => <div data-testid="prompt" />,
}));
vi.mock("../HallucinationWarning", () => ({
  default: () => <div data-testid="hallucination-warning" />,
}));
vi.mock("../MessageUser/MessageUser", () => ({
  default: () => <div data-testid="message-user" />,
}));
vi.mock("../MessageAssistant/MessageAssistant", () => ({
  default: () => <div data-testid="message-assistant" />,
}));

import Conversation from "../Conversation";

const FLOATING_CLUSTER_CLASSES = [
  "absolute",
  "bottom-3",
  "right-5",
  "md:right-3",
  "z-10",
  "flex",
  "flex-col",
  "items-center",
  "gap-2",
];

const longLocalState = {
  id: "chat-1",
  messages: [
    { id: "system", role: "system", content: [] },
    { id: "user", role: "user", content: [] },
    { id: "assistant", role: "assistant", content: [] },
    { id: "user-2", role: "user", content: [] },
  ],
};

const shortLocalState = {
  id: "chat-1",
  messages: [
    { id: "system", role: "system", content: [] },
    { id: "user", role: "user", content: [] },
    { id: "assistant", role: "assistant", content: [] },
  ],
};

const renderConversation = (props = {}) =>
  render(
    <Conversation
      localState={longLocalState}
      setLocalState={vi.fn()}
      modelsData={{}}
      userData={{}}
      {...props}
    />,
  );

const getFloatingCluster = () => {
  const cluster = document.querySelector(".absolute.bottom-3.right-5");
  expect(cluster).not.toBeNull();
  return cluster;
};

describe("Conversation top and floating actions", () => {
  it("puts the close control in the chat's title row, above the notice", () => {
    const { container } = renderConversation({
      localState: { ...longLocalState, title: "Grant proposal" },
    });

    const closeButtons = screen.getAllByRole("button", { name: "Close chat" });
    expect(closeButtons).toHaveLength(1);
    const closeButton = closeButtons[0];
    expect(closeButton).toHaveAttribute("data-guide", "close-chat");
    expect(closeButton).toHaveClass("btn", "btn-ghost", "btn-square");
    expect(closeButton.className).not.toMatch(/(^|\s)(absolute|fixed)(\s|$)/);

    const title = screen.getByRole("heading", { level: 1, name: "Grant proposal" });
    // The heading shares a column with the usage line; the row holds both.
    const titleRow = title.parentElement.parentElement;
    expect(titleRow).toContainElement(closeButton);

    // The title row scrolls with the messages and comes before the notice.
    const messageList = container.querySelector(".overflow-y-auto");
    expect(messageList).not.toBeNull();
    const column = messageList.firstElementChild;
    expect(column.firstElementChild).toBe(titleRow);
    expect(titleRow.nextElementSibling).toBe(
      screen.getByTestId("hallucination-warning"),
    );

    const cluster = getFloatingCluster();
    expect(cluster).not.toContainElement(closeButton);
  });

  it("names an untitled chat in the title row", () => {
    renderConversation();

    expect(
      screen.getByRole("heading", { level: 1, name: "Untitled Chat" }),
    ).toBeInTheDocument();
  });

  it("keeps undo floating in the bottom-right cluster", () => {
    renderConversation();

    const closeButton = screen.getByRole("button", { name: "Close chat" });
    const cluster = getFloatingCluster();
    for (const className of FLOATING_CLUSTER_CLASSES) {
      expect(cluster).toHaveClass(className);
    }

    const buttons = within(cluster).getAllByRole("button");
    expect(buttons).toHaveLength(1);
    const undoButton = buttons[0];
    expect(undoButton).not.toBe(closeButton);
    expect(undoButton).toHaveClass("btn", "btn-circle", "shadow-lg");
    expect(undoButton.querySelector("svg")).toBeInTheDocument();
  });

  it("keeps the floating cluster empty when the conversation is too short to undo", () => {
    renderConversation({ localState: shortLocalState });

    expect(
      screen.getByRole("button", { name: "Close chat" }),
    ).toBeInTheDocument();
    expect(within(getFloatingCluster()).queryAllByRole("button")).toHaveLength(
      0,
    );
  });

  it("renders no close control when hideCloseButton is set", () => {
    renderConversation({ hideCloseButton: true });

    expect(
      screen.queryByRole("button", { name: "Close chat" }),
    ).not.toBeInTheDocument();
    expect(within(getFloatingCluster()).getAllByRole("button")).toHaveLength(1);
  });
});
