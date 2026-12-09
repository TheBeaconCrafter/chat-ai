import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ExtensionInstallCard, {
  EXTENSION_ZIP_URL,
  browserExtensionsPage,
} from "../ExtensionInstallCard";

describe("ExtensionInstallCard", () => {
  it("names the extensions page of the current browser", () => {
    expect(browserExtensionsPage("Mozilla/5.0 Chrome/131.0 Safari/537.36")).toBe("chrome://extensions");
    expect(browserExtensionsPage("Mozilla/5.0 Chrome/131.0 Safari/537.36 Edg/131.0")).toBe("edge://extensions");
    expect(browserExtensionsPage("Mozilla/5.0 Gecko/20100101 Firefox/133.0")).toBe(
      "about:debugging#/runtime/this-firefox",
    );
  });

  it("offers the extension as a direct download", () => {
    const { container } = render(<ExtensionInstallCard />);
    const link = container.querySelector('[data-guide="connection-ext-download"]');
    expect(link.getAttribute("href")).toBe(EXTENSION_ZIP_URL);
    expect(link.hasAttribute("download")).toBe(true);
  });
});
