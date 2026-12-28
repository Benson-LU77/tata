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

/** the sentence the caret stands in or has just finished. On a line without
 *  words it is the last one above, or failing that the first below */
export function sentenceAt(text: string, at: number): string {
  const lines = text.split("\n");
  let start = 0;
  let here = 0;
  while (here < lines.length - 1 && start + lines[here].length < at) {
    start += lines[here].length + 1;
    here += 1;
  }
  const marks = (n: number) => lines[n].match(MARKS)![0].length;
  const said = (n: number) => (HOUR.test(lines[n]) ? [] : ([...lines[n].slice(marks(n)).matchAll(SENTENCE)] as RegExpMatchArray[]).filter((m) => /[\p{L}\p{N}]/u.test(withoutStamps(m[0]))));

  const own = said(here);
  if (own.length) {
    const col = at - start - marks(here);
    const upTo = own.filter((m) => m.index! < col);
    return plain((upTo.at(-1) ?? own[0])[0]);
  }
  for (let n = here - 1; n >= 0; n -= 1) {
    const above = said(n).at(-1);
    if (above) return plain(above[0]);
  }
  for (let n = here + 1; n < lines.length; n += 1) {
    const below = said(n)[0];
    if (below) return plain(below[0]);
  }
  return "";
}
