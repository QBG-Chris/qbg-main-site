import type { ReactNode } from "react";
import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { Editor, Field, selectClass } from "@/components/business-dashboard/record-fields";
import { LogoForm } from "@/components/team-workspace/logo-form";
import { ScrollToSection } from "@/components/team-workspace/scroll-to-section";
import { Toggle, Unavailable } from "@/components/team-workspace/workspace-ui";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { requireSection } from "@/lib/organizations";
import { TIME_ZONES, WEEKDAY_ORDER, WEEKDAYS, type SalonDetails, type SalonHours } from "@/lib/salon-data";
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

const list = (parts: (string | null | undefined | false)[], separator = " · ") => parts.filter(Boolean).join(separator);

/** "Mon, Tue, Fri", or how many days when that's shorter. */
function openDays(hours: SalonHours[]) {
  const days = WEEKDAY_ORDER.filter((index) => hours.some(({ day }) => day === index));
  if (days.length > 3) return days.length === 7 ? "Open every day" : `Open ${days.length} days a week`;
  return days.map((index) => WEEKDAYS[index]).join(", ");
}

/** "2 days’ notice" and "1 hour’s notice" */
const noticeLabel = (hours: number) => `${hoursLabel(hours)}${hoursLabel(hours).startsWith("1 ") ? "’s" : "’"} notice`;

const policies = ({ min_notice_hours: notice, max_days_ahead: ahead, cancellation_hours: cancel, policy_text: text }: SalonDetails) => list([
  notice != null && noticeLabel(notice),
  ahead != null && `Up to ${daysLabel(ahead)} ahead`,
  cancel != null && `Cancel up to ${hoursLabel(cancel)} before`,
  text && "Your own wording",
]);

/** One thing to set, folded up to its name and what it's set to now. */
function Setting({ id, title, value, about, open, children }: {
  id: string; title: string; value: string; about?: string; open?: boolean; children: ReactNode;
}) {
  return (
    <details id={id} open={open} className="group scroll-mt-24">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 px-4 py-3.5 hover:bg-muted/50 focus-visible:-outline-offset-2 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-muted-foreground">{value || "Not set yet"}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-4 px-4 pt-1 pb-6 sm:px-6">
        {about && <p className="text-sm text-muted-foreground">{about}</p>}
        {children}
      </div>
    </details>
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
  const isNew = query.new !== undefined;
  const save = (part: Parameters<typeof saveDetails>[1]) => saveDetails.bind(null, organizationId, part);
  const zones: string[] = details.time_zone && !(TIME_ZONES as readonly string[]).includes(details.time_zone)
    ? [...TIME_ZONES, details.time_zone] : [...TIME_ZONES];
  const logo = details.logo_path
    ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/BookingProfiles/${details.logo_path.split("/").map(encodeURIComponent).join("/")}`
    : null;
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      <ScrollToSection />
      {isNew && (
        <p role="status" className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm font-medium">
          {details.name} is ready. Fill in what you can now. Everything here can be changed later.
        </p>
      )}
      <Card className="gap-0 divide-y divide-border border border-border py-0 ring-0">
        <Setting id="business" title="Business information" value={list([details.phone, details.email, details.website])} open={isNew}>
          <ActionForm action={save("business")} submitLabel="Save">
            <input type="hidden" name="was_name" value={details.name ?? ""} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Salon name"><Input name="name" maxLength={120} defaultValue={details.name ?? ""} required /></Field>
              <Field label="Phone"><Input name="phone" type="tel" maxLength={40} defaultValue={details.phone ?? ""} /></Field>
              <Field label="Email"><Input name="email" type="email" maxLength={254} defaultValue={details.email ?? ""} /></Field>
              <Field label="Website"><Input name="website" maxLength={300} defaultValue={details.website ?? ""} /></Field>
            </div>
          </ActionForm>
        </Setting>
        <Setting id="location" title="Location" value={list([details.address, details.city, details.region], ", ")}>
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
        </Setting>
        <Setting id="branding" title="Branding" value={list([logo && "Logo", details.brand_color && "Brand color"])} about="How the salon looks to your team.">
          <div className="space-y-6">
            <LogoForm organizationId={organizationId} userId={user.id} url={logo} />
            <ActionForm action={save("branding")} submitLabel="Save color">
              <Toggle name="has_color" label="Use a brand color" defaultChecked={Boolean(details.brand_color)} />
              <Field label="Brand color"><Input name="brand_color" type="color" defaultValue={details.brand_color ?? "#7c3aed"} className="w-24 p-1.5" /></Field>
            </ActionForm>
          </div>
        </Setting>
        <Setting id="hours" title="Business hours" value={openDays(details.hours)} about="People who join on commission without booking hours of their own start with these.">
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
        </Setting>
        <Setting id="policies" title="Booking policies" value={policies(details)} about="The first two apply to the booking pages of people on commission, who can’t choose others.">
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
        </Setting>
        <Setting id="integrations" title="Integrations" value="Square and Stripe, linked in the BlendIQ app">
          <p className="text-sm">Square and Stripe accounts for payments the salon collects are linked in the BlendIQ app, under Settings in the salon’s workspace.</p>
        </Setting>
      </Card>
      {place.role === "owner" && (
        <Editor label="Close the salon">
          <ActionForm action={closeSalon.bind(null, organizationId)} submitLabel="Close the salon" redirected="The salon is closed." variant="destructive">
            <p className="text-sm text-muted-foreground">
              This ends the team for everyone and can’t be undone. The salon’s client records, services, stock and settings are
              deleted. Everyone keeps their own clients, appointments and sales. Stop the salon’s billing first.
            </p>
            <Toggle name="sure" label={`Close ${details.name ?? "the salon"} for good`} />
          </ActionForm>
        </Editor>
      )}
    </div>
  );
}
