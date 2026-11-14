"use client";

import { useMutation } from "@tanstack/react-query";
import { readPlateFrame } from "@/services/scan.service";

/** One camera frame for a public screen. No toasts: the loop fires about twice a second and shows its own reader state. */
export function useReadPlateFrame() {
  return useMutation({ mutationFn: (frame: File) => readPlateFrame(frame) });
}
