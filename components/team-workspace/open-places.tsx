import Link from "next/link";
import { UserPlus } from "lucide-react";
import { organizationPath, type OrganizationId, type TeamPlan } from "@/lib/organizations";
import { openPlaces } from "@/lib/plan";
import type { TermRole } from "@/lib/team-terms";

/** Where the team page's form opens, ready to invite someone in this role. */
const invitePath = (organizationId: OrganizationId, role: TermRole) => `${organizationPath(organizationId)}?invite=${role}#invite`;

/** The places that come with Teams and are still open, after the people in a list. Each opens the form to fill it. */
export function OpenPlaces({ plan, organizationId }: { plan: TeamPlan | null; organizationId: OrganizationId }) {
  const { seats, free } = openPlaces(plan);
  const places: { role: TermRole; count: number; title: string; detail: string }[] = [
    { role: "stylist", count: seats, title: seats === 1 ? "Open seat" : `${seats} open seats`, detail: "Included in Teams, for someone who takes clients." },
    {
      role: "front_desk", count: free, title: free === 1 ? "1 open free account" : `${free} open free accounts`,
      detail: "For front desk, and managers who don’t take clients.",
    },
  ];
  return places.filter(({ count }) => count > 0).map(({ role, count, title, detail }) => (
    <li key={role} className="border-0! py-1.5">
      <Link
        href={invitePath(organizationId, role)}
        className="-mx-2 flex items-start gap-3 rounded-lg border border-dashed border-foreground/25 px-2 py-3 transition-colors hover:border-primary/60 hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span aria-hidden className="flex shrink-0 -space-x-7">
          {Array.from({ length: count }, (_, index) => (
            <span key={index} className="grid size-10 place-items-center rounded-full border border-dashed border-foreground/35 bg-card text-muted-foreground">
              {index === count - 1 && <UserPlus className="size-4" />}
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1 space-y-1 text-sm text-muted-foreground">
          <span className="block text-base font-semibold text-foreground">{title}</span>
          <span className="block">{detail}</span>
        </span>
        <span className="text-sm leading-6 font-semibold text-primary">Invite</span>
      </Link>
    </li>
  ));
}
