"use client";

/**
 * The mirror's last page: your cat. What it is called, how well it knows you,
 * and what you can get it. Works like the wardrobe beside it: things are tried
 * on for nothing, what is not yours yet goes on a bill, and one button pays.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Closeness } from "../lib/city/pet";
import { composePet, PET_WEARS, type PetWear } from "../lib/city/sprites/pet";
import { ALL_INK } from "../lib/city/sprites/ink";
import { PET_THINGS_PX } from "../lib/city/sprites/petthings";
import { PET_GOODS } from "../lib/game/cat";
import { PixelIcon } from "./pixel-icon";

/** what it has on, and which bed stands in the street */
export type CatSet = { wear: PetWear; house: boolean };
export type YourCat = CatSet & {
  /** "" until you have called it something */
  name: string;
  days: number;
  close: Closeness;
};

const TURN = ["S", "E", "N", "W"] as const;
const STRIDE = ["a", "i", "b", "i"] as const;
const DOT = 6;
const CROSS_PX = ["6...6", ".6.6.", "..6..", ".6.6.", "6...6"];

const costOf = (id: string) => PET_GOODS.find((g) => g.id === id)?.watts ?? 0;
/** what came with it */
const GIVEN = ["cat.collar", "cat.box"];
const SHELF = ["cat.collar", "cat.bow", "cat.scarf", "cat.yarn", "cat.post", "cat.box", "cat.house"];
const wearOf = (id: string): PetWear | null => PET_WEARS.find((w) => id === `cat.${w}`) ?? null;
const THING: Record<string, { rows: string[]; dot: number }> = {
  "cat.yarn": { rows: PET_THINGS_PX.pet_yarn, dot: 3 },
  "cat.post": { rows: PET_THINGS_PX.pet_post, dot: 2 },
  "cat.box": { rows: PET_THINGS_PX.orn_petbox, dot: 2 },
  "cat.house": { rows: PET_THINGS_PX.orn_pethouse, dot: 2 },
};

function CatFigure({ wear, close, face, walking, label }: { wear: PetWear; close: Closeness; face: number; walking: boolean; label: string }) {
  const [beat, setBeat] = useState(0);
  const cast = useMemo(() => composePet(wear, close), [wear, close]);
  useEffect(() => {
    if (!walking) return;
    const id = window.setInterval(() => setBeat((b) => b + 1), 190);
    return () => window.clearInterval(id);
  }, [walking]);
  const dir = TURN[face];
  const rows = cast[`pet_${dir === "W" ? "E" : dir}_${walking ? STRIDE[beat % STRIDE.length] : "i"}`] ?? cast.pet_S_i;
  return (
    <span className={"cat-figure" + (dir === "W" ? " west" : "")} role="img" aria-label={label}>
      <PixelIcon rows={rows} dot={DOT} pal={ALL_INK} />
    </span>
  );
}

export function CatPage({
  cat,
  owned,
  watts,
  open,
  tabs,
  turnKeys,
  onHave,
  t,
}: {
  cat: YourCat;
  owned: string[];
  watts: number;
  open: boolean;
  /** the mirror's own row of tabs: it stands in the same place on every page */
  tabs: ReactNode;
  turnKeys: (turn: (by: number) => void) => ReactNode;
  /** pay for what is new and use it all; false = it did not happen */
  onHave: (set: CatSet, buying: { id: string; cost: number }[]) => boolean;
  t: (key: string) => string;
}) {
  const [draft, setDraft] = useState<CatSet>({ wear: cat.wear, house: cat.house });
  const [toys, setToys] = useState<string[]>([]);
  const [last, setLast] = useState(`cat.${cat.wear}`);
  const [bought, setBought] = useState<string[]>([]);
  const [face, setFace] = useState(0);
  const [walking, setWalking] = useState(false);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const say = (key: string, n: string | number, w: string | number = "") =>
    t(key).replace("{n}", String(n)).replace("{w}", String(w));
  const name = cat.name || t("pet.you");
  const isMine = (id: string) => GIVEN.includes(id) || owned.includes(id);
  const picked = (id: string) => {
    const wear = wearOf(id);
    if (wear) return draft.wear === wear;
    if (id === "cat.box") return !draft.house;
    if (id === "cat.house") return draft.house;
    return isMine(id) || toys.includes(id);
  };
  /** out in the city already */
  const used = (id: string) => {
    const wear = wearOf(id);
    if (wear) return cat.wear === wear;
    return id === "cat.house" ? cat.house : id === "cat.box" ? !cat.house : owned.includes(id);
  };
  const pick = (id: string) => {
    setBought([]);
    setLast(id);
    const wear = wearOf(id);
    if (wear) setDraft((d) => ({ ...d, wear }));
    else if (id === "cat.box" || id === "cat.house") setDraft((d) => ({ ...d, house: id === "cat.house" }));
    else if (!isMine(id)) setToys((list) => (list.includes(id) ? list.filter((o) => o !== id) : [...list, id]));
  };
  const drop = (id: string) => {
    if (wearOf(id)) setDraft((d) => ({ ...d, wear: cat.wear }));
    else if (id === "cat.house") setDraft((d) => ({ ...d, house: cat.house }));
    else setToys((list) => list.filter((o) => o !== id));
  };

  const bill = SHELF.filter((id) => !isMine(id) && picked(id));
  const cost = bill.reduce((sum, id) => sum + costOf(id), 0);
  const short = cost - watts;
  const same = draft.wear === cat.wear && draft.house === cat.house && bill.length === 0;
  const have = () => {
    if (!onHave(draft, bill.map((id) => ({ id, cost: costOf(id) })))) return;
    setToys([]);
    setBought(bill);
  };

  return (
    <>
      <div className="mirror-stage cat-stage">
        <CatFigure wear={draft.wear} close={cat.close} face={face} walking={open && walking} label={name} />
        <div className="cat-tag">
          <strong>{name}</strong>
          <span>
            {t(`pet.close.${cat.close}`)}
            {cat.days > 0 && <em>{say(cat.days === 1 ? "pet.days.one" : "pet.days", cat.days)}</em>}
          </span>
          <span className="cat-steps" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => <i key={i} className={i <= cat.close ? "on" : undefined} />)}
          </span>
        </div>
        {turnKeys((by) => setFace((f) => (f + by + TURN.length) % TURN.length))}
        <button type="button" className="mirror-walk" aria-pressed={walking} onClick={() => setWalking((w) => !w)}>
          {t("mirror.walk")}
        </button>
      </div>

      <div className="mirror-row cat-row">
        <p className="mirror-say" aria-live="polite">
          <strong>{t(`${last}.name`)}</strong>
          {t(`${last}.line`)}
        </p>
      </div>

      {tabs}

      <div ref={gridRef} className="mirror-grid cat-grid">
        {SHELF.map((id) => {
          const wear = wearOf(id);
          const art = wear ? { rows: composePet(wear).pet_S_i, dot: 3 } : THING[id];
          return (
            <button
              key={id}
              type="button"
              className="mirror-cell"
              aria-pressed={picked(id)}
              aria-label={t(`${id}.name`) + (isMine(id) ? (used(id) ? ` · ${t("pet.using")}` : "") : ` ${costOf(id)} W`)}
              onClick={() => pick(id)}
            >
              <span>
                <PixelIcon rows={art.rows} dot={art.dot} pal={ALL_INK} />
              </span>
              <small className={isMine(id) && used(id) ? "worn" : undefined}>{isMine(id) ? "" : `${costOf(id)} W`}</small>
            </button>
          );
        })}
      </div>

      {(bill.length > 0 || bought.length > 0) && (
        <div className="mirror-bill" aria-live="polite">
          {bill.length > 0 ? (
            <>
              <p>{t("mirror.bill")}</p>
              {bill.map((id) => (
                <div key={id}>
                  <span>{t(`${id}.name`)}</span>
                  <b>{costOf(id)} W</b>
                  <button type="button" aria-label={say("mirror.drop", t(`${id}.name`))} onClick={() => drop(id)}>
                    <PixelIcon rows={CROSS_PX} dot={2} />
                  </button>
                </div>
              ))}
            </>
          ) : (
            <p>
              {t("mirror.bought")}
              <em>{bought.map((id) => t(`${id}.name`)).join(t("mirror.and"))}</em>
            </p>
          )}
        </div>
      )}

      <div className="mirror-foot">
        <button
          type="button"
          disabled={same}
          onClick={() => {
            setDraft({ wear: cat.wear, house: cat.house });
            setToys([]);
          }}
        >
          {t("mirror.undo")}
        </button>
        <button type="button" className="mirror-wear" disabled={same || short > 0} onClick={have}>
          {same
            ? t("pet.using")
            : short > 0
              ? say("mirror.short", short)
              : cost > 0
                ? say(bill.length === 1 ? "pet.buy.one" : "pet.buy", bill.length, cost)
                : t("pet.use")}
        </button>
      </div>
    </>
  );
}
