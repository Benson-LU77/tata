"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PhotoBox } from "../lib/bridge/types";
import { logDebug } from "../lib/debuglog";
import { todayStamp } from "../lib/notes/doc-store";
import { keepsake, photoName, pixelated } from "../lib/notes/photo";

/** what is known about the open page's photo. "none" is only ever said after
 *  looking: a photo that would not open is "unread", and nothing may be put
 *  on top of it by mistake */
type Known =
  | { page: string; is: "none" | "unread" }
  | { page: string; is: "there"; photo: Blob; dots: string };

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
          ? { page, is: "there", photo, dots: await pixelated(photo) }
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
          return { page: on, is: "there", photo, dots };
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

/** the photo as it was taken, over everything else */
export function PhotoView({
  photo,
  title,
  fixed,
  busy,
  onReplace,
  onTakeOff,
  onRetry,
  onClose,
  t,
}: {
  /** null = there is one, but it would not open */
  photo: Blob | null;
  title: string;
  /** a past day: to be looked at, not changed */
  fixed: boolean;
  busy: boolean;
  onReplace: () => void;
  onTakeOff: () => void;
  onRetry: () => void;
  onClose: () => void;
  t: (key: string) => string;
}) {
  const [asking, setAsking] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const selfRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (!img || !photo) return;
    const url = URL.createObjectURL(photo);
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    // the whole view, not its × : a phone would draw a ring around the button
    selfRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // heard first and by nobody else: the book stays open
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return createPortal(
    <div
      ref={selfRef}
      tabIndex={-1}
      className="photo-view"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        e.stopPropagation(); // the book underneath must not hear this and shut
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="photo-head">
        <span>{title}</span>
        <button type="button" onClick={onClose} aria-label={t("common.close")}>
          ×
        </button>
      </div>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimise
        <img ref={imgRef} alt={title} />
      ) : (
        <p>{t("photo.bad.read")}</p>
      )}
      {!fixed && asking && <p>{t("photo.sure")}</p>}
      {!fixed && (
        <div className="photo-acts">
          {asking ? (
            <>
              <button type="button" onClick={() => setAsking(false)}>
                {t("photo.sure.no")}
              </button>
              <button type="button" className="quiet" disabled={busy} onClick={onTakeOff}>
                {t("photo.sure.yes")}
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={photo ? onReplace : onRetry}>
                {t(busy ? "photo.busy" : photo ? "photo.replace" : "photo.retry")}
              </button>
              <button type="button" className="quiet" disabled={busy} onClick={() => setAsking(true)}>
                {t("photo.remove")}
              </button>
            </>
          )}
        </div>
      )}
      {fixed && !photo && (
        <div className="photo-acts">
          <button type="button" onClick={onRetry}>
            {t("photo.retry")}
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
