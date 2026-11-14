"use client";

import type { ReactNode } from "react";
import { Modal } from "antd";
import { LivePlateCamera, type PlateDescription } from "@/components/plates/live-plate-camera";
import { useReadPlateFrame } from "@/hooks/use-read-plate-frame";
import type { PlateConsensus } from "@/lib/plate-consensus";

/** Recorded by scripts/make-sample-clip.mjs: two cars (QA 2026, LEA 4729) drive up to the camera in turn. */
const SAMPLE_CLIP_URL = "/demo/gate-sample.webm";

interface PlateCameraModalProps {
  title: string;
  open: boolean;
  onClose: () => void;
  describe: (consensus: PlateConsensus) => PlateDescription;
  onLock: (consensus: PlateConsensus) => void;
  /** Shown under the camera, e.g. the outcome of the check. */
  children?: ReactNode;
}

/** A camera in a dialog for public screens: it reads plates (nothing else), and frames are not stored. */
export function PlateCameraModal({ title, open, onClose, describe, onLock, children }: PlateCameraModalProps) {
  const readFrame = useReadPlateFrame();
  return (
    <Modal title={title} open={open} onCancel={onClose} footer={null} destroyOnHidden width={560}>
      <LivePlateCamera readFrame={readFrame.mutateAsync} describe={describe} onLock={onLock} announceWithoutMatch sampleClipUrl={SAMPLE_CLIP_URL} />
      <p className="mt-3 text-sm text-text-faint">Camera pictures are only used to read the plate and are not saved.</p>
      {children}
    </Modal>
  );
}
