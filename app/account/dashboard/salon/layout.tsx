import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { requireSalonManager } from "@/lib/salon/access";

export default async function SalonOnboardingLayout({ children }: { children: React.ReactNode }) {
  const { membership } = await requireSalonManager();
  return (
    <>
      <PageHeader eyebrow={membership.organizationName} title="Salon onboarding">
        <p className="mt-2 text-muted-foreground">Give stylists and booth renters a login for the salon portal. People who use BlendIQ are under Team.</p>
      </PageHeader>
      {children}
    </>
  );
}
