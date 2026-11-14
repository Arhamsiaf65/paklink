import { ProceduralBackground } from "@/components/ui/procedural-background";
import { NotificationCard } from "@/components/ui/notification-card";
import { ParkLinkSticker } from "@/components/ui/parklink-sticker";
import { SuccessAnimation } from "@/components/animations/success-animation";
import { ScanEffect } from "@/components/animations/scan-effect";
import { CloudNetwork } from "@/components/animations/cloud-network";
import { FloatingIcons } from "@/components/animations/floating-icons";
import { ParkLinkLogoAnimation } from "@/components/animations/parklink-logo-animation";
import { MessageSelection } from "@/features/scan/components/message-selection";
import { OwnerNotification } from "@/features/scan/components/owner-notification";

export default function DesignPreviewPage() {
  return (
    <div className="relative min-h-screen bg-white dark:bg-zinc-950 p-8 overflow-hidden">
      <ProceduralBackground />

      <div className="relative z-10 max-w-7xl mx-auto space-y-24">
        
        {/* Header */}
        <div className="text-center">
          <ParkLinkLogoAnimation className="h-32 mb-4" />
          <h1 className="text-4xl font-bold text-black dark:text-white tracking-tight">Design System Preview</h1>
          <p className="text-zinc-500 mt-2">Missing assets designed by code.</p>
        </div>

        {/* Section 1: Stickers */}
        <section>
          <h2 className="text-2xl font-bold text-zinc-800 dark:text-zinc-200 mb-8 border-b border-zinc-200 dark:border-zinc-800 pb-2">1. QR Stickers</h2>
          <div className="flex flex-wrap gap-8 items-end justify-center">
            <ParkLinkSticker variant="windshield" />
            <ParkLinkSticker variant="bumper" />
            <ParkLinkSticker variant="bike" />
          </div>
        </section>

        {/* Section 2: Mobile UI Screens */}
        <section>
          <h2 className="text-2xl font-bold text-zinc-800 dark:text-zinc-200 mb-8 border-b border-zinc-200 dark:border-zinc-800 pb-2">2. Mobile UI Screens</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 place-items-center">
            <div className="w-full">
              <h3 className="text-sm font-semibold text-zinc-500 mb-4 text-center">Owner Notification</h3>
              <OwnerNotification />
            </div>
            <div className="w-full">
              <h3 className="text-sm font-semibold text-zinc-500 mb-4 text-center">Message Selection</h3>
              <MessageSelection />
            </div>
          </div>
        </section>

        {/* Section 3: Notification Cards */}
        <section>
          <h2 className="text-2xl font-bold text-zinc-800 dark:text-zinc-200 mb-8 border-b border-zinc-200 dark:border-zinc-800 pb-2">3. Notification Cards (Glassmorphism)</h2>
          <div className="max-w-md mx-auto space-y-4 p-8 rounded-3xl bg-black/5 dark:bg-white/5">
            <NotificationCard message="Your headlights are on." time="2m ago" />
            <NotificationCard title="Emergency" message="Your car is blocking a driveway." time="Just now" />
          </div>
        </section>

        {/* Section 4: Animations */}
        <section>
          <h2 className="text-2xl font-bold text-zinc-800 dark:text-zinc-200 mb-8 border-b border-zinc-200 dark:border-zinc-800 pb-2">4. Motion & Animations</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 place-items-center bg-black/5 dark:bg-white/5 p-8 rounded-3xl">
            <div className="flex flex-col items-center">
              <h3 className="text-sm font-semibold text-zinc-500 mb-8">Scan Effect (Instead of Lottie)</h3>
              <ScanEffect />
            </div>
            <div className="flex flex-col items-center">
              <h3 className="text-sm font-semibold text-zinc-500 mb-8">Success Pulse (Instead of Lottie)</h3>
              <SuccessAnimation />
            </div>
          </div>
        </section>

        {/* Section 5: Abstract Backgrounds */}
        <section className="pb-24">
          <h2 className="text-2xl font-bold text-zinc-800 dark:text-zinc-200 mb-8 border-b border-zinc-200 dark:border-zinc-800 pb-2">5. Abstract Motion Graphics</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="relative h-64 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black overflow-hidden flex items-center justify-center">
              <div className="absolute inset-4 z-10 pointer-events-none border border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl" />
              <CloudNetwork className="scale-75" />
            </div>
            <div className="relative h-64 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black overflow-hidden">
               <FloatingIcons />
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}
