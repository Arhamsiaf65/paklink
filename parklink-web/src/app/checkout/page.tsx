"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { useMutation } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { Button, Card, Col, Descriptions, Divider, Form, Input, Radio, Result, Row, Steps } from "antd";
import { CreditCardOutlined, DollarOutlined, EnvironmentOutlined } from "@ant-design/icons";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { StickerDesignPicker } from "@/components/stickers/sticker-design-picker";
import { DEFAULT_STICKER_DESIGN, type StickerDesignId } from "@/constants/sticker-designs";
import { PublicLayout } from "@/components/layout/public-layout";
import { LinkButton } from "@/components/ui/link-button";
import { FAMILY_BUNDLE, STICKER_PLANS } from "@/constants/pricing";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatRupees } from "@/lib/currency";
import { notify } from "@/lib/notify";
import { createOrder, orderReference, type NewOrder } from "@/services/order.service";
import { darkPalette, lightPalette } from "@/theme/palette";

// Without a publishable key card payments are unavailable; Cash on Delivery still works.
const stripePublishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null;

type CheckoutStep = 0 | 1 | 2;

interface DetailsFormValues {
  deliveryAddress: string;
  paymentMethod: NewOrder["paymentMethod"];
  design: StickerDesignId;
}

/** Name and unit price of what is being bought, for the summary only; the backend sets the real amount. */
function describePurchase(plan: string) {
  if (plan === FAMILY_BUNDLE.id) return { name: `${FAMILY_BUNDLE.name} (${FAMILY_BUNDLE.stickers} ${FAMILY_BUNDLE.plan} stickers)`, unitPrice: FAMILY_BUNDLE.price };
  const offer = STICKER_PLANS.find((candidate) => candidate.id === plan);
  return offer ? { name: `${offer.name} sticker`, unitPrice: offer.price } : null;
}

function PaymentOption({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <span className="flex items-center gap-3 py-1">
      <span className="text-xl text-primary-text" aria-hidden="true">
        {icon}
      </span>
      <span>
        <span className="block font-medium text-text">{title}</span>
        <span className="block text-sm text-text-dim">{description}</span>
      </span>
    </span>
  );
}

function CheckoutPageContent() {
  const searchParams = useSearchParams();
  const { resolvedTheme } = useTheme();
  const plan = searchParams.get("plan") ?? "";
  const quantity = Math.max(1, Number.parseInt(searchParams.get("quantity") ?? "1", 10) || 1);
  const purchase = describePurchase(plan);

  const [step, setStep] = useState<CheckoutStep>(0);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [payment, setPayment] = useState<{ orderId: string; clientSecret: string } | null>(null);

  const placeOrder = useMutation({
    mutationFn: (values: DetailsFormValues) => createOrder({ plan, quantity, deliveryAddress: values.deliveryAddress.trim(), paymentMethod: values.paymentMethod, design: values.design }),
    onSuccess: ({ orderId, clientSecret }, values) => {
      if (values.paymentMethod === "STRIPE" && clientSecret) {
        setPayment({ orderId, clientSecret });
        setStep(1);
      } else {
        setPlacedOrderId(orderId);
        setStep(2);
      }
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to place order.")),
  });

  const submitDetails = (values: DetailsFormValues) => {
    if (values.paymentMethod === "STRIPE" && !stripePromise) {
      notify.error("Card payments are not available right now. Please choose Cash on Delivery.");
      return;
    }
    placeOrder.mutate(values);
  };

  if (!purchase) {
    return (
      <Card className="mx-auto max-w-xl">
        <Result status="warning" title="Choose a plan first" subTitle="This checkout link is missing a valid plan." extra={<LinkButton href="/pricing" type="primary">See plans</LinkButton>} />
      </Card>
    );
  }

  const palette = resolvedTheme === "dark" ? darkPalette : lightPalette;
  const stripeAppearance = {
    theme: resolvedTheme === "dark" ? ("night" as const) : ("stripe" as const),
    variables: { colorPrimary: palette.primary, colorBackground: palette.card, colorText: palette.text, borderRadius: "8px" },
  };

  return (
    <>
      <header className="mb-8 text-center">
        <h1 className="text-[32px] font-bold text-text">Checkout</h1>
        <p className="mt-1 text-text-dim">
          You are buying {quantity} × {purchase.name}.
        </p>
      </header>

      <Steps current={step} className="!mx-auto !mb-8 max-w-2xl" items={[{ title: "Delivery details" }, { title: "Payment" }, { title: "Done" }]} />

      {step === 2 ? (
        <Card className="mx-auto max-w-2xl">
          <Result
            status="success"
            title={<h2>Order placed{placedOrderId ? ` ${orderReference(placedOrderId)}` : ""}!</h2>}
            subTitle="Your cash on delivery order is recorded. We'll print your stickers, dispatch them to the address you gave and share the tracking details here; please pay the rider on delivery."
            extra={<LinkButton href="/dashboard/orders" type="primary">Track my order</LinkButton>}
          />
        </Card>
      ) : (
        <Row gutter={[24, 24]} align="top">
          <Col xs={24} lg={15}>
            {step === 0 && (
              <Card title={<span className="flex items-center gap-2"><EnvironmentOutlined className="text-primary-text" /> Delivery details</span>}>
                <Form<DetailsFormValues> name="checkout" layout="vertical" size="large" initialValues={{ paymentMethod: "STRIPE", design: DEFAULT_STICKER_DESIGN }} onFinish={submitDetails}>
                  <Form.Item name="design" label="Sticker design" extra="We print your stickers in this design before sending them.">
                    <StickerDesignPicker />
                  </Form.Item>
                  <Form.Item
                    name="deliveryAddress"
                    label="Full shipping address"
                    rules={[{ required: true, whitespace: true, message: "Please enter your delivery address." }]}
                  >
                    <Input.TextArea rows={3} placeholder="House #, Street, City, ZIP Code..." maxLength={300} />
                  </Form.Item>
                  <Form.Item name="paymentMethod" label="Payment method">
                    <Radio.Group className="!flex !flex-col gap-3">
                      <Radio value="STRIPE" className="!m-0 !w-full rounded-md border border-line !px-4 !py-3">
                        <PaymentOption icon={<CreditCardOutlined />} title="Credit/Debit Card" description="Secure payment powered by Stripe." />
                      </Radio>
                      <Radio value="COD" className="!m-0 !w-full rounded-md border border-line !px-4 !py-3">
                        <PaymentOption icon={<DollarOutlined />} title="Cash on Delivery (COD)" description="Pay when your stickers arrive at your door." />
                      </Radio>
                    </Radio.Group>
                  </Form.Item>
                  <Button type="primary" htmlType="submit" block loading={placeOrder.isPending}>
                    Continue to Payment
                  </Button>
                </Form>
              </Card>
            )}
            {step === 1 && payment && (
              <Elements options={{ clientSecret: payment.clientSecret, appearance: stripeAppearance }} stripe={stripePromise}>
                <CheckoutForm orderId={payment.orderId} />
              </Elements>
            )}
          </Col>
          <Col xs={24} lg={9}>
            <Card title="Order summary">
              <Descriptions
                column={1}
                size="small"
                items={[
                  { key: "item", label: "Item", children: purchase.name },
                  { key: "quantity", label: "Quantity", children: quantity },
                  { key: "price", label: "Price each", children: formatRupees(purchase.unitPrice) },
                  { key: "delivery", label: "Delivery", children: "Free" },
                ]}
              />
              <Divider className="!my-4" />
              <p className="flex items-center justify-between text-lg">
                <span className="text-text-dim">Total</span>
                <span className="font-semibold text-text">{formatRupees(purchase.unitPrice * quantity)}</span>
              </p>
            </Card>
          </Col>
        </Row>
      )}
    </>
  );
}

export default function CheckoutPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-[1100px] px-4 py-12 md:px-6">
        <Suspense fallback={null}>
          <CheckoutPageContent />
        </Suspense>
      </div>
    </PublicLayout>
  );
}
