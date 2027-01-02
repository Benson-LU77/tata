"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_OBSIDIAN_URL,
  ObsidianClient,
  clearConfig,
  saveConfig,
} from "../lib/obsidian";
import type { ObsidianConfig } from "../lib/obsidian";
import { resolveBridge, regrantFolder } from "../lib/bridge";
import type { PhotoBox, VaultBridge } from "../lib/bridge/types";
import { BRIDGE_MODE_KEY, loadBridgeMode, saveBridgeMode } from "../lib/bridge/types";
import { buildFsBridge } from "../lib/bridge/fs-bridge";
import { opfsAvailable, opfsStore } from "../lib/bridge/opfs";
import { fsapiAvailable, pickFolder, fsapiStore, forgetHandle } from "../lib/bridge/fsapi";
import { nativeAvailable, pickVaultFolder, forgetVaultFolder } from "../lib/bridge/native";
import { logDebug } from "../lib/debuglog";
import { loadConfig } from "../lib/obsidian";
import { migrateLegacyDraft } from "../lib/drafts";
import { counted } from "../lib/i18n";
import { countWords, displayFile } from "../lib/city/metrics";
import { ARCHIVE_PX, STAR_PAL } from "../lib/game/star";
import { TOOL_PAL, TOOL_PX } from "../lib/game/icons";
import { PixelIcon } from "./pixel-icon";
import { nextFloor } from "../lib/city/plan";
import { wordWatts } from "../lib/game/watts";
import { MarkdownEditor } from "./editor";
import type { EditorApi } from "./editor";
import { createDocStore, isFilling, isSealed, newNoteName, todayStamp } from "../lib/notes/doc-store";
import { dayTabs, pageNumber } from "../lib/notes/day-tabs";
import { saidAloud } from "../lib/notes/sentence";
import { useTextSize } from "../lib/notes/text-size";
import { PageTurn } from "./page-turn";
import { BookArt } from "./book-art";
import { STREET_CAT, type PetAtHand } from "./pet-key";
import { DEFAULT_LOOK, type YouLook } from "../lib/city/sprites/compose";
import { PageCamera } from "./page-camera";
import { PhotoView, usePagePhoto } from "./page-photo";
import type { DocStore } from "../lib/notes/doc-store";

type View = "setup" | "edit";

const isSafari =
  typeof navigator !== "undefined" &&
  /safari/i.test(navigator.userAgent) &&
  !/chrome|chromium|crios|android|edg/i.test(navigator.userAgent);

/* an iPhone/iPad can never reach the Mac's 127.0.0.1 — be honest about it */
const isIOS =
  typeof navigator !== "undefined" &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/* Safari refuses plain http to 127.0.0.1 from an https page — the plugin's
   https port is the road that actually opens */
const SAFARI_OBSIDIAN_URL = "https://127.0.0.1:27124";


const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];



/**
 * Choosing a folder of your own is built and works in the simulator, but
 * not one line of it has been proven on a real device with real iCloud:
 * whether a bookmark survives a reboot, what an undownloaded page looks
 * like on disk, whether the download call needs an entitlement. Until
 * that list is walked on hardware, v1 offers the one road that has been
 * proven end to end — the app's own Documents folder. Flip this to true
 * for v1.1 and the cards come back; nothing else has to change.
 */
const FOLDER_PICKING_SHIPPED = false;

const noSubscription = () => () => {};
const readNotebookFlag = () => !new URLSearchParams(window.location.search).has("oldnotes");

/** the tools that have said once what they do */
const TOLD_KEY = "tata.tools.told";

export function prettyName(raw: string, lang?: "en" | "zh") {
  const file = displayFile(raw);
  // a day filled in later is named by its date alone, and is a day like any other
  const daily = file.match(/^(\d{4})-(\d{2})-(\d{2})(?: (?:Today|Tonight))?\.md$/);
  if (lang === "zh") {
    const d = daily ?? file.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2})\.(\d{2})\.md$/);
    if (!d) return file.replace(/\.md$/, "");
    const day = `${Number(d[2])} 月 ${Number(d[3])} 日`;
    if (!daily) return `${day} · ${d[4]}:${d[5]}`;
    // a daily page keeps "Today" in its file name forever; only today's is
    return file.startsWith(todayStamp()) ? `${day} · 今天` : day;
  }
  if (daily) {
    const day = `${MONTHS[Number(daily[2]) - 1]} ${Number(daily[3])}`;
    return file.startsWith(todayStamp()) ? `${day} · Today` : day;
  }
  const m = file.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2})\.(\d{2})\.md$/);
  if (!m) return file.replace(/\.md$/, "");
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])} · ${m[4]}:${m[5]}`;
}

export function NotesPanel({
  open,
  onClose,
  onPin,
  requestOpen,
  requestToday,
  lang,
  backlinks,
  onOpenTag,
  requestSetup,
  recent,
  plusDisabled,
  lockAll,
  pages,
  onConnected,
  cityLive,
  onWords,
  onSaved,
  onActiveFile,
  onPutAway,
  onSound,
  requestArchive,
  look = DEFAULT_LOOK,
  pet = STREET_CAT,
  words,
  leads,
  t,
}: {
  open: boolean;
  onClose: () => void;
  onPin?: (text: string) => void;
  /** ask the panel to open a specific vault file (click on a building) */
  requestOpen: { file: string; n: number } | null;
  /** bumped when the user explicitly asks for today's page */
  requestToday?: number;
  /** UI language, forwarded to the editor's command menu */
  lang?: "en" | "zh";
  /** files that link to the active page */
  backlinks?: string[];
  /** a #tag was clicked in the editor */
  onOpenTag?: (tag: string) => void;
  /** ask the panel to show the Obsidian setup view */
  requestSetup?: number;
  /** recently touched pages, newest first */
  recent?: string[];
  /** two pages already written tonight — the plus goes quiet */
  plusDisabled?: boolean;
  /** the demo's museum glass: everything opens, nothing edits */
  lockAll?: boolean;
  /** every vault page, for [[wikilink]] autocomplete */
  pages?: string[];
  /** fired after a successful connect so the city adopts the client too */
  onConnected?: () => void;
  /** the page-level sync state — when the city reconnects, so do we */
  cityLive?: boolean;
  /** live word count while typing — feeds the city */
  onWords: (file: string, words: number, lead: string) => void;
  /** a save landed in the vault; isNew = the structure just settled */
  onSaved: (file: string, isNew: boolean) => void;
  onActiveFile: (file: string | null) => void;
  /** the notebook was deliberately put away for the day — the city answers */
  onPutAway?: (file: string | null) => void;
  /** something on the desk made a noise */
  onSound?: (what: "shutter" | "stamp") => void;
  /** bumped by the compass: open the book straight onto the archive */
  requestArchive?: number;
  /** what you are wearing: you stand on the photo as it comes out */
  look?: YouLook;
  /** your cat: it sits on the book, the camera and the photo */
  pet?: PetAtHand;
  /** words per page, by vault path */
  words?: ReadonlyMap<string, number>;
  /** the opening words of each page, by vault path */
  leads?: ReadonlyMap<string, string>;
  t: (key: string) => string;
}) {
  const [view, setView] = useState<View>("edit");
  /* The notebook skin is the product now; ?oldnotes keeps the plain panel
     as an escape hatch. Read via useSyncExternalStore so the server
     (which knows no URL) and the client hydrate without mismatch. */
  const notebookSkin = useSyncExternalStore(
    noSubscription,
    readNotebookFlag,
    () => false,
  );
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [url, setUrl] = useState(isSafari && !isIOS ? SAFARI_OBSIDIAN_URL : DEFAULT_OBSIDIAN_URL);
  const [key, setKey] = useState("");
  const [folder, setFolder] = useState("");
  const [advanced, setAdvanced] = useState(false);
  /** connection/setup errors live here (already translated); document
   *  errors live in the store as keys — the render merges the two */
  const [error, setError] = useState<string | null>(null);
  const textSize = useTextSize();
  /** the line over the head of the page: what a press has just done, or why it did nothing */
  const [tip, setTip] = useState<{ text: string; n: number } | null>(null);

  /* Everything that opens, edits, saves or rescues a page lives in the
     doc store — one atomic tuple, one in-flight lock, one debounce. The
     component renders snapshots and forwards intents; it never assembles
     a save payload. That separation IS the 8/21 fix, made structural. */
  const [store] = useState<DocStore>(createDocStore);
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const { file: activeFile, content, status, conflict } = snap;

  const clientRef = useRef<VaultBridge | null>(null);
  /* render-safe mirror of a bridge capability — refs must not be read in JSX */
  const [canObsidian, setCanObsidian] = useState(false);
  const [photoBox, setPhotoBox] = useState<PhotoBox | null>(null);
  /* setup card: first the three roads, then (optionally) the plugin form */
  const [setupMode, setSetupMode] = useState<"choose" | "rest">("choose");
  /* fsapi: a folder is remembered but the browser wants a click first */
  const [needsPermission, setNeedsPermission] = useState(false);
  const openedRef = useRef(false);
  const requestSeenRef = useRef(0);
  const archiveSeenRef = useRef(0);
  const editorRef = useRef<EditorApi | null>(null);

  useEffect(() => {
    store.setCallbacks({ onSaved, onWords });
  }, [store, onSaved, onWords]);

  useEffect(() => store.setLocked(Boolean(lockAll)), [store, lockAll]);

  useEffect(() => () => store.dispose(), [store]);

  useEffect(() => {
    onActiveFile(open ? activeFile : null);
  }, [activeFile, open, onActiveFile]);


  /* templates and [[links]] are Obsidian's ways: offered beside a vault, and
     left alone on the phone, where what is already written still reads */
  const linkable = nativeAvailable() ? undefined : pages;
  const [templates, setTemplates] = useState<{ name: string; content: string }[]>([]);
  useEffect(() => {
    const client = clientRef.current;
    if (!connected || !client || nativeAvailable()) return;
    let dead = false;
    void (async () => {
      try {
        const names = (await client.list()).filter((f) => /^Templates\//i.test(f));
        const out: { name: string; content: string }[] = [];
        for (const f of names.slice(0, 12)) {
          try {
            const doc = await client.readDoc(f);
            out.push({
              name: f.replace(/^Templates\//i, "").replace(/\.md$/i, ""),
              content: doc.content.trimEnd() + "\n",
            });
          } catch {}
        }
        if (!dead) setTemplates(out);
      } catch {}
    })();
    return () => {
      dead = true;
    };
  }, [connected]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    /* iOS never resizes the page for its keyboard; it lays the keys over
       the page and scrolls. The part still in view is published here, so
       the open book can sit inside it (see .kb-open). */
    const apply = () => {
      root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
      root.style.setProperty("--vvt", `${Math.round(vv.pageTop)}px`);
      const keys = root.clientHeight - vv.height > 120;
      root.classList.toggle("kb-open", keys);
      // the keys have gone down: the page goes back to where it was
      if (window.scrollX || (!keys && window.scrollY)) window.scrollTo(0, keys ? window.scrollY : 0);
    };
    apply();
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    window.addEventListener("scroll", apply);
    return () => {
      vv.removeEventListener("resize", apply);
      vv.removeEventListener("scroll", apply);
      window.removeEventListener("scroll", apply);
      root.style.removeProperty("--vvh");
      root.style.removeProperty("--vvt");
      root.classList.remove("kb-open");
    };
  }, []);

  /* The book lies still. A finger moves the words when there are more of them
     than the page holds, and nothing else: over anything that has nowhere to
     go, iOS would take the drag for the whole page and slide it about. */
  useEffect(() => {
    if (!open) return;
    const hold = (e: TouchEvent) => {
      if (!e.cancelable) return;
      // the ends of a selection are being pulled, on a page nothing covers
      if (
        e.touches.length < 2 &&
        !document.documentElement.classList.contains("kb-open") &&
        !(window.getSelection()?.isCollapsed ?? true)
      )
        return;
      for (let el = e.target as Element | null; el && e.touches.length < 2; el = el.parentElement) {
        const s = getComputedStyle(el);
        if (/auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight) return;
        if (/auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth) return;
      }
      e.preventDefault();
    };
    document.addEventListener("touchmove", hold, { passive: false });
    return () => document.removeEventListener("touchmove", hold);
  }, [open]);

  const setupSeenRef = useRef(0);
  useEffect(() => {
    if (!requestSetup || requestSetup === setupSeenRef.current) return;
    setupSeenRef.current = requestSetup;
    setView("setup");
  }, [requestSetup]);

  const makeClient = useCallback(
    (config: ObsidianConfig) => {
      clientRef.current = new ObsidianClient(config);
      saveBridgeMode("rest");
      setCanObsidian(true);
      setPhotoBox(null);
      store.setClient(clientRef.current);
      return clientRef.current;
    },
    [store],
  );

  const checkConnection = useCallback(
    async (client: VaultBridge, quiet = false) => {
      if (!quiet) {
        store.setStatus("loading", null);
        setError(null);
      }
      try {
        await client.list();
        if (!quiet) store.setStatus("idle");
        setError(null);
        setConnected(true);
        return true;
      } catch {
        setConnected(false);
        if (quiet) return false;
        store.setStatus("error");
        let message = t("notes.error.connect");
        try {
          const h = await client.health?.();
          if (h && h.ok && !h.authenticated) {
            message = t("notes.error.keymismatch");
          }
        } catch {
          if (isSafari) {
            message = t("notes.error.safari");
          }
        }
        setError(message);
        return false;
      }
    },
    [t, store],
  );

  /* every open re-checks the connection — a PWA quit/relaunch or an
     Obsidian restart otherwise leaves us silently "connected" */
  useEffect(() => {
    if (!open || !clientRef.current || view === "setup") return;
    void checkConnection(clientRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /* the city reconnected — follow it out of the offline state */
  useEffect(() => {
    if (!open || !cityLive || connected || !clientRef.current) return;
    void checkConnection(clientRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cityLive, connected]);

  /* While the panel is open, quietly retry every 8 s and push any waiting
     words the moment the road clears. This runs on the phone too now: a
     page that answered "still coming down from iCloud" is usually there a
     few seconds later, and without a retry that save would simply be lost
     until the writer happened to type again. Words the store is still
     holding count as a reason to retry, even when the link looks fine —
     a failed write never lowers `connected`. */
  useEffect(() => {
    if (!open || view === "setup") return;
    if (connected && !store.getSnapshot().dirty) return;
    const id = window.setInterval(() => {
      const client = clientRef.current;
      if (!client || document.hidden) return;
      void checkConnection(client, true).then((ok) => {
        if (ok && store.getSnapshot().dirty) void store.flush();
      });
    }, 8000);
    return () => window.clearInterval(id);
  }, [open, connected, view, checkConnection, store, snap.dirty]);

  const cursorSoon = useCallback((delay: number) => {
    window.setTimeout(() => editorRef.current?.cursorToEnd(), delay);
  }, []);

  const openTonight = useCallback(async () => {
    setView("edit");
    setTip(null); // it lies over the date, and the date is what has just changed
    await store.openToday();
    cursorSoon(250);
  }, [store, cursorSoon]);

  const todaySeenRef = useRef(0);
  useEffect(() => {
    if (!requestToday || requestToday === todaySeenRef.current) return;
    todaySeenRef.current = requestToday;
    void openTonight();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestToday]);

  const openNote = useCallback(
    async (name: string) => {
      setView("edit");
      setTip(null);
      await store.open(name);
      // back on a page that can still be written: ready to go on, like the
      // book is when it opens
      const { file, fillingOn } = store.getSnapshot();
      if (!lockAll && !isSealed(file, todayStamp(), fillingOn, pages)) cursorSoon(150);
    },
    [store, cursorSoon, lockAll, pages],
  );

  /** the folder has answered, or never will: before that no page can be read */
  const roadRef = useRef<Promise<void>>(Promise.resolve());

  /* first open: resume the freshest unsent draft, else tonight */
  useEffect(() => {
    if (!open) {
      openedRef.current = false;
      return;
    }
    if (openedRef.current) return;
    openedRef.current = true;
    // opened FOR a specific page (a building, the archive)? that request
    // owns this opening — resume/today must not race it
    const claimed =
      (requestOpen && requestOpen.n !== requestSeenRef.current) ||
      (requestArchive && requestArchive !== archiveSeenRef.current);
    let cancelled = false;
    // a page asked for meanwhile only takes over WHAT opens: the folder is
    // still wanted. A closed book finds it again next time
    const closed = () => cancelled && !openedRef.current;
    const road = async () => {
      await migrateLegacyDraft(newNoteName);
      if (closed()) return;
      const resolved = await resolveBridge();
      if (closed()) return;
      // Always mirror the saved config into the form, whichever bridge
      // answered. Gating this on mode meant the folder box could sit empty
      // while a folder was configured — and connect() writes the box back,
      // so one press would silently move every future page to the vault
      // root, leaving the old ones behind in a folder nothing writes to.
      const saved = loadConfig();
      if (saved) {
        setUrl(saved.url);
        setKey(saved.key);
        setFolder(saved.folder);
      }
      if (resolved.needsPermission) setNeedsPermission(true);
      if (resolved.bridge) {
        clientRef.current = resolved.bridge;
        setCanObsidian(!!resolved.bridge.openInObsidian);
        setPhotoBox(resolved.bridge.photos ?? null);
        store.setClient(resolved.bridge);
        setConnected(true);
        void checkConnection(resolved.bridge);
      }
    };
    roadRef.current = road().catch(() => {});
    void (async () => {
      await roadRef.current;
      if (claimed || cancelled) return;
      const resumed = await store.resume();
      if (cancelled) return;
      if (resumed) {
        setView("edit");
        cursorSoon(250);
      } else {
        void openTonight();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, makeClient, checkConnection, openTonight, store, cursorSoon, requestOpen, requestArchive]);

  /* open a specific building */
  useEffect(() => {
    if (!requestOpen || requestOpen.n === requestSeenRef.current) return;
    const { file, n } = requestOpen;
    requestSeenRef.current = n;
    void roadRef.current.then(() => {
      if (requestSeenRef.current === n) void openNote(file);
    });
  }, [requestOpen, openNote]);

  /* a live bridge was chosen or revived — the notebook takes it as-is */
  const adoptBridge = useCallback(
    (bridge: VaultBridge) => {
      clientRef.current = bridge;
      setCanObsidian(!!bridge.openInObsidian);
      setPhotoBox(bridge.photos ?? null);
      store.setClient(bridge);
      setConnected(true);
      setNeedsPermission(false);
      setError(null);
      onConnected?.();
      if (store.hasUnsentWords()) setView("edit");
      else void openTonight();
    },
    [store, onConnected, openTonight],
  );

  const handleOpfs = useCallback(() => {
    saveBridgeMode("opfs");
    adoptBridge(buildFsBridge(opfsStore()));
  }, [adoptBridge]);

  const handlePickFolder = useCallback(async () => {
    const handle = await pickFolder();
    if (!handle) return; // user closed the picker — nothing changes
    saveBridgeMode("fsapi");
    const dest = fsapiStore(handle);
    /* Moving day: pages from the local bookcase follow into the folder.
       A folder we cannot read is NOT an empty folder — believing that
       would pour our whole bookcase into a vault that already holds years
       of someone's writing. And every landing goes through the guard, so
       even a name we think is free is checked before it is used. */
    const bridge = buildFsBridge(dest);
    try {
      if (opfsAvailable()) {
        const have = new Set(await bridge.list()); // throws → no move at all
        const src = opfsStore();
        for (const name of await src.list()) {
          if (have.has(name)) continue;
          const doc = await src.read(name);
          if (!doc || doc.text.trim() === "") continue;
          const res = await bridge.writeGuarded(name, doc.text, null, null);
          if (!res.ok) logDebug("move", `${name}: ${res.reason}`);
        }
        // their photos come along, onto free spots only
        for (const name of (await src.photos?.list()) ?? []) {
          if ((await dest.photos?.read(name)) !== null) continue;
          const photo = await src.photos?.read(name);
          if (photo) await dest.photos?.write(name, photo);
        }
      }
    } catch (err) {
      logDebug("move", `stopped: ${String(err).slice(0, 60)}`);
    }
    adoptBridge(bridge);
  }, [adoptBridge]);

  /* the shell's repair is to choose again — there is no silent handle to
     re-grant, and we refuse to write anywhere but the folder they meant */
  const handlePickNative = useCallback(async () => {
    const picked = await pickVaultFolder();
    if (!picked) return;
    const resolved = await resolveBridge();
    if (resolved.bridge) adoptBridge(resolved.bridge);
  }, [adoptBridge]);

  const handleUseOwnFolder = useCallback(async () => {
    await forgetVaultFolder();
    const resolved = await resolveBridge();
    if (resolved.bridge) adoptBridge(resolved.bridge);
  }, [adoptBridge]);

  const handleRegrant = useCallback(async () => {
    if (nativeAvailable()) {
      await handlePickNative();
      return;
    }
    const bridge = await regrantFolder();
    if (bridge) adoptBridge(bridge);
  }, [adoptBridge, handlePickNative]);

  const connect = useCallback(() => {
    const config: ObsidianConfig = {
      url: url.trim() || (isSafari && !isIOS ? SAFARI_OBSIDIAN_URL : DEFAULT_OBSIDIAN_URL),
      key: key.trim(),
      folder: folder.trim(),
    };
    if (!config.key) {
      setError(t("notes.error.nokey"));
      return;
    }
    saveConfig(config);
    const client = makeClient(config);
    void checkConnection(client).then((ok) => {
      if (!ok) return;
      onConnected?.();
      if (store.hasUnsentWords()) {
        setView("edit");
      } else {
        void openTonight();
      }
    });
  }, [url, key, folder, makeClient, checkConnection, onConnected, openTonight, store, t]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) void store.flush();
      // looked at again hours later: what is written now is of this hour
      else if (open && view === "edit" && store.wake()) cursorSoon(150);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [store, open, view, cursorSoon]);

  const say = useCallback((text: string) => setTip((was) => ({ text, n: (was?.n ?? 0) + 1 })), []);
  useEffect(() => {
    if (!tip) return;
    const id = window.setTimeout(() => setTip(null), 3000);
    return () => window.clearTimeout(id);
  }, [tip]);
  /** a tool says what it is for the first time it is used, then no more */
  const introduce = useCallback(
    (tool: "list" | "todo" | "heading" | "stamp") => {
      let told: string[] = [];
      try {
        told = (window.localStorage.getItem(TOLD_KEY) ?? "").split(",").filter(Boolean);
        if (told.includes(tool)) return;
        window.localStorage.setItem(TOLD_KEY, [...told, tool].join(","));
      } catch {}
      say(t(`notes.tip.${tool}`));
    },
    [say, t],
  );

  const today = todayStamp();
  const photo = usePagePhoto(photoBox, activeFile);
  /* a page with a photo and not one word has no file of its own; the archive
     and today's tabs still have to be able to open it */
  const [photoPages, setPhotoPages] = useState<string[]>([]);
  const photoHere = photo.here?.is;
  useEffect(() => {
    if (!photoBox) return;
    let gone = false;
    photoBox.list().then(
      (names) => {
        if (!gone) setPhotoPages(names.map((n) => n.replace(/^photos\//, "").replace(/\.jpg$/i, ".md")));
      },
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [archiveOpen, photoBox, photoHere]);
  /** every page there is, today's with only a photo on them among them */
  const begun = useMemo(
    () => (lockAll ? (pages ?? []) : [...new Set([...(pages ?? []), ...photoPages.filter((f) => f.startsWith(today))])]),
    [lockAll, pages, photoPages, today],
  );
  const tabs = useMemo(
    () => (notebookSkin ? dayTabs(begun, activeFile, today) : null),
    [notebookSkin, begun, activeFile, today],
  );
  const nth = pageNumber(activeFile, begun, today) ?? 1;
  const todays = pageNumber(null, begun, today)! - 1;
  const full = plusDisabled || (notebookSkin && todays >= 2);

  const newPage = useCallback(() => {
    if (lockAll) return;
    if (full) {
      say(t("notes.tip.full"));
      return;
    }
    // nothing on today yet: its first page is the one to begin with
    if (notebookSkin && !todays) {
      void openTonight();
      return;
    }
    store.newPage();
    setView("edit");
    cursorSoon(150);
    if (notebookSkin) say(t("notes.tip.second"));
  }, [store, cursorSoon, full, lockAll, notebookSkin, todays, openTonight, say, t]);

  const handleClose = useCallback(() => {
    void store.flush();
    onClose();
  }, [store, onClose]);

  /* Closing the book is the day's full stop: the words land FIRST, then
     the cover closes — the animation reads the store, never delays it. */
  const [closing, setClosing] = useState(false);

  /* the notebook arrives closed, front and centre; tapping it opens it.
     Render-phase adjust: when the panel closes, the next opening finds
     the cover shut again. */
  const [bookNav, setBookNav] = useState<{ wasOpen: boolean; book: boolean }>({
    wasOpen: false,
    book: false,
  });
  if (bookNav.wasOpen !== open) {
    setBookNav({ wasOpen: open, book: open ? true : bookNav.book });
    if (open) {
      if (closing) setClosing(false);
      if (archiveOpen) setArchiveOpen(false);
      if (notebookSkin && view === "setup") setView("edit");
    }
  }
  const bookOpen = bookNav.book;
  const [camera, setCamera] = useState(false);
  /** the page whose photo is being looked at */
  const [viewing, setViewing] = useState<string | null>(null);
  const viewOpen = open && !camera && viewing !== null && viewing === activeFile && photo.here !== null && photo.here.is !== "none";
  /** where there is no keyboard to pop up over the photo, the caret returns */
  const backToWords = useCallback(() => {
    if (window.matchMedia("(pointer: fine)").matches) window.setTimeout(() => editorRef.current?.focus(), 50);
  }, []);
  const closeView = useCallback(() => {
    setViewing(null);
    backToWords();
  }, [backToWords]);
  const pickPhoto = useCallback(() => {
    void store.flush(); // the camera may push us out of memory: words first
    (document.activeElement as HTMLElement | null)?.blur(); // the keyboard goes down
    setCamera(true);
  }, [store]);
  const closeCamera = useCallback(() => {
    setCamera(false);
    backToWords();
  }, [backToWords]);

  const setBookOpen = useCallback((v: boolean) => {
    setBookNav((cur) => ({ ...cur, book: v }));
  }, []);

  useEffect(() => {
    if (!requestArchive || requestArchive === archiveSeenRef.current) return;
    archiveSeenRef.current = requestArchive;
    setView("edit");
    setBookOpen(false); // flip through the files first; the book waits
    setArchiveOpen(true);
  }, [requestArchive, setBookOpen]);

  useEffect(() => {
    if (!open || !notebookSkin || view !== "edit") return;
    const onKey = (e: KeyboardEvent) => {
      // an IME uses Escape to cancel a candidate — never steal it mid-word
      if (e.key === "Escape" && !e.isComposing) handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, notebookSkin, view, handleClose]);


  const handlePutAway = useCallback(async () => {
    if (closing) return;
    setClosing(true);
    await store.flush();
    const file = store.getSnapshot().file;
    const reduced =
      typeof window.matchMedia !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(
      () => {
        // 'closing' stays on through the fade-out — resetting it here made
        // the book snap back for one visible frame; the next opening resets
        onClose();
        onPutAway?.(file);
      },
      reduced ? 0 : 520,
    );
  }, [closing, store, onClose, onPutAway]);

  /* a light page-flip when browsing to a DIFFERENT page (never on typing:
     the trigger is file adoption, which typing can't cause) */
  const [flip, setFlip] = useState<{ file: string | null; n: number }>({ file: null, n: 0 });
  if (flip.file !== activeFile) {
    setFlip((prev) => ({ file: activeFile, n: prev.file === null ? prev.n : prev.n + 1 }));
  }

  const statusLabel =
    status === "saving"
      ? t("notes.status.saving")
      : status === "saved"
        ? t("notes.status.saved")
        : status === "offline"
          ? t("notes.status.offline")
          : status === "loading"
            ? t("notes.status.loading")
            : "";

  /* the page's own hour is not a word: a page nobody has touched counts none */
  const written = countWords(content);

  const errorKey = snap.errorKey ?? photo.trouble;
  const shownError = error ?? (errorKey ? t(errorKey) : null);

  /* past days are the record, not the draft: sealed here, editable only
     in Obsidian itself */
  const sealed = Boolean(lockAll) || (notebookSkin && isSealed(activeFile, today, snap.fillingOn, pages));
  /** a past day left dark, being written now */
  const filling = !lockAll && isFilling(activeFile, today, snap.fillingOn, pages);

  /** sealed for being a past day, not for being the sample city */
  const past = sealed && !lockAll;
  /** taps on words that cannot be changed: each makes the line that says so blink */
  const [tapped, setTapped] = useState<{ file: string | null; n: number }>({ file: null, n: 0 });
  const nudge = tapped.file === activeFile ? tapped.n : 0;
  /** what is marked on a past day, waiting for the flag */
  const [marked, setMarked] = useState<{ file: string | null; kind: "sentence" | "words" } | null>(null);
  const pressed = useRef<{ x: number; y: number; at: number } | null>(null);
  const picked = past && marked !== null && marked.file === activeFile ? marked.kind : null;
  const pressTool = (tool: "list" | "todo" | "heading") => {
    editorRef.current?.toggle(tool);
    introduce(tool);
  };
  const openStamps = () => {
    editorRef.current?.stamps();
    introduce("stamp");
  };
  const pin = () => {
    const chosen = saidAloud(editorRef.current?.getSelection() ?? "");
    // while writing, the sentence the caret is in; a past day has no caret
    const words = chosen || (past ? "" : (editorRef.current?.sentence() ?? ""));
    if (!words) {
      say(t(past ? "notes.tip.pick" : "notes.tip.write"));
      return;
    }
    onPin?.(words);
    say(`${t("notes.tip.pin")}${words}`);
    if (past) {
      editorRef.current?.unpick();
    }
  };

  const photoDay = activeFile ? prettyName(activeFile, lang).replace(/ · .*$/, "") : "";
  const photoTitle = /\d{4}-\d{2}-\d{2}/.test(activeFile ?? "")
    ? t("photo.of").replace("{day}", photoDay)
    : t("photo.ofpage");

  const floor = nextFloor(written);

  return (
    <aside
      className={"notes-panel" + (notebookSkin ? " notebook" : "") + (closing ? " closing" : "")}
      aria-label="Notes"
      aria-hidden={!open}
      inert={!open}
      onClick={(e) => {
        if (!notebookSkin || e.target !== e.currentTarget) return;
        if (view === "edit" && bookOpen) void handlePutAway();
        else handleClose();
      }}
    >
      {!notebookSkin && (
      <div className="panel-heading">
        <span>{view === "setup" ? t("notes.vault.title") : ""}</span>
        <div className="notes-heading-actions">
          {view !== "setup" && (
            <button type="button" className="notes-gear" disabled={plusDisabled} onClick={newPage} aria-label={t("notes.newpage")} title={t("notes.newpage")}>
              +
            </button>
          )}
          {view !== "setup" && (
            <button
              type="button"
              className="notes-gear"
              onClick={() => setView("setup")}
              aria-label={t("notes.settings.aria")}
            >
              ⚙
            </button>
          )}
          {view === "setup" && (
            <button
              type="button"
              className="notes-gear"
              onClick={() => setView("edit")}
              aria-label={t("notes.back")}
            >
              ←
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (notebookSkin && bookOpen && view === "edit") void handlePutAway();
              else handleClose();
            }}
            aria-label={t("common.close")}
          >
            ×
          </button>
        </div>
      </div>
      )}

      {view === "setup" && (
        <div
          className="setup-stage"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          {isIOS ? (
        <div className="notes-setup">
          <p className="notes-help">{t("notes.setup.ios")}</p>
          <button type="button" className="notes-primary" onClick={onClose}>
            {t("notes.setup.ios.ok")}
          </button>
        </div>
          ) : setupMode === "choose" ? (
        <div className="notes-setup">
          {needsPermission && (
            <button type="button" className="notes-primary" onClick={() => void handleRegrant()}>
              {t("notes.setup.regrant")}
            </button>
          )}
          <p className="notes-help">{t("notes.setup.choose")}</p>
          <div className="setup-cards">
            {nativeAvailable() && FOLDER_PICKING_SHIPPED && (
              <>
                <button type="button" className="setup-card" onClick={() => void handlePickNative()}>
                  <strong>{t("notes.setup.card.pick")}</strong>
                  <span>{t("notes.setup.card.pick.desc")}</span>
                </button>
                <button type="button" className="setup-card" onClick={() => void handleUseOwnFolder()}>
                  <strong>{t("notes.setup.card.own")}</strong>
                  <span>{t("notes.setup.card.own.desc")}</span>
                </button>
              </>
            )}
            {!nativeAvailable() && fsapiAvailable() && (
              <button type="button" className="setup-card" onClick={() => void handlePickFolder()}>
                <strong>{t("notes.setup.card.folder")}</strong>
                <span>{t("notes.setup.card.folder.desc")}</span>
              </button>
            )}
            {!nativeAvailable() && (
              <>
                <button type="button" className="setup-card" onClick={() => setSetupMode("rest")}>
                  <strong>{t("notes.setup.card.rest")}</strong>
                  <span>{t("notes.setup.card.rest.desc")}</span>
                </button>
                <button type="button" className="setup-card" onClick={handleOpfs}>
                  <strong>{t("notes.setup.card.opfs")}</strong>
                  <span>{t("notes.setup.card.opfs.desc")}</span>
                </button>
              </>
            )}
          </div>
          {(loadBridgeMode() !== null || loadConfig() !== null) && (
            <button
              type="button"
              className="notes-plain notes-forget"
              onClick={() => {
                clearConfig();
                try {
                  window.localStorage.removeItem(BRIDGE_MODE_KEY);
                } catch {}
                void forgetHandle().finally(() => window.location.reload());
              }}
            >
              {t("notes.setup.forget")}
            </button>
          )}
        </div>
          ) : (
        <div className="notes-setup">
          <p className="notes-help">{t("notes.setup.help")}</p>
          <ol className="notes-steps">
            <li>
              <a href="https://obsidian.md" target="_blank" rel="noreferrer">
                {t("notes.setup.step1")} ↗
              </a>
            </li>
            <li>
              <a
                href="https://obsidian.md/plugins?id=obsidian-local-rest-api"
                target="_blank"
                rel="noreferrer"
              >
                {t("notes.setup.step2")} ↗
              </a>
            </li>
            <li>{t("notes.setup.step3")}</li>
          </ol>
          {isSafari && (
            <ol className="notes-steps">
              <li>{t("notes.setup.safari.1")}</li>
              <li>{t("notes.setup.safari.2")}</li>
              <li>{t("notes.setup.safari.3")}</li>
            </ol>
          )}
          <label>
            <span>{t("notes.setup.apikey")}</span>
            <input
              type="password"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              spellCheck={false}
            />
          </label>
          {advanced && (
            <>
              <label>
                <span>{t("notes.setup.url")}</span>
                <input
                  type="text"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder={DEFAULT_OBSIDIAN_URL}
                  spellCheck={false}
                />
              </label>
              <label>
                <span>{t("notes.setup.folder")}</span>
                <input
                  type="text"
                  value={folder}
                  onChange={(event) => setFolder(event.target.value)}
                  placeholder={t("notes.setup.folder.placeholder")}
                  spellCheck={false}
                />
              </label>
            </>
          )}
          <p className="notes-keynote">{t("notes.setup.keynote")}</p>
          {shownError && <p className="notes-error">{shownError}</p>}
          <button type="button" className="notes-primary" onClick={connect}>
            {t("notes.setup.connect")}
          </button>
          <button type="button" className="notes-plain" onClick={() => setSetupMode("choose")}>
            {t("notes.setup.back")}
          </button>
          <button type="button" className="notes-plain" onClick={() => setAdvanced((v) => !v)}>
            {advanced ? t("notes.setup.hideadvanced") : t("notes.setup.advanced")}
          </button>
        </div>
          )}
        </div>
      )}

      {view === "edit" && notebookSkin && archiveOpen && !bookOpen && (
        <>
        <div className="sheet-veil" aria-hidden="true" onClick={handleClose} />
        <div className="archive-stand" role="dialog" aria-label={t("notes.archive")}>
          <div className="archive-head">
            <strong className="panel-mark">
              <PixelIcon rows={ARCHIVE_PX} dot={2} pal={STAR_PAL} />
              {t("notes.archive")}
            </strong>
            <button
              type="button"
              className="archive-close"
              onClick={handleClose}
              aria-label={t("common.close")}
            >
              ×
            </button>
          </div>
          <div className="archive-scroll">
          {(() => {
            // shelved by month, newest on top; pages with no date in
            // their name gather on the loose-pages shelf at the bottom
            const groups = new Map<string, string[]>();
            for (const f of lockAll ? (pages ?? []) : new Set([...(pages ?? []), ...photoPages])) {
              const m2 = displayFile(f).match(/^(\d{4}-\d{2})/);
              const key2 = m2 ? m2[1] : "";
              groups.set(key2, [...(groups.get(key2) ?? []), f]);
            }
            return [...groups.entries()]
              .sort((a, b) =>
                a[0] === "" ? 1 : b[0] === "" ? -1 : a[0] < b[0] ? 1 : -1,
              )
              .map(([month, files]) => (
                <div key={month || "loose"} className="archive-month">
                  <em>
                    {month || t("notes.archive.loose")}
                    <small>{counted(t, files.length, "archive.pages")}</small>
                  </em>
                  {files
                    .sort((a, b) => (displayFile(a) < displayFile(b) ? 1 : -1))
                    .map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          setArchiveOpen(false);
                          setBookOpen(true); // found it — NOW the book opens
                          void openNote(f);
                        }}
                      >
                        <span className="archive-day">
                          <span>{prettyName(f, lang)}</span>
                          {(words?.get(f) ?? 0) > 0 && <small>{counted(t, words!.get(f)!, "archive.words")}</small>}
                        </span>
                        {leads?.get(f) && <span className="archive-lead">{leads.get(f)}</span>}
                      </button>
                    ))}
                </div>
              ));
          })()}
          <p className="archive-note">
            {t(nativeAvailable() ? "notes.sealed.native" : "notes.sealed")}
          </p>
          </div>
        </div>
        </>
      )}
      {view === "edit" && (!notebookSkin || bookOpen) && (
        <div className={"notes-editor size-" + textSize}>
          {notebookSkin && (
            <BookArt
              pet={pet}
              tabs={Math.min(5, 1 + (tabs ?? recent ?? []).length)}
              current={1 + (tabs ? tabs.findIndex((tab) => tab.current) : (recent ?? []).indexOf(activeFile ?? "")) || -1}
            />
          )}
          <button
            type="button"
            className="book-close"
            onClick={() => {
              if (notebookSkin && bookOpen && view === "edit") void handlePutAway();
              else handleClose();
            }}
            aria-label={t("common.close")}
          >
            ×
          </button>
          {(notebookSkin || (recent && recent.length > 1)) && (
            <div className="notes-tabs-row">
            <div className="notes-recent" aria-label={t("notes.recent.aria")}>
              {notebookSkin && (
                <button
                  type="button"
                  className={"tab-plus" + (full ? " full" : "")}
                  disabled={lockAll}
                  onClick={newPage}
                  aria-label={t("notes.newpage")}
                  title={t("notes.newpage")}
                >
                  +
                </button>
              )}
              {tabs?.map((tab) => (
                <button
                  key={tab.file ?? "new"}
                  type="button"
                  className={(tab.current ? "current" : "") + (tab.label.length > 3 ? " long" : "")}
                  // today's tab is there before today's page is; a later page of today's may have only a photo
                  onClick={() => {
                    if (tab.file && (tab.current || pages?.includes(tab.file) || tab.file !== `${today} Today.md`)) void openNote(tab.file);
                    else if (!tab.current) void openTonight();
                  }}
                  title={tab.file ? prettyName(tab.file, lang) : t("notes.today")}
                >
                  {tab.label}
                </button>
              ))}
              {(tabs ? [] : (recent ?? [])).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={f === activeFile ? "current" : ""}
                  onClick={() => void openNote(f)}
                  title={prettyName(f, lang)}
                >
                  {prettyName(f, lang)}
                </button>
              ))}
            </div>
              {!notebookSkin && (pages?.length ?? 0) > 0 && (
                <span className="archive-anchor">
                  <button
                    type="button"
                    className="notes-archive-btn"
                    onClick={() => setArchiveOpen((v) => !v)}
                    aria-label={t("notes.archive")}
                    title={t("notes.archive")}
                  >
                    <PixelIcon rows={ARCHIVE_PX} dot={1} pal={STAR_PAL} />
                  </button>
                  {archiveOpen && (
                    <div className="notes-archive" role="dialog" aria-label={t("notes.archive")}>
              {(() => {
                const groups = new Map<string, string[]>();
                for (const f of pages ?? []) {
                  const m = displayFile(f).match(/^(\d{4}-\d{2})/);
                  const key2 = m ? m[1] : "…";
                  groups.set(key2, [...(groups.get(key2) ?? []), f]);
                }
                return [...groups.entries()]
                  .sort((a, b) => (a[0] < b[0] ? 1 : -1))
                  .map(([month, files]) => (
                    <div key={month} className="archive-month">
                      <em>{month}</em>
                      {files
                        .sort((a, b) => (displayFile(a) < displayFile(b) ? 1 : -1))
                        .map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => {
                              setArchiveOpen(false);
                              void openNote(f);
                            }}
                          >
                            {prettyName(f, lang)}
                          </button>
                        ))}
                    </div>
                  ));
              })()}
                    </div>
                  )}
                </span>
              )}
            </div>
          )}
          <div className="book">
          <div className="book-page-left">
          <div className="notes-editor-bar">
            <div role="status" className="page-tip">
              {tip && <span key={tip.n}>{tip.text}</span>}
            </div>
            <strong>
              {notebookSkin && nth > 1
                ? `${prettyName(activeFile ?? `${today} Today.md`, lang).replace(/ · .*$/, "")} · ${t("notes.pageno").replace("{n}", String(nth))}`
                : filling && activeFile
                  ? `${t("notes.fill")} ${activeFile.slice(5, 10).split("-").map(Number).join("/")}`
                  : activeFile
                    ? prettyName(activeFile, lang)
                    : t("notes.today")}
            </strong>
            <span className="bar-side">
              <em>
                {(() => {
                  if (written <= 0) return t("notes.blank");
                  const w = written;
                  // the exact price of the next floor, spelled out
                  const { need } = floor;
                  return [
                    `${w}${t("notes.wordunit")}`,
                    need > 0 && !sealed ? `${t("notes.floor.pre")}${counted(t, need, "notes.floor.post")}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ");
                })()}
              </em>
              {connected && activeFile && canObsidian && (
                <button
                  type="button"
                  className="bar-obsidian"
                  onClick={() => {
                    void clientRef.current?.openInObsidian?.(activeFile).catch(() => {});
                    // the REST call opens the note; the protocol brings
                    // Obsidian itself to the front (macOS won't focus an
                    // app for a background request)
                    window.setTimeout(() => {
                      window.location.href = "obsidian://open";
                    }, 150);
                  }}
                  aria-label={t("notes.openinobsidian")}
                  title={t("notes.openinobsidian")}
                >
                  ↗
                </button>
              )}
            </span>
          </div>
          {/* a tool works on the words being written: pressing one leaves the
              caret, and the phone's keyboard, where they are */}
          <div
            className={"notes-tools" + (lockAll ? " tools-locked" : "")}
            aria-label="Formatting"
            onMouseDown={(e) => e.preventDefault()}
          >
            {/* a past day keeps the one that changes nothing on it */}
            {!past && (
              <>
                <button type="button" onClick={() => pressTool("list")} aria-label={t("notes.tool.list")}>
                  <PixelIcon rows={TOOL_PX.list} dot={1} pal={TOOL_PAL} />
                </button>
                <button type="button" onClick={() => pressTool("todo")} aria-label={t("notes.tool.todo")}>
                  <PixelIcon rows={TOOL_PX.todo} dot={1} pal={TOOL_PAL} />
                </button>
              </>
            )}
            {onPin && (
              <button
                type="button"
                onClick={pin}
                aria-label={t("notes.tool.pin")}
                title={t("notes.tool.pin")}
              >
                <PixelIcon rows={TOOL_PX.pin} dot={1} pal={TOOL_PAL} />
              </button>
            )}
            {!past && (
              <button type="button" onClick={() => pressTool("heading")} aria-label={t("notes.tool.heading")}>
                <PixelIcon rows={TOOL_PX.heading} dot={1} pal={TOOL_PAL} />
              </button>
            )}
            {photoBox && !past && (
              <button
                type="button"
                className="tool-photo"
                disabled={sealed || !photo.free}
                onClick={pickPhoto}
                aria-label={t(photo.busy ? "photo.busy" : photo.here?.is === "there" ? "photo.one" : "photo.add")}
              >
                <PixelIcon rows={TOOL_PX.photo} dot={1} pal={TOOL_PAL} />
              </button>
            )}
            {!past && (
              <button type="button" className="tool-stamp" onClick={openStamps} aria-label={t("notes.tool.stamps")}>
                <PixelIcon rows={TOOL_PX.stamp} dot={1} pal={TOOL_PAL} />
              </button>
            )}
            {/* on a past day: that it is one, or what a marked sentence is for. Otherwise,
                once there is a word, what tonight is worth */}
            <span
              key={picked ?? (past ? `past${nudge}` : "hint")}
              className={"tools-hint" + (past ? " past" + (nudge && !picked ? " nudged" : "") : "")}
            >
              {/* in whole pieces: the last one is left out where the row is too short for it */}
              {(past
                ? [t(picked === "sentence" ? "notes.past.sentence" : picked ? "notes.past.picked" : "notes.past")]
                : photo.busy
                  ? [t("photo.busy")]
                  : written <= 0
                    ? []
                    : [statusLabel, sealed ? "" : `${t(filling ? "notes.fill.pay" : "notes.tonight")}${Math.floor(Math.min(105, wordWatts(written)) + 28)}W`].filter(Boolean)
              ).map((piece, i) => (
                <span key={i}>{i > 0 && <i className="hint-dot"> · </i>}{piece}</span>
              ))}
            </span>
            {/* in the shell there is exactly one place pages can live, so the
                vault button only appears where there is a choice to make —
                or a folder grant to repair */}
            {notebookSkin && (!nativeAvailable() || FOLDER_PICKING_SHIPPED || needsPermission) && (
              <button
                type="button"
                className="page-gear"
                disabled={lockAll}
                onClick={() => setView("setup")}
                aria-label={t("notes.settings.aria")}
                title={t("notes.vault.title")}
              >
                <PixelIcon rows={TOOL_PX.gear} dot={1} pal={TOOL_PAL} />
              </button>
            )}
          </div>
          {/* the same price as a row of windows: one floor's worth, lit so far */}
          <div className="floor-lamps" aria-hidden="true">
            {!sealed && <i style={{ width: `${floor.part * 100}%` }} />}
          </div>
          {backlinks && backlinks.length > 0 && (
            <div className="notes-backlinks">
              <span>{t("notes.backlinks")}</span>
              {backlinks.map((f) => (
                <button key={f} type="button" onClick={() => void openNote(f)}>
                  {f.replace(/\.md$/, "")}
                </button>
              ))}
            </div>
          )}
          {!connected && !isIOS && (
            <em className="page-sealed">
              {t("notes.unsynced")}
              {needsPermission && (
                <button type="button" className="page-regrant" onClick={() => void handleRegrant()}>
                  {t("notes.setup.regrant")}
                </button>
              )}
            </em>
          )}
          {shownError && view === "edit" && <p className="notes-error">{shownError}</p>}
          {!connected && (
            <button
              type="button"
              className="notes-plain notes-connect"
              disabled={lockAll}
              onClick={() => setView("setup")}
            >
              {t("notes.connectcta")}
            </button>
          )}
          </div>
          <div
            className="book-page-right"
            onPointerDown={(e) => {
              pressed.current = { x: e.clientX, y: e.clientY, at: e.timeStamp };
            }}
            onClick={(e) => {
              if (!past || e.metaKey || e.ctrlKey) return;
              // words drawn over or held down on are a selection of the
              // reader's own; only a plain tap marks a sentence
              const from = pressed.current;
              if (from && (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8 || e.timeStamp - from.at > 450)) return;
              if ((e.target as Element).closest("button, a, .cm-photo")) return;
              // two quick taps are the usual way to a word
              if (editorRef.current?.pick(e.clientX, e.clientY, e.detail === 2)) return;
              setTapped((was) => ({ file: activeFile, n: was.file === activeFile ? was.n + 1 : 1 }));
            }}
          >
          {conflict && (
            <div className="notes-conflict" role="alert">
              <span>{t("notes.conflict.message")}</span>
              <span className="conflict-actions">
                <button type="button" onClick={() => store.resolveTheirs()}>
                  {t("notes.conflict.theirs")}
                </button>
                <button type="button" onClick={() => void store.resolveMine()}>
                  {t("notes.conflict.mine")}
                </button>
                <button type="button" onClick={() => void store.resolveBoth()}>
                  {t("notes.conflict.both")}
                </button>
              </span>
            </div>
          )}
          <MarkdownEditor
            lang={lang}
            onStamp={() => onSound?.("stamp")}
            templates={templates}
            size={textSize}
            onOpenTag={onOpenTag}
            onOpenPage={(name) => {
              const file = name.endsWith(".md") ? name : `${name}.md`;
              void openNote(file);
            }}
            value={content}
            readOnly={sealed}
            docVersion={snap.docVersion}
            pages={linkable}
            placeholder={t(
              filling
                ? "notes.editor.placeholder.past"
                : notebookSkin && nth > 1
                  ? "notes.editor.placeholder2"
                  : "notes.editor.placeholder",
            )}
            onChange={(next) => store.edit(next)}
            photo={
              photo.here && photo.here.is !== "none"
                ? photo.here.is === "there"
                  ? { dots: photo.here.dots, label: t("photo.open") }
                  : { dots: null, label: t("photo.bad.read") }
                : null
            }
            onOpenPhoto={() => setViewing(store.getSnapshot().file)}
            onBlur={() => void store.flush()}
            onMark={(kind) => setMarked(past && kind ? { file: activeFile, kind } : null)}
            onReady={(api) => {
              editorRef.current = api;
            }}
          />
          {notebookSkin && <PageTurn trigger={flip.n} />}
          </div>
          </div>
        </div>
      )}
      {open && camera && !sealed && (
        <PageCamera
          title={t("photo.add")}
          day={prettyName(activeFile ?? `${todayStamp()} Today.md`, lang).replace(/ · .*$/, "")}
          look={look}
          pet={pet}
          onUse={(taken) => photo.put(store.claim(), taken)}
          onShot={() => onSound?.("shutter")}
          onClose={closeCamera}
          t={t}
        />
      )}
      {viewOpen && activeFile && (
        <PhotoView
          dots={photo.here?.is === "there" ? photo.here.dots : null}
          title={photoTitle}
          day={prettyName(activeFile, lang).replace(/ · .*$/, "")}
          look={look}
          pet={pet}
          may={lockAll ? "look" : sealed ? "remove" : "change"}
          busy={photo.busy}
          onReplace={pickPhoto}
          onTakeOff={() => void photo.takeOff(activeFile).then(closeView)}
          onRetry={photo.lookAgain}
          onClose={closeView}
          t={t}
        />
      )}
    </aside>
  );
}
