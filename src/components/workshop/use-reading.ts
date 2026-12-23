"use client";

import { useEffect, useState } from "react";
import type { RideRef } from "./ride-ref";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The ride changes every frame; what is read from it, about eight times a second, only when it differs. `read` stays the same. */
export function useReading<T>(ride: RideRef, read: (ride: RideRef) => T): T {
  const [reading, setReading] = useState(() => read(ride));
  useEffect(() => {
    let raf = 0, last = -Infinity;
    const look = (t: number) => {
      raf = requestAnimationFrame(look);
      if (t - last < 120) return;
      last = t;
      const next = read(ride);
      setReading((now) => (same(now, next) ? now : next));
    };
    raf = requestAnimationFrame(look);
    return () => cancelAnimationFrame(raf);
  }, [ride, read]);
  return reading;
}
