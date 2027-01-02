"use client";

import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import type { CityPlan, Lot } from "../lib/city/plan";
import { FLOOR_H } from "../lib/city/plan";
import { massing, partOf } from "../lib/city/voxel";
import type { VoxBox } from "../lib/city/voxel";
import { PALETTE } from "../lib/city/palette";
import { T_GRASS, T_PATH, T_PLAZA, terrainFor, type Plot, type TerrainMap } from "../lib/city/terrain";
import {
  PIANO_SEAT, STOOL_AT, TOY_CAT, TOY_FOOT, isToy, keyAt, notesAt, slideAt, swingAt, swingName, swingSeat, tuneBeat,
} from "../lib/city/sprites/toys";
import { type Hop, HOP, SINK, grounded, hopAt, hopStep } from "../lib/city/hop";
import { nearer, stepOn, strollSpot, throughGate, treads, type Round as GoRound } from "../lib/city/stroll";
import { type SpriteAtlas, buildAtlas } from "../lib/city/sprites/atlas";
import { DRIPS, LID, wetName } from "../lib/city/sprites/brolly";
import { SPRITES, SPRITE_WORLD_H, TEXEL, spriteHeight } from "../lib/city/sprites/data";
import {
  type Perch, BURSTS, BURST_SIZE, BURST_STEPS, TRAM_VIEWS, TRAM_WIRE,
  burstName, fireworkAt, tramAt, tramLine, tramRoof, tramSeen, turned,
} from "../lib/city/sprites/landmarks";
import {
  CAROUSEL_FRAMES, GANTRY_OFF, STEAM_FRAMES, type Seen,
  carouselSeen, carouselStep, flightFrom, gantrySeen, horseBack, nearestHorse, porthole, riderSeen, rocketAt, rocketSeen, roofSeen, RIDE,
} from "../lib/city/sprites/turning";
import {
  type Outing, type OutingId, type OutingPose, aboard, airborne, balloonDown, carried, goOn, indoors, letDown, headHome, inked, outingFrames, overhead, setOff, setOut, wayTo, YARD_SECONDS,
} from "../lib/city/outing";
import { MOUNT, bellAt, rideTo } from "../lib/city/bicycle";
import { RIDE_FOOT, RIDE_ROWS, SADDLE, headed, onRealBike, rideFrame } from "../lib/city/sprites/bicycle";
import { type Ground, type Room, cellMap, cellUnder, nearestCell, openCells, openingLean, tether } from "../lib/city/moving";
import { AMBER_INK, INK, STONE_INK } from "../lib/city/sprites/ink";
import { composeYou, DEFAULT_LOOK, type YouLook } from "../lib/city/sprites/compose";
import { composeCitizens, CITIZENS } from "../lib/city/npc";
import { approachFocus, approachWalk, FOCUS_VIEW, HERO_SPEED, OVERTURE_MS, MEET_GAP, RISE_SEEN_MS, SWEEP_VIEW, heroAt, overtureShot, phaseToGo, sweepFrom, wonderLook } from "../lib/city/overture";
import {
  BALLOON_DOWN, BENCH_YOU, DOME_FRAMES, METEORS, STAIRS, doorstep, type Glide, balcony, onWalk, balloonBetween, basket, behindBench, benchSeat, cabin, clearOfBench, domeSeen, glideAt, glideTo, meteorAt,
  skyward, wheelSeen,
} from "../lib/city/sprites/aloft";
import { blinks, cityClock } from "../lib/city/clock";
import { covered } from "../lib/city/covered";
import { across, behind, MEET_CLOSE, meetSpot } from "../lib/city/meet";
import { chaseStep, idleChase } from "../lib/city/chase";
import { HALVE_BELOW, baseGrain, grainFor, shownUp, spriteScale } from "../lib/city/grain";
import type { ChaseState } from "../lib/city/chase";
import { type Closeness, type Pet, petPhase, petStep, toysNear } from "../lib/city/pet";
import { capeOf, homeGround, isHome, plotOf, RAIL_STEP, yardAt } from "../lib/city/yard";
import { beforeHouse, homeLawn, homeOf, inDoorway, within } from "../lib/city/home";
import { type HouseState, chimney, drawHouse, smokeSeen } from "../lib/city/sprites/cottage";
import { CINEMA_CROWD, cinemaGlow, SCREEN, cinemaCat, cinemaFrame, cinemaSeat, drawCinema } from "../lib/city/sprites/cinema";
import { type NestArt, NEST_CAT, NEST_SIZE, NEST_WAY, drawNest } from "../lib/city/sprites/nest";
import { type View, CE, SHEET, onSheet } from "../lib/city/sprites/round";
import {
  type Strip, WIDE, cinemaSolid, gantrySolid, houseSolid, nestSolid, painted, rocketSolid, towerSolid, shaped, tramSolid, TRAM_TOP,
} from "../lib/city/sprites/solid";
import { type Play, arrowAt, hollowOf, looks, looksUp, nearestPlay, samePlay, staysDown } from "../lib/city/reach";
import { builtOf, isBuilt } from "../lib/city/sprites/built";
import {
  type Piece, SWING, bikePieces, cabinNow, carouselPieces, domePieces, housePieces, onHorse, onSlide, swingAtLean, swingLean, swingPieces, tramDoors, tramPieces, wheelPieces,
} from "../lib/city/sprites/rides";
import { finerSheet } from "../lib/city/sprites/fine";
import { screenSpot, screenView, screenWay } from "../lib/city/pictures";
import { moonPhase } from "../lib/city/moon";
import { composePet, type PetWear } from "../lib/city/sprites/pet";
import { PET_KEY } from "../lib/game/cat";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z, clockAt, creaturesFor, poseAt, roadFrom, walkFrame } from "../lib/city/residents";
import type { Creature, CreatureExtras } from "../lib/city/residents";
import { CELL } from "../lib/city/plan";
import {
  BACK, STEER_FULL, STRIDE_MS, around, clampBack, clampTilt, inSight, landsDown, lensAt, mapHeading, roomBehind, skyRound, steer, streetHeading, streetTilt, strideSpeed, tipped, twoFingers,
} from "../lib/city/street";
import { type Cam, type Replay, arrived, frameOn, glide, stands } from "../lib/city/replay";
import { rng } from "../lib/city/layout";

/**
 * The 3D city — native pixel pipeline.
 * Everything renders into a low-res target (~270 px tall, NearestFilter),
 * then a palette-quantise + Bayer-dither pass integer-scales it up. The
 * camera is orthographic (perspective breaks pixel stability) and orbits
 * with 45° detents. Amber remains reserved for tonight's building.
 */

const ELEVATION = 0.62; // rad, camera tilt above horizon

function hashBlock(month: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < month.length; i += 1) {
    h ^= month.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

let reducedMotionCache: boolean | null = null;
function prefersReducedMotion(): boolean {
  if (reducedMotionCache === null) {
    reducedMotionCache =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  return reducedMotionCache;
}
/** the sky was composed on a screen this many virtual pixels tall; its
 *  discs and trails keep that size however fine the grid becomes */
const SKY_H = 350;
const INTRO_MS = 1600;
const YAW_DETENT = Math.PI / 4;

/**
 * Zoom detents. The default frames one month block, and there one drawn
 * pixel (TEXEL world units) is one virtual pixel: residents stand on a
 * 24 px canvas. Closer stops land sprites on whole multiples of that.
 */
const VIEW_STOPS = [64, 42.9, 28.6, 21.4, 14.3, 10.7, 7.1];
const VIEW_DEFAULT = VIEW_STOPS[2];
/** a young city is looked at from closer: one house in a wide shot is a dot */
const homeView = (pages: number) => (pages === 0 ? VIEW_STOPS[4] : pages <= 5 ? VIEW_STOPS[3] : VIEW_DEFAULT);
/** how near the camera stands while you write (and where it leaves from) */
const WRITE_VIEW = 15;
/** where the opening sets you down, from the newest month's corner: on its
 *  south kerb, between the phone booth and the food cart */
const OVERTURE_STREET = { x: 12.6, z: 20.4 };
/** crossing a street to somebody: brisk, but with both feet on the ground */
const YOUR_SPEED = 2;
/** the land runs this far out from a month's plots */
const SHORE = 3;
const VIEW_MIN = VIEW_STOPS[VIEW_STOPS.length - 1];

const QUANT_FRAG = `
precision mediump float;
uniform sampler2D uScene;
uniform vec2 uRes;
varying vec2 vUv;

const int STEPS = 8;
uniform vec3 uPal[STEPS];
uniform vec3 uAmber;
uniform vec3 uAmberDim;
uniform vec3 uInk[20]; // hand-drawn inks: 0-9 greys, 10-19 amber
uniform vec3 uStone[10]; // what buildings are made of
uniform float uSkyH;
uniform float uFog;
uniform float uTime;
uniform float uMoon;  // real lunar phase 0..1 (0 = new, 0.5 = full)
uniform float uLevel; // constellations lit, one per level, never dark
uniform float uMode;  // 0 the city, 1 the sky behind it
uniform vec4 uLens;   // picture to screen: scale, then offset
uniform vec2 uGrid;   // keeps the dither nailed to the ground as it slides
uniform vec3 uSky;    // owned sky: x sister planet, y periodic comet, z aurora
uniform float uRain;  // it is raining, and you are under it
uniform vec3 uTurn;   // down in the street it goes round: screens right, screens up, and how many make it whole

float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int m[16];
  m[0]=0; m[1]=8; m[2]=2; m[3]=10;
  m[4]=12; m[5]=4; m[6]=14; m[7]=6;
  m[8]=3; m[9]=11; m[10]=1; m[11]=9;
  m[12]=15; m[13]=7; m[14]=13; m[15]=5;
  int idx = y * 4 + x;
  float v = 0.0;
  for (int i = 0; i < 16; i++) { if (i == idx) v = float(m[i]); }
  return (v + 0.5) / 16.0 - 0.5;
}

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// a smooth row of noise, for curtains
float rays(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash21(vec2(mod(i, 251.0), 3.0)), hash21(vec2(mod(i + 1.0, 251.0), 3.0)), f * f * (3.0 - 2.0 * f));
}

float puff(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + 1.0), u.x), u.y);
}

// one curtain of the northern lights: how bright, this far along and up
float curtain(float x, float y, float n) {
  float hem = 0.6 + n * 0.17 + 0.042 * sin(x * 13.0 + uTime * 0.11 + n * 2.4) + 0.014 * sin(x * 37.0 - uTime * 0.17 + n);
  float up = y - hem;
  float ray = rays(x * 62.0 + uTime * 0.5 + n * 40.0) * 0.6 + rays(x * 19.0 - uTime * 0.22 + n * 9.0) * 0.4;
  float pulse = 0.76 + 0.24 * sin(x * 4.0 - uTime * 0.35 + n * 1.7);
  ray = smoothstep(0.22, 0.78, ray);
  if (up < 0.0) return max(0.0, 1.0 + up / 0.008) * (0.4 + 0.5 * ray) * pulse;
  return min(1.0, exp(-up / 0.014) * (0.45 + 0.35 * ray) + exp(-up / (0.018 + 0.11 * ray)) * (0.12 + 0.8 * ray)) * pulse;
}

float fogBand(float y) { return smoothstep(0.38, 0.6, y) * (1.0 - smoothstep(0.62, 0.88, y)); }

// a place of its own for each constellation: columns and rows of the sky,
// clear of the gas giant, the moon and the name in the corner
vec2 skySlot(int i) {
  if (i == 0) return vec2(1.0, 4.0);
  if (i == 1) return vec2(2.0, 2.0);
  if (i == 2) return vec2(1.0, 3.0);
  if (i == 3) return vec2(0.0, 2.0);
  if (i == 4) return vec2(2.0, 3.0);
  if (i == 5) return vec2(1.0, 2.0);
  if (i == 6) return vec2(2.0, 1.0);
  if (i == 7) return vec2(0.0, 1.0);
  if (i == 8) return vec2(1.0, 1.0);
  if (i == 9) return vec2(2.0, 0.0);
  if (i == 10) return vec2(0.0, 0.0);
  return vec2(1.0, 0.0);
}

void main() {
  vec2 suv = vUv * uLens.xy + uLens.zw; // where on the SCREEN this pixel lands
  vec2 scr = suv;
  vec4 src = uMode > 0.5 ? vec4(0.0, 0.0, 0.0, 1.0) : texture2D(uScene, vUv);
  vec3 c = src.rgb;
  // alpha-tag channel: hand-drawn pixels carry their palette index in
  // alpha ((i+0.5)/32, i 0..9 grey, 10..19 the amber ramp) and skip the
  // whole tone pipeline — no pow remap, no dither, colours land exactly
  if (src.a < 0.94) {
    int ti = int(src.a * 32.0);
    if (ti >= 20) {
      // stone: buildings pick their ink too, but sea fog still takes the
      // far ones and the hour still lifts them
      float lv = float(ti - 20);
      float bandS = fogBand(suv.y);
      lv = mix(lv, max(lv, 5.0), uFog * bandS * 0.85) + uFog * bandS * bayer(floor(vUv * uRes) + uGrid);
      int si = int(clamp(floor(lv + 0.5), 0.0, 9.0));
      vec3 st = uStone[0];
      for (int i = 0; i < 10; i++) { if (i == si) st = uStone[i]; }
      gl_FragColor = vec4(st, 1.0);
      return;
    }
    vec3 outc = uInk[0];
    for (int i = 0; i < 20; i++) { if (i == ti) outc = uInk[i]; }
    gl_FragColor = vec4(outc, 1.0);
    return;
  }
  float warm = c.r - c.b;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  if (warm > 0.08) {
    // amber channel — tonight's light survives quantisation untouched
    gl_FragColor = vec4(mix(uAmberDim, uAmber, clamp(lum * 1.6, 0.0, 1.0)), 1.0);
    return;
  }
  float ink = -1.0; // a stone the sky is drawn in, where it is drawn at all
  if (lum < 0.035) {
    // nothing here but space: left clear, the sky is laid in behind
    if (uMode < 0.5) { gl_FragColor = vec4(0.0); return; }
    // deep space — composed in virtual-pixel space so it stays chunky
    vec2 vp = floor(vUv * uRes);
    float meets = 1.0; // thins out where the sky meets itself, behind you
    if (uTurn.z > 0.5) {
      vp += floor(uTurn.xy * uRes);
      float wide = uTurn.z * uRes.x;
      vp.x = mod(vp.x + (wide - uRes.x) * 0.5, wide) - (wide - uRes.x) * 0.5;
      suv = (vp + 0.5) / uRes;
      meets = smoothstep(0.0, 0.5, (uTurn.z * 0.5 - abs(suv.x - 0.5)));
    }
    vec2 skyRes = uRes * (uSkyH / uRes.y);
    lum = 0.008;

    // the whole field drifts, one pixel at a time — the station turning
    vec2 sp = vp + floor(vec2(uTime * 1.1, uTime * 0.28));

    // the galaxy: a rich diagonal river of dust and stars, flowing
    vec2 gdir = normalize(vec2(0.42, 1.0));
    float gd = abs(dot(suv - vec2(0.5, 0.62), gdir));
    float gband = smoothstep(0.34, 0.0, gd);
    vec2 cell = floor((vp + gdir * uTime * 2.2) / 3.0);
    float gn = hash21(cell) * 0.6 + hash21(cell + 31.0) * 0.4;
    float shimmer = 0.88 + 0.12 * sin(uTime * 0.5 + hash21(cell + 17.0) * 6.283);
    lum += gband * gband * (0.13 + gn * 0.22) * shimmer;

    // stars: a faint under-layer, much denser inside the band;
    // the bright ones twinkle in quantised steps, like they should
    float s = hash21(sp);
    if (s > 0.994) lum = max(lum, 0.08 + 0.1 * hash21(sp + 3.0));
    if (s > 0.9982) {
      float tw = 0.7 + 0.3 * sin(uTime * (0.8 + hash21(sp + 5.0) * 1.6) + hash21(sp + 9.0) * 6.283);
      lum = max(lum, (0.22 + 0.5 * hash21(sp + 7.0)) * tw);
    }
    if (gband > 0.2 && s > 0.972) lum = max(lum, 0.16 + 0.34 * hash21(sp + 13.0));
    if (s > 0.9993 && gband > 0.15) {
      // jewels inside the band, breathing
      lum = 0.85 * (0.8 + 0.2 * sin(uTime * (1.2 + hash21(sp + 4.0)) + hash21(sp + 11.0) * 6.283));
    }

    // a far gas giant, top left — it rotates
    vec2 pd = (suv - vec2(0.16, 0.78)) * skyRes;
    float pdist = length(pd);
    float ring = abs(length(pd / vec2(1.0, 0.42)) - 9.5);
    if (ring < 1.3 && pdist > 4.6) lum = 0.5 - ring * 0.18;
    if (pdist < 5.0) {
      float lat = pd.y / 5.0;
      float halfw = sqrt(max(0.04, 25.0 - pd.y * pd.y));
      float lon = asin(clamp(pd.x / halfw, -1.0, 1.0)) + uTime * 0.22;
      float bands2 = sin(lat * 8.0 + sin(lon * 2.0) * 1.2) * 0.5 + 0.5;
      lum = 0.42 + bands2 * 0.2 - lat * 0.05;
      float spot = cos(lon + 1.4) * cos(lat * 2.6);
      if (spot > 0.82) lum -= 0.2; // the storm, drifting across
      lum -= (pd.x + pd.y) * 0.013; // terminator
    }

    // a shooting star every ~47 s, deterministic
    float cyc = floor(uTime / 47.0);
    float ct = fract(uTime / 47.0) * 47.0;
    if (ct < 0.9) {
      vec2 a = vec2(0.15 + hash21(vec2(cyc, 1.0)) * 0.7, 0.95);
      vec2 dir2 = normalize(vec2(0.55, -1.0));
      vec2 head = a + dir2 * (ct / 0.9) * 0.5;
      vec2 rel = (suv - head) * skyRes;
      float along = dot(rel, -dir2);
      float off = abs(dot(rel, vec2(-dir2.y, dir2.x)));
      if (off < 0.8 && along > 0.0 && along < 7.0) {
        lum = max(lum, 0.8 - along * 0.11);
      }
    }

    // a second, fainter one on the opposite diagonal, out of phase
    float cyc2 = floor((uTime + 14.5) / 29.0);
    float ct2 = mod(uTime + 14.5, 29.0);
    if (ct2 < 0.8) {
      vec2 a2 = vec2(0.9 - hash21(vec2(cyc2, 2.0)) * 0.65, 0.92);
      vec2 dir3 = normalize(vec2(-0.5, -1.0));
      vec2 head2 = a2 + dir3 * (ct2 / 0.8) * 0.42;
      vec2 rel2 = (suv - head2) * skyRes;
      float along2 = dot(rel2, -dir3);
      float off2 = abs(dot(rel2, vec2(-dir3.y, dir3.x)));
      if (off2 < 0.7 && along2 > 0.0 && along2 < 5.5) {
        lum = max(lum, 0.55 - along2 * 0.09);
      }
    }

    // the northern lights: two curtains, a bright hem below and rays that
    // stand up out of it. Drawn in stone, as the moon is: the sky's own tones
    // are too deep to glow. The brighter stars still come through
    if (uSky.z > 0.5) {
      float ax = vp.x / uRes.y;
      float glow = max(curtain(ax, suv.y, 0.0), curtain(ax, suv.y, 1.0) * 0.7) * meets;
      float tone = floor(glow * 11.0 + bayer(vp) * 0.9 + 0.2);
      if (tone > 0.5 && lum < 0.36) ink = min(tone, 7.0);
    }

    // rain clouds, long and ragged, going over. What you have earned shines through
    if (uRain > 0.5) {
      vec2 q = vec2(vp.x / uRes.y + uTime * 0.004, suv.y);
      float n = puff(q * vec2(2.6, 9.0)) * 0.55 + puff(q * vec2(7.0, 21.0) + 31.0) * 0.28 + puff(q * vec2(19.0, 47.0) + 77.0) * 0.17;
      n = n * (uTurn.z > 0.5 ? 0.3 + 0.7 * smoothstep(0.0, 0.7, meets) : 1.0) + bayer(vp) * 0.05;
      float cloud = n > 0.62 ? 3.0 : n > 0.53 ? 2.0 : n > 0.42 ? 1.0 : 0.0;
      if (cloud > 0.5) { lum = 0.0; ink = cloud; } else lum = min(lum, 0.3);
    }

    // constellations: one lights per level and never goes dark —
    // the sky is a record, like everything else here
    for (int ci = 0; ci < 12; ci++) {
      if (float(ci) >= min(uLevel, 12.0)) break;
      float fi = float(ci);
      vec2 cc = (skySlot(ci) + vec2(0.32, 0.4) + vec2(hash21(vec2(fi, 41.0)), hash21(vec2(fi, 87.0))) * vec2(0.36, 0.2))
        * vec2(1.0 / 3.0, 0.1175) + vec2(0.0, 0.36);
      // five stars in a bent line, joined by a dotted thread. Each lands on
      // a whole pixel: one is one, and the first wears a small cross
      float unit = uRes.y / uSkyH;
      float turn = hash21(vec2(fi, 23.0)) * 6.283;
      mat2 rot = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
      vec2 home = floor(cc * uRes);
      vec2 prev = vec2(0.0);
      if (distance(vp, home) > 24.0 * unit) continue;
      for (int si = 0; si < 5; si++) {
        float fs = float(si);
        vec2 leg = vec2((fs - 2.0) * 6.5 + (hash21(vec2(fi * 7.0 + fs, 3.0)) - 0.5) * 3.0,
                        (mod(fs, 2.0) - 0.5) * 7.0 + (hash21(vec2(fs, fi * 11.0 + 5.0)) - 0.5) * 7.0);
        vec2 star = home + floor(rot * leg * unit + 0.5);
        if (si > 0) {
          vec2 ab = star - prev;
          float len = max(length(ab), 1.0);
          float run = clamp(dot(vp - prev, ab) / len, 0.0, len);
          float off5s = distance(vp - prev, ab * (run / len));
          if (off5s < 0.6 && run > 2.0 && run < len - 2.0 && mod(floor(run), 3.0) < 1.0) ink = max(ink, 5.0);
        }
        vec2 dpx = abs(vp - star);
        if (dpx.x + dpx.y < 0.5) ink = 9.0;
        else if (si == 0 && dpx.x + dpx.y < 1.5) ink = max(ink, 7.0);
        prev = star;
      }
    }

    // a bought neighbour: pale banded disc, no ring, minding its own orbit
    if (uSky.x > 0.5) {
      vec2 sd = (suv - vec2(0.60, 0.93)) * skyRes;
      float sdist = length(sd);
      if (sdist < 4.2) {
        float slat = sd.y / 4.2;
        lum = 0.3 + (sin(slat * 9.0 + 1.7) * 0.5 + 0.5) * 0.14 - (sd.x + sd.y) * 0.02;
        if (sdist > 3.2) lum *= 0.8;
      }
    }

    // a bought comet: every 3.5 minutes it keeps its appointment
    if (uSky.y > 0.5) {
      float cyc3 = floor(uTime / 210.0);
      float ct3 = mod(uTime, 210.0);
      if (ct3 < 7.0) {
        float cp = ct3 / 7.0;
        vec2 a3 = vec2(-0.05, 0.55 + hash21(vec2(cyc3, 9.0)) * 0.35);
        vec2 pos3 = mix(a3, vec2(1.05, a3.y + 0.25), cp);
        pos3.y += sin(cp * 3.14159) * 0.06;
        vec2 rel3 = (suv - pos3) * skyRes;
        vec2 tdir = normalize(vec2(1.0, 0.22));
        float along3 = dot(rel3, -tdir);
        float off5 = abs(dot(rel3, vec2(-tdir.y, tdir.x)));
        if (length(rel3) < 1.6) lum = max(lum, 0.95);
        else if (along3 > 0.0 && along3 < 14.0 && off5 < 0.9 + along3 * 0.12) {
          lum = max(lum, 0.55 * (1.0 - along3 / 14.0) * (0.6 + 0.4 * hash21(floor(rel3) + cyc3)));
        }
      }
    }

    // the moon, in tonight's real phase — drawn last, it owns its pixels
    {
      // drawn, not sprinkled: a clean disc, the seas where the real ones lie,
      // one bright crater, and a shaded limb
      float R = floor(6.6 * uRes.y / uSkyH) + 0.5;
      vec2 m = (vp - floor(vec2(0.84, 0.84) * uRes)) / R;
      float md = length(m);
      if (md < 1.0) {
        float sq = sqrt(max(0.0, 1.0 - m.y * m.y));
        float term = cos(6.28318 * uMoon) * sq;
        bool litp = uMoon < 0.5 ? m.x >= term : m.x <= -term;
        bool sea = length((m - vec2(-0.3, 0.34)) / vec2(0.36, 0.3)) < 1.0
          || length((m - vec2(0.3, 0.26)) / vec2(0.24, 0.26)) < 1.0
          || length((m - vec2(0.42, -0.08)) / vec2(0.2, 0.24)) < 1.0
          || length((m - vec2(-0.5, -0.14)) / vec2(0.2, 0.34)) < 1.0;
        bool crater = length(m - vec2(-0.05, -0.62)) < 0.13;
        // earthshine: the dark side stays findable on any night
        if (litp) ink = crater ? 9.0 : (sea || (md > 0.86 && m.x - m.y > 0.5) ? 7.0 : 8.0);
        else ink = md > 0.86 ? 4.0 : (sea ? 2.0 : 3.0);
      }
    }
  }
  float d = bayer(floor(vUv * uRes) + uGrid) * (1.0 / float(STEPS));
  float t = clamp(pow(lum, 0.6) + d, 0.0, 0.999);
  int idx = int(t * float(STEPS));
  vec3 outc = uPal[0];
  for (int i = 0; i < STEPS; i++) { if (i == idx) outc = uPal[i]; }
  if (ink > -0.5) {
    for (int i = 0; i < 10; i++) { if (i == int(ink + 0.5)) outc = uStone[i]; }
  }
  if (uFog > 0.0) {
    // sea fog lies over sky and water alike: the very stones the city's fog
    // is made of, or the bank ends in a hard line where the sea does
    float lf = 5.0 * fogBand(scr.y) * 0.85 + fogBand(scr.y) * bayer(floor(vUv * uRes) + uGrid);
    int fi2 = int(clamp(floor(lf + 0.5), 0.0, 9.0));
    vec3 fs2 = uStone[0];
    for (int i = 0; i < 10; i++) { if (i == fi2) fs2 = uStone[i]; }
    outc = max(outc, fs2);
  }
  gl_FragColor = vec4(outc, 1.0);
}
`;

/**
 * The last step: lay the city over the sky, at whole device pixels when the
 * camera rests and between them when it moves. The pictures are drawn on a
 * pixel grid that never leaves the ground; only this step slides and scales,
 * so a pan is smooth and a push in does not redraw every edge on the way.
 */
const LENS_FRAG = `
precision highp float;
uniform sampler2D uCity;
uniform sampler2D uSkyTex;
uniform vec2 uCityRes;
uniform vec2 uSkyRes;
uniform vec2 uOut;     // device pixels
uniform vec2 uCentre;  // the city pixel at the middle of the screen
uniform float uScale;  // device pixels to a city pixel
uniform float uUnit;   // device pixels to a sky pixel
varying vec2 vUv;
void main() {
  vec2 at = vUv * uOut;
  vec2 t = uCentre + (at - uOut * 0.5) / uScale - 0.5;
  // hard-edged pixels, blended only across the one device pixel they share
  vec2 f = clamp((fract(t) - 0.5) * max(uScale, 1.0) + 0.5, 0.0, 1.0);
  vec4 c = texture2D(uCity, (floor(t) + f + 0.5) / uCityRes);
  vec3 sky = texture2D(uSkyTex, (floor(at / uUnit) + 0.5) / uSkyRes).rgb;
  gl_FragColor = vec4(c.rgb + sky * (1.0 - c.a), 1.0);
}
`;

/**
 * Down in the street things get between the lens and you. Whatever does is
 * drawn thinner and thinner, a dot at a time. `uYou`: where you are on the
 * screen, how far off, and how much of this there is (none, on the map).
 */
const SEE_PAST = `
uniform vec4 uYou;
uniform vec3 uGlass; // the picture, in drawn pixels, and how much of uYou.z what you ride has been let off
/** how much this is over you on the screen, as big as you are however far off */
float overYou(vec2 to, float lens) {
  return 1.0 - smoothstep(0.7, 1.0, length(to * (uYou.z + uGlass.z) / lens * vec2(1.3, 1.05)));
}
float woven(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  vec2 a = mod(q, 2.0);
  vec2 b = floor(q / 2.0);
  // the same weave as everywhere else, worked out instead of looked up
  float lo = a.x == a.y ? a.x * 1.0 : (a.x > a.y ? 2.0 : 3.0);
  float hi = b.x == b.y ? b.x * 1.0 : (b.x > b.y ? 2.0 : 3.0);
  return (lo * 4.0 + hi + 0.5) / 16.0;
}
`;

const BUILDING_VERT = `
attribute vec3 aTint;   // instance tone multiplier (or amber flag in .r>1)
attribute vec3 aInfo;   // x: lit 0..1, y: rand, z: which part of a building
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vLocal;    // position on this box, world units, base-centred
varying vec3 vSize;
varying vec3 vTint;
varying vec3 vInfo;
varying float vLens;
void main() {
  vLens = projectionMatrix[1][1];
  vNormal = normalize(mat3(instanceMatrix) * normal);
  vec4 w = instanceMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vSize = vec3(instanceMatrix[0][0], instanceMatrix[1][1], instanceMatrix[2][2]);
  vLocal = position * vSize;
  vTint = aTint;
  vInfo = aInfo;
#ifdef MIRROR
  w.y = -w.y; // the same city, hanging under the street
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/**
 * Buildings are drawn, not shaded: every pixel picks one of ten stone inks
 * outright (alpha tag 20-29) and no dither runs over it. The grid is cut
 * for the default zoom at a 45 degree yaw, where 0.375 world units across
 * a wall is four pixels and a storey is six - so a window is a clean 2x3
 * and a sill is one line. Tones are steps on the ramp, not luminance.
 */
const BUILDING_FRAG = `
precision highp float;
${SEE_PAST}varying float vLens;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vTint;
varying vec3 vInfo;
uniform float uFloorH;
uniform float uSkin;
uniform vec2 uGrid; // the picture's place on the ground's pixel grid, mod 4
uniform float uTime;
uniform float uWx;
uniform float uDown; // 1 down in the street

const float COL = 0.375;
const float PXU = 0.0937;  // one pixel across a wall
const float PXV = 0.0813;  // one pixel up a wall

float hash(vec2 p) {
  p = mod(p, 512.0);
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
// is somebody home? every window keeps its own slow clock
float lamp(vec2 cell, float chance) {
  float own = hash(cell + 7.0);
  float epoch = floor(uTime / 70.0 + own * 13.0);
  return step(1.0 - chance, hash(cell + epoch * 3.0));
}

void main() {
#ifdef MIRROR
  if (vInfo.z > 6.5 && vInfo.z < 7.5) discard;
  if (vWorld.y < 0.02) discard;
#endif
  bool st = uDown > 0.5;
  if (uYou.w > 0.0) {
    float off = 1.0 / gl_FragCoord.w;
    vec2 to = (gl_FragCoord.xy / uGlass.xy * 2.0 - 1.0 - uYou.xy) * vec2(uGlass.x / uGlass.y, 1.0);
    float hole = 1.0 - smoothstep(0.2, 0.34, length(to * vec2(1.25, 0.8)));
    hole = off < uYou.z - 0.7 ? hole : 0.0;
    // the tram's wire, when the lens goes right by it
    if (min(vSize.y, vSize.z) < 0.13 && vWorld.y > 1.8) {
      hole = max(hole, 1.0 - smoothstep(3.2, 5.6, off));
      // or is over your face up on the roof
      hole = max(hole, step(2.9, uGlass.z) * overYou(to, vLens) * smoothstep(-0.45, -0.25, uYou.z + uGlass.z - off));
    }
    if (woven(gl_FragCoord.xy) < hole * uYou.w) discard;
  }
  vec3 n = abs(vNormal);
  bool top = n.y > 0.5;
  bool side = !top && n.x > n.z;
  float part = floor(vInfo.z + 0.5); // 0 wall 1 street floor 2 trim 3 tank 4 lantern 5 lit panel 6 cornice 7 lamplight 8 small house
  float rnd = vInfo.y;
  bool amber = vTint.r > 1.9;

  float adj = amber ? 1.0 : log2(max(vTint.r, 0.05) / 0.845) * 4.0;
  adj += log2(uSkin) * 3.2;
  float L = top ? 6.0 : (side ? 3.0 : 5.0);
  float glow = -1.0; // a lit pixel ignores the wall's own tone

  if (part > 6.5 && part < 7.5) {
    // what a street lamp does to the ground: a pool, thinning at its rim
    if (!top) discard;
    float r = length(vLocal.xz) / (vSize.x * 0.5);
    float weave = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) + uGrid.x + uGrid.y, 2.0);
    if (r > 1.0 || (r > 0.62 && weave < 0.5)) discard;
    gl_FragColor = vec4(0.0, 0.0, 0.0, (20.0 + (r < 0.34 ? 6.0 : 5.0) + 0.5) / 32.0);
    return;
  }

  if (top) {
    float ex = vSize.x * 0.5 - abs(vLocal.x);
    float ez = vSize.z * 0.5 - abs(vLocal.z);
    float e = min(ex, ez);
    if ((part < 0.5 || (part > 5.5 && part < 6.5)) && min(vSize.x, vSize.z) > 0.6) {
      // parapet, its shadow, then the roof itself
      if (e < 0.085) L = 7.0;
      else if (e < 0.19) L = 4.0;
      else {
        float kind = floor(fract(rnd * 5.17) * 3.0);
        vec2 g = vLocal.xz + vSize.xz * 0.5;
        if (kind < 0.5) { if (fract(g.x / COL) < 0.2) L = 5.0; }
        else if (kind < 1.5) { if (hash(floor(g / 0.13) + rnd * 60.0) > 0.9) L = 5.0; }
        else {
          // someone gardens up there
          float leaf = hash(floor(g / 0.12) + rnd * 90.0);
          L = leaf > 0.7 ? 5.0 : (leaf > 0.3 ? 4.0 : 3.0);
        }
      }
    } else if ((part > 0.5 && part < 1.5) || part > 7.5) L = 6.0;
    else {
      L = 6.4;
      // a broad lid (hall, dock, deck) is laid in planks, with a lit rim
      if (min(vSize.x, vSize.z) > 1.2) {
        vec2 g = vLocal.xz + vSize.xz * 0.5;
        float along = vSize.x > vSize.z ? g.x : g.y;
        L = e < 0.085 ? 7.4 : (fract(along / 0.47) < 0.2 ? 5.0 : 6.0);
      }
    }
    if (uWx > 1.5 && uWx < 2.5) L = L < 5.5 ? 7.0 : 8.0; // snow keeps to the roofs
  } else {
    float w = side ? vSize.z : vSize.x;
    float u = (side ? vLocal.z : vLocal.x) + w * 0.5;
    float up = vLocal.y;
    float down = vSize.y - vLocal.y;
    float sideK = side ? 31.0 : 0.0;

    if (part < 0.5) {
      float style = floor(fract(rnd * 7.31) * 5.0);
      float cols = max(1.0, floor((w - 0.12) / COL));
      float c = (u - (w - cols * COL) * 0.5) / COL;
      float ci = floor(c);
      float cf = fract(c);
      bool inside = c >= 0.0 && c < cols && down > 0.2;
      float fi = floor(vWorld.y / uFloorH);
      float f = fract(vWorld.y / uFloorH);
      vec2 cell = vec2(ci + sideK + floor(rnd * 97.0), fi);
      float chance = 0.09 + vInfo.x * 0.3;
      float glass = side ? 1.0 : 2.0;
      float lit = 8.0 + step(0.45, hash(cell + 3.0));

      if (style < 0.5) {
        // plain flats: one window a bay, a pale sill under each
        if (inside && cf > 0.25 && cf < 0.75) {
          if (f > 0.3 && f < 0.8) {
            L = f > 0.64 ? glass : glass + 0.6;
            if (lamp(cell, chance) > 0.5) glow = st && f > 0.64 ? 6.0 : lit;
          } else if (st && f > 0.17 && f <= 0.3) L += 1.6;
          else if (st && f <= 0.17) L -= 1.0;
          else if (!st && f > 0.14 && f <= 0.3) L += 1.0;
        }
      } else if (style < 1.5) {
        // brick: courses, a stone band each storey
        float row = floor(vWorld.y / PXV / 2.0);
        float b = hash(vec2(floor(u / (PXU * 3.0) + mod(row, 2.0) * 0.5), row + rnd * 40.0));
        L -= 0.4;
        if (b > 0.8) L -= 0.8;
        if (f < 0.16) L += 1.6;
        if (inside && cf > 0.25 && cf < 0.75 && f > 0.36 && f < 0.86) {
          L = glass;
          if (lamp(cell, chance) > 0.5) glow = st && f > 0.7 ? 6.0 : lit;
        } else if (st && inside && cf > 0.25 && cf < 0.75 && f > 0.2 && f <= 0.36) L += 1.6;
      } else if (style < 2.5) {
        // glass tower: slim mullions, a slab line per storey, the sky
        // lying across it in one long diagonal
        L = side ? 2.0 : 3.0;
        float slant = fract((u * 0.8 + vWorld.y * 0.42 + rnd * 9.0) * 0.36);
        if (slant < 0.2) L += 1.0;
        else if (slant > 0.27 && slant < 0.33) L += 1.0;
        if (cf < 0.25) L += 1.0;
        if (f < 0.17) L = side ? 3.0 : 5.0;
        else if (inside && cf >= 0.25 && lamp(vec2(floor(ci * 0.5) + sideK + floor(rnd * 97.0), fi), chance * 0.8) > 0.5) glow = 8.0;
      } else if (style < 3.5) {
        // offices: long dark ribbons between concrete, desks still lit
        if (u > 0.16 && w - u > 0.16 && down > 0.2 && f > 0.3 && f < 0.8) {
          L = cf < 0.25 ? glass + 1.0 : glass;
          if (cf >= 0.25 && lamp(cell, chance) > 0.5) glow = st && f > 0.64 ? 6.0 : lit;
        } else if (f > 0.8) L -= 1.0;
        else if (f < 0.16) L += 1.0;
      } else {
        // the old kind: piers running up, tall windows two storeys high
        float f2 = fract(vWorld.y / (uFloorH * 2.0));
        float fi2 = floor(vWorld.y / (uFloorH * 2.0));
        if (cf < 0.25) L += 1.0;
        else if (inside && f2 > 0.16 && f2 < 0.86) {
          bool arch = f2 > 0.78 && (cf < 0.5 || cf >= 0.98);
          bool bar = f2 > 0.46 && f2 < 0.54;
          L = bar || arch ? L - 1.0 : glass;
          if (!bar && !arch && lamp(vec2(cell.x, fi2), chance) > 0.5) glow = lit;
        }
        if (f2 < 0.085) L += 1.0;
      }
      // corner stones, and the shade under the cornice
      if (min(u, w - u) < PXU && glow < 0.0) L = side ? 4.0 : 6.0;
      if (down > 0.12 && down < 0.2) L -= 1.5;
      if (vWorld.y < 0.1) L -= 1.5;
    } else if (part < 1.5) {
      // the street floor: a door, shop windows, an awning or a sign
      float mid = abs(u - w * 0.5);
      bool door = !side && mid < 0.235;
      float shop = floor(fract(rnd * 3.77) * 3.0);
      bool open = fract(rnd * 11.3) > 0.35;
      L = side ? 3.0 : 5.0;
      if (up > 0.46) {
        float k = floor(u / PXU);
        if (shop < 0.5) {
          bool pale = mod(floor(k / 2.0), 2.0) < 0.5;
          L = pale ? (side ? 5.0 : 7.0) : (side ? 2.0 : 3.0);
          if (st && up < 0.53) L = pale ? L - 1.0 : 1.0; // its hem goes in and out
        }
        else if (shop < 1.5) {
          L = side ? 1.0 : 2.0;
          if (!side && up < 0.56 && mid < w * 0.32 && hash(vec2(k, rnd * 200.0)) > 0.42) glow = 8.0;
        } else if (up > 0.54) L += 1.0;
      } else if (door) {
        if (mid > 0.14) L = 6.0;
        else {
          L = 1.0;
          if (up > 0.36) glow = open ? 9.0 : -1.0;
          else if (u - w * 0.5 > 0.04 && up > 0.16 && up < 0.24) L = 6.0; // the handle
        }
        if (up < 0.07) L = 6.0; // a step
      } else if (up > 0.13 && up < 0.42 && min(u, w - u) > 0.12) {
        float pane = fract(u / 0.47);
        if (pane > 0.2) {
          L = side ? 1.0 : 2.0;
          float bay = floor(u / 0.47) + sideK;
          if (open && hash(vec2(bay, rnd * 77.0)) > 0.35) {
            glow = up < 0.22 && hash(vec2(floor(u / PXU), rnd * 31.0)) > 0.5 ? 6.0 : 8.0;
          } else if (up > 0.34) L += 1.0;
          if (st && up > 0.34 && glow > 0.0) glow = 6.0; // the shade of what hangs over it
        } else if (st) L = side ? 4.0 : 6.0; // the frame between the panes
      } else if (st && up <= 0.13) L = side ? 1.0 : 2.0; // the panel the window stands on
      // the building's own outline: under snow the paving is the very grey of
      // this wall, and without it the upper floors stood on nothing
      if (glow < 0.0 && !(door && up < 0.07)) {
        if (up < 0.09) L = 1.0;
        else if (min(u, w - u) < PXU) L = side ? 4.0 : 6.0;
      }
    } else if (part > 7.5) {
      // a small house: thirteen pixels of wall, so everything on it is
      // counted from the middle - a door, a window either side, no noise
      float x = u - w * 0.5;
      float row = floor(up / 0.45);
      float v = up - row * 0.45;
      bool room = (row + 1.0) * 0.45 < vSize.y + 0.02;
      float off = side ? 0.24 : (row < 0.5 ? 0.335 : 0.25);
      float wx = abs(abs(x) - w * off);
      float ww = PXU * (!side && row < 0.5 ? 1.1 : 1.5); // clear of the door frame
      L = side ? 3.0 : 5.0;
      if (rnd > 0.6) L -= 0.8; // some are built of darker stone
      if (room && wx < ww && v > 0.17 && v < 0.42) {
        vec2 cell = vec2((x < 0.0 ? 1.0 : 2.0) + sideK + floor(rnd * 97.0), row);
        L = side ? 1.0 : 2.0;
        if (lamp(cell, 0.2 + vInfo.x * 0.3) > 0.5) glow = 8.0 + step(0.45, hash(cell + 3.0));
      } else if (room && wx < ww && v > 0.085 && v <= 0.17) L += 1.6; // the sill
      if (!side && row < 0.5 && abs(x) < PXU * 2.5) {
        // the door: a pale frame, a dark leaf, a step
        L = abs(x) > PXU * 1.5 || up > 0.42 ? 7.0 : 1.0;
        if (up < 0.085) L = 7.0;
        glow = -1.0;
      } else if (glow < 0.0) {
        if (up < 0.085) L = 1.0; // where the wall meets the ground
        else if (min(u, w - u) < PXU) L = side ? 4.0 : 6.0;
        else if (down < 0.09) L -= 1.5; // shade under the eaves
      }
    } else if (part < 2.5 || part > 5.5) {
      if (down < 0.07) L += 1.0;
      if (vWorld.y < 0.08) L -= 1.0;
    } else if (part < 3.5) {
      // staves and hoops
      if (fract(u / (PXU * 2.0)) < 0.5) L -= 1.0;
      if (fract(up / 0.2) < 0.36) L = side ? 2.0 : 3.0;
    } else if (part < 4.5) {
      glow = fract(u / COL) < 0.25 || down < 0.08 || up < 0.08 ? -1.0 : 9.0;
    } else glow = 8.0;
  }

  L = (glow > 0.0 ? glow + min(0.0, adj + 1.2) : (top ? min(L + adj, 8.0) : L + adj));
  float i = clamp(floor(L + 0.5), 0.0, 9.0);
#ifdef MIRROR
  // what the wet has of it: the lights, a good deal dimmer, and hardly the walls
  i = glow > 0.0 ? max(7.0, i - 1.0) : max(2.0, i - 1.0);
#endif
  if (amber) {
    // tonight's building wears the amber ramp, step for step
    float a = 0.0;
    if (i > 0.5) a = 1.0;
    if (i > 2.5) a = 2.0;
    if (i > 4.5) a = 3.0;
    if (i > 5.5) a = 4.0;
    if (i > 6.5) a = 8.0;
    if (i > 7.5) a = 5.0;
    if (i > 8.5) a = 6.0;
    gl_FragColor = vec4(0.0, 0.0, 0.0, (10.0 + a + 0.5) / 32.0);
    return;
  }
  gl_FragColor = vec4(0.0, 0.0, 0.0, (20.0 + i + 0.5) / 32.0);
}
`;

/**
 * The living ground: a terrain map (R8, 2 texels/world) picks the material
 * per patch; the shader draws meadow tone fields, stone slabs, plaza seams
 * and a cliff-shadow coastline. All in luminance — the quantise pass turns
 * the gradients into dithered pixel texture, reference-style.
 */
const GROUND_VERT = `
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const GROUND_FRAG = `
precision highp float;
varying vec3 vWorld;
uniform sampler2D uMap;
uniform sampler2D uOpen; // one texel a day, while you carry something
uniform vec4 uOpenAt;    // its first day, and how many it holds; none: nothing carried
uniform vec2 uMin;
uniform vec2 uInv;
uniform float uWx;   // 0 clear, 1 rain, 2 snow, 3 fog
uniform float uYaw;
uniform float uDown;  // 1 down in the street
uniform float uTime;
uniform float uAurora; // the northern lights are up, and the water has them
uniform vec4 uMat;     // your cat's mat: its middle, and half its size
uniform vec3 uGoal;    // where you are off to: the middle and the size of its ring; none: 0

float hash21(vec2 p) {
  p = mod(p, 512.0);
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// how deep the rain lies here, and from where on it is water
const float BANK = 0.57;
float pool(vec2 p) {
  return vn(p / vec2(1.15, 0.95) + 40.0) * 0.82 + vn(p / 0.42 + 9.0) * 0.18;
}
uniform vec4 uCape;     // your cat's land: its middle, which way the sea is (0: none), where its neck begins
uniform vec2 uCapeSize;
uniform vec3 uPlot;     // and yours, beside it on the same shore: its middle along that, and its size
bool onLand(vec2 p, float mid, vec2 size) {
  float o = (p.x - uCape.x) * uCape.z;
  float dz = p.y - mid;
  if (o < 0.0 && (p.x - uCape.w) * uCape.z >= 0.0 && abs(dz) < 2.0) return true;
  float w = 1.0 + 0.03 * sin(dz * 1.9 + 1.0) + 0.03 * sin(o * 2.3);
  return pow(abs(o / (size.x * w)), 3.2) + pow(abs(dz / (size.y * w)), 3.2) < 1.0;
}
bool onCape(vec2 p) { return onLand(p, uCape.y, uCapeSize) || onLand(p, uPlot.x, uPlot.yz); }
bool byCape(vec2 p) { return uCape.z != 0.0 && abs(p.x - uCape.x) < 4.5 && min(abs(p.y - uCape.y), abs(p.y - uPlot.x)) < 4.5; }
float idAt(vec2 xz) {
  float id = floor(texture2D(uMap, (xz - uMin) * uInv).r * 255.0 + 0.5);
  if (id > 3.5 && byCape(xz)) {
    if (onCape(xz)) return 1.0;
    // where it joins the old shore there is no crack of water left between
    if (id > 4.5 && abs(texture2D(uMap, (xz - vec2(0.5 * uCape.z, 0.0) - uMin) * uInv).r * 255.0 - 1.0) < 0.5) return 1.0;
    return 4.0;
  }
  return id;
}

// offset from a point on the ground, in drawn pixels as the screen sees
// them: small things are planted in the world but drawn upright
vec2 seen(vec2 d) {
  float s = sin(uYaw);
  float c = cos(uYaw);
  return floor(vec2(d.x * c - d.y * s, -(d.x * s + d.y * c) * 0.581) * 15.1 + 0.5);
}
bool at(vec2 q, float x, float y) { return q.x == x && q.y == y; }

void main() {
  vec2 p = vWorld.xz;
  float id = idAt(p);
  if (id < 0.5) discard;
  float L;
  bool snow = uWx > 1.5 && uWx < 2.5;
  bool rain = uWx > 0.5 && uWx < 1.5;
  bool st = uDown > 0.5;
  // in the rain the road stands under water, and more of it seen along it than from above
  float wet = rain && st && id > 1.5 && id < 3.5 ? pool(p) : 0.0;
#ifdef WATER
  if (wet <= BANK) discard;
  L = 1.0; // nothing in it but the night, and then the city over that
  gl_FragColor = vec4(0.0, 0.0, 0.0, (20.0 + L + 0.5) / 32.0);
  return;
#endif

  // what lies a hand's breadth away: kerbs and shorelines live here
  float e1 = idAt(p + vec2(0.1, 0.0));
  float e2 = idAt(p - vec2(0.1, 0.0));
  float e3 = idAt(p + vec2(0.0, 0.1));
  float e4 = idAt(p - vec2(0.0, 0.1));
  float lo = min(min(e1, e2), min(e3, e4));
  float hi = max(max(e1, e2), max(e3, e4));

  if (id < 1.5) {
    // meadow: two quiet greens in drifts, with things growing in them
    float field = vn(p / 4.5) * 0.7 + vn(p / 1.3) * 0.3;
    L = field > 0.5 ? 3.4 : 2.4; // a wet night takes half a step off both
    if (byCape(p) && onCape(p)) L = field > 0.36 ? 4.2 : 3.4; // your cat's lawn is kept
    if (snow) L = field > 0.44 ? 6.0 : 5.0;
    vec2 g = floor(p / 0.85);
    float k = hash21(g + 5.0);
    if (k > 0.36) {
      vec2 q = seen(p - (g + 0.22 + 0.56 * vec2(hash21(g + 11.0), hash21(g + 23.0))) * 0.85);
      float up = snow ? -2.0 : 2.4;
      if (k > 0.72) {
        // a tuft: three blades
        if (at(q, 0.0, 0.0) || at(q, 0.0, 1.0) || at(q, 0.0, 2.0) || at(q, -1.0, 0.0) || at(q, 1.0, 0.0) || at(q, -2.0, 1.0) || at(q, 2.0, 1.0)) L += up;
        if (k > 0.94 && !snow) { // in flower
          if (at(q, 0.0, 3.0)) L = 9.0;
          if (at(q, -1.0, 3.0) || at(q, 1.0, 3.0) || at(q, 0.0, 4.0)) L = 7.0;
        }
      } else if (k > 0.41) {
        if (at(q, 0.0, 0.0) || at(q, 0.0, 1.0) || at(q, 1.0, 0.0)) L += up;
      } else {
        // a stone, and the little shade it throws
        if (q.y == 1.0 && q.x > -1.5 && q.x < 1.5) L = 5.0;
        if (q.y == 0.0 && q.x > -2.5 && q.x < 1.5) L = snow ? 4.0 : 3.0;
        if (q.y == -1.0 && q.x > -1.5 && q.x < 2.5) L = snow ? 5.0 : 0.0;
      }
    }
    if (hi > 2.5 && hi < 3.5) L = snow ? 7.0 : 5.0; // a lawn's kerb
    if (hi > 3.5) L = byCape(p) && onCape(p) ? 7.0 : snow ? 6.0 : 5.0; // sand where the water stops
  } else if (id < 2.5) {
    // street: running-bond paving inside a pale kerb
    float row = floor(p.y / 0.5);
    vec2 slab = vec2(floor(p.x / 1.0 + mod(row, 2.0) * 0.5), row);
    vec2 f = vec2(fract(p.x / 1.0 + mod(row, 2.0) * 0.5), fract(p.y / 0.5));
    float k = hash21(slab + 3.0);
    L = k > (st ? 0.93 : 0.82) ? 5.0 : 4.0;
    if (f.x < 0.07 || f.y < 0.14) L = 3.0;
    else if (k < 0.05 && hash21(floor(p / 0.12)) > 0.6) L = 3.0; // a worn one
    if (snow) L = (f.x < 0.07 || f.y < 0.14) ? 3.0 : 4.0;
    if (rain && !st) {
      float pd = vn(p / 1.4 + 40.0);
      if (pd > 0.74) {
        // standing water holds the sky: paler than the road it lies on, dark
        // under its far bank and bright along the near one
        vec2 away = -vec2(sin(uYaw), cos(uYaw)) * 0.16;
        L = 5.2;
        if (vn((p + away) / 1.4 + 40.0) < 0.74) L = 2.6;
        else if (vn((p - away) / 1.4 + 40.0) < 0.74) L = 7.6;
        vec2 q = seen(p - (floor(p / 0.8) + 0.5) * 0.8);
        if (q.y == 0.0 && abs(q.x) < 2.5 && hash21(floor(p / 0.8) + floor(uTime * 1.5)) > 0.6) L = 7.6;
      }
    }
    if (lo < 1.5 || hi > 2.5) L = 6.0;
    else if (st) {
      // the step of the kerb throws a line of shade on the stones
      vec2 s = vec2(0.2, 0.0);
      float a = min(min(idAt(p + s), idAt(p - s)), min(idAt(p + s.yx), idAt(p - s.yx)));
      float b = max(max(idAt(p + s), idAt(p - s)), max(idAt(p + s.yx), idAt(p - s.yx)));
      if (!snow && (a < 1.5 || b > 2.5)) L = 2.0;
    }
  } else if (id < 3.5) {
    // plaza: one flagstone per half-day, a seam between the days
    vec2 day = fract(p / 3.0);
    vec2 flag = floor(p / 0.75);
    vec2 ff = fract(p / 0.75);
    L = hash21(flag + 9.0) > 0.86 ? 4.0 : 3.0;
    if (ff.x < 0.1 || ff.y < 0.1) L = 2.0;
    if (day.x < 0.03 || day.y < 0.03) L = 4.0;
    if (snow) L = (day.x < 0.03 || day.y < 0.03) ? 3.0 : 5.0;
  } else {
    // night sea between the month-islands: short strokes that come and go
    L = 1.0;
    vec2 g = floor(p / 1.6);
    float k = hash21(g + 61.0);
    vec2 q = seen(p - (g + 0.25 + 0.5 * vec2(k, hash21(g + 71.0))) * 1.6);
    float beat = fract(uTime * 0.09 + k * 5.0);
    if (k > 0.45 && beat < 0.6) {
      if (q.y == 0.0 && q.x > -4.5 && q.x < 2.5) L = 3.0;
      if (q.y == 1.0 && q.x > 0.5 && q.x < 4.5) L = 3.0;
      if (k > 0.94 && q.y == 0.0 && abs(q.x) < 1.5) L = 6.0; // a star, reflected
    }
    if (uAurora > 0.5) {
      // the curtains upside down: a bright wavering hem, rays hanging from it,
      // all of it broken into strokes by the swell
      vec2 w = seen(p);
      float sway = w.y + 24.0 * sin(w.x / 46.0 + uTime * 0.11) + 9.0 * sin(w.x / 17.0 - uTime * 0.17);
      float fold = floor(sway / 128.0);
      float below = (1.0 - fract(sway / 128.0)) * 128.0;
      float ray = vn(vec2(w.x / 5.0 + uTime * 0.35, fold * 7.0)) * 0.6 + vn(vec2(w.x / 19.0 - uTime * 0.15, fold * 3.0 + 50.0)) * 0.4;
      float glow = exp(-below / (12.0 + 58.0 * ray)) * (0.55 + 0.85 * ray) + 0.9 * exp(-(128.0 - below) / 3.0) * ray;
      float row = floor(w.y / 2.0);
      float cut = floor((w.x + hash21(vec2(row, 7.0)) * 9.0) / 5.0);
      float k3 = hash21(vec2(cut, row) + floor(uTime * 1.1 + hash21(vec2(cut, row + 31.0)) * 4.0) * 7.0);
      if (mod(w.y, 2.0) < 0.5 && k3 < glow * 1.5) L = max(L, min(7.0, floor(2.8 + glow * 5.4)));
      else if (k3 < glow * 2.0) L = max(L, floor(1.5 + glow * 3.4));
    }
    if (lo < 3.5) L = 5.0; // foam
    else if (min(min(idAt(p + vec2(0.45, 0.0)), idAt(p - vec2(0.45, 0.0))),
                 min(idAt(p + vec2(0.0, 0.45)), idAt(p - vec2(0.0, 0.45)))) < 3.5) L = 2.0;
  }
  vec2 on = abs(p - uMat.xy);
  if (on.x < uMat.z && on.y < uMat.w) {
    float hem = min(uMat.z - on.x, uMat.w - on.y);
    float stripe = floor((p.y - uMat.y + uMat.w) * 5.0);
    L = hem < 0.06 ? 0.0 : hem < 0.15 ? 8.0 : hem < 0.22 ? 3.0 : mod(stripe, 2.0) > 0.5 ? 6.0 : 4.0;
  }
  if (uOpenAt.z > 0.5 && id < 3.5) {
    // something is in your hand: the days with room for it light up
    vec2 c = floor(p / 3.0) - uOpenAt.xy;
    float room = c.x < 0.0 || c.y < 0.0 || c.x >= uOpenAt.z || c.y >= uOpenAt.w
      ? 0.0 : texture2D(uOpen, (c + 0.5) / uOpenAt.zw).r;
    vec2 f = abs(fract(p / 3.0) - 0.5);
    float edge = max(f.x, f.y);
    if (room > 0.75) L = edge > 0.41 ? 9.0 : 8.0;
    else if (room > 0.25) L = edge > 0.46 ? 3.0 : edge > 0.41 ? 8.0 : 6.0;
    else L = clamp(L - 1.0, 0.0, 4.0); // snow lies as pale as the light does
  }
  if (wet > 0.0) {
    // standing water: the city is under it, upside down, and only a speck of the
    // road comes through
    if (wet > BANK && hash21(floor(p / 0.06)) > 0.03) discard;
    vec2 away = -vec2(sin(uYaw), cos(uYaw)) * 0.07; // pale along the near bank, dark under the far one
    if (pool(p + away) > BANK) L = 6.0;
    else if (pool(p - away) > BANK) L = 1.0;
  }
  if (lo < 0.5) L = 3.0; // the island's own edge, against open space
  if (rain && id < 3.5) L = max(0.0, L - 0.6);
  if (uGoal.z > 0.0 && id < 3.5) {
    // drawn in amber: that is you, or about to be
    float r = length(floor((p - uGoal.xy) * 15.0 + 0.5) / 15.0);
    if (abs(r - uGoal.z) < 0.17) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, (10.0 + (abs(r - uGoal.z) < 0.09 ? 5.0 : 0.0) + 0.5) / 32.0);
      return;
    }
  }
  gl_FragColor = vec4(0.0, 0.0, 0.0, (20.0 + clamp(floor(L + 0.5), 0.0, 9.0) + 0.5) / 32.0);
}
`;

const PART_CODE = { wall: 0, street: 1, trim: 2, tank: 3, lantern: 4, panel: 5, cornice: 6, pool: 7, house: 8 } as const;

type RoundId = "house" | "cinema" | "nest";
type Round = { mesh: THREE.InstancedMesh; tex: THREE.DataTexture; drawn: string; view: View };
/** what is put up in the round when you are down in the street: on the map each
 *  of these is a drawing, and a drawing of a roof is no good from below */
type SolidId = RoundId | "tram" | "carousel" | "rocket" | "gantry" | "observatory";
/** `built` and `drawn`: the shape it has now, and the paint */
type Solid = { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; built: string; drawn: string };

type Handles = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  rt: THREE.WebGLRenderTarget;
  /** what the scene is drawn through: the view plus a margin, on the pixel grid */
  eye: THREE.OrthographicCamera;
  /** and through, on the way down to the street; `walk` is the same lens cut to
   *  the screen, which is the one a finger goes by */
  streetEye: THREE.PerspectiveCamera;
  walk: THREE.PerspectiveCamera;
  /** which one the picture was last taken with */
  down: boolean;
  cityRt: THREE.WebGLRenderTarget;
  skyRt: THREE.WebGLRenderTarget;
  lensScene: THREE.Scene;
  lensMat: THREE.ShaderMaterial;
  quantScene: THREE.Scene;
  quantCam: THREE.OrthographicCamera;
  quantMat: THREE.ShaderMaterial;
  mesh: THREE.InstancedMesh | null;
  buildingMat: THREE.ShaderMaterial | null;
  boxesPerInstance: { lot: Lot; box: VoxBox; leaf?: boolean; lampHead?: boolean; goods?: string }[];
  /** the big things you may pick up, and the spot each one stands on */
  movables: { id: string; x: number; z: number }[];
  /** drawn things that stand still: groves (which sway in gusts), benches,
   *  planters, streak lamps */
  trees: {
    x: number; z: number; name: string; mirror: number;
    /** where it is put in the street, once that is worked out */
    set?: { way: number; rise: number; at: THREE.Matrix4 };
  }[];
  /** where the balloon comes down */
  landing?: { x: number; z: number };
  /** fixed-point animations: fountains, boats, lanterns, bells, dust */
  animSpots: {
    /** something you can go to: which one */
    id?: OutingId;
    /** what it is called at the depot, when that is not its id */
    goods?: string;
    x: number;
    y: number;
    z: number;
    frames: string[];
    pick: (t: number) => number;
    /** things that wander: an offset from the spot, in world units */
    drift?: (t: number) => { x: number; y: number; z: number };
    /** things with sides of their own: the drawing to use, seen from here, and
     *  how far below its middle (drawn pixels) that drawing's last row lies */
    seen?: (yaw: number, t: number) => Seen;
    /** worked out in the round, on a sheet of its own; `way`: where its front is */
    round?: RoundId;
    way?: number;
    /** what stands there instead once you are in the street. `flat`: a second
     *  drawing of something that is whole by then */
    solid?: SolidId;
    flat?: boolean;
  }[];
  spriteMesh: THREE.InstancedMesh | null;
  spriteMat: THREE.ShaderMaterial | null;
  /** what is on the sheet; the fine one is made from it the first time you
   *  come down to the street */
  atlas: SpriteAtlas | null;
  spriteFrames: Record<string, { x: number; y: number; w: number; h: number }>;
  spriteRect: THREE.InstancedBufferAttribute | null;
  spriteParam: THREE.InstancedBufferAttribute | null;
  /** what stays put while the city turns, each on a sheet of its own, and what
   *  is drawn on that by now */
  rounds: Record<RoundId, Round> | null;
  solids: Partial<Record<SolidId, Solid>>;
  /** what is put together out of parts, by its name */
  thick: Record<string, THREE.InstancedMesh>;
  ground: THREE.Mesh | null;
  /** the street in the rain: where water lies, and the city upside down in it */
  water: THREE.Mesh | null;
  waterMat: THREE.ShaderMaterial;
  mirror: THREE.InstancedMesh | null;
  mirrorMat: THREE.ShaderMaterial;
  groundMat: THREE.ShaderMaterial | null;
  creatures: Creature[];
  weatherMesh: THREE.InstancedMesh | null;
  beam: THREE.Mesh | null;
};

/** what the picture on the glass was taken with */
const glassOf = (h: Handles): THREE.Camera => (h.down ? h.walk : h.camera);
/** screen heights to a world unit, at that place in the picture */
const sizeAt = (h: Handles, x: number, y: number, z: number) =>
  h.down
    ? h.walk.projectionMatrix.elements[5] / 2 / Math.max(0.1, -new THREE.Vector3(x, y, z).applyMatrix4(h.walk.matrixWorldInverse).z)
    : 1 / (h.camera.top - h.camera.bottom);

/** down in the street a drawn pixel is this many CSS pixels: everything there is
 *  near you, and what is fine from the map is coarse beside your shoulder */
const STREET_GRAIN = 1.34;
const fineTexture = (atlas: SpriteAtlas) => {
  const tex = new THREE.DataTexture(finerSheet(atlas), atlas.size * 2, atlas.tall * 2, THREE.RedFormat, THREE.UnsignedByteType);
  tex.needsUpdate = true;
  return tex;
};
/** something in the round, its shape and its paint */
const solidShape = (strips: Strip[]): THREE.BufferGeometry => {
  const { position, uv, index } = shaped(strips);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
};
const solidPaint = (strips: Strip[]): THREE.DataTexture => {
  const { data, tall } = painted(strips);
  const tex = new THREE.DataTexture(data, WIDE, tall, THREE.RedFormat, THREE.UnsignedByteType);
  tex.needsUpdate = true;
  return tex;
};
const solidInk = (h: Handles, tex: THREE.Texture, sheer = 0) =>
  new THREE.ShaderMaterial({
    uniforms: { uTex: { value: tex }, uSheer: { value: sheer }, uYou: h.buildingMat!.uniforms.uYou, uGlass: h.buildingMat!.uniforms.uGlass },
    vertexShader: SOLID_VERT,
    fragmentShader: SOLID_FRAG,
    blending: THREE.NoBlending,
  });
/** several of the same */
/** `sheer`: 1 for the big wheel, which would be all over whoever is up in it */
const solidMesh = (h: Handles, strips: Strip[], many: number, sheer: 0 | 1) => {
  const mesh = new THREE.InstancedMesh(solidShape(strips), solidInk(h, solidPaint(strips), sheer), many);
  mesh.frustumCulled = false;
  return mesh;
};
const scrap = (h: Handles, mesh: THREE.Mesh) => {
  h.scene.remove(mesh);
  mesh.geometry.dispose();
  const ink = mesh.material as THREE.ShaderMaterial;
  (ink.uniforms.uTex.value as THREE.Texture).dispose();
  ink.dispose();
  if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
};

/** how many pieces of weather there can be, and how many flakes of it are snow */
const WEATHER_N = 900;
const FLAKES = 480;
/** rain comes in four depths: how long a drop is from the map and in the street
 *  (in pixels), how fast, how pale, how wide in the street, and over how much of it */
const RAIN = [
  { long: 1.5, px: 22, fast: 1.9, pace: 1.2, pale: 0.75, wide: 1.5, room: 9 },
  { long: 1.0, px: 15, fast: 1.5, pace: 1.08, pale: 0.65, wide: 1.2, room: 14 },
  { long: 0.7, px: 10, fast: 1.2, pace: 0.96, pale: 0.55, wide: 1, room: 20 },
  { long: 0.45, px: 6, fast: 1, pace: 0.88, pale: 0.45, wide: 1, room: 30 },
];
/** more of the middle two than of the nearest and the furthest */
const DEPTH = [0, 1, 1, 2, 2, 3];
/** how many places there are for a drop to land, from the map and in the street */
const LANDINGS = [110, 70];

const FOUNTAIN_FRAMES = ["fountain_a", "fountain_b", "fountain_c"];

/** how long a finger rests on something before it comes up, and how far it
 *  may slip meanwhile (CSS pixels) */
const HOLD_MS = 450;
const HOLD_SLIP = 10;
/** how far the street turns under a finger, in radians a CSS pixel */
const LOOK = 0.0048;

/** rain and snow: one flat stone ink each, so a drop is a clean line and a
 *  flake a clean dot instead of a shaded crumb */
const CREATURE_FRAG = `
precision mediump float;
varying vec3 vNormal;
varying vec3 vTint;
void main() {
  gl_FragColor = vec4(0.0, 0.0, 0.0, (20.0 + floor(clamp(vTint.r, 0.0, 0.95) * 10.0) + 0.5) / 32.0);
}
`;

const CREATURE_VERT = `
attribute vec3 aTint;
varying vec3 vNormal;
varying vec3 vTint;
void main() {
  vNormal = normalize(mat3(instanceMatrix) * normal);
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

/**
 * Residents are hand-drawn pixel sprites on camera-facing quads. The
 * vertex shader snaps each quad to the virtual-pixel grid at an integer
 * texel scale, so the art lands exactly as drawn — the sprite-sheet look
 * of the reference pieces, inside a true 3D city. One quad per creature
 * (in the rain, a person and the umbrella over them are one drawing).
 */
const SPRITE_VERT = `
attribute vec4 aRect;   // atlas rect in texels: x, y, w, h
attribute vec3 aParam;  // world height, mirror flag, 1 amber + 2 in front of the city + 4 never thin
varying vec2 vUv2;
varying float vAmber;
uniform vec2 uRes;
uniform float uPxY;      // virtual pixels per world unit (vertical)
uniform vec2 uAtlas;
uniform vec3 uCamOff;    // small shift toward the camera for depth
uniform float uSnap;     // 1 when the camera is at rest on a detent
${SEE_PAST}varying float vThin;
void main() {
  vAmber = mod(aParam.z, 2.0);
  vec4 anchor = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  anchor.xyz += uCamOff;
  vec4 clip = projectionMatrix * viewMatrix * anchor;
  vec2 pix = (clip.xy / clip.w * 0.5 + 0.5) * uRes;
  // a real lens: smaller the further off, and never quite a whole step
  bool lens = projectionMatrix[3][3] < 0.5;
  float kf = aParam.x * (lens ? uRes.y * 0.5 * projectionMatrix[1][1] / max(clip.w, 0.01) : uPxY) / max(aRect.w, 1.0);
  // the grain gets finer with distance (grain.ts), so this is nearly always
  // one or more; where it can go no finer, sprites shrink by clean halves
  // and thirds, or a tree would stand taller than the towers
  float k = kf < ${HALVE_BELOW.toFixed(2)} ? 1.0 / floor(1.0 / max(kf, 0.05) + 0.5)
    : max(1.0, uSnap > 0.5 ? floor(kf + 0.5) : kf); // same floor both ways: no pop as a zoom starts
  if (lens) k = kf;
  vec2 corner = vec2(position.x + 0.5, position.y);
  vec2 sz = aRect.zw * k;
  vThin = 0.0;
  if (uYou.w > 0.0 && aParam.z < 1.5) {
    // in front of you, and over you on the screen; or right up against the glass
    vec2 you = (uYou.xy * 0.5 + 0.5) * uRes;
    float wide = uRes.y * 0.07;
    float over = 1.0 - smoothstep(0.0, wide * 0.6, abs(pix.x - you.x) - sz.x * 0.42 - wide);
    over *= step(you.y - uRes.y * 0.11, pix.y + sz.y);
    float front = smoothstep(0.5, 1.1, uYou.z - clip.w);
    vThin = max(over * front, 1.0 - smoothstep(1.6, 2.6, clip.w)) * uYou.w;
  }
  vec2 p = pix + vec2((corner.x - 0.5) * sz.x, corner.y * sz.y);
  if (uSnap > 0.5) p = floor(p + 0.5);
  vec2 ndc = p / uRes * 2.0 - 1.0;
  float depth = mod(aParam.z, 4.0) > 1.5 ? -0.99 * clip.w : clip.z;
  gl_Position = vec4(ndc * clip.w, depth, clip.w);
  float u = mix(corner.x, 1.0 - corner.x, aParam.y);
  vUv2 = (aRect.xy + vec2(u * aRect.z, (1.0 - corner.y) * aRect.w)) / uAtlas;
}
`;

const SPRITE_FRAG = `
precision highp float; // half floats cannot address an atlas this size
varying vec2 vUv2;
varying float vAmber;
varying float vThin;
uniform sampler2D uFine; // the same sheet at twice the grain
uniform float uNear;     // 1 down in the street, where that is the one to use
${SEE_PAST}uniform sampler2D uTex;
void main() {
  if (vThin > 0.0 && woven(gl_FragCoord.xy) < vThin) discard;
  float a = uNear > 0.5 ? texture2D(uFine, vUv2).r : texture2D(uTex, vUv2).a;
  if (a > 0.94) discard; // transparent
  float i = floor(a * 32.0);
  if (vAmber > 0.5) i += 10.0; // the amber you: same drawing, second ramp
  gl_FragColor = vec4(0.0, 0.0, 0.0, (i + 0.5) / 32.0);
}
`;

/** a big thing in the round: the same paint as a sprite's, on its own sides */
const SOLID_VERT = `
varying vec2 vAt;
varying float vLens; // how long the lens is
void main() {
  vAt = uv;
  vLens = projectionMatrix[1][1];
#ifdef USE_INSTANCING
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
#else
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
#endif
}
`;
const SOLID_FRAG = `
precision highp float;
varying vec2 vAt;
varying float vLens;
uniform sampler2D uTex;
uniform float uSheer; // 1: all of it is thin while it is nearer than you are, and none of it is over you
${SEE_PAST}void main() {
  if (uYou.w > 0.0) {
    float off = 1.0 / gl_FragCoord.w;
    vec2 to = (gl_FragCoord.xy / uGlass.xy * 2.0 - 1.0 - uYou.xy) * vec2(uGlass.x / uGlass.y, 1.0);
    float hole = 1.0 - smoothstep(0.2, 0.34, length(to * vec2(1.25, 0.8)));
    hole = off < uYou.z - 0.7 ? hole : 0.0;
    hole = max(hole, 1.0 - smoothstep(1.2, 2.2, off)); // right up against the glass
    hole = max(hole, uSheer * smoothstep(0.5, 1.5, uYou.z - off) * 0.86);
    // even what is level with you
    hole = max(hole, uSheer * overYou(to, vLens) * smoothstep(-0.45, -0.25, uYou.z + uGlass.z - off));
    if (woven(gl_FragCoord.xy) < hole * uYou.w) discard;
  }
  float a = texture2D(uTex, vAt).r;
  if (a > 0.94) discard;
  gl_FragColor = vec4(0.0, 0.0, 0.0, (floor(a * 32.0) + 0.5) / 32.0);
}
`;

export type CityDecor = {
  lamps: boolean;
  trees: boolean;
  fountain: boolean;
  harbor: boolean;
  viaduct: boolean;
  observatory: boolean;
  sister: boolean;
  comet: boolean;
  balloon: boolean;
  windmill: boolean;
  ferris: boolean;
  cinema: boolean;
  tram: boolean;
  fireworks: boolean;
  aurora: boolean;
  carousel: boolean;
  rocket: boolean;
};
export type CityWeather = "none" | "rain" | "snow" | "fog";

/** every bench there is: the city's own, and the one from the depot */
/** something small on the street; `art` when it is not drawn by its own name */
type Ornament = { id: string; x: number; z: number; art?: string };
const ornArt = (o: { id: string; art?: string }) => o.art ?? `orn_${o.id}`;
export type PetLook = { close: Closeness; wear: PetWear; yarn: boolean; post: boolean };
/** as much of each as shows above the roof of the tram, in drawn rows; the same
 *  of you in the basket and the cabin */
const ROOF_YOU = 14;
/** and in a cabin, seen from the street: your shoulders are behind the lip of it */
const CABIN_YOU = 19;
const ROOF_PET = 9;
/** your cat on your knees: how high, and how far out, when it is not seen from
 *  the front */
const LAP = { up: 3, back: 6, out: 5 };
const NEW_CAT: PetLook = { close: 0, wear: "collar", yarn: false, post: false };

/** its yard is kept for your cat: there it can always go back */
const roomAtHome = (id: string, plan: CityPlan, ornaments: Ornament[] = []): Room[] => {
  const nest = id === "nest" && ornaments.find((o) => o.id === "nest");
  return nest && !isHome(nest, plan.blocks) ? homeGround(plan.blocks) : [];
};
const benchesOf = (standing: Handles["trees"], ornaments: { id: string; x: number; z: number }[]) => [
  ...standing.filter((s) => s.name === "bench"),
  ...ornaments.filter((o) => o.id === "bench").map((o) => ({ ...o, name: "orn_bench" })),
];

/** empty rows at the foot of a drawing */
const bareRows = (name: string): number => {
  const rows = SPRITES[name] ?? [];
  let n = 0;
  while (n < rows.length && !/[^.]/.test(rows[rows.length - 1 - n])) n += 1;
  return n;
};
/** wherever you can sit down or play that there may be several of, or that
 *  comes from the depot */
const seatsOf = (standing: Handles["trees"], ornaments: Ornament[]): { id: OutingId; name: string; x: number; z: number }[] => [
  ...benchesOf(standing, ornaments).map((b) => ({ id: "bench" as const, name: b.name, x: b.x, z: b.z })),
  ...ornaments.filter((o) => o.id === "bicycle").map((o) => ({ id: "bicycle" as const, name: ornArt(o), x: o.x, z: o.z })),
  ...ornaments.flatMap((o) => (isToy(o.id) ? [{ id: o.id, name: ornArt(o), x: o.x, z: o.z }] : [])),
];

/** there is one city on the screen, and one time in it */
const clock = cityClock();

export function City3D({
  plan,
  focus,
  matches,
  intro,
  extras,
  decor,
  skin,
  weather,
  writeMode,
  goMonth,
  visit,
  ceremony,
  levelCap,
  level,
  streak,
  commissions,
  placements,
  billboard,
  onBillboardTap,
  quest,
  ariaLabel,
  onHover,
  onOpen,
  onCreatureTap,
  onGroundTap,
  onHold,
  onMove,
  placing,
  onPlace,
  onStroll,
  onKey,
  onOutingTap,
  onNestTap,
  encounterKey,
  encounterApproach,
  overture,
  overtureGo,
  overtureFocus,
  standing,
  onDrawn,
  wonder,
  ornaments,
  pet = NEW_CAT,
  onEncounterMeet,
  look,
  emote,
  replay = null,
  street = false,
  onStreet,
  onStride,
  onBeside,
  still = false,
  onShooter,
  onFail,
}: {
  plan: CityPlan;
  focus: string | null;
  matches: Set<string> | null;
  intro: boolean;
  extras: CreatureExtras;
  decor: CityDecor;
  skin: "base" | "chalk" | "ink";
  weather: CityWeather;
  /** writing mode: frame a close-up of the focus lot, not the whole city */
  writeMode: boolean;
  goMonth: { x: number; z: number; n: number } | null;
  /** something from the depot to go and look at */
  visit?: { id: string; n: number } | null;
  /** a new structure just settled — beam of amber light + camera glide.
   *  `from` replays the storeys written since the book was opened */
  ceremony: { file: string; n: number; from?: number } | null;
  /** skyline height limit in floors — levelling up lets the city grow */
  levelCap: number;
  level: number;
  /** consecutive nights written — streetlights on the newest block */
  streak: number;
  /** public works: id + block + construction progress (1 = open) */
  commissions: { id: string; block: number; progress: number }[];
  placements?: Record<string, { x: number; z: number }>;
  billboard?: boolean;
  onBillboardTap?: () => void;
  quest?: { key: string; done: boolean } | null;
  ariaLabel?: string;
  onHover: (file: string | null, x: number, y: number) => void;
  onOpen: (file: string) => void;
  /** a resident was tapped (never fires for ships) */
  /** `later`: you are up in the rocket, and will go over once you are down */
  onCreatureTap: (hit: { key: string; kind: string; seed: number; x: number; y: number }, later?: boolean) => void;
  /** tapped the island itself — world coords, for the calendar inverse */
  /** true: nothing to open there, so it is somewhere to go */
  /** `walking`: down in the street, where the ground is only for walking on */
  onGroundTap?: (x: number, z: number, walking?: boolean) => boolean;
  /** and you did set off */
  onStroll?: () => void;
  /** a key of the piano goes down: so many semitones above its lowest */
  onKey?: (semitones: number) => void;
  /** a long press picked something up, or it is out of your hand again */
  onHold?: (id: string | null) => void;
  /** it was set down on an open day. Without this nothing can be picked up */
  onMove?: (id: string, x: number, z: number) => void;
  /** the depot asked where to put this one: the open days are lit, and every
   *  tap is an answer */
  placing?: string | null;
  /** the day that was tapped, or null: there is no room there */
  onPlace?: (at: { x: number; z: number } | null) => void;
  /** something you can go to was tapped: true if you may set out for it */
  onOutingTap?: (id: OutingId) => boolean;
  /** the cat's bed was touched; true = that was all of it */
  onNestTap?: () => boolean;
  /** resident to walk to and meet (encounter); null ends the meeting */
  encounterKey: string | null;
  /** the OTHER walker crosses the street to you (the demo's guide) */
  encounterApproach?: boolean;
  /** open on a far overview and glide down to street level (~5s) */
  overture?: boolean;
  overtureGo?: boolean;
  /** close right in on you (the guided opening) or stop at street height */
  overtureFocus?: boolean;
  /** the buildings are up already: nothing rises when the city appears */
  standing?: boolean;
  /** the city is on the glass for the first time */
  onDrawn?: () => void;
  wonder?: boolean;
  /** street ornaments standing in the city: sprite id + world spot */
  ornaments?: Ornament[];
  /** your cat: how well it knows you, what it wears, and what stands by its box */
  pet?: PetLook;
  /** you arrived — the exchange may begin */
  onEncounterMeet: (hit: { key: string; kind: string; seed: number }) => void;
  /** your figure, composed into the atlas at runtime */
  look: YouLook;
  /** a small thought above someone's head, until the given ms timestamp */
  emote: { key: string; icon: string; until: number } | null;
  /** the city is growing again from its first page: how far it has got. The
   *  plan then ends with the month being built */
  replay?: Replay | null;
  /** down in the street, behind your own back, instead of over the map */
  street?: boolean;
  /** two fingers took it down or up again, or it had to come up. "aboard": it
   *  cannot go down now, you are on something that has to land first */
  onStreet?: (now: boolean | "aboard") => void;
  /** you held a finger down in the street, and set off */
  onStride?: () => void;
  /** down in the street: you are beside something to do, or no longer */
  onBeside?: (beside: boolean) => void;
  /** a picture is being taken: the city stands still, the lens does not, and
   *  nothing in it answers to a touch */
  still?: boolean;
  /** how to take it: the city as it is on the glass now, and nothing else */
  onShooter?: (shoot: (() => HTMLCanvasElement | null) | null) => void;
  onFail: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hRef = useRef<Handles | null>(null);
  const yawRef = useRef(Math.PI / 4);
  const yawTargetRef = useRef(Math.PI / 4);
  const settledYawRef = useRef(Math.PI / 4);
  const viewRef = useRef(VIEW_DEFAULT);
  const viewGoalRef = useRef<number | null>(null);
  const viewSnapTimerRef = useRef<number | null>(null);
  const centerRef = useRef(new THREE.Vector3());
  const panRef = useRef({ x: 0, z: 0 });
  const panTargetRef = useRef<{ x: number; z: number } | null>(null);
  const introStartRef = useRef<number | null>(null);
  const grownRef = useRef(Boolean(standing));
  const drawnRef = useRef(false);
  const onDrawnRef = useRef(onDrawn);
  onDrawnRef.current = onDrawn;
  const rafRef = useRef<number | null>(null);
  /** in the city's own time; the other one is the screen's */
  const lastDrawRef = useRef(0);
  const lastRealRef = useRef(0);
  const stillRef = useRef(still);
  const dragRef = useRef<{ x: number; y: number; yaw: number; moved: boolean; pan: boolean; px: number; pz: number; tilt: number; tip: boolean; t: number } | null>(null);
  /* a second finger ever touched down — the fingers that lift afterwards
     are ending a rotate/zoom, and none of them may land as a tap */
  const gestureRef = useRef(false);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{
    dist: number;
    view: number;
    cx: number;
    cy: number;
    px: number;
    pz: number;
    ang: number;
    yaw: number;
    /** where the two came down, and what they turned out to mean */
    from: [{ x: number; y: number }, { x: number; y: number }];
    kind: "tilt" | "map" | null;
    back: number;
    /** which one moved last, and how often without the other */
    last: number;
    alone: number;
  } | null>(null);
  /** per-file eased floor count — new buildings rise, edits grow smoothly */
  const growRef = useRef(new Map<string, number>());
  const knownFilesRef = useRef<Set<string> | null>(null);
  const growLastRef = useRef(0);
  const buildingsDirtyRef = useRef(true);
  /** your cat, wherever it has got to, and where its head was last drawn */
  const petRef = useRef<Pet | null>(null);
  const petPrevTRef = useRef(0);
  const petHeadRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const petLookRef = useRef(pet);
  petLookRef.current = pet;
  const ornamentsRef = useRef<Ornament[]>([]);
  ornamentsRef.current = ornaments ?? [];
  const hasPet = ornamentsRef.current.some((o) => o.id === "nest");
  const weatherSeedsRef = useRef<Float32Array | null>(null);
  /** where the camera is looking, on the ground — weather falls around it */
  const viewCenterRef = useRef({ x: 0, z: 0 });
  const ceremonyRef = useRef<{ x: number; z: number; start: number } | null>(null);
  /* a settling is a moment, not a state: replaying it every time the plan
     changes would relight a building you finished with days ago */
  const ceremonySeenRef = useRef(0);
  /** the building waits for the book to be out of the way before it rises */
  const riseHoldRef = useRef<{ file: string; until: number; pace: number } | null>(null);
  /** the replay's own camera. Yours stays where you left it, to come back to */
  const replayCamRef = useRef<Cam | null>(null);
  const replayedRef = useRef(false);
  const homedRef = useRef(false);
  /** out for the evening: at the pictures, on the tram, watching the sky */
  const outingRef = useRef<Outing | null>(null);
  /** what the ground is, where */
  const terrainRef = useRef<TerrainMap | null>(null);
  /** the camera goes along on the tram, until a finger moves it */
  const alongRef = useRef(false);
  /** what the camera went to look at: a mark hangs over it for a moment */
  const visitRef = useRef<{ id: string; since: number; at: { x: number; y: number; z: number } | null } | null>(null);
  /** when the last flight somebody asked for began */
  const flightRef = useRef<number | null>(null);
  /** the balloon comes down for you, and the dome opens for you: 0 to 1 */
  const balloonRef = useRef<Glide>({ from: 0, since: 0, to: 0, dur: BALLOON_DOWN });
  const domeOpen = (t: number) => Math.max(glideAt(domeRef.current, t), t % 150 > 126 ? Math.min(1, (t % 150) - 126, 150 - (t % 150)) : 0);
  const domeRef = useRef<Glide>({ from: 0, since: 0, to: 0, dur: 2.4 });
  /** somebody you waved to from up there: you go over once you are down */
  const calledRef = useRef<{ key: string; kind: string; seed: number; x: number; y: number } | null>(null);
  /** and a street you pointed at from up there */
  const thenRef = useRef<(Ground & { since: number }) | null>(null);
  const strollToRef = useRef<(at: Ground) => boolean>(() => false);
  /** somewhere else to go, once you are down */
  const nextRef = useRef<{ id: OutingId; bench?: Ground } | null>(null);
  const startOutingRef = useRef<(id: OutingId, bench?: Ground) => void>(() => {});
  /** which beat of the tune the piano is on */
  const beatRef = useRef(-1);
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;
  /** getting on and off things: you, and your cat */
  /** your front door, and whether you are in */
  const houseRef = useRef<HouseState>("shut");
  /** your cat's drawings as it is dressed, for when it is in its bed */
  const petArtRef = useRef<{ rows: Record<string, string[]>; worn: string }>({ rows: {}, worn: "" });
  /** which way you face on the wheel, settled as you get on */
  const wheelFaceRef = useRef({ since: -1, facing: 0 });
  const hopRef = useRef<Hop>({ ...grounded });
  const petHopRef = useRef<Hop>({ ...grounded });
  const creatureTapRef = useRef(onCreatureTap);
  creatureTapRef.current = onCreatureTap;
  /** your first evening ends: you have seen it go up, and you walk on */
  const setOffRef = useRef(false);
  const leaveAtRef = useRef<number | null>(null);
  const waveRef = useRef<{ x: number; z: number; start: number; oldCap: number } | null>(null);
  const prevCapRef = useRef<number | null>(null);
  const hoverRef = useRef<string | null>(null);
  const dayLiftRef = useRef(1);
  const basePalRef = useRef<THREE.Color[]>(
    ["#06070a", "#0d0f13", "#171a20", "#2a2e36", "#4a4f59", "#8b9099", "#c9ccd2", "#f2f3f5"].map(
      (c) => new THREE.Color(c),
    ),
  );
  const stateRef = useRef({ plan, focus, matches, weather, levelCap, writeMode, emote, quest, replay });
  const onMeetRef = useRef(onEncounterMeet);
  useEffect(() => {
    onMeetRef.current = onEncounterMeet;
  }, [onEncounterMeet]);

  useEffect(() => {
    // what is over somebody's head stays there for the picture
    const over = still ? stateRef.current.emote : emote;
    stateRef.current = { plan, focus, matches, weather, levelCap, writeMode, emote: over, quest, replay };
    loopRef.current?.();
  }, [plan, focus, matches, weather, levelCap, writeMode, emote, replay, still]);
  const loopRef = useRef<(() => void) | null>(null);
  /** the way down to the street and up again */
  const streetRef = useRef({
    want: false,
    /** how far down: 0 the map, 1 behind you */
    p: 0,
    /** on its way by itself */
    tween: null as { t0: number; from: number; to: number; dur: number } | null,
    /** or in the hand of two fingers */
    hand: null as { from: number; y: number; at: number; t: number; speed: number } | null,
    /** the map's own turn, the street's, and where the sky is the map's */
    map: Math.PI / 4,
    way: Math.PI / 4,
    sky: Math.PI / 4,
    /** the side the big round things showed the map when you came down */
    front: Math.PI / 4,
    tilt: streetTilt,
    back: BACK,
    room: BACK,
    /** it swings in behind you as you walk, until you look about for yourself */
    follow: false,
    /** let go of while still turning: radians a second */
    spin: 0,
    /** it has been all the way down: the map comes back over you */
    been: false,
    /** asked for while the opening had the picture */
    later: false,
    /** what it is easing round to, until you look about for yourself */
    look: null as { yaw: number | null; tilt: number | null; /** ms since it began to turn */ age: number } | null,
    /** how far from you it looks: on something big, at the whole of it */
    lead: { x: 0, y: 0, z: 0 },
    /** and how much of it there is before you, which is not to be seen through */
    hollow: 0,
    /** for how long it has been turned away from where you are riding */
    aside: 0,
  });
  /** the one thing with an arrow over it, in the street */
  const arrowRef = useRef<{ at: Play; near: boolean; since: number; on: { x: number; y: number; z: number } } | null>(null);
  /** where you sit, when you are part of something */
  const seatRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const onBesideRef = useRef(onBeside);
  onBesideRef.current = onBeside;
  /** which way a thing stands, `p` of the way down: on the map it faces you */
  const standsAt = (id: OutingId, p = streetRef.current.p): number => {
    const st = streetRef.current;
    if (p === 0) return settledYawRef.current;
    if (id === "tram" || id === "house") return 0;
    if (id === "cinema") return hRef.current?.animSpots.find((s) => s.id === "cinema")?.way ?? 0;
    if (id === "balloon" || id === "stroll" || overhead(id)) return yawRef.current;
    const own = id === "carousel" || id === "observatory" || id === "rocket";
    return st.map + around((own ? st.front : Math.round(st.front / Math.PI) * Math.PI) - st.map) * p;
  };
  const onStreetRef = useRef(onStreet);
  onStreetRef.current = onStreet;
  /** where you were last drawn */
  const youRef = useRef({ x: 0, y: 0, z: 0, facing: 0, moving: false });

  /* ---------- frame ---------- */

  /** in the rain everybody is so much taller for the umbrella, as a part of themselves */
  const lidRef = useRef(0);
  useEffect(() => { lidRef.current = weather === "rain" ? (LID * TEXEL) / SPRITE_WORLD_H.person : 0; }, [weather]);

  /** project a creature's head to CSS pixel coords on the canvas */
  const projectCreature = useCallback((key: string, now: number) => {
    const h = hRef.current;
    const canvas = canvasRef.current;
    if (!h || !canvas) return null;
    const onScreen = (v: THREE.Vector3) => {
      const { x: gx, z: gz } = v;
      v.project(glassOf(h));
      if (v.z > 1) return null;
      return { gx, gz, x: (v.x * 0.5 + 0.5) * canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * canvas.clientHeight };
    };
    if (key === PET_KEY) {
      const at = petHeadRef.current;
      return at && onScreen(new THREE.Vector3(at.x, at.y + 0.15, at.z));
    }
    const c = h.creatures.find((cc) => cc.key === key);
    if (!c) return null;
    if (h.down && c.kind === "you") return onScreen(new THREE.Vector3(youRef.current.x, youRef.current.y + SPRITE_WORLD_H.you + 0.15, youRef.current.z));
    // where they are drawn, not where the bare schedule has them: whoever has
    // talked to you or run from the dog is on a clock of their own
    const p = poseAt(c, stateRef.current.plan, now / 1000 + (shiftRef.current.get(key) ?? 0));
    const off = offsetRef.current.get(key);
    const kindH = SPRITE_WORLD_H[c.kind === "bird" ? "ship" : c.kind] ?? 1;
    return onScreen(new THREE.Vector3(p.x + (off?.x ?? 0), p.y + kindH + 0.15, p.z + (off?.z ?? 0)));
  }, []);


  const applyInstances = useCallback((now: number) => {
    const h = hRef.current;
    if (!h || !h.mesh) return false;
    if (!buildingsDirtyRef.current) return false; // still city: skip 3000 matrices
    const { focus: fc, matches: mt, replay: rp } = stateRef.current;
    const held = heldRef.current;
    let animating = false;

    let introP = 1;
    if (introStartRef.current !== null) {
      introP = Math.min(1, (now - introStartRef.current) / INTRO_MS);
      if (introP < 1) animating = true;
    }

    // growth easing clock
    // a replay has a month to put up in the time a page usually takes, and the
    // first frame after a rest must not count the rest
    const gdt = Math.min(rp ? 50 : 600, now - growLastRef.current);
    growLastRef.current = now;
    const gk = 1 - Math.exp(-gdt / (rp ? 300 : 900));

    const m = new THREE.Matrix4();
    const tintAttr = h.mesh.geometry.getAttribute("aTint") as THREE.InstancedBufferAttribute;
    const n = h.boxesPerInstance.length;
    for (let i = 0; i < n; i += 1) {
      const { lot, box } = h.boxesPerInstance[i];
      if (rp && !rp.whole && lot.date && !stands(lot.date, rp.date)) {
        // not written yet: the plot is bare
        growRef.current.set(lot.file, 0);
        m.makeScale(0, 0, 0);
        m.setPosition(box.x, 0, box.z);
        h.mesh.setMatrixAt(i, m);
        continue;
      }
      const start = 0.1 + (((lot.seed >>> 12) % 100) / 100) * 0.6;
      const riseT = Math.min(1, Math.max(0, (introP - start) / 0.3));
      let rise = 1 - (1 - riseT) ** 3;

      // per-building growth: new files rise from the ground, edits grow smoothly
      if (!lot.file.startsWith("__") && lot.floors > 0) {
        let capNow = stateRef.current.levelCap;
        const wave = waveRef.current;
        if (wave) {
          const age = (now - wave.start) / 1000;
          if (age > 6) {
            waveRef.current = null;
          } else {
            const dist = Math.hypot(lot.x - wave.x, lot.z - wave.z);
            if (dist > age * 30) capNow = wave.oldCap; // the wave hasn't reached here yet
            else animating = true;
          }
        }
        const target = Math.min(lot.floors, capNow);
        let df = growRef.current.get(lot.file);
        if (df === undefined) {
          df = target;
          growRef.current.set(lot.file, df);
        }
        const hold = riseHoldRef.current;
        if (hold && hold.file === lot.file && now < hold.until) {
          animating = true;
        } else if (hold && hold.file === lot.file) {
          // a storey at a time, slow enough to count
          df = Math.min(target, df + (hold.pace * gdt) / 1000);
          growRef.current.set(lot.file, df);
          if (df >= target) riseHoldRef.current = null;
          animating = true;
        } else if (Math.abs(target - df) > 0.02) {
          df += (target - df) * gk;
          growRef.current.set(lot.file, df);
          animating = true;
        }
        rise *= Math.max(0.02, df / lot.floors);
      }

      // storey-quantised rise: floors land one by one
      const targetH = box.h;
      // once it has landed a box is exactly as tall as it was drawn —
      // rounding used to blow every cornice and sign up to half a storey
      const currentH =
        rise >= 0.999
          ? targetH
          : Math.min(targetH, Math.max(FLOOR_H * 0.5, Math.round((targetH * rise) / FLOOR_H) * FLOOR_H));
      m.makeScale(box.w, currentH, box.d);
      const off = held && h.boxesPerInstance[i].goods === held.id ? held.off : null;
      m.setPosition(box.x + (off?.x ?? 0), box.y * rise + (off?.y ?? 0), box.z + (off?.z ?? 0));
      h.mesh.setMatrixAt(i, m);

      // tint: amber for focus, ghost for search misses
      if (lot.file === "__ground__") {
        tintAttr.setXYZ(i, 0.42, 0.42, 0.45);
        continue;
      }
      if (lot.file === "__street__") {
        tintAttr.setXYZ(i, 0.56, 0.56, 0.58);
        continue;
      }
      if (lot.file === "__plot__") {
        tintAttr.setXYZ(i, 2.0, 2.0, 2.0);
        continue;
      }
      if (lot.file === "__decor__" || lot.file === "__billboard__") {
        // seed marks the part: 2 structure, 3 lamp head, 4 foliage, 5 sparkle
        const v =
          lot.seed === 3 ? 1.25 : lot.seed === 4 ? 0.98 : lot.seed === 5 ? 1.3 : lot.seed === 7 ? 0.45 : lot.seed === 8 ? 1.8 : 0.8;
        tintAttr.setXYZ(i, v, v, v * 1.03);
        continue;
      }
      const isFocus = fc === lot.file;
      const dimmed = mt ? !mt.has(lot.file) : false;
      const grey = 0.72 + ((lot.seed >>> 8) % 100) / 400;
      if (isFocus) {
        tintAttr.setXYZ(i, 2.0, 2.0, 2.0); // flag: amber path in shader
      } else if (dimmed) {
        tintAttr.setXYZ(i, grey * 0.28, grey * 0.28, grey * 0.3);
      } else if (lot.file === hoverRef.current) {
        tintAttr.setXYZ(i, grey * 1.22, grey * 1.22, grey * 1.26);
      } else {
        tintAttr.setXYZ(i, grey, grey, grey * 1.04);
      }
    }
    h.mesh.instanceMatrix.needsUpdate = true;
    tintAttr.needsUpdate = true;
    if (!animating) buildingsDirtyRef.current = false; // settled — rest until poked
    return animating;
  }, []);

  /** the camera goes round. While you are up on something in view, it goes round
   *  that, and not round the middle of the screen: it stays where it was */
  const turnTo = useCallback((yaw: number) => {
    const by = yaw - yawRef.current;
    yawRef.current = yaw;
    const out = outingRef.current;
    const h = hRef.current;
    if (!h || !out || out.phase === "home" || overhead(out.id)) return;
    const spot = h.animSpots.find((s) => s.id === out.id);
    const at = out.bench ?? spot;
    if (!at) return;
    const d = out.bench ? undefined : spot?.drift?.(lastDrawRef.current / 1000);
    const x = at.x + (d?.x ?? 0) - centerRef.current.x;
    const z = at.z + (d?.z ?? 0) - centerRef.current.z;
    if (Math.hypot(panRef.current.x - x, panRef.current.z - z) > viewRef.current * 0.7) return;
    const round = (p: { x: number; z: number }) => {
      const r = turned({ x: p.x - x, z: p.z - z }, by);
      return { x: x + r.x, z: z + r.z };
    };
    panRef.current = round(panRef.current);
    if (panTargetRef.current) panTargetRef.current = round(panTargetRef.current);
    const pinch = pinchRef.current;
    if (pinch) {
      const p = round({ x: pinch.px, z: pinch.pz });
      pinch.px = p.x;
      pinch.pz = p.z;
    }
  }, []);

  /** where the camera has to be for that to be in the middle: aimed at its top
   *  half, not at its feet, however high up it is */
  const lookingAt = useCallback((at: { x: number; y: number; z: number }) => {
    const lift = ((at.y - Math.min(at.y / 2, 2)) * Math.cos(ELEVATION)) / Math.sin(ELEVATION);
    return {
      x: at.x - Math.sin(yawRef.current) * lift - centerRef.current.x,
      z: at.z - Math.cos(yawRef.current) * lift - centerRef.current.z,
    };
  }, []);

  const groundPoint = useCallback((clientX: number, clientY: number): { x: number; z: number } | null => {
    const h = hRef.current;
    const canvas = canvasRef.current;
    if (!h || !h.ground || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const caster = new THREE.Raycaster();
    caster.setFromCamera(ndc, glassOf(h));
    const hit = caster.intersectObject(h.ground, false)[0];
    return hit ? { x: hit.point.x, z: hit.point.z } : null;
  }, []);
  /** something in your hand. `off` is how far it is drawn from where it stands
   *  in the plan, so when the plan catches up with you nothing jumps */
  const heldRef = useRef<{
    id: string;
    /** from the ground under your finger to the foot of the thing */
    grab: Ground;
    finger: { x: number; y: number };
    /** the edge of the screen pulls only once you have moved */
    from: { x: number; y: number };
    cells: Room[];
    home: Ground;
    at: Ground;
    goal: Ground;
    cell: Ground | null;
    lift: number;
    off: { x: number; y: number; z: number };
    /** let go: when */
    since: number | null;
    last: number;
  } | null>(null);

  /** the foot of something you may pick up */
  const footOf = useCallback((id: string): Ground | null => {
    const found = ornamentsRef.current.find((o) => o.id === id) ?? hRef.current?.movables.find((o) => o.id === id);
    return found ? { x: found.x, z: found.z } : null;
  }, []);

  /** which days are lit on the ground, and which one you are over */
  const lightCells = useCallback((cells: Room[] | null, over: Room | null) => {
    const u = hRef.current?.groundMat?.uniforms;
    if (!u) return;
    (u.uOpen.value as THREE.DataTexture | null)?.dispose();
    u.uOpen.value = null;
    u.uOpenAt.value.set(0, 0, 0, 0);
    if (!cells) return;
    const map = cellMap(cells, over);
    const tex = new THREE.DataTexture(map.data, map.w, map.h, THREE.RedFormat, THREE.UnsignedByteType);
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    u.uOpen.value = tex;
    u.uOpenAt.value.set(map.minX, map.minZ, map.w, map.h);
  }, []);

  /** where it would land if you let go now: an open day, or back where it was */
  const aimHeld = useCallback(() => {
    const held = heldRef.current;
    const g = held && groundPoint(held.finger.x, held.finger.y);
    if (!held || !g) return;
    const p = { x: g.x + held.grab.x, z: g.z + held.grab.z };
    const cell = nearestCell([...held.cells, held.home], p);
    held.goal = cell ?? p;
    const over = cell === held.home ? null : cell;
    if (over?.x === held.cell?.x && over?.z === held.cell?.z) return;
    held.cell = over;
    lightCells(held.cells, over);
  }, [groundPoint, lightCells]);

  /** the city under your hand, never lost from sight */
  const panTo = useCallback((x: number, z: number) => {
    const c = centerRef.current;
    const at = tether(stateRef.current.plan, { x: x + c.x, z: z + c.z }, { x: panRef.current.x + c.x, z: panRef.current.z + c.z });
    panRef.current.x = at.x - c.x;
    panRef.current.z = at.z - c.z;
  }, []);

  const stepHeld = useCallback((now: number) => {
    const held = heldRef.current;
    const canvas = canvasRef.current;
    if (!held || !canvas) return false;
    const foot = footOf(held.id);
    const dt = Math.min(0.1, Math.max(0, (now - held.last) / 1000));
    held.last = now;
    buildingsDirtyRef.current = true;
    if (held.since === null) {
      // at the edge of the screen the city slides along under it
      const EDGE = 56;
      const r = canvas.getBoundingClientRect();
      const pull = (v: number, len: number) => (v < EDGE ? v / EDGE - 1 : v > len - EDGE ? 1 - (len - v) / EDGE : 0);
      const px = Math.max(-1, Math.min(1, pull(held.finger.x - r.left, r.width)));
      const py = Math.max(-1, Math.min(1, pull(held.finger.y - r.top, r.height)));
      if ((px || py) && Math.hypot(held.finger.x - held.from.x, held.finger.y - held.from.y) > 12) {
        const yaw = yawRef.current;
        const pace = viewRef.current * 0.6 * dt;
        const x = panRef.current.x + (px * Math.cos(yaw) + py * Math.sin(yaw)) * pace;
        const z = panRef.current.z + (py * Math.cos(yaw) - px * Math.sin(yaw)) * pace;
        panTo(x, z);
      }
      aimHeld();
    }
    const k = 1 - Math.exp(-dt * 16);
    held.at.x += (held.goal.x - held.at.x) * k;
    held.at.z += (held.goal.z - held.at.z) * k;
    held.lift += ((held.since === null ? 0.7 : 0) - held.lift) * k;
    const landed = held.since !== null && (now - held.since > 1200
      || (held.lift < 0.02 && foot !== null && Math.hypot(held.goal.x - foot.x, held.goal.z - foot.z) < 0.01 && Math.hypot(held.at.x - foot.x, held.at.z - foot.z) < 0.03));
    if (!foot || landed) {
      if (held.since === null) lightCells(null, null);
      heldRef.current = null;
      return true;
    }
    held.off = { x: held.at.x - foot.x, y: held.lift, z: held.at.z - foot.z };
    return true;
  }, [aimHeld, footOf, lightCells, panTo]);

  /** where something from the depot is right now, and how high it reaches. Of
   *  several, the one nearest to where the camera is looking */
  const goodsAt = useCallback((id: string, t: number): { x: number; y: number; z: number } | null => {
    const h = hRef.current;
    if (!h) return null;
    const { plan: pl } = stateRef.current;
    const tall = (name: string) => ((h.spriteFrames[name]?.h ?? 0) * TEXEL) / Math.cos(ELEVATION);
    const kind = ({ cats: "cat", dog: "dog", birds: "bird" } as Record<string, string>)[id];
    if (kind) {
      const c = h.creatures.filter((k) => k.kind === kind).pop();
      if (!c) return null;
      const p = poseAt(c, pl, t + (shiftRef.current.get(c.key) ?? 0));
      const off = offsetRef.current.get(c.key);
      return { x: p.x + (off?.x ?? 0), y: p.y + (SPRITE_WORLD_H[kind === "bird" ? "ship" : kind] ?? 1), z: p.z + (off?.z ?? 0) };
    }
    const first = pl.blocks[0];
    if (id === "harbor") return first ? { x: first.x - CELL * 2.2, y: 2, z: first.z + 3 * CELL } : null;
    if (id === "viaduct") return pl.blocks[1] ? { x: (first.x + 7 * CELL + pl.blocks[1].x) / 2, y: 2.6, z: first.z + 3 * CELL } : null;
    const from = viewCenterRef.current;
    const near = <P extends { x: number; z: number }>(all: P[]) =>
      all.reduce<P | null>((a, b) => (a && Math.hypot(a.x - from.x, a.z - from.z) <= Math.hypot(b.x - from.x, b.z - from.z) ? a : b), null);
    const orn = ornamentsRef.current.find((o) => o.id === id);
    if (orn) return { x: orn.x, y: tall(ornArt(orn)), z: orn.z };
    const tree = id === "trees" && near(h.trees.filter((s) => s.name.startsWith("tree_")));
    if (tree) return { x: tree.x, y: tall(tree.name), z: tree.z };
    const spot = near(h.animSpots.filter((s) => (s.goods ?? s.id) === id));
    if (!spot) return null;
    const d = spot.drift?.(t);
    // some are drawn in layers, one over the other: the highest counts
    const top = Math.max(...h.animSpots.filter((s) => (s.goods ?? s.id) === id && s.x === spot.x && s.z === spot.z).map((s) => {
      const round = s.round && h.rounds?.[s.round].view;
      if (round) return ((round.h - round.foot) * TEXEL) / Math.cos(ELEVATION);
      const seen = s.seen?.(settledYawRef.current, t);
      return tall(seen?.name ?? s.frames[0]) + (((seen?.lift ?? 0) - (seen?.foot ?? 0)) * TEXEL) / Math.cos(ELEVATION);
    }));
    return { x: spot.x + (d?.x ?? 0), y: spot.y + (d?.y ?? 0) + top, z: spot.z + (d?.z ?? 0) };
  }, []);

  const applyCreatures = useCallback((now: number) => {
    const h = hRef.current;
    if (!h || !h.spriteMesh || !h.spriteRect || !h.spriteParam || h.creatures.length === 0)
      return false;
    const { plan: pl, weather: w } = stateRef.current;
    const t = now / 1000;
    const m = new THREE.Matrix4();
    const rect = h.spriteRect;
    const param = h.spriteParam;
    const camYaw = settledYawRef.current;

    // pass 1: everyone's pose, then social adjustments. Each creature can
    // carry a personal time-shift: after a conversation their schedule is
    // re-anchored to the meeting spot, so they walk ON from where they
    // stood instead of hurrying back to where time says they should be.
    const shifts = shiftRef.current;
    const you1 = h.creatures.find((c) => c.stand);
    let leaving: ReturnType<typeof poseAt> | null = null;
    let outPose: OutingPose | null = null;
    if (you1?.stand) {
      const from = you1.stand;
      const road = roadFrom(pl, you1.block, from);
      const afar = Math.hypot(road.x - from.x, road.z - from.z) > 4;
      if (encRef.current) {
        outingRef.current = null;
        you1.stand = { ...encRef.current.you }; // carry on from wherever the talk was
      } else if (outingRef.current || (setOffRef.current && afar)) {
        const things = [...h.trees, ...h.animSpots, ...ornamentsRef.current];
        let o = outingRef.current ?? headHome(
          { id: "cinema", phase: "home", at: from, path: [], speed: 2, since: t, end: 1, facing: 0 }, pl, things, you1.block, t,
        );
        // put away while you were there
        const gone = o.bench
          ? !seatsOf(h.trees, ornamentsRef.current).some((b) => b.id === o.id && Math.hypot(b.x - o.bench!.x, b.z - o.bench!.z) < 0.1)
          : o.id !== "aurora" && o.id !== "stroll" && !h.animSpots.some((s) => s.id === o.id);
        if (o.phase !== "home" && gone) o = headHome(o, pl, things, you1.block, t);
        const landed = balloonRef.current.to === 1 && glideAt(balloonRef.current, t) === 1;
        const since = Math.max(0, Math.min(0.1, t - offsetPrevTRef.current));
        const was = o.phase;
        const next = strideRef.current ? strideOn(o, strideRef.current, t, since) : goOn(o, pl, things, you1.block, t, since, landed);
        outPose = next.pose;
        leaving = next.pose;
        offsetRef.current.delete(you1.key);
        if (next.done) {
          outingRef.current = null;
          you1.stand = undefined;
          shifts.set(you1.key, clockAt(you1, pl, t, next.outing.at));
        } else {
          // behind you there is a lens, and it does not go back to your round
          if (streetRef.current.want && next.outing.phase === "home") next.outing = stepOffRef.current(next.outing);
          outingRef.current = next.outing;
          if (next.outing.phase === "there" && was !== "there") {
            if (next.outing.id === "carousel") {
              const by = streetRef.current.p > 0 && h.animSpots.find((s) => s.id === "carousel");
              next.outing.horse = nearestHorse(t, by ? Math.atan2(next.outing.at.x - by.x, next.outing.at.z - by.z) - standsAt("carousel") : 0);
            }
            if (streetRef.current.want) lookOnRef.current(next.outing);
          }
          // the camera may have gone round to the other side since you got on
          if (next.outing.id === "tram" && next.outing.phase === "there" && streetRef.current.p === 0) next.outing.side = Math.cos(settledYawRef.current) > -0.1 ? 1 : -1;
          if (next.outing.id === "slide" && next.outing.phase === "there" && next.outing.bench) {
            // it lets you off at the other end
            const on = slideAt(t - next.outing.since - HOP);
            const foot = on.last && on.pose === "land" && turned({ x: on.across * TEXEL, z: 0.3 }, standsAt("slide"));
            if (foot) next.outing.at = { x: next.outing.bench.x + foot.x, z: next.outing.bench.z + foot.z };
          }
          if (next.outing.id === "rocket" && next.outing.phase === "there") flightRef.current = next.outing.since;
          you1.stand = { ...next.outing.at };
          if (alongRef.current && next.outing.id === "tram" && next.outing.phase === "there") {
            const line = tramLine(pl.blocks[pl.blocks.length - 1]);
            panTargetRef.current = {
              x: line.mid + tramAt(t) * line.reach - centerRef.current.x,
              z: line.z - centerRef.current.z,
            };
          }
          if (alongRef.current && next.outing.ride && next.outing.phase === "there") {
            panTargetRef.current = { x: next.outing.at.x - centerRef.current.x, z: next.outing.at.z - centerRef.current.z };
          }
          const sky = alongRef.current && next.outing.id === "balloon" && next.outing.phase === "there" && h.animSpots.find((s) => s.id === "balloon");
          if (sky) {
            // half way up to it: the balloon and the roofs under it both show
            const d = sky.drift!(t);
            const lift = ((sky.y + d.y) * Math.cos(ELEVATION)) / Math.sin(ELEVATION) * 0.6;
            panTargetRef.current = {
              x: sky.x + d.x - Math.sin(yawRef.current) * lift - centerRef.current.x,
              z: sky.z + d.z - Math.cos(yawRef.current) * lift - centerRef.current.z,
            };
          }
        }
      } else if (setOffRef.current) {
        const to = roadFrom(pl, you1.block, from);
        const d = Math.hypot(to.x - from.x, to.z - from.z);
        const go = HERO_SPEED * Math.max(0, Math.min(0.1, t - offsetPrevTRef.current));
        if (d <= go) {
          // on the road: your round goes by here, so step into it
          you1.stand = undefined;
          shifts.set(you1.key, clockAt(you1, pl, t, to));
          offsetRef.current.delete(you1.key);
        } else {
          you1.stand = { x: from.x + ((to.x - from.x) / d) * go, z: from.z + ((to.z - from.z) / d) * go };
          leaving = { ...you1.stand, y: 0, facing: Math.atan2(to.x - from.x, to.z - from.z), moving: true, phase: phaseToGo(d - go) };
        }
      } else if (pl.lots.length === 0 || stateRef.current.writeMode || riseHoldRef.current || overtureTweenRef.current) {
        leaveAtRef.current = null;
      } else {
        leaveAtRef.current ??= t + 1.6; // one more look at it
        if (t > leaveAtRef.current) setOffRef.current = true;
      }
    }
    const going = outingRef.current;
    balloonRef.current = glideTo(balloonRef.current, balloonDown(going, t) ? 1 : 0, t);
    domeRef.current = glideTo(domeRef.current, going?.id === "observatory" && going.phase === "there" ? 1 : 0, t);
    if (calledRef.current && !(outingRef.current && airborne(outingRef.current, t))) {
      const who = calledRef.current;
      calledRef.current = null;
      creatureTapRef.current(who);
    }
    if (thenRef.current && !(outingRef.current && airborne(outingRef.current, t))) {
      const to = thenRef.current;
      thenRef.current = null;
      strollToRef.current(to);
    }
    if (nextRef.current && !(outingRef.current && airborne(outingRef.current, t))) {
      const { id, bench } = nextRef.current;
      nextRef.current = null;
      startOutingRef.current(id, bench);
    }
    seatRef.current = null;
    const poses = h.creatures.map((c) => (leaving && c === you1 ? leaving : poseAt(c, pl, t + (shifts.get(c.key) ?? 0))));
    // the opening: you are on the newest month's front street — the camera
    // looks from the south-east, so there is only sea before you and no tower
    // can stand in the way. You stroll into frame on cue; once the camera
    // rests, your own round picks up from that very spot.
    const stop = overtureStopRef.current;
    if (stop) {
      const yi = h.creatures.findIndex((cc) => cc.kind === "you");
      const tw = overtureTweenRef.current;
      // held a moment past the end, until whatever comes next takes over:
      // the round resuming for three frames was a stride out of nowhere
      if (yi >= 0 && (overtureHoldRef.current || tw?.sweep || now < overtureEndRef.current + 250)) {
        const left = overtureHoldRef.current ? Infinity : (overtureEndRef.current - now) / 1000;
        poses[yi] = { ...heroAt(left, stop, camYaw), y: 0 };
        overtureHeroRef.current = { x: poses[yi].x, z: poses[yi].z };
      } else if (yi >= 0) {
        overtureStopRef.current = null;
        const you0 = h.creatures[yi];
        let bestS = 0;
        let bestD = Infinity;
        for (let s2 = 0; s2 < 130; s2 += 0.25) {
          const p = poseAt(you0, pl, t + s2);
          const d = (p.x - stop.x) ** 2 + (p.z - stop.z) ** 2;
          if (d < bestD) {
            bestD = d;
            bestS = s2;
          }
        }
        shiftRef.current.set(you0.key, bestS);
        const p0 = poseAt(you0, pl, t + bestS);
        offsetRef.current.set(you0.key, { x: stop.x - p0.x, z: stop.z - p0.z });
        // the bare round: the offset just set is added below, with everyone
        // else's. Adding it here as well threw you a stride aside for a frame
        poses[yi] = p0;
      }
    }
    const offs = offsetRef.current;
    if (offs.size > 0) {
      const still = wonderRef.current || encRef.current !== null || overtureTweenRef.current !== null || overtureHoldRef.current;
      const dtOff = still ? 0 : Math.max(0, Math.min(0.25, t - offsetPrevTRef.current));
      const decay = Math.exp(-dtOff / 45);
      h.creatures.forEach((c, i) => {
        const o = offs.get(c.key);
        if (!o) return;
        // shed only while walking: somebody standing still must stand still
        if (poses[i].moving) {
          o.x *= decay;
          o.z *= decay;
        }
        if (o.x * o.x + o.z * o.z < 0.01) {
          offs.delete(c.key);
          return;
        }
        poses[i] = { ...poses[i], x: poses[i].x + o.x, z: poses[i].z + o.z };
      });
    }
    offsetPrevTRef.current = t;
    const chat = new Array(h.creatures.length).fill(false);

    // people who pause near each other stop and chat, facing one another
    for (let i = 0; i < h.creatures.length; i += 1) {
      const ci = h.creatures[i];
      if (ci.kind !== "person" && ci.kind !== "you") continue;
      if (poses[i].moving) continue;
      for (let j = i + 1; j < h.creatures.length; j += 1) {
        const cj = h.creatures[j];
        if (cj.kind !== "person" && cj.kind !== "you") continue;
        if (poses[j].moving) continue;
        const dx = poses[i].x - poses[j].x;
        const dz = poses[i].z - poses[j].z;
        if (dx * dx + dz * dz < 2.6) {
          poses[i] = { ...poses[i], facing: Math.atan2(-dx, -dz) };
          poses[j] = { ...poses[j], facing: Math.atan2(dx, dz) };
          chat[i] = true;
          chat[j] = true;
        }
      }
    }

    // the dog runs after a cat it meets on its own street. Whoever you are
    // talking to is out of the game
    const dtChase = Math.max(0, Math.min(0.1, t - chasePrevTRef.current));
    chasePrevTRef.current = t;
    const walkers = h.creatures.map((c, i) => ({ c, p: poses[i] })).filter(({ c }) => c.key !== encRef.current?.key);
    const cats = walkers.filter(({ c }) => c.kind === "cat");
    for (const dog of walkers) {
      if (dog.c.kind !== "dog") continue;
      const chase = chaseStep(chaseRef.current.get(dog.c.key) ?? idleChase, dog, cats, t, dtChase);
      chaseRef.current.set(dog.c.key, chase.state);
      for (const [key, gain] of chase.gains) shifts.set(key, (shifts.get(key) ?? 0) + gain);
    }

    // the wonder beat overrides you: freeze mid-street, face the lens,
    // and look around — the camera slides in the first frame it sees this
    if (wonderRef.current) {
      const yIdx0 = h.creatures.findIndex((cc) => cc.kind === "you");
      if (yIdx0 >= 0) {
        if (!wonderPosRef.current) {
          const yp0 = poses[yIdx0];
          wonderT0Ref.current = t;
          wonderPosRef.current = { x: yp0.x, z: yp0.z };
          panTargetRef.current = {
            x: yp0.x - centerRef.current.x,
            z: yp0.z - centerRef.current.z,
          };
          if (Math.abs(viewRef.current - VIEW_STOPS[4]) > 0.1)
            overtureTweenRef.current = { t0: clock.at(performance.now()), from: viewRef.current, to: VIEW_STOPS[4], dur: 1100 };
        }
        const wp = wonderPosRef.current;
        const off = wonderLook(Math.max(0, t - wonderT0Ref.current));
        poses[yIdx0] = { ...poses[yIdx0], x: wp.x, z: wp.z, facing: camYaw + off, moving: false, phase: 0 };
      }
    }

    // nobody's chatter turns your head from the screen
    if (outPose) {
      const yo = h.creatures.findIndex((cc) => cc === you1);
      if (yo >= 0) poses[yo] = outPose;
    }

    // the encounter overrides you and your interlocutor
    const enc = encRef.current;
    if (enc) {
      const dtE = Math.max(0, Math.min(0.25, t - enc.lastT));
      enc.lastT = t;
      const tIdx = h.creatures.findIndex((cc) => cc.key === enc.key);
      const yIdx = h.creatures.findIndex((cc) => cc.kind === "you");
      const step = (from: { x: number; z: number }, to: { x: number; z: number }, speed: number) => {
        const dx = to.x - from.x;
        const dz = to.z - from.z;
        const d = Math.hypot(dx, dz);
        const s2 = speed * dtE;
        if (d <= s2) return { x: to.x, z: to.z, done: true, facing: Math.atan2(dx, dz) };
        return { x: from.x + (dx / d) * s2, z: from.z + (dz / d) * s2, done: false, facing: Math.atan2(dx, dz) };
      };
      // ground you would rather not stand on, in steps you would walk instead
      const badGround = (p: { x: number; z: number }) => {
        let c = 0;
        if (pl.lots.some((l) => Math.abs(l.x - p.x) < l.half + 0.5 && Math.abs(l.z - p.z) < l.half + 0.5)) c += 50;
        if ([...h.trees, ...h.animSpots, ...ornamentsRef.current].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.9)) c += 6;
        if (h.animSpots.some((o) => (o.id ? !overhead(o.id) && o.id !== "tram" && o.id !== "balloon" : /^mill/.test(o.frames[0])) && behind(p, o, camYaw))) c += 12;
        const off = Math.min(
          ...pl.blocks.map((b) =>
            Math.max(b.x - p.x, p.x - b.x - BLOCK_SPAN_X, b.z - p.z, p.z - b.z - BLOCK_SPAN_Z),
          ),
        );
        return c + (off > SHORE ? 20 : off < 0 ? 1.5 : 0); // the sea; the plots
      };
      if (yIdx >= 0) {
        if (enc.phase === "walk" && tIdx >= 0 && enc.approach) {
          // the guide crosses the street to YOU — you stand and watch.
          // Straight along the paving, and he stops a clear width short:
          // angling round to your side took him through the bench and
          // left him standing in the planter
          const wp = wonderPosRef.current;
          const yp = wp ? { ...poses[yIdx], x: wp.x, z: wp.z } : poses[yIdx];
          const sideYaw = settledYawRef.current;
          const side = {
            x: yp.x + ((-Math.sin(sideYaw) - Math.cos(sideYaw)) / Math.SQRT2) * MEET_GAP,
            z: yp.z + ((-Math.cos(sideYaw) + Math.sin(sideYaw)) / Math.SQRT2) * MEET_GAP,
          };
          enc.you = { x: yp.x, z: yp.z };
          const d0 = Math.hypot(enc.target.x - side.x, enc.target.z - side.z);
          if (d0 < 0.01) {
            enc.phase = "meet";
            enc.meetAt = { ...enc.you };
            if (!enc.notified) {
              enc.notified = true;
              const tc = h.creatures[tIdx];
              onMeetRef.current({ key: tc.key, kind: tc.kind, seed: tc.seed });
            }
          } else {
            const mv = step(enc.target, side, enc.speed);
            enc.target = { x: mv.x, z: mv.z };
            poses[tIdx] = { x: mv.x, y: poses[tIdx].y, z: mv.z, facing: mv.facing, moving: true, phase: phaseToGo(Math.hypot(mv.x - side.x, mv.z - side.z)) };
          }
          poses[yIdx] = {
            ...yp,
            // the turn is the beat: somebody called, so you look round
            // as the camera does
            facing: enc.blend > 0.35
              ? Math.atan2(enc.target.x - yp.x, enc.target.z - yp.z)
              : settledYawRef.current,
            moving: false,
            phase: 0,
          };
        } else if (enc.phase === "walk" && tIdx >= 0) {
          // the stop point is decided once — recomputing it every frame
          // makes you orbit the target forever when you start close
          enc.stopAt ??= meetSpot(enc.target, enc.you, camYaw, badGround);
          // out of the cat's yard is by its gate
          enc.way ??= throughGate(pl, enc.you, enc.stopAt, (_, to) => [to]);
          const leg = step(enc.you, enc.way[0], YOUR_SPEED);
          if (leg.done && enc.way.length > 1) enc.way.shift();
          const mv = { ...leg, done: leg.done && enc.way.length === 1 && leg.x === enc.stopAt.x && leg.z === enc.stopAt.z };
          enc.you = { x: mv.x, z: mv.z };
          poses[yIdx] = {
            x: mv.x,
            y: 0,
            z: mv.z,
            facing: mv.facing,
            moving: !mv.done,
            phase: phaseToGo(Math.hypot(enc.stopAt.x - mv.x, enc.stopAt.z - mv.z)),
          };
          if (mv.done) {
            enc.phase = "meet";
            enc.meetAt = { ...enc.you };
            // from far off two people talking are a speck: lean in to the
            // usual distance, and step back again after goodbye
            if (viewRef.current > VIEW_DEFAULT * 1.05 && pointersRef.current.size === 0) {
              enc.viewBack = viewRef.current;
              viewGoalRef.current = null;
              overtureTweenRef.current = { t0: now, from: viewRef.current, to: VIEW_DEFAULT, dur: 1100 };
            }
            if (!enc.notified) {
              enc.notified = true;
              const tc = h.creatures[tIdx];
              onMeetRef.current({ key: tc.key, kind: tc.kind, seed: tc.seed });
            }
          }
        } else if (enc.phase === "meet" && enc.meetAt) {
          // the city was turned until one of you hid the other: a step aside
          const still = !enc.stopAt || Math.hypot(enc.stopAt.x - enc.meetAt.x, enc.stopAt.z - enc.meetAt.z) < 0.01;
          if (!enc.approach && still && pointersRef.current.size === 0 && across(enc.meetAt, enc.target, camYaw) < MEET_CLOSE)
            enc.stopAt = meetSpot(enc.target, enc.meetAt, camYaw, badGround);
          const to = enc.stopAt ?? enc.meetAt;
          const mv = step(enc.meetAt, to, YOUR_SPEED);
          enc.meetAt = { x: mv.x, z: mv.z };
          enc.you = { ...enc.meetAt };
          poses[yIdx] = {
            x: mv.x,
            y: 0,
            z: mv.z,
            facing: mv.done ? Math.atan2(enc.target.x - mv.x, enc.target.z - mv.z) : mv.facing,
            moving: !mv.done,
            phase: mv.done ? 0 : phaseToGo(Math.hypot(to.x - mv.x, to.z - mv.z)),
          };
        } else if (enc.phase === "leave") {
          // goodbye re-anchors both schedules to the meeting spot: find
          // the point on each walker's ring nearest to where they stand,
          // and shift their personal clock so the ring passes through it
          // NOW. They walk on from here — nobody hurries back in time.
          if (enc.leftAt === null) {
            enc.leftAt = t;
            enc.leaveFrom = { ...enc.you };
            const anchor = (idx: number, want: { x: number; z: number }) => {
              const c = h.creatures[idx];
              if (!c) return;
              const cur = shifts.get(c.key) ?? 0;
              // walking on means walking ON: prefer ring moments headed
              // the way this walker already faces, not back where they
              // came from — distance alone made goodbyes into U-turns
              const face = poses[idx].facing;
              const fx = Math.sin(face);
              const fz = Math.cos(face);
              let bestS = cur;
              let bestD = Infinity;
              for (let s = 0; s < 130; s += 0.25) {
                const p = poseAt(c, pl, t + cur + s);
                const q = poseAt(c, pl, t + cur + s + 0.4);
                const vx = q.x - p.x;
                const vz = q.z - p.z;
                const vd = Math.hypot(vx, vz);
                const align = vd > 0.01 ? (vx * fx + vz * fz) / vd : 0;
                const d = (p.x - want.x) ** 2 + (p.z - want.z) ** 2 + (1 - align) * 5;
                if (d < bestD) {
                  bestD = d;
                  bestS = cur + s;
                }
              }
              shifts.set(c.key, bestS);
              // the ring rarely passes exactly here: carry the leftover
              // as an offset so the walk continues from THIS spot
              const p0 = poseAt(c, pl, t + bestS);
              offsetRef.current.set(c.key, { x: want.x - p0.x, z: want.z - p0.z });
              poses[idx] = { ...p0, x: want.x, z: want.z }; // this frame too
            };
            anchor(yIdx, enc.you);
            if (tIdx >= 0) anchor(tIdx, enc.target);
          }
          const k = Math.min(1, (t - enc.leftAt) / 1.4);
          const e2 = k * k * (3 - 2 * k);
          const home = poses[yIdx];
          const from = enc.leaveFrom ?? enc.you;
          const lx = from.x + (home.x - from.x) * e2;
          const lz = from.z + (home.z - from.z) * e2;
          enc.you = { x: lx, z: lz };
          poses[yIdx] = {
            ...home,
            x: lx,
            z: lz,
            facing: Math.hypot(home.x - lx, home.z - lz) < 0.05 ? home.facing : Math.atan2(home.x - lx, home.z - lz),
            moving: home.moving || Math.hypot(home.x - lx, home.z - lz) > 0.05,
          };
          if (k >= 1 && enc.blend <= 0.01) encRef.current = null;
        }
      }
      if (tIdx >= 0 && encRef.current) {
        if (enc.phase === "leave" && enc.leftAt !== null) {
          // they stroll back to their round in the same beat you do —
          // ending a chat must never teleport your interlocutor
          const k = Math.min(1, (t - enc.leftAt) / 1.4);
          const e2 = k * k * (3 - 2 * k);
          const sched = poses[tIdx];
          poses[tIdx] = {
            ...sched,
            x: enc.target.x + (sched.x - enc.target.x) * e2,
            z: enc.target.z + (sched.z - enc.target.z) * e2,
            facing: Math.hypot(sched.x - enc.target.x, sched.z - enc.target.z) < 0.05 || k > 0.96 ? sched.facing : Math.atan2(sched.x - enc.target.x, sched.z - enc.target.z),
            moving: sched.moving || (k < 0.96 && Math.hypot(sched.x - enc.target.x, sched.z - enc.target.z) > 0.05),
          };
        } else if (!(enc.phase === "walk" && enc.approach)) {
          // the interlocutor stops and gives you their attention — but not
          // the guide on the way over: this used to replace the walk with a
          // standing pose every single frame, and Ash slid down the street
          poses[tIdx] = {
            x: enc.target.x,
            y: poses[tIdx].y,
            z: enc.target.z,
            facing: Math.atan2((enc.you.x ?? 0) - enc.target.x, (enc.you.z ?? 0) - enc.target.z),
            moving: false,
            phase: 0,
          };
        }
      }
    }

    // your cat, after everybody knows where they are
    const youAt = h.creatures.findIndex((c) => c.kind === "you");
    const care = petLookRef.current;
    const house = h.animSpots.some((s) => s.id === "house") ? homeOf(pl.blocks) : null;
    const nest = ornamentsRef.current.find((o) => o.id === "nest") ?? null;
    const yard = nest && yardAt(nest, pl.blocks);
    const petted = stateRef.current.emote?.key === PET_KEY;
    /** out for a walk as ever, or a ride: it comes after you */
    const about = outingRef.current?.id === "stroll" || outingRef.current?.id === "bicycle";
    const mine = youAt >= 0 && outingRef.current?.phase === "there" && !about ? outingRef.current : null;
    if (youAt < 0) {
      petRef.current = null;
    } else {
      const yp = poses[youAt];
      // sent somewhere on the street you are as much out for a walk as ever
      const standing = h.creatures[youAt].stand !== undefined && !about;
      const staged = overtureStopRef.current !== null || overtureHoldRef.current || wonderRef.current;
      const other = encRef.current && encRef.current.phase !== "leave" ? encRef.current.target : null;
      const things = [...h.trees, ...h.animSpots.filter((o) => o.y < 1), ...ornamentsRef.current];
      petRef.current = petStep(petRef.current, {
        you: yp, yaw: camYaw, t, dt: Math.max(0, Math.min(0.1, t - petPrevTRef.current)),
        close: care.close,
        abreast: !standing && !encRef.current && !staged,
        held: petted,
        // the first evening, and whenever you look up at something: so does it
        look: mine?.id === "house" ? null : mine ? (overhead(mine.id) ? yp.facing : camYaw + Math.PI) : standing && !yp.moving ? yp.facing : null,
        front: standing && !outingRef.current && !setOffRef.current,
        toys: standing || encRef.current || staged || heldRef.current?.id === "nest" || (house && homeLawn(pl.blocks)!.has(yp)) ? [] : toysNear(yp, nest, yard, care),
        gate: care.close === 3 ? yard?.gate ?? null : null,
        cost: (q) => {
          let c = other && Math.hypot(other.x - q.x, other.z - q.z) < 1.3 ? 20 : 0;
          if ([...pl.lots, ...(pl.tonight ? [{ ...pl.tonight, half: 1.2 }] : [])].some((l) => Math.abs(l.x - q.x) < l.half + 0.5 && Math.abs(l.z - q.z) < l.half + 0.5)) c += 50;
          if (house && within(house, q, 0.3)) c += 50;
          if (things.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.9)) c += 6;
          const off = Math.min(...pl.blocks.map((b) => Math.max(b.x - q.x, q.x - b.x - BLOCK_SPAN_X, b.z - q.z, q.z - b.z - BLOCK_SPAN_Z)));
          return c + (off > SHORE ? 20 : 0);
        },
      });
    }
    if (youAt >= 0) youRef.current = poses[youAt];
    petPrevTRef.current = t;
    houseRef.current = indoors(outingRef.current, t) && !encRef.current ? "home" : house && youAt >= 0 && inDoorway(house, poses[youAt]) ? "open" : "shut";

    // pass 2: one pixel-snapped quad per creature (+ umbrella overlays)
    let si = 0;
    const last = new THREE.Vector3();
    const place = (
      name: string,
      x: number,
      y: number,
      z: number,
      worldH: number,
      mirror: number,
      amber: number,
      /** only this many rows of it, from the top: the rest is inside something */
      rows = Infinity,
      /** so much nearer the lens than it looks: not a pixel of it moves, it only
       *  comes before what it is before */
      pull = 0,
    ) => {
      const f = h.spriteFrames[name];
      if (!f || si >= h.spriteMesh!.count) return;
      last.set(x, y, z);
      if (pull !== 0) {
        const eye = h.streetEye.position;
        const off = (h.spriteMat!.uniforms.uCamOff.value as THREE.Vector3);
        const [ex, ey, ez] = [eye.x - x - off.x, eye.y - y - off.y, eye.z - z - off.z];
        const k = Math.min(0.5, pull / Math.max(0.5, Math.hypot(ex, ey, ez)));
        m.makeTranslation(x + ex * k, y + ey * k, z + ez * k);
        worldH *= 1 - k;
      } else m.makeTranslation(x, y, z);
      h.spriteMesh!.setMatrixAt(si, m);
      const n = Math.max(1, Math.min(f.h, Math.round(rows)));
      rect.setXYZW(si, f.x, f.y, f.w, n);
      param.setXYZ(si, (worldH * n) / f.h, mirror, pull !== 0 ? amber + 4 : amber);
      si += 1;
    };
    // drawings keep to whole pixels, so beside the city they are a little too
    // big or too small: by this much
    const down = streetRef.current.p;
    /** up a drawing and up the thing itself are not the same from the map, which
     *  sees it from above; in the street they are */
    const rise = 1 / CE + (1 - 1 / CE) * down;
    const su = h.spriteMat?.uniforms;
    const trueSize = su ? su.uPxY.value * TEXEL : 1;
    const drawn = spriteScale(trueSize, !su || su.uSnap.value > 0.5) / trueSize;
    const pullOf = (on: Perch) => (on.pull ?? 0) * down;
    /** somebody on a drawing that has a place for them: at the right pixel, and
     *  just this side of it (or just behind) */
    const perchAt = (thing: Handles["animSpots"][number], on: Perch, side: 1 | -1, above = 0) => {
      const d0 = thing.drift?.(t);
      if (down > 0) {
        // it has a real height down there, and a real place
        // and it is drawn a little nearer than it is, which is taken back
        const p = turned({ x: on.x, z: on.z }, thing.round ? thing.way ?? 0 : 0);
        const out = (on.out ?? 0) - 0.3;
        p.x += Math.sin(yawRef.current) * out;
        p.z += Math.cos(yawRef.current) * out;
        return {
          x: thing.x + (d0?.x ?? 0) + p.x,
          y: thing.y + (d0?.y ?? 0) + ((on.up + above) * TEXEL * (thing.round === "house" ? 1 / CE : rise)),
          z: thing.z + (d0?.z ?? 0) + p.z,
        };
      }
      const s2 = Math.sin(ELEVATION);
      const c2 = Math.cos(ELEVATION);
      // the drawing was picked for the angle the camera last rested at, but it
      // faces wherever the camera is now: your place on it goes round too
      const yaw = yawRef.current;
      const round = thing.round && h.rounds?.[thing.round];
      const foot = round ? round.view.foot : thing.seen?.(camYaw, t).foot ?? 0;
      // what is worked out in the round has not moved: only you see it otherwise
      const at = turned({ x: on.x * drawn, z: on.z * drawn }, round ? thing.way ?? 0 : yaw - camYaw);
      const ax = Math.sin(yaw);
      const az = Math.cos(yaw);
      const up = shownUp(on.up + above, foot, drawn) * TEXEL;
      const near = (foot * TEXEL) / s2;
      // slid along the line of sight, which moves nothing in the picture
      const d = c2 * c2 * (near - at.x * ax - at.z * az) + c2 * 0.1 * side - up * s2;
      return {
        x: thing.x + (d0?.x ?? 0) + at.x + ax * d,
        y: (up + d * s2) / c2 + thing.y + (d0?.y ?? 0),
        z: thing.z + (d0?.z ?? 0) + at.z + az * d,
      };
    };
    const perch = (name: string, thing: Handles["animSpots"][number], on: Perch, side: 1 | -1, mirror: number, above = 0, rows = Infinity) => {
      const at = perchAt(thing, on, side, above);
      place(name, at.x, at.y, at.z, (h.spriteFrames[name]?.h ?? 0) * TEXEL, mirror, /^(hero|you)_/.test(name) ? 1 : 0, rows, pullOf(on));
    };
    // on the map a hop leans that way, and nothing shows but that it is in
    // front. Down here the lens is a few steps off: it would leap into your face
    const lean = 1 - down;
    const toCamera = {
      x: Math.sin(yawRef.current) * Math.cos(ELEVATION) * lean, y: Math.sin(ELEVATION) * lean, z: Math.cos(yawRef.current) * Math.cos(ELEVATION) * lean,
    };
    /** drawn in front of your house or the cat's, when that is where they are */
    const bed = nest && heldRef.current?.id !== "nest" ? { x: nest.x, z: nest.z, way: NEST_WAY, ...NEST_SIZE[ornArt(nest) as NestArt] } : null;
    const clear = <T extends { x: number; y: number; z: number }>(p: T): T => {
      if (streetRef.current.p > 0) return p; // a real lens has nothing to put right
      const k = Math.max(
        house ? beforeHouse(house, p, yawRef.current, ELEVATION) : 0,
        bed ? beforeHouse(bed, p, yawRef.current, ELEVATION) : 0,
      );
      return k > 0 ? { ...p, x: p.x + toCamera.x * k, y: p.y + toCamera.y * k, z: p.z + toCamera.z * k } : p;
    };
    /** on the side of the film where the chairs are, not behind it */
    const inFront = (thing: Handles["animSpots"][number]) => Math.cos(yawRef.current - (thing.way ?? 0)) > -0.1;
    /** somebody facing that way, as the lens has them */
    const turnedTo = (facing: number): { dir: "S" | "E" | "N"; mirror: 0 | 1 } => {
      const by = facing - yawRef.current;
      const [x, z] = [Math.sin(by), Math.cos(by)];
      return Math.abs(x) >= Math.abs(z) - 1e-6 ? { dir: "E", mirror: x < 0 ? 1 : 0 } : { dir: z > 0 ? "S" : "N", mirror: 0 };
    };
    /** which way across the screen */
    const leftward = (from: Ground, to: Ground) =>
      (to.x - from.x) * Math.cos(camYaw) - (to.z - from.z) * Math.sin(camYaw) < 0 ? 1 : 0;
    // what you are carrying is drawn where your finger has it, before the roofs
    const inHand = (id?: string) => (id !== undefined && heldRef.current?.id === id ? heldRef.current.off : null);
    const playing = !encRef.current && outingRef.current?.phase === "there" && isToy(outingRef.current.id) ? outingRef.current : null;
    /** turned with the ground it stands on, a frame at a time */
    const stand = (id: RoundId, at: Ground & { y: number }, what: string, draw: (into: Uint8Array, yaw: number) => View, front = 0) => {
      const own = h.rounds?.[id];
      if (!own) return;
      const yaw = yawRef.current;
      const wanted = `${yaw} ${what}`;
      if (own.drawn !== wanted) {
        own.view = draw(own.tex.image.data as Uint8Array, yaw);
        own.tex.needsUpdate = true;
        own.drawn = wanted;
      }
      const { w: wide, h: high, foot } = own.view;
      const near = (foot * TEXEL) / Math.sin(ELEVATION);
      own.mesh.visible = true;
      own.mesh.setMatrixAt(0, m.makeTranslation(at.x + Math.sin(yaw) * near, at.y, at.z + Math.cos(yaw) * near));
      own.mesh.instanceMatrix.needsUpdate = true;
      const [r, q] = [own.mesh.geometry.getAttribute("aRect"), own.mesh.geometry.getAttribute("aParam")];
      r.setXYZW(0, 0, 0, wide, high);
      q.setXYZ(0, high * TEXEL, 0, front);
      r.needsUpdate = q.needsUpdate = true;
    };
    /** furniture: along the streets, whichever way you look at it. On the way
     *  down it turns there from where it faced the map */
    const faced = streetRef.current.map;
    const along = (to: number) => faced + around(to - faced) * down;
    const half = Math.round(streetRef.current.front / Math.PI) * Math.PI;
    const shop: Record<string, THREE.Matrix4[]> = {};
    const [euler, quat] = [new THREE.Euler(), new THREE.Quaternion()];
    /** something put together out of parts that move. `way`: which way it faces */
    const setUp = (pieces: Piece[], x: number, y: number, z: number, way: number, tall = rise) => {
      const base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), quat.setFromEuler(euler.set(0, way, 0)), new THREE.Vector3(TEXEL, TEXEL * tall, TEXEL));
      for (const { name, at, turn, long } of pieces) {
        const own = new THREE.Matrix4().compose(new THREE.Vector3(...at), quat.setFromEuler(euler.set(...(turn ?? [0, 0, 0]), "YXZ")), new THREE.Vector3(long ?? 1, 1, 1));
        (shop[name] ??= []).push(own.premultiply(base));
      }
      euler.order = "XYZ";
    };
    const furnish = (name: string, x: number, y: number, z: number, way = half): boolean => {
      if (down === 0 || !isBuilt(name)) return false;
      setUp([{ name, at: [0, 0, 0] }], x, y, z, name.startsWith("rail_") ? way : along(way));
      return true;
    };
    /** the same, put up in the round. `tall`: how high a unit of it is; `px`: it
     *  is measured in drawn pixels; `shape` and `what`: when to build it anew,
     *  and when to paint it */
    const erect = (id: SolidId, at: Ground & { y: number }, way: number, tall: number, px: boolean, shape: string, what: string, make: () => Strip[]) => {
      let own = h.solids[id];
      if (!own || own.built !== shape || own.drawn !== what) {
        const strips = make();
        if (!own) {
          own = { mesh: new THREE.Mesh(solidShape(strips), solidInk(h, solidPaint(strips))), built: shape, drawn: what };
          own.mesh.frustumCulled = false;
          h.scene.add(own.mesh);
          h.solids[id] = own;
        } else {
          if (own.built !== shape) {
            own.mesh.geometry.dispose();
            own.mesh.geometry = solidShape(strips);
          }
          const u = own.mesh.material.uniforms.uTex;
          (u.value as THREE.DataTexture).dispose();
          u.value = solidPaint(strips);
        }
        own.built = shape;
        own.drawn = what;
      }
      const wide = px ? TEXEL : 1;
      own.mesh.visible = true;
      own.mesh.position.set(at.x, at.y, at.z);
      own.mesh.rotation.y = way;
      own.mesh.scale.set(wide, tall * wide, wide);
    };
    /** somebody drawn, stood inside one of them: not a step nearer than they are */
    const inside = (name: string, at: Ground & { y: number }, way: number, on: { x: number; y: number; z: number }, mirror = 0, rows = Infinity) => {
      const p = turned({ x: on.x, z: on.z }, way);
      const yaw = yawRef.current;
      place(name, at.x + p.x - Math.sin(yaw) * 0.3, at.y + on.y, at.z + p.z - Math.cos(yaw) * 0.3, (h.spriteFrames[name]?.h ?? 0) * TEXEL, mirror, 0, rows);
    };
    for (const own of Object.values(h.solids)) own.mesh.visible = false;
    /** everything with a front of its own on the map keeps the one it had when
     *  you came down, and eases into the next on the way up */
    const front = streetRef.current.map + around(streetRef.current.front - streetRef.current.map) * down;
    /** true once it is standing there */
    const putUp = (sp: Handles["animSpots"][number]): boolean => {
      const d = sp.drift?.(t);
      const at = { x: sp.x + (d?.x ?? 0), y: sp.y + (d?.y ?? 0), z: sp.z + (d?.z ?? 0) };
      switch (sp.solid) {
        case "house":
          erect("house", at, 0, 1, false, "house", houseRef.current, () => houseSolid(houseRef.current));
          setUp(housePieces(), at.x, at.y, at.z, 0, 1);
          return true;
        case "cinema": {
          const n = cinemaFrame(t);
          const way = sp.way ?? 0;
          erect("cinema", at, way, CE * rise, false, "cinema", `${n}`, () => cinemaSolid(n));
          setUp([{ name: `film_light#${cinemaGlow(n)}`, at: [0, 0, 0] }], at.x, at.y, at.z, way);
          const rel = yawRef.current - way;
          const c = Math.cos(rel);
          const look = c > 0.4 ? "N" : c < -0.4 ? "S" : "E"; // they look at the film, not at you
          CINEMA_CROWD.forEach((on, i) => inside(`crowd_${i}_${look}`, at, way, { ...on, y: on.y * CE * rise }, look === "E" && Math.sin(rel) < 0 ? 1 : 0));
          return true;
        }
        case "tram":
          erect("tram", at, 0, 1, false, "tram", "tram", tramSolid);
          setUp(tramPieces(tramDoors(t), at.x), at.x, at.y, at.z, 0, 1);
          return true;
        case "carousel": {
          const n = carouselStep(t);
          setUp(carouselPieces(t), at.x, at.y, at.z, front);
          const flag = turned({ x: 0.26, z: 0 }, yawRef.current);
          inside(`pennant_${n % 4 < 2 ? 0 : 1}`, at, 0, { ...flag, y: 72 * TEXEL * rise });
          return true;
        }
        case "rocket": {
          // the fins stay on their own corners, whichever side the window is
          const skew = Math.round(front / (Math.PI / 4)) % 2 ? Math.PI / 4 : 0;
          erect("rocket", at, front, rise, true, `${skew}`, `${skew}`, () => rocketSolid(skew));
          if (rocketAt(t, flightRef.current).fire) {
            const name = `rocket_flame_${Math.floor(t * 11) % 3}`;
            inside(name, at, 0, { x: 0, y: (3 * rise - (h.spriteFrames[name]?.h ?? 0)) * TEXEL, z: 0 });
          }
          return true;
        }
        case "gantry": {
          const holding = flightFrom(t, flightRef.current) === null;
          erect("gantry", at, 0, rise, true, `${holding}`, `${holding}`, () => gantrySolid(holding));
          return true;
        }
        case "observatory": {
          erect("observatory", at, front, rise, true, "tower", "tower", towerSolid);
          setUp(domePieces(domeOpen(t), t), at.x, at.y, at.z, front);
          return true;
        }
        default:
          return false;
      }
    };
    for (const own of Object.values(h.rounds ?? {})) own.mesh.visible = false;
    const mineAt = h.animSpots.find((s) => s.id === "house");
    if (mineAt && down === 0) stand("house", mineAt, houseRef.current, (into, yaw) => drawHouse(into, yaw, houseRef.current));
    const film = h.animSpots.find((s) => s.id === "cinema");
    if (film && down === 0) {
      const off = inHand("cinema");
      const n = cinemaFrame(t);
      stand("cinema", { x: film.x + (off?.x ?? 0), y: film.y + (off?.y ?? 0), z: film.z + (off?.z ?? 0) }, `${n} ${film.way}`,
        (into, yaw) => drawCinema(into, yaw - (film.way ?? 0), n), off ? 2 : 0);
    }
    // street ornaments: bought once, standing every night
    for (const orn of ornamentsRef.current) {
      const off = inHand(orn.id);
      // you are out on it
      const rider = encRef.current ? null : outingRef.current;
      if (orn.id === "bicycle" && rider?.id === "bicycle" && rider.phase === "there" && t - rider.since >= HOP) continue;
      // with you on it, it is another drawing: a seat out, or the stool pulled up
      const used = playing && playing.id === orn.id && playing.bench?.x === orn.x && playing.bench.z === orn.z;
      const art = !used ? ornArt(orn)
        : playing.id === "swing" ? swingName(swingAt(t - playing.since - HOP, (playing.until ?? Infinity) - t).dx)
        : playing.id === "piano" ? (down > 0 ? `orn_piano_open#${keyAt(beatRef.current) ?? ""}` : "orn_piano_open") : ornArt(orn);
      // at home: awake for a while, and then not
      const at = orn.id === "nest" && !off ? petRef.current?.play : null;
      if (orn.id === "nest") {
        const asleep = at?.what === "nest" && at.since !== null && t - at.since > 4;
        const cat = at?.what !== "nest" || at.since === null ? null
          : !asleep ? "pet_S_i" : art === "orn_petbox" ? "pet_curl" : "pet_S_shut";
        if (down > 0) {
          const bed = { x: orn.x, y: 0, z: orn.z };
          const kind = art as NestArt;
          erect("nest", bed, NEST_WAY, CE * rise, false, art, art, () => nestSolid(kind));
          const on = NEST_CAT[kind];
          if (cat) inside(cat, bed, NEST_WAY, { x: 0, y: (cat === "pet_curl" ? 0.3 : on.up) * CE * rise, z: on.near }, 0, on.rows);
          continue;
        }
        stand("nest", { x: orn.x + (off?.x ?? 0), y: off?.y ?? 0, z: orn.z + (off?.z ?? 0) }, `${art} ${cat} ${petArtRef.current.worn}`,
          (into, yaw) => drawNest(into, yaw, art as NestArt, cat && petArtRef.current.rows[cat]), off ? 2 : 0);
        continue;
      }
      if (down > 0 && orn.id === "swing") {
        setUp(swingPieces(used ? swingLean(t - playing.since - HOP, (playing.until ?? Infinity) - t) : null, t), orn.x, 0, orn.z, along(half));
        continue;
      }
      if (down > 0 && orn.id === "bicycle") {
        setUp(bikePieces(0), orn.x, 0, orn.z, along(half));
        continue;
      }
      if (furnish(art, orn.x, 0, orn.z)) continue;
      place(art, orn.x + (off?.x ?? 0), off?.y ?? 0, orn.z + (off?.z ?? 0), spriteHeight(art), 0, off ? 2 : 0);
    }
    for (let i = 0; i < h.creatures.length; i += 1) {
      const c = h.creatures[i];
      let p = poses[i];
      // screen-space heading relative to the settled camera yaw picks the
      // drawing: |right| wins ties so street walkers show their profile
      const rel = p.facing - camYaw;
      const sx = Math.sin(rel);
      const sz = Math.cos(rel);
      let dir: "S" | "E" | "N" = "E";
      let mirror = 0;
      if (Math.abs(sx) >= Math.abs(sz) - 1e-6) {
        mirror = sx < 0 ? 1 : 0;
      } else {
        dir = sz > 0 ? "S" : "N";
      }
      const beat = Math.floor(p.phase / Math.PI) % 2 === 0 ? "a" : "b";
      const out = c.kind === "you" && !enc ? outingRef.current : null;
      const venue: Handles["animSpots"][number] | undefined = out?.phase !== "there" || out.id === "house" ? undefined
        : out.bench ? { ...out.bench, y: 0, frames: [], pick: () => 0 }
        : h.animSpots.find((s) => s.id === out.id);
      if (c.kind === "you") hopRef.current = hopStep(hopRef.current, Boolean(out && venue && !overhead(out.id)), t);
      if (out && venue && !overhead(out.id)) {
        // sat down, or aboard: part of that picture for as long as it lasts
        const age = t - out.since;
        /** where you sit, and the drawing for it: `over` is how high above it a
         *  thought hangs, `rows` how much of a drawing of all of you shows */
        let seat: { name: string; on: Perch; side: 1 | -1; mirror: number; over: number; rows?: number; heart?: boolean } | null = null;
        const way = standsAt(out.id);
        /** sat on something, whichever side of you this is */
        const sat = (facing: number, side = "hero_swing_1") => {
          const { dir, mirror: flip } = turnedTo(facing);
          return { name: dir === "S" ? "hero_bench" : dir === "N" ? "hero_bench_N" : side, mirror: flip };
        };
        if (out.id === "tram" && down > 0) {
          // at the back of the roof, with your cat before you
          const ahead = (-out.end * Math.PI) / 2;
          const { dir, mirror: flip } = turnedTo(ahead);
          // seen from in front, what it takes its power with is not over your face
          const pull = 0.9 * Math.max(0, Math.cos(yawRef.current - ahead) + 0.2);
          seat = { name: `you_${dir}_i`, on: { x: out.end * 0.75, z: 0, up: TRAM_TOP / rise, pull }, side: 1, mirror: flip, over: ROOF_YOU + 1, rows: ROOF_YOU };
        } else if (out.id === "tram") {
          // head and shoulders out of the roof, facing the way it goes
          const ahead = (-out.end * Math.PI) / 2 - camYaw;
          const [ex, ez] = [Math.sin(ahead), Math.cos(ahead)];
          const look = Math.abs(ex) >= Math.abs(ez) - 1e-6 ? "E" : ez > 0 ? "S" : "N";
          seat = { name: `you_${look}_i`, on: tramRoof(camYaw), side: 1, mirror: look === "E" && ex < 0 ? 1 : 0, over: ROOF_YOU + 1, rows: ROOF_YOU };
        } else if (out.id === "rocket") {
          if (venue.pick(t) >= 0) seat = { name: "hero_window", on: porthole(camYaw), side: 1, mirror: 0, over: 0 };
        } else if (out.id === "ferris" || out.id === "balloon") {
          // over the roofs you look where the lens does
          // down in the street you face the way you were looking when you got on
          if (out.id === "ferris" && wheelFaceRef.current.since !== out.since)
            wheelFaceRef.current = { since: out.since, facing: Math.cos(way - yawRef.current) < 0 ? way : way + Math.PI };
          const seen = turnedTo(wheelFaceRef.current.facing);
          const from = down > 0 && out.id === "ferris" ? `you_${seen.dir}_i` : "you_S_i";
          const mine = cabinNow(t, out.since);
          seat = {
            name: from, side: 1, mirror: down > 0 && out.id === "ferris" ? seen.mirror : 0, ...(out.id !== "balloon" && down > 0 ? { over: CABIN_YOU + 1, rows: CABIN_YOU } : { over: ROOF_YOU + 1, rows: ROOF_YOU }),
            on: out.id === "balloon" ? basket(camYaw) : down > 0 ? { ...skyward(way, mine.across, mine.up - 2), pull: 0.14 } : { ...cabin(way, t, out.since), out: 0.3 },
          };
        } else if (out.id === "observatory") {
          // in at the door, up the stairs, and out from behind the rail
          const left = (out.until ?? Infinity) - t;
          const shown = Math.min(age, left) - STAIRS;
          if (shown > 0) {
            const { dir: to, mirror: flip } = down > 0 ? turnedTo(way + Math.PI / 2) : { dir: "E", mirror: 0 };
            perch(`hero_rail_${to}`, venue, down > 0 ? onWalk(way) : balcony(way), 1, flip, 0, 16 * Math.min(1, shown / 0.3));
          } else {
            const door = perchAt(venue, doorstep(way), 1);
            const on = hopAt(hopRef.current, door, t, toCamera, 0);
            if (on) place(`you_N_${Math.floor(age * 6) % 2 ? "a" : "b"}`, on.x, on.y, on.z, spriteHeight("you_N_a"), 0, 1);
            else last.set(door.x, door.y, door.z);
          }
          const m = age > 4 ? meteorAt(t) : null;
          hopRef.current.last = { x: last.x, y: last.y, z: last.z };
          if (m) perch(METEORS[m.step], venue, skyward(camYaw, m.across, m.up), 1, 0);
        } else if (isToy(out.id)) {
          const on = (at: { across: number; up: number }) => skyward(way, at.across, at.up);
          const since = age - HOP;
          if (out.id === "swing") {
            const s2 = swingAt(since, (out.until ?? Infinity) - t);
            const as = down > 0 ? sat(way + Math.PI / 2, `hero_swing_${s2.pose}`) : { name: `hero_swing_${s2.pose}`, mirror: 0 };
            seat = { ...as, on: { ...on(swingSeat(s2)), out: 0.14 }, side: 1, over: 21 };
            if (down > 0) {
              // out to the front and back again, the way it hangs
              const lean = swingLean(since, (out.until ?? Infinity) - t);
              const { near, up } = swingAtLean(lean);
              const { dir: to, mirror: flip } = turnedTo(way);
              const pose = lean > 0.17 ? 2 : lean > -0.17 ? 1 : 0;
              Object.assign(seat, { name: to === "E" ? `hero_swung_${pose}` : to === "S" ? "hero_bench" : "hero_bench_N", mirror: flip });
              seat.on = {
                x: -SWING.apart * TEXEL * Math.cos(way) + near * TEXEL * Math.sin(way), z: SWING.apart * TEXEL * Math.sin(way) + near * TEXEL * Math.cos(way),
                up: up - (to === "E" ? 3 : 5.5), out: to === "E" ? 0.72 : 0.24,
              };
            }
          } else if (out.id === "slide") {
            const s2 = slideAt(since);
            const step = Math.floor(since * 6) % 2 ? "a" : "b";
            seat = {
              name: s2.pose === "climb" ? `you_N_${step}` : s2.pose === "peek" ? "you_E_i" : s2.pose === "down" ? "hero_slide" : s2.pose === "land" ? "you_S_i" : `you_E_${step}`,
              on: on(s2), side: 1, mirror: s2.pose === "back" ? 1 : 0, over: 25, ...(s2.pose === "peek" && { rows: 15 }),
              heart: s2.pose === "land",
            };
            if (down > 0) {
              // the ladder is up one end of it, and you come down the other
              const { dir: to, mirror: flip } = s2.pose === "land" ? { dir: "S", mirror: 0 as const } : turnedTo(way + (s2.pose === "back" ? -1 : 1) * (Math.PI / 2));
              const at = onSlide(s2.pose, s2.k);
              seat.on = { ...on(at), out: 0.3 };
              if (s2.pose === "back") {
                // round this side of it
                seat.on.x += Math.sin(way) * Math.sin(s2.k * Math.PI) * 0.95;
                seat.on.z += Math.cos(way) * Math.sin(s2.k * Math.PI) * 0.95;
              }
              seat.mirror = flip;
              seat.rows = undefined;
              if (s2.pose === "climb") seat.name = to === "S" ? `you_S_${step}` : `hero_climb_${to}_${Math.floor(s2.k * 10) % 2}`;
              else if (s2.pose === "peek" || s2.pose === "down") seat.name = to === "S" ? "hero_bench" : to === "N" ? "hero_bench_N" : "hero_slide";
              else if (s2.pose === "back" && to !== "E") seat.name = `you_${to}_${step}`;
              if (s2.pose === "land" && s2.k < 0.5) {
                const dust = perchAt(venue, { ...on(at), out: 0.5 }, 1);
                const name = `dust_${Math.floor(s2.k * 6)}`;
                place(name, dust.x, dust.y, dust.z, (h.spriteFrames[name]?.h ?? 0) * TEXEL, 0, 1);
              }
            }
          } else {
            const beat = tuneBeat(since - SINK);
            if (beat !== beatRef.current) {
              const key = keyAt(beat);
              if (key !== null) onKeyRef.current?.(key);
            }
            beatRef.current = beat;
            // it stands before the keys: on the map that is further down, here it
            // is nearer
            const stool = { ...on({ across: STOOL_AT.across, up: 0 }) };
            stool.x += Math.sin(way) * 0.62;
            stool.z += Math.cos(way) * 0.62;
            if (!furnish("piano_stool", venue.x + stool.x, 0, venue.z + stool.z)) perch("piano_stool", venue, on(STOOL_AT), 1, 0);
            for (const n of notesAt(since - SINK)) {
              const q = perchAt(venue, on(n), 1);
              // by your ear they are half the size they are from the map
              if (down > 0) place(n.name, q.x, q.y + 0.25, q.z, (h.spriteFrames[n.name]?.h ?? 0) * TEXEL * 0.5, 0, 0);
              else perch(n.name, venue, on(n), 1, 0);
            }
            seat = { name: `hero_piano_${Math.max(0, beat) % 2}`, on: on(PIANO_SEAT), side: 1, mirror: 0, over: 19, heart: false };
            if (down > 0) {
              const { dir: to, mirror: flip } = turnedTo(way + Math.PI);
              // sat up straight, so that your hands come down on the keys
              seat.on = { ...stool, up: to === "N" ? 7 : to === "E" ? 3.5 : 0, out: 0.06 };
              seat.mirror = flip;
              seat.name = to === "S" ? "hero_bench" : `hero_keys_${to}_${Math.max(0, beat) % 2}`;
            }
          }
        } else if (out.id === "bicycle") {
          const here = { ...venue, ...(age < MOUNT ? out.bench : out.at) };
          const saddle = perchAt(here, skyward(camYaw, 0, SADDLE), 1);
          if (age < HOP) {
            const up = hopAt(hopRef.current, saddle, t, toCamera) ?? saddle;
            place("you_E_a", up.x, up.y, up.z, spriteHeight("you_E_a"), leftward(hopRef.current.from ?? saddle, saddle), 1);
            hopRef.current.last = up;
          } else {
            if (down > 0) {
              // here it is a real one, and you are drawn on it, feet and all
              const rode = out.ride?.rode ?? 0;
              setUp(bikePieces(rode), here.x, 0, here.z, p.facing - Math.PI / 2);
              const you = onRealBike(p.facing - yawRef.current, rode);
              const q = perchAt(here, { x: 0, z: 0, up: 1, out: 0.3 }, 1);
              place(you.name, q.x, q.y, q.z, (h.spriteFrames[you.name]?.h ?? 0) * TEXEL, you.mirror, 0);
              last.set(here.x, 0, here.z);
            }
            const way = headed(p.facing - yawRef.current);
            const name = rideFrame(way.way, out.ride?.rode ?? 0);
            // the nearer wheel is lower on the screen than the spot it is on
            const near = (RIDE_FOOT * TEXEL) / Math.sin(ELEVATION);
            const by = down > 0
              // here the wheels are on the ground, wherever they are drawn
              ? { x: here.x, y: -bareRows(name) * TEXEL, z: here.z }
              : clear({ x: here.x + Math.sin(yawRef.current) * near, y: 0, z: here.z + Math.cos(yawRef.current) * near });
            if (down === 0) place(name, by.x, by.y, by.z, h.spriteFrames[name].h * TEXEL, way.mirror, 0);
            hopRef.current.last = saddle;
            const over = skyward(camYaw, 0, RIDE_ROWS + 1);
            const bell = out.ride ? bellAt(out.ride, t) : null;
            if (out.asked !== undefined && t - out.asked < 1.8) perch("emote_notice", here, over, 1, 0);
            else if (bell !== null) perch("emote_bell", here, over, 1, bell);
            else if (age > MOUNT && age < 3.2) perch("emote_heart", here, over, 1, 0);
          }
        } else if (out.id === "bench") {
          seat = { name: "hero_bench", on: benchSeat(way), side: 1, mirror: 0, over: 24 };
          if (down > 0) {
            const rel = yawRef.current - way;
            Object.assign(seat, behindBench(rel) ? { name: "hero_bench_N" } : sat(way));
            seat.on.pull = clearOfBench(rel, BENCH_YOU, seat.name === "hero_bench");
            // on the seat and not on the ground before it; from behind, no lower
            // than lets you be seen over the back of it
            seat.on.up = seat.name === "hero_bench_N" ? 5 : 3;
          }
        } else if (out.id === "carousel") {
          // whichever horse was at the front when you got there
          const horse = out.horse ?? nearestHorse(out.since);
          const { name, mirror: turnedRound, behind } = riderSeen(t, horse, down > 0 ? way - yawRef.current : 0);
          seat = { name, on: { ...horseBack(way, t, horse), out: 0.08 }, side: behind ? -1 : 1, mirror: turnedRound, over: 24 };
          if (down > 0) {
            const s2 = onHorse(t, horse);
            const { dir: to, mirror: flip } = turnedTo(way + s2.angle + Math.PI / 2);
            const at = turned({ x: s2.across * TEXEL, z: s2.near * TEXEL }, way);
            // your near leg is this side of it
            Object.assign(seat, { name: `hero_ride_${to}`, mirror: flip, side: 1, on: { ...at, up: s2.up, out: to === "E" ? 0.56 : 0.3 } });
          }
        } else {
          // eyes on the screen: from its corners that is your back, like the rest
          const gaze = (venue.way ?? 0) + Math.PI - camYaw;
          const back = Math.abs(Math.sin(gaze)) > 0.9 ? "E" : Math.cos(gaze) > 0 ? "S" : "N";
          seat = { name: `you_${back}_i`, on: cinemaSeat, side: inFront(venue) ? 1 : -1, mirror: back === "E" && Math.sin(gaze) < 0 ? 1 : 0, over: 17, rows: 15 };
        }
        // in the air you are where you are drawn. (What was drawn last may be
        // somebody else: the lens went off after them, and came back)
        seatRef.current = seat ? hopRef.current.last : { x: last.x, y: last.y, z: last.z };
        if (seat) {
          const to = perchAt(venue, seat.on, seat.side);
          const up = hopAt(hopRef.current, to, t, toCamera);
          if (up) {
            place("you_E_a", up.x, up.y, up.z, spriteHeight("you_E_a"), leftward(hopRef.current.from!, to), 1, Infinity, pullOf(seat.on));
            hopRef.current.last = up;
            seatRef.current = up;
          } else {
            // feet first, and then down into it
            const sunk = Math.min(1, (t - hopRef.current.since - HOP) / SINK);
            const rows = seat.rows && seat.rows + (h.spriteFrames[seat.name].h - seat.rows) * (1 - sunk);
            place(seat.name, to.x, to.y, to.z, (h.spriteFrames[seat.name]?.h ?? 0) * TEXEL, seat.mirror, 1, rows, pullOf(seat.on));
            hopRef.current.last = to;
            seatRef.current = to;
            // heard you: down as soon as it can
            if (out.asked !== undefined && t - out.asked < 1.8) perch("emote_notice", venue, seat.on, 1, 0, seat.over);
            else if (seat.heart ?? (out.id !== "rocket" && age > HOP + SINK && age < 3.2)) perch("emote_heart", venue, seat.on, seat.side, 0, seat.over);
          }
        }
        continue;
      }
      if (c.kind === "bird") {
        // the sky lanes belong to little courier ships out here
        const y = p.y + Math.sin(p.phase * 0.5) * 0.3;
        place(`ship_E_${beat}`, p.x, y, p.z, SPRITE_WORLD_H.ship, mirror, 0);
        continue;
      }
      // population tide: people sleep; cats, the dog and you do not.
      // Never the one you're TALKING to, never tonight's quest giver
      // (a 1 a.m. ceremony once culled the guide mid-sentence), and the
      // showcase city keeps its full cast at every hour
      if (c.kind === "person") {
        const talkingTo = enc !== null && c.key === enc.key;
        const giver = stateRef.current.quest?.key === c.key;
        if (!talkingTo && !giver && !overtureDoneRef.current) {
          const hr = new Date(clock.wall(now)).getHours();
          const fr = hr < 5 ? 15 : hr < 8 ? 50 : hr < 17 ? 85 : 100;
          if ((c.seed >>> 3) % 100 >= fr) continue;
        }
      }
      let frame = walkFrame(c.kind, p.moving, p.phase);
      if (c.kind === "you") {
        // off again: down to wherever you are walking by now
        const down = hopAt(hopRef.current, p, t, toCamera);
        if (down) {
          p = { ...p, ...down };
          frame = "a";
        }
        hopRef.current.last = { x: p.x, y: p.y, z: p.z };
        if (houseRef.current === "home") continue; // in there somewhere
        p = clear(p);
      }
      // wardrobe variety: each resident keeps one of twelve looks for life
      const look2 = c.kind === "person" ? `npc${c.seed % CITIZENS.length}` : c.kind;
      // two people talking are the scene: no tower may stand in front of them
      const front = enc && enc.blend > 0 && (c.kind === "you" || c.key === enc.key) ? 2 : 0;
      let sname = `${look2}_${dir}_${frame}`;
      // standing people facing you blink now and then
      if (
        !p.moving &&
        dir === "S" &&
        (c.kind === "person" || c.kind === "you") &&
        blinks(t, c.seed, clock.isHeld())
      ) {
        sname = `${look2}_S_i_blink`;
      }
      // a sitting cat flicks its tail now and then
      if (!p.moving && c.kind === "cat" && (t + (c.seed % 5)) % 3.7 < 0.35) sname = `cat_${dir}_f`;
      if (out && venue) {
        if (w !== "rain") sname = `you_up_${dir}`; // nobody looks up from under an umbrella
        if (t - out.since < 1.8) place("emote_notice", p.x, p.y + SPRITE_WORLD_H.you + (w === "rain" ? LID * TEXEL : 0) + 0.15, p.z, spriteHeight("emote_notice"), 0, 0);
      }
      if (!h.spriteFrames[sname]) sname = `${look2}_${dir}_i`;
      const umbrella = w === "rain" && (c.kind === "person" || c.kind === "you") ? wetName(sname, Math.floor(t * 9) % DRIPS) : "";
      const wet = Boolean(h.spriteFrames[umbrella]);
      if (wet) sname = umbrella;
      place(
        sname,
        p.x,
        p.y,
        p.z,
        // the frame's own height, not the kind's: frames differ by a row, and
        // that row once tipped a walking cat onto the next whole scale
        wet ? h.spriteFrames[sname].h * TEXEL : spriteHeight(sname),
        mirror,
        (c.kind === "you" && !wet ? 1 : 0) + front, // under an umbrella only you are amber, and that is in the drawing
      );
      /** where a thought hangs: clear of the umbrella, if there is one */
      const over = p.y + SPRITE_WORLD_H[c.kind] + (wet ? LID * TEXEL : 0);
      const em = stateRef.current.emote;
      if (em && em.key === c.key && now < em.until) {
        place(em.icon, p.x, over + 0.15, p.z, spriteHeight(em.icon), 0, front);
      }
      // it is not here yet
      if (c.kind === "you" && out?.phase === "wait" && t - out.since > 0.5) {
        // clear of the tallest hat there is
        const dots = `emote_wait_${1 + (Math.floor((t - out.since) * 2) % 3)}`;
        place(dots, p.x, over + 0.45, p.z, spriteHeight(dots), 0, 0);
      }
      if (enc && enc.phase === "walk" && c.key === enc.key && !(em && em.key === c.key && now < em.until)) {
        place("emote_notice", p.x, over + 0.15, p.z, spriteHeight("emote_notice"), 0, front);
      }
      const q = stateRef.current.quest;
      if (q && !q.done && !stillRef.current && q.key === c.key && !(enc && enc.key === c.key)) {
        place("emote_question", p.x, over + 0.15, p.z, spriteHeight("emote_question"), 0, 0);
      }
    }
    if (w === "rain") {
      // where the drops come down: each in its own time, and never twice in one place
      const view = Math.max(9, (h.camera.right - h.camera.left) * 1.3);
      const wide = view * (1 - down) + 13 * down;
      const ahead = 3.5 * down; // in the street you look on from where you are
      const mx = viewCenterRef.current.x - Math.sin(yawRef.current) * ahead;
      const mz = viewCenterRef.current.z - Math.cos(yawRef.current) * ahead;
      const many = Math.round(LANDINGS[0] * (1 - down) + LANDINGS[1] * down);
      const chance = (n: number, k: number) => { const v = Math.sin(n * k) * 43758.5453; return v - Math.floor(v) - 0.5; };
      for (let i = 0; i < many; i += 1) {
        const life = t * 1.9 + i * 0.6180339;
        const turn = Math.floor(life);
        const step = Math.floor((life - turn) * 8);
        if (step > 3) continue;
        const name = `drop_${step}`;
        const tall = (h.spriteFrames[name]?.h ?? 0) * TEXEL * (1 - 0.35 * down);
        place(name, mx + chance((turn % 997) * 91 + i, 12.9898) * wide, 0.02, mz + chance((turn % 997) * 57 + i, 78.233) * wide, tall, 0, 0);
      }
    }
    const cat = petRef.current;
    petHeadRef.current = null;
    if (cat) {
      const tall = (name: string) => (h.spriteFrames[name]?.h ?? 0) * TEXEL;
      const head = (name: string) => { petHeadRef.current = { x: last.x, y: last.y + tall(name), z: last.z }; };
      const seat = mine?.bench ? { ...mine.bench, y: 0, frames: [], pick: () => 0 } : mine && h.animSpots.find((s) => s.id === mine.id);
      const stands = mine ? standsAt(mine.id) : camYaw;
      /** in the street it is seen from every side; its eyes shut only from the front */
      const petTo = (facing: number): [name: string, mirror: number] => {
        const { dir, mirror: flip } = turnedTo(facing);
        return [`pet_${dir}_${dir === "S" && petted ? "shut" : flick && dir !== "N" ? "f" : "i"}`, flip];
      };
      const beside = (on: Perch, right: number, up: number): Perch => ({
        x: on.x + Math.cos(stands) * right * TEXEL, z: on.z - Math.sin(stands) * right * TEXEL, up: on.up + up,
      });
      const flick = (t + 1.3) % 3.7 < 0.35;
      const seated = Boolean(mine && seat && (mine.id === "tram" || mine.id === "cinema" || mine.bench));
      petHopRef.current = hopStep(petHopRef.current, seated, t);
      const hop = petHopRef.current;
      /** in the air on the way to a seat, and once there, sat in it */
      const settle = (name: string, on: Perch, side: 1 | -1, mirror: number, rows?: number) => {
        const to = perchAt(seat!, on, side);
        const up = hopAt(hop, to, t, toCamera);
        if (up) place("pet_E_a", up.x, up.y, up.z, tall("pet_E_a"), leftward(hop.from!, to), 0, Infinity, pullOf(on));
        else place(name, to.x, to.y, to.z, tall(name), mirror, 0, rows, pullOf(on));
        hop.last = { x: last.x, y: last.y, z: last.z };
        petHeadRef.current = { x: last.x, y: last.y + Math.min(tall(name), (rows ?? Infinity) * TEXEL), z: last.z };
      };
      if (mine && seat && mine.id === "tram" && down > 0) {
        const [name, flip] = petTo((-mine.end * Math.PI) / 2);
        settle(name, { x: -mine.end * 0.95, z: 0, up: TRAM_TOP / rise }, 1, flip, ROOF_PET);
      } else if (mine && seat && mine.id === "tram") {
        settle(petted ? "pet_S_shut" : flick ? "pet_S_f" : "pet_S_i", tramRoof(camYaw, true), 1, 0, ROOF_PET);
      } else if (mine && seat && mine.id === "cinema") {
        const rel = (seat.way ?? 0) + Math.PI - camYaw;
        const back = Math.abs(Math.sin(rel)) > 0.9 ? "E" : Math.cos(rel) > 0 ? "S" : "N";
        const name = `pet_${back}_${petted && back === "S" ? "shut" : flick && back !== "N" ? "f" : "i"}`;
        settle(name, cinemaCat, inFront(seat) ? 1 : -1, back === "E" && Math.sin(rel) < 0 ? 1 : 0);
      } else if (mine && seat && isToy(mine.id)) {
        // on the ground beside it, looking on
        const { across, up } = TOY_CAT[mine.id];
        const look = mine.id === "swing" ? "E" : "S";
        const [name, flip] = petTo(stands + (mine.id === "swing" ? Math.PI / 2 : mine.id === "piano" ? -Math.PI / 2 : 0));
        if (down > 0) settle(name, skyward(stands, across, 0), 1, flip);
        else
        settle(petted ? "pet_S_shut" : `pet_${look}_${flick ? "f" : "i"}`, skyward(camYaw, across, up), 1, 0);
      } else if (mine?.bench && seat) {
        const wide = ornamentsRef.current.some((o) => o.id === "bench" && Math.hypot(o.x - seat.x, o.z - seat.z) < 0.1);
        // family: up on your lap, and asleep before you know it
        const lap = care.close === 3 && t - mine.since > 3;
        const name = lap ? "pet_curl" : petted ? "pet_S_shut" : flick ? "pet_S_f" : "pet_S_i";
        const on = beside(skyward(stands, 0, 0), lap ? 1 : 7, lap ? 0 : wide ? 7 : 5);
        if (down > 0) {
          const rel = yawRef.current - stands;
          const behind = behindBench(rel);
          const { dir, mirror: flip } = turnedTo(stands);
          if (lap) {
            // up on your knees: across them from the front, and otherwise it is
            // seen along itself, or your face would be behind it
            const front = dir === "S" && !behind;
            const [right, out] = front ? [6, 0] : [0, LAP.out * TEXEL];
            Object.assign(on, skyward(stands, BENCH_YOU + right, behind ? LAP.back : LAP.up));
            on.x += Math.sin(stands) * out;
            on.z += Math.cos(stands) * out;
            // this side of you, or from behind the far side, wherever it is
            const nearer = right * TEXEL * Math.sin(rel) + out * Math.cos(rel);
            on.pull = clearOfBench(rel, BENCH_YOU, front) - nearer + (behind ? -0.1 : 0.15);
            settle(front ? "pet_curl" : "pet_lap", on, 1, 0);
          } else {
            on.up = 7;
            on.pull = clearOfBench(rel, 7, dir === "S" && !behind);
            settle(behind ? "pet_N_i" : petTo(stands)[0], on, 1, behind ? 0 : flip);
          }
        } else settle(name, on, 1, 0);
      } else if (cat.play?.what === "nest" && cat.play.since !== null && nest) {
        // where its ears are drawn: at the rim of the box, or in the doorway
        petHeadRef.current = { x: nest.x, y: ornArt(nest) !== "orn_pethouse" ? 1.2 : Math.cos(yawRef.current - NEST_WAY) > 0.3 ? 0.5 : 1.9, z: nest.z };
      } else {
        const rel = cat.facing - camYaw;
        const side = Math.abs(Math.sin(rel)) >= Math.abs(Math.cos(rel)) - 1e-6;
        const dir = side ? "E" : Math.cos(rel) > 0 ? "S" : "N";
        const at = cat.play && cat.play.since !== null ? cat.play.what : null;
        const beat = Math.floor(t * 3) % 4;
        const name = at === "mat" ? "pet_curl"
          : at === "post" ? (beat % 2 ? "pet_N_claw" : "pet_N_i")
          : at === "yarn" ? (beat === 1 ? "pet_E_bat" : "pet_E_i")
          : petted ? "pet_S_shut"
          : cat.moving ? `pet_${dir}_${walkFrame("cat", true, petPhase(cat))}`
          : `pet_${dir}_${flick && dir !== "N" ? "f" : "i"}`;
        const down = hopAt(hop, { x: cat.at.x, y: 0, z: cat.at.z }, t, toCamera);
        const by = down ?? clear({ x: cat.at.x, y: 0, z: cat.at.z });
        const shown = down ? `pet_${dir}_a` : name;
        place(shown, by.x, by.y, by.z, tall(shown), at || petted ? 0 : side && Math.sin(rel) < 0 ? 1 : 0, 0);
        hop.last = by;
        head(shown);
      }
      const em = stateRef.current.emote;
      const over = petHeadRef.current as { x: number; y: number; z: number } | null;
      if (em && petted && over) place(em.icon, over.x, over.y + 0.1, over.z, spriteHeight(em.icon), 0, 0);
    }
    // the ring where you are going: it closes in on the spot, and is there
    // until you are
    const goal = outingRef.current?.id === "stroll" && outingRef.current.phase === "walk" ? outingRef.current : null;
    const ring = goal?.path[goal.path.length - 1] ?? outingRef.current?.ride?.goal ?? thenRef.current;
    const since = goal?.since ?? thenRef.current?.since ?? t;
    (h.groundMat!.uniforms.uGoal.value as THREE.Vector3).set(
      ring?.x ?? 0, ring?.z ?? 0, ring && !stillRef.current ? 0.5 + 0.55 * Math.max(0, 1 - Math.floor((t - since) * 12) / 4) : 0,
    );
    const matAt = h.groundMat!.uniforms.uMat.value as THREE.Vector4;
    matAt.set(0, 0, 0, 0);
    if (nest && yard) {
      // the whole yard comes along when its bed is picked up, laid out as it
      // would stand where you are holding it
      const off = inHand("nest");
      const over = off && (heldRef.current!.cell ?? heldRef.current!.home);
      const laid = over ? yardAt(over, pl.blocks) : yard;
      const dx = off && over ? nest.x + off.x - over.x : 0;
      const dz = off && over ? nest.z + off.z - over.z : 0;
      const put = (name: string, at: Ground, mirror = 0) => {
        if (!off && furnish(name, at.x, 0, at.z, streetRef.current.front)) return;
        const p = clear({ x: at.x + dx, y: off?.y ?? 0, z: at.z + dz });
        place(name, p.x, p.y, p.z, spriteHeight(name), mirror, off ? 2 : 0);
      };
      for (const what of ["yarn", "post"] as const) {
        if (!care[what]) continue;
        // it rolls when it is batted
        const roll = what === "yarn" && cat?.play?.what === "yarn" && cat.play.since !== null && Math.floor(t * 3) % 4 === 2 ? 2 * TEXEL : 0;
        put(`pet_${what}`, { x: laid[what].x + roll * Math.cos(camYaw), z: laid[what].z - roll * Math.sin(camYaw) });
      }
      if (care.close >= 1) put("pet_bowl", laid.bowl);
      if (care.close >= 2) matAt.set(laid.mat.x + dx, laid.mat.z + dz, laid.mat.hw, laid.mat.hd);
      if (care.close >= 3) {
        put("pet_sign", laid.sign);
        const yaw = yawRef.current;
        for (const rail of laid.rails) {
          if (furnish(rail.on === null ? "rail_end" : "rail_on", rail.x, 0, rail.z, rail.on === "z" ? -Math.PI / 2 : 0)) continue;
          // which way the next post is on the screen, from where you look now
          const right = rail.on === "x" ? Math.cos(yaw) : -Math.sin(yaw);
          const down = rail.on === "x" ? Math.sin(yaw) : Math.cos(yaw);
          const lean = Math.abs(down) / Math.max(1e-6, Math.abs(right));
          const name = rail.on === null || lean > 2.4 ? "pet_rail_end" : lean < 0.4 ? "pet_rail_flat" : "pet_rail";
          // drawn from the higher post to the lower one: a rail that climbs
          // the screen belongs to the post it climbs to
          const far = name === "pet_rail" && down < 0;
          const at = far ? { x: rail.x + (rail.on === "x" ? RAIL_STEP : 0), z: rail.z + (rail.on === "z" ? RAIL_STEP : 0) } : rail;
          put(name, at, (far ? -right : right) < 0 ? 1 : 0);
          if (far) put("pet_rail_end", rail);
        }
      }
    }
    /** the same in the street, where there may be hundreds: each is put there
     *  once, and those behind the lens are left out */
    const eyeAt = youAt >= 0 ? poses[youAt] : null;
    const rooted = (tr: Handles["trees"][number]): boolean => {
      if (!isBuilt(tr.name)) return false;
      const [sx, sz] = [Math.sin(yawRef.current), Math.cos(yawRef.current)];
      if (down === 1 && eyeAt && (tr.x - eyeAt.x) * sx + (tr.z - eyeAt.z) * sz > streetRef.current.room + 2) return true;
      // what grows has no front: each is turned its own way, and stays so
      const way = /^(tree|plant)_/.test(tr.name) ? tr.x * 2.3 + tr.z * 1.7 : along(half);
      if (!tr.set || tr.set.way !== way || tr.set.rise !== rise) {
        const at = new THREE.Matrix4().compose(new THREE.Vector3(tr.x, 0, tr.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, way, 0)), new THREE.Vector3(TEXEL, TEXEL * rise, TEXEL));
        tr.set = { way, rise, at };
      }
      // the wind goes through the tall ones
      const wind = tr.name.startsWith("tree_") ? Math.max(0, Math.sin(t * 0.9 - (tr.x + tr.z) * 0.22) - 0.5) * 0.07 : 0;
      (shop[tr.name] ??= []).push(wind > 0 ? tr.set.at.clone().multiply(new THREE.Matrix4().makeRotationZ(wind)) : tr.set.at);
      return true;
    };
    // standing things; the groves among them sway in travelling gusts — a wave of wind, not a metronome
    for (const tr of h.trees) {
      const gust = Math.sin(t * 0.9 - (tr.x + tr.z) * 0.22) > 0.86;
      if (down > 0 && rooted(tr)) continue;
      const nm = gust && h.spriteFrames[tr.name + "_b"] ? tr.name + "_b" : tr.name;
      place(nm, tr.x, 0, tr.z, spriteHeight(tr.name), tr.mirror, 0);
    }
    // something to do: a word about it, without a word
    const arrow = arrowRef.current;
    if (arrow) {
      const name = arrow.near ? "arrow_near" : "arrow_far";
      const bob = Math.floor((t - arrow.since) * (arrow.near ? 2.5 : 1.2)) % 2;
      place(name, arrow.on.x, arrow.on.y + bob * 2 * TEXEL, arrow.on.z, spriteHeight(name), 0, 3);
    }
    // there it is, the thing you asked to see
    const visit = visitRef.current;
    if (visit) {
      if (visit.since < 0) visit.since = t;
      const at = visit.at ?? goodsAt(visit.id, t);
      if (!at || t - visit.since > 5) visitRef.current = null;
      else if (!visit.at) {
        // on the move: the camera keeps up with it for as long as that lasts
        panTargetRef.current = lookingAt(at);
      }
      if (at && visitRef.current && t - visit.since > 0.6 && !stillRef.current) {
        const bob = Math.floor((t - visit.since) * 2.5) % 2;
        place("emote_here", at.x, at.y + 0.25 + bob * 2 * TEXEL, at.z, spriteHeight("emote_here"), 0, 0);
      }
    }
    // fixed-point animations: water, boats, lanterns, the hourly bell
    for (const sp of h.animSpots) {
      const fi = sp.pick(t);
      if (fi < 0) continue;
      if (down > 0 && (sp.flat || putUp(sp))) continue;
      if (sp.round) continue;
      const own = sp.drift?.(t);
      const off = inHand(sp.goods ?? sp.id);
      const d = off ? { x: off.x + (own?.x ?? 0), y: off.y + (own?.y ?? 0), z: off.z + (own?.z ?? 0) } : own;
      const front = off ? 2 : 0;
      if (sp.seen) {
        // set towards the camera until its last row meets the ground there
        const v = sp.seen(camYaw, t);
        if (down > 0 && sp.id === "ferris") {
          setUp(wheelPieces(t, mine?.id === "ferris" ? mine.since : undefined), sp.x, sp.y, sp.z, along(half));
          continue;
        }
        if (furnish(v.name, sp.x, sp.y, sp.z)) continue;
        const near = (v.foot * TEXEL) / Math.sin(ELEVATION);
        place(
          v.name,
          sp.x + (d?.x ?? 0) + Math.sin(yawRef.current) * near,
          sp.y + (d?.y ?? 0) + ((v.lift ?? 0) * drawn * TEXEL) / Math.cos(ELEVATION),
          sp.z + (d?.z ?? 0) + Math.cos(yawRef.current) * near,
          spriteHeight(v.name), v.mirror, front,
        );
        continue;
      }
      if (furnish(sp.frames[fi] ?? sp.frames[0], sp.x + (d?.x ?? 0), sp.y + (d?.y ?? 0), sp.z + (d?.z ?? 0))) continue;
      place(sp.frames[fi] ?? sp.frames[0], sp.x + (d?.x ?? 0), sp.y + (d?.y ?? 0), sp.z + (d?.z ?? 0), spriteHeight(sp.frames[0]), 0, front);
    }
    // the chimney goes round with the house: so does its smoke
    if (mineAt) perch(smokeSeen(t, houseRef.current === "home"), mineAt, chimney, 1, 0);
    for (const mesh of Object.values(h.thick)) mesh.visible = false;
    for (const [name, list] of Object.entries(shop)) {
      let mesh = h.thick[name];
      if (!mesh || mesh.instanceMatrix.count < list.length) {
        const strips = builtOf(name)!;
        const made = solidMesh(h, strips, mesh ? list.length * 2 : list.length + 2 /* more come into sight as you turn */, name.startsWith("ferris_") && name !== "ferris_yours" ? 1 : 0);
        if (mesh) scrap(h, mesh);
        h.scene.add(made);
        mesh = h.thick[name] = made;
      }
      mesh.visible = true;
      mesh.count = list.length;
      list.forEach((at, i) => mesh.setMatrixAt(i, at));
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (; si < h.spriteMesh.count; si += 1) rect.setXYZW(si, 0, 0, 0, 0);
    h.spriteMesh.instanceMatrix.needsUpdate = true;
    rect.needsUpdate = true;
    param.needsUpdate = true;
    return true;
  }, [goodsAt, lookingAt]);

  const applyWeather = useCallback((now: number) => {
    const h = hRef.current;
    if (!h || !h.weatherMesh) return false;
    const w = stateRef.current.weather;
    if (w !== "rain" && w !== "snow") {
      if (h.weatherMesh.visible) h.weatherMesh.visible = false;
      return false;
    }
    h.weatherMesh.visible = true;
    if (!weatherSeedsRef.current) {
      const s = new Float32Array(WEATHER_N * 3);
      let a = 12345;
      const r = () => {
        a = (a * 1664525 + 1013904223) >>> 0;
        return a / 4294967296;
      };
      for (let i = 0; i < WEATHER_N * 3; i += 1) s[i] = r();
      weatherSeedsRef.current = s;
    }
    const seeds = weatherSeedsRef.current;
    const t = now / 1000;
    // Zooming in must not make the weather fall faster: a drop keeps its size
    // and its pace on SCREEN, so everything about it is measured in views.
    // The clock is summed frame by frame — rescaling a running total would
    // send every flake jumping each time the camera moves.
    const cam = h.camera;
    // in the street it falls round you and on ahead, at a size between the two
    const sp = streetRef.current.p;
    const u = ((cam.top - cam.bottom) / VIEW_DEFAULT) ** (1 - sp) * 0.62 ** sp;
    const fall = weatherFallRef.current;
    const dtW = Math.max(0, Math.min(0.1, t - fall.t));
    fall.t = t;
    // on a scripted move the snow rides with the lens; otherwise it belongs
    // to the street and the street slides under it
    const ride = overtureHoldRef.current || Boolean(overtureTweenRef.current?.sweep);
    if (fall.seen && !ride) {
      fall.x += (viewCenterRef.current.x - fall.cx) / u;
      fall.z += (viewCenterRef.current.z - fall.cz) / u;
    }
    fall.seen = true;
    fall.cx = viewCenterRef.current.x;
    fall.cz = viewCenterRef.current.z;
    fall.rain += dtW * 11;
    fall.snow += dtW * 1.3;
    const H = 15;
    const m = new THREE.Matrix4();
    // Weather falls around the camera, not over the whole city. Spread over
    // the city's bounds, 480 drops thin out as the months pile up — a decade
    // in is six drops an island — and because the seeds never change, the
    // few islands that won the draw rain forever while their neighbours stay
    // dry. So: a window sized to the view, centred on where the camera looks.
    // Each drop keeps its column and wraps at the window's edge, so panning
    // slides the window across the rain, not the rain across the ground.
    const viewW = (cam.right - cam.left) / u;
    const viewD = VIEW_DEFAULT / Math.sin(ELEVATION);
    // the street sees a slice of it, so there it falls closer together
    const side = Math.min(90, Math.max(36, Math.hypot(viewW, viewD) * 1.05)) * (1 - sp) + 24 * sp;
    const wrap = (v: number) => (((v % side) + side) % side) - side / 2;
    const { x: ox, z: oz } = fall;
    const cx = viewCenterRef.current.x;
    const cz = viewCenterRef.current.z;
    // in the street they are all in front of you, and half as many will do
    const street = sp >= 0.5;
    const many = w === "snow" ? FLAKES : street ? WEATHER_N / 2 : WEATHER_N;
    h.weatherMesh.count = many;
    for (let i = 0; i < many; i += 1) {
      const sx = seeds[i * 3] * 1024;
      const sz = seeds[i * 3 + 1] * 1024;
      const ph = seeds[i * 3 + 2];
      if (w === "rain") {
        // the near ones long, pale and quick; the far ones short, dim and slow; all on one slant
        const d = RAIN[DEPTH[i % DEPTH.length]];
        const yaw = yawRef.current;
        const you = youRef.current;
        if (!street) {
          const y = H - ((fall.rain * d.fast + ph * H * 5) % H);
          const len = d.long * u;
          const x = cx + wrap(sx + y * 0.13 - ox) * u;
          const z = cz + wrap(sz - y * 0.13 - oz) * u;
          // dry under your umbrella: what would be drawn across you there is left out
          const [dx, dz] = [x - you.x, z - you.z];
          const across = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / TEXEL;
          const up = (y * u * Math.cos(ELEVATION) - (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * Math.sin(ELEVATION)) / TEXEL;
          if (Math.abs(across) < 13 && up > -len / TEXEL && up < 26) m.makeScale(0, 0, 0);
          else {
            m.makeScale(0.05 * u, len, 0.05 * u);
            m.elements[4] = len * 0.13;
            m.elements[6] = -len * 0.13;
          }
          m.setPosition(x, y * u, z);
        } else {
          // down here a drop is a pixel wide however near it comes: how far off it
          // is makes it long or short, and none of it is right in your face
          const HIGH = 11;
          const inRoom = (v: number) => (((v % d.room) + d.room) % d.room) - d.room / 2;
          const eye = h.streetEye.position;
          const [mx, mz] = [eye.x - (Math.sin(yaw) * d.room) / 2, eye.z - (Math.cos(yaw) * d.room) / 2];
          const y = HIGH - ((fall.rain * d.pace + ph * HIGH * 5) % HIGH);
          const x = mx + inRoom(sx + y * 0.1 - mx);
          const z = mz + inRoom(sz - y * 0.1 - mz);
          const off = Math.hypot(x - eye.x, z - eye.z);
          const toYou = Math.hypot(you.x - eye.x, you.z - eye.z);
          const across = (((x - eye.x) * Math.cos(yaw) - (z - eye.z) * Math.sin(yaw)) / Math.max(off, 0.1)) * toYou;
          const dry = off < toYou + 0.6 && Math.abs(across) < 0.95 && y < 3.6;
          const px = (off * 2 * Math.tan((h.streetEye.fov * Math.PI) / 360)) / h.rt.height;
          const len = d.px * px;
          if (off < 3.2 || dry) m.makeScale(0, 0, 0);
          else {
            m.makeScale(d.wide * px, len, d.wide * px);
            m.elements[4] = len * 0.1 * Math.cos(yaw);
            m.elements[6] = -len * 0.1 * Math.sin(yaw);
          }
          m.setPosition(x, y, z);
        }
      } else {
        const y = H - ((fall.snow + ph * H * 2) % H);
        m.makeScale(0.09 * u, 0.09 * u, 0.09 * u);
        m.setPosition(
          cx + wrap(sx + Math.sin(t * 0.8 + ph * 6.28) * 0.6 - ox) * u,
          y * u,
          cz + wrap(sz + Math.cos(t * 0.6 + ph * 6.28) * 0.6 - oz) * u,
        );
      }
      h.weatherMesh.setMatrixAt(i, m);
    }
    h.weatherMesh.instanceMatrix.needsUpdate = true;
    return true;
  }, []);

  /** what the lens cannot go through */
  const wallsRef = useRef<{ plan: CityPlan; cap: number; boxes: { x: number; z: number; half: number; tall: number }[] } | null>(null);
  const walls = useCallback(() => {
    const { plan: pl, levelCap: cap } = stateRef.current;
    if (wallsRef.current?.plan !== pl || wallsRef.current.cap !== cap) {
      wallsRef.current = {
        plan: pl, cap,
        boxes: pl.lots.filter((l) => l.floors > 0).map((l) => ({ x: l.x, z: l.z, half: l.half, tall: Math.min(l.floors, cap) * FLOOR_H + 0.4 })),
      };
    }
    // and the big things, unless you are in among one of them
    const out = outingRef.current;
    const on = out && aboard(out) ? out.id : null;
    const big: Partial<Record<SolidId, [half: number, tall: number]>> = { house: [1.5, 2.6], observatory: [1.3, 3.2], rocket: [0.7, 4], carousel: [1.8, 4.2] };
    const you = youRef.current;
    return [
      ...wallsRef.current.boxes,
      ...(hRef.current?.animSpots ?? []).flatMap((s) => {
        const as = s.solid && big[s.solid];
        return as && s.id !== on && Math.max(Math.abs(s.x - you.x), Math.abs(s.z - you.z)) > as[0] + 0.3 ? [{ x: s.x, z: s.z, half: as[0], tall: as[1] }] : [];
      }),
    ];
  }, []);

  /** you stop where you are, and wait to be told where to go */
  const standStill = useCallback((facing: number, path: Ground[] = []) => {
    const you = hRef.current?.creatures.find((c) => c.kind === "you");
    if (!you) return;
    const from = { x: youRef.current.x, z: youRef.current.z };
    const t = lastDrawRef.current / 1000;
    outingRef.current = { ...setOff("stroll", from, path, t), facing };
    you.stand = from;
    setOffRef.current = true;
    leaveAtRef.current = null;
    offsetRef.current.delete(you.key);
    alongRef.current = false;
  }, []);

  /** nothing else has the picture: a page, a replay, the opening */
  const streetFree = () =>
    !stateRef.current.writeMode && !stateRef.current.replay && !replayCamRef.current && !overtureHoldRef.current &&
    !overtureTweenRef.current?.sweep && !overtureStopRef.current && !wonderRef.current;

  /** down you go: which way to look, and you stop to be stood behind */
  const readyStreet = useCallback((): true | false | "aboard" => {
    const st = streetRef.current;
    const h = hRef.current;
    if (!h || !h.creatures.some((c) => c.kind === "you") || stateRef.current.plan.blocks.length === 0) return false;
    if (!streetFree() || encRef.current || heldRef.current || placingRef.current) return false;
    const t = lastDrawRef.current / 1000;
    const out = outingRef.current;
    // on something there is room behind you on: you stay on it
    const on = out && aboard(out) && staysDown(out.id) ? out : null;
    if (out && !on && airborne(out, t)) return "aboard";
    if (st.p === 0) {
      st.map = yawRef.current;
      st.way = streetHeading(youRef.current, yawRef.current, walls());
      st.sky = st.way;
      st.front = st.map;
      st.tilt = streetTilt;
      st.back = BACK;
      st.room = roomBehind(youRef.current, st.way, walls(), BACK);
      st.been = false;
      st.lead = { x: 0, y: 0, z: 0 };
      if (on) {
        lookOnRef.current(on, 1);
        st.way = st.look?.yaw ?? on.facing + Math.PI;
        st.sky = st.way;
      }
    }
    st.follow = on?.id === "bicycle";
    st.spin = 0;
    panTargetRef.current = null;
    visitRef.current = null;
    alongRef.current = false;
    if (!on && (!out || out.id !== "stroll" || out.phase !== "walk")) {
      // off the bench, out of the door: on to clear ground first
      const clear = out && aboard(out) ? standAtRef.current(youRef.current) : null;
      standStill(st.way + Math.PI, clear ? wayTo(stateRef.current.plan, [], youRef.current, clear) : []);
    }
    return true;
  }, [standStill, walls]);
  const standAtRef = useRef<(at: Ground) => Ground | null>(() => null);
  const endStrideRef = useRef<() => void>(() => {});

  /** the lens comes round to where you are best seen on it */
  const lookOn = (o: Outing, p = streetRef.current.p) => {
    const st = streetRef.current;
    const h = hRef.current;
    const spot = o.bench ?? h?.animSpots.find((s) => s.id === o.id) ?? o.at;
    const ways = looks(o, spot, standsAt(o.id, p), yawRef.current);
    // with a wall right behind you there is no picture: then from one side
    const boxes = walls();
    const room = (to: number) => roomBehind(spot, to, boxes, st.back);
    const yaw = ways.find((to) => room(to) >= Math.min(6, st.back)) ?? [...ways].sort((a, b) => room(b) - room(a))[0] ?? null;
    st.look = { yaw, tilt: looksUp(o.id) ?? streetTilt, age: 0 };
    st.follow = yaw === null;
    st.spin = 0;
  };
  const lookOnRef = useRef(lookOn);
  lookOnRef.current = lookOn;
  /** off it, and there you stay, on clear ground beside it */
  const stepOff = (o: Outing): Outing => {
    const t = lastDrawRef.current / 1000;
    const from = { x: o.at.x, z: o.at.z };
    const to = standAtRef.current(from);
    const st = streetRef.current;
    st.look = { yaw: null, tilt: streetTilt, age: 0 };
    st.follow = false;
    alongRef.current = false;
    return { ...setOff("stroll", from, to ? wayTo(stateRef.current.plan, [], from, to) : [], t), facing: yawRef.current + Math.PI };
  };
  const stepOffRef = useRef(stepOff);
  stepOffRef.current = stepOff;

  const askStreet = useCallback((want: boolean) => {
    const st = streetRef.current;
    if (st.want !== want) {
      st.want = want;
      // from above it goes along with you again
      if (!want) {
        st.look = null;
        const out = outingRef.current;
        if (out && aboard(out)) alongRef.current = true;
      }
      onStreetRef.current?.(want);
    }
    loopRef.current?.();
  }, []);

  /** a finger held down in the street: you walk on for as long as it is */
  const strideRef = useRef<{
    /** the finger that leads you, where it was put down, and where it is */
    finger: number; x0: number; x: number;
    /** when you set off, and how far you have come */
    since: number; gone: number;
    may: (from: Ground, to: Ground) => boolean;
  } | null>(null);
  const strideOn = (o: Outing, st: NonNullable<typeof strideRef.current>, t: number, dt: number): ReturnType<typeof goOn> => {
    const way = yawRef.current + Math.PI;
    const far = strideSpeed(t - st.since) * dt;
    // no longer than a small step at a time, or a slow frame steps over a wall
    const n = Math.max(1, Math.ceil(far / 0.15));
    let at: Ground = { x: o.at.x, z: o.at.z };
    let came = 0;
    for (let i = 0; i < n; i += 1) {
      const to = stepOn(at, way, far / n, st.may);
      if (!to) break;
      came += Math.hypot(to.x - at.x, to.z - at.z);
      at = to;
    }
    st.gone += came;
    const moving = dt === 0 || came > dt * 0.4;
    return {
      outing: { ...o, id: "stroll", phase: "walk", at, path: [], facing: way },
      pose: { ...at, y: 0, facing: way, moving, phase: moving ? phaseToGo(-st.gone) : 0 },
      done: false,
    };
  };

  /** the lens, one frame further on its way down or up. True while it moves */
  const stepStreet = useCallback((now: number, dt: number): boolean => {
    const st = streetRef.current;
    const t = now / 1000;
    const held = clock.isHeld();
    if (!held && st.later && streetFree()) {
      st.later = false;
      const may = readyStreet();
      if (may === true) askStreet(true);
      else onStreetRef.current?.(may);
    }
    const out = outingRef.current;
    // you wait for as long as somebody is standing behind you
    if (out?.id === "stroll" && out.phase === "there") {
      if (st.want) out.until = Infinity;
      else if (out.until === Infinity) out.until = t + 6;
    }
    if (!st.want && st.p === 0 && !st.hand) {
      if (arrowRef.current?.near) onBesideRef.current?.(false);
      arrowRef.current = null;
      return false;
    }
    const free = streetFree();
    // the city has something to show from above: a new storey, a month, a purchase
    if (!held && st.want && free && panTargetRef.current) {
      st.want = false;
      onStreetRef.current?.(false);
    }
    if (!held && st.want && free && !out && !encRef.current) standStill(youRef.current.facing);
    const before = st.p;
    if (!st.hand && !held) {
      const goal = st.want && free ? 1 : 0;
      if ((st.tween ? st.tween.to : st.p) !== goal) {
        if (goal === 0 && st.p === 1) {
          st.map = mapHeading(yawRef.current, st.map);
          st.way = yawRef.current;
        }
        st.spin = 0;
        st.tween = { t0: now, from: st.p, to: goal, dur: prefersReducedMotion() ? 1 : 350 + 750 * Math.abs(goal - st.p) };
      }
      if (st.tween) {
        const k = Math.min(1, Math.max(0, (now - st.tween.t0) / st.tween.dur));
        // out of a hand it keeps going; from a standstill it starts gently
        const e = st.tween.from > 0 && st.tween.from < 1 ? 1 - (1 - k) ** 3 : k * k * (3 - 2 * k);
        st.p = st.tween.from + (st.tween.to - st.tween.from) * e;
        if (k >= 1) {
          st.p = st.tween.to;
          st.tween = null;
        }
      }
    }
    if (st.p > 0 && (st.p < 1 || before < 1)) {
      yawRef.current = yawTargetRef.current = st.map + (st.way - st.map) * st.p;
    } else if (before > 0 && st.p === 0) {
      yawRef.current = yawTargetRef.current = st.map;
    } else if (st.p === 1) {
      const you = youRef.current;
      const led = strideRef.current;
      if (led) {
        if (!st.want || encRef.current || !free) endStrideRef.current();
        else yawRef.current = yawTargetRef.current = yawRef.current + steer(led.x - led.x0) * (dt / 1000);
      }
      if (st.look && !dragRef.current && !led) {
        const { yaw, tilt } = st.look;
        const k = 1 - Math.exp(-dt / 420);
        st.look.age += dt;
        if (yaw !== null) {
          // it starts gently, and is never in a hurry
          const most = (dt / 1000) * 1.5 * Math.min(1, st.look.age / 600);
          const by = Math.max(-most, Math.min(most, around(yaw - yawRef.current) * k));
          yawRef.current = yawTargetRef.current = yawRef.current + by;
        }
        if (tilt !== null) st.tilt += (tilt - st.tilt) * k;
        if ((yaw === null || Math.abs(around(yaw - yawRef.current)) < 0.002) && (tilt === null || Math.abs(tilt - st.tilt) < 0.002)) st.look = null;
      }
      // out on the bicycle it does not stay turned aside for long
      if (!held && out?.ride && !st.follow && !dragRef.current && !led) {
        st.aside += dt;
        if (st.aside > 2500) st.follow = true;
      } else st.aside = 0;
      // it may have to turn about before it is off: that is not your way yet
      if (!held && st.follow && you.moving && !dragRef.current && (out?.ride?.rode ?? Infinity) > 1.5) {
        // round behind you as you go, no faster than a head turns
        const by = around(you.facing + Math.PI - yawRef.current) * (1 - Math.exp(-dt / 600));
        const most = (dt / 1000) * 2.2;
        yawRef.current = yawTargetRef.current = yawRef.current + Math.max(-most, Math.min(most, by));
      }
      if (Math.abs(st.spin) > 0.02 && !dragRef.current) {
        yawRef.current = yawTargetRef.current = yawRef.current + (st.spin * dt) / 1000;
        st.spin *= Math.exp(-dt / 200);
      }
    }
    if (st.p === 1) st.been = true;
    if (st.been && free) {
      // the map is over you again, when it is a map again
      panRef.current.x = youRef.current.x - centerRef.current.x;
      panRef.current.z = youRef.current.z - centerRef.current.z;
    }
    // standing about, you look where the lens does: it is always your back.
    // For a picture you stay as you were, and it may come round to your face
    const still = outingRef.current;
    if (!held && st.want && st.p > 0 && still?.id === "stroll" && still.phase === "there" && !encRef.current) still.facing = yawRef.current + Math.PI;
    // on something, it is that you look at; up on the wheel, from as high
    const you = youRef.current;
    const seat = seatRef.current;
    const on = still && aboard(still) ? still : null;
    const venue = on && (on.bench ?? hRef.current?.animSpots.find((s) => s.id === on.id));
    const to = { x: 0, y: 0, z: 0 };
    if (on && venue && on.id !== "bicycle") {
      const at = seat && (on.id === "tram" || on.id === "cinema") ? seat : venue;
      // between you and the hub, so that you are never off the edge of it
      const near = on.id === "ferris" && seat ? 0.55 : 0;
      to.x = at.x + (seat ? (seat.x - at.x) * near : 0) - you.x;
      to.z = at.z + (seat ? (seat.z - at.z) * near : 0) - you.z;
      to.y = on.id === "ferris" && seat ? Math.max(0, seat.y - 0.4) : on.id === "tram" || on.id === "observatory" ? 1 : on.id === "carousel" ? 0.4 : 0;
    }
    const k = st.p === 0 ? 1 : 1 - Math.exp(-dt / 420);
    for (const a of ["x", "y", "z"] as const) st.lead[a] += (to[a] - st.lead[a]) * k;
    st.hollow += ((on ? hollowOf(on.id) : 0) - st.hollow) * k;
    const mid = { x: you.x + st.lead.x, z: you.z + st.lead.z };
    const boxes = walls();
    const room = roomBehind(mid, yawRef.current, st.lead.y > 0.05 ? boxes.map((b) => ({ ...b, tall: b.tall - st.lead.y })) : boxes, st.back);
    st.room += (room - st.room) * (1 - Math.exp(-dt / (room < st.room ? (Math.hypot(st.lead.x, st.lead.z) > 0.05 ? 300 : 140) : 420)));
    // what there is to do here
    const was = arrowRef.current;
    const h = hRef.current;
    let found: ReturnType<typeof nearestPlay> = null;
    if (h && !stillRef.current && st.want && st.p === 1 && free && !encRef.current && (!still || still.id === "stroll")) {
      const all: Play[] = [
        ...h.animSpots.flatMap((s): Play[] => {
          if (!s.id || overhead(s.id)) return [];
          const at = s.id === "balloon" ? h.landing ?? s : s;
          const d = s.id === "balloon" ? undefined : s.drift?.(t);
          return [{ id: s.id, x: at.x + (d?.x ?? 0), z: at.z + (d?.z ?? 0) }];
        }),
        ...seatsOf(h.trees, ornamentsRef.current).map((b) => ({ id: b.id, x: b.x, z: b.z, bench: { x: b.x, z: b.z } })),
      ];
      const lens = h.walk.projectionMatrix.elements[0];
      found = nearestPlay(you, yawRef.current, st.room, 1 / lens, all, wallsRef.current?.boxes ?? [], was);
    }
    const same = was && found && samePlay(was.at, found.at) && was.near === found.near;
    const shows = (p: { x: number; y: number; z: number }) => new THREE.Vector3(p.x, p.y + 0.8, p.z).project(h!.walk).y < 0.62;
    arrowRef.current = found && { ...found, since: same ? was.since : t, on: arrowAt(found.at, yawRef.current, shows) };
    if (Boolean(was?.near) !== Boolean(found?.near)) onBesideRef.current?.(Boolean(found?.near));
    return true;
  }, [standStill, walls, readyStreet, askStreet]);

  const frame = useCallback(
    (real: number) => {
      const h = hRef.current;
      const canvas = canvasRef.current;
      if (!h || !canvas) return false;
      if (!stillRef.current) clock.go(real);
      else if (!clock.isHeld()) {
        // on its way down or up it gets there first
        const st = streetRef.current;
        const there = st.p === (st.want && streetFree() ? 1 : 0) && !st.tween && !st.hand;
        if (there && !overtureTweenRef.current) clock.hold(real);
      }
      const now = clock.at(real);

      // yaw glide toward detent
      let animating = false;
      // the lens keeps the screen's time, whatever the city does
      const dt = Math.min(600, Math.max(0, real - lastRealRef.current));
      lastRealRef.current = real;
      const dy = yawTargetRef.current - yawRef.current;
      if (Math.abs(dy) > 0.001) {
        turnTo(yawRef.current + dy * (1 - Math.exp(-dt / 140)));
        animating = true;
      } else {
        yawRef.current = yawTargetRef.current;
      }
      // pan glide (camera travelling to a building or a month)
      const pt = panTargetRef.current;
      if (pt) {
        const k = 1 - Math.exp(-dt / 220);
        panRef.current.x += (pt.x - panRef.current.x) * k;
        panRef.current.z += (pt.z - panRef.current.z) * k;
        if (Math.hypot(pt.x - panRef.current.x, pt.z - panRef.current.z) < 0.2) {
          panRef.current.x = pt.x;
          panRef.current.z = pt.z;
          panTargetRef.current = null;
        }
        animating = true;
      }
      lastDrawRef.current = now;

      // settling beam animation (1.6 s)
      const cer = ceremonyRef.current;
      if (h.beam) {
        if (cer) {
          const cp = (now - cer.start) / 1600;
          if (cp >= 1) {
            ceremonyRef.current = null;
            h.beam.visible = false;
          } else {
            const width = 0.22 * (1 - cp) + 0.05;
            h.beam.visible = true;
            h.beam.position.set(cer.x, 0, cer.z);
            h.beam.scale.set(width, 26 * (0.3 + 0.7 * Math.min(1, cp * 3)), width);
            animating = true;
          }
        } else if (h.beam.visible) {
          h.beam.visible = false;
        }
      }

      if (stepHeld(now)) animating = true;
      if (applyInstances(now)) animating = true;
      // the city lives: creatures keep the loop breathing unless reduced motion
      if (!prefersReducedMotion()) {
        if (applyCreatures(now)) animating = true;
        if (applyWeather(now)) animating = true;
      } else {
        applyCreatures(0);
        applyWeather(0);
      }
      if (stepStreet(now, dt)) animating = true;
      const down = streetRef.current.p;

      // sizing: a drawn pixel is a whole number of the screen's own. On a 3x
      // phone that needs the real density — at 2x it came out four and a half
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const dw = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const dh = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      const rendererSize = new THREE.Vector2();
      h.renderer.getSize(rendererSize);
      if (rendererSize.x !== dw || rendererSize.y !== dh) {
        h.renderer.setSize(dw, dh, false);
      }

      // camera from yaw/view/pan around city centre — the view height is
      // decoupled from city size (an endless city must not shrink its cast)
      const writing = stateRef.current.writeMode;
      const overTw = overtureTweenRef.current;
      const viewBefore = viewRef.current;
      if (overtureHoldRef.current && overtureFromRef.current) {
        panRef.current.x = overtureFromRef.current.x - centerRef.current.x;
        panRef.current.z = overtureFromRef.current.z - centerRef.current.z;
      }
      // the frame's own clock, not the moment this line happens to run
      const twP = overTw ? Math.min(1, Math.max(0, now - overTw.t0) / overTw.dur) : 0;
      const mark = overtureStopRef.current;
      if (overTw?.sweep && overtureFromRef.current && mark) {
        const p = twP;
        // it settles on your mark and you walk the last steps into the shot:
        // chasing you instead, it stopped dead the moment you did
        const shot = prefersReducedMotion()
          ? { ...mark, view: overTw.to }
          : overtureShot(p, overtureFromRef.current, mark);
        panRef.current.x = shot.x - centerRef.current.x;
        panRef.current.z = shot.z - centerRef.current.z;
        const wide = overTw.to / FOCUS_VIEW; // a tour-less visit stops further out
        viewRef.current = Math.max(shot.view, FOCUS_VIEW * wide);
        if (p >= 1) overtureTweenRef.current = null;
        animating = true;
      } else if (overTw) {
        const p = twP;
        const eased = p < 0.5 ? 2 * p * p : 1 - ((2 - 2 * p) ** 2) / 2;
        viewRef.current = overTw.from + (overTw.to - overTw.from) * eased;
        if (p >= 1) overtureTweenRef.current = null;
        animating = true;
      } else if (viewGoalRef.current !== null) {
        const goal = viewGoalRef.current;
        viewRef.current += (goal - viewRef.current) * Math.min(1, dt / 110);
        if (Math.abs(viewRef.current - goal) < goal * 0.004) {
          viewRef.current = goal;
          viewGoalRef.current = null;
        }
        animating = true;
      }
      const aspect = dw / dh;
      // the city growing again: a month at a time, then all of it, and home
      const { replay: rp, plan: grown } = stateRef.current;
      let shot = writing || grown.blocks.length === 0 ? null : replayCamRef.current;
      let zooming = Math.abs(viewRef.current - viewBefore) > 1e-4;
      if (shot || (rp && !writing && grown.blocks.length > 0)) {
        const to = rp
          ? frameOn(rp.whole ? grown.blocks : grown.blocks.slice(-1), yawRef.current, aspect, ELEVATION, (rp.roof + 2) * FLOOR_H)
          : { x: centerRef.current.x + panRef.current.x, z: centerRef.current.z + panRef.current.z, view: viewRef.current };
        // it opens on the first month's bare ground and steps back from there:
        // the street you were on is years off, with only the dark in between
        shot ??= { ...to, view: h.camera.top - h.camera.bottom, vx: 0, vz: 0, vv: 0 };
        // laying out a month takes a moment, and the camera waits for it
        const next = glide(shot, to, Math.min(dt, 100), !rp || rp.whole ? 3 : 5);
        const there = prefersReducedMotion() || arrived(next, to);
        zooming = Math.abs(next.view - shot.view) > 1e-4;
        shot = there ? (rp ? { ...to, vx: 0, vz: 0, vv: 0 } : null) : next;
        if (!there) animating = true;
      }
      replayCamRef.current = shot;
      // writing is a close-up of one building, never a city-wide letterbox
      const view = writing ? WRITE_VIEW : (shot?.view ?? viewRef.current);
      // a scripted zoom is drawn once, at the finer end's density, and the
      // lens does the moving; a free zoom redraws, as before
      const span = shot
        ? null
        : overTw
        ? { near: Math.min(overTw.from, overTw.to), far: Math.max(overTw.from, overTw.to) }
        : overtureHoldRef.current
          ? { near: overtureNearRef.current, far: SWEEP_VIEW }
          : null;
      const lens = writing || down > 0 ? null : span;
      // down there the grain is the usual one, however close you came from
      const near = lens ? lens.near : down > 0 ? Math.exp(Math.log(view) * (1 - down) + Math.log(VIEW_DEFAULT) * down) : view;
      const S = down > 0 ? Math.max(2, Math.round(dpr * STREET_GRAIN)) : grainFor(dh, dpr, near);
      if (h.spriteMat && h.atlas) {
        const su = h.spriteMat.uniforms;
        // made the first time you come down, and kept
        if (down > 0 && !su.uFine.value) su.uFine.value = fineTexture(h.atlas);
        su.uNear.value = down > 0 ? 1 : 0;
      }
      const room = lens ? Math.max(lens.far, view) / near : 1;
      const density = dh / S / near; // drawn pixels to a world unit
      const even = (n: number) => Math.ceil(n / 2) * 2 + 2; // and one to spare all round
      const vw = even((dw / S) * room);
      const vh = even((dh / S) * room);
      if (h.rt.width !== vw || h.rt.height !== vh) {
        h.rt.setSize(vw, vh);
        h.cityRt.setSize(vw, vh);
      }
      h.camera.left = (-view * aspect) / 2;
      h.camera.right = (view * aspect) / 2;
      h.camera.top = view / 2 + view * 0.14;
      h.camera.bottom = -view / 2 + view * 0.14;
      let cx = centerRef.current.x + panRef.current.x;
      let cz = centerRef.current.z + panRef.current.z;

      // meeting camera: ease toward the pair, ease home on goodbye —
      // writing mode always outranks the street
      const encC = encRef.current;
      if (encC && !writing) {
        // somebody walking up to you: the camera makes room for them beside
        // you, once, and they walk into it
        const goal = encC.phase === "meet" || (encC.phase === "walk" && encC.approach) ? 1 : encC.phase === "walk" ? 0.35 : 0;
        // eased at both ends: the camera leans in, it does not lunge
        const dtB = Math.min(0.1, dt / 1000);
        const w0 = encC.approach ? 3.6 : 5.2;
        encC.blendV += (w0 * w0 * (goal - encC.blend) - 2 * w0 * encC.blendV) * dtB;
        encC.blend = Math.min(1, Math.max(0, encC.blend + encC.blendV * dtB));
        if (encC.blend > 0.005) {
          // the camera drifts to frame the pair; nobody changes size —
          // twice as tall as the street, they stopped belonging to it
          const anchor = encC.meetAt ?? encC.you;
          const mid = encC.approach
            ? approachFocus(encC.target, anchor)
            : { x: (anchor.x + encC.target.x) / 2, z: (anchor.z + encC.target.z) / 2 };
          cx = cx + (mid.x - cx) * encC.blend;
          cz = cz + (mid.z - cz) * encC.blend;
          animating = true;
        }
      }
      if (shot) {
        cx = shot.x;
        cz = shot.z;
      }
      // constant range: with far = 900 even a decade of months fits the
      // frustum (float32 world coords stay honest well past 500 units)
      const dist = 400;
      h.camera.position.set(
        cx + Math.sin(yawRef.current) * Math.cos(ELEVATION) * dist,
        Math.sin(ELEVATION) * dist,
        cz + Math.cos(yawRef.current) * Math.cos(ELEVATION) * dist,
      );
      h.camera.lookAt(cx, 0, cz);
      h.camera.updateProjectionMatrix();
      h.camera.updateMatrixWorld(); // taps are read through this one; it is never rendered
      viewCenterRef.current.x = cx;
      viewCenterRef.current.z = cz;
      h.down = down > 0;
      h.groundMat!.uniforms.uDown.value = down;
      h.buildingMat!.uniforms.uDown.value = down;
      h.quantMat.uniforms.uRain.value = stateRef.current.weather === "rain" ? down : 0;
      // the whole city a second time over: only when there is water to see it in
      for (const m of [h.water, h.mirror]) if (m) m.visible = down > 0.5 && stateRef.current.weather === "rain";
      let tilt = ELEVATION;
      const see = h.buildingMat!.uniforms.uYou.value as THREE.Vector4;
      see.set(0, 0, 0, 0);
      const turnSky = h.quantMat.uniforms.uTurn.value as THREE.Vector3;
      turnSky.set(0, 0, 0);
      if (down > 0) {
        const st = streetRef.current;
        const you = youRef.current;
        let [sx, sz] = [you.x + st.lead.x, you.z + st.lead.z];
        if (encC && encC.blend > 0.005) {
          // two people talking: the middle of them
          sx += ((encC.target.x - you.x) / 2) * encC.blend;
          sz += ((encC.target.z - you.z) / 2) * encC.blend;
        }
        // what they say is written under them, so they move up for it
        const lift = 0.3 * (encC?.blend ?? 0) * down;
        const l = lensAt(down, view, aspect, st.room, st.tilt);
        tilt = l.tilt;
        // over you well before it is down, or you would be out of the picture
        const q = 1 - (1 - down) ** 3;
        const tx = cx + (sx - cx) * q;
        const tz = cz + (sz - cz) * q;
        const yaw = yawRef.current;
        const aim = l.aim + st.lead.y * q;
        const tall = Math.tan(l.fov / 2);
        const close = Math.max(0.15, l.dist * 0.02);
        for (const [cam, w, hgt] of [[h.walk, 1, 1], [h.streetEye, (vw * S) / dw, (vh * S) / dh]] as const) {
          cam.position.set(
            tx + Math.sin(yaw) * Math.cos(l.tilt) * l.dist,
            aim + Math.sin(l.tilt) * l.dist,
            tz + Math.cos(yaw) * Math.cos(l.tilt) * l.dist,
          );
          cam.lookAt(tx, aim, tz);
          const y = tall * close * hgt;
          const x = tall * close * aspect * w;
          cam.projectionMatrix.makePerspective(-x, x, y, -y, close, l.dist + 1500);
          cam.projectionMatrix.elements[9] = (l.drop - lift) / hgt;
          cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
          cam.updateMatrixWorld();
        }
        const seen = seatRef.current ?? you;
        const at = new THREE.Vector4(seen.x, seen.y + 0.9, seen.z, 1).applyMatrix4(h.streetEye.matrixWorldInverse).applyMatrix4(h.streetEye.projectionMatrix);
        // whoever you are talking to may stand nearer than you do
        see.set(at.x / at.w, at.y / at.w, at.w - 1.6 * (encC?.blend ?? 0) - st.hollow, Math.max(0, Math.min(1, (down - 0.55) / 0.4)));
        // the sky goes round with you, and up and down
        const round = skyRound(aspect, l.fov);
        if (down > 0.2) {
          turnSky.set(
            (-round * around(yaw - st.sky) * down) / (2 * Math.PI),
            ((Math.tan(streetTilt) - Math.tan(st.tilt)) * down) / (2 * tall),
            round,
          );
        }
        // what falls, falls round you and up the street
        viewCenterRef.current.x = tx - Math.sin(yaw) * 2 * down;
        viewCenterRef.current.z = tz - Math.cos(yaw) * 2 * down;
      }

      // draw on a pixel grid that is fixed to the ground: the eye stands on
      // whole pixels and the leftover fraction goes to the lens, so nothing
      // in the picture re-rounds itself while the camera slides
      const steady = down === 0 &&
        Math.abs(yawRef.current - yawTargetRef.current) < 1e-4 &&
        (lens !== null || (viewGoalRef.current === null && !zooming));
      const eye = h.eye;
      eye.position.copy(h.camera.position);
      eye.quaternion.copy(h.camera.quaternion);
      const lift = view * 0.14;
      eye.left = -vw / 2 / density;
      eye.right = vw / 2 / density;
      eye.top = lift + vh / 2 / density;
      eye.bottom = lift - vh / 2 / density;
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
      let fx = 0;
      let fy = 0;
      let gx = 0;
      let gy = 0;
      if (steady) {
        const me = eye.matrixWorld.elements;
        const px = (cx * me[0] + cz * me[2]) * density;
        const py = (cx * me[4] + cz * me[6] + lift) * density;
        fx = px - Math.floor(px);
        fy = py - Math.floor(py);
        eye.projectionMatrix.elements[12] += (fx * 2) / vw;
        eye.projectionMatrix.elements[13] += (fy * 2) / vh;
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
        gx = (((Math.floor(px) - vw / 2) % 4) + 4) % 4;
        gy = (((Math.floor(py) - vh / 2) % 4) + 4) % 4;
      }
      const scale = down > 0 ? S : (S * near) / view; // device pixels to a drawn one
      let midX = vw / 2 + fx;
      let midY = vh / 2 + fy;
      if (scale === S) {
        midX = (Math.round(midX * S - dw / 2) + dw / 2) / S;
        midY = (Math.round(midY * S - dh / 2) + dh / 2) / S;
      }

      // the city keeps local time: palette lifts toward a pale day and
      // sinks back to deep night (identity: always night-ish, never blue)
      {
        const hour = new Date().getHours() + new Date().getMinutes() / 60;
        // keyframes: deep night 1.0 · dawn 1.12 · day 1.3 · dusk 1.1
        const liftAt = (h2: number) => {
          if (h2 < 4) return 1.0;
          if (h2 < 7) return 1.0 + ((h2 - 4) / 3) * 0.12;
          if (h2 < 9) return 1.12 + ((h2 - 7) / 2) * 0.18;
          if (h2 < 16) return 1.3;
          if (h2 < 19) return 1.3 - ((h2 - 16) / 3) * 0.2;
          if (h2 < 22) return 1.1 - ((h2 - 19) / 3) * 0.1;
          return 1.0;
        };
        const daylight = liftAt(hour);
        if (Math.abs(daylight - dayLiftRef.current) > 0.004) {
          dayLiftRef.current = daylight;
          const colors = h.quantMat.uniforms.uPal.value as THREE.Color[];
          basePalRef.current.forEach((c, i2) => {
            colors[i2].copy(c).multiplyScalar(i2 === 0 ? 1 : daylight);
          });
          const stone = h.quantMat.uniforms.uStone.value as THREE.Color[];
          STONE_INK.forEach((c, i2) => {
            stone[i2].setStyle(c, THREE.LinearSRGBColorSpace).multiplyScalar(i2 === 9 ? 1 : daylight);
          });
        }
      }

      // sprite uniforms: pixel density, rest state, and a small shift
      // toward the camera so quads sit in front of their own ground
      if (h.spriteMat) {
        const su = h.spriteMat.uniforms;
        (su.uRes.value as THREE.Vector2).set(vw, vh);
        su.uPxY.value = down > 0 ? 1 / TEXEL : density;
        (su.uYou.value as THREE.Vector4).copy(see);
        (su.uGlass.value as THREE.Vector3).set(vw, vh, streetRef.current.hollow);
        (h.buildingMat!.uniforms.uGlass.value as THREE.Vector3).set(vw, vh, streetRef.current.hollow);
        const settled = steady;
        su.uSnap.value = settled ? 1 : 0;
        if (settled || down > 0) settledYawRef.current = yawRef.current;
        (su.uCamOff.value as THREE.Vector3)
          .set(
            Math.sin(yawRef.current) * Math.cos(tilt),
            Math.sin(tilt),
            Math.cos(yawRef.current) * Math.cos(tilt),
          )
          .multiplyScalar(0.3);
      }

      // two-pass: scene → low-res RT → quantise to screen (centered
      // integer-multiple blit; the margin stays background)
      h.quantMat.uniforms.uTime.value = now / 1000;
      h.buildingMat!.uniforms.uTime.value = now / 1000;
      h.groundMat!.uniforms.uTime.value = now / 1000;
      h.groundMat!.uniforms.uYaw.value = yawRef.current;
      // tonight's real moon — synodic month from the Jan 2000 new moon
      h.quantMat.uniforms.uMoon.value = moonPhase(clock.wall(now));
      const qu = h.quantMat.uniforms;
      (h.buildingMat!.uniforms.uGrid.value as THREE.Vector2).set(gx, gy);
      h.renderer.setRenderTarget(h.rt);
      h.renderer.render(h.scene, down > 0 ? h.streetEye : eye);
      // the sky hangs still behind the glass: drawn to the screen's measure
      // and at one grain, or every zoom would reshuffle the stars
      const K = baseGrain(dh);
      const kw = Math.ceil(dw / K);
      const kh = Math.ceil(dh / K);
      if (h.skyRt.width !== kw || h.skyRt.height !== kh) h.skyRt.setSize(kw, kh);
      qu.uMode.value = 1;
      (qu.uRes.value as THREE.Vector2).set(kw, kh);
      (qu.uLens.value as THREE.Vector4).set(1, 1, 0, 0);
      (qu.uGrid.value as THREE.Vector2).set(0, 0);
      h.renderer.setRenderTarget(h.skyRt);
      h.renderer.render(h.quantScene, h.quantCam);
      qu.uMode.value = 0;
      (qu.uRes.value as THREE.Vector2).set(vw, vh);
      (qu.uLens.value as THREE.Vector4).set(
        (vw * scale) / dw,
        (vh * scale) / dh,
        0.5 - (midX * scale) / dw,
        0.5 - (midY * scale) / dh,
      );
      (qu.uGrid.value as THREE.Vector2).set(gx, gy);
      h.renderer.setRenderTarget(h.cityRt);
      h.renderer.render(h.quantScene, h.quantCam);
      const lu = h.lensMat.uniforms;
      (lu.uCityRes.value as THREE.Vector2).set(vw, vh);
      (lu.uSkyRes.value as THREE.Vector2).set(kw, kh);
      (lu.uOut.value as THREE.Vector2).set(dw, dh);
      (lu.uCentre.value as THREE.Vector2).set(midX, midY);
      lu.uScale.value = scale;
      lu.uUnit.value = K;
      h.renderer.setRenderTarget(null);
      h.renderer.setViewport(0, 0, dw, dh);
      h.renderer.render(h.lensScene, h.quantCam);
      if (!drawnRef.current && h.creatures.length > 0) {
        drawnRef.current = true;
        onDrawnRef.current?.();
      }
      return animating;
    },
    [applyInstances, applyCreatures, applyWeather, turnTo, stepHeld, stepStreet],
  );

  const loop = useCallback(() => {
    const step = (now: number) => {
      const animating = covered.now || frame(now);
      if (animating) rafRef.current = requestAnimationFrame(step);
      else rafRef.current = null;
    };
    if (rafRef.current === null) rafRef.current = requestAnimationFrame(step);
  }, [frame]);
  loopRef.current = loop;

  useEffect(() => {
    onShooter?.(() => {
      const glass = canvasRef.current;
      if (!glass || !hRef.current) return null;
      // what was drawn is gone from the glass once the browser has shown it:
      // draw it, and take it down in the same breath
      frame(performance.now());
      const copy = document.createElement("canvas");
      copy.width = glass.width;
      copy.height = glass.height;
      const c = copy.getContext("2d");
      if (!c) return null;
      c.drawImage(glass, 0, 0);
      return copy;
    });
    return () => onShooter?.(null);
  }, [onShooter, frame]);

  /** the encounter — a walk, a meeting, a goodbye. Render-layer only:
   *  the pure f(t) model never learns it happened. */
  const encRef = useRef<{
    key: string;
    phase: "walk" | "meet" | "leave";
    target: { x: number; z: number };
    you: { x: number; z: number };
    meetAt: { x: number; z: number } | null;
    stopAt: { x: number; z: number } | null;
    /** and the turns before it, when there is a gate to go by */
    way?: { x: number; z: number }[];
    blend: number;
    blendV: number;
    notified: boolean;
    lastT: number;
    /* goodbye bookkeeping: when the stroll apart began, and from where */
    leftAt: number | null;
    leaveFrom: { x: number; z: number } | null;
    /** they walk to you instead of you to them */
    approach: boolean;
    /** how fast they cross */
    speed: number;
    /** the distance you were looking from, if the camera leant in to listen */
    viewBack: number | null;
  } | null>(null);
  /* per-creature schedule shifts — the "walk on from here" memory */
  const shiftRef = useRef<Map<string, number>>(new Map());
  /* each dog's chase, if it is on one, and when we last looked */
  const chaseRef = useRef<Map<string, ChaseState>>(new Map());
  const chasePrevTRef = useRef(0);
  /* per-creature position offsets: the ring rarely passes exactly
     through a meeting spot, so after goodbye the walker carries the
     difference and sheds it over ~45s — no visible slide back home */
  const offsetRef = useRef<Map<string, { x: number; z: number }>>(new Map());
  const offsetPrevTRef = useRef(0);
  const approachRef = useRef(false);
  approachRef.current = Boolean(encounterApproach);
  /* the overture: hold still while the veil is up, then sweep the city and
     close in on you (lib/city/overture) */
  const overtureDoneRef = useRef(false);
  const overtureHoldRef = useRef(false);
  /** when the opening's camera comes to rest, on the frame clock */
  const overtureEndRef = useRef(0);
  const overtureTweenRef = useRef<{ t0: number; from: number; to: number; dur: number; sweep?: boolean } | null>(null);
  /** the opening's marks: where the sweep starts, where you stop, where you are */
  /** how close the opening will end up, which decides how finely it is drawn */
  const overtureNearRef = useRef(FOCUS_VIEW);
  const overtureFromRef = useRef<{ x: number; z: number } | null>(null);
  const overtureStopRef = useRef<{ x: number; z: number } | null>(null);
  const overtureHeroRef = useRef<{ x: number; z: number } | null>(null);
  const weatherFallRef = useRef({ t: 0, rain: 0, snow: 0, x: 0, z: 0, cx: 0, cz: 0, seen: false });
  /* the wonder beat: you stop, face the lens, look around — the camera
     steps in close, and your frozen spot is where the guide finds you */
  const wonderRef = useRef(false);
  wonderRef.current = Boolean(wonder);
  const wonderT0Ref = useRef(0);
  const wonderPosRef = useRef<{ x: number; z: number } | null>(null);
  const wonderPrevRef = useRef(false);
  useEffect(() => {
    const was = wonderPrevRef.current;
    wonderPrevRef.current = Boolean(wonder);
    if (wonder && !was) {
      wonderPosRef.current = null; // captured fresh on the next frame
      loopRef.current?.();
    }
    // somebody is walking over: the camera stays where it is until they leave
    if (!wonder && was && !approachRef.current) {
      overtureTweenRef.current = { t0: clock.at(performance.now()), from: viewRef.current, to: VIEW_DEFAULT, dur: 900 };
      loopRef.current?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wonder]);

  useEffect(() => {
    if (!overture) return;
    if (!overtureDoneRef.current) {
      if (stateRef.current.plan.blocks.length === 0) return;
      overtureDoneRef.current = true;
      const blocks = stateRef.current.plan.blocks;
      const front = blocks[blocks.length - 1];
      const stop = { x: front.x + OVERTURE_STREET.x, z: front.z + OVERTURE_STREET.z };
      overtureStopRef.current = stop;
      overtureHeroRef.current = stop;
      overtureFromRef.current = sweepFrom(blocks, (b) => ({ x: b.x + 10.5, z: b.z + 9 }), stop);
      viewRef.current = SWEEP_VIEW;
      viewGoalRef.current = null;
      panTargetRef.current = null;
      overtureNearRef.current = overtureFocus ? FOCUS_VIEW : VIEW_DEFAULT;
      overtureHoldRef.current = true;
      loopRef.current?.();
    }
    if (overtureGo && overtureHoldRef.current) {
      overtureHoldRef.current = false;
      overtureEndRef.current = clock.at(performance.now()) + OVERTURE_MS;
      overtureTweenRef.current = { t0: clock.at(performance.now()), from: viewRef.current, to: overtureFocus ? FOCUS_VIEW : VIEW_DEFAULT, dur: OVERTURE_MS, sweep: true };
      loopRef.current?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overture, overtureGo, plan]);

  useEffect(() => {
    const h = hRef.current;
    if (!h) return;
    const now = lastDrawRef.current / 1000;
    if (encounterKey) {
      // idempotent: a rerender must never reset a meeting in progress —
      // that was the shaking-and-scrambled-dialogue bug
      if (encRef.current?.key === encounterKey) return;
      const target = h.creatures.find((c) => c.key === encounterKey);
      const you = h.creatures.find((c) => c.kind === "you");
      if (!target || !you) return;
      // both walkers may carry a schedule shift AND a position offset
      // from earlier meetings — forgetting the offset teleported you
      // back to the raw ring position for every second conversation
      const tOff = offsetRef.current.get(target.key);
      const tp0 = poseAt(target, stateRef.current.plan, now + (shiftRef.current.get(target.key) ?? 0));
      const tp = { ...tp0, x: tp0.x + (tOff?.x ?? 0), z: tp0.z + (tOff?.z ?? 0) };
      // you have been standing still, wondering: that spot, not where your
      // round would have taken you by now
      const start = (approachRef.current && wonderPosRef.current) || (encRef.current?.you ?? (() => {
        const yOff = offsetRef.current.get(you.key);
        const yp = poseAt(you, stateRef.current.plan, now + (shiftRef.current.get(you.key) ?? 0));
        return { x: yp.x + (yOff?.x ?? 0), z: yp.z + (yOff?.z ?? 0) };
      })());
      let speed = 0;
      if (approachRef.current) {
        // the guide enters from the screen's upper-left and walks down
        // — a visible arrival, not a teleport
        const yaw = settledYawRef.current;
        const ulx = (-Math.sin(yaw) - Math.cos(yaw)) / Math.SQRT2;
        const ulz = (-Math.cos(yaw) + Math.sin(yaw)) / Math.SQRT2;
        // from just past the edge of the picture, however wide that is
        const cam = h.camera;
        const walk = approachWalk((cam.right - cam.left) / 2);
        const reach = walk.reach;
        speed = walk.speed;
        tp.x = start.x + ulx * reach;
        tp.z = start.z + ulz * reach;
      }
      encRef.current = {
        key: encounterKey,
        phase: "walk",
        target: { x: tp.x, z: tp.z },
        you: { ...start },
        meetAt: null,
        stopAt: null,
        blend: encRef.current?.blend ?? 0,
        blendV: 0,
        notified: false,
        lastT: now,
        leftAt: null,
        leaveFrom: null,
        approach: approachRef.current,
        speed,
        viewBack: encRef.current?.viewBack ?? null,
      };
    } else if (encRef.current && encRef.current.phase !== "leave") {
      encRef.current.phase = "leave";
      // the guide has said goodbye: the shot opens back up to the street
      if (encRef.current.approach && viewGoalRef.current === null)
        overtureTweenRef.current = { t0: clock.at(performance.now()), from: viewRef.current, to: VIEW_DEFAULT, dur: 1800 };
      else if (encRef.current.viewBack !== null)
        overtureTweenRef.current = { t0: clock.at(performance.now()), from: viewRef.current, to: encRef.current.viewBack, dur: 1400 };
      encRef.current.viewBack = null;
    }
    loopRef.current?.();
  }, [encounterKey]);



  /* the key in the corner */
  useEffect(() => {
    const st = streetRef.current;
    st.later = false;
    if (street === st.want) return;
    if (street && (overtureStopRef.current || overtureHoldRef.current)) {
      st.later = true;
      return;
    }
    const may = street ? readyStreet() : true;
    if (may === true) askStreet(street);
    else onStreetRef.current?.(may);
  }, [street, readyStreet, askStreet]);

  /* ---------- scene lifecycle ---------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
    } catch {
      onFail();
      return;
    }
    renderer.setClearColor(new THREE.Color("#05060a"));

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 900);

    // (ground lives inside the instanced mesh — one flat slab per city)

    const rt = new THREE.WebGLRenderTarget(320, 270, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: true,
    });

    const cityRt = new THREE.WebGLRenderTarget(320, 270, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
    const skyRt = new THREE.WebGLRenderTarget(320, 270, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    });
    const lensMat = new THREE.ShaderMaterial({
      uniforms: {
        uCity: { value: cityRt.texture },
        uSkyTex: { value: skyRt.texture },
        uCityRes: { value: new THREE.Vector2(320, 270) },
        uSkyRes: { value: new THREE.Vector2(320, 270) },
        uOut: { value: new THREE.Vector2(320, 270) },
        uCentre: { value: new THREE.Vector2(160, 135) },
        uScale: { value: 1 },
        uUnit: { value: 1 },
      },
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: LENS_FRAG,
      depthTest: false,
    });
    const lensScene = new THREE.Scene();
    lensScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lensMat));

    const quantScene = new THREE.Scene();
    const quantCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pal = ["#06070a", "#0d0f13", "#171a20", "#2a2e36", "#4a4f59", "#8b9099", "#c9ccd2", "#f2f3f5"];
    const quantMat = new THREE.ShaderMaterial({
      uniforms: {
        uScene: { value: rt.texture },
        uRes: { value: new THREE.Vector2(320, 270) },
        uPal: { value: pal.map((c) => new THREE.Color(c)) },
        // basePal stays untouched; the frame loop lifts uPal by hour
        // drawn pixels show the hex they were mixed as. A plain new Color()
        // converts to linear, and this shader never converts back — that
        // sank every sprite one or two steps into the night
        uInk: { value: [...INK, ...AMBER_INK].map((c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)) },
        uStone: { value: STONE_INK.map((c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)) },
        uSkyH: { value: SKY_H },
        uAmber: { value: new THREE.Color(PALETTE.amber) },
        uAmberDim: { value: new THREE.Color("#8a6c3c") },
        uFog: { value: 0 },
        uTime: { value: 0 },
        uMoon: { value: 0 },
        uLevel: { value: 1 },
        uSky: { value: new THREE.Vector3(0, 0, 0) },
        uTurn: { value: new THREE.Vector3(0, 0, 0) },
        uRain: { value: 0 },
        uMode: { value: 0 },
        uLens: { value: new THREE.Vector4(1, 1, 0, 0) },
        uGrid: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: QUANT_FRAG,
    });
    quantScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quantMat));

    const groundMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uMin: { value: new THREE.Vector2() },
        uInv: { value: new THREE.Vector2() },
        uWx: { value: 0 },
        uDown: { value: 0 },
        uYaw: { value: 0 },
        uTime: { value: 0 },
        uAurora: { value: 0 },
        uOpen: { value: null },
        uOpenAt: { value: new THREE.Vector4() },
        uMat: { value: new THREE.Vector4() },
        uGoal: { value: new THREE.Vector3() },
        uCape: { value: new THREE.Vector4() },
        uCapeSize: { value: new THREE.Vector2(1, 1) },
        uPlot: { value: new THREE.Vector3(0, 1, 1) },
      },
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
    });
    const buildingMat = new THREE.ShaderMaterial({
      uniforms: { uFloorH: { value: FLOOR_H }, uSkin: { value: 1 }, uGrid: { value: new THREE.Vector2(0, 0) }, uTime: { value: 0 }, uWx: { value: 0 }, uDown: { value: 0 }, uYou: { value: new THREE.Vector4() }, uGlass: { value: new THREE.Vector3(1, 1, 0) } },
      vertexShader: BUILDING_VERT,
      fragmentShader: BUILDING_FRAG,
    });
    // the water in the street and the town in it: the same two paints, and a mark
    // on the picture so that the town shows nowhere but in the water
    const waterMat = new THREE.ShaderMaterial({
      uniforms: groundMat.uniforms,
      defines: { WATER: 1 },
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    const mirrorMat = new THREE.ShaderMaterial({
      uniforms: buildingMat.uniforms,
      defines: { MIRROR: 1 },
      vertexShader: BUILDING_VERT,
      fragmentShader: BUILDING_FRAG,
      side: THREE.BackSide, // turned over, it is inside out
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
    });
    hRef.current = {
      renderer,
      scene,
      camera,
      rt,
      eye: camera.clone(),
      streetEye: new THREE.PerspectiveCamera(),
      walk: new THREE.PerspectiveCamera(),
      down: false,
      cityRt,
      skyRt,
      lensScene,
      lensMat,
      quantScene,
      quantCam,
      quantMat,
      mesh: null,
      boxesPerInstance: [],
      movables: [],
      spriteMesh: null,
      spriteMat: null,
      atlas: null,
      spriteFrames: {},
      spriteRect: null,
      spriteParam: null,
      rounds: null,
      solids: {},
      thick: {},
      ground: null,
      groundMat,
      water: null,
      waterMat,
      mirror: null,
      mirrorMat,
      creatures: [],
      trees: [],
      animSpots: [],
      weatherMesh: null,
      beam: null,
      buildingMat,
    };

    // resident sprites: one atlas texture, one material for the whole cast
    {
      const atlas = buildAtlas({ ...composeYou(DEFAULT_LOOK), ...outingFrames(composeYou(DEFAULT_LOOK)), ...composeCitizens(), ...composePet() });
      const tex = new THREE.DataTexture(atlas.data, atlas.size, atlas.tall, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.needsUpdate = true;
      hRef.current.spriteFrames = atlas.frames;
      hRef.current.atlas = atlas;
      hRef.current.spriteMat = new THREE.ShaderMaterial({
        uniforms: {
          uTex: { value: tex },
          uFine: { value: null },
          uNear: { value: 0 },
          uRes: { value: new THREE.Vector2(1, 1) },
          uPxY: { value: 10 },
          uAtlas: { value: new THREE.Vector2(atlas.size, atlas.tall) },
          uCamOff: { value: new THREE.Vector3() },
          uSnap: { value: 1 },
          uYou: { value: new THREE.Vector4() },
          uGlass: { value: new THREE.Vector3(1, 1, 0) },
        },
        vertexShader: SPRITE_VERT,
        fragmentShader: SPRITE_FRAG,
        blending: THREE.NoBlending,
        transparent: false,
        side: THREE.DoubleSide,
      });
    }

    // the same kind of drawing, but redrawn as the city turns
    {
      const round = (): Round => {
        const tex = new THREE.DataTexture(new Uint8Array(SHEET * SHEET * 4), SHEET, SHEET, THREE.RGBAFormat, THREE.UnsignedByteType);
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        const g = new THREE.PlaneGeometry(1, 1);
        g.translate(0, 0.5, 0);
        g.setAttribute("aRect", new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
        g.setAttribute("aParam", new THREE.InstancedBufferAttribute(new Float32Array(3), 3));
        const mat = new THREE.ShaderMaterial({
          // all but the sheet is shared with everybody else
          uniforms: { ...hRef.current!.spriteMat!.uniforms, uTex: { value: tex }, uNear: { value: 0 }, uAtlas: { value: new THREE.Vector2(SHEET, SHEET) } },
          vertexShader: SPRITE_VERT,
          fragmentShader: SPRITE_FRAG,
          blending: THREE.NoBlending,
          transparent: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.InstancedMesh(g, mat, 1);
        mesh.frustumCulled = false;
        mesh.visible = false;
        scene.add(mesh);
        return { mesh, tex, drawn: "", view: { w: 1, h: 1, foot: 0 } };
      };
      hRef.current.rounds = { house: round(), cinema: round(), nest: round() };
    }

    // weather particles — one mesh, repurposed for rain or snow
    {
      const wGeo = new THREE.BoxGeometry(1, 1, 1);
      wGeo.translate(0, 0.5, 0);
      const wMat = new THREE.ShaderMaterial({
        vertexShader: CREATURE_VERT,
        fragmentShader: CREATURE_FRAG,
      });
      const wTints = new Float32Array(WEATHER_N * 3).fill(0.7);
      wGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(wTints, 3));
      const wMesh = new THREE.InstancedMesh(wGeo, wMat, WEATHER_N);
      wMesh.count = WEATHER_N;
      wMesh.frustumCulled = false;
      wMesh.visible = false;
      scene.add(wMesh);
      hRef.current.weatherMesh = wMesh;
    }

    // the settling beam — a column of amber light for new structures
    {
      const bGeo = new THREE.BoxGeometry(1, 1, 1);
      bGeo.translate(0, 0.5, 0);
      const bMesh = new THREE.Mesh(
        bGeo,
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.55, 0.2) }),
      );
      bMesh.visible = false;
      scene.add(bMesh);
      hRef.current.beam = bMesh;
    }
    introStartRef.current = grownRef.current ? null : clock.at(performance.now());
    loop();

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const gone = hRef.current;
      if (gone) for (const mesh of [...Object.values(gone.solids).map((own) => own.mesh), ...Object.values(gone.thick)]) scrap(gone, mesh);
      renderer.dispose();
      rt.dispose();
      cityRt.dispose();
      skyRt.dispose();
      lensMat.dispose();
      hRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- build instances when the plan changes ---------- */

  useEffect(() => {
    const h = hRef.current;
    if (!h) return;
    buildingsDirtyRef.current = true; // fresh mesh needs its matrices
    if (h.mesh) {
      h.scene.remove(h.mesh);
      if (h.mirror) h.scene.remove(h.mirror);
      h.mesh.geometry.dispose(); // material is shared and lives on
    }
    const entries: Handles["boxesPerInstance"] = [];
    const movables: Handles["movables"] = [];
    // where a thing you moved would stand by itself. The rest still make way
    // for it there, so carrying one off never sets the others shuffling
    const homes = new Map<string, Ground>();
    const chosen = Object.entries(placements ?? {});
    const on = (p: Ground, c: Ground) => Math.max(Math.abs(p.x - c.x), Math.abs(p.z - c.z)) < CELL / 2;
    // and tonight's plot is kept clear for the page that is coming
    const claimed = (c: Ground, by?: string) =>
      (plan.tonight !== undefined && on(plan.tonight, c)) || chosen.some(([id, p]) => id !== by && on(p, c));
    const spots: Handles["animSpots"] = [];
    // anything small and drawn that simply stands there: benches, planters,
    // streak lamps, trees (boxes this size never read as what they are)
    const standing: Handles["trees"] = [];
    for (const lot of plan.lots) {
      for (const box of massing(lot)) entries.push({ lot, box });
    }
    const decorLot = (x: number, z: number): Lot => ({
      file: "__decor__",
      date: "",
      x,
      z,
      half: 0,
      floors: 0,
      seed: 2,
      lit: 0,
    });
    if (plan.tonight) {
      // tonight's plot, staked out: a dashed line on the ground and four pegs
      const { x: tx, z: tz } = plan.tonight;
      const R = 1.2;
      const lot: Lot = { ...decorLot(tx, tz), file: "__plot__" };
      for (const side of [-R, R]) {
        for (const along of [-0.72, -0.24, 0.24, 0.72]) {
          entries.push({ lot, box: { x: tx + along, y: 0, z: tz + side, w: 0.28, h: 0.05, d: 0.1 } });
          entries.push({ lot, box: { x: tx + side, y: 0, z: tz + along, w: 0.1, h: 0.05, d: 0.28 } });
        }
        for (const other of [-R, R]) {
          entries.push({ lot, box: { x: tx + side, y: 0, z: tz + other, w: 0.14, h: 0.42, d: 0.14 } });
        }
      }
    }
    if (decor.harbor && plan.blocks.length > 0) {
      // a dock off the west edge of the first block
      const fb = plan.blocks[0];
      const hx = fb.x - CELL * 2.2;
      const hz = fb.z + 3 * CELL;
      entries.push({ lot: decorLot(hx, hz), box: { x: hx, y: -0.1, z: hz, w: 4.5, h: 0.25, d: 2.2 } });
      entries.push({ lot: { ...decorLot(hx, hz), seed: 3 }, box: { x: hx - 1.6, y: 0.15, z: hz - 0.6, w: 0.14, h: 1.7, d: 0.14 } });
      entries.push({ lot: { ...decorLot(hx, hz), seed: 3 }, box: { x: hx - 1.6, y: 1.85, z: hz - 0.6, w: 1.2, h: 0.12, d: 0.12 } });
      entries.push({ lot: decorLot(hx, hz), box: { x: hx + 1.4, y: 0.15, z: hz + 0.5, w: 0.8, h: 0.5, d: 0.8 } });
      spots.push({
        x: hx - 2.2, y: -0.08, z: hz + 1.5,
        frames: ["boat_a", "boat_b"],
        pick: (t) => (Math.sin(t * 1.7) > 0 ? 0 : 1),
      });
    }
    if (decor.viaduct && plan.blocks.length > 1) {
      // a high road linking the first two blocks
      const a = plan.blocks[0];
      const bb = plan.blocks[1];
      const ax = a.x + 7.5 * CELL;
      const bx2 = bb.x - 0.5 * CELL;
      const vz = a.z + 3 * CELL;
      const mid = (ax + bx2) / 2;
      const len = Math.max(2, bx2 - ax);
      entries.push({ lot: decorLot(mid, vz), box: { x: mid, y: 2.2, z: vz, w: len, h: 0.18, d: 0.9 } });
      for (let pi2 = 0; pi2 <= 2; pi2 += 1) {
        const px2 = ax + (len * pi2) / 2;
        entries.push({ lot: decorLot(px2, vz), box: { x: px2, y: 0, z: vz, w: 0.25, h: 2.2, d: 0.25 } });
      }
      // a car crosses every so often: seven seconds over, seven of empty road
      const CAR = 7;
      spots.push({
        x: ax, y: 2.38, z: vz,
        frames: ["car_a"],
        pick: (t) => (t % (CAR * 2) < CAR ? 0 : -1),
        drift: (t) => ({ x: Math.min(1, (t % (CAR * 2)) / CAR) * len, y: 0, z: 0 }),
      });
    }
    const plots: Plot[] = []; // land the coast must grow to carry them
    if (decor.observatory && plan.blocks.length > 0) {
      // a dome on the meadow past the newest block's far corner,
      // clear of the ring road, watching the galaxy
      const nb = plan.blocks[plan.blocks.length - 1];
      let ox2 = nb.x + 8.3 * CELL;
      let oz2 = nb.z - 1.25 * CELL;
      const forcedO = placements?.["observatory"];
      if (forcedO) {
        ox2 = forcedO.x;
        oz2 = forcedO.z;
      } else plots.push({ x0: ox2 - 1, x1: ox2 + 1, z0: oz2 - 1, z1: oz2 + 1, doorX: ox2, roadZ: oz2 + 1 });
      movables.push({ id: "observatory", x: ox2, z: oz2 });
      spots.push({
        id: "observatory", x: ox2, y: 0, z: oz2,
        frames: DOME_FRAMES, pick: () => 0,
        // on its own it opens now and then, to see what is up
        seen: (_, t) => domeSeen(domeOpen(t), t),
        solid: "observatory",
      });
    }

    if (decor.tram && plan.blocks.length > 0) {
      // a line of its own along the newest month's south shore, past the
      // benches: nobody walks there, and the sea is always on its far side
      const nb = plan.blocks[plan.blocks.length - 1];
      const { mid, z: tz, reach } = tramLine(nb);
      const x0 = nb.x - 1.5;
      const x1 = nb.x + 7 * CELL + 1.5;
      const len = x1 - x0;
      plots.push({ x0, x1, z0: tz - 1, z1: tz + 1.1, doorX: mid, roadZ: tz });
      const line = (box: VoxBox) => entries.push({ lot: decorLot(mid, tz), box });
      for (let sx = x0 + 0.4; sx < x1; sx += 0.8) line({ x: sx, y: 0, z: tz, w: 0.2, h: 0.03, d: 1.3 });
      for (const side of [-0.42, 0.42]) line({ x: mid, y: 0.03, z: tz + side, w: len, h: 0.05, d: 0.08 });
      // the wire, and the posts that carry it
      line({ x: mid, y: TRAM_WIRE, z: tz, w: len, h: 0.07, d: 0.07 });
      for (let i = 0; i <= 3; i += 1) {
        const px5 = x0 + (len * i) / 3;
        line({ x: px5, y: 0, z: tz - 1, w: 0.12, h: TRAM_WIRE + 0.2, d: 0.12 });
        line({ x: px5, y: TRAM_WIRE + 0.07, z: tz - 0.5, w: 0.08, h: 0.08, d: 1 });
      }
      spots.push({
        id: "tram", x: mid, y: 0, z: tz,
        frames: [TRAM_VIEWS.side.name],
        pick: () => 0,
        drift: (t) => ({ x: tramAt(t) * reach, y: 0, z: 0 }),
        seen: tramSeen,
        solid: "tram",
      });
    }

    // street furniture: two benches and a planter per month, always there,
    // on the grass verge just south of the ring road
    for (const block of plan.blocks) {
      const bz = block.z + 7.1 * CELL;
      for (const fx2 of [1.8, 5.2]) standing.push({ x: block.x + fx2 * CELL, z: bz, name: "bench", mirror: 0 });
      standing.push({ x: block.x + 3.5 * CELL, z: bz, name: "planter", mirror: 0 });
    }

    // public works: scaffolding climbs on real days; opened halls stand
    // on the meadow north of their month, each with its own silhouette
    // three fit side by side; the first keeps the middle, and a month that
    // commissioned more sends the rest to the meadow of the month before
    const MEADOW = [3.5, 1, 6];
    const meadowUsed = new Map<number, number>();
    for (const cm of commissions) {
      let bi = Math.min(cm.block, plan.blocks.length - 1);
      if (!plan.blocks[bi]) continue;
      const forcedW = placements?.[cm.id];
      for (let hop = 0; hop < plan.blocks.length && (meadowUsed.get(bi) ?? 0) >= MEADOW.length; hop += 1) {
        bi = (bi - 1 + plan.blocks.length) % plan.blocks.length;
      }
      const slot = meadowUsed.get(bi) ?? 0;
      meadowUsed.set(bi, slot + 1); // kept for it, wherever it stands now
      const blk = plan.blocks[bi];
      const wx = forcedW?.x ?? blk.x + MEADOW[slot % MEADOW.length] * CELL;
      // with a month to the north the meadow is a strait: stand mid-water,
      // off the neighbour's road
      const strait = plan.blocks.some((b) => b.x === blk.x && b.z < blk.z);
      const wz = forcedW?.z ?? blk.z - CELL * (strait ? 1.5 : 2.1);
      if (!forcedW) plots.push({ x0: wx - 2.1, x1: wx + 2.1, z0: wz - 1.2, z1: wz + 1.6, doorX: wx, roadZ: blk.z - 0.85 * CELL });
      const cLot = (seed: number): Lot => ({ ...decorLot(wx, wz), seed });
      const fromBox = entries.length;
      const fromSpot = spots.length;
      if (cm.progress < 1) {
        // scaffold: four posts, platforms stacked with progress, a crane arm
        const hFull = 3.2;
        const hNow = Math.max(0.35, hFull * cm.progress);
        for (const [px2, pz2] of [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]]) {
          entries.push({ lot: cLot(2), box: { x: wx + px2, y: 0, z: wz + pz2, w: 0.09, h: hNow, d: 0.09 } });
        }
        const decks = Math.max(1, Math.floor(hNow / 0.8));
        for (let dk = 1; dk <= decks; dk += 1) {
          entries.push({ lot: cLot(2), box: { x: wx, y: dk * 0.8 - 0.05, z: wz, w: 2.6, h: 0.08, d: 1.8 } });
        }
        entries.push({ lot: cLot(2), box: { x: wx - 1.2, y: hNow, z: wz - 0.8, w: 0.07, h: 0.9, d: 0.07 } });
        entries.push({ lot: cLot(3), box: { x: wx - 0.6, y: hNow + 0.82, z: wz - 0.8, w: 1.3, h: 0.07, d: 0.07 } });
        const dustPhase = ((cm.block * 7919) % 100) / 10;
        spots.push({
          x: wx + 0.8, y: hNow + 0.15, z: wz - 0.4,
          frames: ["dust_a", "dust_b", "dust_c"],
          pick: (t) => {
            const c = (t + dustPhase) % 16;
            return c < 1.8 ? Math.min(2, Math.floor(c / 0.6)) : -1;
          },
        });
      } else if (cm.id === "library") {
        entries.push({ lot: cLot(2), box: { x: wx, y: 0, z: wz, w: 3.4, h: 1.5, d: 2.0 } });
        for (const cx2 of [-1.15, 0, 1.15]) {
          entries.push({ lot: cLot(3), box: { x: wx + cx2, y: 0, z: wz + 1.06, w: 0.22, h: 1.2, d: 0.16 } });
        }
        entries.push({ lot: cLot(2), box: { x: wx, y: 1.5, z: wz, w: 3.7, h: 0.18, d: 2.3 } });
        entries.push({ lot: cLot(2), box: { x: wx, y: 0, z: wz + 1.35, w: 2.2, h: 0.14, d: 0.5 } });
      } else if (cm.id === "greenhouse") {
        entries.push({ lot: cLot(5), box: { x: wx, y: 0, z: wz, w: 2.8, h: 1.1, d: 1.6 } });
        entries.push({ lot: cLot(2), box: { x: wx, y: 1.1, z: wz, w: 2.9, h: 0.1, d: 0.24 } });
        entries.push({ lot: cLot(2), box: { x: wx, y: 0, z: wz, w: 0.12, h: 1.25, d: 1.7 } });
        spots.push({
          x: wx + 0.7, y: 0.55, z: wz + 0.85,
          frames: ["glint_a", "glint_b"],
          pick: (t) => {
            const c = (t * 0.13) % 11;
            return c < 0.5 ? (c < 0.25 ? 0 : 1) : -1;
          },
        });
      } else if (cm.id === "teahouse") {
        entries.push({ lot: cLot(2), box: { x: wx, y: 0, z: wz, w: 1.7, h: 1.0, d: 1.3 } });
        entries.push({ lot: cLot(2), box: { x: wx, y: 1.0, z: wz, w: 2.4, h: 0.14, d: 1.9 } });
        entries.push({ lot: cLot(2), box: { x: wx + 1.35, y: 0, z: wz + 0.7, w: 0.07, h: 1.35, d: 0.07 } });
        spots.push({
          x: wx + 1.35, y: 1.0, z: wz + 0.72,
          frames: ["lantern_a", "lantern_b"],
          pick: (t) => (Math.sin(t * 1.2) > 0.2 ? 0 : 1),
        });
      } else if (cm.id === "belltower") {
        entries.push({ lot: cLot(2), box: { x: wx, y: 0, z: wz, w: 0.9, h: 4.2, d: 0.9 } });
        entries.push({ lot: cLot(2), box: { x: wx, y: 4.2, z: wz, w: 1.2, h: 0.5, d: 1.2 } });
        entries.push({ lot: cLot(2), box: { x: wx, y: 4.7, z: wz, w: 0.7, h: 0.3, d: 0.7 } });
        spots.push({
          x: wx, y: 4.14, z: wz + 0.62,
          frames: ["bell_a", "bell_b", "bell_c"],
          pick: (t) => {
            const d2 = new Date(clock.wall(t * 1000));
            const intoHour = d2.getMinutes() * 60 + d2.getSeconds();
            return intoHour < 8 ? 1 + (Math.floor(t * 3) % 2) : 0;
          },
        });
      } else if (cm.id === "skybridge") {
        for (const px3 of [-1.6, 1.6]) {
          entries.push({ lot: cLot(2), box: { x: wx + px3, y: 0, z: wz, w: 0.4, h: 3.4, d: 0.4 } });
        }
        entries.push({ lot: cLot(2), box: { x: wx, y: 3.0, z: wz, w: 4.4, h: 0.16, d: 0.7 } });
        entries.push({ lot: cLot(3), box: { x: wx, y: 3.16, z: wz + 0.28, w: 4.4, h: 0.1, d: 0.06 } });
      } else if (cm.id === "planetarium") {
        entries.push({ lot: cLot(2), box: { x: wx, y: 0, z: wz, w: 2.6, h: 1.0, d: 2.2 } });
        entries.push({ lot: cLot(2), box: { x: wx, y: 1.0, z: wz, w: 2.0, h: 0.6, d: 1.7 } });
        entries.push({ lot: cLot(2), box: { x: wx, y: 1.6, z: wz, w: 1.3, h: 0.5, d: 1.1 } });
        entries.push({ lot: cLot(3), box: { x: wx, y: 2.1, z: wz, w: 0.14, h: 0.4, d: 0.5 } });
      }
      if (cm.progress >= 1) {
        movables.push({ id: cm.id, x: wx, z: wz });
        for (const e of entries.slice(fromBox)) e.goods = cm.id;
        for (const s of spots.slice(fromSpot)) s.goods = cm.id;
      }
    }

    // the noticeboard: a pinned sentence stands at the newest month's gate
    if (billboard && plan.blocks.length > 0) {
      // a civic fixture: it stands on the street south of the first
      // month and never moves again — landmarks you can give directions
      // by. (It used to stand a step past the island's edge, planted in
      // the water rather than the ground.)
      const bb2 = plan.blocks[0];
      const bx3 = bb2.x + 0.35 * CELL;
      const bz3 = bb2.z + 6.6 * CELL;
      const bLot: Lot = { file: "__billboard__", date: "", x: bx3, z: bz3, half: 0.9, floors: 0, seed: 5, lit: 1 };
      for (const px4 of [-0.75, 0.75]) {
        entries.push({ lot: bLot, box: { x: bx3 + px4, y: 0, z: bz3, w: 0.1, h: 1.3, d: 0.1 } });
      }
      entries.push({ lot: { ...bLot, seed: 8 }, box: { x: bx3, y: 0.55, z: bz3, w: 1.9, h: 0.95, d: 0.1 } });
      entries.push({ lot: { ...bLot, seed: 3 }, box: { x: bx3, y: 1.5, z: bz3, w: 2.05, h: 0.09, d: 0.16 } });
      // the writing itself: three pale dithered lines
      for (const [ly, lw] of [[1.22, 1.5], [1.0, 1.3], [0.78, 1.42]] as const) {
        entries.push({ lot: { ...bLot, seed: 6 }, box: { x: bx3, y: ly, z: bz3 + 0.06, w: lw, h: 0.07, d: 0.02 }, leaf: false, lampHead: true });
      }
    }

    // streets live in the terrain map now — no geometry needed

    // streak: one small streetlight per consecutive night, newest block
    if (streak > 0 && plan.blocks.length > 0) {
      const nb = plan.blocks[plan.blocks.length - 1];
      const count = Math.min(streak, 14);
      for (let li = 0; li < count; li += 1) {
        const lx = nb.x + CELL * 0.5 + li * ((7 * CELL - CELL) / 13);
        const lz = nb.z + 6 * CELL + CELL * 0.5;
        standing.push({ x: lx, z: lz, name: "lamp_small", mirror: 0 });
        entries.push({ lot: { ...decorLot(lx, lz), seed: 7 }, box: { x: lx, y: 0.004, z: lz, w: 1.7, h: 0.02, d: 1.7, part: "pool" } });
      }
    }

    // decor bought with watts — lamps at corners, groves, the old fountain
    if (decor.lamps) {
      for (const block of plan.blocks) {
        const corners = [
          [block.x - CELL * 0.4, block.z - CELL * 0.4],
          [block.x + 7 * CELL + CELL * 0.4, block.z - CELL * 0.4],
          [block.x - CELL * 0.4, block.z + 6 * CELL + CELL * 0.4],
          [block.x + 7 * CELL + CELL * 0.4, block.z + 6 * CELL + CELL * 0.4],
        ];
        for (const [lx, lz] of corners) {
          // breathes once in a long while — barely, like a real bulb
          const wire = Math.abs(Math.round(lx * 37 + lz * 91));
          spots.push({
            goods: "lamps", x: lx, y: 0, z: lz,
            frames: ["lamp", "lamp_dim"],
            pick: (t) => ((Math.floor(t * 2) * 7919 + wire * 104729) % 997 < 12 ? 1 : 0),
          });
          entries.push({ lot: { ...decorLot(lx, lz), seed: 7 }, box: { x: lx, y: 0.004, z: lz, w: 3.4, h: 0.02, d: 3.4, part: "pool" } });
        }
      }
    }
    // free calendar cells of each block — days not yet written are the
    // city's pocket parks, where bought decor actually belongs
    const freeCellCache = new Map<number, { cx: number; cz: number }[]>();
    const freeOf = (bi: number): { cx: number; cz: number }[] => {
      let f = freeCellCache.get(bi);
      if (f === undefined) {
        const blk = plan.blocks[bi];
        const used = new Set<string>();
        for (const lot of plan.lots) {
          const c = Math.round((lot.x - blk.x - CELL / 2) / CELL);
          const r = Math.round((lot.z - blk.z - CELL / 2) / CELL);
          if (c >= 0 && c < 7 && r >= 0 && r < 6) used.add(`${c},${r}`);
        }
        f = [];
        for (let r = 0; r < 6; r += 1) {
          for (let c = 0; c < 7; c += 1) {
            if (!used.has(`${c},${r}`)) {
              f.push({ cx: blk.x + c * CELL + CELL / 2, cz: blk.z + r * CELL + CELL / 2 });
            }
          }
        }
        freeCellCache.set(bi, f);
      }
      return f;
    };

    // pocket groves are hand-drawn sprites now (boxes never read as trees) —
    // scattered on the free days of each month, drawn by the sprite pass
    if (decor.trees) {
      const species = ["tree_round", "tree_pine", "tree_slim"];
      plan.blocks.forEach((block, bi) => {
        const rand = rng(hashBlock(block.month));
        const free = freeOf(bi);
        for (let t = 0; t < 6 && free.length > 0; t += 1) {
          const cell = free.splice(Math.floor(rand() * free.length), 1)[0];
          const tree = {
            x: cell.cx + (rand() - 0.5) * 1.2,
            z: cell.cz + (rand() - 0.5) * 1.2,
            name: species[Math.floor(rand() * species.length)],
            mirror: rand() < 0.5 ? 1 : 0,
          };
          // it gives up its day to whatever you set down there
          if (!claimed({ x: cell.cx, z: cell.cz })) standing.push(tree);
        }
      });
    }
    h.trees = standing;
    const stood = h.animSpots;
    const landing = h.landing;
    h.animSpots = spots;
    if (decor.fountain && plan.blocks.length > 0) {
      const first = plan.blocks[0];
      // the plaza of your first month: the free cell nearest its heart
      const free = freeOf(0);
      let fx = first.x + 1.6 * CELL;
      let fz = first.z - CELL * 1.5; // meadow fallback for a fully built month
      if (free.length > 0) {
        const cx0 = first.x + 3.5 * CELL;
        const cz0 = first.z + 3 * CELL;
        let best = 0;
        let bd = Infinity;
        free.forEach((c, i) => {
          if (claimed({ x: c.cx, z: c.cz }, "fountain")) return;
          const d2 = (c.cx - cx0) * (c.cx - cx0) + (c.cz - cz0) * (c.cz - cz0);
          if (d2 < bd) { bd = d2; best = i; }
        });
        const cell = free.splice(best, 1)[0];
        fx = cell.cx;
        fz = cell.cz;
      }
      const forcedF = placements?.["fountain"];
      homes.set("fountain", { x: fx, z: fz + 0.7 });
      if (forcedF) {
        fx = forcedF.x;
        fz = forcedF.z;
      }
      movables.push({ id: "fountain", x: fx, z: fz });
      spots.push({
        goods: "fountain", x: fx, y: 0, z: fz,
        frames: FOUNTAIN_FRAMES,
        pick: () => 0,
        // drawn from the basin's front lip, whichever side you see it from
        seen: (_, t) => ({ name: FOUNTAIN_FRAMES[Math.floor(t * 5) % 3], mirror: 0, foot: 6 }),
      });
    }

    // the wheel and the mill take a free day each; a month with none left
    // gives them the meadow to its north
    const standOn = (id: string, bi: number, meadowX: number, roomy = false): Ground => {
      const at = ownSpot(id, bi, meadowX, roomy);
      const forced = placements?.[id];
      if (forced) homes.set(id, at);
      movables.push({ id, ...(forced ?? at) });
      return forced ?? at;
    };
    const ownSpot = (id: string, bi: number, meadowX: number, roomy: boolean): Ground => {
      const blk = plan.blocks[bi];
      const free = freeOf(bi);
      // the emptiest corner: farthest from the buildings already there
      const lots = plan.lots.filter((l) => Math.abs(l.x - blk.x) < 9 * CELL && Math.abs(l.z - blk.z) < 8 * CELL);
      // the newer ones keep clear of the big things already standing, too
      const others: Ground[] = roomy
        ? [
            ...lots,
            ...spots.filter((s) => s.y === 0 && s.id !== "tram" && s.id !== "observatory").map((s) => homes.get(s.goods ?? s.id ?? "") ?? s),
            ...(plan.tonight ? [plan.tonight] : []),
          ]
        : lots;
      const room = (c: Ground) => others.reduce((lo, l) => Math.min(lo, Math.hypot(l.x - c.x, l.z - c.z)), 99);
      const open = free.map((c, i) => ({ x: c.cx, z: c.cz, i })).filter((c) => !claimed(c, id));
      // and a film wants nothing in front of it
      const best = id === "cinema" ? screenSpot(plan.lots, open, room)
        : open.reduce<(typeof open)[number] | null>((a, c) => (a && room(a) >= room(c) ? a : c), null);
      if (!best) return { x: blk.x + meadowX * CELL, z: blk.z - CELL * 1.2 };
      free.splice(best.i, 1);
      return { x: best.x, z: best.z };
    };
    if (decor.ferris && plan.blocks.length > 0) {
      const at = standOn("ferris", plan.blocks.length - 1, 4.75);
      spots.push({
        id: "ferris", x: at.x, y: 0, z: at.z,
        frames: ["ferris_a", "ferris_b", "ferris_c", "ferris_d"],
        pick: () => 0,
        seen: (_, t) => wheelSeen(t),
      });
    }
    if (decor.windmill && plan.blocks.length > 0) {
      const at = standOn("windmill", 0, 2.25);
      spots.push({
        goods: "windmill", x: at.x, y: 0, z: at.z,
        frames: ["mill_a", "mill_b", "mill_c", "mill_d"],
        pick: (t) => Math.floor(t * 3) % 4,
      });
    }
    if (decor.cinema && plan.blocks.length > 0) {
      const at = standOn("cinema", Math.min(1, plan.blocks.length - 1), 5.6, true);
      spots.push({ id: "cinema", x: at.x, y: 0, z: at.z, frames: [], pick: cinemaFrame, round: "cinema", solid: "cinema", way: screenWay(plan.lots, at) });
    }
    if (decor.carousel && plan.blocks.length > 0) {
      const at = standOn("carousel", plan.blocks.length - 1, 3.4, true);
      const ride = { id: "carousel" as const, x: at.x, y: 0, z: at.z, frames: CAROUSEL_FRAMES, pick: () => 0 };
      spots.push({ ...ride, solid: "carousel", seen: (_, t) => carouselSeen(t) }, { ...ride, flat: true, seen: (_, t) => roofSeen(t) });
    }
    if (decor.rocket && plan.blocks.length > 0) {
      const at = standOn("rocket", plan.blocks.length - 1, 1.6, true);
      // the pad, a paler square to land on, and the tower to its west
      const pad = (box: VoxBox, seed = 2) => entries.push({ lot: { ...decorLot(at.x, at.z), seed }, box, goods: "rocket" });
      const rx = at.x + 0.35;
      pad({ x: at.x, y: 0, z: at.z, w: 2.9, h: 0.1, d: 2.7 });
      pad({ x: rx, y: 0.1, z: at.z, w: 1.7, h: 0.05, d: 1.7 }, 3);
      const flight = (t: number) => rocketAt(t, flightRef.current);
      spots.push({
        id: "rocket", x: rx, y: 0.15, z: at.z,
        frames: STEAM_FRAMES,
        pick: (t) => (flight(t).gone ? -1 : 0),
        drift: (t) => ({ x: 0, y: flight(t).up, z: 0 }),
        seen: (yaw, t) => rocketSeen(yaw, t, flightRef.current),
        solid: "rocket",
      }, {
        id: "rocket", x: rx - GANTRY_OFF, y: 0.1, z: at.z,
        frames: STEAM_FRAMES,
        pick: () => 0,
        seen: (yaw, t) => gantrySeen(yaw, t, flightRef.current),
        solid: "gantry",
      }, {
        goods: "rocket", x: rx, y: 0, z: at.z,
        frames: STEAM_FRAMES,
        pick: (t) => flight(t).steam,
        seen: (_, t) => ({ name: STEAM_FRAMES[Math.max(0, flight(t).steam)], mirror: 0, foot: 15 }),
      });
    }
    if (decor.fireworks && plan.blocks.length > 0) {
      // sent up from behind the plot the city opens on, so the roofs there
      // stand in front of the show. On a corner between days, not on one
      const home = plan.tonight;
      const nb = plan.blocks[plan.blocks.length - 1];
      const from = home
        ? { x: home.x - 1.5 * CELL, y: 0, z: home.z - 1.5 * CELL }
        : { x: nb.x + 2 * CELL, y: 0, z: nb.z + CELL };
      const LAUNCHERS = 3;
      const TOP = 14; // clear of the roofs: against lit windows a spark is lost
      for (let l = 0; l < LAUNCHERS; l += 1) {
        // to the right on the screen, whichever way that is: along the shore
        const shot = (t: number) => fireworkAt(l, LAUNCHERS, t);
        spots.push({
          ...from,
          frames: ["shell_a", "shell_b"],
          pick: (t) => ((shot(t)?.step ?? 0) < 0 ? Math.floor(t * 12) % 2 : -1),
          drift: (t) => {
            const s = shot(t);
            const up = 1 - (1 - (s?.rising ?? 0)) ** 2;
            return { x: s?.x ?? 0, y: 1 + (TOP + (s?.y ?? 0) - 1) * up, z: -(s?.x ?? 0) };
          },
        });
        spots.push({
          id: "fireworks",
          ...from,
          frames: BURSTS.flatMap((_, k) => Array.from({ length: BURST_STEPS }, (_x, s) => burstName(k, s))),
          pick: (t) => {
            const s = shot(t);
            return s && s.step >= 0 ? s.kind * BURST_STEPS + s.step : -1;
          },
          drift: (t) => {
            const s = shot(t);
            return { x: s?.x ?? 0, y: TOP + (s?.y ?? 0) - (BURST_SIZE / 2) * TEXEL, z: -(s?.x ?? 0) };
          },
        });
      }
    }
    if (decor.balloon && plan.blocks.length > 0) {
      const nb = plan.blocks[plan.blocks.length - 1];
      const mid = { x: nb.x + 3.5 * CELL, y: 8.5, z: nb.z + 3 * CELL };
      // it comes down for you on an open day, away from everything that stands
      const clear = (c: { cx: number; cz: number }) =>
        [...plan.lots, ...spots.filter((s) => s.y < 1), ...ornamentsRef.current, ...(plan.tonight ? [plan.tonight] : [])]
          .reduce((lo, o) => Math.min(lo, Math.hypot(o.x - c.cx, o.z - c.cz)), 99);
      const field = [...freeOf(plan.blocks.length - 1)].sort((a, b) => clear(b) - clear(a))[0];
      h.landing = field ? { x: field.cx, z: field.cz } : { x: mid.x, z: nb.z + 6 * CELL + 1.5 };
      const ground = h.landing;
      const where = (t: number) => balloonBetween(
        { x: mid.x + Math.sin(t * 0.045) * 11, y: mid.y + Math.sin(t * 0.21) * 0.5, z: mid.z + Math.cos(t * 0.045) * 9 },
        ground, glideAt(balloonRef.current, t),
      );
      spots.push({
        id: "balloon", ...mid,
        frames: ["balloon_a", "balloon_b"],
        pick: () => 0,
        drift: (t) => {
          const p = where(t);
          return { x: p.x - mid.x, y: p.y - mid.y, z: p.z - mid.z };
        },
        // the burner, now and then, and all the way up
        seen: (_, t) => ({ name: t % 7 < 1.4 || (balloonRef.current.to === 0 && t - balloonRef.current.since < BALLOON_DOWN && balloonRef.current.since > 0) ? "balloon_b" : "balloon_a", mirror: 0, foot: 0 }),
      });
    }

    // every night written lets two more of its month's open days grow
    // something. Which days, and what, is the calendar's own doing, so a
    // plant stays where it is until somebody builds there
    {
      const kinds = ["plant_shrub", "plant_flowers", "plant_sapling", "plant_low", "plant_pine", "plant_sapling", "plant_flowers", "plant_stones"];
      const taken = [...standing, ...spots, ...Object.values(placements ?? {})];
      plan.blocks.forEach((block) => {
        const inside = plan.lots.filter((l) => l.x > block.x && l.x < block.x + 7 * CELL && l.z > block.z && l.z < block.z + 6 * CELL);
        const cells = Array.from({ length: 42 }, (_, i) => {
          const rand = rng(hashBlock(`${block.month}:${i}`));
          return { order: rand(), cx: block.x + ((i % 7) + 0.5) * CELL, cz: block.z + (Math.floor(i / 7) + 0.5) * CELL, rand };
        }).sort((a, b) => a.order - b.order);
        for (const { cx, cz, rand } of cells.slice(0, new Set(inside.map((l) => l.date)).size * 2)) {
          const near = (o: { x: number; z: number }) => Math.max(Math.abs(o.x - cx), Math.abs(o.z - cz)) < CELL / 2;
          if (inside.some(near) || taken.some(near) || (plan.tonight && near(plan.tonight))) continue;
          const plant = (dx: number, dz: number) =>
            standing.push({ x: cx + dx, z: cz + dz, name: kinds[Math.floor(rand() * kinds.length)], mirror: rand() < 0.5 ? 1 : 0 });
          const side = rand() < 0.5 ? -1 : 1;
          plant(side * 0.45, (rand() - 0.5) * 0.7);
          if (rand() < 0.5) plant(-side * 0.5, side * 0.45);
        }
      });
    }

    // your own house, from the first evening: it turns with the city
    const house = hasPet ? homeOf(plan.blocks) : null;
    if (house) spots.push({ id: "house", x: house.x, y: 0, z: house.z, frames: [], pick: () => 0, round: "house", solid: "house" });

    // the island itself: a terrain-mapped plane with an organic coastline
    {
      const terr = terrainFor(plan, plots, hasPet);
      terrainRef.current = terr;
      const tex = new THREE.DataTexture(terr.data, terr.w, terr.h, THREE.RedFormat, THREE.UnsignedByteType);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.unpackAlignment = 1;
      tex.needsUpdate = true;
      const gm = h.groundMat!;
      const prev = gm.uniforms.uMap.value as THREE.DataTexture | null;
      if (prev) prev.dispose();
      gm.uniforms.uMap.value = tex;
      (gm.uniforms.uMin.value as THREE.Vector2).set(terr.minX, terr.minZ);
      (gm.uniforms.uInv.value as THREE.Vector2).set(1 / terr.worldW, 1 / terr.worldH);
      const cape = hasPet ? capeOf(plan.blocks) : null;
      (gm.uniforms.uCape.value as THREE.Vector4).set(cape?.x ?? 0, cape?.z ?? 0, cape?.side ?? 0, cape?.root ?? 0);
      if (cape) (gm.uniforms.uCapeSize.value as THREE.Vector2).set(cape.rx, cape.rz);
      const plot = hasPet ? plotOf(plan.blocks) : null;
      if (plot) (gm.uniforms.uPlot.value as THREE.Vector3).set(plot.z, plot.rx, plot.rz);
      gm.uniforms.uWx.value = weather === "rain" ? 1 : weather === "snow" ? 2 : weather === "fog" ? 3 : 0;
      if (h.ground) {
        h.scene.remove(h.ground);
        if (h.water) h.scene.remove(h.water);
        h.ground.geometry.dispose();
      }
      const gGeo = new THREE.PlaneGeometry(terr.worldW, terr.worldH);
      gGeo.rotateX(-Math.PI / 2);
      const gMesh = new THREE.Mesh(gGeo, gm);
      gMesh.position.set(terr.minX + terr.worldW / 2, 0, terr.minZ + terr.worldH / 2);
      gMesh.frustumCulled = false;
      h.scene.add(gMesh);
      h.ground = gMesh;
      h.water = new THREE.Mesh(gGeo, h.waterMat);
      h.water.position.copy(gMesh.position);
      h.water.frustumCulled = false;
      h.water.renderOrder = -3; // the water first, then what is in it, then the town
      h.water.visible = false;
      h.scene.add(h.water);
    }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0); // origin at base — lets intro rise by scaling Y
    const mat = h.buildingMat!;
    mat.uniforms.uWx.value = weather === "snow" ? 2 : weather === "rain" ? 1 : 0;
    mat.uniforms.uSkin.value = skin === "chalk" ? 1.22 : skin === "ink" ? 0.78 : 1;
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, entries.length));
    mesh.count = entries.length;

    const tints = new Float32Array(entries.length * 3);
    const infos = new Float32Array(entries.length * 3);
    entries.forEach((e, i) => {
      const grey = 0.72 + ((e.lot.seed >>> 8) % 100) / 400; // per-building variance
      tints[i * 3] = grey;
      tints[i * 3 + 1] = e.leaf ? 2.0 + grey : grey; // g>1.9 flags foliage
      tints[i * 3 + 2] = e.lampHead ? 2.0 + grey * 1.04 : grey * 1.04; // b>1.9 flags a lamp head
      infos[i * 3] = e.lot.lit;
      infos[i * 3 + 1] = ((e.lot.seed >>> 4) % 1000) / 1000;
      infos[i * 3 + 2] = PART_CODE[e.lampHead ? "panel" : partOf(e.box)];
    });
    geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tints, 3));
    geo.setAttribute("aInfo", new THREE.InstancedBufferAttribute(infos, 3));

    h.scene.add(mesh);
    h.mesh = mesh;
    h.mirror = new THREE.InstancedMesh(geo, h.mirrorMat, 0);
    h.mirror.instanceMatrix = mesh.instanceMatrix; // wherever a wall goes, so does what the water has of it
    h.mirror.count = mesh.count;
    h.mirror.frustumCulled = false;
    h.mirror.renderOrder = -2;
    h.mirror.visible = false;
    h.scene.add(h.mirror);
    h.boxesPerInstance = entries;
    h.movables = movables;

    // new files since last build rise from the ground (the settle ceremony)
    const files = new Set(plan.lots.map((l) => l.file));
    if (knownFilesRef.current === null) {
      knownFilesRef.current = files;
    } else {
      for (const f of files) {
        if (!knownFilesRef.current.has(f)) growRef.current.set(f, 0);
      }
      knownFilesRef.current = files;
    }

    // creatures: people circle their blocks, cats take the kerbs, birds the sky
    if (h.spriteMesh) {
      h.scene.remove(h.spriteMesh);
      h.spriteMesh.geometry.dispose(); // material and atlas live on
    }
    const creatures = creaturesFor(plan, plan.lots.length, extras);
    const was = h.creatures.find((c) => c.kind === "you");
    for (const c of creatures) {
      if (c.kind !== "you" || !setOffRef.current) continue;
      if (stateRef.current.replay?.whole === false) {
        // the street you were on is not there yet: you are out walking
        c.stand = undefined;
        outingRef.current = null;
        alongRef.current = false;
        continue;
      }
      // the city was rebuilt while you were on your way, or after. An evening
      // out stands on this spot: without it you never got off the rocket
      c.stand = was ? was.stand : undefined;
      const out = outingRef.current;
      const from = out?.id === "balloon" ? landing : stood.find((s) => s.id && s.id === out?.id);
      const to = out?.id === "balloon" ? h.landing : spots.find((s) => s.id && s.id === out?.id);
      if (out && from && to) {
        const things = [...h.trees, ...spots, ...ornamentsRef.current];
        outingRef.current = carried(out, { x: to.x - from.x, z: to.z - from.z }, plan, things, c.block, lastDrawRef.current / 1000);
      }
    }
    const slots = creatures.length * 2 + 8 + h.trees.length + h.animSpots.length + 96 + LANDINGS[0]; // your cat and its yard, where the rain lands, emotes, groves, spot animations, street ornaments
    if (slots > 0 && h.spriteMat) {
      const g = new THREE.PlaneGeometry(1, 1);
      g.translate(0, 0.5, 0);
      const rect = new THREE.InstancedBufferAttribute(new Float32Array(slots * 4), 4);
      const paramA = new THREE.InstancedBufferAttribute(new Float32Array(slots * 3), 3);
      rect.setUsage(THREE.DynamicDrawUsage);
      paramA.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute("aRect", rect);
      g.setAttribute("aParam", paramA);
      const mesh = new THREE.InstancedMesh(g, h.spriteMat, slots);
      mesh.count = slots;
      mesh.frustumCulled = false;
      h.scene.add(mesh);
      h.spriteMesh = mesh;
      h.spriteRect = rect;
      h.spriteParam = paramA;
      h.creatures = creatures;
    } else {
      h.spriteMesh = null;
      h.spriteRect = null;
      h.spriteParam = null;
      h.creatures = [];
    }

    const b = plan.bounds;
    centerRef.current.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    if (!homedRef.current && plan.blocks.length > 0) {
      homedRef.current = true;
      setOffRef.current = plan.lots.length > 0; // that evening is behind you
      if (!overture) {
        viewRef.current = homeView(plan.lots.length);
        // the city opens on the plot that is waiting, or on what tonight built:
        // a young one leans towards it, an old one goes to that month
        const newest = plan.lots.reduce<Lot | null>((a, l) => (a && a.date >= l.date ? a : l), null);
        const here = plan.tonight ?? (plan.lots.length > 14 ? newest : null);
        if (here) {
          const dx = here.x - centerRef.current.x;
          const dz = here.z - centerRef.current.z;
          const glass = canvasRef.current;
          const half = (viewRef.current * (glass ? glass.clientWidth / Math.max(1, glass.clientHeight) : 1)) / 2;
          const lean = openingLean({ x: dx, z: dz }, plan.lots.length, yawRef.current, half);
          panRef.current.x = dx * lean;
          panRef.current.z = dz * lean;
          // and you are out walking on that side of the month, not behind it
          const you = h.creatures.find((c) => c.kind === "you" && !c.stand);
          if (you) shiftRef.current.set(you.key, clockAt(you, plan, clock.at(performance.now()) / 1000, { x: here.x + 3, z: here.z + 3 }));
        }
      }
    }
    loop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    h.quantMat!.uniforms.uLevel.value = level;
    (h.quantMat!.uniforms.uSky.value as THREE.Vector3).set(decor.sister ? 1 : 0, decor.comet ? 1 : 0, decor.aurora ? 1 : 0);
    h.groundMat!.uniforms.uAurora.value = decor.aurora ? 1 : 0;
  }, [plan, extras, decor, skin, streak, weather, commissions, level, placements, billboard, hasPet]);

  /* the depot asked where to put something: light the days with room for it.
     After the city is laid out, so it knows what stands where */
  const placingRef = useRef<Room[] | null>(null);
  useEffect(() => {
    const h = hRef.current;
    if (!h || !placing) return;
    const cells = [...openCells(plan, [...(ornaments ?? []), ...h.movables]), ...roomAtHome(placing, plan, ornaments)];
    placingRef.current = cells;
    lightCells(cells, null);
    loop();
    return () => {
      placingRef.current = null;
      lightCells(null, null);
      loop();
    };
  }, [placing, plan, placements, ornaments, decor, commissions, lightCells, loop]);

  /* the Mirror: a new look recomposes your nine frames into the atlas.
     Texture and frame table swap in the same tick — they must never
     disagree, or every sprite in town samples the wrong rectangle.
     When it rains, everybody's umbrella goes in with them. */
  const raining = weather === "rain";
  useEffect(() => {
    const h = hRef.current;
    if (!h || !h.spriteMat) return;
    const cat = composePet(pet.wear, pet.close);
    petArtRef.current = { rows: cat, worn: `${pet.wear} ${pet.close}` };
    const you = composeYou(look);
    const atlas = buildAtlas({ ...you, ...outingFrames(you), ...composeCitizens(), ...cat }, raining);
    const tex = new THREE.DataTexture(atlas.data, atlas.size, atlas.tall, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    const old = h.spriteMat.uniforms.uTex.value as THREE.DataTexture | null;
    h.spriteMat.uniforms.uTex.value = tex;
    (h.spriteMat.uniforms.uAtlas.value as THREE.Vector2).set(atlas.size, atlas.tall);
    (h.spriteMat.uniforms.uFine.value as THREE.DataTexture | null)?.dispose();
    h.spriteMat.uniforms.uFine.value = null; // the next frame down there makes it again
    h.spriteFrames = atlas.frames;
    h.atlas = atlas;
    if (old) old.dispose();
    loop();
  }, [look, pet.wear, pet.close, raining, loop]);

  /* redraw on prop changes */
  useEffect(() => {
    buildingsDirtyRef.current = true;
    loop();
  }, [plan, focus, matches, intro, levelCap, extras, decor, skin, streak, loop]);

  /* another page goes up, or the replay is over and everything simply stands */
  useEffect(() => {
    if (!replay && !replayedRef.current) return;
    if (!replay) growRef.current.clear();
    replayedRef.current = Boolean(replay);
    buildingsDirtyRef.current = true;
    loop();
  }, [replay, loop]);

  /* month navigation from the dock */
  useEffect(() => {
    if (!goMonth) return;
    panTargetRef.current = {
      x: goMonth.x + 10.5 - centerRef.current.x,
      z: goMonth.z + 9 - centerRef.current.z,
    };
    loop();
  }, [goMonth, loop]);

  /* something from the depot: over to it, and close enough to see it */
  useEffect(() => {
    const h = hRef.current;
    if (!visit || !h) return;
    const { plan: pl } = stateRef.current;
    const t = lastDrawRef.current / 1000;
    const yaw = yawRef.current;
    alongRef.current = false;
    if (visit.id === "aurora" || visit.id === "sister") {
      // up in the sky: the far shore, with nothing but sky behind it
      const b = pl.bounds;
      const far = [[b.minX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.minZ], [b.maxX, b.maxZ]]
        .sort((p, q) => p[0] * Math.sin(yaw) + p[1] * Math.cos(yaw) - q[0] * Math.sin(yaw) - q[1] * Math.cos(yaw))[0];
      panTargetRef.current = { x: far[0] - centerRef.current.x, z: far[1] - centerRef.current.z };
      loop();
      return;
    }
    const at = goodsAt(visit.id, t);
    if (!at) return;
    // what moves is looked for again every frame; the rest stays put
    const moves = ["cats", "dog", "birds", "balloon", "tram"].includes(visit.id);
    visitRef.current = { id: visit.id, since: -1, at: moves ? null : at };
    panTargetRef.current = lookingAt(at);
    if (viewRef.current > VIEW_DEFAULT * 1.05) {
      viewGoalRef.current = null;
      overtureTweenRef.current = { t0: clock.at(performance.now()), from: viewRef.current, to: VIEW_DEFAULT, dur: 1100 };
    }
    loop();
  }, [visit, loop, goodsAt, lookingAt]);

  /* level up: a growth wave rolls out from the newest block */
  useEffect(() => {
    if (prevCapRef.current !== null && levelCap > prevCapRef.current && plan.blocks.length > 0) {
      const nb = plan.blocks[plan.blocks.length - 1];
      waveRef.current = {
        x: nb.x + 10.5,
        z: nb.z + 9,
        start: clock.at(performance.now()),
        oldCap: prevCapRef.current,
      };
      buildingsDirtyRef.current = true;
      loop();
    }
    prevCapRef.current = levelCap;
  }, [levelCap, plan, loop]);

  /* a new structure settles: amber beam + camera glide */
  useEffect(() => {
    if (!ceremony || ceremony.n === ceremonySeenRef.current) return;
    const lot = plan.lots.find((l) => l.file === ceremony.file);
    if (!lot) return; // the plan has not caught up yet — the next one will
    ceremonySeenRef.current = ceremony.n;
    ceremonyRef.current = { x: lot.x, z: lot.z, start: clock.at(performance.now()) };
    buildingsDirtyRef.current = true;
    panTargetRef.current = {
      x: lot.x - centerRef.current.x,
      z: lot.z - centerRef.current.z,
    };
    if (ceremony.from !== undefined) {
      // the book is away: what tonight's words came to goes up before you,
      // close by, and only then does the camera step back
      const t0 = clock.at(performance.now());
      growRef.current.set(lot.file, ceremony.from);
      riseHoldRef.current = { file: lot.file, until: t0 + 500, pace: Math.max(1.6, (lot.floors - ceremony.from) / 2.2) };
      viewRef.current = WRITE_VIEW;
      viewGoalRef.current = null;
      overtureTweenRef.current = { t0: t0 + RISE_SEEN_MS, from: WRITE_VIEW, to: homeView(plan.lots.length), dur: 1500 };
    }
    loop();
  }, [ceremony, plan, loop]);

  /* the camera travels to tonight's building while you write */
  useEffect(() => {
    if (!focus) return;
    const lot = plan.lots.find((l) => l.file === focus);
    if (!lot) return;
    panTargetRef.current = {
      x: lot.x - centerRef.current.x,
      z: lot.z - centerRef.current.z,
    };
    loop();
  }, [focus, plan, loop]);

  /* weather changes retint the particles and update the fog uniform */
  useEffect(() => {
    const h = hRef.current;
    if (!h) return;
    if (h.weatherMesh) {
      const attr = h.weatherMesh.geometry.getAttribute("aTint") as THREE.InstancedBufferAttribute;
      (attr.array as Float32Array).forEach((_, i, all) => { all[i] = weather === "snow" ? 0.95 : RAIN[DEPTH[Math.floor(i / 3) % DEPTH.length]].pale; });
      attr.needsUpdate = true;
    }
    h.quantMat.uniforms.uFog.value = weather === "fog" ? 1 : 0;
    loop();
  }, [weather, loop]);

  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) loop();
    };
    document.addEventListener("visibilitychange", onVisible);
    const observer = new ResizeObserver(() => loop());
    if (canvasRef.current) observer.observe(canvasRef.current);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      observer.disconnect();
    };
  }, [loop]);

  /* ---------- interaction ---------- */

  const boxUnder = useCallback((clientX: number, clientY: number): Handles["boxesPerInstance"][number] | null => {
    const h = hRef.current;
    const canvas = canvasRef.current;
    if (!h || !h.mesh || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const caster = new THREE.Raycaster();
    caster.setFromCamera(ndc, glassOf(h));
    const hit = caster.intersectObject(h.mesh, false)[0];
    return hit?.instanceId === undefined ? null : (h.boxesPerInstance[hit.instanceId] ?? null);
  }, []);
  const raycast = useCallback((clientX: number, clientY: number): string | null => {
    const file = boxUnder(clientX, clientY)?.lot.file ?? null;
    if (file === "__billboard__") return file;
    return file && file.startsWith("__") ? null : file;
  }, [boxUnder]);

  /** clamp a view height to [closest stop, whole-city overview] */
  const clampView = useCallback((v: number) => {
    const b = stateRef.current.plan.bounds;
    const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ, 20);
    const maxView = Math.max(VIEW_STOPS[0], span * 0.8);
    return Math.min(maxView, Math.max(VIEW_MIN, v));
  }, []);

  /** shortly after a zoom gesture ends, glide to the nearest detent */
  const scheduleViewSnap = useCallback(() => {
    if (viewSnapTimerRef.current !== null) window.clearTimeout(viewSnapTimerRef.current);
    viewSnapTimerRef.current = window.setTimeout(() => {
      viewSnapTimerRef.current = null;
      const v = viewRef.current;
      if (v > VIEW_STOPS[0] * 1.25) return; // free overview — no detent out here
      let best = VIEW_STOPS[0];
      for (const s of VIEW_STOPS) {
        if (Math.abs(Math.log(v / s)) < Math.abs(Math.log(v / best))) best = s;
      }
      viewGoalRef.current = best;
      loop();
    }, 240);
  }, [loop]);

  /** nearest resident within tap radius, in screen space — sprite quads
   *  are sized in the vertex shader, so CPU raycasts can't see them */
  const pickCreature = useCallback(
    (clientX: number, clientY: number) => {
      const h = hRef.current;
      const canvas = canvasRef.current;
      if (!h || !canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const radius = window.matchMedia("(pointer: coarse)").matches ? 30 : 22;
      let best: { key: string; kind: string; seed: number; x: number; y: number } | null = null;
      let bestD = radius;
      for (const c of h.creatures) {
        if (c.kind === "bird") continue; // you can't greet a courier ship
        // aboard something you are not standing where your feet are
        if (c.kind === "you" && outingRef.current && aboard(outingRef.current)) continue;
        // and from behind you are in your own way: it is the street ahead that was meant
        if (c.kind === "you" && h.down) continue;
        const pos = projectCreature(c.key, lastDrawRef.current);
        if (!pos) continue;
        // aim at the body: down in the street there is a good deal of it
        const tall = h.down ? canvas.clientHeight * sizeAt(h, pos.gx, 1, pos.gz) * (SPRITE_WORLD_H[c.kind] ?? 1) : 0;
        // and the umbrella over them is them too
        const lid = c.kind === "person" ? tall * lidRef.current : 0;
        const d = h.down
          ? Math.abs(pos.x - px) < Math.max(tall * 0.35, 16) && py > pos.y - 4 - lid && py < pos.y + tall * 1.1 ? radius / (1 + tall) : Infinity
          : Math.hypot(pos.x - px, pos.y - py + 8);
        if (d < bestD) {
          bestD = d;
          best = { key: c.key, kind: c.kind, seed: c.seed, x: pos.x, y: pos.y };
        }
      }
      const cat = projectCreature(PET_KEY, lastDrawRef.current);
      const catTall = cat && h.down ? canvas.clientHeight * sizeAt(h, cat.gx, 0.5, cat.gz) : 0;
      if (cat && (h.down ? Math.abs(cat.x - px) < catTall * 0.5 && py > cat.y - 4 && py < cat.y + catTall * 1.1 : Math.hypot(cat.x - px, cat.y - py + 8) < bestD))
        best = { key: PET_KEY, kind: "cat", seed: 0, x: cat.x, y: cat.y };
      return best;
    },
    [projectCreature],
  );

  /** how the drawn things lie under a finger, and whether a building hides them */
  const underFinger = useCallback((clientX: number, clientY: number, building: string | null) => {
    const h = hRef.current;
    const canvas = canvasRef.current;
    if (!h || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const t = lastDrawRef.current / 1000;
    const yaw = settledYawRef.current;
    const toward = (p: Ground) => p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
    const lot = building ? stateRef.current.plan.lots.find((l) => l.file === building) : undefined;
    const hidden = (at: Ground) => lot !== undefined && toward(lot) > toward(at);
    /** drawn pixels right of and above the foot of a drawing */
    const from = (x: number, y: number, z: number) => {
      const p = new THREE.Vector3(x, y, z).project(glassOf(h));
      if (p.z > 1) return { right: Infinity, up: Infinity }; // behind you
      // CSS pixels to a drawn one
      const grain = canvas.clientHeight * sizeAt(h, x, y, z) * TEXEL;
      return {
        right: (px - (p.x * 0.5 + 0.5) * canvas.clientWidth) / grain,
        up: ((-p.y * 0.5 + 0.5) * canvas.clientHeight - py) / grain,
      };
    };
    /** in the street: from your eye out through the finger */
    const sight = () => {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((px / canvas.clientWidth) * 2 - 1, 1 - (py / canvas.clientHeight) * 2), h.walk);
      return ray.ray;
    };
    /** the finger on a box. Where the glass is cleared round you, whatever is
     *  nearer than you are is not what was meant: you can see past it */
    const touches = (box: THREE.Box3, turn?: THREE.Matrix4): boolean => {
      const ray = sight();
      const eye = ray.origin.clone();
      if (turn) ray.applyMatrix4(turn.clone().invert());
      const on = ray.intersectBox(box, new THREE.Vector3());
      if (!on) return false;
      if (turn) on.applyMatrix4(turn);
      const you = h.buildingMat!.uniforms.uYou.value as THREE.Vector4;
      const right = ((px / canvas.clientWidth) * 2 - 1 - you.x) * (canvas.clientWidth / canvas.clientHeight);
      const up = 1 - (py / canvas.clientHeight) * 2 - you.y;
      const cleared = you.w > 0 && Math.hypot(right * 1.25, up * 0.8) < 0.27;
      return !(cleared && eye.distanceTo(on) < you.z - 0.7);
    };
    /** a drawing that moves: its foot, when the finger is on its ink */
    const onSpot = (sp: Handles["animSpots"][number]): Ground | null => {
      const fi = sp.pick(t);
      if (fi < 0) return null;
      const d = sp.drift?.(t);
      const at = { x: sp.x + (d?.x ?? 0), z: sp.z + (d?.z ?? 0) };
      const y = sp.y + (d?.y ?? 0);
      const real = h.down && sp.solid && h.solids[sp.solid]?.mesh;
      if (h.down && (real || sp.flat)) {
        if (!real || !real.visible || hidden(at)) return null;
        return touches(new THREE.Box3().setFromObject(real).expandByScalar(0.1)) ? at : null;
      }
      const cut = h.down && sp.seen ? h.thick[sp.seen(yaw, t).name] : undefined;
      if (cut) {
        // it stands along the street, so the finger is laid against that, not
        // against the drawing that faced you from the map
        if (!cut.visible || hidden(at)) return null;
        cut.geometry.computeBoundingBox();
        const box = cut.geometry.boundingBox!.clone().expandByScalar(2);
        const m = new THREE.Matrix4();
        for (let i = 0; i < cut.count; i += 1) {
          cut.getMatrixAt(i, m);
          if (Math.hypot(m.elements[12] - at.x, m.elements[14] - at.z) < 0.1 && touches(box, m)) return at;
        }
        return null;
      }
      const reach = [0, -2, 2];
      const round = sp.round && h.rounds?.[sp.round];
      if (round) {
        const { view, tex } = round;
        const out = (view.foot * TEXEL) / Math.sin(ELEVATION);
        const q = from(at.x + Math.sin(yaw) * out, y, at.z + Math.cos(yaw) * out);
        return !hidden(at) && reach.some((a) => reach.some((b) =>
          onSheet(tex.image.data as Uint8Array, view, Math.floor(q.right + view.w / 2) + a, Math.floor(view.h - q.up) + b))) ? at : null;
      }
      const v = sp.seen?.(yaw, t);
      if (!v && sp.id === "fireworks") {
        // sparks are mostly gaps: anywhere in the flower will do
        const q = from(at.x, y, at.z);
        return !building && Math.hypot(q.right, q.up - BURST_SIZE / 2) < BURST_SIZE / 2 ? at : null;
      }
      const near = ((v?.foot ?? 0) * TEXEL) / Math.sin(ELEVATION);
      const q = from(at.x + Math.sin(yaw) * near, y + ((v?.lift ?? 0) * TEXEL) / Math.cos(ELEVATION), at.z + Math.cos(yaw) * near);
      if (hidden(at)) return null;
      const name = v?.name ?? sp.frames[fi] ?? sp.frames[0];
      const f = h.spriteFrames[name];
      return f && reach.some((a) => reach.some((b) => inked(name, Math.floor(q.right + f.w / 2) + a, Math.floor(f.h - q.up) + b, v?.mirror ?? 0))) ? at : null;
    };
    /** something low and small: a finger may land a little above it */
    const onSmall = (name: string, at: Ground): boolean => {
      const q = from(at.x, 0, at.z);
      const f = h.spriteFrames[name];
      return !hidden(at) && f !== undefined && Math.abs(q.right) < f.w / 2 + 3 && q.up > -4 && q.up < f.h + 6;
    };
    return { py, toward, onSpot, onSmall };
  }, []);

  /** the cinema, the tram or a bursting shell under the finger, and whether
   *  a building hides it */
  const pickOuting = useCallback((clientX: number, clientY: number, building: string | null): { id: OutingId; bench?: Ground } | null => {
    const h = hRef.current;
    const canvas = canvasRef.current;
    const under = underFinger(clientX, clientY, building);
    if (!h || !canvas || !under) return null;
    const { py } = under;
    let first: { id: OutingId; off: number } | null = null;
    for (const sp of h.animSpots) {
      const at = sp.id && under.onSpot(sp);
      if (!sp.id || !at) continue;
      if (!h.down) return { id: sp.id };
      // one behind another, down in the street: the nearer
      const off = Math.hypot(at.x - h.walk.position.x, at.z - h.walk.position.z);
      if (!first || off < first.off) first = { id: sp.id, off };
    }
    if (first) return { id: first.id };
    // out on the bicycle: it is wherever you are
    const out = outingRef.current?.ride && outingRef.current.phase === "there" ? outingRef.current : null;
    if (out && under.onSmall("ride_8_0", out.at)) return { id: out.id, bench: out.bench };
    for (const b of seatsOf(h.trees, ornamentsRef.current)) if (!(out && b.id === out.id) && under.onSmall(b.name, b)) return { id: b.id, bench: { x: b.x, z: b.z } };
    if (h.ground && h.groundMat!.uniforms.uAurora.value > 0 && !building) {
      // open sky, where the curtains hang: nothing of the island under here
      const g = groundPoint(clientX, clientY);
      const u = h.groundMat!.uniforms;
      const img = (u.uMap.value as THREE.DataTexture).image;
      const col = g ? Math.floor((g.x - u.uMin.value.x) * u.uInv.value.x * img.width) : -1;
      const row = g ? Math.floor((g.z - u.uMin.value.y) * u.uInv.value.y * img.height) : -1;
      const land = col >= 0 && row >= 0 && col < img.width && row < img.height && (img.data as Uint8Array)[row * img.width + col] > 0;
      if (!land && py < canvas.clientHeight * 0.42) return { id: "aurora" };
    }
    return null;
  }, [groundPoint, underFinger]);

  /** the cat's bed, or the gatepost with its face on it when nobody is passing */
  const pickNest = useCallback((clientX: number, clientY: number, building: string | null, alone: boolean): boolean => {
    const bed = ornamentsRef.current.find((o) => o.id === "nest");
    if (!bed || encRef.current || overtureStopRef.current || overtureHoldRef.current || wonderRef.current) return false;
    const under = underFinger(clientX, clientY, building === "__billboard__" ? null : building);
    return under !== null && (under.onSmall(ornArt(bed), bed) ||
      (alone && petLookRef.current.close === 3 && under.onSmall("pet_sign", yardAt(bed, stateRef.current.plan.blocks).sign)));
  }, [underFinger]);

  /** something of yours that may be picked up: the nearest one the finger is on */
  const pickMovable = useCallback((clientX: number, clientY: number): string | null => {
    const h = hRef.current;
    const box = boxUnder(clientX, clientY);
    const building = box && !box.lot.file.startsWith("__") ? box.lot.file : null;
    const under = underFinger(clientX, clientY, building);
    if (!h || !under) return null;
    let best: { id: string; near: number } | null = null;
    const take = (id: string, at: Ground) => {
      const near = under.toward(at);
      if (!best || near > best.near) best = { id, near };
    };
    for (const o of ornamentsRef.current) if (under.onSmall(ornArt(o), o)) take(o.id, o);
    for (const sp of h.animSpots) {
      const id = sp.goods ?? sp.id;
      if (!id || !h.movables.some((m) => m.id === id)) continue;
      const at = under.onSpot(sp);
      if (at) take(id, at);
    }
    const id = (best as { id: string } | null)?.id ?? box?.goods ?? null;
    // not from under you
    const out = outingRef.current;
    const foot = id && footOf(id);
    if (!foot) return null;
    const on = out && aboard(out) && (out.bench ? Math.hypot(out.bench.x - foot.x, out.bench.z - foot.z) < 0.1 : out.id === id);
    return on ? null : id;
  }, [boxUnder, underFinger, footOf]);

  /** a finger that has not moved yet, on something you could pick up */
  const pressRef = useRef<{ id: string; x: number; y: number; timer: number } | null>(null);
  const endPress = useCallback(() => {
    if (pressRef.current) window.clearTimeout(pressRef.current.timer);
    pressRef.current = null;
  }, []);
  useEffect(() => endPress, [endPress]);

  const pickUp = useCallback(() => {
    const press = pressRef.current;
    const h = hRef.current;
    pressRef.current = null;
    const foot = press && footOf(press.id);
    const g = press && groundPoint(press.x, press.y);
    if (!press || !h || !foot || !g) return;
    dragRef.current = null;
    // the camera is yours while you carry something
    panTargetRef.current = null;
    alongRef.current = false;
    visitRef.current = null;
    const others = [...ornamentsRef.current, ...h.movables].filter((o) => o.id !== press.id);
    const cells = [...openCells(stateRef.current.plan, [...others, foot]), ...roomAtHome(press.id, stateRef.current.plan, ornamentsRef.current)];
    heldRef.current = {
      id: press.id,
      grab: { x: foot.x - g.x, z: foot.z - g.z },
      finger: { x: press.x, y: press.y },
      from: { x: press.x, y: press.y },
      cells, home: foot, at: { ...foot }, goal: foot, cell: null,
      lift: 0, off: { x: 0, y: 0, z: 0 }, since: null, last: clock.at(performance.now()),
    };
    lightCells(cells, null);
    onHold?.(press.id);
    loopRef.current?.();
  }, [footOf, groundPoint, lightCells, onHold]);

  /** out of your hand: onto the day it is over, or back where it came from */
  const letGo = useCallback((drop: boolean) => {
    const held = heldRef.current;
    if (!held || held.since !== null) return;
    if (drop) aimHeld();
    const to = drop ? held.cell : null;
    held.goal = to ?? held.home;
    held.since = clock.at(performance.now());
    lightCells(null, null);
    onHold?.(null);
    if (to) onMove?.(held.id, to.x, to.z);
    loopRef.current?.();
  }, [aimHeld, lightCells, onHold, onMove]);

  const whereYouAre = useCallback((you: Creature, t: number): Ground => {
    if (you.stand) return { x: you.stand.x, z: you.stand.z };
    const off = offsetRef.current.get(you.key);
    const p = poseAt(you, stateRef.current.plan, t + (shiftRef.current.get(you.key) ?? 0));
    return { x: p.x + (off?.x ?? 0), z: p.z + (off?.z ?? 0) };
  }, []);

  /** off you go: from wherever you are standing, if you are free to */
  const startOuting = useCallback((id: OutingId, bench?: { x: number; z: number }) => {
    const h = hRef.current;
    const you = h?.creatures.find((c) => c.kind === "you");
    const spot = bench ?? (id === "balloon" ? h?.landing : h?.animSpots.find((s) => s.id === id));
    if (!h || !you || (!spot && id !== "aurora")) return;
    const { plan: pl } = stateRef.current;
    const t = lastDrawRef.current / 1000;
    const from = whereYouAre(you, t);
    const st = streetRef.current;
    /** you are seen from behind the whole time, and things stand as they stand */
    const down = st.want && staysDown(id);
    const yaw = down ? standsAt(id, 1) : st.p > 0 ? mapHeading(yawRef.current, st.map) : settledYawRef.current;
    const near = down && spot ? (from.z < spot.z ? -1 : 1) : Math.cos(yaw) > -0.1 ? 1 : -1; // the side of a tram line you are seen on
    // round to the side of it you get on at
    const foot = isToy(id) ? turned({ x: TOY_FOOT[id].across * TEXEL, z: TOY_FOOT[id].near }, yaw) : null;
    // behind your chair, whichever way the screen faces
    const way = h.animSpots.find((s) => s.id === "cinema")?.way ?? 0;
    const aisle = turned({ x: cinemaSeat.x, z: cinemaSeat.z + 0.65 }, way);
    if (id === "cinema" && spot && !down) yawTargetRef.current = screenView(pl.lots, spot, way, yawTargetRef.current);
    /** down here you go to the side of it you are on */
    const side = spot ? Math.atan2(from.x - spot.x, from.z - spot.z) : 0;
    const beside = (way: number, far: number) => ({ x: spot!.x + Math.sin(way) * far, z: spot!.z + Math.cos(way) * far });
    const goal = down && id === "carousel" ? beside(side, RIDE.DISC * TEXEL + 0.35)
      : down && id === "ferris" ? beside(Math.cos(side - yaw) < 0 ? yaw + Math.PI : yaw, 1.3)
      : down && id === "observatory" ? beside(yaw, 1.8)
      : !spot
      ? { x: from.x - Math.sin(yaw) * 9, z: from.z - Math.cos(yaw) * 9 } // up the screen: that is where it hangs
      : id === "cinema" ? { x: spot.x + aisle.x, z: spot.z + aisle.z }
      : id === "carousel" ? { x: spot.x + Math.sin(yaw) * 1.4, z: spot.z + Math.cos(yaw) * 1.4 }
      : id === "rocket" ? { x: spot.x + Math.sin(yaw) * 1.1, z: spot.z + Math.cos(yaw) * 1.1 }
      : id === "ferris" || id === "balloon" ? { x: spot.x + Math.sin(yaw) * 1.3, z: spot.z + Math.cos(yaw) * 1.3 }
      : id === "tram" ? { x: spot.x, z: spot.z + near }
      : id === "observatory" ? { x: spot.x - 0.4, z: spot.z + 1.7 }
      : id === "bicycle" ? { x: spot.x + Math.sin(yaw) * 0.9, z: spot.z + Math.cos(yaw) * 0.9 }
      : id === "bench" ? { x: spot.x, z: spot.z - 0.7 } // from the pavement
      : id === "house" ? homeOf(pl.blocks)?.step ?? spot
      : foot ? { x: spot.x + foot.x, z: spot.z + foot.z }
      : { x: spot.x, z: spot.z };
    const things = [...h.trees, ...h.animSpots, ...ornamentsRef.current];
    const o: Outing = { ...setOut(id, pl, things, from, goal, t), ...(bench && { bench }) };
    if (id === "bicycle") {
      o.facing = yaw + Math.PI / 2; // as it is drawn standing there
      if (down) o.ahead = yawRef.current + Math.PI; // and off up the street you are looking along
    }
    outingRef.current = o;
    you.stand = from;
    setOffRef.current = true;
    leaveAtRef.current = null;
    offsetRef.current.delete(you.key);
    if (down) {
      st.follow = true;
      st.look = null;
      st.spin = 0;
      if (o.phase === "there") lookOnRef.current(o); // it is up in the sky: no need to go anywhere
      loopRef.current?.();
      return;
    }
    alongRef.current = true;
    askStreet(false); // up there only the map has room for it
    if (!overhead(id)) {
      // the camera waits for you there
      const to = o.path[o.path.length - 1] ?? goal;
      const look = id === "tram" || !spot ? to : spot;
      // the stars are up: leave room for them over the dome
      const lift = id === "observatory" ? 4.5 : 0;
      panTargetRef.current = {
        x: look.x - Math.sin(yaw) * lift - centerRef.current.x,
        z: look.z - Math.cos(yaw) * lift - centerRef.current.z,
      };
      if (viewRef.current > VIEW_DEFAULT * 1.05) {
        viewGoalRef.current = null;
        overtureTweenRef.current = { t0: clock.at(performance.now()), from: viewRef.current, to: VIEW_DEFAULT, dur: 1100 };
      }
    }
    loopRef.current?.();
  }, [whereYouAre, askStreet]);

  startOutingRef.current = startOuting;

  /** what you would walk round */
  const inTheWay = () => {
    const h = hRef.current;
    return h ? [...h.trees, ...h.animSpots.filter((o) => o.y < 1), ...ornamentsRef.current] : [];
  };

  /** where a touch of the street would put you, if you are free to go */
  const standAt = useCallback((at: Ground) => {
    const terr = terrainRef.current;
    const busy = overtureStopRef.current || overtureHoldRef.current || wonderRef.current || encRef.current || stateRef.current.replay;
    if (!terr || busy) return null;
    const { plan: pl } = stateRef.current;
    // a tram line is to cross, not to stand on
    const tram = decor.tram && pl.blocks.length > 0 ? tramLine(pl.blocks[pl.blocks.length - 1]) : null;
    const land = (p: Ground) => {
      if (tram && Math.abs(p.z - tram.z) < 0.6 && Math.abs(p.x - tram.mid) < tram.reach + 2) return false;
      const i = Math.floor(((p.x - terr.minX) / terr.worldW) * terr.w);
      const j = Math.floor(((p.z - terr.minZ) / terr.worldH) * terr.h);
      const id = i < 0 || j < 0 || i >= terr.w || j >= terr.h ? 0 : terr.data[j * terr.w + i];
      return id === T_GRASS || id === T_PATH || id === T_PLAZA;
    };
    return strollSpot(pl, inTheWay(), at, land, ornamentsRef.current.some((o) => o.id === "nest"));
  }, [decor.tram]);

  /** a touch of the street: go there, if there is ground to stand on */
  const strollTo = useCallback((at: Ground): boolean => {
    const h = hRef.current;
    const you = h?.creatures.find((c) => c.kind === "you");
    const to = standAt(at);
    if (!h || !you || !to) return false;
    const { plan: pl } = stateRef.current;
    const things = inTheWay();
    const t = lastDrawRef.current / 1000;
    const shows = (p: Ground) => {
      const v = new THREE.Vector3(p.x, 0.8, p.z).project(glassOf(h));
      return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15;
    };
    const start = whereYouAre(you, t);
    const { from, path } = nearer(start, wayTo(pl, things, start, to), shows);
    outingRef.current = {
      ...setOff("stroll", from, path, t),
      // and then you look round, unless somebody is behind you
      facing: streetRef.current.want ? Math.atan2(to.x - (path.at(-2) ?? from).x, to.z - (path.at(-2) ?? from).z) : settledYawRef.current,
      ...(to.yard && { stay: YARD_SECONDS }),
    };
    you.stand = from;
    setOffRef.current = true;
    leaveAtRef.current = null;
    offsetRef.current.delete(you.key);
    alongRef.current = false;
    streetRef.current.follow = true;
    loopRef.current?.();
    return true;
  }, [whereYouAre, standAt]);
  strollToRef.current = strollTo;
  standAtRef.current = standAt;
  /** down in the street: a few steps on, the way you are looking */
  const walkOn = useCallback(() => {
    const { x, z } = youRef.current;
    return strollTo({ x: x - Math.sin(yawRef.current) * 7, z: z - Math.cos(yawRef.current) * 7 });
  }, [strollTo]);
  /** the finger has been down long enough: off you go, the way you look */
  const startStride = useCallback((finger: number, x: number) => {
    const h = hRef.current;
    const terr = terrainRef.current;
    const st = streetRef.current;
    const drag = dragRef.current;
    if (!h || !terr || !drag || drag.moved || st.p !== 1 || !st.want || encRef.current || !streetFree()) return;
    drag.moved = true; // whatever comes of it, letting go is no tap
    if (!onGroundTap?.(youRef.current.x, youRef.current.z, true)) return;
    const out = outingRef.current;
    const t = lastDrawRef.current / 1000;
    if (out && aboard(out) && (airborne(out, t) || out.id === "house")) {
      // down first; and out at the door, for the lens looks in at it
      outingRef.current = airborne(out, t) ? letDown(out, t) : stepOffRef.current(out);
      loop();
      return;
    }
    st.look = { yaw: null, tilt: streetTilt, age: 0 };
    const land = (p: Ground) => {
      const i = Math.floor(((p.x - terr.minX) / terr.worldW) * terr.w);
      const j = Math.floor(((p.z - terr.minZ) / terr.worldH) * terr.h);
      const id = i < 0 || j < 0 || i >= terr.w || j >= terr.h ? 0 : terr.data[j * terr.w + i];
      return id === T_GRASS || id === T_PATH || id === T_PLAZA;
    };
    const wide: Record<string, number> = { carousel: RIDE.DISC * TEXEL + 0.3, observatory: 1.5, rocket: 1 };
    const things: GoRound[] = [
      ...h.trees.map((o) => ({ x: o.x, z: o.z, r: 0.6 })),
      ...ornamentsRef.current.map((o) => ({ x: o.x, z: o.z, r: 0.8 })),
      // the tram is never where it was: nobody waits for it to have gone by
      ...h.animSpots.filter((o) => o.y < 1 && o.solid !== "tram" && o.solid !== "house").flatMap((o): GoRound[] =>
        o.solid === "cinema"
          ? [-1, -0.5, 0, 0.5, 1].map((k) => {
              const p = turned({ x: (k * SCREEN.w) / 2, z: -SCREEN.back }, o.way ?? 0);
              return { x: o.x + p.x, z: o.z + p.z, r: 0.7 };
            })
          : [{ x: o.x, z: o.z, r: wide[o.solid ?? ""] ?? 0.8 }]),
    ];
    st.follow = false;
    st.spin = 0;
    thenRef.current = null;
    nextRef.current = null;
    calledRef.current = null;
    standStill(yawRef.current + Math.PI);
    strideRef.current = {
      finger, x0: x, x, since: lastDrawRef.current / 1000, gone: 0,
      may: treads(stateRef.current.plan, things, land, ornamentsRef.current.some((o) => o.id === "nest")),
    };
    onStride?.();
    loop();
  }, [loop, onGroundTap, onStride, standStill]);
  const endStride = useCallback(() => {
    if (!strideRef.current) return;
    strideRef.current = null;
    if (encRef.current) return;
    const at = { x: youRef.current.x, z: youRef.current.z };
    standStill(yawRef.current + Math.PI);
    // not in the middle of the rails, nor half in a hedge
    const clear = standAtRef.current(at);
    if (clear && Math.hypot(clear.x - at.x, clear.z - at.z) > 0.35) {
      strollToRef.current(clear);
      streetRef.current.follow = false;
    }
    loopRef.current?.();
  }, [standStill]);
  endStrideRef.current = endStride;
  useEffect(() => {
    // called away with the finger still down: nobody will say it was lifted
    const away = () => endStrideRef.current();
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", away);
    };
  }, []);
  /** whether a finger is on you, seen from behind. What comes between is drawn
   *  thin enough to look through, so it does not count */
  const onMyBack = (clientX: number, clientY: number): boolean => {
    const h = hRef.current;
    const canvas = canvasRef.current;
    if (!h?.down || !canvas || encRef.current || (outingRef.current && aboard(outingRef.current))) return false;
    const rect = canvas.getBoundingClientRect();
    const { x, y, z } = youRef.current;
    const feet = new THREE.Vector3(x, y, z).project(h.walk);
    const tall = canvas.clientHeight * sizeAt(h, x, y + 1, z) * SPRITE_WORLD_H.you;
    const dx = clientX - rect.left - ((feet.x + 1) / 2) * canvas.clientWidth;
    const up = ((1 - feet.y) / 2) * canvas.clientHeight - (clientY - rect.top);
    return Math.abs(dx) < tall * 0.3 && up > 0 && up < tall * (1.05 + lidRef.current);
  };

  /** whether it is on the arrow: a finger wide, at least */
  const arrowUnder = (clientX: number, clientY: number): Play | null => {
    const h = hRef.current;
    const canvas = canvasRef.current;
    const arrow = arrowRef.current;
    if (!h?.down || !canvas || !arrow) return null;
    const rect = canvas.getBoundingClientRect();
    const p = new THREE.Vector3(arrow.on.x, arrow.on.y + 0.35, arrow.on.z);
    p.project(h.walk);
    if (p.z > 1) return null;
    const off = Math.hypot(((p.x + 1) / 2) * canvas.clientWidth - clientX + rect.left, ((1 - p.y) / 2) * canvas.clientHeight - clientY + rect.top);
    return off < 30 ? arrow.at : null;
  };

  /** two fingers, or a mouse, take hold of the lens */
  const holdStreet = useCallback((y: number, at: number): boolean => {
    const st = streetRef.current;
    if (stillRef.current) return false;
    if (st.p === 0 || !st.want) {
      const may = readyStreet();
      if (may !== true) {
        if (may) onStreetRef.current?.(may);
        return false;
      }
    } else if (st.p === 1) {
      st.map = mapHeading(yawRef.current, st.map);
      st.way = yawRef.current;
    }
    st.tween = null;
    st.hand = { from: st.p, y, at: y, t: at, speed: 0 };
    return true;
  }, [readyStreet]);
  const tipStreet = useCallback((y: number, at: number) => {
    const st = streetRef.current;
    const hand = st.hand;
    if (!hand) return;
    const tall = canvasRef.current?.clientHeight ?? 800;
    const p = tipped(hand.from, y - hand.y, tall);
    const dt = Math.max(1, at - hand.t) / 1000;
    hand.speed += ((p - st.p) / dt - hand.speed) * Math.min(1, dt / 0.06);
    hand.at = y;
    hand.t = at;
    st.p = p;
    loopRef.current?.();
  }, []);
  /** and let go of it: on to whichever end it was going for */
  const dropStreet = useCallback((at: number) => {
    const st = streetRef.current;
    const hand = st.hand;
    if (!hand) return;
    st.hand = null;
    const on = landsDown(st.p, hand.from, at - hand.t > 90 ? 0 : hand.speed);
    st.tween = null;
    askStreet(on);
  }, [askStreet]);

  useEffect(() => {
    stillRef.current = still;
    if (still) {
      // whatever a finger was in the middle of is over
      endStride();
      endPress();
      letGo(false);
      streetRef.current.spin = 0;
      if (hoverRef.current !== null) {
        hoverRef.current = null;
        buildingsDirtyRef.current = true;
        onHover(null, 0, 0);
      }
    }
    loop();
  }, [still, endStride, endPress, letGo, onHover, loop]);

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.replay) return; // it is being shown to you: nothing here to tap or drag
    if (event.isPrimary) {
      // the first finger down: whatever an earlier touch left behind is stale
      pointersRef.current.clear();
      pinchRef.current = null;
      gestureRef.current = false;
    }
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (heldRef.current && heldRef.current.since === null) {
      letGo(false); // a second finger: never mind
      gestureRef.current = true;
      return;
    }
    endPress();
    endStride(); // a second finger, or one that was never seen to lift
    if (pointersRef.current.size === 2) {
      // second finger: switch from drag to pinch-zoom
      if (encRef.current) encRef.current.viewBack = null;
      if (!overtureTweenRef.current?.sweep) overtureTweenRef.current = null; // your hand outranks the shot
      gestureRef.current = true;
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        view: viewRef.current,
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
        px: panRef.current.x,
        pz: panRef.current.z,
        ang: Math.atan2(b.y - a.y, b.x - a.x),
        yaw: yawRef.current,
        from: [{ ...a }, { ...b }],
        kind: null,
        back: streetRef.current.back,
        last: -1,
        alone: 0,
      };
      dragRef.current = null;
      return;
    }
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      yaw: yawRef.current,
      moved: false,
      pan: event.shiftKey || event.button === 1 || event.pointerType === "touch",
      px: panRef.current.x,
      pz: panRef.current.z,
      tilt: streetRef.current.tilt,
      tip: false,
      t: event.timeStamp,
    };
    streetRef.current.spin = 0;
    if (!stillRef.current && onMove && streetRef.current.p === 0 && event.button === 0 && !event.shiftKey && !heldRef.current && !overtureStopRef.current && !overtureHoldRef.current && !wonderRef.current && !encRef.current) {
      const id = pickMovable(event.clientX, event.clientY);
      if (id) pressRef.current = { id, x: event.clientX, y: event.clientY, timer: window.setTimeout(pickUp, HOLD_MS) };
    }
    const out = outingRef.current;
    if (!stillRef.current && streetRef.current.p === 1 && streetRef.current.want && event.button === 0 && !encRef.current && !(out && aboard(out) && !staysDown(out.id)) && !stateRef.current.writeMode) {
      const { pointerId, clientX, clientY } = event;
      const timer = window.setTimeout(() => {
        const on = pointersRef.current.get(pointerId);
        pressRef.current = null;
        if (on) startStride(pointerId, on.x);
      }, STRIDE_MS);
      pressRef.current = { id: "", x: clientX, y: clientY, timer };
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {}
  }, [endPress, endStride, letGo, onMove, pickMovable, pickUp, startStride]);

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (stateRef.current.replay) return;
      const tracked = pointersRef.current.get(event.pointerId);
      if (tracked) {
        tracked.x = event.clientX;
        tracked.y = event.clientY;
      }
      if (heldRef.current && heldRef.current.since === null) {
        if (event.isPrimary) heldRef.current.finger = { x: event.clientX, y: event.clientY };
        loop();
        return;
      }
      const led = strideRef.current;
      if (led) {
        if (event.pointerId !== led.finger) return;
        led.x = event.clientX;
        // gone well past a full turn: the middle comes along, so that turning
        // back answers at once
        led.x0 = Math.min(led.x + STEER_FULL, Math.max(led.x - STEER_FULL, led.x0));
        return;
      }
      const press = pressRef.current;
      if (press && event.isPrimary) {
        // a resting finger is never quite still
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) <= HOLD_SLIP) return;
        endPress();
        if (dragRef.current) Object.assign(dragRef.current, { x: event.clientX, y: event.clientY, moved: true });
      }
      if (pinchRef.current && pointersRef.current.size >= 2) {
        const [a, b] = [...pointersRef.current.values()];
        const pinch = pinchRef.current;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const st = streetRef.current;
        if (!pinch.kind) {
          pinch.alone = pinch.last === event.pointerId ? pinch.alone + 1 : 1;
          pinch.last = event.pointerId;
          const kind = twoFingers(pinch.from, [a, b], st.p > 0, pinch.alone);
          if (!kind) return;
          pinch.kind = kind === "tilt" && !holdStreet((a.y + b.y) / 2, event.timeStamp) ? "map" : kind;
          // from here on, or the first few points would come all at once
          Object.assign(pinch, { dist, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x) });
        }
        if (pinch.kind === "tilt") {
          tipStreet((a.y + b.y) / 2, event.timeStamp);
          return;
        }
        if (st.p > 0) {
          if (st.p === 1 && dist > 0) st.back = clampBack(pinch.back * (pinch.dist / dist));
          loop();
          return;
        }
        if (pinch.dist > 0 && dist > 0) {
          viewGoalRef.current = null;
          viewRef.current = clampView(pinch.view * (pinch.dist / dist));
        }
        // two-finger twist steers the camera
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        turnTo(pinch.yaw + (ang - pinch.ang));
        yawTargetRef.current = yawRef.current;
        // and the centroid drags the city, like any map
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2;
        const dcx = cx - pinch.cx;
        const dcy = cy - pinch.cy;
        if (alongRef.current) {
          // two fingers never turn on the spot: a small slide does not mean
          // you want the camera to stop going along
          if (Math.hypot(dcx, dcy) < 40) {
            loop();
            return;
          }
          Object.assign(pinch, { cx, cy, px: panRef.current.x, pz: panRef.current.z });
          alongRef.current = false;
          return;
        }
        panTargetRef.current = null;
        alongRef.current = false;
        visitRef.current = null;
        const h2 = hRef.current;
        const world = h2 ? (h2.camera.right - h2.camera.left) / (canvasRef.current?.clientWidth ?? 1) : 0.1;
        const yaw2 = yawRef.current;
        panTo(
          pinch.px - (dcx * Math.cos(yaw2) + dcy * Math.sin(yaw2)) * world,
          pinch.pz - (dcy * Math.cos(yaw2) - dcx * Math.sin(yaw2)) * world,
        );
        loop();
        return;
      }
      const drag = dragRef.current;
      if (drag) {
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        const first = !drag.moved && Math.abs(dx) + Math.abs(dy) > 4;
        if (first) drag.moved = true;
        if (drag.moved) {
          event.currentTarget.style.cursor = "";
          const st = streetRef.current;
          if (drag.tip) {
            tipStreet(event.clientY, event.timeStamp);
            return;
          }
          if (st.p > 0) {
            // looking about: what you take hold of stays under your finger
            if (st.p < 1) return;
            if (first) Object.assign(drag, { x: event.clientX, y: event.clientY, yaw: yawRef.current });
            const yaw = drag.yaw + (event.clientX - drag.x) * LOOK;
            const dt = Math.max(1, event.timeStamp - drag.t) / 1000;
            st.spin += ((yaw - yawRef.current) / dt - st.spin) * Math.min(1, dt / 0.05);
            drag.t = event.timeStamp;
            st.follow = false;
            st.look = null;
            st.tilt = clampTilt(drag.tilt - (event.clientY - drag.y) * LOOK * 0.6);
            yawRef.current = yawTargetRef.current = yaw;
            loop();
            return;
          }
          // with a mouse, straight up does what two fingers do
          if (first && !drag.pan && dy < 0 && -dy > Math.abs(dx) * 1.6 && holdStreet(event.clientY, event.timeStamp)) {
            drag.tip = true;
            return;
          }
          if (drag.pan) {
            panTargetRef.current = null;
            alongRef.current = false;
            visitRef.current = null;
            const h = hRef.current;
            const world = h ? (h.camera.right - h.camera.left) / (canvasRef.current?.clientWidth ?? 1) : 0.1;
            const yaw = yawRef.current;
            // grab-the-city: the ground follows the finger on BOTH axes.
            // screen-right is world (cos, -sin), screen-down is (sin, cos) —
            // the old matrix had the vertical inverted; the first fix
            // flipped both and broke the horizontal instead.
            panTo(
              drag.px - (dx * Math.cos(yaw) + dy * Math.sin(yaw)) * world,
              drag.pz - (dy * Math.cos(yaw) - dx * Math.sin(yaw)) * world,
            );
          } else {
            turnTo(drag.yaw - dx * 0.008);
            yawTargetRef.current = yawRef.current;
          }
          loop();
        }
        return;
      }
      if (stillRef.current) return;
      const hit = raycast(event.clientX, event.clientY);
      if (hit !== hoverRef.current) {
        hoverRef.current = hit;
        buildingsDirtyRef.current = true;
        loop();
        onHover(hit, event.clientX, event.clientY);
      } else if (hit) {
        onHover(hit, event.clientX, event.clientY);
      }
      // a mouse can be told beforehand what answers to it
      const answers = event.pointerType === "mouse" && !placingRef.current && (hit !== null ||
        pickCreature(event.clientX, event.clientY) !== null ||
        pickOuting(event.clientX, event.clientY, null) !== null ||
        pickNest(event.clientX, event.clientY, null, true));
      event.currentTarget.style.cursor = answers ? "pointer" : "";
    },
    [loop, onHover, raycast, clampView, turnTo, endPress, panTo, pickCreature, pickOuting, pickNest, holdStreet, tipStreet],
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      pointersRef.current.delete(event.pointerId);
      endPress();
      if (strideRef.current) {
        endStride();
        dragRef.current = null;
        return;
      }
      if (heldRef.current && heldRef.current.since === null) {
        heldRef.current.finger = { x: event.clientX, y: event.clientY };
        letGo(true);
        return;
      }
      if (pointersRef.current.size < 2 && pinchRef.current) {
        pinchRef.current = null;
        if (streetRef.current.hand) dropStreet(event.timeStamp);
        else if (streetRef.current.p === 0) scheduleViewSnap();
      }
      if (gestureRef.current) {
        // this finger is ending a two-finger gesture, not making a point.
        // It used to fall through and "tap" whatever lot it lifted from —
        // rotating the city kept summoning the notebook.
        if (pointersRef.current.size === 0) gestureRef.current = false;
        dragRef.current = null;
        return;
      }
      const drag = dragRef.current;
      dragRef.current = null;
      if (!drag) return; // a tap goes down here before it comes up
      if (drag.tip) {
        dropStreet(event.timeStamp);
        return;
      }
      if (drag.moved && streetRef.current.p > 0) {
        if (event.timeStamp - drag.t > 80) streetRef.current.spin = 0; // it had come to rest
        loop();
        return;
      }
      if (drag.moved) {
        if (!drag.pan) {
          // snap yaw to the nearest 45° detent
          yawTargetRef.current = Math.round(yawRef.current / YAW_DETENT) * YAW_DETENT;
          loop();
        }
        return;
      }
      if (stillRef.current) return; // it is only being looked at
      const spots = placingRef.current;
      if (spots && !encRef.current) {
        const g = raycast(event.clientX, event.clientY) ? null : groundPoint(event.clientX, event.clientY);
        onPlace?.(g && cellUnder(spots, g));
        return;
      }
      const arrow = arrowUnder(event.clientX, event.clientY);
      if (arrow) {
        if (onOutingTap?.(arrow.id)) startOuting(arrow.id, arrow.bench);
        return;
      }
      // residents first — they are small targets, buildings are not
      const creature = pickCreature(event.clientX, event.clientY);
      // your own back is in the way of the street ahead, and that is what was meant
      if (onMyBack(event.clientX, event.clientY)) {
        if (onGroundTap?.(youRef.current.x, youRef.current.z, true) && walkOn()) onStroll?.();
        return;
      }
      const out = outingRef.current;
      const t = lastDrawRef.current / 1000;
      const up = out !== null && airborne(out, t);
      // the cat's bed: what passes in front of it does not count, unless the
      // finger is right on it
      const under = raycast(event.clientX, event.clientY);
      if (!up && pickNest(event.clientX, event.clientY, under, creature === null)) {
        const rect = event.currentTarget.getBoundingClientRect();
        const off = creature ? Math.hypot(creature.x - event.clientX + rect.left, creature.y + 8 - event.clientY + rect.top) : Infinity;
        if (off > 14 && onNestTap?.()) return;
      }
      if (creature) {
        // from up there you can only wave: the visit waits for the ground
        if (up) {
          calledRef.current = creature;
          thenRef.current = null;
          nextRef.current = null;
          outingRef.current = letDown(out!, t);
        }
        onCreatureTap(creature, up);
        return;
      }
      // enough of that: you get off, and stroll back to your round
      const comeAway = (o: Outing) => {
        const h = hRef.current;
        const you = h?.creatures.find((c) => c.kind === "you");
        if (!h || !you) return;
        const things = [...h.trees, ...h.animSpots, ...ornamentsRef.current];
        outingRef.current = headHome(o, stateRef.current.plan, things, you.block, t);
        loop();
      };
      const hit = under;
      const venue = overtureStopRef.current || overtureHoldRef.current || wonderRef.current
        ? null
        : pickOuting(event.clientX, event.clientY, hit === "__billboard__" ? null : hit);
      const same = venue && out?.id === venue.id && (!venue.bench || (out.bench?.x === venue.bench.x && out.bench.z === venue.bench.z));
      if (streetRef.current.p > 0 && streetRef.current.want && out && aboard(out) && !out.ride) {
        // down here there is no key for it: a touch anywhere, and you are off
        if (t - out.since > 1 && onGroundTap?.(youRef.current.x, youRef.current.z, true)) {
          outingRef.current = up ? letDown(out, t) : stepOffRef.current(out);
          onStroll?.();
          loop();
        }
        return;
      }
      if (same && out.phase !== "home") {
        // on your way, or there: a touch of what you are riding lets you off
        if (aboard(out) && t - out.since > 1) {
          if (up) outingRef.current = letDown(out, t);
          else comeAway(out);
        }
        return;
      }
      if (venue && up) {
        thenRef.current = null;
        calledRef.current = null;
        // one thing at a time: down first, and then on to that
        nextRef.current = onOutingTap?.(venue.id) ? venue : null;
        outingRef.current = letDown(out, t);
        return;
      }
      if (venue && onOutingTap?.(venue.id)) {
        startOuting(venue.id, venue.bench);
        return;
      }
      if (hit === "__billboard__") {
        onBillboardTap?.();
        return;
      }
      if (hit && !hit.startsWith("demo/")) {
        onOpen(hit);
        return;
      }
      if (!hit && onGroundTap) {
        const walking = streetRef.current.p > 0;
        const far = groundPoint(event.clientX, event.clientY);
        const g = far && walking ? inSight(youRef.current, far) : far;
        const day = g !== null && !walking && stateRef.current.plan.blocks.some((b) => g.x >= b.x && g.x < b.x + BLOCK_SPAN_X && g.z >= b.z && g.z < b.z + BLOCK_SPAN_Z);
        if (up) {
          calledRef.current = null; // never mind
          nextRef.current = null;
          // down first, and then over there
          const to = g && !day && onGroundTap(g.x, g.z) ? standAt(g) : null;
          if (to && !to.yard && out?.ride) {
            // or there on it, and back
            const h = hRef.current!;
            const things = [...h.trees, ...h.animSpots.filter((o) => o.y < 1), ...ornamentsRef.current.filter((o) => o.id !== "bicycle")];
            thenRef.current = null;
            outingRef.current = rideTo(out, to, (a, b) => wayTo(stateRef.current.plan, things, a, b));
            onStroll?.();
            loop();
            return;
          }
          thenRef.current = to && { ...to, since: t };
          if (to) onStroll?.();
          outingRef.current = letDown(out, t);
          return;
        }
        if (out && out.phase !== "home" && out.id !== "stroll" && day) {
          comeAway(out); // the open ground calls it off, as it does a visit
          return;
        }
        // nobody else wants that touch: you walk there
        if (g && onGroundTap(g.x, g.z, walking) && strollTo(g)) onStroll?.();
      }
    },
    [loop, onOpen, raycast, scheduleViewSnap, pickCreature, onCreatureTap, groundPoint, onGroundTap, standAt, strollTo, onStroll, onBillboardTap, pickOuting, pickNest, startOuting, onOutingTap, onNestTap, endPress, endStride, letGo, onPlace, dropStreet, walkOn],
  );

  /** pan in camera-relative screen axes → world */
  const panBy = useCallback(
    (dxScreen: number, dzScreen: number) => {
      if (stateRef.current.replay) return;
      panTargetRef.current = null;
      alongRef.current = false;
      visitRef.current = null;
      const h = hRef.current;
      const canvas = canvasRef.current;
      const world = h && canvas ? (h.camera.right - h.camera.left) / canvas.clientWidth : 0.1;
      const yaw = yawRef.current;
      panTo(
        panRef.current.x + (dxScreen * Math.cos(yaw) - dzScreen * Math.sin(yaw)) * world,
        panRef.current.z + (-dxScreen * Math.sin(yaw) - dzScreen * Math.cos(yaw)) * world,
      );
      loop();
    },
    [loop, panTo],
  );

  const onWheel = useCallback(
    (event: React.WheelEvent<HTMLCanvasElement>) => {
      if (stateRef.current.replay) return;
      if (streetRef.current.p > 0) {
        const st = streetRef.current;
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) yawTargetRef.current -= event.deltaX * 0.003;
        else st.back = clampBack(st.back * (event.deltaY > 0 ? 1.06 : 0.94));
        st.follow = false;
        loop();
        return;
      }
      // horizontal scroll pans; vertical zooms (pinch on trackpads too)
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        panBy(event.deltaX * 1.4, 0);
        return;
      }
      viewGoalRef.current = null;
      if (!overtureTweenRef.current?.sweep) overtureTweenRef.current = null;
      if (encRef.current) encRef.current.viewBack = null;
      viewRef.current = clampView(viewRef.current * (event.deltaY > 0 ? 1.09 : 0.92));
      scheduleViewSnap();
      loop();
    },
    [loop, panBy, clampView, scheduleViewSnap],
  );

  /* arrow keys pan the city */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable
      )
        return;
      if (streetRef.current.p > 0) {
        if (stateRef.current.writeMode) return;
        const turn = { ArrowLeft: 1, ArrowRight: -1, q: 1, Q: 1, e: -1, E: -1, ArrowDown: 4 }[event.key];
        if (turn) {
          streetRef.current.follow = false;
          yawTargetRef.current += turn * YAW_DETENT;
          loop();
        } else if (stillRef.current) {
          return;
        } else if (event.key === "ArrowUp") {
          if (onGroundTap?.(youRef.current.x, youRef.current.z, true)) walkOn();
        } else if (event.key === "Escape" && !encRef.current) askStreet(false);
        return;
      }
      const step = 90;
      if (event.key === "ArrowLeft") panBy(-step, 0);
      else if (event.key === "ArrowRight") panBy(step, 0);
      else if (event.key === "ArrowUp") panBy(0, -step);
      else if (event.key === "ArrowDown") panBy(0, step);
      else if (event.key === "q" || event.key === "Q") {
        yawTargetRef.current += YAW_DETENT;
        loop();
      } else if (event.key === "e" || event.key === "E") {
        yawTargetRef.current -= YAW_DETENT;
        loop();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [panBy, loop, askStreet, walkOn, onGroundTap]);

  /* every finger leaves for itself. A lifted finger also "leaves", and that
     used to end the whole gesture: the second one to lift from a pinch then
     counted as a tap on the ground, and called off the walk to a neighbour */
  const onPointerLeave = useCallback((event: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(event.pointerId);
    endPress();
    if (strideRef.current?.finger === event.pointerId) endStride();
    letGo(false);
    if (pointersRef.current.size < 2 && (pinchRef.current || (streetRef.current.hand && pointersRef.current.size === 0))) {
      pinchRef.current = null;
      if (streetRef.current.hand) dropStreet(event.timeStamp);
      else if (streetRef.current.p === 0) scheduleViewSnap();
    }
    if (pointersRef.current.size === 0) {
      dragRef.current = null;
      gestureRef.current = false; // no stale gesture may eat the next tap
    }
    if (hoverRef.current !== null) {
      hoverRef.current = null;
      onHover(null, 0, 0);
    }
  }, [onHover, scheduleViewSnap, endPress, letGo, dropStreet]);

  return (
    <canvas
      ref={canvasRef}
      className="city-canvas city-canvas-3d"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      // iOS cancels pointers freely (system gestures, palm touches). An
      // uncleared cancel left stale entries in pointersRef, kept the
      // gesture flag latched, and every later tap was silently eaten —
      // "the buildings stopped responding".
      onPointerCancel={onPointerLeave}
      onPointerLeave={onPointerLeave}
      onWheel={onWheel}
      onContextMenu={(event) => {
        // a long press is ours, not the browser's
        if (pressRef.current || heldRef.current) event.preventDefault();
      }}
      aria-label={ariaLabel ?? "Your city of notes"}
      role="img"
    />
  );
}
