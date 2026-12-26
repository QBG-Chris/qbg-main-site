import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { requireSalonAccount } from "@/lib/salon/access";

export default async function SalonPortalLayout({ children }: { children: React.ReactNode }) {
  const { account } = await requireSalonAccount();
  return (
    <>
      <PageHeader eyebrow="Salon portal" title={`Welcome, ${account.first_name}`} />
      <div className="mt-7 max-w-3xl space-y-6">{children}</div>
    </>
  );
}
