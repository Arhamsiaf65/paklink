"use client";

import type { ReactNode } from "react";
import { Card, Col, Row } from "antd";
import {
  AlertOutlined,
  ArrowRightOutlined,
  CameraOutlined,
  ClockCircleOutlined,
  QrcodeOutlined,
  ScanOutlined,
  TeamOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { PublicLayout } from "@/components/layout/public-layout";
import { MarketingSection } from "@/components/marketing/marketing-section";
import { HeroBanner } from "@/components/shell";
import { LinkButton } from "@/components/ui/link-button";
import { EVENT_FEES } from "@/constants/pricing";
import { formatRupees } from "@/lib/currency";

const ORGANISER_SIGN_UP = "/sign-up?intent=create_event";

const CAPABILITIES: { icon: ReactNode; title: string; description: string }[] = [
  { icon: <QrcodeOutlined />, title: "One event QR code", description: "Print one code for the venue. Drivers scan it to register their car ahead and skip the wait at the gate; anyone can scan it to report a problem with a parked car." },
  { icon: <CameraOutlined />, title: "Walk-in gate with automatic spaces", description: "No pre-registration. The gate reads the number plate, confirms the driver's phone with a texted code, and hands out the first free space. Mark the car out when it leaves and the space is free again." },
  { icon: <AlertOutlined />, title: "Anonymous incident reports", description: "Report a blocked or damaged car by its plate or its space number; the driver is alerted without sharing numbers." },
  { icon: <TeamOutlined />, title: "Staff accounts", description: "Give gatekeepers and security their own logins, limited to the tools they need." },
];

const FEE_ROWS = [
  { icon: <WalletOutlined />, title: "Base platform fee", description: "Sets up your event's portal and QR code.", price: formatRupees(EVENT_FEES.base), unit: "once" },
  { icon: <ClockCircleOutlined />, title: "Duration", description: "For each hour the event runs.", price: formatRupees(EVENT_FEES.perHour), unit: "per hour" },
  { icon: <ScanOutlined />, title: "Parking spaces", description: "For each space you draw in your parking layout.", price: formatRupees(EVENT_FEES.perVehicle), unit: "per space" },
];

export default function EventsMarketingPage() {
  return (
    <PublicLayout>
      <section className="border-b border-line bg-card">
        <div className="mx-auto max-w-3xl px-4 py-16 text-center md:py-24">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-primary-text">For event organisers</p>
          <h1 className="text-4xl md:text-[52px] font-bold leading-[1.1] text-text">Event parking without the chaos</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-text-dim">
            Draw your parking, let the gate admit cars and give each a numbered space, and reach any driver about a problem,
            without exchanging phone numbers.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <LinkButton href={ORGANISER_SIGN_UP} size="large" icon={<ArrowRightOutlined />} iconPlacement="end" type="primary">
              Become an organiser
            </LinkButton>
            <LinkButton href="#event-pricing" size="large">
              See pricing
            </LinkButton>
          </div>
        </div>
      </section>

      <MarketingSection eyebrow="What you get" title="Everything the gate team needs">
        <Row gutter={[24, 24]}>
          {CAPABILITIES.map((capability) => (
            <Col key={capability.title} xs={24} sm={12} lg={6}>
              <Card className="h-full" styles={{ body: { padding: 24 } }}>
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-md bg-primary-soft text-xl text-primary-text" aria-hidden="true">
                  {capability.icon}
                </span>
                <h3 className="font-semibold text-text">{capability.title}</h3>
                <p className="mt-1.5 text-text-dim">{capability.description}</p>
              </Card>
            </Col>
          ))}
        </Row>
      </MarketingSection>

      <MarketingSection id="event-pricing" tone="card" eyebrow="Pricing" title="Pay only for the event you run" subtitle="The price depends on how long the event lasts and how many cars it can hold.">
        <Card className="mx-auto max-w-3xl">
          <ul className="divide-y divide-line">
            {FEE_ROWS.map((row) => (
              <li key={row.title} className="flex items-center gap-4 py-4 first:pt-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-lg text-primary-text" aria-hidden="true">
                  {row.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-text">{row.title}</span>
                  <span className="block text-text-dim">{row.description}</span>
                </span>
                <span className="text-right">
                  <span className="block text-lg font-semibold text-text">{row.price}</span>
                  <span className="text-sm text-text-dim">{row.unit}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-text-dim">
            Pay by card through Stripe, or in cash; cash events go live once PakLink confirms the payment.
          </p>
        </Card>
      </MarketingSection>

      <section className="bg-paper py-16 md:py-24">
        <div className="mx-auto max-w-[1200px] px-4 md:px-6">
          <HeroBanner
            title="Ready for your next event?"
            subtitle="Create an organiser account and register your first event in a few minutes."
            actions={
              <LinkButton href={ORGANISER_SIGN_UP} size="large" type="primary">
                Get started
              </LinkButton>
            }
          />
        </div>
      </section>
    </PublicLayout>
  );
}
