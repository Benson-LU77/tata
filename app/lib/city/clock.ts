/**
 * The city's own time. It runs with the screen's until somebody takes a
 * picture: then it is held, everything in the street stands where it stood,
 * and afterwards it goes on from there, as if nobody had looked away.
 */
export function cityClock() {
  let lag = 0;
  let held: number | null = null;
  return {
    /** what time it is here when the screen says `real` */
    at: (real: number) => held ?? real - lag,
    hold(real: number) {
      held ??= real - lag;
    },
    go(real: number) {
      if (held === null) return;
      lag = real - held;
      held = null;
    },
    isHeld: () => held !== null,
    /** the hour outside that goes with a time here, in epoch ms */
    wall: (city: number) => performance.timeOrigin + city + lag,
  };
}
