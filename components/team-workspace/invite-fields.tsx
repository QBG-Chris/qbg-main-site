"use client";

import { useEffect, useId, useRef, useState } from "react";
import { TermsFields, type SalonCost } from "@/components/team-workspace/terms-fields";
import { Textarea } from "@/components/ui/textarea";
import { MOST_INVITES, parseEmails } from "@/lib/invite-emails";
import { STANDARD_TERMS, type TermRole } from "@/lib/team-terms";

/** Who to invite, and the terms they're all offered. The cost is for everyone in the list. */
export function InviteFields({ roles, cost }: { roles: readonly TermRole[]; cost: SalonCost }) {
  const [people, setPeople] = useState(1);
  const emails = useRef<HTMLTextAreaElement>(null);
  const hint = useId();

  // The form empties itself once everyone is invited.
  useEffect(() => {
    const form = emails.current?.form;
    const start = () => setPeople(1);
    form?.addEventListener("reset", start);
    return () => form?.removeEventListener("reset", start);
  }, []);

  return (
    <>
      <div className="space-y-1.5 text-sm">
        <label className="block space-y-1.5 font-medium">
          <span className="block">Email</span>
          <Textarea
            ref={emails} name="emails" rows={2} className="min-h-11" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false}
            required aria-describedby={hint} onChange={(event) => setPeople(Math.max(1, parseEmails(event.target.value).length))}
          />
        </label>
        <p id={hint} className="text-muted-foreground">
          {people > MOST_INVITES ? `That’s ${people} people. Invite up to ${MOST_INVITES} at a time.`
            : people > 1 ? `${people} people, all on the terms below.`
            : "To invite several people on the same terms, separate their addresses with commas or lines."}
        </p>
      </div>
      <TermsFields roles={roles} initial={STANDARD_TERMS} cost={cost} adding={people} />
    </>
  );
}
