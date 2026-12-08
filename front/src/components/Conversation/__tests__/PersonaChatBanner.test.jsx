import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const brand = vi.hoisted(() => ({ banners: [] }));

vi.mock("../../../config/brandFeatures", () => ({
  brandPersonaBanners: () => brand.banners,
}));

import PersonaChatBanner from "../PersonaChatBanner";

const persona = {
  title: "Document Analyst",
  description: "Extracts and analyzes information from documents",
  category: "research",
};

const renderBanner = (props) =>
  render(
    <MemoryRouter>
      <PersonaChatBanner persona={persona} {...props} />
    </MemoryRouter>,
  );

beforeEach(() => {
  brand.banners = [];
});

describe("PersonaChatBanner", () => {
  it("shows a small chip with the persona name and keeps the details in a tooltip", () => {
    const { container } = renderBanner();

    const chip = screen.getByRole("button", {
      name: "Persona chat: Document Analyst",
    });
    expect(chip).toHaveTextContent("Document Analyst");
    expect(chip.className).toContain("rounded-full");
    expect(chip.className).toContain("text-xs");

    const tooltip = screen.getByRole("tooltip", { hidden: true });
    expect(tooltip).toHaveTextContent(
      "Extracts and analyzes information from documents",
    );
    expect(tooltip).toHaveTextContent("Category: research");
    expect(tooltip.className).toContain("dropdown-content");
    // No full-width card any more.
    expect(container.querySelector("[data-guide='persona-chip']").className)
      .not.toContain("shadow");
  });

  it("renders nothing without a title or description", () => {
    const { container } = renderBanner({ persona: { category: "x" } });
    expect(container).toBeEmptyDOMElement();
  });

  it("keeps the course link and the brand persona rows", () => {
    brand.banners = [({ persona: p }) => <p>ask row for {p.courseId}</p>];
    renderBanner({ persona: { ...persona, courseId: "c-1" } });

    expect(
      screen.getByRole("link", { name: "Open course" }),
    ).toHaveAttribute("href", "/course/c-1");
    expect(screen.getByText("ask row for c-1")).toBeInTheDocument();
  });
});
