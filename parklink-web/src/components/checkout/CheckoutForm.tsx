"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Button, Card } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { confirmOrderPayment } from "@/services/order.service";

/** Stripe's card form for an order that has already been created. */
export function CheckoutForm({ orderId }: { orderId: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [isPaying, setIsPaying] = useState(false);

  const pay = async (submitEvent: React.FormEvent) => {
    submitEvent.preventDefault();
    if (!stripe || !elements) return;

    setIsPaying(true);
    // Cards that need 3-D Secure redirect; the rest complete here without leaving the page.
    const { error, paymentIntent } = await stripe.confirmPayment({ elements, redirect: "if_required" });

    if (error) {
      notify.error(error.message ?? "The payment could not be completed.");
      setIsPaying(false);
      return;
    }
    if (paymentIntent?.status !== "succeeded") {
      notify.info(`Payment status: ${paymentIntent?.status ?? "unknown"}`);
      setIsPaying(false);
      return;
    }
    try {
      await confirmOrderPayment(orderId);
      notify.success("Payment successful! Your stickers have been generated.");
      router.push("/dashboard/stickers");
    } catch (confirmError) {
      notify.error(getApiErrorMessage(confirmError, "Payment succeeded but the order could not be confirmed. Please contact support."));
      setIsPaying(false);
    }
  };

  return (
    <Card title="Card payment">
      <form onSubmit={pay}>
        <PaymentElement />
        <Button type="primary" htmlType="submit" size="large" block icon={<LockOutlined />} loading={isPaying} disabled={!stripe || !elements} className="!mt-6">
          Pay now
        </Button>
      </form>
    </Card>
  );
}
