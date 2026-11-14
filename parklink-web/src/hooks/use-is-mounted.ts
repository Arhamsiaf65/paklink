import { useEffect, useState } from "react";

/** False during server render and hydration, true afterwards. */
export function useIsMounted() {
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => setIsMounted(true), []);
  return isMounted;
}
