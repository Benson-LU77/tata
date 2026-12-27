/**
 * What an empty tile in the registry says when it is asked.
 *
 * Twenty-odd question marks that all answered "not yet built" gave nobody
 * a reason to look twice. Each now says how it comes about — and the
 * numbers are read from the catalogues, so they cannot drift from the till.
 */

import { commissionDef, progressOf } from "./commissions";
import type { Commission } from "./commissions";
import { CATALOG } from "./shop";

/** shapes a page earns by when it was written — their names stay a surprise */
export const EARNED = ["a10", "a11", "a12"];

export type Hint = {
  /** the depot already shows this one by name, so the registry may too */
  named: boolean;
  key: string;
  vars: Record<string, number>;
};

export function hintFor(
  id: string,
  now: { level: number; commissions: Commission[]; ms: number },
): Hint | null {
  if (EARNED.includes(id)) return { named: false, key: `registry.hint.${id}`, vars: {} };
  const item = CATALOG.find((i) => i.id === id);
  if (item) {
    const need = item.minLevel ?? 0;
    return {
      named: true,
      key: need > now.level ? "registry.hint.shop.locked" : "registry.hint.shop",
      vars: { cost: item.cost, need, level: now.level },
    };
  }
  const def = commissionDef(id);
  if (!def) return null;
  const mine = now.commissions.find((c) => c.id === id);
  if (mine) {
    const left = Math.max(1, Math.ceil((1 - progressOf(mine, now.ms)) * def.days));
    return { named: true, key: "registry.hint.works.building", vars: { days: left } };
  }
  return {
    named: true,
    key: def.minLevel > now.level ? "registry.hint.works.locked" : "registry.hint.works",
    vars: { cost: def.cost, days: def.days, need: def.minLevel, level: now.level },
  };
}

export const fill = (text: string, vars: Record<string, number>): string =>
  text.replace(/\{(\w+)\}/g, (whole, k: string) => (k in vars ? String(vars[k]) : whole));

