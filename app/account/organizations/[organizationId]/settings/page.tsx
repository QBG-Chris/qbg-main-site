import type { Metadata } from "next";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor, Field, selectClass } from "@/components/business-dashboard/record-fields";
import { LogoForm } from "@/components/team-workspace/logo-form";
import { ScrollToSection } from "@/components/team-workspace/scroll-to-section";
import { Toggle, Unavailable } from "@/components/team-workspace/workspace-ui";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { requireSection } from "@/lib/organizations";
import { TIME_ZONES, WEEKDAY_ORDER, WEEKDAYS, type SalonDetails } from "@/lib/salon-data";
import { readTeam } from "@/lib/team-functions";
import { closeSalon, saveDetails } from "../../salon-actions";

export const metadata: Metadata = { title: "Settings" };

// The same choices as in the app.
const NOTICE = [1, 2, 4, 12, 24, 48, 72, 168];
const AHEAD = [7, 14, 30, 60, 90, 180, 365];
const CANCEL = [2, 4, 12, 24, 48, 72];
const hoursLabel = (hours: number) =>
  hours % 168 === 0 && hours ? (hours === 168 ? "1 week" : `${hours / 168} weeks`)
    : hours >= 48 && hours % 24 === 0 ? `${hours / 24} days` : hours === 1 ? "1 hour" : `${hours} hours`;
const daysLabel = (days: number) => (days === 365 ? "1 year" : days % 7 === 0 && days < 30 ? (days === 7 ? "1 week" : `${days / 7} weeks`) : `${days} days`);

/** A limit from a list, or none. One that was saved outside the list stays in it. */
function LimitField({ name, label, value, options, format, none }: {
  name: string; label: string; value?: number | null; options: number[]; format: (value: number) => string; none: string;
}) {
  const choices = value == null || options.includes(value) ? options : [...options, value].sort((a, b) => a - b);
  return (
    <Field label={label}>
      <select name={name} defaultValue={value ?? ""} className={selectClass}>
        <option value="">{none}</option>
        {choices.map((choice) => <option key={choice} value={choice}>{format(choice)}</option>)}
      </select>
    </Field>
  );
}

export default async function SettingsPage({ params, searchParams }: {
  params: Promise<{ organizationId: string }>; searchParams: Promise<{ new?: string }>;
}) {
  const [{ organizationId }, query] = await Promise.all([params, searchParams]);
  const { user, place } = await requireSection(organizationId, "settings");
  const loaded = await readTeam<SalonDetails>("salon_details", { p_organization_id: organizationId })
    .catch((error) => (console.error("Unable to load a salon’s settings.", error), null));
  if (!loaded?.data) return <Unavailable refusal={loaded?.refusal} organizationId={organizationId} />;
  const details = loaded.data;
  const save = (part: Parameters<typeof saveDetails>[1]) => saveDetails.bind(null, organizationId, part);
  const zones: string[] = details.time_zone && !(TIME_ZONES as readonly string[]).includes(details.time_zone)
    ? [...TIME_ZONES, details.time_zone] : [...TIME_ZONES];
  const logo = details.logo_path
    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/BookingProfiles/${details.logo_path.split("/").map(encodeURIComponent).join("/")}`
    : null;
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      <ScrollToSection />
      {query.new !== undefined && (
        <p role="status" className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm font-medium">
          {details.name} is ready. Fill in what you can now. Everything here can be changed later.
        </p>
      )}
      <DashboardSection id="business" title="Business information">
        <ActionForm action={save("business")} submitLabel="Save">
          <input type="hidden" name="was_name" value={details.name ?? ""} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Salon name"><Input name="name" maxLength={120} defaultValue={details.name ?? ""} required /></Field>
            <Field label="Phone"><Input name="phone" type="tel" maxLength={40} defaultValue={details.phone ?? ""} /></Field>
            <Field label="Email"><Input name="email" type="email" maxLength={254} defaultValue={details.email ?? ""} /></Field>
            <Field label="Website"><Input name="website" maxLength={300} defaultValue={details.website ?? ""} /></Field>
          </div>
        </ActionForm>
      </DashboardSection>
      <DashboardSection id="location" title="Location">
        <ActionForm action={save("location")} submitLabel="Save">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Street address"><Input name="address" maxLength={200} defaultValue={details.address ?? ""} /></Field>
            <Field label="City"><Input name="city" maxLength={100} defaultValue={details.city ?? ""} /></Field>
            <Field label="State"><Input name="region" maxLength={100} defaultValue={details.region ?? ""} /></Field>
            <Field label="ZIP code"><Input name="postal_code" maxLength={20} defaultValue={details.postal_code ?? ""} /></Field>
            <Field label="Time zone">
              <select name="time_zone" defaultValue={details.time_zone ?? ""} className={selectClass}>
                <option value="">Not set</option>
                {zones.map((zone) => <option key={zone} value={zone}>{zone.split("/").at(-1)!.replace(/_/g, " ")}</option>)}
              </select>
            </Field>
          </div>
        </ActionForm>
      </DashboardSection>
      <DashboardSection id="branding" title="Branding" description="How the salon looks to your team.">
        <div className="space-y-6">
          <LogoForm organizationId={organizationId} userId={user.id} url={logo} />
          <ActionForm action={save("branding")} submitLabel="Save color">
            <Toggle name="has_color" label="Use a brand color" defaultChecked={Boolean(details.brand_color)} />
            <Field label="Brand color"><Input name="brand_color" type="color" defaultValue={details.brand_color ?? "#7c3aed"} className="w-24 p-1.5" /></Field>
          </ActionForm>
        </div>
      </DashboardSection>
      <DashboardSection id="hours" title="Business hours" description="People who join on commission without booking hours of their own start with these.">
        <ActionForm action={save("hours")} submitLabel="Save hours">
          <ul className="space-y-3">
            {WEEKDAY_ORDER.map((index) => {
              const open = details.hours.find(({ day }) => day === index);
              return (
                <li key={index} className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="w-36"><Toggle name={`open_${index}`} label={WEEKDAYS[index]} defaultChecked={Boolean(open)} /></div>
                  <Input type="time" name={`opens_${index}`} defaultValue={open?.opens.slice(0, 5) ?? "09:00"} aria-label={`${WEEKDAYS[index]} opens`} className="w-32" />
                  <span aria-hidden>–</span>
                  <Input type="time" name={`closes_${index}`} defaultValue={open?.closes.slice(0, 5) ?? "17:00"} aria-label={`${WEEKDAYS[index]} closes`} className="w-32" />
                </li>
              );
            })}
          </ul>
        </ActionForm>
      </DashboardSection>
      <DashboardSection id="policies" title="Booking policies" description="The first two apply to the booking pages of people on commission, who can’t choose others.">
        <ActionForm action={save("policies")} submitLabel="Save policies">
          <div className="grid gap-4 sm:grid-cols-3">
            <LimitField name="min_notice_hours" label="Minimum notice" value={details.min_notice_hours} options={NOTICE} format={hoursLabel} none="Up to each stylist" />
            <LimitField name="max_days_ahead" label="Furthest ahead" value={details.max_days_ahead} options={AHEAD} format={daysLabel} none="Up to each stylist" />
            <LimitField name="cancellation_hours" label="Clients can cancel up to" value={details.cancellation_hours} options={CANCEL} format={(hours) => `${hoursLabel(hours)} before`} none="Not set" />
          </div>
          <Field label="Policies in your own words (optional)">
            <Textarea name="policy_text" rows={4} maxLength={2000} placeholder="Late arrivals, deposits, children, refunds…" defaultValue={details.policy_text ?? ""} />
          </Field>
          <p className="text-sm text-muted-foreground">Your team can read the cancellation notice and policies. Clients don’t see them yet, and BlendIQ doesn’t charge anyone for canceling.</p>
        </ActionForm>
      </DashboardSection>
      <DashboardSection id="integrations" title="Integrations">
        <p className="text-sm">Square and Stripe accounts for payments the salon collects are linked in the BlendIQ app, under Settings in the salon’s workspace.</p>
      </DashboardSection>
      {place.role === "owner" && (
        <DashboardSection id="close" title="Close the salon">
          <Editor label="Close the salon">
            <ActionForm action={closeSalon.bind(null, organizationId)} submitLabel="Close the salon" variant="destructive">
              <p className="text-sm text-muted-foreground">
                This ends the team for everyone and can’t be undone. The salon’s client records, services, stock and settings are
                deleted. Everyone keeps their own clients, appointments and sales. Stop the salon’s billing first.
              </p>
              <Toggle name="sure" label={`Close ${details.name ?? "the salon"} for good`} />
            </ActionForm>
          </Editor>
        </DashboardSection>
      )}
    </div>
  );
}
