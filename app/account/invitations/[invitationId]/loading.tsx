import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export default function InvitationLoading() {
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <LoadingStatus>Loading your invitation…</LoadingStatus>
      <p className="text-base"><Skeleton className="w-64" /></p>
      {["w-full", "w-11/12", "w-4/5"].map((width) => <p key={width} className="text-sm"><Skeleton className={width} /></p>)}
      <Skeleton className="block h-10 w-44 rounded-lg" />
    </div>
  );
}
