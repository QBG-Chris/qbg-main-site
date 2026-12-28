import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { offersYearly } from "@/lib/plan";

export default function CheckoutLoading() {
  return (
    <main className="qbg-container qbg-section min-h-[75vh]">
      <Card className="mx-auto rounded-3xl max-w-2xl border-primary/20 shadow-2xl shadow-primary/10">
        <CardHeader className="justify-items-center text-center">
          <LoadingStatus>Loading the plan…</LoadingStatus>
          <Skeleton className="mb-3 block size-18 rounded-2xl" />
          <p className="text-3xl sm:text-4xl"><Skeleton className="w-52" /></p>
          <p className="mt-3 text-3xl"><Skeleton className="w-36" /></p>
        </CardHeader>
        <CardContent>
          <div className="mb-6 space-y-3">
            <Skeleton className="block h-13 w-full rounded-2xl" />
            {offersYearly() && <Skeleton className="block h-17 w-full rounded-2xl" />}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4, 5, 6].map((row) => <Skeleton key={row} className="block h-11 w-full rounded-xl" />)}
          </div>
          <Skeleton className="mt-8 block h-12 w-full rounded-full" />
        </CardContent>
      </Card>
    </main>
  );
}
