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
  it("says where the history lives and opens the persona dialog", () => {
    modal.openModal.mockClear();
    render(<Motto topicId="topic-1" />);

    expect(screen.getByText("Chat history is stored in this browser.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /chat with a persona/i }));
    expect(modal.openModal).toHaveBeenCalledWith("importPersona", { topicId: "topic-1" });
  });

  it("leaves the persona entry out where it does not apply", () => {
    render(<Motto showPersona={false} />);

    expect(screen.queryByRole("button")).toBeNull();
  });
});
