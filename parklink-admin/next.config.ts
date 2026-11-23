import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // In production the browser calls /api on this app's own domain and Next forwards it to the
  // backend, so login cookies stay first-party.
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, "");
    return backendUrl ? [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }] : [];
  },
};

export default nextConfig;
