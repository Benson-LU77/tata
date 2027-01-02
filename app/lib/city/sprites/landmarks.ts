/**
 * The later shelf: big things for a city that has been standing a while.
 * Same ASCII dialect as data.ts, same inks, same pixel as everyone else.
 */

/** the tram from its side, from a corner, and end on. `foot` is how far below
 *  the middle of its floor each drawing's last row lies, in drawn pixels */
export const TRAM_VIEWS = {
  side: { name: "tram_side", foot: 4 },
  turn: { name: "tram_turn", foot: 12 },
  end: { name: "tram_end", foot: 14 },
} as const;

const TRAM: Record<string, string[]> = {
  tram_side: [
    "...................................00.........................",
    "..................................0660........................",
    "..................................0660........................",
    "..................................0660........................",
    "..................................0660........................",
    ".................................06660........................",
    "................................065660........................",
    "...........000000000000.........056550........................",
    "....000000099999999999900000000000550000000000000000000000....",
    "...09999999999999999999995999999965695999999999999999999990...",
    "...09996666999999999999665666666656565666669999999966669990...",
    "..0999966669999999999996656666666655656666699999999666699990..",
    ".009999666684848484848466566666666566566666999999996666999900.",
    "09999996666848484848484665666666666565666668484848466669999990",
    "09999996666888888888888665666666666565666668888888866669999990",
    "09999996666885888888888665666666666665666668888885866669999990",
    "09999995555555555555555555555555555555555555555555555559999990",
    "09999999999995999999999995999999999995999999999995999999999990",
    "09999999999995999999999995999999999995999999999995999999999990",
    "09995555555555555555555555555555555555555555555555555555559990",
    "09995555555555555555555555555555555555555555555555555555559990",
    "06699999999999999999999999999999999999999999999999999999999660",
    "06666666666666666663333333333333333333333333666666666666666660",
    "04466666666666666663333773773773773773773333666666666666666440",
    "09944444333333444444444444443333334444444444444433333344444990",
    "09996664377773466666466666443777734666466666466437777346469990",
    "09997774377773477777477777443777734777477777477437777347479990",
    "09997774377773477337477744443777734777437777447437777347479990",
    "09997774377773477337477744443777734777437777447437777347479990",
    "09997774377773477337477744443777734777437777447437777347479990",
    "04497774377773473333477444443777734773433774444437777347479440",
    "07744444377773444444444444443777734444444444444437777344444770",
    "07777777366663777777777777773666637777777777777736666377777770",
    "04477777366663777777777777773666637777777777777736666377777440",
    "05544444388883444444444444443888834444444444444438888344444550",
    "05555555388883555555555555553888835555555555555538888355555550",
    "05555555344443555555555555553444435555555555555534444355555550",
    "04455555344443555555555555553444435555555555555534444355555440",
    "04444444444444444444444444444444444444444444444444444444444440",
    "03344444444444444444444444444444444444444444444444444444444330",
    ".003333333333333333333333333333333333333333333333333333333300.",
    "...00000024994224994200000000000000000000249942249942000000...",
    "........02444422444420..................02444422444420........",
    ".........000000000000....................000000000000.........",
  ],
  tram_turn: [
    "............0000......................................",
    "...........0999900....................................",
    ".........00999999900..................................",
    ".......00999999999990.................................",
    ".....009999999999999900.........000...................",
    "....09996684999999999990......006660..................",
    "..00996666884999999999940...0066640...................",
    ".059995666884889999999449000666440....................",
    "0955599556658884499944446696664540....................",
    "099555999556688848444446665544540.....................",
    "099995559555566888444466656559960.....................",
    "0669995555995566688466656654666400....................",
    "066669995555995566666556666666666900..................",
    "0446666999555999556556666665666546690.................",
    "096436669999555999556666666566654655600...............",
    "09773336669995555555566666665666655666900.............",
    "0977377366669995559995566666566556669999900...........",
    "09773777346633999555999556666556666999999990..........",
    "0977377736443339995555999566566669999999999900........",
    "047737773766443339995555995566666499999999445500......",
    "0444377737776447333999555955556668849999944466990.....",
    "077437773773746447733999555995566688499444666666900...",
    "0777377737737476644733999555599556668844666666649990..",
    "04473667377374777443373399955599955658466666649999940.",
    "05543666343374774447737339999555999556666664499994440.",
    "055538863744347744477734733999555555556665499999444950",
    "055538883777447444477734447339995555995549999944495580",
    "044534483477774444477734644333699955599999994449959990",
    "044444443544777444477734776443669999555999444995999980",
    "033444443555447774477734777664466699955595499599993380",
    ".00334444555554777777734773776446666999554955999337330",
    "...003344455555447767734773777464366669999599993773550",
    ".....0334444555554466634773777474733666999999377335550",
    "......043344445555586637443777474777346686683743555770",
    ".......04433444555588837744777474777344688683355557770",
    "........0024334445548834777444474777344489485559777770",
    "..........04433444444435447774444777344999955577777770",
    "...........0042334444435554777744777344799957799777330",
    ".............00003344435555447777777344799977339773990",
    ".................0034444555554477677344799977333339990",
    "...................03344445555547666344799977333999880",
    "....................0033444555555866374493977399998870",
    "......................00334445555888377444439999888870",
    "........................003444455488347777799988888330",
    "..........................0334444444354777799888883330",
    "...........................003344444355444488888333330",
    "............................02434444355555577833333330",
    ".............................044334444555557333333300.",
    "..............................004233444533533333330...",
    "................................004433443443333300....",
    "..................................04423433433300......",
    "...................................00203333300........",
    ".....................................0.00000..........",
  ],
  tram_end: [
    "..0000000000000000..",
    ".099999999999999990.",
    ".099669999999966990.",
    "09996699999999669990",
    "09996699999999669990",
    "09996699999999669990",
    "09996699999999669990",
    "09996699999999669990",
    "09996644444444669990",
    "09996666666666669990",
    "09996666666666669990",
    "09996664666646669990",
    "09996664666646669990",
    "09996664666646669990",
    "09996664666646669990",
    "09996664666646669990",
    "09996666666666669990",
    "09996664666646669990",
    "09996664666646669990",
    "09995555555555559990",
    "09556666666666665590",
    "09996699999999669990",
    "09996699999999669990",
    "09996699999999669990",
    "09996699999999669990",
    "09996699999999669990",
    "09996644444444669990",
    "09996644444444669990",
    "09996666666666669990",
    "09996666666666669990",
    "09994444444444449990",
    "09999999999999999990",
    "09999999999999999990",
    "09444444444444444490",
    "09444444444444444490",
    "05555555555555555550",
    "08899999999999999880",
    "08883333333333338880",
    "08883777777777738880",
    "05383333333333338350",
    "05355555555555555350",
    "05355555555555555350",
    "05377777777777777350",
    "05377733377777777350",
    "05377733377777777350",
    "05377733377777777350",
    "09933333333333333990",
    "09999999999999999990",
    "08899999999999999880",
    "08788888888888888780",
    "08777888888888877780",
    "03377888888888877330",
    "03333333333333333330",
    "03333333333333333330",
    "03333333333333333330",
    ".003333333333333300.",
    "...00000000000000...",
  ],
};

/** which of its drawings the tram shows a camera at this yaw. It runs along x,
 *  and both its ends are alike, so four of the eight stops are enough */
export function tramSeen(yaw: number): { name: string; mirror: number; foot: number } {
  const eighth = (((Math.round(yaw / (Math.PI / 4)) % 4) + 4) % 4) as 0 | 1 | 2 | 3;
  const v = [TRAM_VIEWS.side, TRAM_VIEWS.turn, TRAM_VIEWS.end, TRAM_VIEWS.turn][eighth];
  return { ...v, mirror: eighth === 3 ? 1 : 0 };
}

/** seconds from one end of its line to the other, and how long it stands there */
export const TRAM_RUN = 17;
export const TRAM_STAND = 6;
/** where along its line the tram is, -1 to 1: it eases out of each end, and
 *  stands there a while with its doors to the shore */
export function tramAt(t: number): number {
  const [RUN, STAND] = [TRAM_RUN, TRAM_STAND];
  const s = t % (2 * (RUN + STAND));
  const back = s >= RUN + STAND;
  const p = Math.min(1, (back ? s - RUN - STAND : s) / RUN);
  const eased = p < 0.15 ? (p * p) / 0.255 : p > 0.85 ? 1 - ((1 - p) * (1 - p)) / 0.255 : (p - 0.075) / 0.85;
  return (back ? -1 : 1) * (eased * 2 - 1);
}

/** how far south of its month the line runs, and how high the wire hangs */
export const TRAM_LINE = 23.4;
export const TRAM_WIRE = 2.36;

/* ---------- fireworks ---------- */

/** a burst is worked out, not drawn: sparks thrown from one point, slowing,
 *  sinking, and going out. Three kinds: a full round one, one that hangs in
 *  long falling threads, and a ring about a bright heart */
export const BURSTS = ["round", "willow", "ring"] as const;
export const BURST_STEPS = 10;
export const BURST_SIZE = 65;

const FADE = "7796584433"; // a spark's inks, from new to nearly gone

function burst(kind: (typeof BURSTS)[number], step: number): string[] {
  const N = BURST_SIZE;
  const mid = (N - 1) / 2;
  const grid = Array.from({ length: N }, () => new Array<string>(N).fill("."));
  const weight = (c: string) => "0123485967".indexOf(c);
  const put = (x: number, y: number, c: string) => {
    const px = Math.round(mid + x);
    const py = Math.round(mid + y);
    if (px < 0 || py < 0 || px >= N || py >= N) return;
    if (grid[py][px] === "." || weight(grid[py][px]) < weight(c)) grid[py][px] = c;
  };
  const age = (step + 1) / BURST_STEPS;
  const reach = (a: number) => 1 - (1 - Math.max(0, a)) ** 2.6;
  const rings: [sparks: number, radius: number, turn: number][] =
    kind === "round" ? [[20, 27, 0], [14, 18, 0.2], [8, 9, 0.1]]
    : kind === "willow" ? [[16, 21, 0.1], [9, 12, 0.3]]
    : [[30, 28, 0], [12, 12, 0.2], [6, 6, 0.4]];
  const sink = kind === "willow" ? 15 : 5;
  const tail = kind === "willow" ? 0.42 : kind === "ring" ? 0.16 : 0.24;
  for (const [sparks, radius, turn] of rings) {
    for (let i = 0; i < sparks; i += 1) {
      const a = ((i + turn) / sparks) * Math.PI * 2;
      const flat = kind === "ring" && radius > 20 ? 0.36 : 1; // the ring lies tilted
      const throwOf = flat < 1 ? radius : radius * (1 - 0.1 * ((i * 7) % 3)); // no two fly quite as far
      const at = (when: number) => {
        const r = throwOf * reach(when);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r * flat;
        return flat === 1 ? [x, y + sink * when * when] : [x * 0.94 - y * 0.35, y * 0.94 + x * 0.35 + sink * when * when];
      };
      // old sparks blink before they go
      if (age > 0.75 && (i * 5 + step * 3) % 4 === 0) continue;
      for (let k = 0; k <= 10; k += 1) {
        const when = age - (k / 10) * tail * Math.min(1, age * 2);
        if (when <= 0) break;
        const [x, y] = at(when);
        const ink = Math.min(FADE.length - 1, Math.floor(age * age * 5.5 + (k / 10) * 5));
        if (k > 3 && (k + i) % 2 === 1 && age > 0.4) continue; // the thread breaks up
        put(x, y, FADE[ink]);
        if (flat < 1 && k === 0 && age < 0.8) put(x + 1, y, FADE[ink]); // the ring reads as a line
      }
    }
  }
  if (step < 3) {
    // the flash itself
    const r = [4, 3, 1][step];
    for (let y = -r; y <= r; y += 1) for (let x = -r; x <= r; x += 1) if (x * x + y * y <= r * r + 1) put(x, y, "7");
  }
  return grid.map((row) => row.join(""));
}

export const burstName = (kind: number, step: number) => `burst_${BURSTS[kind]}_${step}`;

/** the shell on its way up: a bright head and a crumbling tail */
const SHELL: Record<string, string[]> = {
  shell_a: [".7.", "777", ".7.", ".9.", ".6.", ".5.", "8..", ".5.", "..4", ".8.", "4..", "..3"],
  shell_b: [".7.", "777", ".7.", ".6.", ".9.", "..5", ".8.", "5..", ".4.", "..8", ".3.", "4.."],
};

const SHOW_EVERY = 180; // a show every three minutes
const SHOW_FROM = 14; // the first soon after you arrive
const SHELLS = 20;
const GAP = 1.2;
const RISE = 1.1;
const BLOOM = 2;
export const SHOW_SECONDS = SHELLS * GAP + RISE + BLOOM;

/** the show at a moment: which shell each of the launchers has in the air, where
 *  it is aimed, and how far along it is. Null between shows */
export function fireworkAt(launcher: number, launchers: number, t: number):
  { rising: number } & { kind: number; x: number; y: number; step: number } | null {
  const into = (((t - SHOW_FROM) % SHOW_EVERY) + SHOW_EVERY) % SHOW_EVERY;
  if (t < SHOW_FROM || into > SHOW_SECONDS) return null;
  const turn = Math.floor((into / GAP - launcher) / launchers);
  const shell = turn * launchers + launcher;
  if (turn < 0 || shell >= SHELLS) return null;
  const age = into - shell * GAP;
  if (age > RISE + BLOOM) return null;
  const show = Math.floor((t - SHOW_FROM) / SHOW_EVERY);
  const roll = (n: number) => {
    const v = Math.sin((show * 31 + shell) * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return {
    kind: Math.floor(roll(1) * BURSTS.length),
    x: (launcher - (launchers - 1) / 2) * 2.6 + (roll(2) - 0.5) * 2,
    y: roll(3) * 2,
    rising: Math.min(1, age / RISE),
    step: age < RISE ? -1 : Math.min(BURST_STEPS - 1, Math.floor(((age - RISE) / BLOOM) * BURST_STEPS)),
  };
}

/** is there a show on, shells still going up or sparks still coming down */
export const fireworksOn = (t: number) => t >= SHOW_FROM && (t - SHOW_FROM) % SHOW_EVERY <= SHOW_SECONDS;

/* ---------- where you fit in ---------- */

/** the tram's line along a month's shore: its middle, and how far either way
 *  the car goes */
export const tramLine = (block: { x: number; z: number }) => ({ mid: block.x + 10.5, z: block.z + TRAM_LINE, reach: 9.8 });

/** a place on one of these drawings, for somebody drawn separately: so far from
 *  the thing's middle on the ground, so many drawn pixels up */
export type Perch = { x: number; z: number; up: number; /** in the street: so far this side of it */ out?: number; /** and so much nearer than it looks: see `clearOfBench` */ pull?: number };

/** the same place on the screen once the camera has gone round by this much */
export const turned = <P extends { x: number; z: number }>(p: P, by: number): P => ({
  ...p, x: p.x * Math.cos(by) + p.z * Math.sin(by), z: p.z * Math.cos(by) - p.x * Math.sin(by),
});

/** out of the roof of the tram, clear of the pantograph: a face in one of its
 *  windows is too small to find. You are at one end, your cat at the other */
export function tramRoof(yaw: number, pet = false): Perch {
  const eighth = ((Math.round(yaw / (Math.PI / 4)) % 4) + 4) % 4;
  // the corner drawing is mirrored on the other side, and its pantograph too
  return { x: (eighth === 3 ? 1 : -1) * (pet ? -1.05 : 0.75), z: 0, up: 29 };
}

export const LANDMARKS_PX: Record<string, string[]> = {
  ...TRAM,
  ...SHELL,
  ...Object.fromEntries(
    BURSTS.flatMap((kind, k) => Array.from({ length: BURST_STEPS }, (_, s) => [burstName(k, s), burst(kind, s)])),
  ),
};
