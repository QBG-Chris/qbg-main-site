import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { requireSalonManager } from "@/lib/salon/access";

export default async function SalonOnboardingLayout({ children }: { children: React.ReactNode }) {
  await requireSalonManager();
  return (
    <>
      <PageHeader eyebrow="Salon onboarding" title="Stylists &amp; booth renters" />
      {children}
    </>
  );
}
