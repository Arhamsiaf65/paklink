const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]"]);

function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname) || hostname.endsWith(".localhost");
}

/** The configured public origin, or null when it is unset, malformed, or a loopback address. */
function configuredPublicOrigin(): string | null {
  const configured = process.env.NEXT_PUBLIC_WEB_APP_URL?.trim();
  if (!configured) return null;
  try {
    const url = new URL(configured);
    return isLoopbackHost(url.hostname) ? null : url.origin;
  } catch {
    console.error(`[app-url] NEXT_PUBLIC_WEB_APP_URL is not a valid URL: ${configured}`);
    return null;
  }
}

/**
 * Absolute, shareable link into this web app, used for QR codes and links people print or send.
 *
 * NEXT_PUBLIC_WEB_APP_URL pins the public domain (set it in production so printed QR codes never point at a preview
 * address). A loopback value is ignored on a real domain: it is baked in at build time, and a build made with the
 * local .env would otherwise put http://localhost into every QR code, which no phone can open.
 */
export function appUrl(path: string): string {
  const normalisedPath = path.startsWith("/") ? path : `/${path}`;
  const currentOrigin = typeof window !== "undefined" ? window.location.origin : "";
  return `${configuredPublicOrigin() ?? currentOrigin}${normalisedPath}`;
}
