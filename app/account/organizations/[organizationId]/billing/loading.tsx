import { BillingManagerSkeleton } from "@/components/billing/billing-manager";

export default function TeamBillingLoading() {
  return <div className="mt-7 max-w-3xl"><BillingManagerSkeleton scope="team-" /></div>;
}
