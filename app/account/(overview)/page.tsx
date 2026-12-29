import { requireUser } from "@/lib/auth";
import { getBillingAccount } from "@/lib/billing";
import { getMyInvitations, getMyMemberships } from "@/lib/organizations";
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
  const [memberships, invitations, billing, salon] = await Promise.all([
    getMyMemberships(),
    getMyInvitations().catch((error) => {
      console.error("Unable to load the account’s invitations.", error);
      return null;
    }),
    getBillingAccount().catch((error) => {
      console.error("Unable to load the account’s billing.", error);
      return null;
    }),
    mySalonAccount(user.id).catch((error) => {
      console.error("Unable to load the account’s salon access.", error);
      return null;
    }),
  ]);
  return <AccountCards {...{ memberships, invitations, billing, salon }} />;
}
