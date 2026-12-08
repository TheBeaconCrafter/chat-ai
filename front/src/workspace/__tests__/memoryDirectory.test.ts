import { afterEach, describe, expect, it, vi } from "vitest";
import { HandleFs } from "../../agent/vfs";
import { chatStorageDir, chatStorageSize, deleteChatStorage } from "../chatStorage";
import { hasOpfs, resetMemoryStorageRoot, storageRoot } from "../memoryDirectory";

// An insecure page (plain http on a LAN IP) has no navigator.storage at all.
function withoutStorage() {
  vi.stubGlobal("navigator", { ...navigator, storage: undefined });
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetMemoryStorageRoot();
});

describe("in-memory storage fallback", () => {
  it("reports OPFS as missing and still hands out a root", async () => {
    withoutStorage();
    expect(hasOpfs()).toBe(false);
    const root = await storageRoot();
    expect(root.kind).toBe("directory");
  });

  it("lets a chat's file system write, append, list and delete", async () => {
    withoutStorage();
    const fs = new HandleFs(await chatStorageDir("chat-1"));
    await fs.writeFile("/notes/a.txt", "hello");
    await fs.appendFile("/notes/a.txt", " world");
    expect(new TextDecoder().decode(await fs.readFile("/notes/a.txt"))).toBe(
      "hello world",
    );
    expect(await chatStorageSize("chat-1")).toBe(11);

    await deleteChatStorage("chat-1");
    expect(await chatStorageSize("chat-1")).toBe(0);
  });
});
