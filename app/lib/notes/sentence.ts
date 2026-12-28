import { withoutStamps } from "../city/sprites/stamps";

/** what stands before the words of a line: its hour, or a mark for a list,
 *  a box, a heading, a quote */
const HOUR = /^#{6} \d{2}:\d{2}\s*$/;
const MARKS = /^\s*(?:(?:[-*+] \[[ xX]\]|[-*+]|\d+\.|#{1,6}|>)\s+)*/;
const SENTENCE = /(?:[^。！？!?….]|\.(?!\s|$))+(?:[。！？!?….]+[」』”’"')）]*)?\s*/g;

const plain = (s: string) =>
  withoutStamps(s)
    .replace(/\*\*|__|~~|`|\[\[|\]\]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** a stretch of the page as it would be read out: no hours, no marks */
export const saidAloud = (text: string) =>
  plain(
    text
      .split("\n")
      .filter((line) => !HOUR.test(line))
      .map((line) => line.replace(MARKS, ""))
      .join(" "),
  );

type Range = { from: number; to: number };

/** every sentence of a line, by where it stands on the page */
function sentences(line: string, start: number): Range[] {
  if (HOUR.test(line)) return [];
  const head = line.match(MARKS)![0].length;
  return ([...line.slice(head).matchAll(SENTENCE)] as RegExpMatchArray[])
    .filter((m) => /[\p{L}\p{N}]/u.test(withoutStamps(m[0])))
    .map((m) => {
      const from = start + head + m.index!;
      return { from, to: from + m[0].trimEnd().length };
    });
}

function linesOf(text: string, at: number) {
  const lines = text.split("\n");
  const starts: number[] = [];
  let next = 0;
  for (const line of lines) {
    starts.push(next);
    next += line.length + 1;
  }
  const here = Math.max(0, starts.findLastIndex((start) => start <= at));
  return { here, count: lines.length, on: (n: number) => sentences(lines[n], starts[n]) };
}

const upTo = (own: Range[], at: number) => own.filter((r) => r.from < at).at(-1) ?? own[0];

/** the sentence a finger is on, on its own line and no other */
export function sentenceUnder(text: string, at: number): Range | null {
  const { here, on } = linesOf(text, at);
  return upTo(on(here), at) ?? null;
}

/** the word a finger is on; a pause or a mark belongs to the word before it */
function wordUnder(text: string, at: number, within: Range): Range | null {
  const words = [...new Intl.Segmenter("zh-Hant", { granularity: "word" }).segment(text.slice(within.from, within.to))]
    .filter((w) => w.isWordLike)
    .map((w) => ({ from: within.from + w.index, to: within.from + w.index + w.segment.length }))
    // the name inside a stamp is not a word on the page
    .filter((r) => !(text.slice(0, r.from).endsWith("::") && text.startsWith("::", r.to)));
  return upTo(words, at) ?? null;
}

/** what one more tap marks: the sentence; then the word in it that was
 *  touched; then everything from there to the next word touched. The same
 *  word again gives the sentence back */
export function markUnder(text: string, at: number, now: Range | null): Range | null {
  const whole = sentenceUnder(text, at);
  if (!whole || !now || now.from < whole.from || now.to > whole.to) return whole;
  const word = wordUnder(text, at, whole);
  if (!word) return whole;
  if (now.from === whole.from && now.to === whole.to) return word;
  if (word.from === now.from && word.to === now.to) return whole;
  if (word.from >= now.from && word.to <= now.to) return word;
  return { from: Math.min(now.from, word.from), to: Math.max(now.to, word.to) };
}

/** the sentence the caret stands in or has just finished. On a line without
 *  words it is the last one above, or failing that the first below */
export function sentenceAt(text: string, at: number): string {
  const { here, count, on } = linesOf(text, at);
  const say = (r: Range) => plain(text.slice(r.from, r.to));
  const own = upTo(on(here), at);
  if (own) return say(own);
  for (let n = here - 1; n >= 0; n -= 1) {
    const above = on(n).at(-1);
    if (above) return say(above);
  }
  for (let n = here + 1; n < count; n += 1) {
    const below = on(n)[0];
    if (below) return say(below);
  }
  return "";
}
