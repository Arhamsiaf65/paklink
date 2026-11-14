"use client";

import type { ReactNode } from "react";
import { Card, Col, Row } from "antd";
import {
  AlertOutlined,
  BellOutlined,
  CalendarOutlined,
  CarOutlined,
  EyeInvisibleOutlined,
  MessageOutlined,
  MobileOutlined,
  ScanOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { PublicLayout } from "@/components/layout/public-layout";
import { CtaBanner } from "@/components/marketing/cta-banner";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { MarketingSection } from "@/components/marketing/marketing-section";

const STEPS = [
  { icon: <ScanOutlined />, title: "Scan the sticker", description: "Anyone points their phone camera at the PakLink sticker on the windscreen. No app needed." },
  { icon: <MessageOutlined />, title: "Choose what's wrong", description: "They pick the problem, such as a blocked car or lights left on, and can add a short note." },
  { icon: <BellOutlined />, title: "The owner is told", description: "You get an SMS and can reply or call back without either side seeing a phone number." },
];

const SCENARIOS = [
  { image: "/block-driveway.jpg", title: "Blocked vehicle", description: "Someone needs to leave but your car is in the way. They scan and you're notified straight away." },
  { image: "/hit-parked-car.jpg", title: "Someone hit your car", description: "A responsible driver can report the damage and own up, without hunting for your number." },
  { image: "/fog-lights.png", title: "Lights left on", description: "A passer-by warns you that your headlights are on before the battery drains." },
  { image: "/petrol-leaking.jpg", title: "Fuel or fluid leak", description: "Someone spots a leak under your car and flags it before it becomes a bigger problem." },
];

const FEATURES: { icon: ReactNode; title: string; description: string }[] = [
  { icon: <EyeInvisibleOutlined />, title: "Private by design", description: "Messages and calls are relayed through PakLink, so neither side ever sees the other's number." },
  { icon: <MobileOutlined />, title: "Nothing to install", description: "The sticker opens a web page on any phone. People who scan it don't need an account." },
  { icon: <AlertOutlined />, title: "Emergency contacts", description: "In a collision or security alert, the people you choose are told too, with your car's details." },
  { icon: <CarOutlined />, title: "One sticker per vehicle", description: "Link each sticker to a car, move it to another car later, or report it lost in one tap." },
  { icon: <CalendarOutlined />, title: "Event parking", description: "Organisers register guests' cars, check them in at the gate and handle incidents live." },
  { icon: <WalletOutlined />, title: "Pay once", description: "Buy the sticker once. There's no monthly subscription for drivers." },
];

const FAQS: FaqItem[] = [
  {
    question: "Can the person who scans my sticker see my phone number?",
    answer: "No. They only see a page for your vehicle. Messages and calls go through PakLink, so your number stays private.",
  },
  {
    question: "Do people need to download an app to contact me?",
    answer: "No. Any phone camera can scan the QR code, which opens a simple web page.",
  },
  {
    question: "What if my sticker is lost or stolen?",
    answer: "Report it from your dashboard. It stops working immediately and nobody can use it to reach you.",
  },
  {
    question: "Can I pay cash?",
    answer: "Yes. Choose cash on delivery at checkout and pay when the sticker arrives.",
  },
];

export default function HowItWorksPage() {
  return (
    <PublicLayout>
      <MarketingSection id="how-it-works" eyebrow="How it works" title="Three steps, under a minute" subtitle="From a stranger's phone to yours, without exchanging numbers.">
        <Row gutter={[24, 24]}>
          {STEPS.map((step, index) => (
            <Col key={step.title} xs={24} md={8}>
              <Card className="h-full" styles={{ body: { padding: 28 } }}>
                <div className="mb-5 flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-md bg-primary-soft text-xl text-primary-text" aria-hidden="true">
                    {step.icon}
                  </span>
                  <span className="text-sm font-semibold text-text-faint">Step {index + 1}</span>
                </div>
                <h3 className="text-lg font-semibold text-text">{step.title}</h3>
                <p className="mt-2 text-text-dim">{step.description}</p>
              </Card>
            </Col>
          ))}
        </Row>
      </MarketingSection>

      <MarketingSection id="use-cases" tone="card" eyebrow="When it helps" title="The moments PakLink is made for">
        <Row gutter={[24, 24]}>
          {SCENARIOS.map((scenario) => (
            <Col key={scenario.title} xs={24} sm={12} lg={6}>
              <Card
                className="h-full overflow-hidden"
                cover={<img src={scenario.image} alt="" className="aspect-[4/3] w-full object-cover" />}
                styles={{ body: { padding: 20 } }}
              >
                <h3 className="font-semibold text-text">{scenario.title}</h3>
                <p className="mt-1.5 text-sm text-text-dim">{scenario.description}</p>
              </Card>
            </Col>
          ))}
        </Row>
      </MarketingSection>

      <MarketingSection id="features" eyebrow="Features" title="Everything a driver needs, nothing they don't">
        <Row gutter={[24, 24]}>
          {FEATURES.map((feature) => (
            <Col key={feature.title} xs={24} sm={12} lg={8}>
              <Card className="h-full" styles={{ body: { padding: 24 } }}>
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-md bg-primary-soft text-xl text-primary-text" aria-hidden="true">
                  {feature.icon}
                </span>
                <h3 className="font-semibold text-text">{feature.title}</h3>
                <p className="mt-1.5 text-text-dim">{feature.description}</p>
              </Card>
            </Col>
          ))}
        </Row>
      </MarketingSection>

      <MarketingSection id="faq" tone="card" eyebrow="Questions" title="Frequently asked questions">
        <div className="mx-auto max-w-3xl">
          <FaqList items={FAQS} />
        </div>
      </MarketingSection>

      <CtaBanner />
    </PublicLayout>
  );
}
