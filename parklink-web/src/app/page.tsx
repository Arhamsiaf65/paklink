import { PublicLayout } from "@/components/layout/public-layout";
import { CtaBanner } from "@/components/marketing/cta-banner";
import { HomeEvents } from "@/components/marketing/home-events";
import { HomeFeatures } from "@/components/marketing/home-features";
import { HomeHero } from "@/components/marketing/home-hero";
import { HomePrivacy } from "@/components/marketing/home-privacy";
import { HomeSteps } from "@/components/marketing/home-steps";
import { HomeUseCases } from "@/components/marketing/home-use-cases";
import { MotionScope } from "@/components/marketing/motion-scope";

export default function HomePage() {
  return (
    <PublicLayout overlayHeader>
      <MotionScope>
        <HomeHero />
        <HomeFeatures />
        <HomeSteps />
        <HomePrivacy />
        <HomeUseCases />
        <HomeEvents />
        <CtaBanner />
      </MotionScope>
    </PublicLayout>
  );
}
