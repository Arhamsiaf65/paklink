"use client";

import { PublicLayout } from "@/components/layout/public-layout";
import { FaqList } from "@/components/marketing/faq-list";
import { MarketingSection } from "@/components/marketing/marketing-section";
import { PricingPlans } from "@/components/marketing/pricing-plans";

const PRICING_FAQS = [
  { question: "What do I get?", answer: "A weatherproof printed QR sticker for each vehicle, delivered to your address, plus access to your PakLink dashboard." },
  { question: "Is there a monthly fee?", answer: "No. You pay once per sticker." },
  { question: "How do I pay?", answer: "By card through Stripe, or in cash when the sticker is delivered." },
  { question: "Can I move a sticker to another car?", answer: "Yes. Detach it from one vehicle and attach it to another from your dashboard." },
];

export default function PricingPage() {
  return (
    <PublicLayout>
      <MarketingSection
        eyebrow="Sticker plans"
        title="Protect your car in minutes"
        subtitle="Choose the plan that fits you. Every plan includes a printed QR sticker shipped to your address."
      >
        <PricingPlans />
      </MarketingSection>
      <MarketingSection tone="card" eyebrow="Questions" title="Before you buy">
        <div className="mx-auto max-w-3xl">
          <FaqList items={PRICING_FAQS} />
        </div>
      </MarketingSection>
    </PublicLayout>
  );
}
