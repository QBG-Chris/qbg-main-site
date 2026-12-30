import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { Field } from "@/components/business-dashboard/record-fields";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { FREE_ACCOUNTS, monthlyPrice, seatPriceOf } from "@/lib/plan";
import { createSalon } from "../actions";

export const metadata: Metadata = { title: "Create a salon" };

export default async function NewSalonPage() {
  await requireUser("/account/organizations/new");
  return (
    <>
      <PageHeader eyebrow="Your salons" title="Create a salon" />
      <div className="mt-7 max-w-xl">
        <DashboardSection id="new" title="What’s it called?" description="Creating it is free. You can add its details, services and team next.">
          <ActionForm action={createSalon.bind(null, randomUUID())} submitLabel="Create salon">
            <Field label="Salon name"><Input name="name" maxLength={120} autoComplete="organization" required /></Field>
            <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              <li>
                BlendIQ Teams opens the salon’s pages. It’s {monthlyPrice("teams")} a month for you and 1 bookable team member, and{" "}
                {seatPriceOf("month")} for each one after that.
              </li>
              <li>Front desk, and managers who don’t take clients, are free. You can have up to {FREE_ACCOUNTS}.</li>
              <li>If you pay for Pro yourself, that ends once the salon has Teams, and we refund the time you haven’t used.</li>
              <li>
                Managers and assistants you add can see, book and change your own appointments from today on, and see the clients
                they’re with. Earlier ones stay private.
              </li>
            </ul>
          </ActionForm>
        </DashboardSection>
      </div>
    </>
  );
}
