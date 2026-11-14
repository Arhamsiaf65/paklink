/** Sticker codes as printed under the QR, e.g. "PLK-7KQ2-M9XD". */
const STICKER_CODE = /^PLK-[A-Z0-9]{4}-[A-Z0-9]{4}$/i;
/** PakLink QR codes point at a sticker page or an event portal. */
const PAKLINK_PATH = /^\/(scan|event)\/([A-Za-z0-9_-]+)\/?$/;

/**
 * Turns what the camera read into a page inside this app, or null when it is not a PakLink QR.
 * Only the path is kept, so a QR printed for another deployment (or a malicious look-alike link)
 * can never send the visitor to a different site.
 */
export function resolveScanTarget(scannedText: string): string | null {
  const value = scannedText.trim();
  if (STICKER_CODE.test(value)) return `/scan/${value.toUpperCase()}`;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const match = url.pathname.match(PAKLINK_PATH);
  return match ? `/${match[1]}/${match[2]}` : null;
}
