"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startRentCheckout } from "@/app/account/salon/actions";
import CheckoutForm from "@/components/checkout/CheckoutForm";
import { showToast } from "@/lib/toasts";

export function RentCheckout() {
  const router = useRouter();
  const [paid, setPaid] = useState(false);

  // The refreshed page replaces this once Stripe reports the new subscription.
  if (paid) return <p className="text-sm font-medium">Payment received. Your rent payments are set up.</p>;
  return (
    <CheckoutForm
      start={startRentCheckout}
      startLabel="Set up rent payments"
      onComplete={() => {
        setPaid(true);
        showToast("Payment received. Your rent payments are set up.", "success");
        router.refresh();
      }}
    />
  );
}
