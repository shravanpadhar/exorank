"use client";

import { useCallback, useEffect, useState } from "react";

/** Seconds left before a rate-limited action may be tried again. */
export function useCountdown() {
  const [seconds, setSeconds] = useState(0);
  const active = seconds > 0;

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [active]);

  const start = useCallback((s: number) => setSeconds(Math.ceil(s)), []);
  return { seconds, start };
}
