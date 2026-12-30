import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import createServerClient from "@/app/supabase/server";
import { requireUser } from "@/lib/auth";
import { getBusinessDashboardContext } from "@/lib/business-dashboard";

export const PORTAL_PATH = "/account/salon";

export type SalonAccount = {
  id: string;
  /** The same sign-in as in BlendIQ. */
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  role: "stylist" | "booth_renter";
  location_id: string | null;
  renter_id: string | null;
  status: "pending" | "active" | "archived";
  delivery: "sending" | "sent" | "failed" | null;
  setup_expires_at: string | null;
};

const fields = "id,user_id,first_name,last_name,email,phone,role,location_id,renter_id,status,delivery,setup_expires_at";

export function salonService() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Salon service is unavailable.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function managesSalon(role: string) {
  return role === "owner" || role === "admin";
}

export async function requireSalonManager(returnTo?: string) {
  const context = await getBusinessDashboardContext(returnTo);
  if (!managesSalon(context.membership.role)) notFound();
  return context;
}

/** Every salon portal login. Row-level security only answers owners and managers. */
export async function getPortalAccounts(organizationId: string) {
  const supabase = await createServerClient();
  const { data, error } = await supabase.from("salon_accounts").select(fields)
    .eq("organization_id", organizationId).returns<SalonAccount[]>();
  if (error) throw new Error("Unable to load the salon’s portal logins.", { cause: error });
  return data;
}

export type SalonLocation = { id: string; name: string };

/** Where booths are rented. Managers choose one without seeing the owner's rent reports, so check access first. */
export async function getSalonLocations(organizationId: string) {
  const { data, error } = await salonService().from("business_locations").select("id,name")
    .eq("organization_id", organizationId).eq("kind", "salon").order("name")
    .returns<SalonLocation[]>();
  if (error) throw new Error("Unable to load the salon’s locations.", { cause: error });
  return data;
}

/** Memoized for the current request, so a layout and its page share one lookup. */
export const mySalonAccount = cache(async (userId: string) => {
  const organizationId = process.env.QBG_ORGANIZATION_ID?.trim();
  if (!organizationId) return null;
  const client = await createServerClient();
  const { data, error } = await client.from("salon_accounts").select(fields)
    .eq("organization_id", organizationId).eq("user_id", userId)
    .eq("status", "active").maybeSingle<SalonAccount>();
  if (error) throw new Error("Salon access is unavailable.", { cause: error });
  return data;
});

export async function requireSalonAccount() {
  const user = await requireUser(PORTAL_PATH);
  const account = await mySalonAccount(user.id);
  if (!account) notFound();
  return { user, account };
}
