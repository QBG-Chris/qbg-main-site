"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Field } from "@/components/business-dashboard/record-fields";
import { PersonFields, SalonField } from "@/components/team-workspace/rental-fields";
import { Choices, TermsFields, type SalonCost } from "@/components/team-workspace/terms-fields";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MOST_INVITES, parseEmails } from "@/lib/invite-emails";
import type { SalonLocation } from "@/lib/salon/access";
import { passwordGuidance } from "@/lib/salon/password";
import { STANDARD_TERMS, type TermRole } from "@/lib/team-terms";

const ON_BLENDIQ = {
  yes: { label: "BlendIQ and booth rent", detail: "They join the team on BlendIQ, and sign their contract and pay rent in the salon portal." },
  no: { label: "Booth rent only", detail: "They sign their contract and pay rent in the salon portal, and don’t need BlendIQ. You can invite them to it later." },
};
const METHODS = {
  email: {
    label: "Email them a link",
    detail: "They choose their own password. A booth renter’s link works once, within 24 hours. A BlendIQ invitation is open for 14 days, and can be accepted in the app too.",
  },
  password: { label: "Set a password", detail: "They can sign in right away with the password you give them. They still accept joining BlendIQ themselves." },
};
const options = <T extends string>(choices: Record<T, unknown>) => Object.keys(choices) as T[];

/** For a salon that also rents out booths and makes logins on this site. */
export type RentingSalon = {
  locations: SalonLocation[];
  /** Where to start from, when the form was opened to add a renter there. */
  locationId?: string;
  startsRenting?: boolean;
  /** Without Teams, the salon can still add people who only rent a booth. */
  onlyRents?: boolean;
};

/** Who to add, and the terms they're all offered. The cost is for everyone in the list. */
export function InviteFields({ roles, cost, salon, role = STANDARD_TERMS.role }: {
  roles: readonly TermRole[]; cost: SalonCost; salon?: RentingSalon;
  /** The role to start from. */
  role?: TermRole;
}) {
  const start = {
    people: 1, rents: Boolean(salon?.startsRenting || salon?.onlyRents), joins: (salon?.onlyRents ? "no" : "yes") as keyof typeof ON_BLENDIQ,
    method: "email" as keyof typeof METHODS, round: 0,
  };
  const [{ people, rents, joins, method, round }, set] = useState(start);
  const change = (next: Partial<typeof start>) => set((now) => ({ ...now, ...next }));
  const emails = useRef<HTMLTextAreaElement>(null);
  const hint = useId();
  const setsPassword = Boolean(salon) && method === "password";
  const onlyOne = Boolean(salon) && (rents || setsPassword);

  // The form empties itself once everyone is invited. What was chosen starts over with it.
  useEffect(() => {
    const form = emails.current?.form;
    const startOver = () => set((now) => ({ ...now, people: 1, method: "email", round: now.round + 1 }));
    form?.addEventListener("reset", startOver);
    return () => form?.removeEventListener("reset", startOver);
  }, []);

  return (
    <>
      <div className="space-y-1.5 text-sm">
        <label className="block space-y-1.5 font-medium">
          <span className="block">Email</span>
          <Textarea
            ref={emails} name="emails" rows={onlyOne ? 1 : 2} className="min-h-11" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false}
            required aria-describedby={hint} onChange={(event) => change({ people: Math.max(1, parseEmails(event.target.value).length) })}
          />
        </label>
        <p id={hint} className="text-muted-foreground">
          {onlyOne ? (people > 1 ? "Add them one at a time." : "One person at a time.")
            : people > MOST_INVITES ? `That’s ${people} people. Invite up to ${MOST_INVITES} at a time.`
            : people > 1 ? `${people} people, all on the terms below.`
            : "To invite several people on the same terms, separate their addresses with commas or lines."}
        </p>
      </div>
      {salon?.onlyRents ? (
        <>
          <input type="hidden" name="employment_type" value="booth_renter" />
          <input type="hidden" name="on_blendiq" value="no" />
        </>
      ) : (
        <TermsFields
          roles={roles} cost={cost} adding={people} onlyRents={Boolean(salon) && rents && joins === "no"}
          initial={salon?.startsRenting ? { ...STANDARD_TERMS, employment_type: "booth_renter", billing: "individual" } : { ...STANDARD_TERMS, role }}
          onEmployment={(type) => change({ rents: type === "booth_renter" })}
        >
          {salon && rents && (
            <Choices
              name="on_blendiq" legend="What they’ll use" options={options(ON_BLENDIQ)} value={joins}
              label={(choice) => ON_BLENDIQ[choice].label} detail={ON_BLENDIQ[joins].detail} onChange={(choice) => change({ joins: choice })}
            />
          )}
        </TermsFields>
      )}
      {salon && onlyOne && (
        <div key={round} className="space-y-4">
          <PersonFields phone={rents} />
          {rents && <SalonField locations={salon.locations} locationId={salon.locationId} />}
        </div>
      )}
      {salon && (
        <Choices
          name="method" legend="How they sign in" options={options(METHODS)} value={method}
          label={(choice) => METHODS[choice].label} detail={METHODS[method].detail} onChange={(choice) => change({ method: choice })}
        />
      )}
      {setsPassword && (
        <div className="space-y-1.5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starting password"><Input type="password" name="password" autoComplete="new-password" minLength={8} required /></Field>
            <Field label="Confirm password"><Input type="password" name="confirm" autoComplete="new-password" required /></Field>
          </div>
          <p className="text-sm text-muted-foreground">{passwordGuidance}</p>
        </div>
      )}
    </>
  );
}
