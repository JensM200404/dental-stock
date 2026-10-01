import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { locationsApi } from "./api";
import { useLang } from "./i18n/LangContext";
import { sortTree } from "./location";

/** Smoothly animates an integer from 0 → target whenever target changes. */
export function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  const frame = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const fromRef = useRef(0);

  useEffect(() => {
    fromRef.current = value;
    startRef.current = null;
    const from = fromRef.current;
    const delta = target - from;

    const tick = (now: number) => {
      if (startRef.current === null) startRef.current = now;
      const elapsed = now - startRef.current;
      const t = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + delta * eased));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };

    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration]);

  return value;
}

/**
 * The storage-location tree (areas → spots), sorted for the current language.
 * Shared cache key ["locations"]; invalidate it after creating/renaming/deleting
 * a location or moving products (product counts are part of the response).
 */
export function useLocationTree() {
  const { lang } = useLang();
  const { data = [], ...rest } = useQuery({
    queryKey: ["locations"],
    queryFn: () => locationsApi.list(),
    select: (res) => res.data,
  });
  return { tree: sortTree(data, lang), ...rest };
}
