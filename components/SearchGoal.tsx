"use client";

import { useEffect, useRef } from "react";
import { reachGoal } from "@/lib/metrika";

const STORAGE_KEY = "martial-search-goal";

/** One Metrika hit per search. Strict-mode remounts inside the same 2s bucket are skipped. */
export function SearchGoal({ q }: { q: string }) {
  const sent = useRef("");

  useEffect(() => {
    const query = q.trim();
    if (!query || sent.current === query) return;
    const bucket = `${query}\n${Math.floor(Date.now() / 2000)}`;
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === bucket) return;
      sessionStorage.setItem(STORAGE_KEY, bucket);
    } catch {
      // Storage can be unavailable. The ref still covers this document.
    }
    sent.current = query;
    reachGoal("search", { q: query });
  }, [q]);

  return null;
}
