"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { consensusOf, VOTING_WINDOW, type FrameRead, type FrameReading, type PlateConsensus } from "@/lib/plate-consensus";
import type { ScannerState } from "@/hooks/use-qr-scanner";

/** Frames are downscaled to this width: measured at ~0.3 s per read on CPU with the same accuracy as full size. */
const FRAME_WIDTH_PX = 640;
const JPEG_QUALITY = 0.8;
/** About two reads per second; a new frame is only sent once the previous answer is back. */
const READ_INTERVAL_MS = 500;
/** After a failed read, wait longer so a down reader is not hammered. */
const RETRY_DELAY_MS = 2000;

interface LivePlateScannerOptions {
  /** Sends one frame to the plate reader. Injected so the same scanner serves the gate and other screens. */
  readFrame: (frame: File) => Promise<FrameReading>;
  /** Called once each time a new plate is trusted (and again if its match result changes). */
  onLock?: (consensus: PlateConsensus) => void;
  /** Announce a lock as soon as the frames agree, without waiting for a server match (screens that only read plates). */
  announceWithoutMatch?: boolean;
}

const isPermissionError = (error: unknown) =>
  error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError");

/** Copies the current video picture, downscaled, into a JPEG file the backend accepts like a photo upload. */
function grabFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement): Promise<{ file: File; width: number; height: number } | null> {
  if (!video.videoWidth || !video.videoHeight) return Promise.resolve(null);
  const width = Math.min(FRAME_WIDTH_PX, video.videoWidth);
  const height = Math.round((video.videoHeight / video.videoWidth) * width);
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(video, 0, 0, width, height);
  return new Promise((resolve) =>
    canvas.toBlob(
      (blob) => resolve(blob ? { file: new File([blob], "frame.jpg", { type: "image/jpeg" }), width, height } : null),
      "image/jpeg",
      JPEG_QUALITY,
    ),
  );
}

/**
 * Turns a camera into a stream of plate readings: grabs a frame about twice a second, asks the reader,
 * and votes across the last few answers so a plate only "locks" when the frames agree. The camera and
 * the loop run only between `start` and `stop`.
 */
export function useLivePlateScanner({ readFrame, onLock, announceWithoutMatch = false }: LivePlateScannerOptions) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const readFrameRef = useRef(readFrame);
  const onLockRef = useRef(onLock);
  const lastLockSignatureRef = useRef<string | null>(null);
  const [state, setState] = useState<ScannerState>("idle");
  const [consensus, setConsensus] = useState<PlateConsensus | null>(null);
  const [readerFailing, setReaderFailing] = useState(false);

  useEffect(() => {
    readFrameRef.current = readFrame;
    onLockRef.current = onLock;
  }, [readFrame, onLock]);

  const releaseCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = null;
    if (video.getAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
  }, []);

  const stop = useCallback(() => {
    releaseCamera();
    lastLockSignatureRef.current = null;
    setConsensus(null);
    setReaderFailing(false);
    setState("idle");
  }, [releaseCamera]);

  const start = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setState("insecure");
      return;
    }

    setState("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();
      setState("scanning");
    } catch (error) {
      console.error("[plate-scanner] could not start the camera", error);
      releaseCamera();
      if (isPermissionError(error)) setState("denied");
      else setState(error instanceof DOMException && error.name === "NotFoundError" ? "no-camera" : "error");
    }
  }, [releaseCamera]);

  /** Plays a recorded clip through exactly the same pipeline, for demos without a camera or a printed plate. */
  const startSampleClip = useCallback(
    async (clipUrl: string) => {
      const video = videoRef.current;
      if (!video) return;
      setState("starting");
      try {
        video.src = clipUrl;
        video.loop = true;
        await video.play();
        setState("scanning");
      } catch (error) {
        console.error("[plate-scanner] could not play the sample clip", error);
        releaseCamera();
        setState("error");
      }
    },
    [releaseCamera],
  );

  // The read loop: one frame in flight at a time, so a slow reader lowers the rate instead of piling up requests.
  useEffect(() => {
    if (state !== "scanning") return;
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    const recentFrames: FrameRead[] = [];
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failureLogged = false;

    const readOnce = async (): Promise<void> => {
      const frame = await grabFrame(video, canvas);
      if (!frame || cancelled) return;
      const result = await readFrameRef.current(frame.file);
      if (cancelled) return;

      recentFrames.push({
        plates: result.plates,
        frameWidth: frame.width,
        frameHeight: frame.height,
        match: result.plates.length > 0 ? result.match : null,
      });
      if (recentFrames.length > VOTING_WINDOW) recentFrames.shift();
      setConsensus(consensusOf(recentFrames));
    };

    const tick = async () => {
      const startedAt = performance.now();
      let succeeded = true;
      try {
        await readOnce();
        failureLogged = false;
        if (!cancelled) setReaderFailing(false);
      } catch (error) {
        if (!failureLogged) console.error("[plate-scanner] the plate reader did not answer", error);
        failureLogged = true;
        succeeded = false;
        if (!cancelled) setReaderFailing(true);
      }
      if (cancelled) return;
      const wait = succeeded ? Math.max(0, READ_INTERVAL_MS - (performance.now() - startedAt)) : RETRY_DELAY_MS;
      timer = setTimeout(tick, wait);
    };

    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [state]);

  // Announce a lock once per plate (and again when the server's match for it arrives or changes).
  useEffect(() => {
    if (!consensus) {
      lastLockSignatureRef.current = null;
      return;
    }
    if (!consensus.match && !announceWithoutMatch) return;
    const signature = `${consensus.key}|${consensus.match?.state ?? "unmatched"}|${consensus.match?.vehicle?.id ?? "none"}`;
    if (signature === lastLockSignatureRef.current) return;
    lastLockSignatureRef.current = signature;
    onLockRef.current?.(consensus);
  }, [consensus, announceWithoutMatch]);

  useEffect(() => releaseCamera, [releaseCamera]);

  return { videoRef, state, consensus, readerFailing, start, startSampleClip, stop };
}
