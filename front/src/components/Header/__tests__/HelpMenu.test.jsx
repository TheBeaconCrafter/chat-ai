import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import i18n from "../../../i18n";
import { getBrandProfile } from "../../../config/brands";

const currentBrand = { current: getBrandProfile("chat-ai") };
vi.mock("../../../config/BrandProvider", () => ({
  useBrand: () => ({ brand: currentBrand.current }),
}));

import HelpMenu from "../HelpMenu";

describe("HelpMenu", () => {
  it("lists docs first, then the legal pages that left the footer bar", async () => {
    await i18n.changeLanguage("en");
    render(
      <MemoryRouter>
        <HelpMenu />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /help/i }));
    const links = await screen.findAllByRole("link");
    const labels = links.map((link) => link.textContent);
    expect(labels[0]).toBe("Docs");
    expect(labels).toEqual(
      expect.arrayContaining(["Imprint", "Data Privacy (ChatAI)", "Terms of Use"]),
    );
  });
});
