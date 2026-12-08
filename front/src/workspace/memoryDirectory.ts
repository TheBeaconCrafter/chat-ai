// An in-memory stand-in for the OPFS root, used when the browser has no
// `navigator.storage.getDirectory()`. That happens on any page that is not a secure
// context — e.g. the app opened over plain http on a LAN IP from a phone — and on
// browsers without OPFS. Chats keep working there: the agent's files live for the
// session and are gone after a reload, which is better than failing every send.
//
// It implements only the part of the File System Access API the app uses:
// get{Directory,File}Handle, removeEntry, entries/keys/values, getFile and
// createWritable (write, seek, truncate, close; keepExistingData).

type WriteChunk =
  | string
  | ArrayBuffer
  | ArrayBufferView
  | Blob
  | { type: "write"; data: unknown; position?: number }
  | { type: "seek"; position: number }
  | { type: "truncate"; size: number };

const notFound = (name: string) =>
  new DOMException(`"${name}" was not found`, "NotFoundError");
const typeMismatch = (name: string) =>
  new DOMException(`"${name}" has the wrong kind`, "TypeMismatchError");

async function chunkBytes(data: unknown): Promise<Uint8Array> {
  if (typeof data === "string") return new TextEncoder().encode(data);
  if (data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (data && typeof (data as Blob).arrayBuffer === "function") {
    return new Uint8Array(await (data as Blob).arrayBuffer());
  }
  throw new TypeError("Unsupported write data");
}

class MemoryFileHandle {
  readonly kind = "file" as const;
  bytes = new Uint8Array(0);
  lastModified = Date.now();

  constructor(readonly name: string) {}

  async getFile(): Promise<File> {
    return new File([this.bytes as Uint8Array<ArrayBuffer>], this.name, {
      lastModified: this.lastModified,
    });
  }

  async createWritable(options?: { keepExistingData?: boolean }) {
    let buffer = options?.keepExistingData ? this.bytes.slice() : new Uint8Array(0);
    let position = 0;
    const writeAt = (bytes: Uint8Array) => {
      const end = position + bytes.length;
      if (end > buffer.length) {
        const grown = new Uint8Array(end);
        grown.set(buffer);
        buffer = grown;
      }
      buffer.set(bytes, position);
      position = end;
    };
    return {
      write: async (chunk: WriteChunk) => {
        if (chunk && typeof chunk === "object" && "type" in chunk) {
          if (chunk.type === "seek") position = chunk.position;
          else if (chunk.type === "truncate") {
            buffer = buffer.slice(0, chunk.size);
            if (chunk.size > buffer.length) {
              const grown = new Uint8Array(chunk.size);
              grown.set(buffer);
              buffer = grown;
            }
            position = Math.min(position, chunk.size);
          } else {
            if (typeof chunk.position === "number") position = chunk.position;
            writeAt(await chunkBytes(chunk.data));
          }
          return;
        }
        writeAt(await chunkBytes(chunk));
      },
      seek: async (at: number) => {
        position = at;
      },
      truncate: async (size: number) => {
        const next = new Uint8Array(size);
        next.set(buffer.slice(0, size));
        buffer = next;
        position = Math.min(position, size);
      },
      close: async () => {
        this.bytes = buffer;
        this.lastModified = Date.now();
      },
      abort: async () => {},
    };
  }
}

class MemoryDirectoryHandle {
  readonly kind = "directory" as const;
  private children = new Map<string, MemoryDirectoryHandle | MemoryFileHandle>();

  constructor(readonly name: string) {}

  async getDirectoryHandle(name: string, options?: { create?: boolean }) {
    const existing = this.children.get(name);
    if (existing) {
      if (existing.kind !== "directory") throw typeMismatch(name);
      return existing;
    }
    if (!options?.create) throw notFound(name);
    const dir = new MemoryDirectoryHandle(name);
    this.children.set(name, dir);
    return dir;
  }

  async getFileHandle(name: string, options?: { create?: boolean }) {
    const existing = this.children.get(name);
    if (existing) {
      if (existing.kind !== "file") throw typeMismatch(name);
      return existing;
    }
    if (!options?.create) throw notFound(name);
    const file = new MemoryFileHandle(name);
    this.children.set(name, file);
    return file;
  }

  async removeEntry(name: string, options?: { recursive?: boolean }) {
    const entry = this.children.get(name);
    if (!entry) throw notFound(name);
    if (
      entry.kind === "directory" &&
      !options?.recursive &&
      entry.children.size > 0
    ) {
      throw new DOMException(`"${name}" is not empty`, "InvalidModificationError");
    }
    this.children.delete(name);
  }

  async *entries() {
    for (const entry of [...this.children.entries()]) yield entry;
  }

  async *keys() {
    for (const name of [...this.children.keys()]) yield name;
  }

  async *values() {
    for (const handle of [...this.children.values()]) yield handle;
  }

  [Symbol.asyncIterator]() {
    return this.entries();
  }
}

let memoryRoot: MemoryDirectoryHandle | null = null;

/** Whether this page can use the browser's private file system (OPFS). */
export const hasOpfs = () =>
  typeof navigator !== "undefined" &&
  typeof navigator.storage?.getDirectory === "function";

/** The OPFS root, or one shared in-memory root for this page when OPFS is missing. */
export async function storageRoot(): Promise<FileSystemDirectoryHandle> {
  if (hasOpfs()) return navigator.storage.getDirectory();
  memoryRoot ??= new MemoryDirectoryHandle("");
  return memoryRoot as unknown as FileSystemDirectoryHandle;
}

/** Test hook: forget the in-memory tree. */
export function resetMemoryStorageRoot() {
  memoryRoot = null;
}
