"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { notify } from "@/lib/notify";
import { useAuthStore } from "@/store/use-auth-store";

/** Sends signed-in buyers to checkout, and everyone else to sign in first (returning here after). */
export function useStartPurchase() {
  const router = useRouter();
  const isAuthenticated = useAuthStore((state) => !!state.accessToken);

  return useCallback(
    (plan: string, quantity = 1) => {
      if (!isAuthenticated) {
        notify.info("Please sign in to buy stickers.");
        router.push("/sign-in?redirect=/pricing");
        return;
      }
      router.push(`/checkout?plan=${plan}&quantity=${quantity}`);
    },
    [isAuthenticated, router],
  );
}
