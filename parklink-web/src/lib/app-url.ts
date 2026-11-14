/**
 * Absolute, shareable link into this web app — used for QR codes and links people print or send.
 *
 * NEXT_PUBLIC_WEB_APP_URL pins the public domain (set it in production so printed QR codes never
 * point at a preview or local address); without it, the current origin is used.
 */
export function appUrl(path: string): string {
  const configured = process.env.NEXT_PUBLIC_WEB_APP_URL?.replace(/\/+$/, "");
  const base = configured || (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
