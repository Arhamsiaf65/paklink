"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "antd";
import { CameraOutlined, CloseOutlined, ScanOutlined } from "@ant-design/icons";
import { useQrScanner, type ScannerState } from "@/hooks/use-qr-scanner";
import { resolveScanTarget } from "@/lib/scan-target";
import { cn } from "@/lib/utils";

interface QrScannerPanelProps {
  /** Called once with the in-app path of the PakLink QR that was read, e.g. "/scan/PLK-7KQ2-M9XD". */
  onTarget: (path: string) => void;
  className?: string;
}

const PROBLEM_TEXT: Partial<Record<ScannerState, string>> = {
  insecure: "The camera only works on a secure (https) connection. Type the code below instead.",
  denied: "Camera access was blocked. Allow it in your browser's site settings, or type the code below.",
  "no-camera": "No camera was found on this device. Type the code below instead.",
  error: "The camera could not be started. Try again, or type the code below.",
};

/** The four teal corner brackets of the viewfinder. */
function ViewfinderCorners() {
  const corner = "absolute h-10 w-10 border-brand-fill";
  return (
    <div className="pointer-events-none absolute inset-[14%]" aria-hidden="true">
      <span className={cn(corner, "left-0 top-0 rounded-tl-[18px] border-l-4 border-t-4")} />
      <span className={cn(corner, "right-0 top-0 rounded-tr-[18px] border-r-4 border-t-4")} />
      <span className={cn(corner, "bottom-0 left-0 rounded-bl-[18px] border-b-4 border-l-4")} />
      <span className={cn(corner, "bottom-0 right-0 rounded-br-[18px] border-b-4 border-r-4")} />
    </div>
  );
}

/** Camera viewfinder that reads a PakLink QR sticker and hands back where it points. */
export function QrScannerPanel({ onTarget, className }: QrScannerPanelProps) {
  const [notPakLink, setNotPakLink] = useState(false);
  // The camera keeps reading several frames a second; only the first PakLink code counts.
  const handledRef = useRef(false);

  const handleDecode = useCallback(
    (text: string) => {
      if (handledRef.current) return;
      const path = resolveScanTarget(text);
      if (!path) {
        setNotPakLink(true);
        return;
      }
      handledRef.current = true;
      onTarget(path);
    },
    [onTarget],
  );

  const { videoRef, state, start, stop } = useQrScanner(handleDecode);
  const isLive = state === "scanning";
  const problem = PROBLEM_TEXT[state];

  const open = () => {
    handledRef.current = false;
    setNotPakLink(false);
    void start();
  };

  return (
    <div className={className}>
      <div className="relative mx-auto aspect-square w-full max-w-[340px] overflow-hidden rounded-[28px] bg-ink">
        {/* Muted and inline so mobile browsers play the camera feed in place. */}
        <video ref={videoRef} className={cn("h-full w-full object-cover", !isLive && "invisible")} muted playsInline />

        {isLive ? (
          <>
            <ViewfinderCorners />
            <Button
              shape="circle"
              icon={<CloseOutlined />}
              onClick={stop}
              aria-label="Close camera"
              className="!absolute right-3 top-3"
            />
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-[20px] bg-brand-fill text-3xl text-brand-ink" aria-hidden="true">
              <ScanOutlined />
            </span>
            <p className="max-w-[240px] text-sm text-on-ink-dim">{problem ?? "Point your camera at the QR code on the car's sticker."}</p>
            <Button type="primary" icon={<CameraOutlined />} loading={state === "starting"} onClick={open}>
              {problem ? "Try again" : "Open camera"}
            </Button>
          </div>
        )}
      </div>

      <p className="mt-3 min-h-5 text-center text-sm text-text-dim" aria-live="polite">
        {isLive && (notPakLink ? "That QR code isn't a PakLink sticker. Try the one on the windscreen." : "Looking for a PakLink QR code…")}
      </p>
    </div>
  );
}
