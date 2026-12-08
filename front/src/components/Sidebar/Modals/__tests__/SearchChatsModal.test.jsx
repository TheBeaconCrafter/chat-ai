import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import SearchChatsModal from "../SearchChatsModal";

const db = vi.hoisted(() => ({ conversations: [] }));
const router = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("../../../../db", () => ({
  useConversationList: () => db.conversations,
}));
vi.mock("react-router", () => ({
  useNavigate: () => router.navigate,
}));

beforeEach(() => {
  router.navigate.mockClear();
  db.conversations = [
    { id: "old", title: "Thesis outline", lastModified: 1 },
    { id: "new", title: "Grant proposal draft", lastModified: 3 },
    { id: "mid", title: "", lastModified: 2 },
  ];
});

const titles = () =>
  screen.getAllByRole("option").map((option) => option.textContent);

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
});
