"use client";

import { useCallback, useEffect, useState } from "react";

/** Loads a static data file from the CDN. It was schema-checked when the site was built. */
export function useJson<T>(url: string) {
  const [state, setState] = useState<{ data?: T; failed?: boolean }>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<T>;
      })
      .then((data) => !cancelled && setState({ data }))
      .catch(() => !cancelled && setState({ failed: true }));
    return () => {
      cancelled = true;
    };
  }, [url, attempt]);

  const retry = useCallback(() => {
    setState({});
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}
