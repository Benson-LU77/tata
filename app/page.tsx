"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { City3D } from "./components/city3d";
import { CameraKey, StreetKey } from "./components/street-key";
import { CityCamera } from "./components/city-camera";
import { OVERTURE_MS, RISE_SEEN_MS } from "./lib/city/overture";
import { NotesPanel, prettyName } from "./components/notes";
import { Hum } from "./lib/hum";
import { planCity } from "./lib/city/plan";
import { CityMinimap } from "./components/city-minimap";
import { DebugPanel } from "./components/debug-panel";
import { demoMetrics, displayFile, loadCityMetrics, dateOf, snippetOf } from "./lib/city/metrics";
import type { NoteMetric } from "./lib/city/metrics";
import { loadConfig } from "./lib/obsidian";
import { resolveBridge } from "./lib/bridge";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { logDebug } from "./lib/debuglog";
import type { VaultBridge } from "./lib/bridge/types";
import { cityCache } from "./lib/drafts";
import { bestStreakOf, earnedWatts, favourPick, levelFromWatts, levelProgress, orderBonus, skylineCap, streakBonus, streakOf, weekBonus, weekGoal, workOrders } from "./lib/game/watts";
import { dateAtCell, floorsOf } from "./lib/city/plan";
import { type Replay, replayScore } from "./lib/city/replay";
import { setDown, settled, CATALOG, DEMO_STREET, EMPTY_STATE, cachedGameState, dailyOrnaments, demoGameState, canVisit, isMovable, loadGameState, saveGameState } from "./lib/game/shop";
import { ORNAMENTS_PX, SPRITES } from "./lib/city/sprites/data";
import type { GameState } from "./lib/game/shop";
import { daysBetween, greet, tierOf, nameOf, lineFor, lineId, markSaid, tierName, errandId, errandSaid, errandMark, type Tier, type Topic } from "./lib/game/bonds";
import type { CreatureKind } from "./lib/city/residents";
import { creaturesFor } from "./lib/city/residents";
import { isHome, nestHome } from "./lib/city/yard";
import { cameCloser, closenessOf, PET_KEY, petDays, petThings } from "./lib/game/cat";
import { hash32 } from "./lib/city/layout";
import { MirrorPanel } from "./components/mirror";
import { SpokenLine } from "./components/spoken-line";
import { composeCitizens, professionOf } from "./lib/city/npc";
import {
  COMMISSION_CATALOG,
  commissionDef,
  letterBody,
  monthlyLetterBody,
  progressOf,
  resolveCommissions,
} from "./lib/game/commissions";
import { fill, hintFor } from "./lib/game/registry";
import { PET_ACTIONS, QUEST_LINES } from "./lib/game/bonds-lines";
import { repliesFor, closerFor, type ReplyDef } from "./lib/game/replies";
import { nativeAvailable } from "./lib/bridge/native";
import { openNudgeSettings } from "./lib/bridge/nudge";
import { useNudge } from "./lib/use-nudge";
import { setTextSize, textSizes, useTextSize } from "./lib/notes/text-size";
import { APP_VERSION } from "./lib/version";
import { useSheetPull } from "./lib/sheet";
import { allShadows } from "./lib/bridge/shadow";
import { ARCHIVE_PX, BAG_PX, DIAL_PX, GEAR_PX, MAIL_PX, MIRROR_PX, MORE_PX, PLATE_CORE_PX, PLATE_PX, ROLL_PX, SHOP_PX, STAR_PAL, STAR_PX } from "./lib/game/star";
import { mailFrameAt, mailFrames } from "./lib/game/letter";
import { iconOf, PAGE_TO_BUILDING } from "./lib/game/icons";
import { AMBER_PAL, PixelIcon } from "./components/pixel-icon";
import { composeYou } from "./lib/city/sprites/compose";
import { INK } from "./lib/city/sprites/ink";
import { counted, loadLang, saveLang, makeT } from "./lib/i18n";
import type { Lang } from "./lib/i18n";

/* the first thing a newcomer sees: a letter, waiting to be opened. The
   greys, then three ambers for the wax seal and the pencil. */
/** rows a search lists before it asks for a longer word */
const SEARCH_ROWS = 40;

/** the small letter by the star, sealed first and then opening */
const SMALL_MAIL = Array.from({ length: MAIL_PX.length / 14 }, (_, k) => MAIL_PX.slice(k * 14, k * 14 + 14));

const MAIL_PAL = [...INK.slice(0, 10), "#e0a84f", "#9a6a2a", "#f6d08a"];

/** frozen archetype verdicts — module-level so render stays pure while the
 *  map quietly grows; persisted to localStorage after each plan */
/* screenshot mode: set true to hide the 「這是示範城市 ← 回到你的城市」
   bar (appears after 先讓我逛逛 / a cancelled walk-over / the 90s
   failsafe, as .demo-exit fixed at top calc(96px + safe-area)). */
const DEMO_EXIT_HIDDEN = false;

/* while the city grows again it is only what you wrote: nobody noted when a
   thing was bought, and on the newest street they moved house every month */
const NOTHING_BOUGHT = {
  extras: { cats: 0, birds: 0, dogs: 0 },
  decor: {
    lamps: false, trees: false, fountain: false, harbor: false, viaduct: false, observatory: false,
    sister: false, comet: false, balloon: false, windmill: false, ferris: false, cinema: false,
    tram: false, fireworks: false, aurora: false, carousel: false, rocket: false,
  },
  ornaments: [],
  commissions: [],
};

const ARCH_PINS: Record<string, number> = (() => {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem("tata.archpins") ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
})();

const HUM_KEY = "yeyufm.hum";
const CHIME_KEY = "yeyufm.chime";
/** the city hall: where feedback goes */
const MAILBOX = "hello@tata.page";
const HOLD_KEY = "tata.holdknown";
const WALK_KEY = "tata.walkknown";
/** you have been told that a finger held down keeps you walking */
const STRIDE_KEY = "tata.stridelearnt";
const PLAY_KEY = "tata.playlearnt";
/** going from one city to the other loads the page again. This is left for the
 *  page that arrives, so it opens in the dark the last one ended in */
const THROUGH_KEY = "tata.through";
/** as long as the dark takes to close (.intro-veil--shut) */
const SHUT_MS = 460;
/** a city that never says it is drawn is shown anyway */
const DRAWN_WAIT_MS = 4500;
/** the city is begun when the name has finished appearing, or by now */
const NAME_WAIT_MS = 1200;

export default function Home() {
  const [metrics, setMetrics] = useState<NoteMetric[]>([]);
  const [isDemoCity, setIsDemoCity] = useState(false);

  const [nowTs, setNowTs] = useState(0);
  const [intro, setIntro] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  /* between the two cities: the dark closes over this one, the page changes
     behind it, and it opens again once the other city is drawn. No name a
     second time, no black flash, no towers shooting up */
  const [through] = useState(() => {
    try {
      return typeof window !== "undefined" && window.sessionStorage.getItem(THROUGH_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [shut, setShut] = useState(false);
  const [cityDrawn, setCityDrawn] = useState(false);
  const onCityDrawn = useCallback(() => setCityDrawn(true), []);
  /* the name first, and only then the city. Building it holds the phone up for
     half a second; a title still moving then was thrown back and ran again */
  const [named, setNamed] = useState(false);
  const [stage, setStage] = useState(through);
  const [heldLong, setHeldLong] = useState(false);
  const goTo = useCallback((search: string) => {
    setShut(true);
    try {
      window.sessionStorage.setItem(THROUGH_KEY, "1");
    } catch {
      // no storage: the other city opens with its name, as it always did
    }
    window.setTimeout(() => {
      if (search) window.location.search = search;
      else window.location.href = window.location.pathname;
    }, SHUT_MS);
  }, []);
  const [writeOpen, setWriteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hover, setHover] = useState<{ file: string; x: number; y: number } | null>(null);
  const [focusFile, setFocusFile] = useState<string | null>(null);
  const [requestOpen, setRequestOpen] = useState<{ file: string; n: number } | null>(null);
  const [requestToday, setRequestToday] = useState(0);
  const [requestArchive, setRequestArchive] = useState(0);
  const [uiVisible, setUiVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(true);
  const [humOn, setHumOn] = useState(false);
  const [chimeOn, setChimeOn] = useState(true);
  /* the first look into the vault is back: from here on, no pages means no
     pages, not "still reading" */
  const [looked, setLooked] = useState(false);
  const [synced, setSynced] = useState<"live" | "cached" | "local">("local");
  const [gl3d, setGl3d] = useState(true);
  const [shopOpen, setShopOpen] = useState(false);
  /* the depot counter: one tile is picked, its line and its verb wait below */
  const [depotPick, setDepotPick] = useState<string | null>(null);
  /* feedback: written here, carried by the visitor's own mail */
  const [fbOpen, setFbOpen] = useState(false);
  /* what a tap just opened may have opened below the fold — bring it up.
     The callback is stable, so it runs when the element arrives, not on
     every render; captions are keyed so each new pick is a new arrival. */
  const revealRef = useCallback((el: HTMLElement | null) => {
    el?.scrollIntoView({ block: "nearest" });
  }, []);
  const [fbText, setFbText] = useState("");
  /* handed to the mail app, and whether a copy really reached the clipboard */
  const [fbSent, setFbSent] = useState<"mail" | "copied" | null>(null);
  const textSize = useTextSize();
  // boot from the synchronous cache: the async load still runs and
  // wins, but the first frame already wears your clothes
  const [game, setGame] = useState<GameState>(() => cachedGameState());
  const [searchHits, setSearchHits] = useState<Map<string, string> | null>(null);
  /* the slow-road search cache: page text by file, keyed off mtime */
  const searchDocsRef = useRef(new Map<string, { mtime: number; text: string }>());
  const [monthIx, setMonthIx] = useState(-1);
  const [goMonth, setGoMonth] = useState<{ x: number; z: number; n: number } | null>(null);
  /** something from the depot the camera should go and look at */
  const [visit, setVisit] = useState<{ id: string; n: number } | null>(null);
  const [requestSetup, setRequestSetup] = useState(0);
  const [zen, setZen] = useState(false);
  /** a picture of the city is being taken */
  const [shooting, setShooting] = useState(false);
  const shooterRef = useRef<(() => HTMLCanvasElement | null) | null>(null);
  const [ceremony, setCeremony] = useState<{ file: string; n: number; from?: number } | null>(null);
  const [dexOpen, setDexOpen] = useState(false);
  /** "cat" = from the cat's bed, straight to its page */
  const [mirrorOpen, setMirrorOpen] = useState<boolean | "cat">(false);
  const [monthListOpen, setMonthListOpen] = useState(false);
  const [letterOpen, setLetterOpen] = useState<string | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  /* the welcome arrives as sealed mail — the card waits inside */
  const [mailOpened, setMailOpened] = useState(false);
  /** which picture of the letter being opened is up; 0 is still sealed */
  const [mailStep, setMailStep] = useState(0);
  const mailOpening = mailStep > 0;
  useEffect(() => {
    if (!mailOpening) return;
    let raf = 0;
    let t0 = -1;
    const tick = (now: number) => {
      if (t0 < 0) t0 = now;
      const k = mailFrameAt(now - t0);
      setMailStep(k);
      if (k >= mailFrames().length - 1) setMailOpened(true);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mailOpening]);
  /* during the demo tour, the guide crosses the street to you */
  const [tourApproach, setTourApproach] = useState(false);
  const [tourWonder, setTourWonder] = useState(false);
  /* the star pulses when the guide points at it; the compass then takes
     centre stage and each of its points lights up as it is named */
  const [tourStar, setTourStar] = useState(false);
  const [tourShowcase, setTourShowcase] = useState(false);
  /* the ring fades out before the star fades back in — no hard cut */
  const [tourFold, setTourFold] = useState(false);
  const [tourHi, setTourHi] = useState(-1);
  /* the showcase advances on a tap, not a clock */
  const tourNextRef = useRef<(() => void) | null>(null);
  /* the opening plays itself: descent, looking around, the line said
     aloud. A tap during it can only interrupt, never advance — so the
     screen is deaf until the neighbour is on her way. */
  const tourHoldRef = useRef(false);
  /* the way home appears only once the guided part is over */
  const [demoExitVisible, setDemoExitVisible] = useState(false);
  /* read synchronously: isDemoCity flips in an async effect, and the
     corner chrome used to flash for those first few frames */
  const [demoParam] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("demo"),
  );
  /* replay entry from settings: straight to free roam, no ceremony */
  const [demoRoam] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("roam"),
  );
  /* the stage opens clean: server HTML and the first client paint both
     carry tour-clean, chrome appears only after mount — this is what
     keeps hydration honest AND the corners from flashing */
  const [booted, setBooted] = useState(false);
  useEffect(() => {
    // one macrotask later, on purpose: the mounted frame must still
    // match the server's clean stage before chrome is allowed in
    const id = window.setTimeout(() => setBooted(true), 0);
    return () => window.clearTimeout(id);
  }, []);
  /* a first visit is knowable at the very first paint — the letter
     ceremony must never flash the corners before the veil settles */
  const [freshVisit] = useState(
    () =>
      typeof window !== "undefined" &&
      !window.localStorage.getItem("tata.visited") &&
      !new URLSearchParams(window.location.search).has("demo"),
  );
  const [foundToast, setFoundToast] = useState(false);
  const [swApply, setSwApply] = useState<(() => void) | null>(null);
  const [touchPick, setTouchPick] = useState<string | null>(null);
  const [moveMode, setMoveMode] = useState<string | null>(null);
  const [held, setHeld] = useState(false);
  /** a long press moves things and nothing on screen says so: the first time
   *  you are looking at one that can move, a line does. Then never again */
  const [learnHold, setLearnHold] = useState<string | null>(null);
  const holdKnown = useCallback(() => {
    setLearnHold(null);
    try {
      window.localStorage.setItem(HOLD_KEY, "1");
    } catch {
      // no storage: it may be said again next time
    }
  }, []);
  const teachHold = useCallback((id: string) => {
    try {
      if (window.localStorage.getItem(HOLD_KEY) === "1") return;
    } catch {
      return; // it could never remember having said it
    }
    setLearnHold(id);
  }, []);
  /** nor does anything say that you walk where the street is touched */
  const [learnWalk, setLearnWalk] = useState(false);
  const walkKnown = useCallback(() => {
    setLearnWalk(false);
    try {
      window.localStorage.setItem(WALK_KEY, "1");
    } catch {
      // no storage: it may be said again next time
    }
  }, []);
  /** nor, down in the street, that you go on for as long as it is held */
  const [learnStride, setLearnStride] = useState(false);
  const strideKnown = useCallback(() => {
    setLearnStride(false);
    try {
      window.localStorage.setItem(STRIDE_KEY, "1");
    } catch {
      // no storage: it may be said again next time
    }
  }, []);
  /** nor what the arrow is for, the first time it grows big */
  const [learnPlay, setLearnPlay] = useState(false);
  const [beside, setBeside] = useState(false);
  const playKnown = useCallback(() => {
    setLearnPlay(false);
    try {
      window.localStorage.setItem(PLAY_KEY, "1");
    } catch {
      // no storage: it may be said again next time
    }
  }, []);
  const [idOpen, setIdOpen] = useState(false);
  const [dexPick, setDexPick] = useState<string | null>(null);
  const [neighbourPick, setNeighbourPick] = useState<string | null>(null);
  const [replayOn, setReplayOn] = useState(false);
  const [replayAt, setReplayAt] = useState<Replay | null>(null);
  const [moveToast, setMoveToast] = useState<{ words: string; name?: boolean } | null>(null);
  const moveToastTimer = useRef<number | undefined>(undefined);
  /** a second word takes the first one's place, and its own full time */
  const moveSays = useCallback((words: string, ms: number, name = false) => {
    window.clearTimeout(moveToastTimer.current);
    setMoveToast({ words, name });
    moveToastTimer.current = window.setTimeout(() => setMoveToast(null), ms);
  }, []);
  const [encounterKey, setEncounterKey] = useState<string | null>(null);
  /* phone: the compass sleeps behind one button until summoned */
  const [compassOpen, setCompassOpen] = useState(false);
  const encTimersRef = useRef<number[]>([]);
  const encStageRef = useRef<"their" | "reply" | "closer" | null>(null);
  const encCloserRef = useRef<string | null>(null);
  /* the second round: what tonight is about, how warm it may get,
     which replies are spent, and whose meeting this is */
  const encTopicRef = useRef<Topic | undefined>(undefined);
  const encTierRef = useRef<Tier>(0);
  const encWroteRef = useRef(false);
  const encRoundRef = useRef(1);
  const encUsedRef = useRef<ReplyDef[]>([]);
  const encKeyRef = useRef<string | null>(null);
  const encProfRef = useRef<string | undefined>(undefined);
  const encNameRef = useRef<string>("");
  /* today's favour, read at meeting time — a ref because the quest is
     computed further down the file and the greeting must never hold a
     stale copy of it */
  type Quest = { key: string; seed: number; orderId: string; done: boolean } | null;
  const questRef = useRef<Quest>(null);
  const [bubble, setBubble] = useState<{
    key: string;
    name: string;
    text: string;
    until: number;
    choices?: { label: string; pick: () => void }[];
    /** a tap turns the page: the box shows the arrow that says so */
    more?: boolean;
  } | null>(null);
  const [emote, setEmote] = useState<{ key: string; icon: string; until: number } | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const t = useMemo(() => makeT(lang), [lang]);

  const humRef = useRef<Hum | null>(null);
  const clientRef = useRef<VaultBridge | null>(null);

  /* every page, plus the city's own tata.json, into one honest zip */
  const exportPages = useCallback(async () => {
    const client = clientRef.current;
    if (!client) return;
    try {
      const files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {};
      const names = await client.list();
      for (const name of names) {
        try {
          files[name] = strToU8(await client.read(name));
        } catch {}
      }
      try {
        files["tata.json"] = strToU8(await client.read("tata.json"));
      } catch {}
      /* the versions something replaced, carried out with the rest — an
         undo that needs no new machinery, only a door */
      for (const s of await allShadows()) {
        const stamp = new Date(s.at).toISOString().replace(/[:.]/g, "-").slice(0, 19);
        files[`replaced/${s.file.replace(/\.md$/i, "")} ${stamp}.md`] = strToU8(s.content);
      }
      for (const name of (await client.photos?.list().catch(() => [])) ?? []) {
        try {
          const photo = await client.photos?.read(name);
          // a JPEG is packed already; squeezing it again only takes time
          if (photo) files[name] = [new Uint8Array(await photo.arrayBuffer()), { level: 0 }];
        } catch {}
      }
      if (Object.keys(files).length === 0) return;
      const blob = new Blob([zipSync(files).slice().buffer], { type: "application/zip" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "tata-pages.zip";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (err) {
      logDebug("export", String(err).slice(0, 60));
    }
  }, []);
  const idleTimerRef = useRef<number | null>(null);
  const writeOpenRef = useRef(false);
  const wordsThrottleRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const bondSaveTimerRef = useRef<number | null>(null);
  const bondSaveStateRef = useRef<GameState | null>(null);
  /* the showcase city never writes home */
  const demoRef = useRef(false);
  const metricsRef = useRef<NoteMetric[]>([]);
  const todayRef = useRef("");

  const hum = useCallback(() => {
    humRef.current ??= new Hum();
    return humRef.current;
  }, []);

  const lastSyncRef = useRef(0);

  /** re-pull metrics from Obsidian; safe to call any time */
  const resync = useCallback(() => {
    if (new URLSearchParams(window.location.search).get("demo")) return;
    lastSyncRef.current = Date.now();
    void loadCityMetrics(clientRef.current, (fresh) => {
      setMetrics(fresh);
      setSynced("live");
    }).then((quick) => {
      setMetrics((prev) => (prev.length > 0 ? prev : quick));
      setSynced((prev) => (prev === "live" ? prev : clientRef.current ? "cached" : "local"));
    });
  }, []);

  /* the way back in: pages from a zip settle only where no page stands */

  /* returning to the app (PWA re-open, tab re-focus) reconnects Obsidian */
  useEffect(() => {
    const wake = () => {
      if (document.hidden) return;
      if (Date.now() - lastSyncRef.current < 15000) return;
      resync();
    };
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [resync]);

  /* heartbeat: while configured but not live, retry every 10 s on our own —
     opening Tata before Obsidian (or an Obsidian restart) heals itself */
  useEffect(() => {
    if (synced === "live") return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (new URLSearchParams(window.location.search).get("demo")) return;
      if (!loadConfig()) return;
      resync();
    }, 10000);
    return () => window.clearInterval(id);
  }, [synced, resync]);

  /* the link healed on its own: fold the vault's save back in. Without
     this the heartbeat fixed reads but never re-merged, leaving every
     write path broadcasting a state that never saw the vault copy. */
  useEffect(() => {
    if (synced !== "live" || !clientRef.current) return;
    if (new URLSearchParams(window.location.search).get("demo")) return;
    let dropped = false;
    void loadGameState(clientRef.current).then((state) => {
      if (!dropped) setGame(state);
    });
    return () => {
      dropped = true;
    };
  }, [synced]);

  /* the notes panel just connected — adopt the client for the city too */
  const onConnected = useCallback(() => {
    void resolveBridge().then((r) => {
      if (!r.bridge) return;
      clientRef.current = r.bridge;
      resync();
      void loadGameState(r.bridge).then((state) => setGame(state));
    });
  }, [resync]);

  /* ---------- data ---------- */

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let disposed = false;
    const offer = (reg: ServiceWorkerRegistration) => {
      // on a first visit the shell being installed also waits for an instant,
      // with no page of an older version to take over from: nothing is new
      if (!reg.waiting || disposed || !navigator.serviceWorker.controller) return;
      const waiting = reg.waiting;
      setSwApply(() => () => {
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => window.location.reload(),
          { once: true },
        );
        waiting.postMessage({ type: "SKIP_WAITING" });
      });
    };
    void navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg || disposed) return;
      offer(reg);
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        nw?.addEventListener("statechange", () => offer(reg));
      });
    });
    return () => {
      disposed = true;
    };
  }, []);

  // the city's clock ticks by the minute: crossing midnight, commission
  // progress, moon and weather all follow real time on an open page
  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(async () => {
      const now = Date.now();
      setNowTs(now);
      const demo = new URLSearchParams(window.location.search).get("demo");
      if (demo) {
        setIsDemoCity(true);
        demoRef.current = true;
        setMetrics(demoMetrics(Number(demo) || 50, now));
        setGame(demoGameState(now));
        setSynced("local");
        return;
      }
      const resolved = await resolveBridge();
      const client = resolved.bridge;
      clientRef.current = client;
      void loadCityMetrics(client, (fresh) => {
        setMetrics(fresh);
        setSynced("live");
        setLooked(true);
      }).then((quick) => {
        setMetrics((prev) => (prev.length > 0 ? prev : quick));
        if (!client) setLooked(true);
        setSynced(client ? "cached" : "local");
      });
      // game state heals from the vault copy when connected
      void loadGameState(client).then((state) => setGame(state));
    });
  }, []);

  /* ---------- derived city ---------- */

  // day-granular: the plan only re-lays when the date turns, not each tick
  const dayTs = useMemo(() => {
    if (!nowTs) return 0;
    const d = new Date(nowTs);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }, [nowTs]);
  const today = useMemo(() => {
    if (!nowTs) return "";
    const d = new Date(nowTs);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, [nowTs]);
  const cityPlan = useMemo(
    () =>
      planCity(
        metrics,
        dayTs,
        ARCH_PINS,
        // the sample city has no tonight of its own
        looked && !isDemoCity ? today || undefined : undefined,
      ),
    [metrics, dayTs, looked, isDemoCity, today],
  );
  // a replay lays the ground a month at a time; the towers on it go up by the
  // day, which costs nothing, where a new plan is the whole city built over
  const replayMonth = replayAt && !replayAt.whole ? replayAt.date.slice(0, 7) : null;
  const shownPlan = useMemo(
    () => (replayMonth ? planCity(metrics.filter((m) => m.date.slice(0, 7) <= replayMonth), dayTs, ARCH_PINS) : cityPlan),
    [replayMonth, metrics, dayTs, cityPlan],
  );
  useEffect(() => {
    const pins = ARCH_PINS;
    if (!pins || cityPlan.lots.length === 0) return;
    let changed = false;
    for (const lot of cityPlan.lots) {
      if (lot.file.startsWith("__") || lot.file.startsWith("demo/")) continue;
      if (pins[lot.file] === undefined) {
        pins[lot.file] = lot.arch ?? 0;
        changed = true;
      }
    }
    if (changed) {
      try {
        window.localStorage.setItem("tata.archpins", JSON.stringify(pins));
      } catch {}
    }
  }, [cityPlan]);

  /* ---------- watts & the depot ---------- */

  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);
  useEffect(() => {
    todayRef.current = today;
  }, [today]);
  /* natural weather: dated, deterministic, free — owning a sky means the
     right to force it; "none" hands the night back to nature */
  const effectiveWeather = useMemo(() => {
    if (game.weather !== "none") return game.weather;
    if (!today) return "none" as const;
    const h = hash32(today + ":sky");
    const roll = h % 20;
    // ambient snow keeps to winter — a September flurry reads as a bug,
    // not a mood. (Bought weather above overrides the sky entirely.)
    const month = Number(today.slice(5, 7));
    const wintry = month === 12 || month <= 2;
    if (roll < 3) return "rain" as const;
    if (roll === 3) return "fog" as const;
    if (roll === 4 && wintry) return "snow" as const;
    return "none" as const;
  }, [game.weather, today]);


  const earnedDerived = useMemo(
    () => earnedWatts(metrics) + orderBonus(metrics) + streakBonus(metrics) + weekBonus(metrics),
    [metrics],
  );
  // the iron rule, enforced: deleting notes in the vault never shrinks the
  // city — the floor only ever rises, and it lives in tata.json
  const earned = Math.max(earnedDerived, game.earnedFloor);
  const balance = Math.max(0, earned - game.spent);
  const level = useMemo(() => levelFromWatts(earned), [earned]);
  const levelCap = skylineCap(level);
  const bestStreak = useMemo(() => bestStreakOf(metrics), [metrics]);
  const orders = useMemo(() => workOrders(metrics, today), [metrics, today]);
  const week = useMemo(() => weekGoal(metrics, today), [metrics, today]);
  const allPages = useMemo(() => metrics.map((m) => m.file), [metrics]);
  /** pages that link to the one being written */
  const backlinks = useMemo(() => {
    if (!focusFile) return [];
    const base = focusFile.replace(/\.md$/i, "").toLowerCase();
    const short = base.split("/").pop() ?? base;
    return metrics
      .filter(
        (m) =>
          m.file !== focusFile &&
          (m.links ?? []).some((l) => {
            const t2 = l.toLowerCase();
            return t2 === base || t2 === short;
          }),
      )
      .sort((a, b) => b.mtime - a.mtime)
      .map((m) => m.file)
      .slice(0, 8);
  }, [metrics, focusFile]);

  const recent = useMemo(
    () => [...metrics].sort((a, b) => b.mtime - a.mtime).slice(0, 6).map((m) => m.file),
    [metrics],
  );
  const youRows = useMemo(() => composeYou(game.look).you_S_i, [game.look]);
  /* the nameplate wears a portrait: hat to lapels, no legs */
  const youBust = useMemo(() => youRows.slice(0, 18), [youRows]);
  const npcSheet = useMemo(() => composeCitizens(), []);

  /* the citizen card: everything on it derives from the vault */
  const citizen = useMemo(() => {
    const days = [...new Set(metrics.filter((m) => !m.file.startsWith("__")).map((m) => m.date))].sort();
    const first = days[0] ?? today;
    const resident = first && today
      ? Math.max(1, Math.round((new Date(today + "T00:00:00Z").getTime() - new Date(first + "T00:00:00Z").getTime()) / 86400000) + 1)
      : 1;
    const serial = (hash32((game.name || "citizen") + ":" + (first ?? "")) >>> 0)
      .toString(16)
      .toUpperCase()
      .padStart(8, "0")
      .slice(0, 8);
    return {
      first: first ?? "—",
      resident,
      pages: metrics.length,
      nights: days.length,
      best: bestStreakOf(metrics),
      known: Object.keys(game.bonds ?? {}).filter((key) => key !== PET_KEY).length,
      letters: (game.letters ?? []).length,
      serial: `${serial.slice(0, 4)}-${serial.slice(4)}`,
    };
  }, [metrics, today, game.name, game.bonds, game.letters]);


  const dex = useMemo(() => {
    const count = (a: number) => cityPlan.lots.filter((l) => l.arch === a).length;
    const own = (id: string, n: number) => (game.owned.includes(id) ? n : 0);
    const builtWorks = resolveCommissions(game.commissions ?? [], nowTs || 0).built.map((b) => b.id);
    const entries: { id: string; name: string; line: string; n: number; icon?: string[] | null }[] = [
      { id: "a10", name: t("dex.lighthouse.name"), line: t("dex.lighthouse.line"), n: count(10), icon: iconOf("a10") },
      { id: "a11", name: t("dex.arch.name"), line: t("dex.arch.line"), n: count(11), icon: iconOf("a11") },
      { id: "a12", name: t("dex.chapel.name"), line: t("dex.chapel.line"), n: count(12), icon: iconOf("a12") },
      { id: "constellations", name: t("dex.constellations.name"), line: t("dex.constellations.line"), n: Math.min(level, 12), icon: iconOf("constellations") },
      { id: "moon", name: t("dex.moon.name"), line: t("dex.moon.line"), n: 1, icon: iconOf("moon") },
      { id: "cats", name: t("shop.cats.name"), line: t("shop.cats.line"), n: own("cats", 4), icon: iconOf("cats") },
      { id: "birds", name: t("shop.birds.name"), line: t("shop.birds.line"), n: own("birds", 6), icon: iconOf("birds") },
      { id: "dog", name: t("shop.dog.name"), line: t("shop.dog.line"), n: own("dog", 1), icon: iconOf("dog") },
    ];
    for (const id of ["trees", "lamps", "fountain", "harbor", "viaduct", "observatory", "sister", "comet", "balloon", "windmill", "ferris", "cinema", "tram", "fireworks", "aurora", "carousel", "rocket"]) {
      entries.push({ id, name: t("shop." + id + ".name"), line: t("shop." + id + ".line"), n: own(id, 1), icon: iconOf(id) });
    }
    for (const def of COMMISSION_CATALOG) {
      entries.push({
        id: def.id,
        name: t("comm." + def.id + ".name"),
        line: t("comm." + def.id + ".line"),
        n: builtWorks.includes(def.id) ? 1 : 0,
        icon: iconOf(def.id),
      });
    }
    return entries;
  }, [cityPlan.lots, game.owned, game.commissions, nowTs, level, t]);

  const buy = useCallback(
    (id: string) => {
      if (demoRef.current) return; // museum glass: look, don't buy
      const item = CATALOG.find((i) => i.id === id);
      if (!item) return;
      setGame((prev) => {
        if (prev.owned.includes(id)) {
          // owned weather toggles on/off, owned skins re-apply
          if (item.kind === "weather") {
            const next: GameState = {
              ...prev,
              weather: prev.weather === id ? "none" : (id as GameState["weather"]),
              updatedAt: Date.now(),
            };
            if (!demoRef.current) void saveGameState(next, clientRef.current);
            return next;
          }
          if (item.kind === "skin") {
            // like weather: tapping the active district takes it off
            const next: GameState = {
              ...prev,
              skin: prev.skin === id ? "base" : (id as GameState["skin"]),
              updatedAt: Date.now(),
            };
            if (!demoRef.current) void saveGameState(next, clientRef.current);
            return next;
          }
          if (item.kind === "decor" || item.kind === "creature") {
            // stash or bring back out — never lost, never resold
            const pocket = (prev.stashed ?? []).includes(id)
              ? (prev.stashed ?? []).filter((s) => s !== id)
              : [...(prev.stashed ?? []), id];
            const next: GameState = { ...prev, stashed: pocket, updatedAt: Date.now() };
            if (!demoRef.current) void saveGameState(next, clientRef.current);
            return next;
          }
          return prev;
        }
        if (earned - prev.spent < item.cost) return prev;
        if ((item.minLevel ?? 0) > levelFromWatts(earned)) return prev;
        const next: GameState = {
          ...prev, // never rebuild from scratch — newer fields must survive
          spent: prev.spent + item.cost,
          owned: [...prev.owned, id],
          skin: item.kind === "skin" ? (id as GameState["skin"]) : prev.skin,
          weather: item.kind === "weather" ? (id as GameState["weather"]) : prev.weather,
          updatedAt: Date.now(),
        };
        if (!demoRef.current) void saveGameState(next, clientRef.current);
        hum().settle();
        return next;
      });
    },
    [earned, hum],
  );

  /** vault writes for bonds are debounced — greeting is frequent, saving is not */
  const scheduleBondSave = useCallback((state: GameState) => {
    bondSaveStateRef.current = state;
    if (bondSaveTimerRef.current !== null) window.clearTimeout(bondSaveTimerRef.current);
    bondSaveTimerRef.current = window.setTimeout(() => {
      bondSaveTimerRef.current = null;
      if (bondSaveStateRef.current) if (!demoRef.current) void saveGameState(bondSaveStateRef.current, clientRef.current);
    }, 5000);
  }, []);

  useEffect(() => {
    if (metrics.length === 0 || earnedDerived <= game.earnedFloor) return;
    // deferred so the floor raise never cascades into the same render pass
    const id = window.setTimeout(() => {
      setGame((prev) => {
        if (earnedDerived <= prev.earnedFloor) return prev;
        const next = { ...prev, earnedFloor: earnedDerived, updatedAt: Date.now() };
        scheduleBondSave(next);
        return next;
      });
    }, 400);
    return () => window.clearTimeout(id);
  }, [earnedDerived, game.earnedFloor, metrics.length, scheduleBondSave]);

  const clearEncounterTimers = useCallback(() => {
    for (const id of encTimersRef.current) window.clearTimeout(id);
    encTimersRef.current = [];
  }, []);

  /** turn a set of replies into bubble choices — round one and two alike */
  const replyChoices = useCallback(
    (replies: ReplyDef[]) =>
      replies.map((r) => ({
        label: lang === "zh" ? r.reply.zh : r.reply.en,
        pick: () => {
          encStageRef.current = "reply";
          encUsedRef.current.push(r);
          // the closer answers THIS reply, not the void
          encCloserRef.current = closerFor(r, Math.random(), lang, encProfRef.current);
          // a chosen reply IS the conversation — this is what they
          // remember tomorrow. An errand's yes is not a subject.
          const rKey = encKeyRef.current;
          if (rKey && !(r.topics ?? []).includes("quest")) {
            setGame((prev) => {
              const g2: GameState = {
                ...prev,
                talk: {
                  said: { ...(prev.talk?.said ?? {}) },
                  replies: {
                    ...(prev.talk?.replies ?? {}),
                    [rKey]: {
                      id: lineId(r.reply.en),
                      topic: r.topics?.[0] ?? encTopicRef.current ?? "night",
                      at: todayRef.current || "",
                    },
                  },
                },
                updatedAt: Date.now(),
              };
              if (!demoRef.current) void saveGameState(g2, clientRef.current);
              return g2;
            });
          }
          hum().click();
          setBubble({
            key: "you:0",
            name: t("bubble.you"),
            text: lang === "zh" ? r.reply.zh : r.reply.en,
            until: Date.now() + 30000,
          });
        },
      })),
    [hum, lang, t],
  );

  /** a click during the meeting turns the conversation one page */
  const lastAdvanceRef = useRef(0);
  const advanceEncounter = useCallback(() => {
    // double-fired pointer events must not skip a page of dialogue
    if (Date.now() - lastAdvanceRef.current < 650) return;
    lastAdvanceRef.current = Date.now();
    if (encStageRef.current === "their") {
      // while choices are on the table, tapping the city is not an answer
      return;
    }
    if (encStageRef.current === "reply" && encCloserRef.current) {
      hum().click();
      // read the ref NOW — the state updater runs later, after we clear it
      const closerText = encCloserRef.current ?? "";
      encCloserRef.current = null;
      // the conversation has one more turn in it: their closer can be
      // answered once, with words neither of you has used tonight
      const followups =
        encRoundRef.current < 2
          ? repliesFor(encTopicRef.current, encTierRef.current, Math.random(), encUsedRef.current, encWroteRef.current)
          : [];
      if (followups.length > 0) {
        encRoundRef.current += 1;
        encStageRef.current = "their";
        setBubble({
          key: encKeyRef.current ?? "npc",
          name: encNameRef.current,
          text: closerText,
          until: Date.now() + 30000,
          choices: replyChoices(followups),
        });
      } else {
        encStageRef.current = "closer";
        setBubble({
          key: encKeyRef.current ?? "npc",
          name: encNameRef.current,
          text: closerText,
          until: Date.now() + 30000,
        });
      }
    } else {
      clearEncounterTimers();
      encStageRef.current = null;
      setBubble(null);
      setEncounterKey(null);
    }
  }, [clearEncounterTimers, hum, replyChoices]);

  const writtenDays = useMemo(() => metrics.filter((m) => m.words > 0).map((m) => m.date), [metrics]);
  /* a day you wrote is a day the two of you had. Told apart from the days before
     it by the last one counted, so it has to be put down, not only worked out */
  useEffect(() => {
    if (!looked || isDemoCity || !today || petDays(game.bonds, writtenDays, today, false) === game.bonds) return;
    const id = window.setTimeout(() => {
      setGame((prev) => {
        const bonds = petDays(prev.bonds, writtenDays, today, false);
        if (bonds === prev.bonds) return prev;
        const next: GameState = { ...prev, bonds, updatedAt: Date.now() };
        scheduleBondSave(next);
        return next;
      });
    }, 2500); // the save itself may still be on its way in
    return () => window.clearTimeout(id);
  }, [looked, isDemoCity, today, writtenDays, game.bonds, scheduleBondSave]);

  /* your cat: how well it knows you by tonight */
  const catDays = useMemo(
    () => petDays(game.bonds, writtenDays, today, false)[PET_KEY]?.n ?? 0,
    [game.bonds, writtenDays, today],
  );
  const catClose = closenessOf(catDays);
  const catName = game.petName || t("pet.you");
  /** said of your cat, over the city. Until it has a name, the way to give it
   *  one is offered in the same breath */
  const catSays = useCallback(
    (line: string, ms: number) => {
      const said = t(line).replace("{n}", catName);
      const unnamed = !game.petName && !demoRef.current;
      moveSays(said[0].toUpperCase() + said.slice(1), unnamed ? ms + 2600 : ms, unnamed);
    },
    [t, catName, game.petName, moveSays],
  );
  /** a hand on your cat: it shuts its eyes, and that is a day together */
  const strokeCat = useCallback(() => {
    hum().purr();
    setBubble(null);
    setTouchPick(null);
    setEmote({ key: PET_KEY, icon: "emote_heart", until: Date.now() + 2400 });
    setGame((prev) => {
      const bonds = petDays(prev.bonds, writtenDays, dateOf("", Date.now()), true);
      if (bonds === prev.bonds) return prev;
      const next: GameState = { ...prev, bonds, updatedAt: Date.now() };
      scheduleBondSave(next);
      return next;
    });
  }, [hum, writtenDays, scheduleBondSave]);

  const onCreatureTap = useCallback(
    (hit: { key: string; kind: string; seed: number; x: number; y: number }, later = false) => {
      // while the notebook is open, the street waits — no meetings can
      // start behind the page you are writing
      if (writeOpenRef.current) return;
      if (hit.kind === "you") {
        setMirrorOpen(true);
        return;
      }
      if (encounterKey && hit.key === encounterKey) {
        advanceEncounter();
        return;
      }
      if (hit.key === PET_KEY) {
        // it is right there: no walking over, no waiting for the ground
        if (encounterKey) return;
        strokeCat();
        catSays(`pet.purr.${catClose}`, 2400);
        return;
      }
      if (later) {
        // you are up in the rocket: they wave, and the walk starts once you
        // are down again
        setTouchPick(null);
        hum().click();
        setEmote({ key: hit.key, icon: "emote_wave", until: Date.now() + 2200 });
        return;
      }
      // start the walk — the greeting happens when you actually arrive.
      // They wave back right away, so the tap visibly landed on a person
      // and the pause reads as "walking over", not "app stopped working".
      clearEncounterTimers();
      encStageRef.current = null;
      setBubble(null);
      setTouchPick(null); // a day picked earlier would lie across the talk
      hum().click();
      setEmote({ key: hit.key, icon: "emote_wave", until: Date.now() + 2200 });
      setEncounterKey(hit.key);
    },
    [clearEncounterTimers, hum, encounterKey, advanceEncounter, strokeCat, catSays, catClose],
  );

  /** you arrived: the exchange — their line, your reply, then goodbye */
  const onEncounterMeet = useCallback(
    (hit: { key: string; kind: string; seed: number }) => {
      if (encStageRef.current !== null) return; // already exchanged
      if (demoRef.current && tourRef.current && !tourTalkedRef.current && hit.key === "person:0") {
        // the guide's walk ends here: two streets of talk, then a finger
        // pointed at the star below — the compass carries the rest
        tourTalkedRef.current = true;
        setTourApproach(false);
        encStageRef.current = "their";
        const gName = nameOf("person", hash32("person:0"));
        const gSay = (
          text: string,
          choices?: { label: string; pick: () => void }[],
          // ceremony lines wait for the reader — an expired bubble here
          // once softlocked the whole tour
          until = 86400000,
        ) => setBubble({ key: "person:0", name: gName, text, until: Date.now() + until, choices });
        const gStar = () => {
          tourPhaseRef.current = "star";
          setTourStar(true);
          setUiVisible(true);
          const phone = typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches;
          gSay(t(phone ? "tour.star" : "tour.star.desktop"));
        };
        const g2 = () =>
          gSay(t("tour.2"), [{ label: t("tour.2.r"), pick: () => { hum().click(); gStar(); } }]);
        const g1 = () =>
          gSay(t("tour.1"), [{ label: t("tour.1.r"), pick: () => { hum().click(); g2(); } }]);
        // a wave floats over the guide for the whole talk — you can
        // always see who is speaking to you
        setEmote({ key: "person:0", icon: "emote_wave", until: Date.now() + 600000 });
        gSay(t("tour.hello"), [{ label: t("tour.hello.r"), pick: () => { hum().click(); g1(); } }]);
        return;
      }
      const kind = hit.kind as CreatureKind;
      const now = Date.now();
      const d = new Date(now);
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const had = game.bonds[hit.key];
      const nextBonds = greet(game.bonds, hit.key, today);
      const tierBefore = tierOf(had);
      const tierAfter = tierOf(nextBonds[hit.key]);
      const name = nameOf(kind, hit.seed);
      const sinceGreet = had ? daysBetween(had.last, today) : 0;
      const wroteTonight = metrics.some((m) => m.date === today);
      encWroteRef.current = wroteTonight;
      const quest = questRef.current;
      const isGiver = quest !== null && hit.key === quest.key;
      // the favour is an event, not a script: the ask lands once, the thanks
      // lands once, and afterwards the giver is just a neighbour again
      const questPhase = quest?.done ? "thanks" : "ask";
      const questId = quest ? errandId(quest.orderId, questPhase) : null;
      const questSaid = quest ? errandSaid(game.talk, quest.orderId, questPhase, today) : false;
      const questText =
        isGiver && !questSaid
          ? (quest.done ? QUEST_LINES[quest.orderId]?.thanks : QUEST_LINES[quest.orderId]?.ask)
          : undefined;
      const addressed = questText
        ? (game.name ? `${game.name}\uff0c` : "") + (lang === "zh" ? questText.zh : questText.en)
        : null;
      // the favour speaks as its own subject: the ask offers quest replies,
      // the thanks lands as being-noticed warmth
      const spoken = addressed
        ? { text: addressed, topic: (quest && quest.done ? "you" : "quest") as Topic }
        : lineFor(
        {
          kind,
          tier: tierAfter,
          hour: d.getHours(),
          weather: effectiveWeather === "none" ? "base" : effectiveWeather,
          firstMeet: !had,
          profession: kind === "person" ? professionOf(hit.seed) : undefined,
          wroteTonight,
          streak: streakOf(metrics, today),
          totalNotes: metrics.length,
          daysSinceGreet: sinceGreet,
          name: game.name || undefined,
          echo: weekEchoRef.current ?? undefined,
          bench: game.owned.includes("bench"),
          dog: game.owned.includes("dog") && !(game.stashed ?? []).includes("dog"),
          said: game.talk?.said,
          today,
          lastReply: (() => {
            const r = game.talk?.replies[hit.key];
            if (!r) return undefined;
            return { id: r.id, topic: r.topic, daysAgo: daysBetween(r.at, today) };
          })(),
        },
        Math.random(),
        lang,
      );
      // the spoken line goes on the record: cooldowns and milestones,
      // and a delivered callback is consumed. What YOU said is recorded
      // only at the moment you actually pick a reply — never here.
      let talk2 = spoken.id ? markSaid(game.talk, spoken.id, today) : game.talk;
      // the errand line has no lineId of its own — record it by hand
      if (addressed && questId) talk2 = markSaid(talk2, questId, today);
      if (spoken.callback && talk2 && talk2.replies[hit.key]) {
        const rest = { ...talk2.replies };
        delete rest[hit.key];
        talk2 = { said: talk2.said, replies: rest };
      }
      if (nextBonds !== game.bonds || talk2 !== game.talk) {
        const next: GameState = {
          ...game,
          bonds: nextBonds,
          ...(talk2 !== undefined && { talk: talk2 }),
          updatedAt: now,
        };
        setGame(next);
        scheduleBondSave(next);
      }
      const line = spoken.text;
      const shownName = had ? name : t("bubble.someone");
      encNameRef.current = shownName;
      encTopicRef.current = spoken.topic;
      encTierRef.current = tierAfter;
      encRoundRef.current = 1;
      encUsedRef.current = [];
      encKeyRef.current = hit.key;
      encProfRef.current = kind === "person" ? professionOf(hit.seed) : undefined;
      // the exchange is a fork now: you choose what to say or do
      let choices: { label: string; pick: () => void }[];
      if (kind === "cat" || kind === "dog") {
        choices = PET_ACTIONS[kind].map((a) => ({
          label: lang === "zh" ? a.zh : a.en,
          pick: () => {
            encStageRef.current = "reply";
            encCloserRef.current = null;
            hum().click();
            setEmote({ key: hit.key, icon: a.emote, until: Date.now() + 2400 });
            setBubble({
              key: hit.key,
              name: shownName,
              text: lang === "zh" ? a.react.zh : a.react.en,
              until: Date.now() + 30000,
            });
          },
        }));
      } else {
        // bespoke first: a line with its own written answers offers
        // those — the reply answers the sentence, not just the topic.
        // The topic pool covers lines the script hasn't reached yet,
        // and tops up when only one bespoke answer fits this tier.
        const bespoke = (spoken.answers ?? []).filter((a) => (a.tier ?? 0) <= tierAfter);
        if (bespoke.length >= 2) {
          const shuffled = [...bespoke].sort(() => Math.random() - 0.5).slice(0, 2);
          choices = replyChoices(shuffled);
        } else {
          const pool = repliesFor(spoken.topic, tierAfter, Math.random(), [], wroteTonight);
          choices = replyChoices([...bespoke, ...pool].slice(0, 2));
        }
      }
      // the opening ends where the conversation begins: only now does a
      // tap mean "next" again — one during her walk used to end it early
      tourHoldRef.current = false;
      setBubble({ key: hit.key, name: shownName, text: line, until: now + 30000, choices });
      setEmote({
        key: hit.key,
        icon:
          isGiver && quest.done
            ? "emote_heart"
            : !had
              ? "emote_dots"
              : tierAfter > tierBefore
                ? "emote_heart"
                : "emote_wave",
        until: now + 2200,
      });
      hum().greet(hit.seed);
      if (tierAfter > tierBefore) hum().settle();
      encStageRef.current = "their";
      encTimersRef.current.push(window.setTimeout(() => setEncounterKey(null), 45000));
    },
    [game, hum, scheduleBondSave, lang, metrics, effectiveWeather, replyChoices, t],
  );

  /* bubbles and emotes fade on their own clock */
  useEffect(() => {
    if (!bubble) return;
    const t = window.setTimeout(() => setBubble(null), Math.max(0, bubble.until - Date.now()));
    return () => window.clearTimeout(t);
  }, [bubble]);
  useEffect(() => {
    if (!emote) return;
    const t = window.setTimeout(() => setEmote(null), Math.max(0, emote.until - Date.now()));
    return () => window.clearTimeout(t);
  }, [emote]);

  /** the Mirror's one verb: put this on, paying for whatever in it is new.
   *  One step, so a look can never be worn with half of it paid for */
  /** the mirror's one payment: what is new is paid for and all of it used */
  const payFor = useCallback(
    (buying: { id: string; cost: number }[], use: (prev: GameState) => Partial<GameState>): boolean => {
      if (demoRef.current) return false; // museum glass here too
      if (buying.reduce((sum, p) => sum + p.cost, 0) > earned - game.spent) return false;
      setGame((prev) => {
        const fresh = buying.filter((p) => !prev.owned.includes(p.id));
        const next: GameState = {
          ...prev,
          ...use(prev),
          spent: prev.spent + fresh.reduce((sum, p) => sum + p.cost, 0),
          owned: [...prev.owned, ...fresh.map((p) => p.id)],
          updatedAt: Date.now(),
        };
        void saveGameState(next, clientRef.current);
        return next;
      });
      if (buying.length > 0) hum().purchase();
      return true;
    },
    [earned, game.spent, hum],
  );
  const wearLook = useCallback(
    (look: GameState["look"], buying: { id: string; cost: number }[]) => payFor(buying, () => ({ look })),
    [payFor],
  );

  /* the neighbours you know, for the Registry */
  const knownResidents = useMemo(() => {
    return Object.entries(game.bonds ?? {})
      .filter(([key]) => key !== PET_KEY) // that one lives with you
      .map(([key, bond]) => {
        const kind = key.split(":")[0] as CreatureKind;
        const seed = hash32(key);
        return {
          key,
          kind,
          seed,
          name: nameOf(kind, seed),
          tier: tierOf(bond),
          days: bond.n,
          prof: kind === "person" ? professionOf(seed) : null,
        };
      })
      .sort((a, b) => b.days - a.days);
  }, [game.bonds]);

  /* the ambience bus follows tonight's sky */
  useEffect(() => {
    hum().setWeather(effectiveWeather);
  }, [effectiveWeather, humOn, hum]);

  /* level-up: a named moment, not a number — one line, one chord, and the
     growth wave city3d already plays */
  const prevLevelRef = useRef<number | null>(null);
  const [levelToast, setLevelToast] = useState(false);
  const [worksToast, setWorksToast] = useState(false);
  useEffect(() => {
    const prev = prevLevelRef.current;
    prevLevelRef.current = level;
    if (prev === null || level <= prev || metrics.length === 0) return;
    hum().levelUp();
    const show = window.setTimeout(() => setLevelToast(true), 10);
    return () => window.clearTimeout(show);
  }, [level, hum, metrics.length]);
  // its own clock: a page landing while it is up used to cancel the hiding,
  // and whatever waits for a quiet screen then waited for good
  useEffect(() => {
    if (!levelToast) return;
    const id = window.setTimeout(() => setLevelToast(false), 5200);
    return () => window.clearTimeout(id);
  }, [levelToast]);

  /* public works resolve on real time; completion stamps once and the
     caretaker's letter arrives — in tata.json, never in the vault */
  const works = useMemo(
    () =>
      (game.commissions ?? []).map((c) => ({
        id: c.id,
        block: c.block,
        progress: nowTs ? progressOf(c, nowTs) : 0,
      })),
    [game.commissions, nowTs],
  );

  useEffect(() => {
    const now = Date.now();
    const done = resolveCommissions(game.commissions ?? [], now).built.filter((b) => {
      const c = (game.commissions ?? []).find((x) => x.id === b.id);
      return c && !c.rewardClaimed;
    });
    if (done.length === 0) return;
    const id = window.setTimeout(() => {
      setGame((prev) => {
        const pending = resolveCommissions(prev.commissions ?? [], now).built.filter((b) => {
          const c = (prev.commissions ?? []).find((x) => x.id === b.id);
          return c && !c.rewardClaimed;
        });
        if (pending.length === 0) return prev;
        const d = new Date(now);
        const pad2 = (n: number) => String(n).padStart(2, "0");
        const today2 = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        const next: GameState = {
          ...prev,
          commissions: (prev.commissions ?? []).map((c) =>
            pending.some((b) => b.id === c.id)
              ? { ...c, completedAt: c.completedAt ?? now, rewardClaimed: true }
              : c,
          ),
          letters: [
            ...(prev.letters ?? []),
            ...pending
              .filter((b) => !(prev.letters ?? []).some((l) => l.id === b.id))
              .map((b) => ({ id: b.id, date: today2, read: false })),
          ],
          updatedAt: now,
        };
        if (!demoRef.current) void saveGameState(next, clientRef.current);
        return next;
      });
      hum().levelUp();
      setWorksToast(true);
      window.setTimeout(() => setWorksToast(false), 5200);
    }, 600);
    return () => window.clearTimeout(id);
    // nowTs: an open page re-checks each minute, so opening day arrives live
  }, [game.commissions, nowTs, hum]);

  /* the archive writes a ledger for last month, once, when it has pages */
  useEffect(() => {
    if (!today || metrics.length === 0) return;
    const d = new Date(today + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() - 1);
    const prevMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const id2 = `month-${prevMonth}`;
    const pages = metrics.filter((m) => m.date.startsWith(prevMonth) && !m.file.startsWith("__")).length;
    if (pages === 0) return;
    const timer = window.setTimeout(() => {
      setGame((prev) => {
        if ((prev.letters ?? []).some((l) => l.id === id2)) return prev;
        const next: GameState = {
          ...prev,
          letters: [...(prev.letters ?? []), { id: id2, date: today, read: false }],
          updatedAt: Date.now(),
        };
        if (!demoRef.current) void saveGameState(next, clientRef.current);
        return next;
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [metrics, today]);


  const orderCommission = useCallback(
    (id: string) => {
      if (demoRef.current) return;
      const def = commissionDef(id);
      if (!def) return;
      setGame((prev) => {
        if ((prev.commissions ?? []).some((c) => c.id === id)) return prev;
        if (earned - prev.spent < def.cost) return prev;
        if (def.minLevel > level) return prev;
        const next: GameState = {
          ...prev,
          spent: prev.spent + def.cost,
          commissions: [
            ...(prev.commissions ?? []),
            {
              id,
              block: Math.max(0, cityPlan.blocks.length - 1),
              placedAt: Date.now(),
              completedAt: null,
              rewardClaimed: false,
            },
          ],
          updatedAt: Date.now(),
        };
        if (!demoRef.current) void saveGameState(next, clientRef.current);
        hum().purchase();
        return next;
      });
    },
    [earned, level, hum, cityPlan.blocks.length],
  );

  /** stats of one calendar month — pages, nights, longest run */
  const monthStats = useCallback(
    (month: string) => {
      const days = [...new Set(
        metrics.filter((m) => m.date.startsWith(month) && !m.file.startsWith("__")).map((m) => m.date),
      )].sort();
      const set = new Set(days);
      let best = 0;
      for (const d of days) {
        let run = 1;
        let cur = d;
        for (;;) {
          const t2 = new Date(cur + "T00:00:00Z").getTime() + 86400000;
          const nd = new Date(t2);
          cur = `${nd.getUTCFullYear()}-${String(nd.getUTCMonth() + 1).padStart(2, "0")}-${String(nd.getUTCDate()).padStart(2, "0")}`;
          if (!set.has(cur)) break;
          run += 1;
        }
        best = Math.max(best, run);
      }
      const pages = metrics.filter((m) => m.date.startsWith(month) && !m.file.startsWith("__")).length;
      return { pages, days: days.length, streak: best };
    },
    [metrics],
  );

  const bodyOf = useCallback(
    (id: string, date: string) => {
      const body = id.startsWith("month-")
        ? monthlyLetterBody(id.slice(6), monthStats(id.slice(6)), lang)
        : letterBody(id, { months: cityPlan.blocks.length, pages: metrics.length, date }, lang);
      return game.name
        ? body
            .replace(/^寫字的人。/, `${game.name}。`)
            .replace(/^To the one who writes\./, `To ${game.name}.`)
        : body;
    },
    [monthStats, cityPlan.blocks.length, metrics.length, lang, game.name],
  );

  const extras = useMemo(() => {
    const on = (id: string) => game.owned.includes(id) && !(game.stashed ?? []).includes(id);
    return {
      cats: on("cats") ? 4 : 0,
      birds: on("birds") ? 6 : 0,
      dogs: on("dog") ? 1 : 0,
    };
  }, [game.owned, game.stashed]);

  /* the nightly favour: a resident claims one of tonight's work orders */
  const quest = useMemo(() => {
    if (!today || cityPlan.lots.length === 0) return null;
    const orders = workOrders(metrics, today);
    const order = favourPick(orders);
    if (!order) return null;
    const persons = creaturesFor(cityPlan, cityPlan.lots.length, extras).filter(
      (c) => c.kind === "person",
    );
    if (persons.length === 0) return null;
    // rendezvous pick: `hash % persons.length` re-drew the giver whenever
    // the city grew mid-day — write a page, and the question mark jumped
    // to another resident. Highest per-person score is stable.
    const giver = persons.reduce((best, p) =>
      hash32(today + ":giver:" + p.key) > hash32(today + ":giver:" + best.key) ? p : best,
    );
    return { key: giver.key, seed: giver.seed, orderId: order.id, done: order.done };
  }, [metrics, today, cityPlan, extras]);
  useEffect(() => {
    questRef.current = quest;
  }, [quest]);
  /* the question mark means "I have something to ask you" — once he has
     asked, it has served its purpose and comes down for the day. It is an
     invitation, not a progress bar. */
  const questMark = useMemo(() => errandMark(quest, game.talk, today), [quest, game.talk, today]);
  /* the week's echo: one short line from your recent pages, carried into
     the streets — residents you know (tier 2+) quote you back. The demo
     city reads nobody's diary. */
  const weekEchoRef = useRef<string | null>(null);
  useEffect(() => {
    if (isDemoCity || !today || metrics.length === 0) return;
    const d0 = new Date(today + "T00:00:00");
    d0.setDate(d0.getDate() - 7);
    const cutoff = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, "0")}-${String(d0.getDate()).padStart(2, "0")}`;
    const recent = metrics
      .filter(
        (m) =>
          !m.file.startsWith("__") &&
          m.date >= cutoff &&
          m.words > 0,
      )
      .sort((a, b) => b.mtime - a.mtime)
      .slice(0, 14);
    const client = clientRef.current;
    if (recent.length === 0 || !client) return;
    let dead = false;
    void (async () => {
      const found: string[] = [];
      for (const m of recent) {
        try {
          const text = await client.read(m.file);
          for (const raw of text.split("\n")) {
            if (raw.includes("[!")) continue; // callouts stay off the street
            const line = raw
              .replace(/^[>#\-*\s\d.\u3001\[\]!]+/, "")
              .replace(/[*_`~\[\]#]/g, "")
              .trim();
            if (!line || /^\d{1,2}:\d{2}/.test(line)) continue;
            const len = [...line].length;
            if (len < 4 || len > 16) continue;
            found.push(line);
          }
        } catch {
          /* an unreadable page just stays unquoted */
        }
      }
      if (dead || found.length === 0) return;
      weekEchoRef.current = found[hash32(today + ":echo") % found.length];
    })();
    return () => {
      dead = true;
    };
  }, [isDemoCity, today, metrics]);
  /* the demo's guide: a beat after the city fades in, the oldest
     neighbour crosses the street to the newcomer — the camera leans in,
     and the conversation starts when they arrive. */
  const tourRef = useRef(false);
  const tourTalkedRef = useRef(false);
  /* star → compass → done: where the walk-through stands */
  const tourPhaseRef = useRef<"idle" | "star" | "compass" | "done">("idle");
  useEffect(() => {
    if (!demoRoam || !isDemoCity) return;
    // a timeout keeps the reveal out of the render commit
    const id = window.setTimeout(() => setDemoExitVisible(true), 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemoCity]);
  useEffect(() => {
    if (!isDemoCity || demoRoam || !introDone || tourRef.current || metrics.length === 0) {
      tourHoldRef.current = false;
      return;
    }
    tourHoldRef.current = true;
    const ids: number[] = [];
    // the clock starts when the veil lifts: the camera sweeps the city and
    // closes in on you; you stop and look around for a beat before
    // wondering aloud — only when the line has faded do you
    // turn back to the street, and the neighbour crosses over
    ids.push(window.setTimeout(() => setTourWonder(true), OVERTURE_MS + 60));
    ids.push(
      window.setTimeout(() => {
        setBubble({
          key: "you:0",
          name: t("bubble.you"),
          text: t("tour.walk"),
          // outlasts the wait on purpose: the call replaces it. Expiring on
          // the same tick used to wipe the call off the screen too
          until: Date.now() + 8000,
        });
      }, OVERTURE_MS + 900),
    );
    ids.push(
      window.setTimeout(() => {
        // marked NOW, not at scheduling: a dep change inside the wait
        // would cancel the timer with the flag already burnt
        tourRef.current = true;
        setTourWonder(false);
        setTourApproach(true);
        setEncounterKey("person:0");
        // a voice first, then the camera turns to see whose it is
        setEmote({ key: "person:0", icon: "emote_wave", until: Date.now() + 5600 });
        setBubble({
          key: "person:0",
          name: nameOf("person", hash32("person:0")),
          text: t("tour.call"),
          until: Date.now() + 12000,
        });
      }, OVERTURE_MS + 3300),
    );
    // failsafe: if the guide never reached you, the way home shows up —
    // but never mid-ceremony over a conversation that IS happening
    ids.push(window.setTimeout(() => {
      tourHoldRef.current = false; // she never came — do not hold the screen hostage
      if (!tourTalkedRef.current) setDemoExitVisible(true);
    }, 90000));
    return () => {
      tourHoldRef.current = false;
      for (const id of ids) window.clearTimeout(id);
    };
  }, [isDemoCity, demoRoam, introDone, metrics, t]);

  /* the favour's receipt: when tonight's asked-for order lands, say so
     once — otherwise the tip arrives in silence. It lands mid-sentence,
     so the word waits until the book is away */
  const [questDue, setQuestDue] = useState(false);
  const [questToast, setQuestToast] = useState(false);
  const questDoneSeenRef = useRef<boolean | null>(null);
  useEffect(() => {
    // tri-state: null while the quest hasn't loaded. Booting an app whose
    // favour was already done is data ARRIVING, not a favour LANDING —
    // only a false→true edge with the quest present on both sides rings.
    const now = quest ? quest.done : null;
    const was = questDoneSeenRef.current;
    questDoneSeenRef.current = now;
    if (was === false && now === true) setQuestDue(true);
  }, [quest]);
  /* the day your cat comes closer it is said once, when the page and the
     panels are put away and nobody else is talking */
  const catHad = game.bonds?.[PET_KEY]?.n;
  const catHadRef = useRef(catHad);
  const [catCloser, setCatCloser] = useState<number | null>(null);
  useEffect(() => {
    const now = isDemoCity ? null : cameCloser(catHadRef.current, catHad);
    catHadRef.current = catHad;
    if (now !== null) setCatCloser(now);
  }, [catHad, isDemoCity]);
  const catWaits =
    writeOpen || mirrorOpen !== false || shopOpen || dexOpen || settingsOpen || searchOpen || replayOn || Boolean(encounterKey || bubble || moveMode) ||
    questDue || questToast || foundToast || worksToast || levelToast || moveToast !== null || !introDone;
  useEffect(() => {
    if (catCloser === null || catWaits) return;
    const rising = ceremony?.from !== undefined ? ceremony.n + RISE_SEEN_MS - Date.now() : 0;
    const id = window.setTimeout(() => {
      setCatCloser(null);
      hum().purr();
      setEmote({ key: PET_KEY, icon: "emote_heart", until: Date.now() + 3600 });
      catSays(`pet.closer.${catCloser}`, 4200);
    }, Math.max(900, rising));
    return () => window.clearTimeout(id);
  }, [catCloser, catWaits, ceremony, hum, catSays]);

  // after the building has gone up and the camera steps back, and never on
  // top of another notice
  useEffect(() => {
    if (!questDue || writeOpen || foundToast || worksToast || moveToast) return;
    const rising = ceremony?.from !== undefined ? ceremony.n + RISE_SEEN_MS - Date.now() : 0;
    const id = window.setTimeout(() => {
      setQuestDue(false);
      setQuestToast(true);
    }, Math.max(900, rising));
    return () => window.clearTimeout(id);
  }, [questDue, writeOpen, foundToast, worksToast, moveToast, ceremony]);
  // the hide timer lives on the toast itself — hanging it on `quest`
  // meant every city replan rebuilt the effect, cancelled the alarm,
  // and the receipt stayed up forever
  useEffect(() => {
    if (!questToast) return;
    const id = window.setTimeout(() => setQuestToast(false), 6000);
    return () => window.clearTimeout(id);
  }, [questToast]);
  const decor = useMemo(() => {
    const on = (id: string) => game.owned.includes(id) && !(game.stashed ?? []).includes(id);
    return {
      lamps: on("lamps"),
      trees: on("trees"),
      fountain: on("fountain"),
      harbor: on("harbor"),
      viaduct: on("viaduct"),
      observatory: on("observatory"),
      sister: on("sister"),
      comet: on("comet"),
      balloon: on("balloon"),
      windmill: on("windmill"),
      ferris: on("ferris"),
      cinema: on("cinema"),
      tram: on("tram"),
      fireworks: on("fireworks"),
      aurora: on("aurora"),
      carousel: on("carousel"),
      rocket: on("rocket"),
    };
  }, [game.owned, game.stashed]);

  /* ---------- search lights up the city ---------- */

  useEffect(() => {
    const q = query.trim();
    const client = clientRef.current;
    if (!searchOpen || !q || !client) {
      setSearchHits(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const finish = (found: [string, string][]) => {
        if (!controller.signal.aborted) setSearchHits(new Map(found));
      };
      if (client.search) {
        client
          .search(q, controller.signal)
          .then((found) => finish(found.map((f) => [f.name, snippetOf(f.snippet, q)])))
          .catch(() => {});
        return;
      }
      // no full-text road on this bridge — walk it: read the pages
      // themselves. A decade of nightly pages weighs two megabytes;
      // pretending the words inside them are unsearchable was absurd.
      void (async () => {
        const ql = q.toLowerCase();
        const cache = searchDocsRef.current;
        const hits: [string, string][] = [];
        const files = metrics.map((m) => ({ file: m.file, mtime: m.mtime }));
        for (let i = 0; i < files.length && !controller.signal.aborted; i += 8) {
          await Promise.all(
            files.slice(i, i + 8).map(async ({ file, mtime }) => {
              let entry = cache.get(file);
              if (!entry || entry.mtime !== mtime) {
                try {
                  const doc = await client.readDoc(file);
                  entry = { mtime, text: doc.content ?? "" };
                  cache.set(file, entry);
                } catch {
                  return; // an unreadable page just isn't a hit
                }
              }
              if (entry.text.toLowerCase().includes(ql)) hits.push([file, snippetOf(entry.text, q)]);
            }),
          );
        }
        finish(hits);
      })();
    }, 350);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, searchOpen, metrics]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchOpen || !q) return null;
    if (q.startsWith("#")) {
      // tag search is fully local — the city lights up by topic
      const tag = q.slice(1);
      return new Set(
        metrics
          .filter((m) => (m.tags ?? []).some((t2) => t2.toLowerCase().includes(tag)))
          .map((m) => m.file),
      );
    }
    const byName = new Set(
      metrics.filter((m) => displayFile(m.file).toLowerCase().includes(q)).map((m) => m.file),
    );
    if (!searchHits) return byName;
    return new Set([...byName, ...searchHits.keys()]);
  }, [searchOpen, query, metrics, searchHits]);

  /** what the search lists: newest day first, whatever was edited last */
  const found = useMemo(
    () =>
      matches
        ? metrics
            .filter((m) => matches.has(m.file))
            .sort((a, b) => (a.date === b.date ? b.mtime - a.mtime : a.date < b.date ? 1 : -1))
        : [],
    [matches, metrics],
  );

  /* ---------- month travel ---------- */

  useEffect(() => {
    const n = cityPlan.blocks.length - 1;
    const id = window.setTimeout(() => setMonthIx(n), 0);
    return () => window.clearTimeout(id);
  }, [cityPlan.blocks.length]);

  const jumpMonth = useCallback(
    (dir: -1 | 1) => {
      setMonthIx((prev) => {
        const next = Math.min(cityPlan.blocks.length - 1, Math.max(0, prev + dir));
        const block = cityPlan.blocks[next];
        if (block) setGoMonth({ x: block.x, z: block.z, n: Date.now() });
        return next;
      });
    },
    [cityPlan.blocks],
  );

  useEffect(() => {
    if (!moveMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoveMode(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moveMode]);

  /* the year rings: replay the city from its first page to tonight */
  useEffect(() => {
    if (!replayOn || metrics.length === 0 || !today) return;
    const { beats, whole, end } = replayScore(metrics.map((m) => m.date));
    const roof = cityPlan.lots.reduce((most, l) => Math.max(most, Math.min(l.floors, levelCap)), 1);
    const t0 = performance.now();
    let at = -1;
    let id = 0;
    const tick = () => {
      const now = performance.now() - t0;
      if (now >= end) {
        setReplayOn(false);
        return;
      }
      // a slow moment is caught up with, not added on
      while (at + 1 < beats.length && beats[at + 1].at <= now) at += 1;
      setReplayAt(now >= whole ? { date: today, whole: true, roof } : { date: beats[at].date, whole: false, roof });
      const next = beats[at + 1]?.at ?? (now < whole ? whole : end);
      id = window.setTimeout(tick, Math.max(0, next - now));
    };
    id = window.setTimeout(tick, 0);
    return () => {
      window.clearTimeout(id);
      setReplayAt(null);
    };
  }, [replayOn, metrics, today, cityPlan, levelCap]);

  /** how long each page is — the archive says so beside its date */
  const wordsByFile = useMemo(() => new Map(metrics.map((m) => [m.file, m.words])), [metrics]);
  const leadsByFile = useMemo(() => new Map(metrics.map((m) => [m.file, m.lead ?? ""])), [metrics]);

  /* the star was tapped: the compass takes centre stage and the guide
     names each of its points in turn — the show runs itself, and only
     the last question waits for an answer */
  useEffect(() => {
    if (!compassOpen || tourPhaseRef.current !== "star") return;
    tourPhaseRef.current = "compass";
    setTourStar(false);
    setTourShowcase(true);
    setUiVisible(true);
    const gName = nameOf("person", hash32("person:0"));
    const gSay = (
      text: string,
      choices?: { label: string; pick: () => void }[],
      until = 86400000,
      more = false,
    ) => setBubble({ key: "person:0", name: gName, text, until: Date.now() + until, choices, more });
    const endShowcase = () => {
      setTourShowcase(false);
      setTourFold(false);
      setTourHi(-1);
      setCompassOpen(false);
    };
    const firstPage = () => {
      window.localStorage.setItem("tata.visited", "1");
      window.localStorage.setItem("tata.firstpage", "1");
      goTo("");
    };
    const roam = () => {
      tourPhaseRef.current = "done";
      setDemoExitVisible(true);
      setEmote(null);
      setTourStar(false);
      endShowcase();
      clearEncounterTimers();
      encStageRef.current = null;
      setEncounterKey(null);
      window.localStorage.setItem("tata.visited", "1");
      gSay(t("tour.roam.end"), undefined, 9000);
    };
    const lines = ["tour.c1", "tour.c2", "tour.c3", "tour.c4", "tour.c5"];
    let step = 0;
    let foldId = 0;
    const showStep = () => {
      setTourHi(step);
      setUiVisible(true);
      gSay(t(lines[step]), undefined, undefined, true);
    };
    const next = () => {
      hum().click();
      if (step < lines.length - 1) {
        step += 1;
        showStep();
        return;
      }
      tourNextRef.current = null;
      // the lesson is over: the ring fades out first, then the star
      // fades back in — never a hard cut
      setTourHi(-1);
      setTourFold(true);
      foldId = window.setTimeout(() => {
        setTourFold(false);
        setTourShowcase(false);
        setCompassOpen(false);
        setTourStar(true);
      }, 520);
      // a decision, not a notice: the question waits all night
      gSay(t("tour.ask"), [
        { label: t("tour.go"), pick: firstPage },
        { label: t("tour.stay"), pick: () => { hum().click(); roam(); } },
      ], 86400000);
    };
    tourNextRef.current = next;
    showStep();
    return () => {
      tourNextRef.current = null;
      window.clearTimeout(foldId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compassOpen]);

  useSheetPull();

  /* summoned compass: any outside tap or six idle seconds puts it away */
  useEffect(() => {
    if (!compassOpen) return;
    const close = (e: PointerEvent) => {
      // while the guide is naming its points, the compass stays out
      if (tourPhaseRef.current === "compass") return;
      const el = e.target as HTMLElement | null;
      if (el?.closest(".dpad") || el?.closest(".dpad-summon")) return;
      setCompassOpen(false);
    };
    document.addEventListener("pointerdown", close, true);
    const id = window.setTimeout(() => {
      if (tourPhaseRef.current !== "compass") setCompassOpen(false);
    }, 8000);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      window.clearTimeout(id);
    };
  }, [compassOpen]);

  /* ---------- intro ---------- */

  useEffect(() => {
    const seen = window.localStorage.getItem("tata.visited");
    let welcomeTimer: number | null = null;
    if (!seen && !new URLSearchParams(window.location.search).get("demo")) {
      welcomeTimer = window.setTimeout(() => setWelcomeOpen(true), 0);
    }
    try {
      window.sessionStorage.removeItem(THROUGH_KEY);
    } catch {}
    const t1 = window.setTimeout(() => setIntro(true), seen ? 40 : 150);
    const t2 = window.setTimeout(() => setHeldLong(true), through ? 0 : seen ? 420 : 2100);
    const t3 = window.setTimeout(() => setIntroDone(true), DRAWN_WAIT_MS);
    // in its own typeface from the first frame: a late one would change its shape
    let t4: number | null = null;
    let gone = false;
    const name = () => {
      if (gone || t4 !== null) return;
      setNamed(true);
      t4 = window.setTimeout(() => setStage(true), NAME_WAIT_MS);
    };
    const t5 = window.setTimeout(name, 400);
    void document.fonts?.load('64px "Cubic 11"', "Tata").then(name, name);
    return () => {
      gone = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t5);
      if (t4 !== null) window.clearTimeout(t4);
      if (welcomeTimer !== null) window.clearTimeout(welcomeTimer);
    };
  }, [through]);
  useEffect(() => {
    if (!heldLong || !(cityDrawn || !gl3d)) return;
    // a moment on: the first frame is the heavy one
    const id = window.setTimeout(() => setIntroDone(true), 60);
    return () => window.clearTimeout(id);
  }, [heldLong, cityDrawn, gl3d]);

  /* ---------- language ---------- */

  useEffect(() => {
    const saved = loadLang();
    document.documentElement.lang = saved === "zh" ? "zh-Hant" : "en";
    if (saved !== "en") window.setTimeout(() => setLang(saved), 0);
  }, []);

  const changeLang = useCallback((next: Lang) => {
    saveLang(next);
    setLang(next);
    document.documentElement.lang = next === "zh" ? "zh-Hant" : "en";
  }, []);

  /* ---------- sound prefs ---------- */

  useEffect(() => {
    try {
      if (window.localStorage.getItem(HUM_KEY) === "1") {
        window.setTimeout(() => setHumOn(true), 0);
      }
      if (window.localStorage.getItem(CHIME_KEY) === "0") {
        window.setTimeout(() => setChimeOn(false), 0);
      }
    } catch {}
  }, []);

  useEffect(() => {
    hum().setChime(chimeOn);
    try {
      window.localStorage.setItem(CHIME_KEY, chimeOn ? "1" : "0");
    } catch {}
  }, [chimeOn, hum]);

  const toggleHum = useCallback(() => {
    setHumOn((on) => {
      const next = !on;
      hum().setHum(next);
      try {
        window.localStorage.setItem(HUM_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  }, [hum]);

  /* resume hum on first gesture if it was on */
  useEffect(() => {
    if (!humOn) return;
    const onGesture = () => hum().setHum(true);
    window.addEventListener("pointerdown", onGesture, { once: true });
    return () => window.removeEventListener("pointerdown", onGesture);
  }, [humOn, hum]);

  /* ---------- idle fade ---------- */

  const scheduleIdle = useCallback(() => {
    if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    if (writeOpenRef.current) return;
    const idleMs = window.matchMedia("(pointer: coarse)").matches ? 3500 : 6000;
    idleTimerRef.current = window.setTimeout(() => {
      // the guide is mid-show — the compass must not doze off
      if (tourPhaseRef.current === "star" || tourPhaseRef.current === "compass") return;
      setUiVisible(false);
    }, idleMs);
  }, []);

  const registerActivity = useCallback(() => {
    setUiVisible(true);
    scheduleIdle();
  }, [scheduleIdle]);

  useEffect(() => {
    scheduleIdle();
    window.addEventListener("pointermove", registerActivity, { passive: true });
    window.addEventListener("pointerdown", registerActivity, { passive: true });
    return () => {
      window.removeEventListener("pointermove", registerActivity);
      window.removeEventListener("pointerdown", registerActivity);
    };
  }, [registerActivity, scheduleIdle]);

  /* ---------- writing ---------- */

  const pinSentence = useCallback(
    (text: string) => {
      if (demoRef.current) return;
      const clean = text.trim().replace(/\s+/g, " ").slice(0, 120);
      if (!clean) return;
      setGame((prev) => {
        const next: GameState = {
          ...prev,
          billboard: { text: clean, date: todayRef.current || "" },
          updatedAt: Date.now(),
        };
        if (!demoRef.current) void saveGameState(next, clientRef.current);
        return next;
      });
      hum().settle(); // the notebook says what was pinned: it covers the city
    },
    [hum],
  );

  const openWrite = useCallback((file?: string) => {
    // the museum's notebook opens (today's blank, read-only) — a fake
    // demo file must never reach the bridge
    if (demoRef.current) file = undefined;
    clearEncounterTimers();
    setEncounterKey(null);
    setBubble(null);
    setReplayOn(false);
    setShooting(false);
    writeOpenRef.current = true;
    setWriteOpen(true);
    setUiVisible(true);
    if (file) setRequestOpen({ file, n: Date.now() });
  }, [clearEncounterTimers]);

  /* back from the tour with the pen in hand: the notebook opens itself */
  useEffect(() => {
    if (!introDone) return;
    if (window.localStorage.getItem("tata.firstpage") !== "1") return;
    window.localStorage.removeItem("tata.firstpage");
    // long enough to see whose land this is
    const id = window.setTimeout(() => openWrite(), 2200);
    return () => window.clearTimeout(id);
  }, [introDone, openWrite]);

  /** landmark placements in world coords — a written day evicts the guest */
  const placements = useMemo(() => {
    const CELL = 3;
    const out: Record<string, { x: number; z: number }> = {};
    for (const [id, cell] of Object.entries(settled(game.placedAt ?? {}, game.stashed ?? []))) {
      const block = cityPlan.blocks.find((b) => b.month === cell.month);
      if (!block) continue;
      const date = dateAtCell(cell.month, cell.col, cell.row);
      if (date !== null && metrics.some((m) => m.date === date)) continue; // words win
      out[id] = { x: block.x + cell.col * CELL + CELL / 2, z: block.z + cell.row * CELL + CELL / 2 };
    }
    return out;
  }, [game.placedAt, game.stashed, cityPlan.blocks, metrics]);

  /* what your cat has */
  const { wear: catWear, yarn: catYarn, post: catPost, house: catHouse } = petThings(game);
  const cat = useMemo(
    () => ({ close: catClose, wear: catWear, yarn: catYarn, post: catPost }),
    [catClose, catWear, catYarn, catPost],
  );

  const petAtHand = useMemo(() => ({ name: catName, wear: catWear, onStroke: strokeCat }), [catName, catWear, strokeCat]);

  /* the street ornaments standing tonight: owned, not stashed, at their
     chosen cell or a deterministic kerb spot near a hashed island */
  const ornaments = useMemo(() => {
    const out: { id: string; x: number; z: number; art?: string }[] = [];
    if (cityPlan.blocks.length === 0) return out;
    // your cat's bed is there from the first evening, on the month you live in
    const nest = placements.nest ?? nestHome(cityPlan.blocks);
    out.push({ id: "nest", ...nest, art: catHouse ? "orn_pethouse" : "orn_petbox" });
    // everyone's own stretch of kerb, kept even while the thing stands
    // elsewhere: moving one must not set the rest sliding along
    const homes: { x: number; z: number }[] = [];
    for (const item of CATALOG) {
      if (!item.daily || !game.owned.includes(item.id)) continue;
      if ((game.stashed ?? []).includes(item.id)) continue;
      const forced = placements[item.id];
      // the sample city dresses the street its opening is staged on
      const staged = isDemoCity ? DEMO_STREET[item.id] : undefined;
      if (staged !== undefined) {
        const front = cityPlan.blocks[cityPlan.blocks.length - 1];
        const own = { x: front.x + staged, z: front.z + 18 + 1.6 };
        homes.push(own);
        out.push({ id: item.id, ...(forced ?? own) });
        continue;
      }
      const h = hash32("orn:" + item.id);
      const b = cityPlan.blocks[h % cityPlan.blocks.length];
      // each takes its own stretch of kerb: slide along until nobody is
      // standing there, then try the street on the north side
      const home = (h >>> 4) % 17;
      let spot = { x: b.x + 2 + home, z: b.z + 18 + 1.6 };
      for (let i = 0; i < 34; i += 1) {
        const at = { x: b.x + 2 + ((home + i) % 17), z: i < 17 ? b.z + 18 + 1.6 : b.z - 1.6 };
        if (homes.every((o) => Math.abs(o.z - at.z) > 1 || Math.abs(o.x - at.x) >= 2.4)) {
          spot = at;
          break;
        }
      }
      homes.push(spot);
      out.push({ id: item.id, ...(forced ?? spot) });
    }
    return out;
  }, [game.owned, game.stashed, placements, cityPlan.blocks, isDemoCity, catHouse]);

  /* the daily shelf's clock — ticks only while the depot is open */
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    if (!shopOpen) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [shopOpen]);

  /* a new building claimed a chosen cell — the landmark steps aside, told */
  useEffect(() => {
    const evicted = Object.entries(game.placedAt ?? {}).filter(([, cell]) => {
      const date = dateAtCell(cell.month, cell.col, cell.row);
      return date !== null && metrics.some((m) => m.date === date);
    });
    if (evicted.length === 0) return;
    const timer = window.setTimeout(() => {
      setGame((prev) => {
        const left = Object.fromEntries(
          Object.entries(prev.placedAt ?? {}).filter(([, cell]) => {
            const date = dateAtCell(cell.month, cell.col, cell.row);
            return !(date !== null && metrics.some((m) => m.date === date));
          }),
        );
        if (Object.keys(left).length === Object.keys(prev.placedAt ?? {}).length) return prev;
        const next: GameState = { ...prev, placedAt: left, updatedAt: Date.now() };
        if (!demoRef.current) void saveGameState(next, clientRef.current);
        return next;
      });
      moveSays(t("move.yield"), 5200);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [game.placedAt, metrics, t, moveSays]);

  /** set one of your things down on a day; a written one says no */
  const placeOn = useCallback((id: string, x: number, z: number): boolean => {
    const CELL = 3;
    const keep = (cell: GameState["placedAt"][string]) => {
      hum().settle();
      setGame((prev) => {
        const next: GameState = { ...prev, placedAt: setDown(prev.placedAt ?? {}, id, cell), updatedAt: Date.now() };
        if (!demoRef.current) void saveGameState(next, clientRef.current);
        return next;
      });
      return true;
    };
    // back in the yard: that is no day, it is where it stands by itself
    if (id === "nest" && isHome({ x, z }, cityPlan.blocks)) return keep({ month: "", col: 0, row: 0 });
    const block = cityPlan.blocks.find(
      (b) => x >= b.x && x < b.x + 7 * CELL && z >= b.z && z < b.z + 6 * CELL,
    );
    if (!block) return false;
    const col = Math.floor((x - block.x) / CELL);
    const row = Math.floor((z - block.z) / CELL);
    const date = dateAtCell(block.month, col, row);
    if (date !== null && metrics.some((m) => m.date === date)) {
      moveSays(t("move.blocked"), 3200);
      return false;
    }
    return keep({ month: block.month, col, row });
  }, [cityPlan.blocks, metrics, hum, t, moveSays]);

  const thingName = (id: string) =>
    id === "nest" ? t("pet.nest") : commissionDef(id)
      ? t("comm." + id + ".name")
      : lang === "en"
        ? (CATALOG.find((c) => c.id === id)?.name ?? id)
        : t("shop." + id + ".name");

  /** the depot's move button: the days light up, and a tap on one sets it down */
  const onPlace = useCallback((at: { x: number; z: number } | null) => {
    if (bubble) {
      setBubble(null);
      return;
    }
    if (!moveMode) return;
    if (at) {
      if (placeOn(moveMode, at.x, at.z)) {
        teachHold(moveMode); // there is a shorter way
        setMoveMode(null);
        setMoveToast(null);
      }
      return;
    }
    hum().click();
    moveSays(t("move.blocked"), 3200);
  }, [bubble, moveMode, placeOn, hum, t, moveSays, teachHold]);

  // it waits for the street: a panel, a page or a talk puts it off
  const learnShown =
    learnHold !== null && !held && !shooting && !moveMode && !replayOn && !writeOpen && !encounterKey && !bubble &&
    !shopOpen && !dexOpen && !mirrorOpen && !settingsOpen && !searchOpen &&
    !(game.stashed ?? []).includes(learnHold);
  useEffect(() => {
    if (!learnShown) return;
    const timer = window.setTimeout(holdKnown, 9000);
    return () => window.clearTimeout(timer);
  }, [learnShown, holdKnown]);

  /** a letter nobody has opened */
  const unopened = (game.letters ?? []).some((l) => !l.read);
  const starMail = unopened && !tourStar && !compassOpen;
  /** pressed on the dial, it opens before the registry does */
  const [mailAt, setMailAt] = useState(0);
  const opensMail =
    unopened && !tourShowcase && !dexOpen &&
    typeof window !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (mailAt === 0) return;
    const last = mailAt === SMALL_MAIL.length - 1;
    const id = window.setTimeout(() => {
      if (compassOpen && !last) {
        setMailAt(mailAt + 1);
        return;
      }
      setMailAt(0);
      if (!compassOpen) return; // put away before it was open: never mind
      setCompassOpen(false);
      setDexOpen(true);
    }, !compassOpen ? 0 : last ? 240 : 80);
    return () => window.clearTimeout(id);
  }, [mailAt, compassOpen]);

  // once there is a city to walk in, and nothing else is being said
  /** down in the street, behind your own back, or over the map */
  const [streetView, setStreetView] = useState(false);
  const streetOpen = metrics.length > 0 && !writeOpen && !replayOn && !moveMode && !held && !shooting;
  const onShooter = useCallback((shoot: (() => HTMLCanvasElement | null) | null) => {
    shooterRef.current = shoot;
  }, []);
  const openCamera = useCallback(() => {
    hum().click();
    // what was open, or being said, is put away
    setBubble(null);
    setHover(null);
    setTouchPick(null);
    setSearchOpen(false);
    setQuery("");
    setSettingsOpen(false);
    setCompassOpen(false);
    setMonthListOpen(false);
    setShooting(true);
  }, [hum]);
  const closeCamera = useCallback(() => {
    hum().click();
    setShooting(false);
  }, [hum]);
  const walkWaits = shooting || catWaits || learnShown || held || compassOpen || isDemoCity || metrics.length === 0;
  useEffect(() => {
    if (walkWaits) return;
    const timer = window.setTimeout(() => {
      if (learnWalk) {
        walkKnown(); // it has been up long enough to read
        return;
      }
      try {
        if (window.localStorage.getItem(WALK_KEY) !== "1") setLearnWalk(true);
      } catch {
        // it could never remember having said it
      }
    }, learnWalk ? 9000 : 4000);
    return () => window.clearTimeout(timer);
  }, [walkWaits, learnWalk, walkKnown]);
  const strideWaits = !streetView || !streetOpen || learnShown || compassOpen || encounterKey !== null || (learnWalk && !walkWaits);
  useEffect(() => {
    if (strideWaits) return;
    const timer = window.setTimeout(() => {
      if (learnStride) {
        strideKnown();
        return;
      }
      try {
        if (window.localStorage.getItem(STRIDE_KEY) !== "1") setLearnStride(true);
      } catch {
        // it could never remember having said it
      }
    }, learnStride ? 9000 : 1600);
    return () => window.clearTimeout(timer);
  }, [strideWaits, learnStride, strideKnown]);

  /** one thing at a time: how to walk comes first */
  const playWaits = strideWaits || learnStride || !beside;
  useEffect(() => {
    if (playWaits || learnPlay) return;
    const timer = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem(PLAY_KEY) !== "1") setLearnPlay(true);
      } catch {
        // it could never remember having said it
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [playWaits, learnPlay]);

  const onHold = useCallback((id: string | null) => {
    if (id) {
      hum().click();
      holdKnown();
    }
    setHeld(id !== null);
  }, [hum, holdKnown]);

  const onGroundTap = useCallback(
    (x: number, z: number, walking = false): boolean => {
      // a notice — or the guide's tour — goes away at a touch of the
      // street, and that touch does nothing else
      if (!encounterKey && bubble) {
        setBubble(null);
        return false;
      }
      if (encounterKey) {
        // still walking over? a tap on open ground calls the visit off —
        // changing your mind mid-street is allowed
        if (encStageRef.current === null) {
          clearEncounterTimers();
          hum().click();
          setEncounterKey(null);
          if (demoRef.current) {
            setDemoExitVisible(true);
            setEmote(null);
          }
        } else {
          // mid-talk, the ground turns the page (it can never open the
          // notebook here — the notebook stays behind the conversation)
          advanceEncounter();
        }
        return false;
      }
      const CELL = 3;
      const block = cityPlan.blocks.find(
        (b) => x >= b.x && x < b.x + 7 * CELL && z >= b.z && z < b.z + 6 * CELL,
      );
      // no day of anybody's: that is a street, and you can walk there
      const street = () => {
        if (writeOpenRef.current || moveMode || replayOn) return false;
        setTouchPick(null);
        return true;
      };
      if (!block || walking) return street();
      const col = Math.floor((x - block.x) / CELL);
      const row = Math.floor((z - block.z) / CELL);
      const date = dateAtCell(block.month, col, row);
      if (!date || !today || date > today) return street(); // the future stays empty
      const existing = metrics.filter((m) => m.date === date);
      const file =
        existing.length > 0
          ? existing.sort((a2, b2) => b2.mtime - a2.mtime)[0].file
          : date === today
            ? `${date} Today.md`
            : `${date}.md`; // backfill: a page for a day that stayed dark
      // on touch, nothing bursts open from a graze — a chip names the
      // page first, and only a second, meant tap unfolds the notebook
      if (metrics.length > 0 && window.matchMedia("(pointer: coarse)").matches && touchPick !== file) {
        hum().click();
        setTouchPick(file);
        return false;
      }
      setTouchPick(null);
      hum().click();
      openWrite(file);
      return false;
    },
    [cityPlan.blocks, metrics, today, openWrite, hum, encounterKey, clearEncounterTimers, advanceEncounter, bubble, touchPick, moveMode, replayOn],
  );


  /** what each page came to by its last keystroke: the city redraws only when
   *  a storey changes, so the exact count and first line wait here */
  const latestRef = useRef(new Map<string, { words: number; lead: string }>());

  const closeWrite = useCallback(() => {
    // Esc and N come only this way, never through onPutAway: the archive's
    // count and first line are brought up to date here for all of them
    const latest = new Map(latestRef.current);
    if (latest.size > 0) {
      setMetrics((prev) => prev.map((m) => (latest.has(m.file) ? { ...m, ...latest.get(m.file) } : m)));
    }
    writeOpenRef.current = false;
    setWriteOpen(false);
    setFocusFile(null);
    setRequestOpen(null);
  }, []);

  /** how tall each page stood when the book was opened on it */
  const openedAtRef = useRef(new Map<string, number>());
  const firstPageRef = useRef(false);

  /** live growth: the building breathes while you type */
  const onWords = useCallback((file: string, words: number, lead: string) => {
    const now = Date.now();
    latestRef.current.set(file, { words, lead });
    if (!openedAtRef.current.has(file)) {
      const before = metricsRef.current.find((m) => m.file === file);
      openedAtRef.current.set(file, before ? floorsOf(before.words) : 0);
    }
    if (now - wordsThrottleRef.current < 300) return;
    wordsThrottleRef.current = now;
    setMetrics((prev) => {
      const index = prev.findIndex((m) => m.file === file);
      if (index >= 0) {
        if (floorsOf(prev[index].words) === floorsOf(words)) return prev;
        const next = [...prev];
        next[index] = { ...next[index], words, mtime: now };
        return next;
      }
      return [...prev, { file, date: dateOf(file, now), words, mtime: now, lead }];
    });
    setFocusFile(file);
  }, []);

  /* the notebook was put away: tonight's building settles under the
     amber — once per day, so the ritual stays a ritual */
  const putAwayDayRef = useRef("");
  const onPutAway = useCallback((file: string | null) => {
    const latest = new Map(latestRef.current);
    const from = file ? openedAtRef.current.get(file) : undefined;
    latestRef.current.clear();
    openedAtRef.current.clear();
    if (latest.size > 0) {
      setMetrics((prev) => prev.map((m) => (latest.has(m.file) ? { ...m, ...latest.get(m.file) } : m)));
    }
    const first = firstPageRef.current;
    firstPageRef.current = false;
    if (first) {
      setFoundToast(true);
      window.setTimeout(() => setFoundToast(false), 7000);
    }
    // on a phone the book covers the street, so nobody saw it go up: it
    // rises now. Where the city was in view all along, only the first does
    const covered = window.matchMedia("(max-width: 900px)").matches;
    if (file && from !== undefined && (covered || first) && floorsOf(latest.get(file)?.words ?? 0) > from) {
      putAwayDayRef.current = new Date().toISOString().slice(0, 10);
      hum().settle();
      setCeremony({ file, n: Date.now(), from });
      return;
    }
    const day = new Date().toISOString().slice(0, 10);
    if (putAwayDayRef.current === day) return;
    putAwayDayRef.current = day;
    if (!file) return;
    hum().settle();
    setCeremony({ file, n: Date.now() });
  }, []);

  /* ---------- the reminder ---------- */

  const pagesNow = useCallback(
    () => metricsRef.current.map((m) => ({ ...m, ...latestRef.current.get(m.file) })),
    [],
  );
  const onNudged = useCallback(
    (file: string) => {
      // whatever was left open when the app was put away makes room
      setSettingsOpen(false);
      setDexOpen(false);
      setShopOpen(false);
      setMirrorOpen(false);
      setSearchOpen(false);
      setIdOpen(false);
      setLetterOpen(null);
      setMoveMode(null);
      if (metricsRef.current.some((m) => m.file === file)) return openWrite(file);
      if (writeOpenRef.current) setRequestToday(Date.now()); // open at another page
      openWrite();
    },
    [openWrite],
  );
  const nudge = useNudge({
    ready: looked && introDone && !isDemoCity,
    metrics,
    latest: pagesNow,
    today,
    lang,
    cat: { name: catName, close: catClose, wear: catWear },
    you: youRows,
    onTap: onNudged,
  });

  const onSaved = useCallback(
    (file: string, isNew: boolean) => {
      if (isNew) {
        hum().settle();
        setCeremony({ file, n: Date.now() });
        setMetrics((prev) => {
          if (prev.filter((m) => !m.file.startsWith("__")).length === 1) {
            firstPageRef.current = true; // said when the book closes, not behind it
          }
          return prev;
        });
      }
      setMetrics((prev) => {
        const m = prev.find((x) => x.file === file);
        if (m) {
          const { words, lead } = { ...m, ...latestRef.current.get(file) };
          void cityCache.put({ file: m.file, date: m.date, words, lead, mtime: Date.now() });
        }
        return prev;
      });
    },
    [hum],
  );

  /* ---------- fullscreen / keyboard ---------- */

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  }, []);

  useEffect(() => {
    // deferred: probing the fullscreen API is a one-time external read
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const id = window.setTimeout(
      () => setCanFullscreen(Boolean(document.fullscreenEnabled) && !coarse),
      0,
    );
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      registerActivity();
      // an IME uses Escape/Enter to steer candidates — never act mid-composition
      if (event.isComposing) return;
      if (event.key === "Escape") {
        if (encounterKey) {
          clearEncounterTimers();
          encStageRef.current = null;
          setBubble(null);
          setEncounterKey(null);
        } else if (idOpen) setIdOpen(false); // these two lie on top of everything
        else if (letterOpen) setLetterOpen(null);
        else if (replayOn) {
          setReplayOn(false);
        } else if (searchOpen) {
          setSearchOpen(false);
          setQuery("");
        } else if (mirrorOpen) setMirrorOpen(false);
        else if (dexOpen) setDexOpen(false);
        else if (shopOpen) setShopOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (writeOpenRef.current) closeWrite();
        else if (moveMode) setMoveMode(null);
        else if (compassOpen) setCompassOpen(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      const isControl =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (isControl) return;
      if (event.key === "/") {
        event.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 50);
      } else if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        if (writeOpenRef.current) closeWrite();
        else openWrite();
      } else if (event.key === "b" || event.key === "B") {
        event.preventDefault();
        hum().click();
        setShopOpen((v) => !v);
      } else if (event.key === "[") {
        event.preventDefault();
        jumpMonth(-1);
      } else if (event.key === "]") {
        event.preventDefault();
        jumpMonth(1);
      } else if (event.key === "z" || event.key === "Z") {
        event.preventDefault();
        setZen((v) => !v);
      } else if (event.key === "c" || event.key === "C") {
        event.preventDefault();
        hum().click();
        setDexOpen((v) => !v);
      } else if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        hum().click();
        setMirrorOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeWrite, dexOpen, hum, jumpMonth, mirrorOpen, openWrite, registerActivity, replayOn, searchOpen, settingsOpen, shopOpen, encounterKey, clearEncounterTimers, idOpen, letterOpen, moveMode, compassOpen]);

  /* ---------- render ---------- */

  const empty = cityPlan.lots.length === 0;

  const rootClass = [
    "city-app",
    // the ceremony clears the stage: no chrome from the sealed letter
    // until the guide hands the city over
    !booted || welcomeOpen || freshVisit || ((demoParam || isDemoCity) && !demoExitVisible) ? "tour-clean" : "",
    writeOpen ? "writing" : "",
    bubble ? "talking" : "",
    compassOpen ? "compass-open" : "",
    uiVisible || writeOpen || settingsOpen || searchOpen ? "ui-visible" : "ui-hidden",
    introDone ? "intro-done" : "intro-running",
    zen ? "zen" : "",
    shooting ? "shooting" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <main className={rootClass}>
      <div className="city-field">
        {gl3d && !stage ? null : gl3d ? (
          <City3D
            plan={shownPlan}
            focus={focusFile}
            matches={matches}
            intro={intro}
            extras={replayMonth ? NOTHING_BOUGHT.extras : extras}
            decor={replayMonth ? NOTHING_BOUGHT.decor : decor}
            skin={game.skin}
            weather={effectiveWeather}
            writeMode={writeOpen}
            goMonth={goMonth}
            visit={visit}
            ceremony={ceremony}
            levelCap={levelCap}
            level={level}
            streak={replayMonth ? 0 : bestStreak}
            commissions={replayMonth ? NOTHING_BOUGHT.commissions : works}
            placements={placements}
            billboard={!replayMonth && Boolean(game.billboard)}
            quest={replayAt ? null : questMark}
            replay={replayAt}
            onBillboardTap={() => {
              const b = game.billboard;
              if (!b) return;
              hum().click();
              setBubble({
                key: "__board__",
                name: t("board.name"),
                text: `\u201c${b.text}\u201d — ${b.date}`,
                until: Date.now() + 14000,
              });
            }}
            ariaLabel={t("city.aria")}
            onHover={(file, x, y) => setHover(file ? { file, x, y } : null)}
            onOpen={(file) => {
              // a tower is background too, while someone is talking to you
              if (encounterKey) return;
              // and while a notice or the tour is up, the first tap only
              // puts it away
              if (bubble) {
                setBubble(null);
                return;
              }
              if (window.matchMedia("(pointer: coarse)").matches && touchPick !== file) {
                setTouchPick(file);
                return;
              }
              setTouchPick(null);
              openWrite(file);
            }}
            onCreatureTap={onCreatureTap}
            onGroundTap={onGroundTap}
            onStroll={() => {
              hum().click();
              walkKnown();
            }}
            onStride={() => {
              hum().click();
              walkKnown();
              strideKnown();
            }}
            onKey={(semitones) => {
              // not over a page or a talk
              if (!writeOpenRef.current && !encounterKey && !mirrorOpen) hum().key(semitones);
            }}
            onHold={onHold}
            placing={moveMode}
            onPlace={onPlace}
            // the sample city keeps nothing, and a talk or a page has your hands
            onMove={isDemoCity || encounterKey || writeOpen || moveMode || replayOn ? undefined : placeOn}
            onOutingTap={() => {
              // the page, a talk, a notice or a move in progress comes first
              if (writeOpenRef.current || encounterKey || bubble || moveMode) return false;
              setTouchPick(null);
              hum().click();
              if (streetView) playKnown();
              return true;
            }}
            onBeside={setBeside}
            still={shooting}
            onShooter={onShooter}
            onNestTap={() => {
              if (writeOpenRef.current || encounterKey || bubble || moveMode) return false;
              setTouchPick(null);
              hum().click();
              setMirrorOpen("cat");
              return true;
            }}
            encounterKey={encounterKey}
            encounterApproach={tourApproach}
            overture={demoParam || isDemoCity}
            overtureGo={introDone}
            overtureFocus={!demoRoam}
            standing={through}
            onDrawn={onCityDrawn}
            wonder={tourWonder}
            ornaments={replayMonth ? NOTHING_BOUGHT.ornaments : ornaments}
            pet={cat}
            onEncounterMeet={onEncounterMeet}
            look={game.look}
            emote={emote}
            street={streetView}
            onStreet={(now) => {
              if (now === "aboard") moveSays(t("street.aboard"), 2600);
              setStreetView(now === true);
            }}
            onFail={() => setGl3d(false)}
          />
        ) : (
          <div className="no-gl">
            <strong>{t("nogl.title")}</strong>
            <span>{t("nogl.body")}</span>
          </div>
        )}
        {questToast && !writeOpen && (
          <div className="levelup-toast quest-toast" role="status">
            {t("quest.delivered")}
          </div>
        )}
        {worksToast && (
          <div className="levelup-toast" role="status">
            {t("works.done.toast")}
          </div>
        )}
        {held && (
          <div className="move-banner" role="status">
            <span>{t("move.hold")}</span>
          </div>
        )}
        {learnShown && (
          <div className="move-banner move-learn" role="status">
            <span>
              {t("move.learn.pre")}
              {thingName(learnHold)}
              {t("move.learn.post")}
            </span>
            <button type="button" onClick={holdKnown} aria-label={t("common.close")}>
              ×
            </button>
          </div>
        )}
        {learnWalk && !walkWaits && (
          <div className="move-banner move-learn" role="status">
            <span>{t("walk.learn")}</span>
            <button type="button" onClick={walkKnown} aria-label={t("common.close")}>
              ×
            </button>
          </div>
        )}
        {learnStride && !strideWaits && (
          <div className="move-banner move-learn" role="status">
            <span>{t("stride.learn")}</span>
            <button type="button" onClick={strideKnown} aria-label={t("common.close")}>
              ×
            </button>
          </div>
        )}
        {learnPlay && !playWaits && (
          <div className="move-banner move-learn move-learn--now" role="status">
            <span>{t("play.learn")}</span>
            <button type="button" onClick={playKnown} aria-label={t("common.close")}>
              ×
            </button>
          </div>
        )}
        {moveMode && (
          <div className="move-banner" role="status">
            <span>
              {t("move.banner.pre")}
              {thingName(moveMode)}
              {t("move.banner.post")}
            </span>
            <button type="button" onClick={() => setMoveMode(null)} aria-label={t("common.close")}>
              ×
            </button>
          </div>
        )}
        {replayOn && replayAt && (
          <div className="move-banner" role="status">
            <span>
              {t("rings.watching")}
              <br />
              {replayAt.date.replace(/-00$/, "")}
            </span>
            <button
              type="button"
              onClick={() => {
                setReplayOn(false);
              }}
              aria-label={t("common.close")}
            >
              ×
            </button>
          </div>
        )}
        {moveToast && (
          <div className={"levelup-toast" + (moveToast.name ? " sw-toast" : "")} role="status">
            {moveToast.name ? <span>{moveToast.words}</span> : moveToast.words}
            {moveToast.name && (
              <button
                type="button"
                onClick={() => {
                  setMoveToast(null);
                  hum().click();
                  setMirrorOpen("cat");
                }}
              >
                {t("pet.name")}
              </button>
            )}
          </div>
        )}
        {touchPick && !writeOpen && (
          <div className="pick-chip" role="dialog">
            <strong>{prettyName(touchPick, lang)}</strong>
            <em>
              {metrics.find((m) => m.file === touchPick)?.words ?? 0}
              {t("notes.wordunit")}
            </em>
            <button
              type="button"
              className="pick-open"
              onClick={() => {
                const f = touchPick;
                setTouchPick(null);
                openWrite(f);
              }}
            >
              {t("pick.open")}
            </button>
            <button type="button" onClick={() => setTouchPick(null)} aria-label={t("common.close")}>
              ×
            </button>
          </div>
        )}
        {foundToast && (
          <div className="levelup-toast found-toast" role="status">
            {t("found.toast")}
            <small>{t("found.next")}</small>
          </div>
        )}
        {swApply && !writeOpen && (
          <div className="levelup-toast sw-toast" role="status">
            <span>{t("sw.line")}</span>
            <button type="button" onClick={swApply}>{t("sw.do")}</button>
            <button type="button" onClick={() => setSwApply(null)}>{t("sw.later")}</button>
          </div>
        )}
        {bubble && (
          <div
            className="city-bubble city-bubble--docked"
            aria-live="polite"
            onClick={() => {
              // during the compass lesson, any tap is "next"
              if (tourNextRef.current) {
                tourNextRef.current();
                return;
              }
              if (tourHoldRef.current) return; // the opening is not skippable
              // during a meeting the bubble itself turns the page;
              // outside one, a tap simply puts the notice away
              if (encounterKey) advanceEncounter();
              else if (!bubble.choices) setBubble(null);
            }}
          >
            <strong>{bubble.name}</strong>
            <SpokenLine text={bubble.text} />
            {bubble.more && (
              <span className="bubble-more" aria-hidden="true">
                <PixelIcon rows={MORE_PX} dot={2} pal={STAR_PAL} />
              </span>
            )}
            {bubble.choices && (
              <div className="bubble-choices">
                {bubble.choices.map((c) => (
                  <button key={c.label} type="button" onClick={c.pick}>
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {hover && !writeOpen && (
          <div
            className="city-label"
            style={{ left: hover.x, top: hover.y - 34 }}
            aria-hidden="true"
          >
            {hover.file === "__billboard__" ? t("board.name") : prettyName(hover.file, lang)}
          </div>
        )}
        {empty && looked && introDone && !welcomeOpen && !writeOpen && (
          <button type="button" className="city-first" onClick={() => openWrite()}>
            <span>{t("city.first")}</span>
            <b>{t("welcome.write")}</b>
          </button>
        )}

        {welcomeOpen && introDone && (
          <div className={"mail-veil" + (mailOpened ? " mail-veil--out" : "")} aria-hidden={mailOpened}>
            <button
              type="button"
              className={"mail-drop" + (mailStep > 0 ? " mail-drop--opening" : "")}
              aria-label={t("welcome.mail")}
              disabled={mailStep > 0}
              onClick={() => {
                hum().click();
                if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setMailOpened(true);
                setMailStep(1);
              }}
            >
              <PixelIcon rows={mailFrames()[mailStep]} dot={4} pal={MAIL_PAL} />
              <span>{t("welcome.mail")}</span>
            </button>
          </div>
        )}
        {welcomeOpen && introDone && mailOpened && (
          <div className="welcome-card" role="dialog" aria-label="Tata">
            <PixelIcon rows={PAGE_TO_BUILDING} dot={3} pal={MAIL_PAL} />
            <p>{t("welcome.l1")}</p>
            <p>{t("welcome.l2")}</p>
            <p>{t("welcome.l3")}</p>
            <div className="welcome-actions">
              {/* one road in: the city shows itself first, and the guide
                  hands over the pen at the end of the walk */}
              <button
                type="button"
                className="welcome-write"
                onClick={() => {
                  goTo("?demo=40");
                }}
              >
                {t("welcome.demo")}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grain" aria-hidden="true" />

      <div
        className={
          "intro-veil" +
          (shut ? " intro-veil--shut" : introDone ? " done" : "") +
          (through ? " intro-veil--through" : cityDrawn || !gl3d ? "" : " intro-veil--dark") +
          (named ? " named" : "") +
          (freshVisit ? "" : " intro-veil--again")
        }
        aria-hidden={introDone}
        onTransitionEnd={(e) => {
          if (!stage && named && (e.target as HTMLElement).className === "intro-line") requestAnimationFrame(() => setStage(true));
        }}
      >
        <h1 className="intro-brand">Tata</h1>
        {/* the language is settled a beat after the page; this is up before that */}
        <p className="intro-line" suppressHydrationWarning>{makeT(loadLang())("intro.line")}</p>
      </div>

      <header className="topbar immersion-ui">
        <div className="brand">
          <button
            type="button"
            className="brand-you"
            onClick={() => setIdOpen(true)}
            title={t("id.title")}
            aria-label={t("id.title")}
          >
            <PixelIcon rows={youBust} dot={2} pal={AMBER_PAL} />
          </button>
          <div className="brand-col">
          <span className="brand-eyebrow" aria-hidden="true">Tata</span>
          <span className="brand-word">{game.name || t("mirror.name.placeholder")}</span>
          {!empty && (
            <span className="brand-ledger" aria-hidden="true">
              LV {level} · {Math.floor(balance)} W · {counted(t, streakOf(metrics, today), "hud.nights")}
            </span>
          )}
          {isDemoCity || (nativeAvailable() && synced === "live") ? (
            // nothing here to be connected to: the line tells what was earned
            <span className="signal tally">
              LV {level} · {Math.floor(balance)} W
            </span>
          ) : (
            <button
              type="button"
              className={"signal" + (synced === "live" ? " live" : "")}
              onClick={() => {
                if (synced !== "live") {
                  openWrite();
                  setRequestSetup(Date.now());
                }
              }}
              title={synced === "live" ? t("signal.title.connected") : t("signal.title.connect")}
            >
              <i />
              {synced === "live" ? t("signal.receiving") : loadConfig() ? t("signal.reconnecting") : t("signal.connect")}
            </button>
          )}
          </div>
        </div>
        <div className="topbar-actions">
          {streetOpen && gl3d && !encounterKey && <CameraKey label={t("shot.key")} onPress={openCamera} />}
          {streetOpen && (
            <StreetKey
              down={streetView}
              label={t(streetView ? "street.up" : "street.down")}
              onPress={() => {
                hum().click();
                setTouchPick(null);
                setStreetView(!streetView);
              }}
            />
          )}
          <button
            type="button"
            onClick={() => {
              hum().click();
              if (searchOpen) {
                setSearchOpen(false);
                setQuery("");
              } else {
                setSearchOpen(true);
                window.setTimeout(() => searchInputRef.current?.focus(), 50);
              }
            }}
            className={searchOpen ? "active" : ""}
            aria-label={t("topbar.search")}
          >
            <span className="icon-search" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => { hum().click(); setSettingsOpen(!settingsOpen); }}
            className={settingsOpen ? "active" : ""}
            aria-label={t("topbar.settings")}
            aria-expanded={settingsOpen}
          >
            <span className="icon-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className="search-veil immersion-ui">
          <div className="search-box">
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return; // picking a candidate, not submitting
                if (event.key === "Enter" && found.length > 0) {
                  openWrite(found[0].file);
                  setSearchOpen(false);
                  setQuery("");
                }
              }}
              placeholder={t("search.placeholder")}
              spellCheck={false}
              aria-label={t("search.aria")}
            />
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setQuery("");
              }}
              aria-label={t("common.close")}
            >
              ×
            </button>
          </div>
          {found.length > 0 && (
            <div className="search-results">
              {found.slice(0, SEARCH_ROWS).map((m) => {
                const line = searchHits?.get(m.file) || m.lead || "";
                const q = query.trim();
                const at = q ? line.toLowerCase().indexOf(q.toLowerCase()) : -1;
                const year = m.date.slice(0, 4);
                return (
                  <button
                    key={m.file}
                    type="button"
                    onClick={() => {
                      openWrite(m.file);
                      setSearchOpen(false);
                      setQuery("");
                    }}
                  >
                    <span className="search-day">
                      <strong>
                        {prettyName(m.file, lang)}
                        {today && year !== today.slice(0, 4) && <small>{year}</small>}
                      </strong>
                      <em>
                        {m.words}
                        {t("notes.wordunit")}
                      </em>
                    </span>
                    {line && (
                      <span className="search-line">
                        {at < 0 ? line : (
                          <>
                            {line.slice(0, at)}
                            <mark>{line.slice(at, at + q.length)}</mark>
                            {line.slice(at + q.length)}
                          </>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
              {found.length > SEARCH_ROWS && (
                <p>{t("search.more").replace("{n}", String(found.length - SEARCH_ROWS))}</p>
              )}
            </div>
          )}
          {query.trim() !== "" && matches && matches.size === 0 && (
            <p className="search-empty">{t("search.empty")}</p>
          )}
        </div>
      )}

      {!writeOpen && (
        <>
        <button
          type="button"
          className={"dpad-summon immersion-ui" + (tourStar ? " tour-glow" : "") + (starMail ? " has-mail" : "")}
          onClick={() => {
            hum().click();
            registerActivity();
            setCompassOpen((v) => !v);
          }}
          aria-label={t("compass.aria")}
          aria-expanded={compassOpen}
        >
          <PixelIcon rows={STAR_PX} dot={2} pal={STAR_PAL} />
          {starMail && (
            <span className="star-mail" aria-hidden="true">
              <PixelIcon rows={SMALL_MAIL[0]} dot={2} pal={STAR_PAL} />
            </span>
          )}
        </button>
        {isDemoCity && !demoExitVisible && (
          <div
            className="ceremony-lock"
            onClick={() => {
              if (tourHoldRef.current) return; // the opening is not skippable
              // during the ceremony a tap can only move the talk along
              if (tourNextRef.current) {
                tourNextRef.current();
                return;
              }
              if (encounterKey) advanceEncounter();
            }}
          />
        )}
        {tourShowcase && (
          <div
            className={"tour-veil" + (tourFold ? " tour-veil--out" : "")}
            onClick={() => tourNextRef.current?.()}
          />
        )}
        <nav
          className={
            "dpad immersion-ui" +
            (tourShowcase ? " dpad--tour" : "") +
            (tourFold ? " dpad--tour-out" : "")
          }
          aria-label={t("topbar.settings")}
          onClickCapture={(e) => {
            // the letter opens first, and the dial waits for it
            if (mailAt > 0) e.stopPropagation();
            else if (!opensMail || !(e.target as HTMLElement).closest(".dpad-core")) setCompassOpen(false);
          }}
        >
          <PixelIcon rows={DIAL_PX} dot={2} pal={STAR_PAL} />
          <button
            type="button"
            className={"dpad-btn dpad-up" + (tourHi === 0 ? " tour-hi" : "")}
            onClick={() => {
              openWrite();
              setRequestToday(Date.now());
            }}
            title={t("today.title")}
            aria-label={t("notes.today")}
          >
            <PixelIcon rows={PLATE_PX} dot={2} pal={STAR_PAL} />
            <PixelIcon rows={BAG_PX} dot={2} pal={STAR_PAL} />
            <span className="dpad-name" aria-hidden="true">{t("star.bag")}</span>
          </button>
          <button
            type="button"
            className={"dpad-btn dpad-left" + (tourHi === 1 ? " tour-hi" : "")}
            onClick={() => {
              openWrite();
              setRequestArchive(Date.now());
            }}
            aria-label={t("notes.archive")}
            title={t("notes.archive")}
          >
            <PixelIcon rows={PLATE_PX} dot={2} pal={STAR_PAL} />
            <PixelIcon rows={ARCHIVE_PX} dot={2} pal={STAR_PAL} />
            <span className="dpad-name" aria-hidden="true">{t("star.archive")}</span>
          </button>
          <button
            type="button"
            className={"dpad-btn dpad-right" + (tourHi === 2 ? " tour-hi" : "")}
            onClick={() => {
              hum().click();
              setMirrorOpen(true);
            }}
            aria-label={t("registry.mirror")}
            title={t("registry.mirror")}
          >
            <PixelIcon rows={PLATE_PX} dot={2} pal={STAR_PAL} />
            <PixelIcon rows={MIRROR_PX} dot={2} pal={STAR_PAL} />
            <span className="dpad-name" aria-hidden="true">{t("mirror.title")}</span>
          </button>
          <button
            type="button"
            className={"dpad-btn dpad-down" + (tourHi === 3 ? " tour-hi" : "")}
            onClick={() => {
              hum().click();
              setShopOpen(!shopOpen);
            }}
            aria-label={t("topbar.depot")}
            title={t("topbar.depot")}
          >
            <PixelIcon rows={PLATE_PX} dot={2} pal={STAR_PAL} />
            <PixelIcon rows={SHOP_PX} dot={2} pal={STAR_PAL} />
            <span className="dpad-name" aria-hidden="true">{t("topbar.depot")}</span>
          </button>
          <button
            type="button"
            className={"dpad-btn dpad-core" + (tourHi === 4 ? " tour-hi" : "")}
            onClick={() => {
              hum().click();
              if (opensMail) setMailAt(1);
              else setDexOpen(!dexOpen);
            }}
            aria-label={t("topbar.registry")}
            title={t("topbar.registry")}
          >
            {/* the lesson draws the ring at double size; a badge there floats
                off the core and points at nothing */}
            {!tourShowcase && unopened && (
              <span className={"star-mail" + (mailAt > 0 ? " star-mail--open" : "")} aria-hidden="true">
                <PixelIcon rows={SMALL_MAIL[mailAt]} dot={2} pal={STAR_PAL} />
              </span>
            )}
            <PixelIcon rows={PLATE_CORE_PX} dot={2} pal={STAR_PAL} />
            <PixelIcon rows={ROLL_PX} dot={2} pal={STAR_PAL} />
            <span className="dpad-name" aria-hidden="true">{t("topbar.registry")}</span>
          </button>
        </nav>
        </>
      )}

      {idOpen && (
        <div className="letter-veil" role="dialog" aria-label={t("id.title")} onClick={() => setIdOpen(false)}>
          <div className="id-card" onClick={(e) => e.stopPropagation()}>
            <div className="id-head">
              <span className="id-issuer">TATA · {t("id.title")}</span>
              <span className="id-seal" aria-hidden="true">✦</span>
            </div>
            <div className="id-body">
              <div className="id-photo">
                <PixelIcon rows={youRows} size={72} pal={AMBER_PAL} />
              </div>
              <div className="id-fields">
                <strong>{game.name || t("mirror.name.placeholder")}</strong>
                {game.name && <em>{t("id.subtitle")}</em>}
                <span>
                  {t("id.since")} {citizen.first} · {t("id.day.pre")}{citizen.resident}{t("id.day.post")}
                </span>
                <span>
                  {counted(t, citizen.pages, "id.pages")} · {counted(t, citizen.nights, "id.nights")} · {t("id.best")}{counted(t, citizen.best, "hud.nights")}
                </span>
                <span>
                  LV {level} · {Math.floor(balance)} W · {t("id.known.pre")}{citizen.known}{t("id.known.post")}
                </span>
                {(() => {
                  const lp = levelProgress(earned);
                  return (
                    <div className="lv-bar" aria-hidden="true" title={`${lp.into} / ${lp.need} W`}>
                      <i style={{ width: `${Math.min(100, (lp.into / lp.need) * 100)}%` }} />
                    </div>
                  );
                })()}
              </div>
            </div>
            <div className="id-foot">
              <span className="id-barcode" aria-hidden="true" />
              <span className="id-serial">NO. {citizen.serial}</span>
              <button
                type="button"
                onClick={() => {
                  setIdOpen(false);
                  setMirrorOpen(true);
                }}
              >
                {t("id.dress")}
              </button>
            </div>
          </div>
        </div>
      )}
      {letterOpen && (
        <div className="letter-veil" role="dialog" aria-label={t("letters.title")} onClick={() => setLetterOpen(null)}>
          <div className="letter-paper" onClick={(e) => e.stopPropagation()}>
            <pre>
              {bodyOf(letterOpen, (game.letters ?? []).find((l) => l.id === letterOpen)?.date ?? "")}
            </pre>
            <div className="letter-actions">
              <button type="button" onClick={() => setLetterOpen(null)}>
                {t("common.close")}
              </button>
            </div>
          </div>
        </div>
      )}
      {monthListOpen && !writeOpen && (
        <div
          className="month-list immersion-ui"
          role="dialog"
          aria-label={t("months.list")}
          ref={(el) => {
            // a month opens on its newest page, not January of the scroll
            if (el) el.scrollTop = el.scrollHeight;
          }}
        >
          <div className="month-jump">
            {cityPlan.blocks.map((b, i) => (
              <button
                key={b.month}
                type="button"
                className={i === monthIx ? "active" : ""}
                onClick={() => {
                  setMonthIx(i);
                  setGoMonth({ x: b.x, z: b.z, n: Date.now() });
                }}
              >
                {b.month}
              </button>
            ))}
          </div>
          {metrics
            .filter((m) => m.date.startsWith(cityPlan.blocks[Math.max(0, monthIx)]?.month ?? "----"))
            .sort((a2, b2) => (a2.date < b2.date ? -1 : 1))
            .map((m) => (
              <button
                key={m.file}
                type="button"
                onClick={() => {
                  setMonthListOpen(false);
                  openWrite(m.file);
                }}
              >
                <span>{m.date.slice(8)}</span>
                <strong>{prettyName(m.file, lang)}</strong>
                <em>{m.words}{t("notes.wordunit")}</em>
              </button>
            ))}
          {metrics.filter((m) =>
            m.date.startsWith(cityPlan.blocks[Math.max(0, monthIx)]?.month ?? "----"),
          ).length === 0 && <p>{t("months.empty")}</p>}
          <CityMinimap
            plan={cityPlan}
            activeMonth={cityPlan.blocks[Math.max(0, monthIx)]?.month ?? null}
            todayFile={metrics.find((m) => m.date === today && / (Today|Tonight)\.md$/.test(m.file))?.file ?? null}
            onPickMonth={(i) => {
              const b = cityPlan.blocks[i];
              setMonthIx(i);
              if (b) setGoMonth({ x: b.x, z: b.z, n: Date.now() });
            }}
            onPickLot={(file) => {
              setMonthListOpen(false);
              openWrite(file);
            }}
          />
        </div>
      )}
      {/* one thing at a time in that spot: search, the year rings and a move
          all stand where this bar does */}
      {isDemoCity && demoExitVisible && !DEMO_EXIT_HIDDEN && !searchOpen && !replayOn && !moveMode && (
        <button
          type="button"
          className="demo-exit immersion-ui"
          onClick={() => {
            goTo("");
          }}
        >
          {t("demo.exit")}
        </button>
      )}
      {gl3d && !empty && !writeOpen && cityPlan.blocks.length > 0 && (
        <div className="month-dock immersion-ui" aria-label={t("months.aria")}>
          <button type="button" onClick={() => jumpMonth(-1)} aria-label={t("months.earlier")}>
            ◀
          </button>
          <button
            type="button"
            className={"month-label" + (monthListOpen ? " active" : "")}
            onClick={() => {
              hum().click();
              setMonthListOpen((v) => !v);
            }}
            aria-expanded={monthListOpen}
            aria-label={t("months.list")}
          >
            {cityPlan.blocks[Math.max(0, monthIx)]?.month ?? ""}
          </button>
          <button type="button" onClick={() => jumpMonth(1)} aria-label={t("months.later")}>
            ▶
          </button>
        </div>
      )}

      <Clock lang={lang} />

      {shooting && (
        <CityCamera
          t={t}
          wear={catWear}
          take={() => shooterRef.current?.() ?? null}
          onSound={(what) => hum()[what]()}
          onClose={closeCamera}
        />
      )}



      <NotesPanel
        onPutAway={onPutAway}
        onSound={(what) => hum()[what]()}
        requestArchive={requestArchive}
        look={game.look}
        pet={petAtHand}
        words={wordsByFile}
        open={writeOpen}
        onClose={closeWrite}
        onPin={pinSentence}
        requestOpen={requestOpen}
        requestToday={requestToday}
        lang={lang}
        backlinks={backlinks}
        onOpenTag={(tag) => {
          setSearchOpen(true);
          setQuery(`#${tag}`);
        }}
        requestSetup={requestSetup}
        recent={recent}
        plusDisabled={metrics.filter((m) => m.date === today && !m.file.startsWith("__")).length >= 2}
        lockAll={isDemoCity}
        pages={allPages}
        onConnected={onConnected}
        cityLive={synced === "live"}
        onWords={onWords}
        leads={leadsByFile}
        onSaved={onSaved}
        onActiveFile={setFocusFile}
        t={t}
      />

      {/* on a phone the city above an open sheet is the way out of it */}
      {(dexOpen || shopOpen || mirrorOpen || settingsOpen) && (
        <div
          className="sheet-veil"
          aria-hidden="true"
          // the tap that opened a panel ends on this: only one that began here shuts it
          onPointerDown={(e) => (e.currentTarget.dataset.down = "1")}
          onClick={(e) => {
            if (!e.currentTarget.dataset.down) return;
            setDexOpen(false);
            setShopOpen(false);
            setMirrorOpen(false);
            setSettingsOpen(false);
          }}
        />
      )}
      <aside
        className="settings-panel dex-panel"
        aria-label={t("registry.title")}
        aria-hidden={!dexOpen}
        inert={!dexOpen}
      >
        <div className="panel-heading">
          <span className="panel-mark">
            <PixelIcon rows={ROLL_PX} dot={2} pal={STAR_PAL} />
            {t("registry.title")}
          </span>
          <button type="button" onClick={() => setDexOpen(false)} aria-label={t("common.close")}>
            ×
          </button>
        </div>
        <div className="panel-scroll">
        {metrics.length > 0 && (
          <div className="dex-actions">
            <button
              type="button"
              className="dex-mirror"
              onClick={() => {
                setDexOpen(false);
                hum().click();
                clearEncounterTimers();
                setEncounterKey(null);
                setBubble(null);
                setTouchPick(null);
                setMoveMode(null);
                setReplayOn(true);
              }}
            >
              {t("registry.rings")}
            </button>
          </div>
        )}
        <div className="dex-items">
          <p className="dex-ask">
            <span>{dex.some((d) => d.n === 0) && t("registry.ask")}</span>
            <b>{dex.filter((d) => d.n > 0).length}/{dex.length}</b>
          </p>
          <div className="dex-grid">
            {dex.map((d) => (
              <Fragment key={d.id}>
                <button
                  type="button"
                  className={"dex-tile" + (d.n > 0 ? " found" : "") + (dexPick === d.id ? " picked" : "")}
                  onClick={() => setDexPick((v) => (v === d.id ? null : d.id))}
                  aria-label={d.n > 0 ? d.name : t("registry.unknown")}
                  aria-expanded={dexPick === d.id}
                >
                  {d.n > 0 && d.icon ? <PixelIcon rows={d.icon} dot={2} /> : <i>{d.n > 0 ? "◆" : "?"}</i>}
                </button>
                {/* the answer opens under the row that was asked: at the foot
                    of the grid it scrolled the asked tile out of sight */}
                {dexPick === d.id && (
                  <p className="dex-caption" ref={revealRef}>
                    {d.n > 0 ? (
                      <>
                        <strong>{d.name}</strong>
                        {` — ${d.line} · ${t("registry.standing")}${d.n}`}
                      </>
                    ) : (
                      (() => {
                        const hint = hintFor(d.id, { level, commissions: game.commissions ?? [], ms: nowTs || 0 });
                        return (
                          <>
                            <strong>{hint?.named ? d.name : t("registry.unknown")}</strong>
                            {` — ${hint ? fill(t(hint.key), hint.vars) : t("registry.notbuilt")}`}
                          </>
                        );
                      })()
                    )}
                  </p>
                )}
              </Fragment>
            ))}
          </div>
        </div>
        {knownResidents.length > 0 && (
          <>
            <div className="panel-heading dex-sub">
              <span>{t("registry.neighbours")}</span>
            </div>
            <div className="dex-items">
              <div className="dex-grid">
                {knownResidents.map((r, i) => {
                  const twins = knownResidents.slice(0, i).filter((o) => o.name === r.name).length;
                  const numeral = twins ? ` ${"Ⅱ Ⅲ Ⅳ Ⅴ".split(" ")[Math.min(3, twins - 1)]}` : "";
                  return (
                    <Fragment key={r.key}>
                      <button
                        type="button"
                        className={"dex-tile found lit" + (neighbourPick === r.key ? " picked" : "")}
                        onClick={() => setNeighbourPick((v) => (v === r.key ? null : r.key))}
                        aria-label={r.name}
                        aria-expanded={neighbourPick === r.key}
                      >
                        {r.kind === "person" ? (
                          <PixelIcon
                            rows={(npcSheet[`npc${r.seed % 12}_S_i`] ?? youRows).slice(0, 14)}
                            dot={2}
                          />
                        ) : (
                          <PixelIcon rows={r.kind === "cat" ? SPRITES.cat_S_i : SPRITES.dog_S_i} dot={2} />
                        )}
                      </button>
                      {neighbourPick === r.key && (
                        <p className="dex-caption" ref={revealRef}>
                          <strong>{r.name}{numeral}</strong>
                          {r.prof ? ` · ${t("prof." + r.prof)}` : ""} — {"\u25a0".repeat(r.tier)}
                          {"\u25a1".repeat(4 - r.tier)} {tierName(r.tier, lang)}
                        </p>
                      )}
                    </Fragment>
                  );
                })}
              </div>
            </div>
          </>
        )}
        {(game.letters ?? []).length > 0 && (
          <>
            <div className="panel-heading dex-sub">
              <span>{t("letters.title")}</span>
            </div>
            <div className="dex-items">
              {(game.letters ?? []).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={"dex-item found letter-row" + (l.read ? "" : " unread")}
                  onClick={() => {
                    setLetterOpen(l.id);
                    setGame((prev) => {
                      if ((prev.letters ?? []).find((x) => x.id === l.id)?.read) return prev;
                      const next: GameState = {
                        ...prev,
                        letters: (prev.letters ?? []).map((x) =>
                          x.id === l.id ? { ...x, read: true } : x,
                        ),
                        updatedAt: Date.now(),
                      };
                      if (!demoRef.current) void saveGameState(next, clientRef.current);
                      return next;
                    });
                  }}
                >
                  <strong>
                    {l.id.startsWith("month-")
                      ? `${t("letters.archive")} · ${l.id.slice(6)}`
                      : `${commissionDef(l.id)?.caretaker} · ${t("comm." + l.id + ".name")}`}
                  </strong>
                  <em>{l.date}</em>
                </button>
              ))}
            </div>
          </>
        )}
        </div>
      </aside>

      <MirrorPanel
        open={mirrorOpen !== false}
        look={game.look}
        owned={game.owned}
        watts={earned - game.spent}
        onClose={() => setMirrorOpen(false)}
        onWear={wearLook}
        cat={{ name: game.petName ?? "", days: catDays, close: catClose, wear: catWear, house: catHouse }}
        toCat={mirrorOpen === "cat"}
        onCat={(set, buying) =>
          payFor(buying, (prev) => ({
            petWear: set.wear,
            stashed: [...(prev.stashed ?? []).filter((id) => id !== "cat.house"), ...(set.house ? [] : ["cat.house"])],
          }))
        }
        onCatName={(petName) => {
          if (demoRef.current) return;
          setGame((prev) => {
            const next: GameState = { ...prev, petName, updatedAt: Date.now() };
            void saveGameState(next, clientRef.current);
            return next;
          });
        }}
        name={game.name ?? ""}
        onName={(next) => {
          if (demoRef.current) return;
          setGame((prev) => {
            const g2: GameState = { ...prev, name: next, updatedAt: Date.now() };
            if (!demoRef.current) void saveGameState(g2, clientRef.current);
            return g2;
          });
        }}
        t={t}
      />

      <aside
        className="settings-panel shop-panel"
        aria-label={t("topbar.depot")}
        aria-hidden={!shopOpen}
        inert={!shopOpen}
      >
        <div className="panel-heading">
          <span className="panel-mark">
            <PixelIcon rows={SHOP_PX} dot={2} pal={STAR_PAL} />
            {t("topbar.depot")}
          </span>
          <button type="button" onClick={() => setShopOpen(false)} aria-label={t("common.close")}>
            ×
          </button>
        </div>
        {/* the shelves scroll indoors; heading and counter keep their posts */}
        <div className="depot-scroll">
        <div className="depot-balance">
          <b>{balance}</b>
          <span>
            {t("depot.balance.watts")} · {t("depot.balance.level")} {level} · {t("depot.balance.skyline")} {levelCap} {t("depot.balance.floors")}
          </span>
        </div>
        <div className="depot-orders" aria-label={t("orders.aria")}>
          {orders.map((o) => (
            <span key={o.id} className={o.done ? "done" : ""}>
              {o.done ? "■" : "□"} {t("order." + o.id) !== "order." + o.id ? t("order." + o.id) : o.name}{" "}
              <b>+{o.bonus}</b>
            </span>
          ))}
          <span className={week.done ? "done" : ""}>
            {week.done ? "■" : "□"} {t("order.week." + week.goal)} {Math.min(week.nights, week.goal)}/{week.goal}{" "}
            <b>+{week.bonus}</b>
          </span>
        </div>
        {booted && (() => {
          const mid = new Date(nowTick);
          mid.setHours(24, 0, 0, 0);
          const left = Math.max(0, mid.getTime() - nowTick);
          const p2 = (n: number) => String(n).padStart(2, "0");
          const clock = `${p2(Math.floor(left / 3600000))}:${p2(Math.floor(left / 60000) % 60)}:${p2(Math.floor(left / 1000) % 60)}`;
          return (
            <section className="depot-today">
              <div className="depot-today-head">
                <span>{t("depot.daily")}</span>
                <span>
                  {t("depot.daily.left")} {clock}
                </span>
              </div>
              <div className="depot-today-row">
                {dailyOrnaments(nowTick).map((item) => {
                  const owned = game.owned.includes(item.id);
                  const affordable = balance >= item.cost;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={
                        "depot-item" +
                        (owned ? " owned" : "") +
                        (!owned && !affordable ? " locked" : "") +
                        (depotPick === item.id ? " picked" : "")
                      }
                      aria-pressed={depotPick === item.id}
                      onClick={() => {
                        hum().click();
                        setDepotPick(item.id);
                      }}
                    >
                      <PixelIcon rows={ORNAMENTS_PX["orn_" + item.id]} dot={2} />
                      <strong>{t("shop." + item.id + ".name") !== "shop." + item.id + ".name" ? t("shop." + item.id + ".name") : item.name}</strong>
                      <span>{owned ? t("depot.state.owned") : `${item.cost} ${t("depot.unit.w")}`}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })()}
        <div className="panel-heading dex-sub">
          <span>{t("depot.always")}</span>
        </div>
        <div className="depot-items">
          {CATALOG.filter((i) => !i.daily).map((item) => {
            const owned = game.owned.includes(item.id);
            const affordable = balance >= item.cost;
            const locked = (item.minLevel ?? 0) > level;
            const active =
              (item.kind === "weather" && game.weather === item.id) ||
              (item.kind === "skin" && game.skin === item.id);
            const stashed = (game.stashed ?? []).includes(item.id);
            const clickable = owned
              ? item.kind === "weather" ||
                item.kind === "skin" ||
                item.kind === "decor" ||
                item.kind === "creature"
              : affordable && !locked;
            const itemName =
              t("shop." + item.id + ".name") !== "shop." + item.id + ".name"
                ? t("shop." + item.id + ".name")
                : item.name;
            const itemLine =
              t("shop." + item.id + ".line") !== "shop." + item.id + ".line"
                ? t("shop." + item.id + ".line")
                : item.line;
            void itemLine; void clickable; // the counter's business now
            return (
              // a tile is a shelf: the goods, the name, the price. The one
              // sentence each item owns waits at the counter below, so fifty
              // products stay a wall of squares, never a scroll of prose.
              <button
                key={item.id}
                type="button"
                className={
                  "depot-item" +
                  (owned ? " owned" : "") +
                  (active ? " active" : "") +
                  (stashed ? " stashed" : "") +
                  (!owned && (locked || !affordable) ? " locked" : "") +
                  (depotPick === item.id ? " picked" : "")
                }
                aria-pressed={depotPick === item.id}
                onClick={() => {
                  hum().click();
                  setDepotPick(item.id);
                }}
              >
                {(() => {
                  const ic = iconOf(item.id);
                  return ic ? <PixelIcon rows={ic} dot={2} /> : null;
                })()}
                <strong>{itemName}</strong>
                <span>
                  {active
                    ? t("depot.state.tonight")
                    : owned
                      ? (item.kind === "decor" || item.kind === "creature")
                        ? stashed
                          ? t("depot.state.stashed")
                          : t("depot.state.shown")
                        : t("depot.state.owned")
                      : locked
                        ? `${t("depot.balance.level")} ${item.minLevel}`
                        : `${item.cost} ${t("depot.unit.w")}`}
                </span>
              </button>
            );
          })}
        </div>
        {CATALOG.some((i) => i.daily && game.owned.includes(i.id)) && (
          <>
            <div className="panel-heading dex-sub">
              <span>{t("depot.mine")}</span>
            </div>
            <div className="depot-items depot-items--street">
              {CATALOG.filter((i) => i.daily && game.owned.includes(i.id)).map((item) => {
                const stashed = (game.stashed ?? []).includes(item.id);
                const itemName =
                  t("shop." + item.id + ".name") !== "shop." + item.id + ".name"
                    ? t("shop." + item.id + ".name")
                    : item.name;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={
                      "depot-item owned" +
                      (stashed ? " stashed" : "") +
                      (depotPick === item.id ? " picked" : "")
                    }
                    aria-pressed={depotPick === item.id}
                    onClick={() => {
                      hum().click();
                      setDepotPick(item.id);
                    }}
                  >
                    <PixelIcon rows={ORNAMENTS_PX["orn_" + item.id]} dot={2} />
                    <strong>{itemName}</strong>
                    <span>{stashed ? t("depot.state.stashed") : t("depot.state.shown")}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div className="panel-heading dex-sub">
          <span>{t("works.title")}</span>
        </div>
        <div className="depot-items">
          {COMMISSION_CATALOG.map((def) => {
            const mine = (game.commissions ?? []).find((c) => c.id === def.id);
            const prog = mine && nowTs ? progressOf(mine, nowTs) : 0;
            const affordable = balance >= def.cost;
            const locked = def.minLevel > level;
            return (
              <button
                key={def.id}
                type="button"
                className={
                  "depot-item" +
                  (mine ? " owned" : "") +
                  (!mine && (locked || !affordable) ? " locked" : "") +
                  (depotPick === def.id ? " picked" : "")
                }
                aria-pressed={depotPick === def.id}
                onClick={() => {
                  hum().click();
                  setDepotPick(def.id);
                }}
              >
                {(() => {
                  const ic = iconOf(def.id);
                  return ic ? <PixelIcon rows={ic} dot={2} /> : null;
                })()}
                <strong>{t("comm." + def.id + ".name")}</strong>
                <span>
                  {mine
                    ? prog >= 1
                      ? t("works.open")
                      : `${t("works.building")} ${Math.min(
                          def.days,
                          Math.floor(prog * def.days) + 1,
                        )}/${def.days}`
                    : locked
                      ? `${t("depot.balance.level")} ${def.minLevel}`
                      : `${def.cost} W · ${def.days} ${t("works.days")}`}
                </span>
              </button>
            );
          })}
        </div>
        </div>
        {(() => {
          /* the counter: the picked tile's sentence, and its one verb */
          const cat = CATALOG.find((i) => i.id === depotPick);
          const def = cat ? undefined : COMMISSION_CATALOG.find((d) => d.id === depotPick);
          if (cat) {
            const owned = game.owned.includes(cat.id);
            const affordable = balance >= cat.cost;
            const locked = (cat.minLevel ?? 0) > level;
            const active =
              (cat.kind === "weather" && game.weather === cat.id) ||
              (cat.kind === "skin" && game.skin === cat.id);
            const stashed = (game.stashed ?? []).includes(cat.id);
            const clickable = owned
              ? cat.kind === "weather" ||
                cat.kind === "skin" ||
                cat.kind === "decor" ||
                cat.kind === "creature"
              : affordable && !locked;
            const movable = owned && isMovable(cat);
            const name = t("shop." + cat.id + ".name") !== "shop." + cat.id + ".name" ? t("shop." + cat.id + ".name") : cat.name;
            const line = t("shop." + cat.id + ".line") !== "shop." + cat.id + ".line" ? t("shop." + cat.id + ".line") : cat.line;
            const standing = owned && !stashed && canVisit(cat, cityPlan.blocks.length);
            const goSee = () => {
              setShopOpen(false);
              setVisit((v) => ({ id: cat.id, n: (v?.n ?? 0) + 1 }));
              if (isMovable(cat) && !demoRef.current) teachHold(cat.id);
            };
            return (
              <div className={"depot-counter" + (standing ? " roomy" : "")}>
                <div className="counter-words">
                  <strong>{name}</strong>
                  <em>{line}</em>
                </div>
                {standing && (
                  <button
                    type="button"
                    className="move-chip"
                    onClick={() => {
                      hum().click();
                      goSee();
                    }}
                  >
                    {t("depot.visit")}
                  </button>
                )}
                {movable && !stashed && (
                  <button
                    type="button"
                    className="move-chip"
                    onClick={() => {
                      hum().click();
                      if (!demoRef.current) setMoveMode(cat.id);
                      setTouchPick(null);
                      setShopOpen(false);
                    }}
                  >
                    {t("depot.move")}
                  </button>
                )}
                <button type="button" className="counter-act" disabled={!clickable} onClick={() => {
                  buy(cat.id);
                  // just bought: come and see where it went
                  if (!owned && !demoRef.current && canVisit(cat, cityPlan.blocks.length)) goSee();
                }}>
                  {active
                    ? t("depot.state.tonight")
                    : owned
                      ? (cat.kind === "decor" || cat.kind === "creature")
                        ? stashed
                          ? t("depot.state.stashed")
                          : t("depot.state.shown")
                        : t("depot.state.owned")
                      : locked
                        ? `${t("depot.balance.level")} ${cat.minLevel}`
                        : `${cat.cost} ${t("depot.unit.w")}`}
                </button>
              </div>
            );
          }
          if (def) {
            const mine = (game.commissions ?? []).find((c) => c.id === def.id);
            const prog = mine && nowTs ? progressOf(mine, nowTs) : 0;
            const affordable = balance >= def.cost;
            const locked = def.minLevel > level;
            return (
              <div className="depot-counter">
                <div className="counter-words">
                  <strong>{t("comm." + def.id + ".name")}</strong>
                  <em>{t("comm." + def.id + ".line")}</em>
                </div>
                {mine && prog >= 1 && (
                  <button
                    type="button"
                    className="move-chip"
                    onClick={() => {
                      hum().click();
                      if (!demoRef.current) setMoveMode(def.id);
                      setTouchPick(null);
                      setShopOpen(false);
                    }}
                  >
                    {t("depot.move")}
                  </button>
                )}
                <button
                  type="button"
                  className="counter-act"
                  disabled={Boolean(mine) || locked || !affordable}
                  onClick={() => orderCommission(def.id)}
                >
                  {mine
                    ? prog >= 1
                      ? t("works.open")
                      : `${t("works.building")} ${Math.min(def.days, Math.floor(prog * def.days) + 1)}/${def.days}`
                    : locked
                      ? `${t("depot.balance.level")} ${def.minLevel}`
                      : `${def.cost} W · ${def.days} ${t("works.days")}`}
                </button>
              </div>
            );
          }
          return null;
        })()}
      </aside>

      <aside
        className="settings-panel"
        aria-label={t("topbar.settings")}
        aria-hidden={!settingsOpen}
        inert={!settingsOpen}
      >
        <div className="panel-heading">
          <span className="panel-mark">
            <PixelIcon rows={GEAR_PX} dot={2} pal={STAR_PAL} />
            {t("topbar.settings")}
          </span>
          <button type="button" onClick={() => setSettingsOpen(false)} aria-label={t("common.close")}>
            ×
          </button>
        </div>
        <div className="panel-scroll">
        <DebugPanel />
        <div className="panel-toggles">
          {/* three shelves: the room, your words, the small print */}
          <p className="settings-sec">{t("settings.sec.env")}</p>
          {canFullscreen && (
            // on phones the app already fills the glass — the row is noise
            <label className="row-fullscreen">
              <span>{t("topbar.fullscreen.enter")}</span>
              <button
                type="button"
                className={"toggle" + (isFullscreen ? " on" : "")}
                onClick={toggleFullscreen}
                aria-pressed={isFullscreen}
              >
                <i />
              </button>
            </label>
          )}
          <label>
            <span>{t("topbar.hum.on")}</span>
            <button
              type="button"
              className={"toggle" + (humOn ? " on" : "")}
              onClick={toggleHum}
              aria-pressed={humOn}
            >
              <i />
            </button>
          </label>
          <label>
            <span>{t("settings.chime")}</span>
            <button
              type="button"
              className={"toggle" + (chimeOn ? " on" : "")}
              onClick={() => setChimeOn(!chimeOn)}
              aria-pressed={chimeOn}
            >
              <i />
            </button>
          </label>
          {nativeAvailable() && !isDemoCity && (
            <div className="nudge-row">
              <span>{t("settings.nudge")}</span>
              {nudge.on && (
                // the words are ours, the wheel that opens on them the phone's
                <span className="nudge-time">
                  {nudge.time}
                  <input
                    type="time"
                    value={nudge.time}
                    onChange={(e) => nudge.setTime(e.target.value)}
                    aria-label={t("settings.nudge.time")}
                  />
                </span>
              )}
              <button
                type="button"
                className={"toggle" + (nudge.on ? " on" : "")}
                onClick={nudge.toggle}
                aria-pressed={nudge.on}
                aria-label={t("settings.nudge")}
              >
                <i />
              </button>
            </div>
          )}
          {nudge.blocked && (
            <div className="nudge-off">
              <p className="settings-where">{t("settings.nudge.off")}</p>
              <button type="button" className="mirror-opt" onClick={openNudgeSettings}>
                {t("settings.nudge.open")}
              </button>
            </div>
          )}
          <label>
            <span>{t("settings.language")}</span>
            <span className="lang-switch">
              <button
                type="button"
                className={"mirror-opt" + (lang === "en" ? " active" : "")}
                aria-pressed={lang === "en"}
                onClick={() => changeLang("en")}
              >
                EN
              </button>
              <button
                type="button"
                className={"mirror-opt" + (lang === "zh" ? " active" : "")}
                aria-pressed={lang === "zh"}
                onClick={() => changeLang("zh")}
              >
                中文
              </button>
            </span>
          </label>
          <p className="settings-sec">{t("settings.sec.pages")}</p>
          <label>
            <span>{t("settings.size")}</span>
            <span className="lang-switch">
              {settingsOpen &&
                textSizes().map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={"mirror-opt" + (textSize === s ? " active" : "")}
                    aria-pressed={textSize === s}
                    onClick={() => setTextSize(s)}
                  >
                    {t(`settings.size.${s}`)}
                  </button>
                ))}
            </span>
          </label>
          {nativeAvailable() && (
            // the fact, where a person looks for it: every page is a real
            // file on this device, reachable without us
            <p className="settings-where">{t("settings.where.native")}</p>
          )}
          {/* the zip travels through a browser download, which the iOS shell
              has no room for — and does not need: every page is already a
              real file in the Files app, where the whole folder can be
              shared at once. A door that opens onto nothing is worse than
              no door. */}
          {!nativeAvailable() && (
            <button type="button" className="panel-export" onClick={() => void exportPages()}>
              {t("settings.export")}
            </button>
          )}
          <p className="settings-sec">{t("settings.sec.about")}</p>
          <button
            type="button"
            className="panel-export"
            aria-expanded={fbOpen}
            onClick={() => setFbOpen((v) => !v)}
          >
            {t("settings.feedback")}
          </button>
          {fbOpen && (
            <div className="feedback-box" ref={revealRef}>
              <textarea
                value={fbText}
                onChange={(e) => {
                  setFbText(e.target.value);
                  setFbSent(null);
                }}
                rows={4}
                maxLength={2000}
                placeholder={t("feedback.placeholder")}
                spellCheck={false}
              />
              <button
                type="button"
                className="panel-export feedback-send"
                disabled={!fbText.trim()}
                onClick={() => {
                  // no server of ours in between: the words ride the
                  // visitor's own mail, and are only sent from there.
                  // mailto fails SILENTLY where no mail app is set up, so
                  // the address stays in sight and the clipboard gets a
                  // copy — which is only claimed once it is true.
                  const text = `${fbText.trim()}\n\n${["Tata", APP_VERSION, nativeAvailable() ? "iOS" : "web"].filter(Boolean).join(" ")}`;
                  setFbSent("mail");
                  void navigator.clipboard?.writeText(text).then(
                    () => setFbSent((was) => was && "copied"),
                    () => {},
                  );
                  try {
                    window.location.href = `mailto:${MAILBOX}?subject=${encodeURIComponent(
                      t("feedback.subject"),
                    )}&body=${encodeURIComponent(text)}`;
                  } catch {
                    /* some webviews refuse the scheme — the address stands */
                  }
                }}
              >
                {t("feedback.send")}
              </button>
              <p key={fbSent ?? "to"} className="feedback-note" ref={fbSent ? revealRef : undefined}>
                {fbSent && <em>{t("feedback.handed")}</em>}
                {fbSent === "copied" && <span>{t("feedback.copied")}</span>}
                <span>
                  {t("feedback.to")} <b>{MAILBOX}</b>
                </span>
              </p>
            </div>
          )}
          {/* guideline 5.1.1(i): the policy must be reachable from inside */}
          <a
            className="panel-export panel-privacy"
            href="https://tata.page/privacy/"
            target="_blank"
            rel="noreferrer"
          >
            {t("settings.privacy")}
          </a>
          <button
            type="button"
            className="panel-export"
            onClick={() => {
              goTo("?demo=year&roam=1");
            }}
          >
            {t("settings.demo.replay")}
          </button>
          {APP_VERSION && <p className="settings-where settings-version">Tata {APP_VERSION}</p>}
        </div>
        <div className="panel-shortcuts">
          <span><b>← → ↑ ↓</b> {t("shortcuts.pan")}</span>
          <span><b>Q E</b> {t("shortcuts.rotate")}</span>
          <span><b>[ ]</b> {t("shortcuts.months")}</span>
          <span><b>/</b> {t("shortcuts.search")}</span>
          <span><b>N</b> {t("shortcuts.write")}</span>
          <span><b>B</b> {t("shortcuts.depot")}</span>
          <span><b>C</b> {t("shortcuts.registry")}</span>
          <span><b>M</b> {t("shortcuts.mirror")}</span>
          <span><b>Z</b> {t("shortcuts.zen")}</span>
          <span><b>Esc</b> {t("shortcuts.close")}</span>
        </div>
        </div>
      </aside>
    </main>
  );
}

function Clock({ lang }: { lang: Lang }) {
  const [time, setTime] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
      setDate(
        lang === "zh"
          ? `${now.getMonth() + 1} 月 ${now.getDate()} 日 ${now.toLocaleDateString("zh-TW", { weekday: "long" })}`
          : now.toLocaleDateString("en-GB", { weekday: "long", month: "short", day: "numeric" }),
      );
    };
    tick();
    const id = window.setInterval(tick, 20000);
    return () => window.clearInterval(id);
  }, [lang]);

  return (
    <div className="night-clock immersion-ui" aria-hidden="true">
      <b>{time}</b>
      <span>{date}</span>
    </div>
  );
}
