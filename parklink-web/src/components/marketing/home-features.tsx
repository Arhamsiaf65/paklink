"use client";

// Client component: @ant-design/icons uses React context, which server components cannot load.
import { ArrowRightOutlined } from "@ant-design/icons";
import { PhoneMockup } from "@/components/marketing/phone-mockup";
import { LinkButton } from "@/components/ui/link-button";

/** "Powerful Features" block of the home page: headline and link on the left, the app on the right. */
export function HomeFeatures() {
  return (
    <section id="features" className="scroll-mt-20 bg-paper py-16 md:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 md:grid-cols-2 md:px-6">
        <div>
          <p className="mb-5 flex items-center gap-3 text-lg font-semibold text-primary-text before:h-px before:w-7 before:bg-primary">
            Powerful Features
          </p>
          <h2 className="text-[40px] font-extrabold leading-[1.1] tracking-tight text-text md:text-[52px]">
            Simple. Smart.
            <span className="text-brand-accent block">Secure.</span>
          </h2>
          <p className="mt-6 max-w-[360px] text-xl leading-relaxed text-text-dim">Everything you need for a smarter parking experience.</p>
          <LinkButton href="/how-it-works" size="large" icon={<ArrowRightOutlined />} iconPlacement="end" className="!mt-9 !h-14 !px-8 !text-base">
            Explore Features
          </LinkButton>
        </div>
        <PhoneMockup />
      </div>
    </section>
  );
}
