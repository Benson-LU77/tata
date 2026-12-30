/**
 * The reminder's way through to the phone. Only the iOS shell has one: a web
 * page cannot ring when it is closed, so there the setting is not offered.
 */

import { registerPlugin } from "@capacitor/core";
import type { Nudge, NudgePic } from "../game/nudge";
import { logDebug } from "../debuglog";

/** "prompt" is a question nobody has been asked yet */
export type NudgePermission = "granted" | "denied" | "prompt";

type NudgeNative = {
  status(): Promise<{ permission: NudgePermission }>;
  ask(): Promise<{ permission: NudgePermission }>;
  schedule(plan: { title: string; days: Nudge[]; pictures: Partial<Record<NudgePic, string>> }): Promise<{ held: number }>;
  openSettings(): Promise<void>;
  addListener(event: "tapped", heard: (tap: { file: string }) => void): Promise<{ remove: () => Promise<void> }>;
};

const Native = registerPlugin<NudgeNative>("Nudge");

export async function nudgePermission(ask = false): Promise<NudgePermission> {
  try {
    return (await (ask ? Native.ask() : Native.status())).permission;
  } catch (err) {
    logDebug("nudge", String(err).slice(0, 60));
    return "prompt";
  }
}

/** these days and no others; none at all is how it is turned off */
export async function holdNudges(title: string, days: Nudge[], pictures: Partial<Record<NudgePic, string>>): Promise<void> {
  try {
    await Native.schedule({ title, days, pictures });
  } catch (err) {
    logDebug("nudge", String(err).slice(0, 60));
  }
}

export const openNudgeSettings = (): void => void Native.openSettings().catch(() => {});

/** a reminder was tapped; `file` is empty when it was for today's page */
export function onNudgeTap(heard: (file: string) => void): () => void {
  const listening = Native.addListener("tapped", (tap) => heard(tap.file));
  return () => void listening.then((l) => l.remove()).catch(() => {});
}
