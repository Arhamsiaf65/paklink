"use client";

import { useCallback, useState } from "react";
import { Alert } from "antd";
import { PlateCameraModal } from "@/components/plates/plate-camera-modal";
import type { PlateDescription } from "@/components/plates/live-plate-camera";
import type { PlateConsensus } from "@/lib/plate-consensus";
import { comparePlate, type PlateComparison } from "@/lib/plate-match";

interface VerifyCarDialogProps {
  /** The registration number the scanned sticker belongs to (already shown on the page). */
  registration: string;
  open: boolean;
  onClose: () => void;
  /** Called each time the camera settles on a plate, with how it compares to the sticker's. */
  onResult: (result: PlateComparison) => void;
}

/**
 * "Check it's this car": the camera reads the plate in front of the visitor and compares it with the
 * sticker's registration. It reveals nothing new (the number is already on the page) and never blocks
 * contacting the owner: it only protects owners from stickers that were peeled off and moved.
 */
export function VerifyCarDialog({ registration, open, onClose, onResult }: VerifyCarDialogProps) {
  const [latest, setLatest] = useState<PlateComparison | null>(null);

  const describe = useCallback(
    (consensus: PlateConsensus): PlateDescription =>
      comparePlate(consensus, registration) === "match"
        ? { label: `Sticker matches ${registration}`, tone: "good" }
        : { label: "Different plate", tone: "warn" },
    [registration],
  );

  const handleLock = useCallback(
    (consensus: PlateConsensus) => {
      const result = comparePlate(consensus, registration);
      setLatest(result);
      onResult(result);
    },
    [registration, onResult],
  );

  return (
    <PlateCameraModal title="Check it's this car" open={open} onClose={onClose} describe={describe} onLock={handleLock}>
      {latest === "match" && <Alert className="!mt-3" type="success" showIcon title={`Sticker matches ${registration}`} />}
      {latest === "different" && (
        <Alert
          className="!mt-3"
          type="warning"
          showIcon
          title="This sticker is registered to a different plate. It may have been moved. Your message still goes to the sticker's owner."
        />
      )}
    </PlateCameraModal>
  );
}
