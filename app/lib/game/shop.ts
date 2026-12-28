/**
 * The night depot — everything is earned with Watts, nothing costs money.
 * Bought things only ever change how the city looks or who lives there,
 * never what it records. Amber is not for sale and never will be.
 */

export type ShopItem = {
  id: string;
  name: string;
  line: string;
  cost: number;
  kind: "creature" | "decor" | "skin" | "weather";
  /** hidden until the skyline reaches this level */
  minLevel?: number;
  /** on the daily shelf only — three a day, 24h, then they rotate */
  daily?: boolean;
  /** can be re-homed to a free day of the calendar */
  movable?: boolean;
};

export const CATALOG: ShopItem[] = [
  { id: "cats", name: "Cats", line: "Four more cats on the streets.", cost: 80, kind: "creature" },
  { id: "birds", name: "Little ships", line: "Six more little ships in the sky.", cost: 100, kind: "creature" },
  { id: "dog", name: "Dog", line: "A dog that walks the streets.", cost: 120, kind: "creature" },
  { id: "lamps", name: "Street lamps", line: "A lamp on every corner.", cost: 120, kind: "decor" },
  { id: "trees", name: "Trees", line: "A few trees between the buildings.", cost: 100, kind: "decor" },
  { id: "fountain", name: "Fountain", line: "A small plaza with running water.", cost: 180, kind: "decor", movable: true },
  { id: "chalk", name: "Lighter city", line: "Makes every building a little lighter.", cost: 200, kind: "skin" },
  { id: "ink", name: "Darker city", line: "Makes every building a little darker.", cost: 200, kind: "skin" },
  { id: "harbor", name: "Harbor", line: "A dock at the edge of the island.", cost: 340, kind: "decor", minLevel: 3 },
  { id: "viaduct", name: "Elevated road", line: "A high road with cars on it.", cost: 600, kind: "decor", minLevel: 6 },
  { id: "observatory", name: "Observatory", line: "Tap it to go and see the stars.", cost: 1100, kind: "decor", minLevel: 10, movable: true },
  { id: "sister", name: "Distant planet", line: "Another planet in the night sky.", cost: 260, kind: "decor" },
  { id: "comet", name: "Comet", line: "It crosses the sky every few minutes.", cost: 240, kind: "decor" },
  { id: "rain", name: "Rain", line: "Light rain over the city.", cost: 120, kind: "weather" },
  { id: "snow", name: "Snow", line: "Snow falls and settles on the roofs.", cost: 150, kind: "weather" },
  { id: "fog", name: "Fog", line: "The far buildings fade into the fog.", cost: 120, kind: "weather" },
  { id: "balloon", name: "Hot-air balloon", line: "Tap it for a ride over the roofs.", cost: 300, kind: "decor", minLevel: 2 },
  { id: "windmill", name: "Windmill", line: "A big mill with turning sails.", cost: 420, kind: "decor", minLevel: 4, movable: true },
  { id: "ferris", name: "Ferris wheel", line: "Tap it to go up and round.", cost: 900, kind: "decor", minLevel: 8, movable: true },
  { id: "cinema", name: "Open-air cinema", line: "Tap it to sit down and watch.", cost: 480, kind: "decor", minLevel: 3, movable: true },
  { id: "tram", name: "Tram", line: "Tap it to ride along the shore.", cost: 750, kind: "decor", minLevel: 5 },
  { id: "fireworks", name: "Fireworks", line: "Tap them while they burst to go and watch.", cost: 1000, kind: "decor", minLevel: 6 },
  { id: "aurora", name: "Aurora", line: "Tap the sky to stop and watch.", cost: 1300, kind: "decor", minLevel: 7 },
  { id: "carousel", name: "Carousel", line: "Tap it to ride a horse.", cost: 1500, kind: "decor", minLevel: 8, movable: true },
  { id: "rocket", name: "Rocket", line: "Tap it to fly into space.", cost: 1800, kind: "decor", minLevel: 9, movable: true },
  // ---- the daily shelf: street ornaments, three in stock per day ----
  { id: "bench", name: "Bench", line: "Tap it to sit down.", cost: 30, kind: "decor", daily: true },
  { id: "postbox", name: "Postbox", line: "For sending letters.", cost: 35, kind: "decor", daily: true },
  { id: "flowerbed", name: "Flowerbed", line: "A row of small flowers.", cost: 30, kind: "decor", daily: true },
  { id: "catstatue", name: "Cat statue", line: "A cat made of stone.", cost: 45, kind: "decor", daily: true },
  { id: "signpost", name: "Signpost", line: "Two wooden signs that point the way.", cost: 25, kind: "decor", daily: true },
  { id: "telescope", name: "Telescope", line: "For looking at the stars.", cost: 60, kind: "decor", daily: true },
  { id: "stonelantern", name: "Stone lantern", line: "A small lantern made of stone.", cost: 45, kind: "decor", daily: true },
  { id: "waterpump", name: "Hand pump", line: "Push the handle and water comes out.", cost: 40, kind: "decor", daily: true },
  { id: "bicycle", name: "Bicycle", line: "A bicycle with a basket.", cost: 45, kind: "decor", daily: true },
  { id: "milkbox", name: "Milk box", line: "Three bottles of milk.", cost: 25, kind: "decor", daily: true },
  { id: "umbrellastand", name: "Umbrella stand", line: "Take one when it rains.", cost: 30, kind: "decor", daily: true },
  { id: "newsbox", name: "Newspaper box", line: "It sells the daily paper.", cost: 40, kind: "decor", daily: true },
  { id: "pigeonperch", name: "Bird feeder", line: "Leave some seed and birds will come.", cost: 40, kind: "decor", daily: true },
  { id: "weathervane", name: "Weathervane", line: "It points where the wind blows.", cost: 45, kind: "decor", daily: true },
  { id: "hydrant", name: "Fire hydrant", line: "A fire hydrant by the road.", cost: 30, kind: "decor", daily: true },
  { id: "gramophone", name: "Gramophone", line: "An old machine that plays records.", cost: 60, kind: "decor", daily: true },
  { id: "phonebooth", name: "Phone booth", line: "You can make a call here.", cost: 55, kind: "decor", daily: true },
  { id: "vending", name: "Drinks machine", line: "Cold drinks at any hour.", cost: 55, kind: "decor", daily: true },
  { id: "busstop", name: "Bus stop", line: "With a seat for the wait.", cost: 40, kind: "decor", daily: true },
  { id: "swing", name: "Swings", line: "A swing set with two seats.", cost: 65, kind: "decor", daily: true },
  { id: "slide", name: "Slide", line: "A slide from a small park.", cost: 65, kind: "decor", daily: true },
  { id: "snowman", name: "Snowman", line: "He wears a hat and never melts.", cost: 35, kind: "decor", daily: true },
  { id: "tent", name: "Tent", line: "A camping tent with a small fire.", cost: 60, kind: "decor", daily: true },
  { id: "bookbox", name: "Street library", line: "Take a book, leave a book.", cost: 45, kind: "decor", daily: true },
  { id: "well", name: "Well", line: "With a roof and a bucket.", cost: 55, kind: "decor", daily: true },
  { id: "foodcart", name: "Food cart", line: "A street stall with an awning.", cost: 80, kind: "decor", daily: true },
  { id: "streetclock", name: "Street clock", line: "A tall clock by the road.", cost: 50, kind: "decor", daily: true },
  { id: "piano", name: "Piano", line: "Out on the street, for anyone to play.", cost: 80, kind: "decor", daily: true },
];

export const DAILY_STOCK = 3;

/** today's shelf — three pieces, turning over at local midnight. Walking the
 *  pool three at a time shows every piece within ten days. */
export function dailyOrnaments(now: number): ShopItem[] {
  const d = new Date(now);
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const pool = CATALOG.filter((i) => i.daily);
  const start = (((day * DAILY_STOCK) % pool.length) + pool.length) % pool.length;
  return Array.from({ length: Math.min(DAILY_STOCK, pool.length) }, (_, i) => pool[(start + i) % pool.length]);
}

/** street pieces and the big standing things can be carried to a new spot */
export const isMovable = (item: ShopItem): boolean => Boolean(item.daily || item.movable);

/** the camera can go and look at it: it stands (or walks, or flies) somewhere,
 *  and is there most of the time. Not the comet, not the fireworks */
export const canVisit = (item: ShopItem, months: number): boolean =>
  (item.kind === "decor" || item.kind === "creature") &&
  item.id !== "comet" && item.id !== "fireworks" && (item.id !== "viaduct" || months > 1);

export type Weather = "none" | "rain" | "snow" | "fog";

import { logDebug } from "../debuglog";
import type { YouLook } from "../city/sprites/compose";
import { DEFAULT_LOOK } from "../city/sprites/compose";
import type { Bonds, Talk } from "./bonds";
import { mergeBonds, mergeTalk } from "./bonds";
import type { Commission, Letter } from "./commissions";
import { mergeCommissions, mergeLetters } from "./commissions";
import { db as sharedDb } from "../drafts";

export type GameState = {
  spent: number;
  owned: string[];
  skin: "base" | "chalk" | "ink";
  weather: Weather;
  /** your figure in the Mirror — one coherent choice, last write wins */
  look: YouLook;
  /** who you know, keyed by stable creature key */
  bonds: Bonds;
  /** highest Watts total ever derived — deleting notes never shrinks the city */
  earnedFloor: number;
  /** public works ordered with Watts, built on real time */
  commissions: Commission[];
  /** letters from caretakers — stored here, never written to the vault */
  letters: Letter[];
  /** owned decor put away in the pocket — not shown, never lost */
  stashed: string[];
  /** landmarks the owner re-homed: id → calendar cell of a month block */
  placedAt: Record<string, { month: string; col: number; row: number }>;
  /** the noticeboard: one sentence, pinned from a note, standing in the city */
  billboard: { text: string; date: string } | null;
  /** what the residents call you — empty means "the one who writes" */
  name: string;
  /** what you call your cat — empty means "your cat" */
  petName: string;
  /** what it has round its neck: "none" is a choice, empty is never asked */
  petWear: string;
  /** short-term conversation state: cooldowns and your last replies */
  talk?: Talk;
  updatedAt: number;
};

export const EMPTY_STATE: GameState = {
  spent: 0,
  owned: [],
  skin: "base",
  weather: "none",
  look: DEFAULT_LOOK,
  bonds: {},
  earnedFloor: 0,
  commissions: [],
  letters: [],
  stashed: [],
  placedAt: {},
  billboard: null,
  name: "",
  petName: "",
  petWear: "",
  updatedAt: 0,
};

/**
 * The showcase save: a lived-in city for the demo — full registry,
 * furnished streets, one public work standing, a sentence on the board.
 * It exists in memory only and is NEVER persisted: the demo may spend,
 * greet and redecorate freely without touching a real save.
 */
/** where the sample city sets its street pieces: metres along the newest
 *  month's south kerb. The gap in the middle is where you and the guide meet. */
export const DEMO_STREET: Record<string, number> = {
  swing: 2.5, bookbox: 6, phonebooth: 9.4, foodcart: 15.4, streetclock: 18.2,
};

export function demoGameState(now: number): GameState {
  const DAY = 86400000;
  const d = (n: number) => {
    const t = new Date(now - n * DAY);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  };
  const bonds: GameState["bonds"] = {};
  // twelve neighbours across every tier: family down to just-met
  [24, 18, 14, 11, 9, 7, 5, 4, 3, 2, 1, 1].forEach((n, i) => {
    bonds[`person:${i}`] = { n, met: d(n + 3), last: d(i % 3) };
  });
  bonds["cat:0"] = { n: 6, met: d(12), last: d(1) };
  bonds["pet:0"] = { n: 34, met: d(40), last: d(0) }; // yours, and it shows
  bonds["dog:0"] = { n: 4, met: d(8), last: d(2) };
  return {
    ...EMPTY_STATE,
    owned: ["cats", "birds", "dog", "lamps", "trees", "fountain", "harbor", "viaduct", "observatory", "sister", "comet", "balloon", "windmill", "ferris", "cinema", "tram", "fireworks", "aurora", "carousel", "rocket", "bookbox", "swing", "phonebooth", "foodcart", "streetclock", "bench", "catstatue", "bicycle", "gramophone", "snowman", "tent", "waterpump", "slide"],
    look: { hat: "hat.tophat", hair: "hair.short", acc: "acc.none", tone: 2 },
    bonds,
    commissions: ["library", "greenhouse", "teahouse", "belltower", "skybridge", "planetarium"].map(
      (id, i) => ({
        id,
        block: [0, 2, 5, 7, 8, 10][i], // one to an island
        placedAt: now - (30 - i * 2) * DAY,
        completedAt: now - (20 - i * 2) * DAY,
        rewardClaimed: true,
      }),
    ),
    billboard: { text: "今晚也有人在寫。", date: d(0) },
    updatedAt: now,
  };
}

/** minimal client surface so this module never imports the network layer */
type VaultClient = {
  read(name: string): Promise<string>;
  /** tata.json only — pages you wrote never travel this way */
  writeOwn(name: string, content: string): Promise<void>;
};

const VAULT_FILE = "tata.json";

/** Nothing beats something: an emptier value never wins a merge. The
 *  whole-record timestamp is too coarse for these — reading a letter on
 *  one device would otherwise erase a name typed on another. */
function keep<T>(newer: T, older: T, weight: (v: T) => number): T {
  return weight(newer) >= weight(older) ? newer : older;
}
/** written or not. How long it is says nothing: weighed by length, a short
 *  name lost to the longer one it had just replaced */
const said = (v: string | null | undefined) => (v?.trim() ? 1 : 0);
const count = (v: unknown[] | null | undefined) => (v ?? []).length;
const keys = (v: object | null | undefined) => Object.keys(v ?? {}).length;

type Placed = GameState["placedAt"];
const sameCell = (a: Placed[string], b: Placed[string]) => a.month === b.month && a.col === b.col && a.row === b.row;

/** set a thing down on a day. Whatever you had put away from there goes back to
 *  a place of its own when it comes out: an empty month, not a missing entry,
 *  because a merge takes the record with more in it */
export function setDown(placedAt: Placed, id: string, cell: Placed[string]): Placed {
  const rest = Object.entries(placedAt)
    .filter(([k]) => k !== id)
    .map(([k, c]) => [k, sameCell(c, cell) ? { month: "", col: 0, row: 0 } : c]);
  return { ...Object.fromEntries(rest), [id]: cell };
}

/** where each thing you moved really stands: two on one day (two devices, or an
 *  older version of the app) leave it to the last one out on the street */
export function settled(placedAt: Placed, stashed: string[]): Placed {
  const all = Object.entries(placedAt).filter(([, c]) => c.month !== "");
  const order = [...all.filter(([k]) => stashed.includes(k)), ...all.filter(([k]) => !stashed.includes(k))];
  return Object.fromEntries(order.filter(([, c], i) => !order.slice(i + 1).some(([, o]) => sameCell(c, o))));
}

function mergeStates(a: GameState, b: GameState): GameState {
  const newer = a.updatedAt >= b.updatedAt ? a : b;
  const older = newer === a ? b : a;
  return {
    spent: Math.max(a.spent, b.spent),
    owned: [...new Set([...a.owned, ...b.owned])],
    skin: newer.skin,
    weather: newer.weather,
    look: newer.look, // an outfit is one decision, not a union of parts
    bonds: mergeBonds(a.bonds, b.bonds),
    earnedFloor: Math.max(a.earnedFloor ?? 0, b.earnedFloor ?? 0),
    commissions: mergeCommissions(a.commissions, b.commissions),
    letters: mergeLetters(a.letters, b.letters),
    stashed: newer.stashed ?? [], // display toggle: the last decision wins
    placedAt: keep(newer.placedAt ?? {}, older.placedAt ?? {}, keys),
    billboard: keep(newer.billboard ?? null, older.billboard ?? null, (v) => said(v?.text)),
    name: keep(newer.name ?? "", older.name ?? "", said),
    petName: keep(newer.petName ?? "", older.petName ?? "", said),
    petWear: keep(newer.petWear ?? "", older.petWear ?? "", said),
    talk: mergeTalk(a.talk, b.talk),
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
}

/**
 * Should this state go to the vault, and as what? Pure so the rule is
 * testable: an unreadable or unparsable tata.json must never be
 * replaced — the save it holds is as irreplaceable as the notes.
 */
export type VaultDecision =
  | { action: "write"; state: GameState }
  | { action: "skip"; why: "unloaded" | "unreadable" | "corrupt" };

export function decideVaultWrite(
  state: GameState,
  remoteRaw: string | null,
  opts: { loaded: boolean; readFailed: boolean },
): VaultDecision {
  // we never loaded the vault copy: writing now would broadcast a blank
  // local state over a good save (cleared browser, Obsidian opened late)
  if (!opts.loaded) return { action: "skip", why: "unloaded" };
  if (opts.readFailed) return { action: "skip", why: "unreadable" };
  if (remoteRaw === null) return { action: "write", state }; // genuinely absent
  let remote: Partial<GameState>;
  try {
    remote = JSON.parse(remoteRaw) as Partial<GameState>;
  } catch {
    return { action: "skip", why: "corrupt" }; // half-written file: leave it
  }
  {
    // ALWAYS fold the remote copy in. Gating the merge on "remote newer"
    // meant it almost never ran — every local action bumps updatedAt, so
    // a second tab or device was silently overwritten wholesale.
    return {
      action: "write",
      state: mergeStates(state, {
        spent: remote.spent ?? 0,
        owned: remote.owned ?? [],
        skin: remote.skin ?? "base",
        weather: remote.weather ?? "none",
        look: remote.look ?? DEFAULT_LOOK,
        bonds: remote.bonds ?? {},
        earnedFloor: remote.earnedFloor ?? 0,
        commissions: remote.commissions ?? [],
        letters: remote.letters ?? [],
        stashed: remote.stashed ?? [],
        placedAt: remote.placedAt ?? {},
        billboard: remote.billboard ?? null,
        name: remote.name ?? "",
        petName: remote.petName ?? "",
        petWear: remote.petWear ?? "",
      talk: remote.talk,
        updatedAt: remote.updatedAt ?? 0,
      }),
    };
  }
}

/** the vault copy has been read (or confirmed absent) at least once */
let vaultLoaded = false;

const KEY = "__game__";

/** share the drafts journal's connection — see the note on db() */
const openDb = () => sharedDb();

async function loadLocalState(): Promise<GameState> {
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains("meta")) return EMPTY_STATE;
    return await new Promise((resolve) => {
      const req = db.transaction("meta", "readonly").objectStore("meta").get(KEY);
      req.onsuccess = () => {
        const raw = req.result as (Partial<GameState> & { file: string }) | undefined;
        resolve(
          raw
            ? {
                spent: raw.spent ?? 0,
                owned: raw.owned ?? [],
                skin: raw.skin ?? "base",
                weather: raw.weather ?? "none",
                look: raw.look ?? DEFAULT_LOOK,
                bonds: raw.bonds ?? {},
                earnedFloor: raw.earnedFloor ?? 0,
                commissions: raw.commissions ?? [],
                letters: raw.letters ?? [],
                stashed: raw.stashed ?? [],
                placedAt: raw.placedAt ?? {},
                billboard: raw.billboard ?? null,
                name: raw.name ?? "",
                petName: raw.petName ?? "",
                petWear: raw.petWear ?? "",
                talk: raw.talk,
                updatedAt: raw.updatedAt ?? 0,
              }
            : EMPTY_STATE,
        );
      };
      req.onerror = () => resolve(EMPTY_STATE);
    });
  } catch {
    return EMPTY_STATE;
  }
}

/**
 * Load, merging the vault copy when a client is given — so a cleared browser
 * (Safari evicts after 7 idle days) never loses what you own.
 */
export async function loadGameState(client?: VaultClient | null): Promise<GameState> {
  const local = await loadLocalState();
  if (!client) return local;
  try {
    const raw = await client.read(VAULT_FILE);
    vaultLoaded = true; // we have seen the vault's copy: writing is safe now
    const remote = JSON.parse(raw) as Partial<GameState>;
    const merged = mergeStates(local, {
      spent: remote.spent ?? 0,
      owned: remote.owned ?? [],
      skin: remote.skin ?? "base",
      weather: remote.weather ?? "none",
      look: remote.look ?? DEFAULT_LOOK,
      bonds: remote.bonds ?? {},
      earnedFloor: remote.earnedFloor ?? 0,
      commissions: remote.commissions ?? [],
      letters: remote.letters ?? [],
      stashed: remote.stashed ?? [],
      placedAt: remote.placedAt ?? {},
      billboard: remote.billboard ?? null,
      name: remote.name ?? "",
      petName: remote.petName ?? "",
      petWear: remote.petWear ?? "",
      talk: remote.talk,
      updatedAt: remote.updatedAt ?? 0,
    });
    void saveGameState(merged); // heal the local copy
    return merged;
  } catch (error) {
    // a real 404 means there is no save to lose; anything else leaves the
    // gate shut so a blank local state cannot broadcast over a good file
    if (error instanceof Error && error.message === "HTTP 404") vaultLoaded = true;
    return local;
  }
}

const BOOT_CACHE_KEY = "tata.game.cache";

/** the last saved state, synchronously — so the first frame already
 *  wears your outfit instead of flashing the default look while
 *  IndexedDB and the vault wake up */
export function cachedGameState(): GameState {
  if (typeof window === "undefined") return EMPTY_STATE;
  try {
    const raw = JSON.parse(window.localStorage.getItem(BOOT_CACHE_KEY) ?? "") as Partial<GameState>;
    return {
      spent: raw.spent ?? 0,
      owned: raw.owned ?? [],
      skin: raw.skin ?? "base",
      weather: raw.weather ?? "none",
      look: raw.look ?? DEFAULT_LOOK,
      bonds: raw.bonds ?? {},
      earnedFloor: raw.earnedFloor ?? 0,
      commissions: raw.commissions ?? [],
      letters: raw.letters ?? [],
      stashed: raw.stashed ?? [],
      placedAt: raw.placedAt ?? {},
      billboard: raw.billboard ?? null,
      name: raw.name ?? "",
      petName: raw.petName ?? "",
      petWear: raw.petWear ?? "",
      talk: raw.talk,
      updatedAt: raw.updatedAt ?? 0,
    };
  } catch {
    return EMPTY_STATE;
  }
}

export async function saveGameState(state: GameState, client?: VaultClient | null): Promise<void> {
  try {
    window.localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(state));
  } catch {
    /* private mode or full disk — the async stores still have it */
  }
  // demo cities are stage sets: they must never write over a real save —
  // demo skips LOADING state, so persisting would clobber it (and inflate
  // the monotonic earnedFloor beyond repair)
  if (typeof location !== "undefined" && new URLSearchParams(location.search).has("demo")) return;
  try {
    const db = await openDb();
    if (db.objectStoreNames.contains("meta")) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction("meta", "readwrite");
        tx.objectStore("meta").put({ file: KEY, ...state });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  } catch (err) {
    logDebug("save", `local: ${String(err).slice(0, 60)}`);
  }
  if (client) {
    let raw: string | null = null;
    let readFailed = false;
    try {
      raw = await client.read(VAULT_FILE);
    } catch (error) {
      if (error instanceof Error && error.message === "HTTP 404") raw = null;
      else readFailed = true;
    }
    const decision = decideVaultWrite(state, raw, { loaded: vaultLoaded, readFailed });
    if (decision.action !== "write") return;
    try {
      await client.writeOwn(VAULT_FILE, JSON.stringify(decision.state));
    } catch (err) {
      logDebug("save", `tata.json: ${String(err).slice(0, 60)}`);
    }
  }
}
