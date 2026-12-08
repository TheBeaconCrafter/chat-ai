import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import i18n from "../../../i18n";
import { getBrandProfile } from "../../../config/brands";

const currentBrand = { current: getBrandProfile("chat-ai") };
vi.mock("../../../config/BrandProvider", () => ({
  useBrand: () => ({ brand: currentBrand.current }),
}));
const arcanas = { enabled: true };
vi.mock("../../../utils/modules", () => ({
  isArcanasEnabled: () => arcanas.enabled,
}));

import AiServicesMenu from "../AiServicesMenu";

describe("AiServicesMenu", () => {
  it("lists the services as named rows that open in a new tab", async () => {
    await i18n.changeLanguage("en");
    render(<AiServicesMenu compact />);

    fireEvent.click(screen.getByRole("button", { name: "Open AI services menu" }));
    expect(await screen.findByText("AI services")).toBeInTheDocument();
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      expect.stringContaining("Image AI"),
      expect.stringContaining("Voice AI"),
      expect.stringContaining("RAG Manager"),
    ]);
    links.forEach((link) => expect(link).toHaveAttribute("target", "_blank"));
  });

  it("drops the RAG Manager while Arcanas are switched off", async () => {
    arcanas.enabled = false;
    render(<AiServicesMenu compact />);
    fireEvent.click(screen.getByRole("button", { name: /AI services/i }));
    await screen.findByText("Image AI");
    expect(screen.queryByText("RAG Manager")).not.toBeInTheDocument();
    arcanas.enabled = true;
  });
});
