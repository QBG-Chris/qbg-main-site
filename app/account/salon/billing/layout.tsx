import { notFound } from "next/navigation";
import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { requireSalonAccount } from "@/lib/salon/access";

export default async function RentBillingLayout({ children }: { children: React.ReactNode }) {
  const { account } = await requireSalonAccount();
  if (account.role !== "booth_renter") notFound();
  return (
    <>
      <PageHeader eyebrow="Salon portal" title="Booth rent billing" />
      <div className="mt-7 max-w-3xl space-y-6">{children}</div>
    </>
  );
}
