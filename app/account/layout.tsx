import { Suspense } from "react";
import type { Metadata } from "next";
import type { User } from "@supabase/supabase-js";
import { AccountMenu, AccountMenuSkeleton } from "@/components/navigation/sidebar/account-menu";
import { getAccountMenu } from "@/lib/account-menu";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

async function Menu({ user }: { user: User }) {
  return <AccountMenu groups={await getAccountMenu(user)} />;
}

/**
 * The side menu that every signed-in account page shares. Pages someone uses before they can
 * sign in are in app/(account-access) instead, which keeps the same addresses without the menu.
 *
 * Pages in here pair a loading skeleton with a layout that checks access first. A skeleton
 * starts the response, after which it can't become a redirect or a 404, and it would show
 * the page's outline to someone who may not see it. Only the menu may load behind a boundary
 * here, because one around `children` would do the same. Layouts are not re-run on every
 * navigation, so each page and action still checks access itself.
 */
export default async function AccountLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  // The page's own layout knows its address, so it sends them to sign in and back.
  if (!user) return children;
  return (
    <div className="qbg-container min-h-[70vh] pt-7 pb-10 [--sticky-top:9.5rem] lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 lg:py-12 lg:[--sticky-top:5.5rem]">
      <Suspense fallback={<AccountMenuSkeleton />}><Menu user={user} /></Suspense>
      {/* Pages lay themselves out by the width that the menu leaves them. */}
      <main className="@container min-w-0">{children}</main>
    </div>
  );
}
