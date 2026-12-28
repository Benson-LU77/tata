"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PhotoBox } from "../lib/bridge/types";
import { logDebug } from "../lib/debuglog";
import { todayStamp } from "../lib/notes/doc-store";
import { closeEyes, composeYou, type YouLook } from "../lib/city/sprites/compose";
import { catSpots, CLOSE, closeKey, keptLive, keptSpots, keptStill, layOut, snow, type Spot } from "../lib/notes/camera-art";
import { keepsake, photoName, pixelated, remembered, sheet } from "../lib/notes/photo";
import { calm, lineWidth, over, useDotRoom } from "./dot-room";
import { PetKey, usePurr, type PetAtHand } from "./pet-key";

/** what is known about the open page's photo. "none" is only ever said after
 *  looking: a photo that would not open is "unread", and nothing may be put
 *  on top of it by mistake */
type Known =
  | { page: string; is: "none" | "unread" }
  | { page: string; is: "there"; dots: string };

const dayOf = (name: string) => name.match(/\d{4}-\d{2}-\d{2}/)?.[0];

export function usePagePhoto(box: PhotoBox | null, file: string | null) {
  // a fresh page has no name yet, but it already belongs to today
  const page = file ?? todayStamp();
  const [known, setKnown] = useState<Known | null>(null);
  /** the page whose day already has its photo on another page */
  const [spentOn, setSpentOn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<{ page: string; key: string } | null>(null);
  const [look, setLook] = useState(0);
  /* only the latest look or change may say what is there */
  const turn = useRef(0);

  useEffect(() => {
    if (!box) return;
    const mine = ++turn.current;
    void (async () => {
      let next: Known;
      try {
        const photo = await box.read(photoName(page));
        next = photo
          ? { page, is: "there", dots: await pixelated(photo) }
          : { page, is: "none" };
      } catch (err) {
        logDebug("photo", `${page}: ${String(err).slice(0, 60)}`);
        next = { page, is: "unread" };
      }
      let spent = false;
      if (next.is === "none" && dayOf(page)) {
        try {
          spent = (await box.list()).some((n) => dayOf(n) === dayOf(page) && n !== photoName(page));
        } catch {}
      }
      if (mine !== turn.current) return;
      setSpentOn(spent ? page : null);
      setKnown(next);
    })();
  }, [box, page, look]);

  const change = useCallback(
    async (on: string, work: () => Promise<Known>, failed: string): Promise<boolean> => {
      setBusy(true);
      setTrouble(null);
      try {
        const next = await work();
        // the reader may have turned the page meanwhile: that page's own look stands
        setKnown((cur) => (cur && cur.page !== on ? cur : next));
        turn.current += 1;
        return true;
      } catch (err) {
        logDebug("photo", `${on}: ${String(err).slice(0, 60)}`);
        setTrouble({ page: on, key: err instanceof Unopenable ? "photo.bad.open" : failed });
        setLook((n) => n + 1); // say what is really there now
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const put = useCallback(
    (on: string, picked: Blob) =>
      change(
        on,
        async () => {
          if (!box) throw new Error("no vault");
          let photo: Blob, dots: string;
          try {
            photo = await keepsake(picked);
            dots = await pixelated(photo);
          } catch (err) {
            throw new Unopenable(String(err));
          }
          await box.write(photoName(on), photo);
          // a photo is only on the page once it has been read back from it
          const back = await box.read(photoName(on));
          if (back?.size !== photo.size) throw new Error("did not land");
          return { page: on, is: "there", dots };
        },
        "photo.bad.save",
      ),
    [box, change],
  );

  const takeOff = useCallback(
    (on: string) =>
      change(
        on,
        async () => {
          if (!box) throw new Error("no vault");
          await box.remove(photoName(on));
          return { page: on, is: "none" };
        },
        "photo.bad.remove",
      ),
    [box, change],
  );

  const here = known?.page === page ? known : null;
  return {
    here,
    busy,
    spent: spentOn === page,
    trouble: trouble?.page === page ? trouble.key : null,
    /** looked, and neither this page nor its day has one */
    free: !busy && here?.is === "none" && spentOn !== page,
    put,
    takeOff,
    lookAgain: useCallback(() => setLook((n) => n + 1), []),
  };
}

class Unopenable extends Error {}

/** the day's photo on a page of the album: the same drawing the diary shows */
export function PhotoView({
  dots,
  title,
  day,
  look,
  pet,
  may,
  busy,
  onReplace,
  onTakeOff,
  onRetry,
  onClose,
  t,
}: {
  /** null = there is one, but it would not open */
  dots: string | null;
  title: string;
  /** written under it, like on the print */
  day: string;
  look: YouLook;
  pet: PetAtHand;
  /** today's can be changed; a past day's can only be taken off, as its words
   *  can no longer be changed either; in the demo city it is only looked at */
  may: "change" | "remove" | "look";
  busy: boolean;
  onReplace: () => void;
  onTakeOff: () => void;
  onRetry: () => void;
  onClose: () => void;
  t: (key: string) => string;
}) {
  const { stroke, purring } = usePurr(pet);
  const { wear } = pet;
  const [asking, setAsking] = useState(false);
  const selfRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const downRef = useRef<string | null>(null);
  const askedRef = useRef(0);
  const room = useDotRoom(selfRef);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // heard first and by nobody else: the book stays open
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const you = useMemo(() => {
    const awake = composeYou(look).you_S_i;
    return { awake, shut: closeEyes(awake) };
  }, [look]);
  const retryOnly = may !== "change" && !dots;
  const keys = asking || retryOnly || may === "change" ? 2 : may === "remove" ? 1 : 0;
  const l = useMemo(() => (room ? layOut("choose", room) : null), [room]);
  const s = useMemo(
    () => (l ? keptSpots(l, you.awake.length * 2, may === "look" && !!dots) : null),
    [l, dots, you, may],
  );

  useEffect(() => {
    const c = canvasRef.current?.getContext("2d", { willReadFrequently: true });
    if (!c || !room || !l || !s) return;
    const still = sheet(room.w, room.h);
    snow(still.ctx, room.w, room.h);
    still.ctx.translate(l.ox, l.oy);
    keptStill(still.ctx, l, s);
    const page = remembered(still);
    const heart = lineWidth(day) / room.u / 2 + 5;
    const quiet = calm();
    let shown = "";
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const beat = now % 4300;
      const fond = purring(now);
      const mood = { shut: fond || (!quiet && beat > 4150), wag: false, wear, heart: fond };
      const blink = !quiet && beat > 1900 && beat < 2040;
      const down = downRef.current;
      const key = `${mood.shut},${fond},${blink},${down}`;
      if (key === shown) return;
      shown = key;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(page(), 0, 0);
      c.translate(l.ox, l.oy);
      keptLive(c, s, { you: blink ? you.shut : you.awake, mood, down, keys, heart: dots ? heart : null });
      closeKey(c, CLOSE, down === "close");
    };
    raf = requestAnimationFrame(tick);
    // emptied by a reset of the graphics chip: drawn again
    const again = () => {
      shown = "";
    };
    c.canvas.addEventListener("contextrestored", again);
    window.addEventListener("webglcontextrestored", again, true);
    return () => {
      cancelAnimationFrame(raf);
      c.canvas.removeEventListener("contextrestored", again);
      window.removeEventListener("webglcontextrestored", again, true);
    };
  }, [room, l, s, you, day, keys, dots, wear, purring]);

  const ask = (yes: boolean) => {
    askedRef.current = performance.now();
    setAsking(yes);
  };
  /** "remove" is asked where "remove" was pressed: a quick second tap of the
   *  same finger has not answered yet. By when the finger came down, not by
   *  when a busy phone got round to it */
  const settled = (e: { timeStamp: number }) => e.timeStamp - askedRef.current > 400;
  const place = (at: Spot) => (room && l ? over(room, l, at) : {});
  const press = (name: string | null) => {
    downRef.current = name;
  };

  return createPortal(
    <div
      ref={selfRef}
      tabIndex={-1}
      className="camera kept"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()} // the book underneath must not hear this and shut
      onPointerDown={(e) => press((e.target as Element).closest<HTMLButtonElement>("button:not(:disabled)")?.dataset.key ?? null)}
      onPointerUp={() => press(null)}
      onPointerCancel={() => press(null)}
    >
      {room && (
        <canvas ref={canvasRef} width={room.w} height={room.h} style={{ width: room.w * room.u, height: room.h * room.u }} aria-hidden="true" />
      )}
      {dots && s && (
        // eslint-disable-next-line @next/next/no-img-element -- drawn here, nothing to optimise
        <img src={dots} alt={title} style={place(s.photo)} />
      )}
      {s && (
        <>
          <button type="button" style={place(CLOSE)} onClick={onClose} aria-label={t("common.close")} data-key="close" />
          <PetKey name={pet.name} style={place(catSpots.kept(s))} onStroke={stroke} />
          {!dots && (
            <p className="cam-dark" style={place(s.photo)}>
              {t("photo.bad.read")}
            </p>
          )}
          {dots && (
            <p className="cam-line cam-day" style={place(s.date)}>
              {day}
            </p>
          )}
          {asking && (
            <p role="status" className="cam-line kept-ask" style={place(s.say)}>
              {t(may === "change" ? "photo.sure" : "photo.sure.past")}
            </p>
          )}
          {asking ? (
            <>
              <button type="button" className="cam-key" style={place(s.yes)} onClick={() => ask(false)} data-key="yes">
                {t("photo.sure.no")}
              </button>
              <button type="button" className="cam-key" style={place(s.no)} disabled={busy} onClick={(e) => settled(e) && onTakeOff()} data-key="no">
                {t("photo.sure.yes")}
              </button>
            </>
          ) : (
            <>
              {(may === "change" || retryOnly) && (
                <button type="button" className="cam-key" style={place(s.yes)} disabled={busy} onClick={dots ? onReplace : onRetry} data-key="yes">
                  {t(busy ? "photo.busy" : dots ? "photo.replace" : "photo.retry")}
                </button>
              )}
              {may === "change" && (
                <button type="button" className="cam-key" style={place(s.no)} disabled={busy} onClick={(e) => settled(e) && ask(true)} data-key="no">
                  {t("photo.remove")}
                </button>
              )}
              {may === "remove" && dots && (
                <button type="button" className="cam-key" style={place(s.off)} disabled={busy} onClick={(e) => settled(e) && ask(true)} data-key="off">
                  {t("photo.remove")}
                </button>
              )}
              {retryOnly && (
                <button type="button" className="cam-key" style={place(s.no)} onClick={onClose} data-key="no">
                  {t("common.close")}
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>,
    document.body,
  );
}
