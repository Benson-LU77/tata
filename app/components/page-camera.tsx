"use client";

/**
 * Tata's own camera. The frame has the shape of the photo on the page, so
 * what is seen in it is what goes down: nothing is cut off afterwards. A
 * picture from the album goes through the same frame, and there you say
 * which part of it stays.
 *
 * The drawing is camera-art.ts; the buttons are real ones lying on top of it.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { closeEyes, composeYou, type YouLook } from "../lib/city/sprites/compose";
import { logDebug } from "../lib/debuglog";
import { calm, lineWidth, over, useDotRoom } from "./dot-room";
import { PetKey, usePurr, type PetAtHand } from "./pet-key";
import {
  aimLive,
  aimSpots,
  aimStill,
  albumLive,
  albumSpots,
  albumStill,
  bubble,
  catSpots,
  CLOSE,
  closeKey,
  fitLive,
  fitSpots,
  layOut,
  screenLight,
  shotLive,
  shotSpots,
  snow,
  type Mood,
  type Spot,
} from "../lib/notes/camera-art";
import { dimness, flashSays, hasLamp, knowsLamp, learntLamp, LIGHT_MS, setLamp, type Dimness, type Note } from "../lib/notes/flash";
import { chosen, clip, decode, DOTS_H, DOTS_W, dotMap, greyDots, inked, lightOf, remembered, sheet, toneOf, type Tone } from "../lib/notes/photo";

/** a whole picture, of which the page gets a part */
type Taken = { from: ImageData | HTMLImageElement; sw: number; sh: number; light: Float32Array; w: number; h: number };
type Step = { at: "aim" } | ({ at: "fit" } & Taken) | ({ at: "shot"; born: number } & Taken) | ({ at: "choose" } & Taken);

/** faces are above the middle of an upright photo, and in the middle of a wide one */
const startOf = (axis: "x" | "y" | null) => (axis === "x" ? 0.5 : 0.42);

/** what stands between us and a picture */
type Eye = "opening" | "open" | "refused" | "none";

/** what the lens is asked for */
const asked = (facing: "environment" | "user"): MediaTrackConstraints => ({
  facingMode: facing,
  width: { ideal: 1920 },
  height: { ideal: 1440 },
});
/** how long the cat stays on what it only says once */
const NOTE_MS = 5000;

const PRINT_MS = 750;
const DIM = 0.42;
/** a print comes out dark and clears in a few steps */
const CLEAR_MS = 700;

export function PageCamera({
  title,
  day,
  look,
  pet,
  onUse,
  onShot,
  onClose,
  t,
}: {
  title: string;
  /** what is written under the photo as it comes out */
  day: string;
  look: YouLook;
  pet: PetAtHand;
  /** true once the photo is on the page */
  onUse: (photo: Blob) => Promise<boolean>;
  /** the shutter has fallen, and there is a picture */
  onShot?: () => void;
  onClose: () => void;
  t: (key: string) => string;
}) {
  const { stroke, purring } = usePurr(pet);
  const { wear } = pet;
  const [step, setStep] = useState<Step>({ at: "aim" });
  const [eye, setEye] = useState<Eye>("opening");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  /** something went wrong, in the cat's words */
  const [woe, setWoe] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** the flash: asked for, there to be had, and up this very moment */
  const [lit, setLit] = useState(false);
  const [lamp, setHasLamp] = useState(false);
  const [firing, setFiring] = useState(false);
  const [dark, setDark] = useState(false);
  const [note, setNote] = useState<Note>(() => (knowsLamp() ? null : "first"));
  const [out, setOut] = useState(false); // the photo has come all the way out

  const selfRef = useRef<HTMLDivElement | null>(null);
  const room = useDotRoom(selfRef);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pickRef = useRef<HTMLInputElement | null>(null);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  /** the phone's own picker is up, perhaps with its own camera in it */
  const pickingRef = useRef(false);
  const downRef = useRef<string | null>(null);
  const alongRef = useRef(0.42);
  const dirtyRef = useRef(true);
  const flashRef = useRef(-1e9);
  const dimRef = useRef<Dimness>({ dark: false, since: null });
  const outRef = useRef(false);
  const [axis, setAxis] = useState<"x" | "y" | null>("y");

  const scene = step.at;
  const l = useMemo(() => (room ? layOut(scene === "fit" ? "aim" : scene, room) : null), [scene, room]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // the book underneath stays open
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  /* ── the lens. Open while aiming and while looking at what was just taken
     (one more is a tap away), shut for the album and on leaving ── */
  const watching = scene !== "choose";
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!watching) return;
    let gone = false;
    let stream: MediaStream | null = null;
    const video = videoRef.current;
    const reopen = () => {
      if (!gone && !pickingRef.current && document.visibilityState === "visible") setAgain((n) => n + 1);
    };
    void (async () => {
      setEye("opening");
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("no lens here", "NotFoundError");
        const got = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: asked(facing),
        });
        if (gone || !video) {
          for (const track of got.getTracks()) track.stop();
          return;
        }
        stream = got;
        // the phone takes the lens back when it wants it for something else
        got.getVideoTracks()[0]?.addEventListener("ended", reopen);
        video.srcObject = got;
        await video.play();
        if (gone) return;
        setAxis(chosen(video.videoWidth, video.videoHeight, DOTS_H, 0).axis);
        setHasLamp(hasLamp(got.getVideoTracks()[0]));
        dimRef.current = { dark: false, since: null };
        setDark(false);
        setEye("open");
      } catch (err) {
        if (gone) return;
        logDebug("camera", String(err).slice(0, 80));
        const name = err instanceof DOMException ? err.name : "";
        setEye(name === "NotAllowedError" || name === "SecurityError" ? "refused" : "none");
      }
    })();
    const back = () => {
      if (document.visibilityState !== "visible" || !stream) return;
      if (stream.getVideoTracks()[0]?.readyState === "ended") reopen();
      else void video?.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", back);
    // a reset of the graphics chip leaves the lens running but showing nothing
    window.addEventListener("webglcontextrestored", reopen, true);
    const input = pickRef.current;
    const nothingPicked = () => {
      pickingRef.current = false;
      back();
    };
    input?.addEventListener("cancel", nothingPicked);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("webglcontextrestored", reopen, true);
      input?.removeEventListener("cancel", nothingPicked);
      for (const track of stream?.getTracks() ?? []) track.stop();
      if (video) video.srcObject = null;
    };
  }, [watching, facing, again]);

  const front = facing === "user";
  /** lit, and something there to light */
  const armed = lit && (front || lamp);
  useEffect(() => {
    if (!note || eye !== "open" || scene !== "aim") return;
    const over = window.setTimeout(() => setNote(null), NOTE_MS);
    return () => window.clearTimeout(over);
  }, [note, eye, scene]);

  /* ── the drawing ── */
  const you = useMemo(() => {
    const awake = composeYou(look).you_S_i;
    return { awake, shut: closeEyes(awake) };
  }, [look]);
  const tags = useMemo(() => [t("cam.album"), t("cam.flip")] as const, [t]);
  const says = woe ? t(woe) : t(scene === "shot" ? "cam.done" : scene === "fit" ? `cam.fit.${axis ?? "y"}` : eye === "refused" || eye === "none" ? "cam.instead" : (eye === "open" && flashSays({ front, lamp, lit, firing, dark, note })) || "cam.aim");
  const mirrored = front;

  useEffect(() => {
    outRef.current = out; // the bubble waits for its words, never the other way round
    dirtyRef.current = true;
  }, [out]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d", { willReadFrequently: true });
    if (!c || !room || !l) return;
    const units = (text: string) => lineWidth(text) / room.u;
    const still = sheet(room.w, room.h);
    snow(still.ctx, room.w, room.h);
    still.ctx.translate(l.ox, l.oy);
    if (scene === "aim" || scene === "fit") aimStill(still.ctx, l);
    if (scene === "choose") albumStill(still.ctx, l);
    const backdrop = remembered(still);

    const FINE = 2;
    const pane = sheet(DOTS_W * FINE, l.tall * FINE);
    let tone: Tone | null = null;
    let seen: HTMLCanvasElement | null = null;
    const throughLens = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth || !video.srcObject) return seen;
      const { videoWidth: sw, videoHeight: sh } = video;
      const { band, x, y } = chosen(sw, sh, l.tall, alongRef.current);
      const k = Math.max(DOTS_W / sw, DOTS_H / sh) * FINE;
      const p = pane.ctx;
      p.setTransform(1, 0, 0, 1, 0, 0);
      p.fillStyle = "#000";
      p.fillRect(0, 0, pane.canvas.width, pane.canvas.height);
      // over the picture's own width, so that `x` means the same in a mirror
      if (mirrored) p.setTransform(-1, 0, 0, 1, 2 * x * FINE + sw * k, 0);
      p.drawImage(video, x * FINE, y * FINE, sw * k, sh * k);
      const light = lightOf(p, DOTS_W, l.tall, FINE);
      const framed = light.subarray(band * DOTS_W, (band + DOTS_H) * DOTS_W);
      const now = toneOf(framed);
      if (!firing) {
        const dim = dimness(dimRef.current, framed.reduce((sum, v) => sum + v, 0) / framed.length, performance.now());
        if (dim.dark !== dimRef.current.dark) setDark(dim.dark);
        dimRef.current = dim;
      }
      // the light is followed, not jumped to: a flicker would run through every dot
      tone = tone
        ? { lo: tone.lo + (now.lo - tone.lo) * 0.25, span: tone.span + (now.span - tone.span) * 0.25 }
        : now;
      seen = inked(greyDots(light, DOTS_W, tone), DOTS_W, (row) => (row >= band && row < band + DOTS_H ? 1 : DIM)).canvas;
      return seen;
    };
    const lensWay = () => {
      const video = videoRef.current;
      return video?.videoWidth ? chosen(video.videoWidth, video.videoHeight, l.tall, alongRef.current) : { axis: null, band: 0 };
    };

    let cut: { key: string; art: () => HTMLCanvasElement } | null = null;
    /** the part that is kept; in the album with what lies around it, dimmed */
    const partOf = (s: Taken, around: boolean) => {
      const where = chosen(s.sw, s.sh, l.tall, alongRef.current);
      const key = `${where.x},${where.y},${where.band}`;
      if (cut?.key !== key) {
        const part = (rows: number, top: number) => {
          const light = new Float32Array(DOTS_W * rows);
          for (let y = 0; y < rows; y += 1) {
            const sy = top + y - where.y;
            if (sy < 0 || sy >= s.h) continue;
            light.set(s.light.subarray(sy * s.w - where.x, sy * s.w - where.x + DOTS_W), y * DOTS_W);
          }
          return light;
        };
        const kept = part(DOTS_H, where.band);
        const mine = toneOf(kept);
        cut = {
          key,
          art: remembered(around
            ? inked(greyDots(part(l.tall, 0), DOTS_W, mine), DOTS_W, (y) => (y >= where.band && y < where.band + DOTS_H ? 1 : DIM))
            : inked(greyDots(kept, DOTS_W, mine), DOTS_W)),
        };
      }
      return { ...where, art: cut.art() };
    };

    const quiet = calm();
    let last = 0;
    let raf = 0;
    let told = false;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!dirtyRef.current && now - last < 45) return;
      dirtyRef.current = false;
      last = now;
      const beat = now % 4300;
      const since = now - flashRef.current;
      // nobody keeps their eyes open in a flash
      const heart = purring(now);
      const mood: Mood = { shut: heart || (!quiet && (beat > 4150 || since < 420)), wag: !quiet && now % 2600 > 1900, wear, heart };
      const down = downRef.current;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(backdrop(), 0, 0);
      c.translate(l.ox, l.oy);
      const speech = Math.ceil(units(says)) + 20;
      const at = alongRef.current;
      const bob = !quiet && now % 1000 > 500 ? 1 : 0;
      if (step.at === "aim") {
        aimLive(c, l, { picture: throughLens(), axis: lensWay().axis, band: lensWay().band, at, bob, mood, down, tags: [units(tags[0]), units(tags[1])], still: eye !== "open", lit: armed });
        bubble(c, 114 - speech, 0, speech, "right");
      } else if (step.at === "fit") {
        const p = partOf(step, true);
        fitLive(c, l, { picture: p.art, band: p.band, axis: p.axis, at, bob, mood, down, lit: armed });
        bubble(c, 114 - speech, 0, speech, "right");
      } else if (step.at === "shot") {
        // it comes out in small pushes, like something with a motor in it
        const part = quiet ? 1 : Math.min(1, Math.max(0, Math.floor(((now - step.born) / PRINT_MS) * 18)) / 18);
        shotLive(c, l, {
          photo: partOf(step, false).art,
          dark: quiet ? 0 : Math.max(0, Math.ceil((1 - (now - step.born - PRINT_MS) / CLEAR_MS) * 5)) / 6,
          out: part,
          you: !quiet && beat > 1900 && beat < 2040 ? you.shut : you.awake,
          mood,
          down,
          twinkle: !quiet && now % 900 > 450,
          heart: outRef.current ? 94 + units(day) / 2 + 5 : null,
        });
        if (part >= 1) {
          if (outRef.current) bubble(c, 101, shotSpots(l).said, speech, "left");
          else if (!told) setOut((told = true));
        }
      } else {
        const p = partOf(step, true);
        albumLive(c, l, { picture: p.art, band: p.band, axis: p.axis, at, mood, down, bob });
      }
      closeKey(c, CLOSE, down === "close");
      if (firing && mirrored) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        screenLight(c, l, room);
      }
      if (!quiet && since < 180) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = since < 60 ? 0.9 : since < 120 ? 0.55 : 0.2;
        c.fillStyle = "#f2f3f5";
        c.fillRect(0, 0, room.w, room.h);
        c.globalAlpha = 1;
      }
    };
    dirtyRef.current = true;
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scene, step, room, l, you, says, tags, day, mirrored, eye, axis, wear, purring, armed, firing]);

  /* ── what the buttons do ── */
  const workingRef = useRef(false);
  /** one thing at a time, however fast the finger */
  const alone = useCallback(async (work: () => Promise<void>, ifNot: string) => {
    if (workingRef.current) return;
    workingRef.current = true;
    setBusy(true);
    setWoe(null);
    try {
      await work();
    } catch (err) {
      logDebug("camera", String(err).slice(0, 80));
      setWoe(ifNot);
    } finally {
      workingRef.current = false;
      setBusy(false);
    }
  }, []);

  /** the keys come up right where the shutter was: a finger that tapped it
   *  twice has not answered them yet */
  const settled = () => performance.now() - flashRef.current > 400;
  const print = (taken: Taken) => {
    setOut(false);
    setStep({ ...taken, at: "shot", born: performance.now() });
  };

  /** the light up, for as long as `work` takes */
  const inTheLight = async (work: () => void) => {
    const stream = videoRef.current?.srcObject;
    const track = !front && stream instanceof MediaStream ? stream.getVideoTracks()[0] : null;
    setFiring(true);
    try {
      // a lamp that fails is no reason to miss the picture
      if (track) await setLamp(track, asked(facing), true).catch((err) => logDebug("camera", `lamp: ${String(err).slice(0, 60)}`));
      await new Promise((done) => window.setTimeout(done, LIGHT_MS));
      work();
    } finally {
      setFiring(false);
      if (track) void setLamp(track, asked(facing), false).catch(() => {});
    }
  };

  const switchFlash = () => {
    learntLamp();
    if (!front && !lamp) {
      setNote(null);
      setWoe("cam.flash.none");
      return;
    }
    setWoe(null);
    setNote(lit ? "off" : null);
    setLit(!lit);
  };

  const shoot = () => alone(() => (armed ? inTheLight(take) : Promise.resolve().then(take)), "cam.bad.shot");
  const take = () => {
    const video = videoRef.current;
    if (!video || !l || eye !== "open" || !video.videoWidth) throw new Error("nothing to see yet");
    const { videoWidth: sw, videoHeight: sh } = video;
    // all of it, so that the frame can still be moved afterwards
    const { canvas, ctx } = sheet(sw, sh);
    // as it was seen: the front lens shows a mirror, so a mirror is kept
    if (mirrored) ctx.setTransform(-1, 0, 0, 1, sw, 0);
    ctx.drawImage(video, 0, 0, sw, sh);
    // from here on it is only numbers: nothing can empty it before it is saved
    const taken: Taken = { from: ctx.getImageData(0, 0, sw, sh), sw, sh, ...dotMap(canvas, sw, sh) };
    canvas.width = 0;
    // not one dot differs from the next: that is no picture, however dark the room
    if (taken.light.every((v) => v === taken.light[0])) throw new Error("the lens showed nothing");
    flashRef.current = performance.now();
    onShot?.();
    // it waits to be framed; one that fits as it is goes straight to print
    if (chosen(sw, sh, l.tall, 0).axis) setStep({ at: "fit", ...taken });
    else print(taken);
  };

  const open = (file: File) =>
    alone(async () => {
      const img = await decode(file);
      const { naturalWidth: sw, naturalHeight: sh } = img;
      const way = chosen(sw, sh, DOTS_H, 0).axis;
      const map = dotMap(img, sw, sh);
      alongRef.current = startOf(way);
      setAxis(way);
      setStep({ at: "choose", from: img, sw, sh, ...map });
    }, "cam.bad.open");

  const use = () =>
    alone(async () => {
      if (!l || step.at === "aim" || (step.at === "shot" && !out)) return;
      const blob = await clip(step.from, chosen(step.sw, step.sh, l.tall, alongRef.current).crop);
      if (!(await onUse(blob))) throw new Error("did not land");
      onClose();
    }, "cam.bad.save");

  const retake = () => {
    setWoe(null);
    setStep({ at: "aim" });
  };

  /* ── moving the frame ── */
  const dragRef = useRef<{ id: number; from: number; at: number } | null>(null);
  const slide = (to: number) => {
    alongRef.current = Math.min(1, Math.max(0, to));
    dirtyRef.current = true;
    sliderRef.current?.setAttribute("aria-valuenow", String(Math.round(alongRef.current * 100)));
  };
  const toAlbum = () => {
    pickingRef.current = true;
    pickRef.current?.click();
  };
  const along = () => {
    if (!l) return null;
    const video = videoRef.current;
    const [w, h] = step.at === "aim" ? [video?.videoWidth, video?.videoHeight] : [step.sw, step.sh];
    return w && h ? chosen(w, h, l.tall, alongRef.current) : null;
  };
  const onDrag = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (busy || dragRef.current) return; // the second finger does not count
      dragRef.current = { id: e.pointerId, from: axis === "x" ? e.clientX : e.clientY, at: alongRef.current };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const d = dragRef.current;
      const p = along();
      if (!d || d.id !== e.pointerId || !p?.axis || !room || !p.travel) return;
      const moved = ((p.axis === "x" ? e.clientX : e.clientY) - d.from) / room.u;
      slide(d.at + moved / p.travel);
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      if (dragRef.current?.id === e.pointerId) dragRef.current = null;
    },
    onPointerCancel: () => {
      dragRef.current = null;
    },
  };

  /* ── laying the buttons over their drawings ── */
  const place = (s: Spot): CSSProperties =>
    room && l ? over(room, l, s) : {};
  const press = (name: string | null) => {
    downRef.current = name;
    dirtyRef.current = true;
  };
  const speech = room ? Math.ceil(lineWidth(says) / room.u) + 20 : 0;
  const pairAt = l && (scene === "choose" ? albumSpots : scene === "shot" ? shotSpots : fitSpots)(l);
  const pane = l && (scene === "choose" ? albumSpots : aimSpots)(l).window;
  const movable = scene === "choose" || scene === "fit" || (scene === "aim" && axis !== null && eye === "open");

  return createPortal(
    <div
      ref={selfRef}
      tabIndex={-1}
      className={"camera" + (firing && front ? " alight" : "")}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()} // the book underneath must not hear this and shut
      onPointerDown={(e) => press((e.target as Element).closest<HTMLButtonElement>("button:not(:disabled)")?.dataset.key ?? null)}
      onPointerUp={() => press(null)}
      onPointerCancel={() => press(null)}
    >
      <video ref={videoRef} playsInline muted aria-hidden="true" />
      {room && (
        <canvas ref={canvasRef} width={room.w} height={room.h} style={{ width: room.w * room.u, height: room.h * room.u }} aria-hidden="true" />
      )}
      {room && l && pane && (
        <>
          <button type="button" style={place(CLOSE)} onClick={onClose} aria-label={t("common.close")} data-key="close" />
          {/* not while it holds the frame: that is where the finger drags */}
          {(scene !== "choose" && (scene !== "shot" || out)) && (
            <PetKey name={pet.name} style={place(scene === "shot" ? catSpots.shot(l) : catSpots.aim)} onStroke={stroke} />
          )}
          {movable && (
            <div
              ref={sliderRef}
              className={"cam-drag" + (axis ? ` ${axis}` : "")}
              style={place(pane)}
              role="slider"
              tabIndex={axis ? 0 : -1}
              aria-label={t("cam.part")}
              aria-orientation={axis === "x" ? "horizontal" : "vertical"}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={42}
              onKeyDown={(e) => {
                const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
                if (!by) return;
                e.preventDefault();
                slide(alongRef.current + by * 0.05);
              }}
              {...onDrag}
            />
          )}
          {(scene === "aim" || scene === "fit") && (
            <p role="status" className="cam-line" style={place({ x: 114 - speech, y: 0, w: speech, h: 19 })}>
              {says}
            </p>
          )}
          {scene === "aim" && (
            <>
              {eye !== "open" && (
                <p className="cam-dark" style={place(pane)}>
                  {t(eye === "opening" ? "cam.opening" : eye === "refused" ? "cam.refused" : "cam.none")}
                </p>
              )}
              <button type="button" className="cam-shutter" style={place(aimSpots(l).shutter)} disabled={busy || eye !== "open"} onClick={() => void shoot()} aria-label={t("cam.shoot")} data-key="shutter" />
              <button type="button" style={place(aimSpots(l).lamp)} disabled={busy || eye !== "open"} onClick={switchFlash} aria-label={t("cam.flash")} aria-pressed={armed} data-key="lamp" />
              <button type="button" className="cam-tag" style={place(aimSpots(l).album)} disabled={busy} onClick={toAlbum} data-key="album">
                <span style={{ top: 31 * room.u, height: 11 * room.u }}>{tags[0]}</span>
              </button>
              <button
                type="button"
                className="cam-tag"
                style={place(aimSpots(l).flip)}
                disabled={busy || eye === "opening"}
                onClick={() => {
                  setWoe(null);
                  setFacing((f) => (f === "user" ? "environment" : "user"));
                }}
                data-key="flip"
              >
                <span style={{ top: 31 * room.u, height: 11 * room.u }}>{tags[1]}</span>
              </button>
            </>
          )}
          {scene === "shot" && out && (
            <>
              <p role="status" className="cam-line" style={place({ x: 101, y: shotSpots(l).said, w: speech, h: 19 })}>
                {says}
              </p>
              <p className="cam-line cam-day" style={place(shotSpots(l).date)}>
                {day}
              </p>
            </>
          )}
          {scene === "choose" && (
            <p role="status" className="cam-line" style={place(albumSpots(l).say)}>
              {woe ? t(woe) : t(axis === "y" ? "cam.drag.y" : axis === "x" ? "cam.drag.x" : "cam.drag.none")}
            </p>
          )}
          {scene !== "aim" && pairAt && (
            <>
              <button type="button" className="cam-key" style={place(pairAt.yes)} disabled={busy} onClick={step.at === "fit" ? () => settled() && print(step) : () => void use()} data-key="yes">
                {t(busy ? "photo.busy" : scene === "shot" ? "cam.use" : scene === "fit" ? "cam.print" : "cam.use.part")}
              </button>
              <button
                type="button"
                className="cam-key"
                style={place(pairAt.no)}
                disabled={busy}
                onClick={scene === "choose" ? toAlbum : () => settled() && retake()}
                data-key="no"
              >
                {t(scene === "choose" ? "photo.replace" : "cam.again")}
              </button>
            </>
          )}
        </>
      )}
      <input
        ref={pickRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = ""; // the same photo may be chosen twice
          pickingRef.current = false;
          if (picked) void open(picked);
        }}
      />
    </div>,
    document.body,
  );
}
