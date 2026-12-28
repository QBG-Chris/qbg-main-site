"use client";

import { useState } from "react";
import CheckoutForm from "@/components/checkout/CheckoutForm";
import { finishTeamPlan, startTeamPlan } from "./actions";

/** Paying for the team, in place. */
export function TeamCheckout({ organizationId }: { organizationId: string }) {
  const [message, setMessage] = useState("");
  if (message) return <p role="status" className="font-medium">{message}</p>;
  return (
    <CheckoutForm
      start={() => startTeamPlan(organizationId)}
      startLabel="Continue to payment"
      collectContact
      onComplete={async (sessionId) => {
        // The page then shows the plan instead of this.
        const result = await finishTeamPlan(organizationId, sessionId).catch(() => null);
        setMessage(result?.success ?? "Your payment went through. Refresh this page in a moment to see your plan.");
      }}
    />
  );
}
