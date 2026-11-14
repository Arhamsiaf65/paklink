"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const CHARS_PER_TICK = 2;
const TICK_MS = 22;

/** Reveals `text` a few characters at a time, like it is being typed; shows it whole when the OS asks for reduced motion. */
export function useTypewriter(text: string): { shown: string; isTyping: boolean } {
  const reducedMotion = useReducedMotion();
  const [length, setLength] = useState(0);

  useEffect(() => {
    setLength(0);
  }, [text]);

  useEffect(() => {
    if (reducedMotion || length >= text.length) return;
    const timer = setTimeout(() => setLength((current) => Math.min(current + CHARS_PER_TICK, text.length)), TICK_MS);
    return () => clearTimeout(timer);
  }, [length, text, reducedMotion]);

  const visible = reducedMotion ? text.length : length;
  return { shown: text.slice(0, visible), isTyping: visible < text.length };
}
