import type { Metadata } from "next";
import Link from "next/link";
import { InvitationCard } from "@/app/account/(overview)/invitation-list";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getMyInvitations, invitationPath } from "@/lib/organizations";
import { UseAnotherAddress } from "./use-another-address";

export const metadata: Metadata = { title: "Your invitation" };

/** Where an invitation's email leads. It only shows to the address that was invited. */
export default async function InvitationPage({ params }: { params: Promise<{ invitationId: string }> }) {
  const { invitationId } = await params;
  const user = await requireUser(invitationPath(invitationId));
  const invitations = await getMyInvitations().catch((error) => {
    console.error("Unable to load an invitation.", error);
    return null;
  });
  if (!invitations) return <p role="alert">We couldn’t load your invitation. Refresh to try again.</p>;
  const invitation = invitations.find(({ invitation_id: id }) => id === invitationId);
  if (invitation) return <InvitationCard invitation={invitation} leaves />;
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5 text-sm sm:p-6">
      <h2 className="text-lg font-semibold">This invitation isn’t for the address you’re signed in with</h2>
      <p className="wrap-anywhere">
        You’re signed in as <strong>{user.email}</strong>. An invitation only opens for the address it was emailed to, so sign in
        with that one, or create an account with it.
      </p>
      <p className="text-muted-foreground">
        If this is the right address, the invitation has been answered, was withdrawn or has run out after 14 days. Ask the salon to send it again.
      </p>
      <div className="flex flex-wrap gap-3">
        <UseAnotherAddress returnTo={invitationPath(invitationId)} />
        <Button asChild variant="outline"><Link href="/account">Go to your account</Link></Button>
      </div>
    </section>
  );
}
