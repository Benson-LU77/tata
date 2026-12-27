/**
 * The tabs along the top of the notebook: one a page, the newest day first.
 * They follow the date a page is about, never when its file was last touched:
 * a word corrected in an old page, or a phone catching up, used to shuffle them.
 */
import { displayFile } from "../city/metrics";

/** which day a page is about, and where it stands among that day's pages:
 *  the day's own page first, then the ones named after an hour */
function dayOf(file: string): { day: string; hour: string } | null {
  const m = displayFile(file)
    .replace(/^.*\//, "")
    .match(/^(\d{4}-\d{2}-\d{2})(?: (\d{2}\.\d{2}))?(?=[ .]|$)/);
  return m && { day: m[1], hour: m[2] ?? "" };
}

const inOrder = (files: Iterable<string>) =>
  [...new Set(files)]
    .flatMap((file) => {
      const at = dayOf(file);
      return at ? [{ file, ...at }] : [];
    })
    .sort((a, b) => b.day.localeCompare(a.day) || a.hour.localeCompare(b.hour) || a.file.localeCompare(b.file));

/** the first page of its day is 1; a page that is about no day has no number.
 *  `null` is a page not yet written on, which always belongs to today */
export function pageNumber(file: string | null, pages: readonly string[], today: string): number | null {
  const day = file ? dayOf(file)?.day : today;
  if (!day) return null;
  const same = inOrder(file ? [...pages, file] : pages).filter((p) => p.day === day);
  return file ? same.findIndex((p) => p.file === file) + 1 : same.length + 1;
}

/** a page that is about no day shows how its name begins: three letters, or
 *  the two full-width characters that take the same room */
function initials(file: string): string {
  const head = Array.from(displayFile(file).replace(/^.*\//, "").replace(/\.md$/, ""));
  return head.slice(0, head.slice(0, 3).some((c) => c > "\u2e7f") ? 2 : 3).join("");
}

export type DayTab = { file: string | null; label: string; current: boolean };

/** `open` = the page being looked at, null = a fresh one with no name yet.
 *  Today has a tab even before its first word, or there would be no way back
 *  to it. Of `room` tabs the last gives way when an older page is open. */
export function dayTabs(pages: readonly string[], open: string | null, today: string, room = 5): DayTab[] {
  const all: { file: string | null; day: string }[] = inOrder(open ? [...pages, open] : pages);
  const written = all.filter((p) => p.day === today).length;
  if (!written) all.unshift({ file: open === null ? null : `${today} Today.md`, day: today });
  else if (open === null) all.splice(all.findIndex((p) => p.day === today) + written, 0, { file: null, day: today });

  const tabs = all.map(({ file, day }, i): DayTab => {
    const [, month, date] = day.split("-").map(Number);
    const nth = all.slice(0, i).filter((p) => p.day === day).length + 1;
    const near = day.slice(0, 7) === today.slice(0, 7);
    return {
      file,
      // the month only where it is another one; there is no room for both
      label: near ? `${date}${nth > 1 ? `-${nth}` : ""}` : `${month}/${date}`,
      current: file === open,
    };
  });
  if (open && !dayOf(open)) tabs.push({ file: open, label: initials(open), current: true });
  const at = tabs.findIndex((tab) => tab.current);
  // a phone shows one tab fewer than a computer: the open one must be on both
  return at < room - 1 ? tabs.slice(0, room) : [...tabs.slice(0, room - 2), tabs[at]];
}
