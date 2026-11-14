"use client";

import { LivePlateCamera, type PlateDescription } from "@/components/plates/live-plate-camera";
import { verdictOf, type FrameReading, type GateVerdict, type PlateConsensus } from "@/lib/plate-consensus";

interface LiveGateScannerProps {
  readFrame: (frame: File) => Promise<FrameReading>;
  onLock: (consensus: PlateConsensus) => void;
  className?: string;
}

/** Recorded by scripts/make-sample-clip.mjs: two cars (QA 2026, LEA 4729) drive up to the camera in turn. */
const SAMPLE_CLIP_URL = "/demo/gate-sample.webm";

const DESCRIPTIONS: Record<GateVerdict, (consensus: PlateConsensus) => PlateDescription> = {
  checking: () => ({ label: "Checking...", tone: "warn" }),
  new: () => ({ label: "New car", tone: "good" }),
  "vip-expected": (consensus) => ({ label: consensus.match?.vehicle?.source === "SELF_REGISTERED" ? "Registered ahead" : "VIP expected", tone: "good" }),
  inside: (consensus) => ({ label: `Inside${consensus.match?.vehicle?.slot ? ` · ${consensus.match.vehicle.slot.label}` : ""}`, tone: "warn" }),
  ambiguous: () => ({ label: "Check the plate", tone: "warn" }),
};

const describeForGate = (consensus: PlateConsensus): PlateDescription => DESCRIPTIONS[verdictOf(consensus)](consensus);

/** The gate's live camera: the box and banner say whether the car is new, a VIP, or already inside. */
export function LiveGateScanner({ readFrame, onLock, className }: LiveGateScannerProps) {
  return <LivePlateCamera readFrame={readFrame} onLock={onLock} describe={describeForGate} sampleClipUrl={SAMPLE_CLIP_URL} className={className} />;
}
