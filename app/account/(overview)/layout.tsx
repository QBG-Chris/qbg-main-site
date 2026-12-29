import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { getDisplayName, requireUser } from "@/lib/auth";

export default async function AccountOverviewLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");
  return (
    <>
      <PageHeader eyebrow="Quantum Beauty Group" title="Account">
        <p className="mt-2 wrap-anywhere text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{getDisplayName(user)}</span>
          {user.email && (
            <span className="block text-sm sm:inline sm:before:content-['_·_']">{user.email}</span>
          )}
        </p>
      </PageHeader>
      {children}
    </>
  );
}
