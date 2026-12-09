import path from "node:path";

import { describe, expect, it } from "vitest";

import { buildZip, crc32, zipExtensionFolder } from "./extensionZip.js";

// Reads the central directory of a zip: [{ name, size, crc }].
function listZip(zip) {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const files = [];
  for (let i = 0; i < count; i++) {
    expect(zip.readUInt32LE(at)).toBe(0x02014b50);
    const nameLength = zip.readUInt16LE(at + 28);
    files.push({
      name: zip.subarray(at + 46, at + 46 + nameLength).toString("utf8"),
      crc: zip.readUInt32LE(at + 16),
      size: zip.readUInt32LE(at + 24),
    });
    at += 46 + nameLength;
  }
  return files;
}

describe("extension zip", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(Buffer.from("123456789"))).toBe(0xcbf43926);
  });

  it("builds a stored zip whose entries carry their data", () => {
    const zip = buildZip([{ name: "a/hello.txt", data: Buffer.from("hello") }]);
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    expect(listZip(zip)).toEqual([
      { name: "a/hello.txt", crc: crc32(Buffer.from("hello")), size: 5 },
    ]);
    expect(zip.includes(Buffer.from("hello"))).toBe(true);
  });

  it("packs the login-helper extension under chatai-login/", () => {
    const dir = path.resolve(__dirname, "../../extensions/chatai-login");
    const names = listZip(zipExtensionFolder(dir)).map((file) => file.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "chatai-login/manifest.json",
        "chatai-login/background.js",
        "chatai-login/content.js",
      ]),
    );
  });
});
