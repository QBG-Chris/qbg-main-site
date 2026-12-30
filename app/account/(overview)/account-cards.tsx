import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { getBillingAccount } from "@/lib/billing";
import { managesPeople, roleLabel } from "@/lib/organization-roles";
import { organizationPath, type MyInvitation, type OrganizationMembership } from "@/lib/organizations";
import { describeGiven } from "@/lib/plan";
import { PORTAL_PATH, type SalonAccount } from "@/lib/salon/access";
import { sectionPath } from "@/lib/salon-sections";
import { formatRole } from "@/lib/utils";
import { HandoverCard, type OfferedSalon } from "./handover-card";
import { InvitationList } from "./invitation-list";

type Billing = Awaited<ReturnType<typeof getBillingAccount>>;

/** A whole row that opens something. */
function RowLink({ href, title, detail, badge }: { href: string; title: string; detail: string; badge: string }) {
  return (
    <li>
      <Link href={href} className="group flex min-h-16 items-center gap-3 rounded-lg py-3 focus-visible:outline-2 focus-visible:outline-ring">
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="block font-semibold group-hover:text-primary">{title}</span>
          <span className="block text-sm text-muted-foreground">{detail}</span>
        </span>
        <Badge variant="secondary">{badge}</Badge>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function planSummary(billing: Billing | undefined) {
  if (billing === undefined) return <Skeleton className="w-64" />;
  if (!billing) return "Temporarily unavailable. Please try again later.";
  if (billing.paidBy) return `${billing.paidBy.name} covers your BlendIQ, with everything in Pro.`;
  if (billing.given) return describeGiven(billing.given);
  // Someone who only looked at checkout has a customer, and no subscription.
  return billing.subscriptionId ? "Change your plan or card, and see your invoices." : "You’re on BlendIQ Free.";
}

/** What needs an answer comes first, then the way into each place this person belongs to. */
export function AccountCards({ salon, memberships, invitations, handovers = [], billing }: {
  salon: SalonAccount | null;
  memberships: OrganizationMembership[];
  /** Null when they could not be loaded. */
  invitations: MyInvitation[] | null;
  /** Salons that their owners want this person to take over. */
  handovers?: OfferedSalon[];
  /** Undefined while loading. Null when billing could not be reached. */
  billing?: Billing;
}) {
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      {invitations
        ? <InvitationList invitations={invitations} />
        : <p role="alert">We couldn’t check for invitations. Refresh to try again.</p>}
      {handovers.map((offer) => <HandoverCard key={offer.organization_id} offer={offer} />)}

      <DashboardSection id="salons" title="Your salons">
        {memberships.length > 0 || salon ? (
          <ul className="-my-3 divide-y divide-border">
            {memberships.map(({ memberId, organizationId, organizationName, role }) => {
              const manages = managesPeople(role);
              return (
                <RowLink
                  key={memberId} href={manages ? sectionPath(organizationId, "overview") : organizationPath(organizationId)}
                  title={organizationName} detail={manages ? "Run the salon" : "Your place on the team"} badge={roleLabel(role)}
                />
              );
            })}
            {salon && (
              <RowLink
                href={PORTAL_PATH} title="Salon portal"
                detail={salon.role === "booth_renter" ? "Your contract and booth rent" : "Your salon profile"} badge={formatRole(salon.role)}
              />
            )}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">None yet. A salon shows up here once you accept its invitation or create your own.</p>
        )}
        <Button asChild variant="outline" className="mt-5">
          <Link href="/account/organizations/new"><Plus data-icon="inline-start" /> Create a salon</Link>
        </Button>
      </DashboardSection>

      <DashboardSection id="plan" title="Your BlendIQ plan">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="min-w-0 text-sm">{planSummary(billing)}</p>
          <Button asChild variant="outline"><Link href="/account/billing">Open your plan</Link></Button>
        </div>
      </DashboardSection>
    </div>
  );
}
