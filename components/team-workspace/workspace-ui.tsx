import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Money from sales, which the database keeps in dollars. Everything else is in cents. */
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const dollars = (amount: number) => usd.format(amount);

const plainNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
export const quantity = (amount: number) => plainNumber.format(amount);

/** Shown in place of a page's content when the database refuses it, or when it can't be loaded. */
export function Unavailable({ refusal, organizationId }: { refusal?: string; organizationId?: string }) {
  // The database says which plan is missing, in words that are fit to show.
  const needsPlan = refusal?.includes("BlendIQ Teams") || refusal?.includes("BlendIQ Pro");
  return (
    <div role="alert" className="mt-7 space-y-3 rounded-xl border border-border bg-muted/40 p-5 text-sm">
      <p className="font-medium">{refusal ?? "This is temporarily unavailable. Refresh to try again."}</p>
      {needsPlan && (
        <Link href={organizationId ? `/account/organizations/${organizationId}/billing` : "/blend-iq/compare-plans"} className="font-medium text-primary hover:underline">
          {organizationId ? "See the salon’s billing" : "Compare plans"}
        </Link>
      )}
    </div>
  );
}

export function Stats({ items }: { items: { label: string; value: ReactNode; detail?: ReactNode }[] }) {
  return (
    <dl className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
      {items.map(({ label, value, detail }) => (
        <div key={label} className="min-w-0 rounded-xl border border-border bg-card p-4">
          <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
          <dd className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums wrap-anywhere">{value}</dd>
          {detail && <dd className="mt-1 text-sm text-muted-foreground">{detail}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** A few links that choose what the page shows, such as a period. */
export function PageFilter({ label, options }: { label: string; options: { href: string; label: string; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button key={option.href} asChild size="sm" variant={option.current ? "default" : "outline"}>
          <Link href={option.href} aria-current={option.current ? "true" : undefined} scroll={false}>{option.label}</Link>
        </Button>
      ))}
    </nav>
  );
}

/** Steps through days or months. Without `next` there is nothing after this one yet. */
export function Stepper({ label, previous, next, unit }: { label: string; previous: string; next?: string; unit: string }) {
  return (
    <div className="flex items-center gap-2">
      <Button asChild size="icon" variant="outline">
        <Link href={previous} aria-label={`Previous ${unit}`} scroll={false}><ChevronLeft /></Link>
      </Button>
      <p className="min-w-40 text-center text-sm font-semibold" aria-live="polite">{label}</p>
      {next ? (
        <Button asChild size="icon" variant="outline">
          <Link href={next} aria-label={`Next ${unit}`} scroll={false}><ChevronRight /></Link>
        </Button>
      ) : (
        <Button size="icon" variant="outline" disabled aria-label={`Next ${unit}`}><ChevronRight /></Button>
      )}
    </div>
  );
}

/** One change to make to something in a list. Panels in the same group open one at a time. */
export function Panel({ group, label, children }: { group: string; label: ReactNode; children: ReactNode }) {
  return (
    <details name={group} className="min-w-0 open:w-full">
      <summary className="cursor-pointer py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground">{label}</summary>
      <div className="space-y-4 pb-2 wrap-anywhere">{children}</div>
    </details>
  );
}

/** Holds a row's panels side by side until one opens. */
export function Panels({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-x-5">{children}</div>;
}

/** A yes or no that goes along with a form. */
export function Toggle({ name, label, detail, defaultChecked, disabled, onChange }: {
  name: string; label: string; detail?: string; defaultChecked?: boolean; disabled?: boolean;
  /** For showing what goes with it. The form still reads the checkbox. */
  onChange?: (isOn: boolean) => void;
}) {
  return (
    <label className={cn("flex items-start gap-3 text-sm", disabled ? "opacity-60" : "cursor-pointer")}>
      <input
        type="checkbox" name={name} value="yes" defaultChecked={defaultChecked} disabled={disabled}
        onChange={onChange && ((event) => onChange(event.target.checked))} className="mt-0.5 size-4 shrink-0 accent-primary"
      />
      <span>
        <span className="block font-medium">{label}</span>
        {detail && <span className="text-muted-foreground">{detail}</span>}
      </span>
    </label>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div className="mt-7 space-y-6">
      <LoadingStatus>Loading…</LoadingStatus>
      {[1, 2].map((card) => (
        <Card key={card} className="border border-border py-0 ring-0">
          <CardContent className="space-y-4 px-4 py-5 sm:px-6">
            <p className="text-xl"><Skeleton className="w-40" /></p>
            {[1, 2, 3].map((row) => <p key={row} className="text-sm"><Skeleton className="w-full max-w-md" /></p>)}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
