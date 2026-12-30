import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { WorkspaceSkeleton } from "@/components/team-workspace/workspace-ui";
import { Skeleton } from "@/components/ui/skeleton";

export default function TeamMemberLoading() {
  return (
    <>
      <p className="mb-5 text-sm"><Skeleton className="w-16" /></p>
      <PageHeader eyebrow="Team member" title={<Skeleton className="w-56" />} badge={<Skeleton className="h-6.5 w-28 rounded-full" />}>
        <p className="mt-2"><Skeleton className="w-52" /></p>
      </PageHeader>
      <WorkspaceSkeleton />
    </>
  );
}
