/** "Windows · Chrome" from a browser's user-agent string, for listing signed-in devices. */
export function describeUserAgent(userAgent: string | null): { name: string; isMobile: boolean } {
  if (!userAgent) return { name: "Unknown device", isMobile: false };
  const ua = userAgent.toLowerCase();

  const os = ua.includes("windows")
    ? "Windows"
    : ua.includes("android")
      ? "Android"
      : ua.includes("iphone") || ua.includes("ipad")
        ? "iOS"
        : ua.includes("mac os")
          ? "macOS"
          : ua.includes("linux")
            ? "Linux"
            : "Unknown OS";

  const browser = ua.includes("edg")
    ? "Edge"
    : ua.includes("chrome")
      ? "Chrome"
      : ua.includes("firefox")
        ? "Firefox"
        : ua.includes("safari")
          ? "Safari"
          : "Browser";

  return { name: `${os} · ${browser}`, isMobile: /mobile|android|iphone/.test(ua) };
}
