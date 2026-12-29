"use client";

import { useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { finishCardUpdate, startCardUpdate } from "@/app/account/billing/actions";
import {
  FormError, InlinePanel, PanelButtons, StripeFields, StripeUnavailable, useFormError, useStripeFields,
} from "@/components/billing/form-parts";
import { useStripeForm } from "@/components/billing/use-stripe-form";
import { Button } from "@/components/ui/button";
import type { BillingScope } from "@/lib/self-service-billing";
import { announce } from "@/lib/toasts";

function SetupStep({ submitLabel, onSaved, onCancel }: {
  submitLabel: string; onSaved: (setupIntentId: string) => Promise<void>; onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { status, events } = useStripeFields();
  const [busy, setBusy] = useState(false);
  const { error, fail, clear } = useFormError();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements) return;
    if (busy) return;
    setBusy(true);
    clear();
    try {
      const result = await stripe.confirmSetup({
        elements,
        redirect: "if_required",
        confirmParams: { return_url: window.location.href },
      });
      if (result.setupIntent) return await onSaved(result.setupIntent.id);
      fail(result.error.message ?? "Check your payment details and try again.");
    } catch {
      fail("We couldn’t reach the payment service. Please try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <StripeFields form="payment" status={status}><PaymentElement {...events} /></StripeFields>
      <FormError>{error}</FormError>
      <PanelButtons submitLabel={submitLabel} busy={busy} failed={Boolean(error)} disabled={status !== "ready"} onCancel={onCancel} />
    </form>
  );
}

/** `automatic` also moves cash rent to card payments. Tell the renter what they will be charged beside it. */
export function PaymentMethodForm({ scope, replacing, automatic = false }: { scope: BillingScope; replacing: boolean; automatic?: boolean }) {
  const { stripe, failed, appearance } = useStripeForm();
  const [clientSecret, setClientSecret] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { error, fail, clear } = useFormError();

  async function open() {
    setBusy(true);
    clear();
    const setup = await startCardUpdate(scope).catch(() => ({
      clientSecret: undefined, error: "We couldn’t connect to billing. Please try again.",
    }));
    setClientSecret(setup.clientSecret);
    if (setup.error) fail(setup.error);
    setBusy(false);
  }

  // A setup can only be confirmed once, so any retry starts from a new one.
  async function finish(setupIntentId: string) {
    const saved = await finishCardUpdate(scope, setupIntentId, automatic).catch(() => ({
      warning: "We couldn’t confirm your new payment method. Refresh this page to check it.", error: undefined,
    }));
    setClientSecret(undefined);
    if (saved.error) fail(saved.error);
    else announce(saved);
  }

  if (failed) return <StripeUnavailable />;
  if (clientSecret) {
    return (
      <InlinePanel label="New payment method">
        <Elements stripe={stripe} options={{ clientSecret, appearance }}>
          <SetupStep submitLabel={automatic ? "Turn on card payments" : "Save payment method"} onSaved={finish} onCancel={() => setClientSecret(undefined)} />
        </Elements>
      </InlinePanel>
    );
  }
  return (
    <div className="space-y-3">
      <Button variant="outline" disabled={busy} onClick={open}>
        {busy ? "Opening…" : automatic ? "Pay by card instead" : replacing ? "Update payment method" : "Add payment method"}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}
