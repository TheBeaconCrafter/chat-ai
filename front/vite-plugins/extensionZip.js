// Serves the Chat AI Login Helper extension (../extensions/chatai-login) as one
// downloadable zip, so the connection form can offer a "Download extension"
// button instead of asking the user to find the folder in the repository.
//
//   dev / preview: GET /chatai-login-extension.zip is built on request
//   build:         the same file is emitted into dist/
//
// The zip is "stored" (no compression): four small text files, so a
// dependency-free encoder is simpler and safer than pulling in a zip library.

import fs from "node:fs";
import path from "node:path";

export const EXTENSION_ZIP_PATH = "/chatai-login-extension.zip";
const FOLDER_NAME = "chatai-login";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Builds a stored zip from `[{ name, data: Buffer }]`. */
export function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  // Fixed DOS timestamp (1 Jan 2026), so the zip is byte-stable across builds.
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const { name, data } of entries) {
    const nameBytes = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBytes, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);

    offset += 30 + nameBytes.length + data.length;
  }
  const centralSize = centrals.reduce((sum, b) => sum + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

/** Zips every regular file of `dir` under a top-level `chatai-login/` folder. */
export function zipExtensionFolder(dir) {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort()
    .map((name) => ({
      name: `${FOLDER_NAME}/${name}`,
      data: fs.readFileSync(path.join(dir, name)),
    }));
  return buildZip(entries);
}

export function extensionZip({ dir }) {
  const serve = (server) => {
    server.middlewares.use(EXTENSION_ZIP_PATH, (_req, res) => {
      try {
        const zip = zipExtensionFolder(dir);
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/zip");
        res.setHeader("Content-Disposition", 'attachment; filename="chatai-login-extension.zip"');
        res.setHeader("Cache-Control", "no-store");
        res.end(zip);
      } catch (error) {
        res.statusCode = 500;
        res.end(`Could not build the extension zip: ${error?.message || error}`);
      }
    });
  };
  return {
    name: "chatai-login-extension-zip",
    // Return nothing: Vite runs a returned function as a post-middleware hook.
    configureServer(server) {
      serve(server);
    },
    configurePreviewServer(server) {
      serve(server);
    },
    generateBundle() {
      if (!fs.existsSync(dir)) return;
      this.emitFile({
        type: "asset",
        fileName: EXTENSION_ZIP_PATH.slice(1),
        source: zipExtensionFolder(dir),
      });
    },
  };
}
