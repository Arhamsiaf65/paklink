/**
 * Outbound and support links of the public site. Override per deployment with the
 * NEXT_PUBLIC_* variables; the defaults point at the platforms' own sites.
 */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@paklink.pk";

export const SOCIAL_LINKS = {
  youtube: process.env.NEXT_PUBLIC_YOUTUBE_URL ?? "https://www.youtube.com",
  x: process.env.NEXT_PUBLIC_X_URL ?? "https://x.com",
  linkedin: process.env.NEXT_PUBLIC_LINKEDIN_URL ?? "https://www.linkedin.com",
  github: process.env.NEXT_PUBLIC_GITHUB_URL ?? "https://github.com",
} as const;

/** Main navigation of the public site, in the order of the brand mock-up. */
export const PUBLIC_NAV_ITEMS = [
  { href: "/#features", label: "Features" },
  { href: "/how-it-works", label: "How it Works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
] as const;
