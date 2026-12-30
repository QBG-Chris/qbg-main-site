import Link from "next/link";
import { Field, selectClass } from "@/components/business-dashboard/record-fields";
import { Input } from "@/components/ui/input";
import type { SalonLocation } from "@/lib/salon/access";

/** Someone's name and phone number, as the salon writes them down. */
export function PersonFields({ first, last, phone }: { first?: string; last?: string; phone?: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="First name"><Input name="first_name" maxLength={60} defaultValue={first} autoComplete="off" required /></Field>
      <Field label="Last name"><Input name="last_name" maxLength={60} defaultValue={last} autoComplete="off" required /></Field>
      {phone && <Field label="Phone (optional)"><Input name="phone" type="tel" maxLength={40} autoComplete="off" /></Field>}
    </div>
  );
}

/** Where someone rents their booth. It can't change later, as their contracts and rent belong to it. */
export function SalonField({ locations, locationId }: { locations: SalonLocation[]; locationId?: string }) {
  return (
    <>
      <Field label="Salon">
        <select name="location_id" required defaultValue={locationId ?? locations[0]?.id ?? ""} className={selectClass}>
          {!locations.length && <option value="">No salon locations</option>}
          {locations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </Field>
      {!locations.length && (
        <p className="text-sm text-muted-foreground">
          The owner adds a salon under <Link href="/account/dashboard/locations" className="underline">Locations</Link> first.
        </p>
      )}
    </>
  );
}
