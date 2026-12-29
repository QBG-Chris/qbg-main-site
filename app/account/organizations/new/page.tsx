import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { Field } from "@/components/business-dashboard/record-fields";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { formatCents, teamCents } from "@/lib/plan";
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
                Everyone on a salon’s team has BlendIQ Pro, and the salon can pay for all of it, yours included. That’s{" "}
                {formatCents(teamCents(1, "month"))} a month for you, and less for each person the more you add.
              </li>
              <li>If you have Pro already, you keep it as it is, and can have the salon pay for it whenever you like.</li>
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
