import type { Metadata } from "next";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { Field } from "@/components/business-dashboard/record-fields";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { createSalon } from "../actions";

export const metadata: Metadata = { title: "Create a salon" };

export default async function NewSalonPage() {
  await requireUser("/account/organizations/new");
  return (
    <>
      <PageHeader eyebrow="Your salons" title="Create a salon" />
      <div className="mt-7 max-w-xl">
        <DashboardSection id="new" title="What’s it called?" description="You can add its details, services and team next.">
          <ActionForm action={createSalon.bind(null, randomUUID())} submitLabel="Create salon">
            <Field label="Salon name"><Input name="name" maxLength={120} autoComplete="organization" required /></Field>
            <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              <li>
                You need BlendIQ Pro to own a salon.{" "}
                <Link href="/blend-iq/go-pro?plan=pro" className="font-medium text-primary hover:underline">See Pro</Link>
              </li>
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
