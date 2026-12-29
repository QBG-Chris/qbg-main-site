import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sendWaitingEmails } from "@/lib/account-emails";
import { settleAfterChange, settleBehind } from "@/lib/salon-plans";
import { alertTeam } from "@/lib/site-alerts";

/**
 * Keeps the bill of a salon that pays for its team the same as the team. The BlendIQ app calls this
 * after someone joins or leaves. It only ever makes the two agree, so it's safe for anyone who is
 * signed in to ask, and it says nothing about the salon. Like the email routes, any origin may call
 * it, because the caller is known by the access token they send and never by a cookie.
 */
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST",
  "Cache-Control": "no-store",
};
const respond = (body: object, status = 200) => Response.json(body, { status, headers });
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return respond({ error: "Sign in first." }, 401);
  const body = await request.json().catch(() => null);
  const organizationId = body?.organizationId;
  if (typeof organizationId !== "string" || !uuid.test(organizationId)) return respond({ error: "Choose a salon." }, 400);

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return respond({ error: "Sign in first." }, 401);
  await settleAfterChange(organizationId);
  return respond({ received: true });
}

/**
 * Vercel runs this once a day (vercel.json), for changes nobody told this site about and emails that
 * are still waiting. It needs `CRON_SECRET`, and emails whoever runs the site if a bill can't be put
 * right.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) console.error("The daily billing check can’t run, because CRON_SECRET isn’t set.");
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  let failed: number;
  try {
    failed = await settleBehind();
  } catch (error) {
    await alertTeam("The daily billing check didn’t run", `No salon’s bill was checked today: ${(error as Error).message}`);
    return Response.json({ error: "Unable to check." }, { status: 500 });
  }
  if (failed) {
    await alertTeam(
      "A salon’s bill couldn’t be updated",
      `The daily check couldn’t match ${failed === 1 ? "1 salon’s bill" : `${failed} salons’ bills`} to the team. It tries again tomorrow. The site’s logs in Vercel say which, and why.`,
    );
  }
  await sendWaitingEmails();
  return Response.json({ failed }, { status: failed ? 500 : 200 });
}
