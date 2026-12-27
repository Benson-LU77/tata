"use client";

/**
 * The Mirror — where you decide how the amber figure walks its city.
 * A draft look previews live on a small canvas (composed exactly like the
 * atlas, amber remap and all); nothing changes outside until "Wear it".
 * Silhouettes (hats, hair, accessories) can cost Watts; the amber tone
 * itself is free forever — amber is not for sale, in any direction.
 */

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { COAT_INKS, composeYou, type YouLook } from "../lib/city/sprites/compose";
import { FIGURE_H, FIGURE_W, PARTS, type PartSlot } from "../lib/city/sprites/parts";
import { AMBER_INK } from "../lib/city/sprites/ink";
import { MIRROR_PX, STAR_PAL } from "../lib/game/star";
import { PixelIcon } from "./pixel-icon";

const SLOTS: PartSlot[] = ["hat", "hair", "acc"];

export function MirrorPanel({
  open,
  look,
  owned,
  watts,
  name,
  onClose,
  onUnlock,
  onWear,
  onName,
  t,
}: {
  open: boolean;
  look: YouLook;
  owned: string[];
  watts: number;
  name: string;
  onClose: () => void;
  onUnlock: (id: string, cost: number) => void;
  onWear: (look: YouLook) => void;
  onName: (name: string) => void;
  t: (key: string) => string;
}) {
  const [draft, setDraft] = useState<YouLook>(look);
  const [nameDraft, setNameDraft] = useState(name);
  // reset the drafts each time the Mirror opens (setState-during-render
  // is React's endorsed pattern for derived resets — no effect cascade)
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(look);
      setNameDraft(name);
    }
  }
  /* commit wherever the field ends its life: blur, Enter, or the panel
     closing — iOS taps never blur an input, so blur alone lost names */
  const nameDraftRef = useRef(nameDraft);
  const nameRef = useRef(name);
  const onNameRef = useRef(onName);
  useEffect(() => {
    nameDraftRef.current = nameDraft;
    nameRef.current = name;
    onNameRef.current = onName;
  });
  const commitName = useCallback(() => {
    const v = nameDraftRef.current.trim();
    if (v !== nameRef.current) onNameRef.current(v);
  }, []);
  useEffect(() => {
    if (!open) commitName();
  }, [open, commitName]);

  const frames = useMemo(() => {
    const all = composeYou(draft);
    return [all.you_S_i, all.you_S_a, all.you_S_i, all.you_S_b];
  }, [draft]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!open) return;
    let fi = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      const rows = frames[fi % frames.length];
      // whole canvas pixels per drawn pixel; the figure stands centred
      const sc = Math.floor(Math.min(canvas.width / FIGURE_W, canvas.height / FIGURE_H));
      const ox = Math.floor((canvas.width - FIGURE_W * sc) / 2);
      const oy = Math.floor((canvas.height - FIGURE_H * sc) / 2);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x += 1) {
          if (row[x] === ".") continue;
          ctx.fillStyle = AMBER_INK[Number(row[x])];
          ctx.fillRect(ox + x * sc, oy + y * sc, sc, sc);
        }
      });
      fi += 1;
    };
    draw();
    const id = window.setInterval(draw, 420);
    return () => window.clearInterval(id);
  }, [open, frames]);

  const isOwned = (id: string, cost: number) => cost === 0 || owned.includes(id);
  const pick = (slot: PartSlot, id: string) => setDraft((d) => ({ ...d, [slot]: id }));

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
      <div className="panel-scroll">
      <label className="mirror-name">
        <span>{t("mirror.name")}</span>
        <input
          type="text"
          value={nameDraft}
          maxLength={16}
          placeholder={t("mirror.name.placeholder")}
          onChange={(e) => setNameDraft(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return; // picking a candidate
            if (e.key === "Enter") {
              commitName();
              (e.target as HTMLInputElement).blur();
            }
          }}
          spellCheck={false}
        />
      </label>
      <div className="mirror-body">
        <canvas ref={canvasRef} className="mirror-preview" width={96} height={156} aria-label="Your figure" />
        <div className="mirror-controls">
          {SLOTS.map((slot) => (
            <div key={slot} className="mirror-row">
              <span className="mirror-row-title">{t("mirror.slot." + slot)}</span>
              <div className="mirror-options">
                {PARTS.filter((p) => p.slot === slot).map((p) => {
                  const unlocked = isOwned(p.id, p.cost);
                  const active = draft[slot] === p.id;
                  const name = t("part." + p.id + ".name") !== "part." + p.id + ".name" ? t("part." + p.id + ".name") : p.name;
                  const line = t("part." + p.id + ".line") !== "part." + p.id + ".line" ? t("part." + p.id + ".line") : p.line;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={"mirror-opt" + (active ? " active" : "") + (unlocked ? "" : " locked")}
                      title={line}
                      // trying on is free — the till only rings at "Wear it"
                      onClick={() => pick(slot, p.id)}
                    >
                      {name}
                      {!unlocked && <em> {p.cost}W</em>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="mirror-row">
            <span className="mirror-row-title">{t("mirror.slot.amber")}</span>
            <div className="mirror-options">
              {[0, 1, 2, 3].map((tone) => (
                <button
                  key={tone}
                  type="button"
                  className={"mirror-opt tone" + (draft.tone === tone ? " active" : "")}
                  aria-label={`${t("mirror.tone.aria")} ${tone + 1}`}
                  onClick={() => setDraft((d) => ({ ...d, tone: tone as YouLook["tone"] }))}
                >
                  <span
                    className="tone-chip"
                    style={{ background: AMBER_INK[Number(COAT_INKS[tone])] }}
                  />
                </button>
              ))}
            </div>
          </div>
          {(() => {
            /* whatever in the draft isn't yours yet gets bought here,
               in one press — or the press stays out of reach */
            const pending = SLOTS.map((slot) => PARTS.find((p) => p.id === draft[slot])).filter(
              (p): p is (typeof PARTS)[number] => Boolean(p && !isOwned(p.id, p.cost)),
            );
            const cost = pending.reduce((s, p) => s + p.cost, 0);
            return (
              <button
                type="button"
                className="mirror-wear"
                disabled={watts < cost}
                onClick={() => {
                  for (const p of pending) onUnlock(p.id, p.cost);
                  onWear(draft);
                }}
              >
                {cost > 0 ? `${t("mirror.wear")} · ${cost} W` : t("mirror.wear")}
              </button>
            );
          })()}
        </div>
      </div>
      </div>
    </aside>
  );
}
