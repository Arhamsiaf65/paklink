import type { CSSProperties } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { StickerDesignId } from "@/constants/sticker-designs";

/**
 * The printed sticker: logo and tagline on the left, the QR in a bracket frame with its vehicle ID on the right,
 * and the PakLink swoosh sweeping across the lower-right corner. Everything is sized in container units (cqw), so the
 * same artwork fills a 90 mm print slot and a 200 px preview alike.
 *
 * The colours are fixed artwork colours for paper, not theme tokens: a sticker looks the same whatever the app's
 * light or dark mode. Keep this file identical in parklink-web and parklink-admin.
 */

interface FaceTheme {
  background: string;
  gloss: string;
  ink: string;
  muted: string;
  accent: string;
  /** Logo strokes: the P ribbon and the swoosh under it. */
  markRibbon: string;
  markSwoosh: string;
  /** The two curves in the corner, back then front. */
  swooshBack: string;
  swooshFront: string;
}

const FACE_THEMES: Record<StickerDesignId, FaceTheme> = {
  CLASSIC: {
    background: "linear-gradient(135deg, #FFFFFF 0%, #F4F7F8 55%, #E8EEF0 100%)",
    gloss: "linear-gradient(180deg, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 48%)",
    ink: "#0D1B30",
    muted: "#5B6B7A",
    accent: "#0A8379",
    markRibbon: "#0A8379",
    markSwoosh: "#8FE3D8",
    swooshBack: "#2BB5A3",
    swooshFront: "#0A8379",
  },
  TEAL: {
    background: "linear-gradient(135deg, #12A294 0%, #0A8379 55%, #066B63 100%)",
    gloss: "linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 48%)",
    ink: "#FFFFFF",
    muted: "rgba(255,255,255,0.8)",
    accent: "#BFF3EA",
    markRibbon: "#FFFFFF",
    markSwoosh: "#BFF3EA",
    swooshBack: "#2BB5A3",
    swooshFront: "#0D1B30",
  },
  MIDNIGHT: {
    background: "linear-gradient(135deg, #1B3157 0%, #0D1B30 58%, #08111F 100%)",
    gloss: "linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 48%)",
    ink: "#EAF2F7",
    muted: "#A9BAC9",
    accent: "#3FD0BF",
    markRibbon: "#3FD0BF",
    markSwoosh: "#BFF3EA",
    swooshBack: "#0A8379",
    swooshFront: "#3FD0BF",
  },
};

interface StickerFaceProps {
  design: StickerDesignId;
  /** What the QR encodes. */
  qrValue: string;
  /** The code printed under the QR, e.g. PLK-7KQ2-M9XD. */
  code: string;
  className?: string;
  style?: CSSProperties;
}

const MARK_PATH = "M17 50V22a11 11 0 0 1 11-11h10a14 14 0 0 1 0 28H27";
const SWOOSH_PATH = "M9 52c13 9 34 7 46-9";

function Corner({ position, colour }: { position: "tl" | "tr" | "bl" | "br"; colour: string }) {
  const edge = "0.7cqw solid " + colour;
  const style: CSSProperties = {
    position: "absolute",
    width: "3.6cqw",
    height: "3.6cqw",
    ...(position.includes("t") ? { top: 0, borderTop: edge } : { bottom: 0, borderBottom: edge }),
    ...(position.includes("l") ? { left: 0, borderLeft: edge } : { right: 0, borderRight: edge }),
    borderRadius: position === "tl" ? "1.6cqw 0 0 0" : position === "tr" ? "0 1.6cqw 0 0" : position === "bl" ? "0 0 0 1.6cqw" : "0 0 1.6cqw 0",
  };
  return <span style={style} />;
}

export function StickerFace({ design, qrValue, code, className, style }: StickerFaceProps) {
  const theme = FACE_THEMES[design];

  return (
    <div
      className={className}
      style={{
        containerType: "inline-size",
        position: "relative",
        width: "100%",
        aspectRatio: "2.4 / 1",
        overflow: "hidden",
        borderRadius: "5cqw",
        background: theme.background,
        color: theme.ink,
        fontFamily: "'Space Grotesk', 'Segoe UI', system-ui, sans-serif",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
        ...style,
      }}
    >
      <div style={{ position: "absolute", inset: 0, background: theme.gloss }} />
      <svg viewBox="0 0 100 42" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden="true">
        <path d="M100 26 C92 30 86 35 83 42 L100 42 Z" fill={theme.swooshBack} opacity="0.6" />
        <path d="M100 33 C96 35 92 38 90 42 L100 42 Z" fill={theme.swooshFront} />
      </svg>

      <div style={{ position: "absolute", left: "6cqw", top: "6cqw", width: "52cqw" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "2cqw" }}>
          <svg viewBox="0 0 64 64" style={{ width: "10cqw", height: "10cqw" }} aria-hidden="true">
            <path d={MARK_PATH} fill="none" stroke={theme.markRibbon} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <path d={SWOOSH_PATH} fill="none" stroke={theme.markSwoosh} strokeWidth="4.5" strokeLinecap="round" />
          </svg>
          <span style={{ fontSize: "10cqw", fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1 }}>
            Pak<span style={{ color: theme.accent }}>Link</span>
          </span>
        </div>
        <p style={{ margin: "2.4cqw 0 0", fontSize: "2.5cqw", letterSpacing: "0.2em", textTransform: "uppercase", color: theme.muted }}>Smart Vehicle Network</p>
        <span style={{ display: "block", width: "13cqw", height: "0.6cqw", margin: "3.4cqw 0", background: theme.accent, borderRadius: "1cqw" }} />
        <p style={{ margin: 0, fontSize: "3.4cqw", fontWeight: 500, letterSpacing: "0.05em" }}>Scan &nbsp;•&nbsp; Connect &nbsp;•&nbsp; Park</p>
      </div>

      <div style={{ position: "absolute", right: "11cqw", top: "4.2cqw", width: "26cqw", textAlign: "center" }}>
        <div style={{ position: "relative", padding: "1.5cqw" }}>
          <Corner position="tl" colour={theme.accent} />
          <Corner position="tr" colour={theme.accent} />
          <Corner position="bl" colour={theme.accent} />
          <Corner position="br" colour={theme.accent} />
          <div style={{ background: "#FFFFFF", borderRadius: "1.6cqw", padding: "1.5cqw", lineHeight: 0 }}>
            <QRCodeSVG value={qrValue} level="H" size={128} marginSize={0} fgColor="#000000" bgColor="#FFFFFF" style={{ width: "100%", height: "auto" }} />
          </div>
        </div>
        <p style={{ margin: "1cqw 0 0", fontSize: "1.7cqw", letterSpacing: "0.24em", color: theme.muted }}>VEHICLE ID</p>
        <p style={{ margin: "0.4cqw 0 0", fontSize: "3cqw", fontWeight: 700, letterSpacing: "0.05em", whiteSpace: "nowrap", fontFamily: "ui-monospace, Menlo, Consolas, monospace" }}>{code}</p>
      </div>
    </div>
  );
}
