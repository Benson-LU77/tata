/**
 * The native vault — the iOS shell's own Documents folder, reached
 * through the Capacitor Vault plugin. Visible in the Files app,
 * carried by device backup; the same three verbs as every store.
 */

import { Capacitor, registerPlugin } from "@capacitor/core";
import type { FileStore } from "./fs-bridge";
import type { PhotoBox } from "./types";
import { logDebug } from "../debuglog";

type VaultNative = {
  list(): Promise<{ names: string[] }>;
  read(args: { name: string }): Promise<{ exists: boolean; text?: string; mtime?: number }>;
  write(args: { name: string; text: string }): Promise<void>;
  listPhotos(): Promise<{ names: string[] }>;
  readPhoto(args: { name: string }): Promise<{ exists: boolean; data?: string }>;
  writePhoto(args: { name: string; data: string }): Promise<void>;
  removePhoto(args: { name: string }): Promise<void>;
  /** open the system folder picker; rejects with PICK_CANCELLED */
  pickFolder(): Promise<{ name: string; path: string }>;
  folderStatus(): Promise<FolderStatus>;
  forgetFolder(): Promise<void>;
};

export type FolderStatus = {
  /** "folder" = a folder of the writer's own; "documents" = ours */
  mode: "folder" | "documents";
  /** a folder was chosen once and we cannot reach it right now */
  needsPick: boolean;
  /** what to call it on screen */
  name: string;
};

const Vault = registerPlugin<VaultNative>("Vault");

export function nativeAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Where the pages live, and whether we are locked out of it. A shell too
 * old to answer is treated as "our own Documents, all well" — the road it
 * has always walked.
 */
export async function folderStatus(): Promise<FolderStatus> {
  try {
    return await Vault.folderStatus();
  } catch {
    return { mode: "documents", needsPick: false, name: "" };
  }
}

/** the system picker; resolves null when the writer backs out */
export async function pickVaultFolder(): Promise<{ name: string } | null> {
  try {
    return await Vault.pickFolder();
  } catch (err) {
    logDebug("vault", `pick: ${String(err).slice(0, 60)}`);
    return null;
  }
}

export async function forgetVaultFolder(): Promise<void> {
  try {
    await Vault.forgetFolder();
  } catch {}
}

/* the shell's wire carries text only, so a photo crosses it as base64 */
function toBase64(photo: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^[^,]*,/, ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(photo);
  });
}
function fromBase64(data: string): Blob {
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: "image/jpeg" });
}

const nativePhotos: PhotoBox = {
  async list() {
    return (await Vault.listPhotos()).names;
  },
  async read(name) {
    const got = await Vault.readPhoto({ name });
    if (!got.exists) return null;
    if (!got.data) throw new Error("empty photo");
    return fromBase64(got.data);
  },
  async write(name, photo) {
    await Vault.writePhoto({ name, data: await toBase64(photo) });
  },
  async remove(name) {
    await Vault.removePhoto({ name });
  },
};

export function nativeStore(): FileStore {
  return {
    photos: nativePhotos,
    async list() {
      return (await Vault.list()).names;
    },
    async read(name) {
      const doc = await Vault.read({ name });
      if (!doc.exists || typeof doc.text !== "string") return null;
      return { text: doc.text, mtime: doc.mtime ?? 0 };
    },
    async write(name, text) {
      await Vault.write({ name, text });
    },
  };
}
