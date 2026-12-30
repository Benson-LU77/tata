/**
 * The reminder: once a day, at an hour the writer picks, from their own cat.
 * Off unless asked for, and kept by the phone itself: no server, no network.
 * This file is the whole of the thinking and none of the plumbing.
 *
 * What a line has to be, before it may interrupt anybody:
 *   true       whatever it mentions is there when you tap it
 *   about you  it asks for one thing, a page, and the tap goes straight there
 *   no debt    the cat is cheeky, but never says you forgot, and never counts
 *   any hour   the time is the writer's to set, so no line says "tonight"
 */

import type { NoteMetric } from "../city/layout";
import { isFullMoon } from "../city/moon";
import type { Closeness } from "../city/pet";

/** what the cat is up to in the picture: every line has its own */
export type NudgePic = "facing" | "aside" | "lying" | "tower" | "beside" | "close" | "oldbook" | "calendar" | "moon";
export type NudgeLine = {
  en: string;
  zh: string;
  pic: NudgePic;
  /** only once the cat knows you this well */
  close?: Closeness;
  /** asks how the day went, so there has to have been some of it */
  afternoon?: true;
};

/** ordinary days, taken in turn */
export const NUDGE_LINES: NudgeLine[] = [
  { en: "How was your day? Write it for me.", zh: "今天過得怎樣？寫給我看。", pic: "facing", afternoon: true },
  { en: "A few words will do. I can't read anyway.", zh: "寫幾句就好，反正我不識字。", pic: "aside" },
  { en: "You write. I'll lie down next to you.", zh: "你寫日記，我趴旁邊。", pic: "lying" },
  { en: "One page, one more building. I want it.", zh: "寫一頁就多一棟樓，我想要。", pic: "tower" },
  { en: "Come and write. I want to sit by you.", zh: "來寫日記，我想待在你旁邊。", pic: "beside", close: 2 },
  { en: "You belong to me. So, tell me about today.", zh: "你歸我管。今天的事，說來聽聽。", pic: "close", close: 3 },
];

/** the days that have something of their own to say */
export const NUDGE_DAYS: Record<"yearAgo" | "monthEnd" | "fullMoon", NudgeLine> = {
  yearAgo: { en: "You wrote a page a year ago today. Want to see?", zh: "去年今天你寫了一頁，要看嗎？", pic: "oldbook" },
  monthEnd: { en: "Last day of the month. Write a page with me.", zh: "這個月最後一天，陪我寫一頁。", pic: "calendar" },
  fullMoon: { en: "Full moon today. I'll watch it, you write.", zh: "今天滿月。我賞月，你寫日記。", pic: "moon" },
};

/**
 * How many days ahead the phone is asked to remember us. It is also the
 * promise: stay away longer than this and the reminders run out on their
 * own. Leaving is allowed to be quiet.
 */
export const NUDGE_HORIZON = 14;

/** the hour the cat keeps, until the writer says otherwise */
export const DEFAULT_NUDGE_TIME = "21:00";

export type Nudge = {
  date: string;
  hour: number;
  minute: number;
  text: string;
  pic: NudgePic;
  /** the page the tap opens; without one, today's */
  file?: string;
};

const DAY = 86400000;
const startOf = (date: string): number => new Date(date + "T00:00:00Z").getTime();

/** n days after a YYYY-MM-DD, n may be negative */
export function addDays(date: string, n: number): string {
  return new Date(startOf(date) + n * DAY).toISOString().slice(0, 10);
}

/** a page with something on it: opening a blank one is not a day written */
const written = (metrics: NoteMetric[]) => metrics.filter((m) => m.date && m.words > 0);

/** the days inside the horizon with no page yet, the only ones worth a word */
export function openDays(metrics: NoteMetric[], today: string, horizon: number = NUDGE_HORIZON): string[] {
  const has = new Set(written(metrics).map((m) => m.date));
  const out: string[] = [];
  for (let i = 0; i < horizon; i += 1) {
    const day = addDays(today, i);
    if (!has.has(day)) out.push(day);
  }
  return out;
}

/** the same words for the same day, whenever it is asked */
export function nudgeLine(date: string, hour: number, close: Closeness, yearAgo: boolean): NudgeLine {
  if (yearAgo) return NUDGE_DAYS.yearAgo;
  if (addDays(date, 1).slice(0, 7) !== date.slice(0, 7)) return NUDGE_DAYS.monthEnd;
  const [y, m, d] = date.split("-").map(Number);
  if (isFullMoon(new Date(y, m - 1, d, hour).getTime())) return NUDGE_DAYS.fullMoon;
  const pool = NUDGE_LINES.filter((l) => (l.close ?? 0) <= close && (!l.afternoon || hour >= 15));
  return pool[Math.floor(startOf(date) / DAY) % pool.length];
}

/** every reminder the phone should be holding, as of `now` */
export function planNudges(ask: {
  metrics: NoteMetric[];
  now: Date;
  time: string;
  close: Closeness;
  lang: "en" | "zh";
}): Nudge[] {
  const at = parseNudgeTime(ask.time);
  if (!at) return [];
  const pad = (n: number) => String(n).padStart(2, "0");
  const { now } = ask;
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const late = now.getHours() * 60 + now.getMinutes() >= at.hour * 60 + at.minute;
  const pages = new Map(written(ask.metrics).map((m) => [m.date, m.file]));
  return openDays(ask.metrics, today)
    .filter((date) => !(late && date === today))
    .map((date) => {
      const file = pages.get(`${Number(date.slice(0, 4)) - 1}${date.slice(4)}`);
      const line = nudgeLine(date, at.hour, ask.close, file !== undefined);
      return { date, ...at, text: line[ask.lang], pic: line.pic, ...(file !== undefined && { file }) };
    });
}

/** "HH:MM" as the settings field hands it over, or null if it is not a time */
export function parseNudgeTime(value: string): { hour: number; minute: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}
