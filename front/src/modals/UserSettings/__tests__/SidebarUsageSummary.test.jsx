import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import SidebarUsageSummary from "../SidebarUsageSummary";

const splitData = {
  external: {
    limits: {
      user: { monthly_usage: 1, monthly_limit: 100 },
      org: { monthly_usage_percent: 0.05 },
    },
  },
  internal: {
    limits: { user: { monthly_usage: 2, monthly_limit: 100 } },
  },
};

const flatData = {
  limits: {
    user: { monthly_usage: 3.5, monthly_limit: 100 },
    org: { monthly_usage_percent: 0.25 },
  },
};

describe("SidebarUsageSummary", () => {
  it("keeps one compact figure per scope when the account is split", () => {
    render(<SidebarUsageSummary data={splitData} />);

    expect(screen.getByText("Usage")).toBeInTheDocument();
    expect(screen.getByText("External")).toBeInTheDocument();
    expect(screen.getByText("Internal")).toBeInTheDocument();
    expect(screen.getByText("1 / 100€")).toBeInTheDocument();
    expect(screen.getByText("2 / 100€")).toBeInTheDocument();
  });

  it("shows the Usage tab figures when there is no internal/external split", () => {
    render(<SidebarUsageSummary data={flatData} onOpenUsage={vi.fn()} />);

    expect(screen.getByText("Usage")).toBeInTheDocument();
    expect(screen.getByText("Personal monthly")).toBeInTheDocument();
    expect(screen.getByText("3.5 / 100€")).toBeInTheDocument();
  });

  it("sends the details to the Usage settings tab instead of unfolding them", () => {
    const onOpenUsage = vi.fn();
    render(<SidebarUsageSummary data={flatData} onOpenUsage={onOpenUsage} />);

    expect(screen.queryByRole("button", { name: "Show details" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Usage" }));
    expect(onOpenUsage).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("3.5 / 100€"));
    expect(onOpenUsage).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Organization")).toBeNull();
  });

  it("still unfolds in place where no Usage tab is wired up", () => {
    const { container } = render(<SidebarUsageSummary data={flatData} />);
    const chevron = () => container.querySelector("svg");

    expect(chevron()).toHaveClass("rotate-180");
    fireEvent.click(screen.getByRole("button", { name: "Usage" }));
    expect(chevron()).not.toHaveClass("rotate-180");
    expect(screen.getByText("Organization")).toBeInTheDocument();
  });

  it("does not underline the card title on hover", () => {
    render(<SidebarUsageSummary data={flatData} />);

    const title = screen.getByRole("button", { name: "Usage" });
    expect(title.className).not.toContain("hover:underline");
  });

  it("stays out of the sidebar when the account reports no figures at all", () => {
    const { container } = render(<SidebarUsageSummary data={{}} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("sits on the sidebar itself and only tints on hover when it links out", () => {
    const { container } = render(
      <SidebarUsageSummary data={flatData} onOpenUsage={vi.fn()} />,
    );
    const card = container.firstElementChild;

    expect(card.className).toContain("hover:bg-base-300/50");
    expect(card.className).not.toMatch(/(^|\s)bg-base-200/);
  });
});
