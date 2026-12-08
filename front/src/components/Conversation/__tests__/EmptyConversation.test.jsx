import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const modal = vi.hoisted(() => ({ openModal: vi.fn() }));
vi.mock("../../../modals/ModalContext", () => ({ useModal: () => modal }));

import EmptyConversation from "../EmptyConversation";
import Motto from "../Motto";

describe("EmptyConversation", () => {
  it("invites a first question instead of repeating the header's logo", () => {
    const { container } = render(<EmptyConversation />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Start with a question." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ask a question, attach a file, or choose a model for the job."),
    ).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("Motto", () => {
  it("says where the history lives and offers no persona entry (the sidebar has it)", () => {
    render(<Motto />);

    expect(screen.getByText("Chat history is stored in this browser.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
