"use client";

import { useEffect, useState } from "react";

/**
 * Tracks a CSS media query. Returns false during SSR and the first client
 * render so markup always hydrates from the simple (mobile) layout first.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    setMatches(mediaQuery.matches);
    const listener = (event: MediaQueryListEvent) => setMatches(event.matches);
    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }, [query]);

  return matches;
}

/** Desktop with motion allowed — the only context that gets pinned, scroll-linked storytelling. */
export function useScrollStorytelling(): boolean {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  return isDesktop && !prefersReducedMotion;
}

/** Phones and tablets with motion allowed: a single-stage pinned story instead of a side-by-side one. */
export function useCompactScrollStorytelling(): boolean {
  const isCompact = useMediaQuery("(max-width: 1023px)");
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  return isCompact && !prefersReducedMotion;
}
