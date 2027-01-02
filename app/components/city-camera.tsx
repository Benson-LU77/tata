"use client";

/**
 * A picture of the city. Everything that lies over it goes away but the
 * shutter and the way out, the street stands still, and the lens stays yours:
 * fingers go through to the city underneath. What comes out is the city
 * alone; the print it is shown on is only for looking at.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { canShare, keepPicture, openPictureSettings, sharePicture, type Kept } from "../lib/bridge/picture";
import { nativeAvailable } from "../lib/bridge/native";
import { covered } from "../lib/city/covered";
import { aimOver, cardSpots, closeAt, cutOut, printLive, printStill, shutterAt } from "../lib/city/photo-art";
import type { PetWear } from "../lib/city/sprites/pet";
import { logDebug } from "../lib/debuglog";
import { remembered, sheet } from "../lib/notes/photo";
import type { Spot } from "../lib/notes/camera-art";
import { calm, lineWidth, useDotRoom } from "./dot-room";

type Shot = { url: string; blob: Blob; name: string; day: string; aspect: number };
type Say = Kept | "saving" | "unshared" | null;

const two = (n: number) => String(n).padStart(2, "0");
/** keys that still turn the lens; the rest would open something behind */
const LENS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "q", "Q", "e", "E"]);

export function CityCamera({ t, wear, take, onSound, onClose }: {
  t: (key: string) => string;
  wear: PetWear;
  take: () => HTMLCanvasElement | null;
  onSound: (what: "shutter" | "settle" | "click") => void;
  onClose: () => void;
}) {
  const selfRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const room = useDotRoom(selfRef);
  const [shot, setShot] = useState<Shot | null>(null);
  const [say, setSay] = useState<Say>(null);
  const [share] = useState(canShare);
  const downRef = useRef<string | null>(null);
  const flashRef = useRef(-1e9);
  const keptAtRef = useRef(0);
  const workingRef = useRef(false);
  const goneRef = useRef(false);

  const spots = useMemo(() => room && shot && cardSpots(room, shot.aspect, lineWidth(shot.day) / room.u), [room, shot]);
  const words =
    say === "kept" ? t(nativeAvailable() ? "shot.kept" : "shot.down")
    : say === "refused" ? t("shot.refused")
    : say === "failed" ? t("shot.failed")
    : say === "unshared" ? t("shot.unshared")
    : "";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (!shot && LENS.has(e.key)) return;
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, shot]);

  useEffect(() => {
    goneRef.current = false;
    return () => {
      goneRef.current = true;
    };
  }, []);
  useEffect(() => {
    if (!shot) return;
    covered.now = true;
    return () => {
      covered.now = false;
      URL.revokeObjectURL(shot.url);
    };
  }, [shot]);

  /* ── the drawing ── */
  const kept = say === "kept";
  useEffect(() => {
    const c = canvasRef.current?.getContext("2d");
    if (!c || !room) return;
    const quiet = calm();
    const dots = (text: string) => lineWidth(text) / room.u;
    let backdrop: (() => HTMLCanvasElement) | null = null;
    if (spots) {
      const under = sheet(room.w, room.h);
      printStill(under.ctx, room, spots);
      backdrop = remembered(under);
    }
    let raf = 0;
    let last = -1e9;
    const began = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 45) return;
      last = now;
      c.clearRect(0, 0, room.w, room.h);
      const since = now - flashRef.current;
      const down = downRef.current;
      if (backdrop && spots && shot) {
        c.drawImage(backdrop(), 0, 0);
        const beat = now % 4300;
        printLive(c, room, spots, {
          mood: { shut: kept || (!quiet && beat > 4150), wag: false, wear, heart: kept },
          down, kept, share, since: quiet ? 1e9 : now - keptAtRef.current,
          speech: words ? Math.ceil(dots(words)) + 20 : 0,
        });
      } else aimOver(c, room, down, quiet ? 0 : Math.max(0, 4 - Math.floor((now - began) / 45)));
      if (!quiet && !shot && since < 220) {
        c.globalAlpha = since < 80 ? 0.9 : since < 150 ? 0.55 : 0.2;
        c.fillStyle = "#f2f3f5";
        c.fillRect(0, 0, room.w, room.h);
        c.globalAlpha = 1;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [room, spots, shot, kept, words, wear, share]);

  /* ── what the keys do ── */
  /** one thing at a time, however fast the finger */
  const alone = useCallback(async (work: () => Promise<void>) => {
    if (workingRef.current) return;
    workingRef.current = true;
    try {
      await work();
    } finally {
      workingRef.current = false;
    }
  }, []);

  const shoot = () =>
    alone(async () => {
      const glass = take();
      if (!glass || !room) return logDebug("picture", "nothing on the glass");
      const cut = cutOut(room, glass);
      const { canvas: picture, ctx } = sheet(cut.w, cut.h);
      ctx.drawImage(glass, -cut.x, -cut.y);
      flashRef.current = performance.now();
      onSound("shutter");
      const at = new Date();
      const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/png"));
      if (!blob || goneRef.current) return;
      const date = [at.getFullYear(), two(at.getMonth() + 1), two(at.getDate())];
      setSay(null);
      setShot({
        url: URL.createObjectURL(blob),
        blob,
        name: `Tata ${date.join("-")} ${two(at.getHours())}.${two(at.getMinutes())}.${two(at.getSeconds())}.png`,
        day: date.join("."),
        aspect: picture.width / picture.height,
      });
    });

  const save = (it: Shot) =>
    alone(async () => {
      setSay("saving");
      const how = await keepPicture(it.blob, it.name);
      if (goneRef.current) return;
      keptAtRef.current = performance.now();
      setSay(how);
      if (how === "kept") onSound("settle");
    });

  const pass = (it: Shot) =>
    alone(async () => {
      const went = await sharePicture(it.blob, it.name);
      if (!goneRef.current && !went) setSay("unshared");
    });

  const again = () => {
    if (workingRef.current) return;
    onSound("click");
    setShot(null);
    setSay(null);
  };

  const place = (s: Spot) =>
    room ? { left: s.x * room.u, top: s.y * room.u, width: s.w * room.u, height: s.h * room.u } : {};
  const press = (name: string | null) => {
    downRef.current = name;
  };

  return createPortal(
    <div
      ref={selfRef}
      tabIndex={-1}
      className={"camera" + (shot ? " camera--print" : " camera--aim")}
      role="dialog"
      aria-modal={shot !== null}
      aria-label={t("shot.key")}
      onPointerDown={(e) => press((e.target as Element).closest<HTMLButtonElement>("button:not(:disabled)")?.dataset.key ?? null)}
      onPointerUp={() => press(null)}
      onPointerCancel={() => press(null)}
      onPointerLeave={() => press(null)}
    >
      {room && (
        <canvas ref={canvasRef} width={room.w} height={room.h} style={{ width: room.w * room.u, height: room.h * room.u }} aria-hidden="true" />
      )}
      {room && (
        <button type="button" style={place(closeAt(room))} onClick={onClose} aria-label={t("common.close")} data-key="close" />
      )}
      {room && !shot && (
        <button type="button" className="cam-shutter" style={place(shutterAt(room))} onClick={() => void shoot()} aria-label={t("cam.shoot")} data-key="shutter" />
      )}
      {room && shot && spots && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot.url} style={place(spots.photo)} alt={t("shot.alt")} draggable={false} />
          <p className="cam-line cam-day" style={place(spots.date)}>{shot.day}</p>
          <p role="status" className="cam-line" style={place({ ...spots.said, w: words ? Math.ceil(lineWidth(words) / room.u) + 20 : 1, h: 19 })}>
            {words}
          </p>
          {say === "refused" && nativeAvailable() ? (
            <button type="button" className="cam-key" style={place(spots.save)} onClick={openPictureSettings} data-key="save">
              {t("shot.settings")}
            </button>
          ) : (
            <button type="button" className={"cam-key" + (kept ? " cam-key--done" : "")} style={place(spots.save)} disabled={kept || say === "saving"} onClick={() => void save(shot)} data-key="save">
              {t(kept ? "shot.saved" : "shot.save")}
            </button>
          )}
          {share && (
            <button type="button" className="cam-key" style={place(spots.share)} onClick={() => void pass(shot)} data-key="share">
              {t("shot.share")}
            </button>
          )}
          <button type="button" className="cam-key" style={place(share ? spots.again : spots.onlyAgain)} onClick={again} data-key="again">
            {t("cam.again")}
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}
