"use client";

/** The reminder as the settings see it: asked for or not, at what hour, and
 *  whether the phone lets it through. Keeps the phone's list up to date. */

import { useCallback, useEffect, useRef, useState } from "react";
import type { NoteMetric } from "./city/layout";
import type { Closeness } from "./city/pet";
import type { PetWear } from "./city/sprites/pet";
import { nativeAvailable } from "./bridge/native";
import { holdNudges, nudgePermission, openNudgeSettings, onNudgeTap, type NudgePermission } from "./bridge/nudge";
import { DEFAULT_NUDGE_TIME, parseNudgeTime, planNudges, type NudgePic } from "./game/nudge";
import { nudgePicture } from "./game/nudge-art";

const WANT_KEY = "tata.nudge";
const TIME_KEY = "tata.nudge.at";
const keep = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {}
};

export function useNudge(ask: {
  /** the pages have been read, and they are the writer's own */
  ready: boolean;
  metrics: NoteMetric[];
  /** the pages as of this very moment, last keystroke included */
  latest: () => NoteMetric[];
  today: string;
  lang: "en" | "zh";
  cat: { name: string; close: Closeness; wear: PetWear };
  /** you as the mirror shows you, for the picture you are both in */
  you: string[];
  onTap: (file: string) => void;
}) {
  const { ready, metrics, latest, today, lang, you, onTap } = ask;
  const { name, close, wear } = ask.cat;
  const [want, setWant] = useState(false);
  const [time, setTimeState] = useState(DEFAULT_NUDGE_TIME);
  const [permission, setPermission] = useState<NudgePermission>("prompt");
  /** pressed just now: only then is it worth saying why it will not go on */
  const [pressed, setPressed] = useState(false);
  const on = want && permission === "granted";

  useEffect(() => {
    if (!nativeAvailable()) return;
    let gone = false;
    void nudgePermission().then((p) => {
      if (gone) return;
      try {
        setWant(window.localStorage.getItem(WANT_KEY) === "1");
        const at = window.localStorage.getItem(TIME_KEY);
        if (at && parseNudgeTime(at)) setTimeState(at);
      } catch {}
      setPermission(p);
    });
    return () => {
      gone = true;
    };
  }, []);

  const hold = useCallback(() => {
    if (!nativeAvailable() || !ready || permission !== "granted") return;
    const days = on ? planNudges({ metrics: latest(), now: new Date(), time, close, lang }) : [];
    const pictures: Partial<Record<NudgePic, string>> = {};
    for (const { pic } of days) pictures[pic] ??= nudgePicture(pic, { wear, close, you });
    void holdNudges(name, days, pictures);
  }, [ready, permission, on, latest, time, close, lang, wear, you, name]);

  // a page begun, a new name, another hour: the list is made again
  useEffect(() => {
    const id = window.setTimeout(hold, 800);
    return () => window.clearTimeout(id);
  }, [hold, metrics, today]);

  // on the way out, at once: a page written this minute must not be asked for
  const holdRef = useRef(hold);
  useEffect(() => {
    holdRef.current = hold;
  }, [hold]);
  useEffect(() => {
    if (!nativeAvailable()) return;
    const turn = () => {
      if (document.hidden) holdRef.current();
      else void nudgePermission().then(setPermission);
    };
    document.addEventListener("visibilitychange", turn);
    return () => document.removeEventListener("visibilitychange", turn);
  }, []);

  // a tap from a closed app waits in the shell until somebody is listening
  useEffect(() => {
    if (!nativeAvailable() || !ready) return;
    return onNudgeTap(onTap);
  }, [ready, onTap]);

  const blocked = pressed && want && permission === "denied";
  const toggle = useCallback(() => {
    if (blocked) return openNudgeSettings();
    setWant(!on);
    keep(WANT_KEY, on ? "0" : "1");
    setPressed(true);
    if (!on) void nudgePermission(true).then(setPermission);
  }, [on, blocked]);
  const setTime = useCallback((at: string) => {
    if (!parseNudgeTime(at)) return; // the wheel can be cleared; the hour stays
    setTimeState(at);
    keep(TIME_KEY, at);
  }, []);

  return { on, time, blocked, toggle, setTime };
}
