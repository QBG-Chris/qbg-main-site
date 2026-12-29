import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { requireUser } from "@/lib/auth";

export default async function BillingLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/account/billing");
  return (
    <>
      <PageHeader eyebrow="Your account" title="BlendIQ plan">
        <p className="mt-2 text-muted-foreground">Your own subscription, card and invoices.</p>
      </PageHeader>
      <div className="mt-7 max-w-3xl space-y-6">{children}</div>
    </>
  );
}
