/** a phrase longer than this may break inside: it would not fit a phone */
const PHRASE_MAX = 16;

/** where a spoken line may turn: after its own punctuation, never mid-phrase.
 *  Words that carry spaces turn between words; only the last two hold on */
export function phrasesOf(text: string): string[] {
  if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(text))
    return text.match(/[，。？！、；：…—]*[^，。？！、；：…—]+[，。？！、；：…—]*|[，。？！、；：…—]+/g) ?? [text];
  const cut = text.lastIndexOf(" ", text.lastIndexOf(" ") - 1);
  return cut > 0 ? [text.slice(0, cut + 1), text.slice(cut + 1)] : [text];
}

/** What somebody says, turning only where phrasesOf allows. */
export function SpokenLine({ text }: { text: string }) {
  return (
    <span className="bubble-line">
      {phrasesOf(text).map((p, i) => (
        <span key={i} style={p.length <= PHRASE_MAX ? { whiteSpace: "nowrap" } : undefined}>
          {p}
        </span>
      ))}
    </span>
  );
}
