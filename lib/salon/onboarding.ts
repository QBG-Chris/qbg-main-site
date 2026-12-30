import "server-only";
import { isDashboardId } from "@/lib/booth-rentals";
import { salonService } from "@/lib/salon/access";
import { passwordGuidance } from "@/lib/salon/password";
import { formText } from "@/lib/utils";

/** Someone being added, as the owner or a manager wrote them down. */
export type NewPerson = { first: string; last: string; email: string; phone: string | null };

/** The name and phone number in a form, or what's wrong with them. */
export function readPerson(form: FormData, email: string): { person: NewPerson; error?: undefined } | { person?: undefined; error: string } {
  const [first, last, phone] = ["first_name", "last_name", "phone"].map((name) => formText(form, name));
  if (!first || !last || first.length > 60 || last.length > 60 || (first + last).length > 119)
    return { error: "Enter a first and last name, up to 120 characters together." };
  if (email.length > 254 || !/^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))
    return { error: "Enter a valid email address." };
  if (phone && (phone.length > 40 || !/^[+()\d .-]+$/.test(phone) || phone.replace(/\D/g, "").length < 7))
    return { error: "Check the phone number or leave it blank." };
  return { person: { first, last, email, phone: phone || null } };
}

/**
 * Makes the login someone uses for BlendIQ and this site. With a password they can sign in right
 * away. Without one, they choose it from the link in their setup email. `userId` is null for someone
 * who had a login already.
 */
export async function createLogin(
  organizationId: string, { first, last, email }: NewPerson, password: string | null,
): Promise<{ userId: string | null; error?: undefined } | { userId?: undefined; error: string }> {
  const { data, error } = await salonService().auth.admin.createUser({
    email,
    // Supabase applies the project's password policy to any supplied password.
    ...(password !== null && { password }),
    email_confirm: password !== null,
    app_metadata: password !== null ? {} : { qbg_salon_invite: organizationId },
    user_metadata: { full_name: `${first} ${last}` },
  });
  if (!error) return { userId: data.user.id };
  if (error.code === "email_exists" || error.code === "user_already_exists") {
    return password === null ? { userId: null }
      : { error: "This email already has a login. Choose to email them a link, and they’ll use the password they have." };
  }
  if (password !== null && error.code === "weak_password") return { error: passwordGuidance };
  return { error: "Couldn’t create the login. Try again." };
}

/** The salon in a form, if booths can be rented there. */
export async function readSalon(organizationId: string, form: FormData) {
  const id = formText(form, "location_id");
  if (!isDashboardId(id)) return null;
  const { data } = await salonService().from("business_locations").select("id")
    .eq("organization_id", organizationId).eq("id", id).eq("kind", "salon").maybeSingle<{ id: string }>();
  return data?.id ?? null;
}

/** Why someone can't be added as a booth renter, or null. */
export async function renterProblem(organizationId: string, email: string) {
  const { data, error } = await salonService().from("salon_accounts").select("status")
    .eq("organization_id", organizationId).eq("email", email).maybeSingle<{ status: string }>();
  if (error) return "Couldn’t check who’s on the team. Try again.";
  if (!data) return null;
  return data.status === "archived"
    ? "They rented a booth here before. Open them under Past renters to bring them back."
    : "They’re already on your team. Open them below.";
}

/**
 * Gives a booth renter their salon portal login, with a record for their contracts and rent. The
 * database finds their sign-in by email and links rent they've had before, all in one step.
 */
export async function openRental(
  organizationId: string, { first, last, email, phone }: NewPerson,
  { locationId, userId, isActive }: { locationId: string; userId: string | null; isActive: boolean },
): Promise<{ id: string; error?: undefined } | { id?: undefined; error: string }> {
  const { data, error } = await salonService().from("salon_accounts").insert({
    organization_id: organizationId, user_id: userId, first_name: first, last_name: last, email, phone,
    role: "booth_renter", location_id: locationId, activated_at: isActive ? new Date().toISOString() : null,
  }).select("id").single<{ id: string }>();
  if (!error) return { id: data.id };
  if (error.code === "23505") return { error: "They already have a salon portal login. Refresh the page to see them." };
  if (error.code === "21000") return { error: "Multiple rental records match. Check their email addresses before retrying." };
  if (error.message === "Existing login requires confirmation") return { error: "Ask them to confirm the email of the login they have first." };
  console.error("Unable to open a booth rental.", error);
  return { error: "Couldn’t link their login. Choose to email them a link, and try again." };
}

/** Turns someone's salon portal login off or back on. Their contracts and rent stay on record. */
export async function setPortalAccess(organizationId: string, id: string, isOn: boolean) {
  const service = salonService();
  const { data, error } = await service.from("salon_accounts").update({
    archived_at: isOn ? null : new Date().toISOString(),
    setup_hash: null, setup_expires_at: null, claim_until: null, delivery: null,
  }).eq("organization_id", organizationId).eq("id", id)
    .in("status", isOn ? ["archived"] : ["pending", "active"])
    .select("renter_id").maybeSingle<{ renter_id: string | null }>();
  if (error || !data) return false;
  if (data.renter_id) {
    // Only for the count of active renters, so it isn't worth failing over.
    const { error: notCounted } = await service.from("booth_renters").update({ status: isOn ? "active" : "inactive" })
      .eq("organization_id", organizationId).eq("id", data.renter_id);
    if (notCounted) console.error("Unable to change a renter’s status.", notCounted);
  }
  return true;
}
