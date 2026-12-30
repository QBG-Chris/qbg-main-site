"use client";

import { useOptimistic } from "react";
import Link from "next/link";
import { editRenter } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { BoothFields, Editor } from "@/components/business-dashboard/record-fields";
import type { BoothRenter } from "@/lib/booth-rentals";
import type { SalonLocation } from "@/lib/salon/access";
import type { BoothRecord } from "@/lib/team-people";
import { formatRole, formText } from "@/lib/utils";

/** Where someone rents, and what the owner notes about it. An edit shows right away and is undone if it can't be saved. */
export function BoothDetails({ booth: saved, phone: savedPhone, name, location }: {
  booth: BoothRecord; phone: string | null; location?: SalonLocation;
  /** Set for someone whose name the salon keeps, because they aren't on BlendIQ. */
  name?: { first: string; last: string };
}) {
  const [{ booth, phone }, show] = useOptimistic({ booth: saved, phone: savedPhone });
  return (
    <div className="space-y-4">
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div className="min-w-0 wrap-anywhere">
          <dt className="text-muted-foreground">Salon</dt>
          <dd className="mt-0.5 font-medium">
            {location ? <Link href={`/account/dashboard/locations/${location.id}`} className="text-primary hover:underline">{location.name}</Link> : "Unknown"}
          </dd>
        </div>
        <div className="min-w-0 wrap-anywhere">
          <dt className="text-muted-foreground">Booth or station</dt>
          <dd className="mt-0.5 font-medium">{booth.booth || "Unassigned"}</dd>
        </div>
        <div className="min-w-0 wrap-anywhere">
          <dt className="text-muted-foreground">Phone</dt>
          <dd className="mt-0.5 font-medium">{phone || "Not on file"}</dd>
        </div>
        <div>
          <dt className="mb-1 text-muted-foreground">Status</dt>
          <dd><RecordStatus status={formatRole(booth.status)} /></dd>
        </div>
      </dl>
      {booth.notes && <p className="wrap-anywhere whitespace-pre-wrap text-sm text-muted-foreground">{booth.notes}</p>}
      <Editor label="Edit booth details">
        <ActionForm
          action={editRenter.bind(null, saved.location_id, saved.id)} submitLabel="Save details"
          onOptimistic={(form) => show({
            phone: formText(form, "phone"),
            booth: { ...saved, booth: formText(form, "booth"), status: form.get("status") as BoothRenter["status"], notes: formText(form, "notes") },
          })}
        >
          <BoothFields booth={saved} phone={savedPhone} name={name} />
        </ActionForm>
      </Editor>
    </div>
  );
}
