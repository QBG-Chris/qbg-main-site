"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isDashboardId, isRentalDate, parseRentAmount, salonToday } from "@/lib/booth-rentals";
import type { FormResult } from "@/lib/form-result";
import { organizationPath } from "@/lib/organizations";
import {
  plainText, RENT_METHODS, templateProblem, TEXT_KINDS, TEXT_TEMPLATES, WEEKDAYS, type SalonDetails,
} from "@/lib/salon-data";
import { callTeam } from "@/lib/team-functions";
import { formText } from "@/lib/utils";

const SAVED = {
  business: "Business information saved.", location: "Location saved.", branding: "Brand color saved.", hours: "Business hours saved.",
  policies: "Booking policies saved.",
};

/**
 * Changes to a salon's workspace. The database checks the signed-in person's role in each of these
 * functions, and words what it refuses, so nothing here decides who may do what.
 */
async function change(
  organizationId: string, name: string, args: Record<string, unknown>, success: string,
): Promise<FormResult> {
  await requireUser(organizationPath(organizationId));
  if (!isDashboardId(organizationId)) return { error: "Choose a salon." };
  const { error } = await callTeam(name, { p_organization_id: organizationId, ...args });
  revalidatePath(organizationPath(organizationId), "layout");
  return error ? { error } : { success };
}

const checked = (form: FormData, name: string) => form.get(name) === "yes";

/** A number someone typed, such as "$1,200.50". Null when it's empty, undefined when it isn't one. */
function number(form: FormData, name: string, { min = 0, max = 99999, whole = false } = {}) {
  const text = formText(form, name).replace(/[$%,\s]/g, "");
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) && value >= min && value <= max && (!whole || Number.isInteger(value)) ? value : undefined;
}
const cents = (amount: number | null) => (amount === null ? null : Math.round(amount * 100));

/** A salon's rent and rates can start up to a year from today, either way. The database checks that. */
const day = (form: FormData, name: string) => {
  const value = formText(form, name);
  return isRentalDate(value) ? value : null;
};

// Settings ------------------------------------------------------------------

export async function saveDetails(
  organizationId: string, part: keyof typeof SAVED, _: FormResult, form: FormData,
): Promise<FormResult> {
  const text = (...names: string[]) => Object.fromEntries(names.map((name) => [name, formText(form, name)]));
  let changes: Record<string, unknown>;
  switch (part) {
    case "business": {
      const name = formText(form, "name");
      if (!name) return { error: "Enter the salon’s name." };
      if (name !== formText(form, "was_name")) {
        const renamed = await change(organizationId, "rename_team", { p_name: name }, "");
        if (renamed.error) return renamed;
      }
      changes = text("phone", "email", "website");
      break;
    }
    case "location":
      changes = text("address", "city", "region", "postal_code", "time_zone");
      break;
    case "branding":
      changes = { brand_color: checked(form, "has_color") ? formText(form, "brand_color") : null };
      break;
    case "hours": {
      const hours = WEEKDAYS.flatMap((_, index) => checked(form, `open_${index}`)
        ? [{ day: index, opens: formText(form, `opens_${index}`), closes: formText(form, `closes_${index}`) }] : []);
      const wrong = hours.find(({ opens, closes }) => !opens || !closes || closes <= opens);
      if (wrong) return { error: `${WEEKDAYS[wrong.day]} has to close after it opens.` };
      changes = { hours };
      break;
    }
    case "policies": {
      const limits = {
        min_notice_hours: number(form, "min_notice_hours", { max: 720, whole: true }),
        max_days_ahead: number(form, "max_days_ahead", { min: 1, max: 730, whole: true }),
        cancellation_hours: number(form, "cancellation_hours", { max: 720, whole: true }),
      };
      if (Object.values(limits).includes(undefined)) return { error: "Choose the limits from the lists." };
      changes = { ...limits, ...text("policy_text") };
      break;
    }
    default:
      return { error: "Choose what to change." };
  }
  return change(organizationId, "save_salon_details", { p_changes: changes }, SAVED[part]);
}

/** The browser uploads the logo to the person's own folder first. The database only takes one from there. */
export async function saveLogo(organizationId: string, path: string | null): Promise<FormResult> {
  return change(organizationId, "save_salon_details", { p_changes: { logo_path: path } }, path ? "Logo updated." : "Logo removed.");
}

export async function closeSalon(organizationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  if (!checked(form, "sure")) return { error: "Confirm that you want to close the salon." };
  const result = await change(organizationId, "close_team", {}, "");
  if (result.error) return result;
  revalidatePath("/account", "layout");
  redirect("/account");
}

// Messaging -----------------------------------------------------------------

export async function saveTexts(organizationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  return change(organizationId, "save_salon_details", {
    p_changes: {
      sends_texts: checked(form, "sends_texts"),
      text_kinds: Object.fromEntries(TEXT_KINDS.filter(({ id }) => !checked(form, id)).map(({ id }) => [id, false])),
    },
  }, "Automatic texts saved.");
}

export async function saveTemplate(organizationId: string, id: string, _: FormResult, form: FormData): Promise<FormResult> {
  const template = TEXT_TEMPLATES.find((one) => one.id === id);
  if (!template) return { error: "Choose a text." };
  const text = plainText(formText(form, "text"));
  const usesStandard = checked(form, "use_default") || text === template.standard;
  const problem = usesStandard ? null : templateProblem(text);
  if (problem) return { error: problem };
  // They're saved together, so start from what's there now.
  await requireUser(organizationPath(organizationId));
  const { data, error } = await callTeam("salon_details", { p_organization_id: organizationId });
  if (error) return { error };
  const others = Object.fromEntries(Object.entries((data as SalonDetails).text_templates ?? {}).filter(([one]) => one !== id));
  return change(organizationId, "save_salon_details", {
    p_changes: { text_templates: usesStandard ? others : { ...others, [id]: text } },
  }, `${template.label} ${usesStandard ? "uses the default wording." : "text saved."}`);
}

// Services ------------------------------------------------------------------

/** `serviceId` was made with the form, so sending it twice can't add a service twice. */
export async function saveService(organizationId: string, serviceId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const [price, minutes] = [number(form, "price"), number(form, "minutes", { min: 5, max: 720, whole: true })];
  if (!formText(form, "name")) return { error: "Enter a name." };
  if (price == null) return { error: "Enter a price between $0 and $99,999." };
  if (minutes == null) return { error: "Enter a length between 5 and 720 minutes." };
  return change(organizationId, "save_salon_service", {
    p_service_id: serviceId,
    p_service: {
      name: formText(form, "name"), category: formText(form, "category"), description: formText(form, "description"),
      price, minutes, price_is_from: checked(form, "price_is_from"), is_active: checked(form, "is_active"),
      for_everyone: checked(form, "for_everyone"),
    },
    p_people: form.getAll("people").filter((id) => typeof id === "string" && isDashboardId(id)),
  }, `${formText(form, "name")} saved.`);
}

export async function deleteService(organizationId: string, serviceId: string): Promise<FormResult> {
  return change(organizationId, "delete_salon_service", { p_service_id: serviceId }, "Service deleted.");
}

// Inventory -----------------------------------------------------------------

export async function saveStock(organizationId: string, itemId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const [quantity, lowAt, cost, price] = ["quantity", "low_at", "cost", "price"].map((name) => number(form, name));
  if (!formText(form, "name")) return { error: "Enter a name." };
  if ([quantity, lowAt, cost, price].includes(undefined)) return { error: "Enter numbers between 0 and 99,999." };
  return change(organizationId, "save_salon_stock", {
    p_item_id: itemId,
    p_item: {
      kind: formText(form, "kind"), name: formText(form, "name"), brand: formText(form, "brand"), size: formText(form, "size"),
      // Only counts for a new product. After that it goes up and down with `changeStock`.
      quantity: quantity ?? 0, low_at: lowAt, cost_cents: cents(cost ?? null), price_cents: cents(price ?? null),
    },
  }, `${formText(form, "name")} saved.`);
}

export async function changeStock(organizationId: string, itemId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const amount = number(form, "amount", { min: 0.01 });
  if (!amount) return { error: "Enter how many." };
  const takes = formText(form, "direction") === "take";
  return change(organizationId, "change_salon_stock", { p_item_id: itemId, p_change: takes ? -amount : amount }, takes ? `Took ${amount} out.` : `Put ${amount} in.`);
}

export async function deleteStock(organizationId: string, itemId: string): Promise<FormResult> {
  return change(organizationId, "delete_salon_stock", { p_item_id: itemId }, "Product deleted.");
}

// Finances ------------------------------------------------------------------

export async function saveCommission(organizationId: string, memberId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const [service, retail] = [number(form, "service", { max: 100 }), number(form, "retail", { max: 100 })];
  const from = day(form, "starts_on");
  if (service == null || retail == null) return { error: "Enter percentages between 0 and 100." };
  if (!from) return { error: "Choose the day it starts." };
  return change(organizationId, "set_commission", {
    p_member_id: memberId, p_service_percent: service, p_retail_percent: retail, p_starts_on: from,
  }, "Commission rate saved.");
}

export async function saveRent(organizationId: string, memberId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const text = formText(form, "amount").replace(/[$,\s]/g, "");
  const amount = Number(text) === 0 && text ? 0 : parseRentAmount(text);
  const every = formText(form, "every");
  const from = day(form, "starts_on");
  if (amount === null) return { error: "Enter the rent, with up to two decimal places." };
  if (every !== "week" && every !== "month") return { error: "Choose weekly or monthly." };
  if (!from) return { error: "Choose the day it’s first due." };
  return change(organizationId, "set_booth_rent", {
    p_member_id: memberId, p_amount_cents: amount, p_every: every, p_starts_on: from,
  }, "Booth rent saved.");
}

export async function recordRent(
  organizationId: string, userId: string, dueOn: string, _: FormResult, form: FormData,
): Promise<FormResult> {
  const paidOn = day(form, "paid_on") ?? salonToday();
  const method = RENT_METHODS.find((one) => one === formText(form, "method")) ?? null;
  return change(organizationId, "record_booth_rent", {
    p_user_id: userId, p_due_on: dueOn, p_paid_on: paidOn, p_method: method,
  }, "Rent marked as paid.");
}

export async function undoRent(organizationId: string, userId: string, dueOn: string): Promise<FormResult> {
  return change(organizationId, "record_booth_rent", {
    p_user_id: userId, p_due_on: dueOn, p_paid_on: null, p_method: null,
  }, "Rent marked as not paid.");
}
