import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  pathname: "/chat/c1",
  activeWorkspaceId: null,
  links: [],
  create: vi.fn(async () => ({ id: "fresh", attached: false })),
}));

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useSelector: () => ({}),
}));
vi.mock("react-router", () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: mocks.pathname }),
}));
vi.mock("../../../hooks/useWindowSize", () => ({
  useWindowSize: () => ({ isMobile: false, isTablet: false, isDesktop: true, hasDockedSidebar: true }),
}));
vi.mock("../../../hooks/useActiveWorkspaceId", () => ({
  useActiveWorkspaceId: () => mocks.activeWorkspaceId,
}));
vi.mock("../../../db/workspaceDb", () => ({
  useChatWorkspaces: () => mocks.links,
}));
vi.mock("../../../utils/conversationUtils", () => ({
  getDefaultConversation: () => ({ title: "Untitled Chat" }),
}));
vi.mock("../../../workspace/newChat", async (importOriginal) => ({
  ...(await importOriginal()),
  createNewChatConversation: mocks.create,
}));
vi.mock("../SidebarRail", () => ({ default: () => null }));
vi.mock("../SidebarDrawer", () => ({ default: () => null }));
vi.mock("../SidebarPanel", () => ({ default: ({ children }) => children }));
vi.mock("../SidebarContent", () => ({
  default: ({ handleNewConversation }) => (
    <button type="button" onClick={() => handleNewConversation(null)}>
      New chat
    </button>
  ),
}));

import SidebarWrapper from "../SidebarWrapper";

const emptyChat = {
  id: "c1",
  hasFirstPrompt: false,
  messages: [
    { role: "system", content: [{ type: "text", text: "sys" }] },
    { role: "user", content: [{ type: "text", text: "" }] },
  ],
};

const clickNewChat = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "New chat" }));
  });
};

beforeEach(() => {
  mocks.navigate.mockClear();
  mocks.create.mockClear();
  mocks.pathname = "/chat/c1";
  mocks.activeWorkspaceId = null;
  mocks.links = [];
});

describe("SidebarWrapper new chat", () => {
  it("keeps the open empty chat and focuses the composer", async () => {
    const raf = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        cb(0);
        return 0;
      });
    const composer = document.createElement("textarea");
    composer.setAttribute("data-composer", "true");
    document.body.appendChild(composer);
    try {
      render(<SidebarWrapper localState={emptyChat} setLocalState={vi.fn()} />);
      await clickNewChat();

      expect(mocks.create).not.toHaveBeenCalled();
      expect(mocks.navigate).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(composer);
    } finally {
      composer.remove();
      raf.mockRestore();
    }
  });

  it("keeps an empty chat that is already in the selected workspace", async () => {
    mocks.activeWorkspaceId = "ws-1";
    mocks.links = [{ workspaceId: "ws-1", conversationId: "c1" }];
    render(<SidebarWrapper localState={emptyChat} setLocalState={vi.fn()} />);
    await clickNewChat();

    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("creates a chat when the open one already has a prompt", async () => {
    render(
      <SidebarWrapper
        localState={{ ...emptyChat, hasFirstPrompt: true }}
        setLocalState={vi.fn()}
      />,
    );
    await clickNewChat();

    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith("/chat/fresh", undefined);
  });

  it("creates an attached chat when the empty chat is outside the workspace", async () => {
    mocks.activeWorkspaceId = "ws-1";
    render(<SidebarWrapper localState={emptyChat} setLocalState={vi.fn()} />);
    await clickNewChat();

    expect(mocks.create).toHaveBeenCalledWith("ws-1", { title: "Untitled Chat" });
  });

  it("creates a chat when another page is open", async () => {
    mocks.pathname = "/workspace/ws-1";
    render(<SidebarWrapper localState={emptyChat} setLocalState={vi.fn()} />);
    await clickNewChat();

    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
});
