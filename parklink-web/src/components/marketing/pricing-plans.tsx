"use client";

import { Button, Card, Col, Row, Tag } from "antd";
import { CheckOutlined, ShoppingCartOutlined } from "@ant-design/icons";
import { FAMILY_BUNDLE, STICKER_PLANS } from "@/constants/pricing";
import { useStartPurchase } from "@/hooks/use-start-purchase";
import { formatRupees } from "@/lib/currency";
import { cn } from "@/lib/utils";

/** The three sticker plans and the family bundle, each with a buy button. */
export function PricingPlans() {
  const startPurchase = useStartPurchase();

  return (
    <>
      <Row gutter={[24, 24]} align="stretch">
        {STICKER_PLANS.map((plan) => (
          <Col key={plan.id} xs={24} md={8}>
            <Card
              className={cn("h-full", plan.highlighted && "!border-2 !border-primary")}
              styles={{ body: { padding: 28, display: "flex", flexDirection: "column", height: "100%" } }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold text-text">{plan.name}</h3>
                {plan.highlighted && (
                  <Tag className="!m-0 !border-0 !bg-primary !font-medium !text-brand-ink">
                    Most popular
                  </Tag>
                )}
              </div>
              <p className="mt-3 flex items-baseline gap-1">
                <span className="text-[32px] font-bold text-text">{formatRupees(plan.price)}</span>
                <span className="text-text-dim">/ sticker</span>
              </p>
              <p className="mt-2 min-h-[48px] text-text-dim">{plan.summary}</p>
              <ul className="my-6 flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-text">
                    <CheckOutlined className="mt-1 text-primary-text" aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
              <Button
                size="large"
                type={plan.highlighted ? "primary" : "default"}
                block
                icon={<ShoppingCartOutlined />}
                onClick={() => startPurchase(plan.id)}
              >
                Buy {plan.name}
              </Button>
            </Card>
          </Col>
        ))}
      </Row>

      <Card className="!mt-6" styles={{ body: { padding: 28 } }}>
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <Tag color="cyan" className="!mb-3">
              Value deal
            </Tag>
            <h3 className="text-xl font-semibold text-text">
              {FAMILY_BUNDLE.name} ({FAMILY_BUNDLE.stickers} {FAMILY_BUNDLE.plan} stickers)
            </h3>
            <p className="mt-1 max-w-lg text-text-dim">Protect every car in the family at once, with full in-app calling on each.</p>
          </div>
          <div className="flex shrink-0 items-center gap-6">
            <p className="text-right">
              <span className="block text-[28px] font-bold text-text">{formatRupees(FAMILY_BUNDLE.price)}</span>
              <span className="text-sm text-text-faint line-through">{formatRupees(FAMILY_BUNDLE.regularPrice)} regular</span>
            </p>
            <Button size="large" icon={<ShoppingCartOutlined />} type="primary" onClick={() => startPurchase(FAMILY_BUNDLE.id)}>
              Buy family pack
            </Button>
          </div>
        </div>
      </Card>
    </>
  );
}
