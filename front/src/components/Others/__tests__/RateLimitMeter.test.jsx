import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import i18n from "i18next";
import RateLimitMeter from "../RateLimitMeter";
import { recordRateLimits, resetRateLimits } from "../../../utils/rateLimits";

describe("RateLimitMeter", () => {
  beforeAll(() => i18n.changeLanguage("en"));
  beforeEach(() => resetRateLimits());

  it("renders nothing before a response reported limits", () => {
    const { container } = render(<RateLimitMeter />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows only the windows that were seen", () => {
    render(<RateLimitMeter />);
    act(() => {
      recordRateLimits(
        new Headers({
          "x-ratelimit-limit-minute": "60",
          "x-ratelimit-remaining-minute": "58",
          "x-ratelimit-limit-day": "1000",
          "x-ratelimit-remaining-day": "940",
        }),
        200
      );
    });
    expect(screen.getByText("This minute")).toBeInTheDocument();
    expect(screen.getByText("58 / 60")).toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("940 / 1000")).toBeInTheDocument();
    expect(screen.queryByText("This hour")).not.toBeInTheDocument();
    expect(screen.getAllByRole("progressbar")).toHaveLength(2);
  });
});
