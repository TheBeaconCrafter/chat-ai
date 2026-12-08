import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import SearchChatsModal from "../SearchChatsModal";

const db = vi.hoisted(() => ({ conversations: [], messageHits: [] }));
const semantic = vi.hoisted(() => ({ enabled: false, hits: [] }));
const router = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("../../../../db", () => ({
  useConversationList: () => db.conversations,
  searchMessages: () => Promise.resolve(db.messageHits),
}));
vi.mock("../../../../hooks/useSemanticSearch", () => ({
  useSemanticSearchEnabled: () => semantic.enabled,
  useSemanticHits: () => ({ hits: semantic.hits, loading: false }),
}));
vi.mock("react-router", () => ({
  useNavigate: () => router.navigate,
}));

beforeEach(() => {
  router.navigate.mockClear();
  db.messageHits = [];
  semantic.enabled = false;
  semantic.hits = [];
  db.conversations = [
    { id: "old", title: "Thesis outline", lastModified: 1 },
    { id: "new", title: "Grant proposal draft", lastModified: 3 },
    { id: "mid", title: "", lastModified: 2 },
  ];
});

const titles = () =>
  screen
    .getAllByRole("option")
    .filter((option) => option.closest("[data-guide]") === null)
    .map((option) => option.textContent);

describe("SearchChatsModal", () => {
  it("lists the newest chats first before anything is typed", () => {
    render(<SearchChatsModal isOpen onClose={vi.fn()} />);

    expect(titles()).toEqual([
      "Grant proposal draft",
      "Untitled Chat",
      "Thesis outline",
    ]);
    expect(
      screen.getByText("Only the current browser's history is searched."),
    ).toBeInTheDocument();
  });

  it("narrows the list by title, ignoring case", () => {
    render(<SearchChatsModal isOpen onClose={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText("Search conversations…"), {
      target: { value: "THESIS" },
    });

    expect(titles()).toEqual(["Thesis outline"]);
  });

  it("says so when nothing matches", () => {
    render(<SearchChatsModal isOpen onClose={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText("Search conversations…"), {
      target: { value: "budget" },
    });

    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByText('No chats match "budget".')).toBeInTheDocument();
  });

  it("opens a chat and closes the dialog", () => {
    const onClose = vi.fn();
    render(<SearchChatsModal isOpen onClose={onClose} currentId="old" />);

    fireEvent.click(screen.getByRole("option", { name: "Grant proposal draft" }));

    expect(onClose).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith("/chat/new", {
      state: { openWorkspacePanel: true },
    });
  });

  it("opens the first match on Enter and keeps the tour hook on the input", () => {
    render(<SearchChatsModal isOpen onClose={vi.fn()} />);
    const input = screen.getByPlaceholderText("Search conversations…");

    expect(input).toHaveAttribute("data-guide", "search-input");
    fireEvent.change(input, { target: { value: "grant" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(router.navigate).toHaveBeenCalledWith("/chat/new", {
      state: { openWorkspacePanel: true },
    });
  });

  it("moves the active row with the arrow keys and opens it on Enter", () => {
    render(<SearchChatsModal isOpen onClose={vi.fn()} />);
    const input = screen.getByPlaceholderText("Search conversations…");
    const options = screen.getAllByRole("option");

    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(input).toHaveAttribute("aria-activedescendant", options[0].id);
    expect(options[0].className).toContain("bg-base-200");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", options[2].id);
    expect(options[2]).toHaveAttribute("aria-selected", "true");
    expect(options[0]).toHaveAttribute("aria-selected", "false");

    // Wraps past the last row back to the first, and up again to the last.
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", options[0].id);
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input).toHaveAttribute("aria-activedescendant", options[2].id);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(router.navigate).toHaveBeenCalledWith("/chat/old", {
      state: { openWorkspacePanel: true },
    });
  });

  it("follows the mouse and restarts at the first result after typing", () => {
    render(<SearchChatsModal isOpen onClose={vi.fn()} />);
    const input = screen.getByPlaceholderText("Search conversations…");

    fireEvent.mouseMove(screen.getByRole("option", { name: "Thesis outline" }));
    expect(
      screen.getByRole("option", { name: "Thesis outline" }),
    ).toHaveAttribute("aria-selected", "true");

    fireEvent.change(input, { target: { value: "t" } });
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(input).toHaveAttribute("aria-activedescendant", options[0].id);
  });

  it("walks from chat titles into message and related hits", async () => {
    vi.useFakeTimers();
    try {
      db.messageHits = [
        {
          messageId: "m1",
          conversationId: "old",
          conversationTitle: "Thesis outline",
          role: "user",
          snippet: "grant budget",
        },
      ];
      semantic.enabled = true;
      semantic.hits = [
        {
          messageId: "m2",
          conversationId: "mid",
          conversationTitle: "",
          role: "assistant",
          snippet: "funding plan",
        },
      ];
      render(<SearchChatsModal isOpen onClose={vi.fn()} />);
      const input = screen.getByPlaceholderText("Search conversations…");
      fireEvent.change(input, { target: { value: "grant" } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });

      const options = screen.getAllByRole("option");
      expect(options).toHaveLength(3);
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "ArrowDown" });
      expect(input).toHaveAttribute("aria-activedescendant", options[2].id);
      expect(options[2].closest("[data-guide]")).toHaveAttribute(
        "data-guide",
        "search-related-results",
      );

      fireEvent.keyDown(input, { key: "Enter" });
      expect(router.navigate).toHaveBeenCalledWith("/chat/mid?message=m2");
    } finally {
      vi.useRealTimers();
    }
  });
});
