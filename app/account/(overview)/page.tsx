import { requireUser } from "@/lib/auth";
import { getBillingAccount } from "@/lib/billing";
import { getMyHandovers, getMyInvitations, getMyMemberships, getTeamPlan } from "@/lib/organizations";
import { mySalonAccount } from "@/lib/salon/access";
import { createPageMetadata } from "@/lib/seo";
import { AccountCards } from "./account-cards";

export const metadata = createPageMetadata({
  title: "Account",
  description: "Your Quantum Beauty Group account, your salons and your BlendIQ plan.",
  path: "/account",
  noIndex: true,
});

export default async function UserAccountPage() {
  const user = await requireUser("/account");
  const [memberships, invitations, handovers, billing, salon] = await Promise.all([
    getMyMemberships(),
    getMyInvitations().catch((error) => {
      console.error("Unable to load the account’s invitations.", error);
      return null;
    }),
    // They come with the invitations, which say so when they can't load.
    getMyHandovers().then((offers) => Promise.all(offers.map(async (offer) => ({
      ...offer, plan: offer.needs_card ? await getTeamPlan(offer.organization_id) : null,
    })))).catch(() => []),
    getBillingAccount().catch((error) => {
      console.error("Unable to load the account’s billing.", error);
      return null;
    }),
    mySalonAccount(user.id).catch((error) => {
      console.error("Unable to load the account’s salon access.", error);
      return null;
    }),
  ]);
  return <AccountCards {...{ memberships, invitations, handovers, billing, salon }} />;
}
