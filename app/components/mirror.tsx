"use client";

/**
 * The Mirror — a fitting room. You try things on for nothing: every cell of
 * the wardrobe is you, as you stand now, with that one thing changed. What
 * you do not own yet collects on a bill, and one button pays for it and puts
 * it on; nothing outside changes until then.
 * Colour is free forever, and only ever amber: amber is not for sale.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { closeEyes, COAT_INKS, composeYou, wholeLook, type Tone, type YouLook } from "../lib/city/sprites/compose";
import { AMBER_INK } from "../lib/city/sprites/ink";
import { OUTFIT_IDS, OUTFITS, type OutfitId } from "../lib/city/sprites/outfits";
import { dyeable, FIGURE_H, FIGURE_W, HAIR_INK_IDS, PARTS } from "../lib/city/sprites/parts";
import { MIRROR_PX, STAR_PAL } from "../lib/game/star";
import { petName } from "../lib/game/cat";
import { CatPage, type CatSet, type YourCat } from "./cat-page";
import { PixelIcon } from "./pixel-icon";

type Look = Required<YouLook>;
type Slot = "outfit" | "hat" | "hair" | "acc";
type Dye = "tone" | "hairInk" | "hatTone";
/** `id` is what the save file remembers you paid for; `value` what you wear */
type Item = { id: string; value: string; cost: number };

const SLOTS: Slot[] = ["outfit", "hat", "hair", "acc"];
const SHELF: Record<Slot, Item[]> = {
  outfit: OUTFIT_IDS.map((id) => ({ id: "outfit." + id, value: id, cost: OUTFITS[id].cost })),
  hat: [],
  hair: [],
  acc: [],
};
for (const p of PARTS) SHELF[p.slot].push({ id: p.id, value: p.id, cost: p.cost });

const TONES = COAT_INKS.map((_, i) => i as Tone);
const DYES: { key: Dye; slot: Slot; values: readonly (Tone | string)[] }[] = [
  { key: "tone", slot: "outfit", values: TONES },
  { key: "hairInk", slot: "hair", values: HAIR_INK_IDS },
  { key: "hatTone", slot: "hat", values: TONES },
];

const TURN = ["S", "E", "N", "W"] as const;
const STRIDE = ["a", "i", "b", "i"] as const;
const DRAG_PX = 28;

const itemOf = (slot: Slot, look: Look): Item =>
  SHELF[slot].find((o) => o.value === look[slot]) ?? SHELF[slot][0];
/** a part whose drawing holds no cloth ignores the dye */
const takesDye = (key: Dye, look: Look): boolean =>
  key === "hairInk" ||
  dyeable(key === "tone" ? OUTFITS[look.outfit as OutfitId]?.art ?? {} : PARTS.find((p) => p.id === look.hat)?.art ?? {});
const anyOf = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

const ARROW_PX = ["......0", "....070", "...0770", "..07770", ".077770", "0777770", ".077770", "..07770", "...0770", "....070", "......0"];
const ARROW_BACK_PX = ARROW_PX.map((r) => [...r].reverse().join(""));
const CROSS_PX = ["6...6", ".6.6.", "..6..", ".6.6.", "6...6"];

function Figure({ look, face, walking, label }: { look: Look; face: number; walking: boolean; label: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const cast = useMemo(() => composeYou(look), [look]);
  useEffect(() => {
    const dir = TURN[face];
    let beat = 0;
    let timer = 0;
    const paint = (frame: string, shut = false) => {
      const ctx = ref.current?.getContext("2d");
      if (!ctx) return;
      const rows = cast[`you_${dir === "W" ? "E" : dir}_${frame}`];
      ctx.clearRect(0, 0, FIGURE_W, FIGURE_H);
      (shut ? closeEyes(rows) : rows).forEach((row, y) => {
        for (let x = 0; x < FIGURE_W; x += 1) {
          if (row[x] === ".") continue;
          ctx.fillStyle = AMBER_INK[Number(row[x])];
          ctx.fillRect(dir === "W" ? FIGURE_W - 1 - x : x, y, 1, 1);
        }
      });
    };
    const step = () => {
      paint(STRIDE[beat % STRIDE.length]);
      beat += 1;
    };
    const blink = () => {
      timer = window.setTimeout(() => {
        paint("i", true);
        timer = window.setTimeout(() => {
          paint("i");
          blink();
        }, 130);
      }, 2400 + Math.random() * 2600);
    };
    if (walking) {
      step();
      const id = window.setInterval(step, 190);
      return () => window.clearInterval(id);
    }
    paint("i");
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) blink();
    return () => window.clearTimeout(timer);
  }, [cast, face, walking]);
  return <canvas ref={ref} className="mirror-figure" width={FIGURE_W} height={FIGURE_H} role="img" aria-label={label} />;
}

function Cell({
  look,
  back,
  active,
  worn,
  price,
  label,
  wornLabel,
  onPick,
}: {
  look: Look;
  back?: boolean;
  active: boolean;
  worn: boolean;
  /** 0 = yours */
  price: number;
  label: string;
  wornLabel: string;
  onPick: () => void;
}) {
  const rows = useMemo(() => composeYou(look)[back ? "you_N_i" : "you_S_i"], [look, back]);
  return (
    <button
      type="button"
      className="mirror-cell"
      aria-pressed={active}
      aria-label={label + (price > 0 ? ` ${price} W` : worn ? ` · ${wornLabel}` : "")}
      onClick={onPick}
    >
      <PixelIcon rows={rows} dot={3} pal={AMBER_INK} />
      <small className={price === 0 && worn ? "worn" : undefined}>{price > 0 ? `${price} W` : ""}</small>
    </button>
  );
}

/** a name is kept wherever its field ends its life: blur, Enter, or the panel
 *  closing — iOS taps never blur an input, so blur alone lost names */
function NameField({ open, label, value, placeholder, clean, onKeep }: {
  open: boolean;
  label: string;
  value: string;
  placeholder: string;
  clean: (typed: string) => string;
  onKeep: (name: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(value);
  }
  const now = useRef({ draft, value, clean, onKeep });
  useEffect(() => {
    now.current = { draft, value, clean, onKeep };
  });
  const keep = useCallback(() => {
    const { draft: typed, value: had, clean: tidy, onKeep: tell } = now.current;
    const name = tidy(typed);
    if (name !== had) tell(name);
    return name;
  }, []);
  useEffect(() => {
    if (!open) keep();
  }, [open, keep]);
  return (
    <label className="mirror-name">
      <span>{label}</span>
      <input
        type="text"
        value={draft}
        maxLength={16}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => setDraft(keep())}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return; // picking a candidate
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        spellCheck={false}
      />
    </label>
  );
}
const trimmed = (typed: string) => typed.trim();

export function MirrorPanel({
  open,
  look,
  owned,
  watts,
  name,
  onClose,
  onWear,
  onName,
  cat,
  toCat,
  onCat,
  onCatName,
  t,
}: {
  open: boolean;
  look: YouLook;
  owned: string[];
  watts: number;
  name: string;
  onClose: () => void;
  /** pay for what is new and put it all on; false = it did not happen */
  onWear: (look: YouLook, buying: { id: string; cost: number }[]) => boolean;
  onName: (name: string) => void;
  cat: YourCat;
  /** opened from the cat's bed: straight to its page */
  toCat: boolean;
  onCat: (set: CatSet, buying: { id: string; cost: number }[]) => boolean;
  onCatName: (name: string) => void;
  t: (key: string) => string;
}) {
  const worn = useMemo(() => wholeLook(look), [look]);
  const [draft, setDraft] = useState<Look>(worn);
  const [tab, setTab] = useState<Slot | "dye" | "cat">("outfit");
  const [mine, setMine] = useState(false);
  const [face, setFace] = useState(0);
  const [walking, setWalking] = useState(false);
  const [bought, setBought] = useState<Item[]>([]);
  const [visit, setVisit] = useState(0);
  // reset the drafts each time the Mirror opens (setState-during-render
  // is React's endorsed pattern for derived resets — no effect cascade)
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(worn);
      setVisit((n) => n + 1);
      setTab((was) => (toCat ? "cat" : was === "cat" ? "outfit" : was));
      setFace(0);
      setBought([]);
    } else {
      setWalking(false);
    }
  }
  const gridRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    gridRef.current?.scrollTo(0, 0);
  }, [tab, mine, open]);

  const dragX = useRef<number | null>(null);
  const turn = (by: number) => setFace((f) => (f + by + TURN.length) % TURN.length);
  const drag = (e: PointerEvent) => {
    if (dragX.current === null || Math.abs(e.clientX - dragX.current) <= DRAG_PX) return;
    turn(e.clientX > dragX.current ? 1 : -1);
    dragX.current = e.clientX;
  };

  const tryOn = (change: Partial<Look>) => {
    setBought([]);
    setDraft((d) => ({ ...d, ...change }));
  };
  const isMine = (o: Item) => o.cost === 0 || owned.includes(o.id);
  const shown = (slot: Slot) => SHELF[slot].filter((o) => !mine || isMine(o));
  const slotName = (slot: Slot) => t("mirror.slot." + slot);
  const nameOf = (o: Item) => t(`part.${o.id}.name`);
  const say = (key: string, n: string | number, w: string | number = "") =>
    t(key).replace("{n}", String(n)).replace("{w}", String(w));

  const bill = SLOTS.map((slot) => ({ slot, item: itemOf(slot, draft) })).filter((b) => !isMine(b.item));
  const cost = bill.reduce((sum, b) => sum + b.item.cost, 0);
  const same = (Object.keys(draft) as (keyof Look)[]).every((k) => draft[k] === worn[k]);
  const short = cost - watts;

  const shuffle = () => {
    const pick = (slot: Slot) => anyOf(shown(slot)).value;
    tryOn({
      outfit: pick("outfit") as OutfitId,
      hat: pick("hat"),
      hair: pick("hair"),
      acc: pick("acc"),
      tone: anyOf(TONES),
      hatTone: anyOf(TONES),
      hairInk: anyOf(HAIR_INK_IDS),
    });
  };
  const wear = () => {
    const items = bill.map((b) => b.item);
    if (onWear(draft, items.map(({ id, cost: price }) => ({ id, cost: price })))) setBought(items);
  };

  const head = tab === "dye" || tab === "cat" ? null : itemOf(tab, draft);

  const tabRow = (
    <div className="mirror-tabs" role="tablist">
      {([...SLOTS, "dye", "cat"] as const).map((key) => (
        <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
          {t("mirror.slot." + key)}
        </button>
      ))}
    </div>
  );
  const turnKeys = (by: (step: number) => void) => (
    <>
      <button type="button" className="mirror-turn" onClick={() => by(-1)} aria-label={t("mirror.left")}>
        <PixelIcon rows={ARROW_PX} dot={2} />
      </button>
      <button type="button" className="mirror-turn right" onClick={() => by(1)} aria-label={t("mirror.right")}>
        <PixelIcon rows={ARROW_BACK_PX} dot={2} />
      </button>
    </>
  );

  return (
    <aside className="settings-panel mirror-panel" aria-label={t("mirror.title")} aria-hidden={!open} inert={!open}>
      <div className="panel-heading">
        <span className="panel-mark">
          <PixelIcon rows={MIRROR_PX} dot={2} pal={STAR_PAL} />
          {t("mirror.title")}
        </span>
        {/* the purse, in view while the wardrobe quotes its prices */}
        <b className="mirror-watts">{watts} W</b>
        <button type="button" onClick={onClose} aria-label={t("common.close")}>
          ×
        </button>
      </div>

      <div className="mirror-names">
        <NameField open={open} label={t("mirror.name")} value={name} placeholder={t("mirror.name.placeholder")} clean={trimmed} onKeep={onName} />
        <NameField open={open} label={t("mirror.slot.cat")} value={cat.name} placeholder={t("pet.you")} clean={petName} onKeep={onCatName} />
      </div>

      {tab === "cat" ? (
        <CatPage key={visit} cat={cat} owned={owned} watts={watts} open={open} tabs={tabRow} turnKeys={turnKeys} onHave={onCat} t={t} />
      ) : (
        <>
      <div
        className="mirror-stage"
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button")) return;
          dragX.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={drag}
        onPointerUp={() => (dragX.current = null)}
        onPointerCancel={() => (dragX.current = null)}
      >
        <Figure look={draft} face={face} walking={open && walking} label={t("mirror.you")} />
        {turnKeys(turn)}
        <button type="button" className="mirror-walk" aria-pressed={walking} onClick={() => setWalking((w) => !w)}>
          {t("mirror.walk")}
        </button>
      </div>

      <div className="mirror-row">
        <p className="mirror-say" aria-live="polite">
          <strong>{head ? nameOf(head) : t("mirror.slot.dye")}</strong>
          {head ? t(`part.${head.id}.line`) : t("mirror.dye.line")}
        </p>
        <div className="mirror-pick" role="group" aria-label={t("mirror.which")}>
          <button type="button" aria-pressed={!mine} disabled={tab === "dye"} onClick={() => setMine(false)}>
            {t("mirror.all")}
          </button>
          <button type="button" aria-pressed={mine} disabled={tab === "dye"} onClick={() => setMine(true)}>
            {t("mirror.mine")}
          </button>
        </div>
      </div>

      {tabRow}

      <div ref={gridRef} className={"mirror-grid" + (tab === "dye" ? " dye" : "")}>
        {tab !== "dye" &&
          shown(tab).map((o) => (
            <Cell
              key={o.id}
              look={{ ...draft, [tab]: o.value }}
              back={o.id === "acc.backpack"}
              active={draft[tab] === o.value}
              worn={worn[tab] === o.value}
              price={isMine(o) ? 0 : o.cost}
              label={nameOf(o)}
              wornLabel={t("mirror.wearing")}
              onPick={() => tryOn({ [tab]: o.value })}
            />
          ))}
        {tab !== "dye" && mine && !SHELF[tab].some((o) => owned.includes(o.id)) && (
          <p>{say("mirror.mine.none", slotName(tab))}</p>
        )}
        {tab === "dye" &&
          DYES.map(({ key, slot, values }) => (
            <div key={key} className="mirror-dye" role="group" aria-label={slotName(slot)}>
              <h3>{slotName(slot)}</h3>
              {!takesDye(key, draft) ? (
                <p>{draft[slot] === "hat.none" ? t("mirror.dye.nohat") : say("mirror.dye.one", nameOf(itemOf(slot, draft)))}</p>
              ) : (
                values.map((v) => (
                  <Cell
                    key={v}
                    look={{ ...draft, [key]: v }}
                    active={draft[key] === v}
                    worn={worn[key] === v}
                    price={0}
                    label={t((key === "hairInk" ? "mirror.hair." : "mirror.tone.") + v)}
                    wornLabel={t("mirror.wearing")}
                    onPick={() => tryOn({ [key]: v })}
                  />
                ))
              )}
            </div>
          ))}
      </div>

      {(bill.length > 0 || bought.length > 0) && (
        <div className="mirror-bill" aria-live="polite">
          {bill.length > 0 ? (
            <>
              <p>{t("mirror.bill")}</p>
              {bill.map(({ slot, item }) => (
                <div key={item.id}>
                  <span>{nameOf(item)}</span>
                  <b>{item.cost} W</b>
                  <button
                    type="button"
                    aria-label={say("mirror.drop", nameOf(item))}
                    onClick={() => tryOn({ [slot]: worn[slot] })}
                  >
                    <PixelIcon rows={CROSS_PX} dot={2} />
                  </button>
                </div>
              ))}
            </>
          ) : (
            <p>
              {t("mirror.bought")}
              <em>{bought.map(nameOf).join(t("mirror.and"))}</em>
            </p>
          )}
        </div>
      )}

      <div className="mirror-foot">
        <button type="button" onClick={shuffle}>
          {t("mirror.shuffle")}
        </button>
        <button type="button" disabled={same} onClick={() => tryOn(worn)}>
          {t("mirror.undo")}
        </button>
        <button type="button" className="mirror-wear" disabled={same || short > 0} onClick={wear}>
          {same
            ? t("mirror.wearing")
            : short > 0
              ? say("mirror.short", short)
              : cost > 0
                ? say(bill.length === 1 ? "mirror.buy.one" : "mirror.buy", bill.length, cost)
                : t("mirror.wear")}
        </button>
      </div>
        </>
      )}
    </aside>
  );
}
