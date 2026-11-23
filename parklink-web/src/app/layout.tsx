import type { Metadata, Viewport } from "next";
import { fontMono, fontSans } from "@/config/fonts";
import { AppProviders } from "@/providers/app-providers";
import { ThemeProvider } from "@/components/theme-provider";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { themeCssVariables } from "@/theme/css-variables";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "PakLink — Anonymous Vehicle Contact",
  description:
    "PakLink connects security teams and event staff to vehicle owners in seconds, without ever exposing a phone number.",
};

/** Edge-to-edge on notched phones (safe areas are handled in CSS) and a browser bar that matches the app. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0D1B30" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fontSans.variable} ${fontMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Generated from src/theme/palette.ts, the same source as the Ant Design theme. */}
        <style id="paklink-theme" dangerouslySetInnerHTML={{ __html: themeCssVariables }} />
      </head>
      <body suppressHydrationWarning className="font-sans antialiased bg-paper text-text">
        <AntdRegistry>
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
            <AppProviders>{children}</AppProviders>
          </ThemeProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
