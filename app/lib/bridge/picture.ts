/**
 * Where a picture of the city goes: into the phone's own album, or to
 * whatever it can be shared with. On the web it is a download, and the
 * browser's own way of sharing if it has one.
 */

import { registerPlugin } from "@capacitor/core";
import { logDebug } from "../debuglog";
import { nativeAvailable } from "./native";

type PictureNative = {
  save(args: { data: string; name: string }): Promise<{ kept: boolean }>;
  share(args: { data: string; name: string }): Promise<void>;
  openSettings(): Promise<void>;
};
const Native = registerPlugin<PictureNative>("Picture");

/** "refused": the phone asked once, and was told no */
export type Kept = "kept" | "refused" | "failed";

const base64 = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

export async function keepPicture(blob: Blob, name: string): Promise<Kept> {
  try {
    if (nativeAvailable()) return (await Native.save({ data: await base64(blob), name })).kept ? "kept" : "refused";
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    return "kept";
  } catch (err) {
    logDebug("picture", String(err).slice(0, 80));
    return "failed";
  }
}

const asFile = (blob: Blob, name: string) => new File([blob], name, { type: blob.type });

export function canShare(): boolean {
  if (nativeAvailable()) return true;
  try {
    return navigator.canShare?.({ files: [asFile(new Blob([""], { type: "image/png" }), "a.png")] }) ?? false;
  } catch {
    return false;
  }
}

/** false only when it went wrong: to think better of it is not that */
export async function sharePicture(blob: Blob, name: string): Promise<boolean> {
  try {
    if (nativeAvailable()) await Native.share({ data: await base64(blob), name });
    else await navigator.share({ files: [asFile(blob, name)] });
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return true;
    logDebug("picture", String(err).slice(0, 80));
    return false;
  }
}

export const openPictureSettings = (): void => void Native.openSettings().catch(() => {});
