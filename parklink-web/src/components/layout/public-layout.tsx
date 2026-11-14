import type { ReactNode } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const MAIN_ID = "main-content";

/** Header, main landmark and footer shared by every public page. */
export function PublicLayout({ children, overlayHeader = false }: { children: ReactNode; overlayHeader?: boolean }) {
  return (
    // `marketing` puts the public pages on white and gives secondary pills a mint wash (see globals.css).
    <div className="marketing relative bg-paper text-text">
      <Navbar skipToId={MAIN_ID} overlay={overlayHeader} />
      {/* The header floats over the page, so pages without a full-bleed hero reserve its height. */}
      {!overlayHeader && <div className="h-[78px]" aria-hidden="true" />}
      <main id={MAIN_ID} tabIndex={-1} className="min-h-[60vh] bg-paper focus:outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}
