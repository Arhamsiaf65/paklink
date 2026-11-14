import Link from "next/link";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { darkPalette } from "@/theme/palette";

interface BrandLogoProps {
  href?: string;
  /** Badge height in px; the wordmark scales with it. */
  size?: number;
  /** Hide the wordmark (e.g. in a collapsed sidebar). */
  markOnly?: boolean;
  /** Use the dark-background colours regardless of theme (e.g. on the green banner). */
  onDark?: boolean;
  className?: string;
}

/** On dark surfaces the logo always takes the dark-theme colours, whatever the page theme is. */
const ON_DARK_COLOURS = {
  "--logo-badge-from": darkPalette.logoBadgeFrom,
  "--logo-badge-to": darkPalette.logoBadgeTo,
  "--logo-corners": darkPalette.logoCorners,
  "--logo-glyph": darkPalette.logoGlyph,
  "--logo-word": darkPalette.logoWord,
  "--logo-word-accent": darkPalette.logoWordAccent,
} as CSSProperties;

/**
 * The PakLink mark: a ribbon-style "P" (the link) with a lighter swoosh sweeping out of its stem.
 * Drawn as SVG on theme colours, so it is sharp at any size and follows light/dark mode without
 * separate image files.
 */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={cn("shrink-0", className)} aria-hidden="true">
      <defs>
        {/* Identical in every instance, so a repeated id (header + footer) resolves to the same gradient. */}
        <linearGradient id="paklink-mark" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="var(--logo-badge-from)" />
          <stop offset="1" stopColor="var(--logo-badge-to)" />
        </linearGradient>
      </defs>
      <path
        d="M17 50V22a11 11 0 0 1 11-11h10a14 14 0 0 1 0 28H27"
        fill="none"
        stroke="url(#paklink-mark)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9 52c13 9 34 7 46-9" fill="none" stroke="var(--logo-corners)" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

/** The PakLink mark with its wordmark, linking home. */
export function BrandLogo({ href = "/", size = 32, markOnly = false, onDark = false, className }: BrandLogoProps) {
  return (
    <Link
      href={href}
      aria-label="PakLink home"
      className={cn("inline-flex shrink-0 items-center", className)}
      style={{ gap: Math.round(size * 0.28), ...(onDark ? ON_DARK_COLOURS : undefined) }}
    >
      <BrandMark size={size} />
      {!markOnly && (
        <span aria-hidden="true" className="font-extrabold leading-none tracking-tight" style={{ fontSize: Math.round(size * 0.66), color: "var(--logo-word)" }}>
          Pak<span style={{ color: "var(--logo-word-accent)" }}>Link</span>
        </span>
      )}
    </Link>
  );
}
