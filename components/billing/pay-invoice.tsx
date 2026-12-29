"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startInvoicePayment } from "@/app/account/billing/actions";
import { FormError, useFormError } from "@/components/billing/form-parts";
import { SaveButton } from "@/components/ui/save-button";
import type { BillingScope } from "@/lib/self-service-billing";
import { showToast } from "@/lib/toasts";
import getStripe from "@/utils/get-stripejs";

/** Pay an open invoice with the saved method. Bank approval opens over this page. */
export function PayInvoice({ scope, invoiceId, amount }: { scope: BillingScope; invoiceId: string; amount: string }) {
  const router = useRouter();
  const [state, setState] = useState<"ready" | "saving" | "saved" | "done">("ready");
  const { error, fail, clear } = useFormError();

  async function pay() {
    setState("saving");
    clear();
    try {
      const payment = await startInvoicePayment(scope, invoiceId);
      const stripe = await getStripe();
      if (payment.clientSecret && stripe) {
        const result = await stripe.confirmPayment({
          clientSecret: payment.clientSecret,
          redirect: "if_required",
          confirmParams: { payment_method: payment.paymentMethod, return_url: window.location.href },
        });
        if (result.paymentIntent && ["succeeded", "processing"].includes(result.paymentIntent.status)) {
          setState("saved");
          showToast("Payment received.", "success");
          router.refresh();
          return;
        }
        fail(result.error?.message ?? "This payment didn’t go through. Update your payment method and try again.");
      } else {
        fail(payment.error ?? "Payments are temporarily unavailable. Please try again later.");
      }
    } catch {
      fail("We couldn’t reach the payment service. Refresh this page to check the invoice before trying again.");
    }
    setState("ready");
  }

  // It stays this way until the refreshed page shows the invoice as paid, so nobody pays twice.
  if (state === "done") return <p className="text-sm font-medium">Payment received</p>;
  return (
    <div className="space-y-2">
      <SaveButton size="sm" stage={state === "ready" && error ? "failed" : state} savedLabel="Paid" onSettled={() => setState("done")} onClick={pay}>
        Pay {amount}
      </SaveButton>
      <FormError>{error}</FormError>
    </div>
  );
}
