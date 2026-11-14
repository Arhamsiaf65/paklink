import type { MetadataRoute } from "next";
import { lightPalette } from "@/theme/palette";

/**
 * Makes PakLink installable ("Add to Home Screen"). Installed, it opens in its own window and,
 * on iPhone, is the only way the browser allows push notifications.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PakLink — Anonymous Vehicle Contact",
    short_name: "PakLink",
    description: "Reach a vehicle's owner in seconds without ever exposing a phone number.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: lightPalette.paper,
    theme_color: lightPalette.primary,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
