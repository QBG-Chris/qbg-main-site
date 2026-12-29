"use client";

import { useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { finishCardUpdate, startCardUpdate } from "@/app/account/billing/actions";
import {
  FormError, InlinePanel, PanelButtons, StripeFields, StripeUnavailable, useFormError, useStripeFields,
} from "@/components/billing/form-parts";
import { useStripeForm } from "@/components/billing/use-stripe-form";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/form-result";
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

/** A button that opens a form for a card or bank account, in place. `finish` gets the finished setup's id. */
export function CardSetup({ start, finish, openLabel, submitLabel, variant = "outline" }: {
  start: () => Promise<{ clientSecret?: string; error?: string }>;
  finish: (setupIntentId: string) => Promise<FormResult>;
  openLabel: string;
  submitLabel: string;
  variant?: "default" | "outline";
}) {
  const { stripe, failed, appearance } = useStripeForm();
  const [clientSecret, setClientSecret] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { error, fail, clear } = useFormError();

  async function open() {
    setBusy(true);
    clear();
    const setup = await start().catch(() => ({
      clientSecret: undefined, error: "We couldn’t connect to billing. Please try again.",
    }));
    setClientSecret(setup.clientSecret);
    if (setup.error) fail(setup.error);
    setBusy(false);
  }

  // A setup can only be confirmed once, so any retry starts from a new one.
  async function save(setupIntentId: string) {
    const saved: FormResult = await finish(setupIntentId).catch(() => ({
      warning: "We couldn’t confirm your new payment method. Refresh this page to check it.",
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
          <SetupStep submitLabel={submitLabel} onSaved={save} onCancel={() => setClientSecret(undefined)} />
        </Elements>
      </InlinePanel>
    );
  }
  return (
    <div className="space-y-3">
      <Button variant={variant} disabled={busy} onClick={open}>{busy ? "Opening…" : openLabel}</Button>
      <FormError>{error}</FormError>
    </div>
  );
}

/** `automatic` also moves cash rent to card payments. Tell the renter what they will be charged beside it. */
export function PaymentMethodForm({ scope, replacing, automatic = false }: { scope: BillingScope; replacing: boolean; automatic?: boolean }) {
  return (
    <CardSetup
      start={() => startCardUpdate(scope)}
      finish={(setupIntentId) => finishCardUpdate(scope, setupIntentId, automatic)}
      openLabel={automatic ? "Pay by card instead" : replacing ? "Update payment method" : "Add payment method"}
      submitLabel={automatic ? "Turn on card payments" : "Save payment method"}
    />
  );
}
