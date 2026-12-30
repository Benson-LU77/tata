/** the synodic month, counted from the new moon of January 2000 */
const NEW_MOON = 947182440000;
const MONTH = 2551442877;

/** the real phase at a moment: 0 is new, 0.5 is full */
export const moonPhase = (ts: number): number => ((((ts - NEW_MOON) % MONTH) + MONTH) % MONTH) / MONTH;

/** the one day of the month the moon is at its fullest, seen at this hour */
export const isFullMoon = (ts: number): boolean => Math.abs(moonPhase(ts) - 0.5) <= 86400000 / MONTH / 2;
