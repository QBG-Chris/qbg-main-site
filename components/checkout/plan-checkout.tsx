"use client";

import { useRouter } from "next/navigation";
import CheckoutForm from "@/components/checkout/CheckoutForm";
import { checkoutPath, PLANS, type PlanOption } from "@/lib/plan";

export function PlanCheckout({ plan, every }: PlanOption) {
  const router = useRouter();

  async function start() {
    const response = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan, every }),
    });
    if (response.status === 401) router.push("/sign-in?next=" + encodeURIComponent(checkoutPath({ plan, every })));
    return response.json();
  }

  return (
    <CheckoutForm
      start={start}
      startLabel={`Continue with ${PLANS[plan].name}`}
      collectContact
      onComplete={(sessionId) => router.push(`/blend-iq/success?session_id=${encodeURIComponent(sessionId)}`)}
    />
  );
}
