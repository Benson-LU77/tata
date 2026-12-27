/**
 * The photos folder of a vault that is a directory handle: the browser's
 * own bookcase and a picked folder keep their photos the same way.
 */

import type { PhotoBox } from "./types";

type DirEntries = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
};

const absent = (err: unknown) => (err as DOMException)?.name === "NotFoundError";

export function dirPhotos(base: () => Promise<FileSystemDirectoryHandle>): PhotoBox {
  const at = async (name: string, create: boolean) => {
    const parts = name.split("/").filter(Boolean);
    const leaf = parts.pop();
    if (!leaf) throw new Error("bad path");
    let dir = await base();
    for (const part of parts) dir = await dir.getDirectoryHandle(part, { create });
    return { dir, leaf };
  };

  return {
    async list() {
      const out: string[] = [];
      const walk = async (dir: FileSystemDirectoryHandle, prefix: string) => {
        for await (const [name, entry] of (dir as DirEntries).entries()) {
          if (entry.kind === "directory") await walk(entry as FileSystemDirectoryHandle, `${prefix}${name}/`);
          else if (name.endsWith(".jpg")) out.push(prefix + name);
        }
      };
      try {
        await walk(await (await base()).getDirectoryHandle("photos"), "photos/");
      } catch (err) {
        if (!absent(err)) throw err;
      }
      return out;
    },

    async read(name) {
      try {
        const { dir, leaf } = await at(name, false);
        return await (await dir.getFileHandle(leaf)).getFile();
      } catch (err) {
        if (absent(err)) return null;
        throw err;
      }
    },

    async write(name, photo) {
      const { dir, leaf } = await at(name, true);
      const w = await (await dir.getFileHandle(leaf, { create: true })).createWritable();
      await w.write(photo);
      await w.close();
    },

    async remove(name) {
      try {
        const { dir, leaf } = await at(name, false);
        await dir.removeEntry(leaf);
      } catch (err) {
        if (!absent(err)) throw err; // already gone is gone
      }
    },
  };
}
