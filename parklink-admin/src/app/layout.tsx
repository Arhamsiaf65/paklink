import type { Metadata } from "next";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { ThemeProvider } from "next-themes";
import { fontMono, fontSans } from "@/config/fonts";
import { themeCssVariables } from "@/theme/css-variables";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "PakLink Admin",
  description: "Core administration portal for PakLink",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fontSans.variable} ${fontMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Generated from src/theme/palette.ts, the same source as the Ant Design theme. */}
        <style id="paklink-theme" dangerouslySetInnerHTML={{ __html: themeCssVariables }} />
      </head>
      <body className="font-sans antialiased bg-paper text-text">
        <AntdRegistry>
          <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
            <Providers>{children}</Providers>
          </ThemeProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
