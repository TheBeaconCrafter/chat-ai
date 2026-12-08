import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  resolve(process.cwd(), "src/components/Sidebar/SidebarContent.tsx"),
  "utf8",
);

const metaRow = () => {
  const start = source.indexOf('isFeatureEnabled("meta_chat")');
  const anchor = source.indexOf('data-guide="meta-chat"', start);
  expect(start).toBeGreaterThan(-1);
  expect(anchor).toBeGreaterThan(start);
  return source.slice(start, source.indexOf("</Tooltip>", anchor));
};

describe("sidebar Help/Meta chat row", () => {
  it("is one of the navigation rows under New chat", () => {
    const row = metaRow();

    // The same quiet row as Search chats, so the two line up glyph for glyph.
    expect(row).toContain("${NAV_ROW_CLASS}");
    expect(source).toMatch(/data-guide="search-chats"[\s\S]*?className={NAV_ROW_CLASS}/);
  });

  it("sits in the block that starts with New chat", () => {
    const block = source.slice(
      source.indexOf('variant={"sidebar"}'),
      source.indexOf('data-guide="meta-chat"'),
    );

    expect(block).toContain('data-guide="search-chats"');
  });

  it("keeps its own mark and its active state", () => {
    const row = metaRow();

    expect(row).toContain("<ChattyLogo");
    expect(row).toContain('location.pathname === "/meta"');
    expect(row).toContain("bg-accent/10");
  });
});
