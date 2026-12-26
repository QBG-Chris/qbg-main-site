import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { requireUser } from "@/lib/auth";

export default async function BillingLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/account/billing");
  return (
    <>
      <PageHeader eyebrow="BlendIQ" title="Subscription and billing" />
      <div className="mt-7 max-w-3xl space-y-6">{children}</div>
    </>
  );
}
