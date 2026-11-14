"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type QrScanner from "qr-scanner";

/**
 * - insecure: the page is not on HTTPS/localhost, so the browser hides the camera.
 * - denied:   the visitor (or a policy) refused camera access.
 * - no-camera: the device has no camera.
 */
export type ScannerState = "idle" | "starting" | "scanning" | "insecure" | "denied" | "no-camera" | "error";

const isPermissionError = (error: unknown) =>
  (error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError")) ||
  (typeof error === "string" && /permission|denied|not allowed/i.test(error));

/**
 * Runs a QR scanner on a <video> element. `onDecode` receives the raw text of each QR read; the
 * scanner keeps running until `stop` is called or the component unmounts. The library is loaded
 * only when the camera is opened, so pages that never scan do not pay for it.
 */
export function useQrScanner(onDecode: (text: string) => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const onDecodeRef = useRef(onDecode);
  const [state, setState] = useState<ScannerState>("idle");

  useEffect(() => {
    onDecodeRef.current = onDecode;
  }, [onDecode]);

  const stop = useCallback(() => {
    scannerRef.current?.destroy();
    scannerRef.current = null;
    setState("idle");
  }, []);

  const start = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    if (!window.isSecureContext) {
      setState("insecure");
      return;
    }

    setState("starting");
    try {
      const { default: Scanner } = await import("qr-scanner");
      if (!(await Scanner.hasCamera())) {
        setState("no-camera");
        return;
      }
      scannerRef.current?.destroy();
      const scanner = new Scanner(video, (result) => onDecodeRef.current(result.data), {
        preferredCamera: "environment",
        maxScansPerSecond: 8,
        returnDetailedScanResult: true,
      });
      scannerRef.current = scanner;
      await scanner.start();
      setState("scanning");
    } catch (error) {
      console.error("[scanner] could not start the camera", error);
      scannerRef.current?.destroy();
      scannerRef.current = null;
      setState(isPermissionError(error) ? "denied" : "error");
    }
  }, []);

  useEffect(() => () => scannerRef.current?.destroy(), []);

  return { videoRef, state, start, stop };
}
