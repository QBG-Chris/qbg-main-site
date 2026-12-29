import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { requireUser } from "@/lib/auth";
import { invitationPath } from "@/lib/organizations";

export default async function InvitationLayout({ children, params }: {
  children: React.ReactNode; params: Promise<{ invitationId: string }>;
}) {
  await requireUser(invitationPath((await params).invitationId));
  return (
    <>
      <PageHeader eyebrow="Your account" title="Your invitation" />
      <div className="mt-7 max-w-3xl space-y-6">{children}</div>
    </>
  );
}
