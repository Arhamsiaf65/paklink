const LOCAL_BACKEND_ORIGIN = "http://localhost:3000";

/**
 * Base URL of the REST API. Recommended in production: `/api`, which next.config.ts forwards to BACKEND_URL, so the
 * login cookies are first-party and survive every browser's third-party cookie blocking (Safari included).
 * An absolute URL to the backend also works; the backend then sends its refresh cookie cross-site.
 */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || `${LOCAL_BACKEND_ORIGIN}/api`;

/** The backend origin when the API URL is absolute ("https://api.example.com/api" → "https://api.example.com"). */
function absoluteApiOrigin(): string | null {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return null; // A relative URL such as "/api": the API is proxied, so it says nothing about the backend's address.
  }
}

/**
 * Where Socket.IO connects. WebSockets cannot go through the /api rewrite, so with a relative API URL the backend's
 * address must be given in NEXT_PUBLIC_SOCKET_URL.
 */
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || absoluteApiOrigin() || LOCAL_BACKEND_ORIGIN;
