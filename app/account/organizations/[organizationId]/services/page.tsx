import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { Scissors } from "lucide-react";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, EmptyState } from "@/components/business-dashboard/dashboard-ui";
import { Editor, Field } from "@/components/business-dashboard/record-fields";
import { dollars, Panel, Panels, Toggle, Unavailable } from "@/components/team-workspace/workspace-ui";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { managesPeople } from "@/lib/organization-roles";
import { requireSection } from "@/lib/organizations";
import { lengthOf, type SalonMenu, type SalonService } from "@/lib/salon-data";
import { readTeam } from "@/lib/team-functions";
import { deleteService, saveService } from "../../salon-actions";

export const metadata: Metadata = { title: "Services" };

function ServiceFields({ service, stylists }: { service?: SalonService; stylists: SalonMenu["stylists"] }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input name="name" maxLength={120} defaultValue={service?.name} required /></Field>
        <Field label="Category (optional)"><Input name="category" maxLength={80} placeholder="Color" defaultValue={service?.category ?? ""} /></Field>
        <Field label="Price (USD)"><Input name="price" inputMode="decimal" defaultValue={service?.price.toFixed(2)} required /></Field>
        <Field label="Length in minutes"><Input name="minutes" type="number" min={5} max={720} defaultValue={service?.minutes ?? 60} required /></Field>
      </div>
      <Field label="Description (optional)"><Textarea name="description" rows={2} maxLength={1000} defaultValue={service?.description ?? ""} className="min-h-20" /></Field>
      <Toggle name="price_is_from" label="Show as “from” this price" defaultChecked={service?.price_is_from} />
      <Toggle name="is_active" label="Clients can book it" defaultChecked={service?.is_active ?? true} />
      <Toggle name="for_everyone" label="Everyone offers it" detail="Also people who join later. Turn this off to choose who does." defaultChecked={service?.for_everyone ?? true} />
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Who offers it, when it isn’t everyone</legend>
        {stylists.length ? stylists.map(({ user_id, name }) => (
          <label key={user_id} className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" name="people" value={user_id} defaultChecked={service?.people.includes(user_id)} className="size-4 accent-primary" />
            {name}
          </label>
        )) : <p className="text-sm text-muted-foreground">Nobody takes clients for the salon yet. Invite someone on commission first.</p>}
      </fieldset>
    </div>
  );
}

function whoOffers({ is_active, for_everyone, people }: SalonService, stylists: SalonMenu["stylists"]) {
  if (!is_active) return "Hidden from clients";
  if (!stylists.length) return "Nobody offers it yet";
  if (for_everyone) return "Everyone";
  return stylists.filter(({ user_id }) => people.includes(user_id)).map(({ name }) => name).join(", ") || "Nobody offers it";
}

export default async function ServicesPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const { place } = await requireSection(organizationId, "services");
  const loaded = await readTeam<SalonMenu>("salon_services", { p_organization_id: organizationId })
    .catch((error) => (console.error("Unable to load a salon’s services.", error), null));
  if (!loaded?.data) return <Unavailable refusal={loaded?.refusal} organizationId={organizationId} />;
  const { services, stylists } = loaded.data;
  const canEdit = managesPeople(place.role);
  const categories = [...new Set(services.map(({ category }) => category))];
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      {canEdit && (
        <Editor label="Add a service">
          <ActionForm action={saveService.bind(null, organizationId, randomUUID())} submitLabel="Add service" resetOnSuccess>
            <ServiceFields stylists={stylists} />
          </ActionForm>
        </Editor>
      )}
      {services.length === 0 && (
        <EmptyState Icon={Scissors} title="No services yet">
          {canEdit ? "Services you add here go on the booking page of everyone who takes clients for the salon." : "The owner and managers add them."}
        </EmptyState>
      )}
      {categories.map((category) => (
        <DashboardSection key={category ?? ""} id={`category-${categories.indexOf(category)}`} title={category ?? (categories.length > 1 ? "Other" : "Menu")}>
          <ul className="divide-y divide-border">
            {services.filter((service) => service.category === category).map((service) => (
              <li key={service.service_id} className="space-y-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 wrap-anywhere">
                    <h3 className="font-semibold">{service.name}</h3>
                    <p className="text-sm text-muted-foreground">{lengthOf(service.minutes)} · {whoOffers(service, stylists)}</p>
                    {service.description && <p className="mt-1 text-sm">{service.description}</p>}
                  </div>
                  <p className="font-semibold tabular-nums">{service.price_is_from && "from "}{dollars(service.price)}</p>
                </div>
                {canEdit && (
                  <Panels>
                    <Panel group={service.service_id} label={<>Edit<span className="sr-only"> {service.name}</span></>}>
                      <ActionForm action={saveService.bind(null, organizationId, service.service_id)} submitLabel="Save">
                        <ServiceFields service={service} stylists={stylists} />
                      </ActionForm>
                    </Panel>
                    <Panel group={service.service_id} label={<>Delete<span className="sr-only"> {service.name}</span></>}>
                      <ActionForm action={deleteService.bind(null, organizationId, service.service_id)} submitLabel="Delete service" variant="destructive">
                        <p className="text-sm text-muted-foreground">It comes off the menu, and off the booking page of everyone who offers it. Visits that are booked stay.</p>
                      </ActionForm>
                    </Panel>
                  </Panels>
                )}
              </li>
            ))}
          </ul>
        </DashboardSection>
      ))}
      <p className="text-sm text-muted-foreground">People on commission offer these at the salon’s prices. Booth renters set their own.</p>
    </div>
  );
}
