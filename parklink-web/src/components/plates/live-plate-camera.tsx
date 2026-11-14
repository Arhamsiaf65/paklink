"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Alert, Button, Tooltip } from "antd";
import { CameraOutlined, PlayCircleOutlined, PoweroffOutlined, SoundOutlined, AudioMutedOutlined } from "@ant-design/icons";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useLivePlateScanner } from "@/hooks/use-live-plate-scanner";
import { playLockSound } from "@/lib/lock-sound";
import type { FrameReading, PlateConsensus } from "@/lib/plate-consensus";
import { cn } from "@/lib/utils";

/** What to say about a locked plate, and which colour to say it in. */
export interface PlateDescription {
  label: string;
  tone: "good" | "warn" | "bad";
}

interface LivePlateCameraProps {
  readFrame: (frame: File) => Promise<FrameReading>;
  describe: (consensus: PlateConsensus) => PlateDescription;
  onLock?: (consensus: PlateConsensus) => void;
  /** Announce a lock without waiting for a server match (screens that only read plates). */
  announceWithoutMatch?: boolean;
  /** A recorded clip to play instead of a camera, for demos. */
  sampleClipUrl?: string;
  idleHint?: string;
  className?: string;
}

const TONE_STYLE: Record<PlateDescription["tone"], { box: string; banner: string }> = {
  good: { box: "border-green", banner: "bg-green text-green-ink" },
  warn: { box: "border-amber", banner: "bg-amber text-amber-ink" },
  bad: { box: "border-red", banner: "bg-red text-red-ink" },
};

const CAMERA_PROBLEMS: Record<"insecure" | "denied" | "no-camera" | "error", string> = {
  insecure: "The camera needs a secure (HTTPS) connection.",
  denied: "Camera access was blocked. Allow it in the browser's address bar, then try again.",
  "no-camera": "No camera was found on this device.",
  error: "The camera could not be started. Try again, or type the plate instead.",
};

/** Live camera view: a box follows the number plate and what the caller says about it shows on a banner. */
export function LivePlateCamera({ readFrame, describe, onLock, announceWithoutMatch, sampleClipUrl, idleHint = "Point the camera at a number plate", className }: LivePlateCameraProps) {
  const { videoRef, state, consensus, readerFailing, start, startSampleClip, stop } = useLivePlateScanner({ readFrame, onLock, announceWithoutMatch });
  const reducedMotion = useReducedMotion();
  const [soundOn, setSoundOn] = useState(true);
  const lockedPlate = consensus?.key ?? null;

  // Chirp once each time the camera locks onto a different plate.
  useEffect(() => {
    if (lockedPlate && soundOn) playLockSound();
  }, [lockedPlate, soundOn]);
  const isOn = state === "starting" || state === "scanning";
  const description = consensus ? describe(consensus) : null;
  const tone = description ? TONE_STYLE[description.tone] : null;
  const problem = state === "insecure" || state === "denied" || state === "no-camera" || state === "error" ? CAMERA_PROBLEMS[state] : null;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="relative w-full overflow-hidden rounded-md bg-ink aspect-video">
        <video ref={videoRef} playsInline muted className="h-full w-full object-contain" aria-label="Live camera view" />

        {state === "scanning" && !consensus && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-1/3 w-2/3 rounded-md border-2 border-dashed border-on-ink-dim animate-pulse" />
            <span className="absolute bottom-3 rounded bg-ink-soft px-3 py-1 text-sm text-on-ink">{idleHint}</span>
          </div>
        )}

        {consensus && description && tone && (
          <>
            <div
              className="pointer-events-none absolute transition-all duration-300 ease-out"
              style={{
                left: `${consensus.box.left * 100}%`,
                top: `${consensus.box.top * 100}%`,
                width: `${consensus.box.width * 100}%`,
                height: `${consensus.box.height * 100}%`,
              }}
              aria-hidden
            >
              {/* Keyed by plate: a new plate "snaps" onto the car instead of just sliding there. */}
              <motion.div
                key={consensus.key}
                className={cn("h-full w-full rounded-sm border-[3px]", tone.box)}
                initial={reducedMotion ? false : { scale: 1.35, opacity: 0.3 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 22 }}
              />
            </div>
            <div className={cn("absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-4 py-3", tone.banner)} role="status">
              <span className="text-2xl font-bold tracking-wide">{consensus.text}</span>
              <span className="text-lg font-semibold uppercase">{description.label}</span>
            </div>
          </>
        )}
      </div>

      {readerFailing && <Alert type="warning" showIcon title="The plate reader isn't answering. Retrying; you can still type the plate below." />}
      {problem && <Alert type="error" showIcon title={problem} />}

      <div className="flex gap-2">
        {isOn ? (
          <Button size="large" block icon={<PoweroffOutlined />} onClick={stop}>
            Turn camera off
          </Button>
        ) : (
          <>
            <Button type="primary" size="large" block icon={<CameraOutlined />} onClick={start}>
              Start live camera
            </Button>
            {sampleClipUrl && (
              <Tooltip title="Plays a recorded clip of two cars arriving. For demos without a camera.">
                <Button size="large" icon={<PlayCircleOutlined />} onClick={() => startSampleClip(sampleClipUrl)}>
                  Sample clip
                </Button>
              </Tooltip>
            )}
          </>
        )}
        <Tooltip title={soundOn ? "Turn the lock sound off" : "Turn the lock sound on"}>
          <Button
            size="large"
            aria-label={soundOn ? "Turn the lock sound off" : "Turn the lock sound on"}
            aria-pressed={soundOn}
            icon={soundOn ? <SoundOutlined /> : <AudioMutedOutlined />}
            onClick={() => setSoundOn((on) => !on)}
          />
        </Tooltip>
      </div>
    </div>
  );
}
