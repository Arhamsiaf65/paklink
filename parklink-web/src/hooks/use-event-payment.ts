"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { api } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api-error";

/**
 * Stripe Checkout redirects back to the event page with `?checkout=success&session_id=...`.
 * This hook hands the session to the backend, which verifies it with Stripe before marking
 * the event paid, then strips the query string so a refresh does not confirm again.
 */
export function useConfirmEventPayment(eventId: string, onConfirmed: () => void) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const handledSessionId = useRef<string | null>(null);

  const checkoutResult = searchParams.get("checkout");
  const sessionId = searchParams.get("session_id");

  const { mutate, isPending } = useMutation({
    mutationFn: async (stripeSessionId: string) => {
      const response = await api.post(`/admin/events/${eventId}/payment/confirm`, { sessionId: stripeSessionId });
      return response.data as { message: string };
    },
    onSuccess: () => {
      notify.success("Payment received. Your event is confirmed!");
      onConfirmed();
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "We could not confirm your payment. Please contact support.")),
    onSettled: () => router.replace(pathname),
  });

  useEffect(() => {
    if (checkoutResult !== "success" || !sessionId || !eventId) return;
    // React strict mode runs effects twice in development; confirm each session once.
    if (handledSessionId.current === sessionId) return;
    handledSessionId.current = sessionId;
    mutate(sessionId);
  }, [checkoutResult, sessionId, eventId, mutate]);

  return { isConfirmingPayment: isPending };
}

/** Sends the organizer to a fresh Stripe Checkout for an unpaid card event. */
export function useStartEventCheckout(eventId: string) {
  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      const response = await api.post(`/admin/events/${eventId}/payment/checkout`);
      return response.data.data.checkoutUrl as string;
    },
    onSuccess: (checkoutUrl) => {
      window.location.href = checkoutUrl;
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not start the payment. Please try again.")),
  });

  return { startCheckout: () => mutate(), isStartingCheckout: isPending };
}
