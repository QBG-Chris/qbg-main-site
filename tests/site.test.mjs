import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { afterEach, beforeEach, mock, test } from "node:test";
import ts from "typescript";

// Transpile each module in isolation so tests can replace the external adapters
// without modifying the loader, contacting Supabase, sending mail or charging a card.
const load = createRequire(import.meta.url);
function importTS(file, dependencies = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(new URL("../" + file, import.meta.url), "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const exports = {};
  const resolve = (name) => (Object.hasOwn(dependencies, name) ? dependencies[name] : load(name));
  new Function("exports", "require", outputText)(exports, resolve);
  return exports;
}
const { parseContact, limits, spamTrap } = importTS("lib/contact.ts");
const emailDesign = importTS("lib/email-design.ts", { "server-only": {} });
const contact = { name: "Sam", email: "sam@example.org", subject: "Booking", message: "Line 1\nLine 2" };
const site = "https://site.example";
const post = (body, headers = {}) =>
  new Request(site, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const original = { ...process.env };

beforeEach(() => {
  Object.assign(process.env, {
    STRIPE_SECRET_KEY: "sk_test_example",
    STRIPE_WEBHOOK_SECRET: "whsec_example",
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_example",
    NEXT_PUBLIC_SUPABASE_URL: "https://db.example",
    SUPABASE_SERVICE_ROLE_KEY: "test",
    SMTP_HOST: "smtp.example",
    SMTP_PORT: "587",
    SMTP_USER: "test",
    SMTP_PASS: "test",
    CONTACT_FROM_EMAIL: "site@example.org",
    CONTACT_TO_EMAIL: "team@example.org",
  });
});
afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
  Object.assign(process.env, original);
  mock.restoreAll();
});

// Exercise the actual head script, including its ability to run without imports.
const { christmasThemeScript } = importTS("lib/christmas-theme.ts");
const runThemeScript = new Function("localStorage", "Date", christmasThemeScript);
function visitWithTheme(storage, time) {
  runThemeScript({
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  }, { now: () => Date.parse(time), parse: Date.parse });
}

test("Christmas takes precedence once and expires at local midnight on January 5", () => {
  for (const initial of [undefined, "light", "dark", "system"]) {
    const storage = new Map(initial ? [["theme", initial]] : []);
    visitWithTheme(storage, "2026-12-14T12:00:00");
    assert.equal(storage.get("theme"), "christmas");
    visitWithTheme(storage, "2027-01-04T23:59:59.999");
    assert.equal(storage.get("theme"), "christmas");
    visitWithTheme(storage, "2027-01-05T00:00:00");
    assert.deepEqual(Object.fromEntries(storage), { theme: initial ?? "system" });
  }
});

test("new theme choices survive reloads and the Christmas cutoff", () => {
  for (const selection of ["light", "dark", "system"]) {
    const storage = new Map([["theme", "light"]]);
    visitWithTheme(storage, "2026-12-20T09:00:00");
    storage.set("theme", selection);
    visitWithTheme(storage, "2026-12-21T12:00:00");
    assert.equal(storage.get("theme"), selection);
    visitWithTheme(storage, "2027-01-06T12:00:00");
    assert.deepEqual(Object.fromEntries(storage), { theme: selection });
  }
});

test("snow follows both corner radii and icicles stay on the supported span", () => {
  const { snowProfile } = importTS("components/theme/snowbank.ts");
  for (const [width, left, right] of [[289, 24.5, 24.5], [350, 31, 19], [1440, 0, 0]]) {
    for (let seed = 1; seed <= 12; seed++) {
      const { points, icicles } = snowProfile(width, left, right, seed);
      assert.ok(icicles.length > 0);
      for (const { x, r } of icicles) assert.ok(x - r >= left && x + r <= width - right);
      for (const { x, y } of points) {
        if (x < left) assert.ok(Math.abs(Math.hypot(x - left, y - left) - left) < 1e-6);
        else if (x > width - right) assert.ok(Math.abs(Math.hypot(x - width + right, y - right) - right) < 1e-6);
        else assert.equal(y, 0);
      }
    }
  }
});

test("contact fields reject non-strings, blanks, oversized values and multi-address headers", () => {
  assert.deepEqual(parseContact({ ...contact, name: " Sam " }), contact);
  for (const key of Object.keys(limits)) {
    for (const bad of [null, {}, [], true, "  ", "a".repeat(limits[key] + 1)]) {
      assert.equal(parseContact({ ...contact, [key]: bad }), null);
    }
  }
  for (const email of ["bad", "a@b.com,c@d.com", "a@b@c.com"])
    assert.equal(parseContact({ ...contact, email }), null);
  assert.equal(parseContact({ ...contact, subject: "Request\r\nOther" }), null);
});

test("contact endpoint validates the request and keeps the recipient server-controlled", async () => {
  const sendMail = mock.fn(async () => ({}));
  const { POST } = importTS("app/api/contact/route.ts", {
    "@/lib/contact": { parseContact, spamTrap },
    "@/lib/email-design": emailDesign,
    nodemailer: { createTransport: () => ({ sendMail }) },
  });
  assert.equal((await POST(post(contact, { "content-type": "text/plain" }))).status, 415);
  assert.equal((await POST(post(contact, { "content-length": "99999" }))).status, 413);
  assert.equal((await POST(post({}))).status, 400);
  const spam = await POST(post({ ...contact, [spamTrap]: "Buy now" }));
  assert.equal(spam.status, 400);
  assert.match((await spam.json()).error, /support@quantumbeautygroup\.com/);
  assert.equal(sendMail.mock.callCount(), 0);
  assert.equal((await POST(post({ ...contact, [spamTrap]: "" }))).status, 200);
  sendMail.mock.resetCalls();
  assert.equal((await POST(post({ ...contact, to: "other@example.org" }))).status, 200);
  const mail = sendMail.mock.calls[0].arguments[0];
  assert.equal(mail.to, process.env.CONTACT_TO_EMAIL);
  assert.equal(mail.replyTo, contact.email);
  assert.ok(mail.text.endsWith(contact.message));
  assert.match(mail.html, />Line 1<br>Line 2<\/td>/);
});

const account = {
  user: { id: "user-1", email: "sam@example.org" },
  customerId: "cus_1",
  hasSubscription: false,
};
const price = {
  id: "price_1",
  lookup_key: "pro-monthly",
  unit_amount: 1899,
  currency: "usd",
  recurring: { interval: "month", interval_count: 1 },
};
const plans = importTS("lib/plan.ts");
const utils = importTS("lib/utils.ts");
const organizationPath = (id) => "/account/organizations/" + id;
const teamRoles = importTS("lib/organization-roles.ts", { "@/lib/utils": utils });
const teamTerms = importTS("lib/team-terms.ts", { "@/lib/organization-roles": teamRoles, "@/lib/plan": plans, "@/lib/utils": utils });
const salonSections = importTS("lib/salon-sections.ts");
// The tests' own amounts, so they don't depend on what a year really costs.
const yearlyCents = { pro: 18900, teams: 39900 };
const setYearly = (cents) => { for (const plan of plans.PAID_PLANS) plans.PLANS[plan].year.cents = cents?.[plan] ?? null; };
setYearly(yearlyCents);
const planPrices = importTS("lib/plan-prices.ts", { "server-only": {}, "@/lib/plan": plans });
const planSchedule = importTS("lib/plan-schedule.ts", { "server-only": {} });
const yearly = { interval: "year", interval_count: 1 };
const proYear = { ...price, id: "price_pro_year", lookup_key: "pro-yearly", unit_amount: yearlyCents.pro, recurring: yearly };
const teamsPrice = { ...price, id: "price_teams", lookup_key: "teams-monthly", unit_amount: 3999 };
const teamsYear = { ...price, id: "price_teams_year", lookup_key: "teams-yearly", unit_amount: yearlyCents.teams, recurring: yearly };
const seatPrice = { ...price, id: "price_seat", lookup_key: "teams-seat-monthly", unit_amount: 1199 };
const seatYear = { ...price, id: "price_seat_year", lookup_key: "teams-seat-yearly", unit_amount: 11999, recurring: yearly };
const priceList = async ({ lookup_keys: [key] }) => ({
  data: [price, proYear, teamsPrice, teamsYear, seatPrice, seatYear].filter(({ lookup_key }) => lookup_key === key),
});
const [proMonthly, proYearly, teamsMonthly, teamsYearly] = ["pro", "teams"].flatMap((plan) =>
  ["month", "year"].map((every) => ({ plan, every })));
const silentAlerts = { alertTeam: async () => {} };
const noEmails = { sendEmailsSoon: () => {}, sendWaitingEmails: async () => {} };
const personalPlan = (db, alerts = silentAlerts) => importTS("lib/personal-plan.ts", {
  "server-only": {}, "@/lib/plan": plans, "@/lib/site-alerts": alerts, "@/lib/salon/access": { salonService: () => db },
});
// What Stripe has for someone who hasn't bought anything and has nothing open.
const nothingBought = (services = {}) => ({
  ...services,
  subscriptions: { list: async () => ({ data: [] }), ...services.subscriptions },
  checkout: { sessions: { list: async () => ({ data: [] }), ...services.checkout?.sessions } },
});
function billingRoute(file, user, given) {
  const services = nothingBought(given);
  return importTS("app/api/" + file + "/route.ts", {
    "@/lib/personal-plan": personalPlan(given?.db, given?.alerts),
    "@/lib/account-emails": noEmails,
    "@/lib/plan": plans,
    "@/lib/plan-prices": planPrices,
    "@/lib/billing": { getBillingAccount: async () => user },
    "@/lib/seo": { SITE_URL: site },
    "@/lib/salon-plans": { settleSalonPlan: services?.settleSalonPlan },
    stripe: class {
      constructor() {
        return services;
      }
    },
    "@/lib/salon/rent": { syncRentBilling: services?.syncRentBilling, syncRentInvoice: services?.syncRentInvoice },
  }).POST;
}
test("checkout rejects missing users, invalid plans, mismatched prices and duplicate subscriptions", async () => {
  const plan = { plan: "pro" };
  assert.equal((await billingRoute("checkout", null)(post(plan))).status, 401);
  assert.equal((await billingRoute("checkout", account)(post({ plan: "toString" }))).status, 400);
  assert.equal(
    (await billingRoute("checkout", { ...account, hasSubscription: true })(post(plan))).status,
    409,
  );
  const create = mock.fn();
  const services = {
    prices: { list: async () => ({ data: [{ ...price, unit_amount: 2999 }] }) },
    checkout: { sessions: { create } },
  };
  assert.equal((await billingRoute("checkout", account, services)(post(plan))).status, 503);
  assert.equal(create.mock.callCount(), 0);
});
test("checkout opens an on-site session for the authenticated account", async () => {
  const create = mock.fn(async () => ({ client_secret: "cs_test_secret" }));
  const services = { prices: { list: priceList }, checkout: { sessions: { create } } };
  const subscribe = (plan = "pro") => billingRoute("checkout", account, services)(post({ plan, customer: "other" }));
  const response = await subscribe();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { clientSecret: "cs_test_secret" });
  const checkout = create.mock.calls[0].arguments[0];
  assert.equal(checkout.client_reference_id, account.user.id);
  assert.equal(checkout.customer, account.customerId);
  assert.equal(checkout.ui_mode, "custom");
  assert.equal(checkout.return_url, site + "/blend-iq/success?session_id={CHECKOUT_SESSION_ID}");
  assert.equal(checkout.success_url, undefined);
  assert.deepEqual(checkout.line_items, [{ price: price.id, quantity: 1 }]);
  // Teams is bought for a salon, and Plus isn't sold any more.
  for (const other of ["teams", "plus"]) assert.equal((await subscribe(other)).status, 400);
  // Methods that finish on another site are not offered.
  for (const method of ["amazon_pay", "cashapp", "crypto", "klarna"])
    assert.ok(checkout.excluded_payment_method_types.includes(method));

  // Without the browser key nobody could finish paying, so no session is opened.
  delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  mock.method(console, "error", () => {});
  assert.equal((await subscribe()).status, 500);
  assert.equal(create.mock.callCount(), 1);
});

test("checkout sells a year only when everything has a price for it", async () => {
  const create = mock.fn(async () => ({ client_secret: "cs_test_secret" }));
  const list = mock.fn(priceList);
  const services = { prices: { list }, checkout: { sessions: { create } } };
  const subscribe = (body) => billingRoute("checkout", account, services)(post(body));
  assert.equal((await subscribe(proYearly)).status, 200);
  assert.deepEqual(create.mock.calls[0].arguments[0].line_items, [{ price: proYear.id, quantity: 1 }]);
  assert.equal((await subscribe({ plan: "pro", every: "week" })).status, 400);
  // A monthly price under the yearly key would charge the wrong amount every month.
  list.mock.mockImplementationOnce(async () => ({ data: [{ ...proYear, recurring: price.recurring }] }));
  assert.equal((await subscribe(proYearly)).status, 503);

  try {
    setYearly({ pro: yearlyCents.pro });
    const asked = list.mock.callCount();
    assert.equal((await subscribe(proYearly)).status, 503);
    assert.equal(list.mock.callCount(), asked);
    assert.equal(plans.offersYearly(), false);
    assert.equal(plans.yearlySaving("pro"), null);
    assert.deepEqual(plans.planMoves(teamsMonthly), { now: [], later: [] });
    assert.equal((await subscribe(proMonthly)).status, 200);
  } finally {
    setYearly(yearlyCents);
  }
  assert.equal(create.mock.callCount(), 2);
  assert.equal(plans.yearlySaving("pro"), "$38.88");
  assert.equal(plans.checkoutPath(proMonthly), "/blend-iq/go-pro?plan=pro");
  assert.equal(plans.checkoutPath(teamsYearly), "/blend-iq/go-pro?plan=teams&every=year");
});

test("the places that come with Teams are open until someone has or was offered them", () => {
  const { openPlaces } = importTS("lib/plan.ts");
  const open = (plan) => Object.values(openPlaces(plan && { salon_pays: true, ...plan }));
  assert.deepEqual(open({ seats: 1, invited: 0, free_accounts: 0 }), [1, 3]);
  assert.deepEqual(open({ seats: 1, invited: 1, free_accounts: 2 }), [0, 1]);
  assert.deepEqual(open({ seats: 5, invited: 1, free_accounts: 3 }), [0, 0]);
  // Nothing is offered while Teams is off, or when the counts aren't known.
  assert.deepEqual([open({ salon_pays: false, seats: 1, free_accounts: 0 }), open({}), open(null)], [[0, 0], [0, 0], [0, 0]]);
});

test("the prices are the ones in Stripe, and each bookable person after two is a seat", () => {
  const { PLANS, TEAM_SEAT, PAID_PLANS, FREE_ACCOUNTS, offersYearly, yearlySaving, teamCents, describeTeam, seatPriceOf } = importTS("lib/plan.ts");
  assert.deepEqual(PAID_PLANS, ["pro", "teams"]);
  assert.deepEqual([PLANS.pro, PLANS.teams, TEAM_SEAT].map(({ month, year }) => [month.cents, year.cents]), [[1899, 18999], [3999, 39999], [1199, 11999]]);
  assert.deepEqual([offersYearly(), yearlySaving("pro"), yearlySaving("teams"), seatPriceOf("month"), FREE_ACCOUNTS], [true, "$37.89", "$79.89", "$11.99", 3]);
  // The same amounts are in the database's teams_plan_test.ts and the app's team_price_test.dart.
  for (const [people, month, year] of [[0, 3999, 39999], [1, 3999, 39999], [2, 3999, 39999], [3, 5198, 51998], [4, 6397, 63997], [10, 13591, 135991]]) {
    assert.deepEqual([teamCents(people, "month"), teamCents(people, "year")], [month, year]);
  }
  assert.deepEqual([describeTeam(1, "month"), describeTeam(3, "month"), describeTeam(4, "year")], [
    "Teams at $39.99, for the owner and 1 bookable team member", "Teams at $39.99, and 1 extra seat at $11.99", "Teams at $399.99, and 2 extra seats at $119.99 each",
  ]);
});

test("a higher plan never has less than the one below it", () => {
  const { COMPARISON } = importTS("lib/plan-comparison.ts", { "@/lib/plan": importTS("lib/plan.ts") });
  const names = COMPARISON.flatMap(({ rows }) => rows.map(({ name }) => name));
  assert.equal(new Set(names).size, names.length);
  for (const { name, values: [free, pro, teams] } of COMPARISON.flatMap(({ rows }) => rows)) {
    assert.ok(teams && (pro || !free), name);
  }
  // Plus is gone, wherever a plan is named.
  const { PLANS, FREE_FEATURES } = importTS("lib/plan.ts");
  assert.doesNotMatch(JSON.stringify([COMPARISON, PLANS, FREE_FEATURES]), /\bPlus\b/);
});

test("a year is charged now, and going back to months waits for it to end", () => {
  for (const [from, now, later] of [
    [proMonthly, [proYearly], []], [proYearly, [], [proMonthly]], [teamsMonthly, [teamsYearly], []], [teamsYearly, [], [teamsMonthly]],
  ]) assert.deepEqual(plans.planMoves(from), { now, later });
});

const myRent = "cus_rent";
// Run lib/self-service-billing.ts for a signed-in person against a fake Stripe client.
function selfService(stripe, {
  user = account.user, billing = { ...account, subscriptionId: "sub_1" },
  manages = [], role = "owner", teamPlan = null, settleSalonPlan = async () => {}, sendEmail = async () => {},
} = {}) {
  return importTS("lib/self-service-billing.ts", {
    "server-only": {},
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/billing": { getBillingAccount: async () => user && billing },
    "@/lib/plan": plans,
    "@/lib/plan-prices": planPrices,
    "@/lib/plan-schedule": planSchedule,
    "@/lib/account-emails": noEmails,
    "@/lib/email-design": emailDesign,
    "@/lib/mail": { safeName: (name) => name, sendEmail },
    "@/lib/seo": { SITE_URL: site },
    "@/lib/organizations": {
      organizationPath: (id) => "/account/organizations/" + id,
      requireOrganizationManager: async (id) => {
        if (!manages.includes(id)) throw new Error("Not found");
        return { user, membership: { organizationName: "Studio Q", role } };
      },
    },
    "@/lib/salon-plans": {
      ...salonPlans(), salonPlanState: async () => ({ plan: teamPlan, owner: { user_id: "olive", email: "olive@example.org" } }), settleSalonPlan,
    },
    "@/lib/salon/rent": {
      rentCustomer: async () => ({ stripe, customer: myRent, subscription: stripe.rentSubscription ?? (async () => null) }),
    },
    stripe: class {
      constructor() {
        return stripe;
      }
    },
  });
}

test("billing pages only act on the signed-in person's own customer", async () => {
  const update = mock.fn(async () => ({}));
  const stripe = {
    invoices: { retrieve: async (id) => ({
      id, customer: "cus_other", status: "open", invoice_pdf: "https://stripe.example/pdf", confirmation_secret: { client_secret: "secret" },
    }) },
    setupIntents: { retrieve: async () => ({ customer: "cus_other", status: "succeeded", payment_method: "pm_1" }) },
    customers: { update }, subscriptions: { update },
  };
  const fetched = mock.method(globalThis, "fetch", async () => assert.fail("PDF must not be requested"));
  for (const scope of ["blendiq", "rent"]) {
    const billing = selfService(stripe);
    await assert.rejects(billing.openInvoicePayment(scope, "in_1"), /not found/);
    await assert.rejects(billing.getInvoicePdf(scope, "in_1"), /not found/);
    await assert.rejects(billing.getInvoicePdf(scope, "../customers"), /Invalid/);
    await assert.rejects(billing.finishCardSetup(scope, "seti_1"), /incomplete/);
  }
  const signedOut = selfService(stripe, { user: null });
  for (const scope of ["blendiq", "rent", "other"]) {
    assert.equal(await signedOut.getBillingOverview(scope), null);
    await assert.rejects(signedOut.createCardSetup(scope), /No billing account/);
  }
  await assert.rejects(selfService(stripe).createCardSetup("other"), /No billing account/);
  assert.equal(update.mock.callCount() + fetched.mock.callCount(), 0);
});

test("a new payment method is collected without redirects and used for renewals", async () => {
  const create = mock.fn(async () => ({ client_secret: "seti_secret" }));
  const updated = [];
  const subscription = { id: "sub_1", status: "past_due" };
  const intent = { customer: account.customerId, status: "requires_payment_method", payment_method: null };
  const { createCardSetup, finishCardSetup } = selfService({
    setupIntents: { create, retrieve: async () => intent },
    subscriptions: { retrieve: async () => subscription, update: async (...args) => updated.push(args) },
    customers: { update: async (...args) => updated.push(args) },
  });
  assert.equal(await createCardSetup("blendiq"), "seti_secret");
  assert.equal(await createCardSetup("rent"), "seti_secret");
  const [plan, rent] = create.mock.calls.map((call) => call.arguments[0]);
  assert.equal(plan.customer, account.customerId);
  assert.deepEqual(plan.automatic_payment_methods, { enabled: true, allow_redirects: "never" });
  assert.equal(rent.customer, myRent);
  assert.deepEqual(rent.payment_method_types, ["card"]);

  await assert.rejects(finishCardSetup("blendiq", "seti_1"), /incomplete/);
  assert.equal(updated.length, 0);
  Object.assign(intent, { status: "succeeded", payment_method: "pm_new" });
  await finishCardSetup("blendiq", "seti_1");
  assert.deepEqual(updated, [
    [account.customerId, { invoice_settings: { default_payment_method: "pm_new" } }],
    ["sub_1", { default_payment_method: "pm_new" }],
  ]);
  // An ended plan has no renewals to update.
  subscription.status = "canceled";
  await finishCardSetup("blendiq", "seti_1");
  assert.equal(updated.length, 3);
});

test("leftover cash rent is not reported as a declined card", async () => {
  const subscription = { id: "sub_rent", status: "past_due", collection_method: "charge_automatically", items: { data: [] } };
  const invoice = (id, status, collection_method) => ({ id, status, collection_method, total: 65000, amount_remaining: 65000, created: 1 });
  let invoices = [];
  const { getBillingOverview } = selfService({
    rentSubscription: async () => subscription,
    customers: { retrieve: async () => ({ invoice_settings: {} }) },
    invoices: { list: async () => ({ data: invoices }) },
  });
  const owesCash = async () => (await getBillingOverview("rent")).subscription.owesCash;
  assert.equal(await owesCash(), false);
  // Card invoices that are already paid don't matter.
  invoices = [invoice("in_card", "paid", "charge_automatically"), invoice("in_cash", "open", "send_invoice")];
  assert.equal(await owesCash(), true);
  // Once a card is declined too, that is what the renter needs to fix.
  invoices = [invoice("in_card", "open", "charge_automatically"), invoice("in_cash", "open", "send_invoice")];
  assert.equal(await owesCash(), false);
  invoices = [invoice("in_cash", "paid", "send_invoice")];
  assert.equal(await owesCash(), false);
});

test("cash rent moves to card payments only when the renter agreed to it", async () => {
  const updated = [];
  const subscription = { id: "sub_rent", status: "active", collection_method: "send_invoice" };
  const { finishCardSetup } = selfService({
    setupIntents: { retrieve: async () => ({ customer: myRent, status: "succeeded", payment_method: "pm_new" }) },
    rentSubscription: async () => subscription,
    subscriptions: { update: async (...args) => updated.push(args) },
    customers: { update: async () => ({}) },
  });
  await finishCardSetup("rent", "seti_1");
  await finishCardSetup("rent", "seti_1", true);
  // Someone already paying by card just replaces it.
  subscription.collection_method = "charge_automatically";
  await finishCardSetup("rent", "seti_1", true);
  assert.deepEqual(updated, [
    ["sub_rent", { default_payment_method: "pm_new" }],
    ["sub_rent", { default_payment_method: "pm_new", collection_method: "charge_automatically" }],
    ["sub_rent", { default_payment_method: "pm_new" }],
  ]);
});

test("an open invoice is paid with the method Stripe would charge next", async () => {
  const invoice = { id: "in_1", customer: account.customerId, status: "open", confirmation_secret: { client_secret: "pi_secret" } };
  const subscription = { id: "sub_1", status: "past_due", default_payment_method: "pm_plan" };
  const customer = { invoice_settings: { default_payment_method: "pm_customer" } };
  const { openInvoicePayment } = selfService({
    invoices: { retrieve: async () => invoice },
    subscriptions: { retrieve: async () => subscription },
    customers: { retrieve: async () => customer },
  });
  const open = () => openInvoicePayment("blendiq", "in_1");
  assert.deepEqual(await open(), { clientSecret: "pi_secret", paymentMethod: "pm_plan" });
  // Once a plan ends only the customer's method can still be updated.
  subscription.status = "canceled";
  assert.equal((await open()).paymentMethod, "pm_customer");
  customer.invoice_settings.default_payment_method = null;
  subscription.default_payment_method = null;
  await assert.rejects(open(), /No saved payment method/);
  invoice.status = "paid";
  await assert.rejects(open(), /not payable/);
});

test("plans end after the paid period and rent cannot be canceled by the renter", async () => {
  const updated = [];
  const subscription = {
    id: "sub_1", status: "active", cancel_at: null, cancel_at_period_end: false,
    items: { data: [{ current_period_end: 1800000000, price: { unit_amount: 1899, recurring: { interval: "month", interval_count: 1 } } }] },
  };
  const { getBillingOverview, setPlanCancellation } = selfService({
    prices: { list: priceList },
    subscriptions: { retrieve: async () => subscription, update: async (...args) => updated.push(args) },
    rentSubscription: async () => subscription,
    customers: { retrieve: async () => ({ invoice_settings: {} }) },
    invoices: { list: async () => ({ data: [
      { id: "in_draft", status: "draft", total: 1, amount_remaining: 1, created: 3 },
      { id: "in_open", status: "open", total: 1899, amount_remaining: 899, created: 2 },
      { id: "in_paid", status: "paid", total: 1899, amount_remaining: 0, created: 1 },
    ] }) },
  });
  const plan = await getBillingOverview("blendiq");
  assert.deepEqual(plan.subscription, {
    status: "active", cents: 1899, team: null, schedule: "every month", until: 1800000000, ending: false, canCancel: true, ownerCancels: false,
    graceEndsAt: null, cash: false, owesCash: false,
  });
  assert.deepEqual(plan.invoices.map(({ id, due }) => [id, due]), [["in_open", 899], ["in_paid", 0]]);
  assert.equal((await getBillingOverview("rent")).subscription.canCancel, false);
  subscription.collection_method = "send_invoice";
  assert.equal((await getBillingOverview("rent")).subscription.cash, true);
  assert.equal((await getBillingOverview("blendiq")).subscription.cash, false);
  // Rent that stops at midnight after June 30 ends on June 30, not July 1.
  const midnight = Date.parse("2099-07-01T05:00:00Z") / 1000;
  subscription.cancel_at = midnight;
  assert.equal((await getBillingOverview("rent")).subscription.until, midnight - 1);

  await setPlanCancellation("blendiq", true, "too_expensive");
  await setPlanCancellation("blendiq", true, "made_up");
  subscription.cancel_at_period_end = true;
  await setPlanCancellation("blendiq", false, null);
  Object.assign(subscription, { cancel_at_period_end: false, cancel_at: 1800000000 });
  await setPlanCancellation("blendiq", false, null);
  assert.deepEqual(updated, [
    ["sub_1", { cancel_at_period_end: true, cancellation_details: { feedback: "too_expensive" } }],
    ["sub_1", { cancel_at_period_end: true }],
    ["sub_1", { cancel_at_period_end: false }],
    ["sub_1", { cancel_at: "" }],
  ]);
  // Rent follows the contract, whatever a request asks for.
  await assert.rejects(setPlanCancellation("rent", true, null), /isn’t a plan/);
  assert.equal(updated.length, 4);
  subscription.status = "canceled";
  await assert.rejects(setPlanCancellation("blendiq", false, null), /No active plan/);
});

test("someone whose salon pays can't restart a plan of their own until it stops", async () => {
  const updated = [];
  const own = (paidBy) => selfService({
    subscriptions: {
      retrieve: async () => ({ id: "sub_1", status: "active", cancel_at_period_end: true, items: { data: [] } }),
      update: async (...args) => updated.push(args),
    },
  }, { billing: { ...account, subscriptionId: "sub_1", paidBy } });
  await assert.rejects(own({ name: "Studio", endsAt: null }).setPlanCancellation("blendiq", false, null), /salon pays/);
  await own({ name: "Studio", endsAt: null }).setPlanCancellation("blendiq", true, null);
  await own({ name: "Studio", endsAt: "2099-01-01" }).setPlanCancellation("blendiq", false, null);
  assert.deepEqual(updated.map(([, change]) => change.cancel_at_period_end), [true, false]);

  for (const [paidBy, status] of [[{ name: "Studio", endsAt: null }, 409], [{ name: "Studio", endsAt: "2099-01-01" }, 200]]) {
    const services = { prices: { list: priceList }, checkout: { sessions: { create: async () => ({ client_secret: "secret" }) } } };
    assert.equal((await billingRoute("checkout", { ...account, paidBy }, services)(post({ plan: "pro" }))).status, status);
  }
});

const team = "44444444-4444-4444-8444-444444444444";
/** A team discount as Stripe shows it on a subscription. */
/** The lines of a salon's subscription. Stripe doesn't promise an order, so the seats come first here. */
const teamLines = (extra, every = "month") => ({ data: [
  ...(extra ? [{ id: "si_seat", quantity: extra, current_period_end: 1800000000, price: every === "year" ? seatYear : seatPrice }] : []),
  { id: "si_1", quantity: 1, current_period_end: 1800000000, price: every === "year" ? teamsYear : teamsPrice },
] });

test("a team's billing opens only for the people who manage it", async () => {
  const asked = [];
  const subscription = {
    id: "sub_team", status: "active", cancel_at_period_end: false, customer: "cus_team", metadata: { qbg_team: team }, discounts: [],
    items: teamLines(2),
  };
  const stripe = {
    prices: { list: priceList },
    subscriptions: { retrieve: async (id) => (asked.push(id), subscription), update: async (...args) => asked.push(args) },
    customers: { retrieve: async (id) => (asked.push(id), { invoice_settings: {} }) },
    invoices: { list: async ({ customer }) => (asked.push(customer), { data: [] }), createPreview: async () => ({ amount_due: 69552 }) },
  };
  const settleSalonPlan = mock.fn(async () => {});
  const teamPlan = { stripe_customer_id: "cus_team", stripe_subscription_id: "sub_team" };
  const outsider = selfService(stripe, { teamPlan, settleSalonPlan });
  for (const act of [
    () => outsider.getBillingOverview(`team-${team}`),
    () => outsider.setPlanCancellation(`team-${team}`, true, null),
    () => outsider.createCardSetup(`team-${team}`),
    () => outsider.getInvoicePdf(`team-${team}`, "in_1"),
  ]) await assert.rejects(act(), /Not found/);
  assert.deepEqual(asked, []);

  const { getBillingOverview, setPlanCancellation, billingPath } = selfService(stripe, { teamPlan, settleSalonPlan, manages: [team] });
  const { subscription: shown, plan } = await getBillingOverview(`team-${team}`);
  assert.deepEqual([shown.cents, shown.team, shown.canCancel], [6397, { people: 4, every: "month" }, true]);
  assert.deepEqual([plan.current, plan.now.map(({ plan, every, cents }) => [plan, every, cents]), plan.later], [teamsMonthly, [["teams", "year", 69552]], []]);
  assert.ok(!asked.includes(account.customerId));
  await setPlanCancellation(`team-${team}`, true, null);
  assert.deepEqual(asked.at(-1), ["sub_team", { cancel_at_period_end: true }]);
  // The app says so right away.
  assert.deepEqual(settleSalonPlan.mock.calls[0].arguments, [team]);
  assert.equal(billingPath(`team-${team}`), `/account/organizations/${team}/billing`);
  assert.equal(billingPath("rent"), "/account/salon/billing");
});

test("a team can move between months and years, and only that", async () => {
  const scope = `team-${team}`;
  const settled = [];
  const on = (billed, changes = {}) => {
    const plan = onPlan(null, { metadata: { qbg_team: team }, discounts: [], items: billed, ...changes });
    const settleSalonPlan = async (id) => settled.push(id);
    return { ...plan, ...selfService(plan.stripe, { teamPlan: { stripe_customer_id: "cus_team", stripe_subscription_id: "sub_1" }, settleSalonPlan, manages: [team] }) };
  };
  // A year starts today, and is charged now, for Teams and its seats together.
  const monthly = on(teamLines(2));
  assert.equal(await monthly.changePlan(teamsYearly, null, scope), "changed");
  const [[, id, change]] = monthly.asked;
  assert.deepEqual([id, change.items, change.billing_cycle_anchor, change.payment_behavior, change.metadata],
    ["sub_1", [{ id: "si_seat", price: seatYear.id }, { id: "si_1", price: teamsYear.id }], "now", "pending_if_incomplete", { qbg_next_period: "" }]);
  assert.equal("discounts" in change, false);
  // A salon's plan never turns into someone's own.
  await assert.rejects(monthly.changePlan(proYearly, null, scope), /can’t change that way/);

  // Going back waits for the year to be up, and settling schedules it.
  const byYear = on(teamLines(2, "year"));
  assert.equal(await byYear.changePlan(teamsMonthly, null, scope), "scheduled");
  assert.deepEqual(byYear.asked, [["update", "sub_1", { metadata: { qbg_next_period: "month" } }]]);
  assert.deepEqual(settled, [team, team]);
  await assert.rejects(byYear.changePlan(proMonthly, null, scope), /can’t change that way/);

  // Changing their mind, or stopping, also forgets it. Otherwise the next settling would schedule it again.
  const waiting = { metadata: { qbg_team: team, qbg_next_period: "month" }, schedule: { id: "sched_1", phases: [] } };
  const undone = on(teamLines(2, "year"), waiting);
  await undone.keepPlan(scope);
  assert.deepEqual(undone.asked, [["update", "sub_1", { metadata: { qbg_next_period: "" } }], ["release", "sched_1"]]);
  const stopped = on(teamLines(2, "year"), waiting);
  await stopped.setPlanCancellation(scope, true, null);
  assert.deepEqual(stopped.asked, [...undone.asked, ["update", "sub_1", { cancel_at_period_end: true }]]);

  const outsider = selfService(monthly.stripe, { teamPlan: { stripe_customer_id: "cus_team", stripe_subscription_id: "sub_1" } });
  await assert.rejects(outsider.changePlan(teamsYearly, null, scope), /Not found/);
  await assert.rejects(outsider.keepPlan(scope), /Not found/);
});

// lib/salon-plans.ts for a salon that Stripe and the database remember.
function salonPlans({
  people = 3, plan = null, given = null, own = [], closed = false, subscription = {}, deliver, sessions = [], decline, unused = 450, refund, paid,
} = {}) {
  const asked = [];
  const mail = [];
  const subscriptions = {
    sub_team: {
      id: "sub_team", customer: "cus_team", status: "active", cancel_at_period_end: false, cancel_at: null, pending_update: null, schedule: null,
      metadata: { qbg_team: team }, discounts: [],
      items: teamLines(1), ...subscription,
    },
    sub_sam: {
      id: "sub_sam", customer: "cus_sam", status: "active", cancel_at_period_end: false, schedule: "sched_1",
      items: { data: [{ current_period_start: 1797400000, current_period_end: 1800000000, price }] },
    },
    sub_ending: { id: "sub_ending", customer: "cus_bea", status: "active", cancel_at_period_end: true, items: { data: [{ current_period_start: 1797400000, price }] } },
    sub_owing: { id: "sub_owing", customer: "cus_kit", status: "past_due", cancel_at_period_end: false, items: { data: [{ price }] } },
  };
  const refunds = [];
  let saved = plan;
  const salon = { people };
  const stripe = {
    prices: { list: priceList },
    customers: { create: async (...args) => (asked.push(["customer", ...args]), { id: "cus_team" }) },
    subscriptions: {
      retrieve: async (id) => subscriptions[id],
      update: async (id, { ...change }) => {
        asked.push(["update", id, change]);
        const refused = decline?.(change);
        if (refused) return Object.assign(subscriptions[id], refused);
        const lines = subscriptions[id].items.data;
        for (const { id: line, quantity, price: added, deleted } of change.items ?? []) {
          const at = lines.findIndex((one) => one.id === line);
          if (deleted) lines.splice(at, 1);
          else if (line) lines[at].quantity = quantity;
          else lines.unshift({ id: "si_seat", quantity, current_period_end: 1800000000, price: [seatPrice, seatYear].find((one) => one.id === added) });
        }
        return subscriptions[id];
      },
      cancel: async (id, ...more) => {
        asked.push(["cancel", id, ...more]);
        if (subscriptions[id]) subscriptions[id].status = "canceled";
      },
    },
    invoices: {
      createPreview: async (asks) => (asked.push(["unused", asks.subscription]), { total: -unused }),
      list: async ({ subscription: id, status }) => (status === "open" ? { data: [{ id: "in_open" }] } : {
        data: paid ?? [{ id: "in_1", payments: { data: [{ status: "paid", amount_paid: 1899, payment: { type: "payment_intent", payment_intent: `pi_${id}` } }] } }],
      }),
      voidInvoice: async (id) => asked.push(["void", id]),
    },
    refunds: {
      list: async ({ payment_intent: intent }) => ({ data: refunds.filter((one) => one.payment_intent === intent) }),
      create: async (asks, options) => {
        await refund?.(asks);
        asked.push(["refund", asks.payment_intent, asks.amount, options.idempotencyKey]);
        refunds.push({ status: "succeeded", ...asks });
      },
    },
    subscriptionSchedules: {
      create: async (fields) => (asked.push(["schedule", fields]),
        { id: "sched_2", phases: [{ start_date: 1797400000, end_date: 1800000000, items: subscriptions.sub_team.items.data.map(({ price: { id }, quantity }) => ({ price: id, quantity })) }] }),
      update: async (id, fields) => (asked.push(["phases", id, fields]), (subscriptions.sub_team.schedule = id)),
      release: async (id) => (asked.push(["release", id]), (subscriptions.sub_team.schedule = null)),
    },
    checkout: { sessions: {
      list: async () => ({ data: sessions }),
      expire: async (id) => asked.push(["expire", id]),
      create: async (fields) => (asked.push(["checkout", fields]), { client_secret: "secret" }),
      retrieve: async () => ({ status: "complete", subscription: "sub_team", metadata: { qbg_team: team } }),
    } },
  };
  const personal = [];
  const alerts = [];
  const service = {
    rpc: async (name) => name === "salon_plan_state"
      ? { data: closed ? null : { name: "Studio Q. https://evil.example", people: salon.people, plan: saved, given, own_plans: own }, error: null }
      : { data: [team], error: null },
    from: (table) => {
      if (table === "Subscriptions") return { update: (row) => ({ eq: async (_, id) => (personal.push([id, row.status]), { error: null }) }) };
      assert.equal(table, "salon_plans");
      const done = Promise.resolve({ error: null });
      done.eq = () => done;
      const save = (row) => (saved = { ...saved, ...row }, done);
      return { upsert: save, update: save };
    },
  };
  const alertTeam = async (...alert) => alerts.push(alert);
  const loaded = importTS("lib/salon-plans.ts", {
    "@/lib/account-emails": noEmails, "@/lib/personal-plan": personalPlan(service, { alertTeam }),
    "server-only": {}, "@/lib/plan": plans, "@/lib/plan-prices": planPrices, "@/lib/plan-schedule": planSchedule, "@/lib/seo": { SITE_URL: site },
    "@/lib/email-design": emailDesign,
    "@/lib/mail": mailer(deliver ?? (async (message) => (mail.push(message), { accepted: [message.to.address] }))),
    "@/lib/salon/access": { salonService: () => service },
    stripe: class { constructor() { return stripe; } },
  });
  return { ...loaded, asked, mail, subscriptions, salon, stripe, personal, alerts, refunds, saved: () => saved };
}

test("a salon's bill has Teams, and a seat for each bookable person after two", async () => {
  const { settleSalonPlan, asked, saved, salon, subscriptions } = salonPlans({ people: 5 });
  const settle = async (people) => {
    salon.people = people;
    asked.length = 0;
    await settleSalonPlan(team, { subscriptionId: "sub_team" });
    return [asked.map(([, , change]) => change), saved().seats];
  };
  const change = (line) => ({ items: [line], proration_behavior: "create_prorations" });
  assert.deepEqual(await settle(5), [[change({ id: "si_seat", quantity: 3 })], 5]);
  const { billing_period: every, status, stripe_customer_id: customer, is_settled: settled, is_ending: ending, current_period_end: end } = saved();
  assert.deepEqual([every, status, customer, settled, ending, end], ["month", "active", "cus_team", true, false, "2027-01-15T08:00:00.000Z"]);
  // Doing it again, as Stripe's own event about that change does, asks for nothing.
  assert.deepEqual(await settle(5), [[], 5]);

  // Without extra seats their line goes, and Teams itself is never touched. Teams still covers two.
  assert.deepEqual(await settle(2), [[change({ id: "si_seat", deleted: true })], 2]);
  assert.deepEqual(await settle(1), [[], 2]);
  assert.deepEqual(subscriptions.sub_team.items.data.map(({ price, quantity }) => [price.id, quantity]), [[teamsPrice.id, 1]]);
  assert.deepEqual(await settle(3), [[change({ price: seatPrice.id, quantity: 1 })], 3]);
});

test("a seat isn't added at a price this site doesn't know", async () => {
  const { settleSalonPlan, asked, saved, stripe } = salonPlans({ people: 3, subscription: { items: teamLines(0) } });
  stripe.prices.list = async () => ({ data: [{ ...seatPrice, unit_amount: 999 }] });
  await assert.rejects(settleSalonPlan(team, { subscriptionId: "sub_team" }), /unavailable/);
  // What Stripe says about the plan is saved all the same, so the daily check tries again.
  assert.deepEqual([asked, saved().seats, saved().status], [[], 2, "active"]);
});

test("Teams that was given has no bill, and ends the plans of the people it covers", async () => {
  const own = [{ subscription_id: "sub_sam", email: "sam@example.org" }];
  const gift = salonPlans({ given: { ends_at: "2099-01-01T00:00:00Z" }, own });
  await gift.settleSalonPlan(team);
  assert.deepEqual(gift.asked.map(([what, id]) => [what, id]), [["release", "sched_1"], ["unused", "sub_sam"], ["refund", "pi_sub_sam"], ["cancel", "sub_sam"]]);
  assert.match(gift.mail[0].text, /now covers your BlendIQ/);
  assert.equal(gift.saved(), null);
  // One that ends can be paid for before it does. One that doesn't leaves nothing to buy.
  const manager = { id: "user-1", email: "sam@example.org" };
  assert.deepEqual(await gift.openSalonCheckout(team, manager, "month"), { clientSecret: "secret" });
  assert.equal(await salonPlans({ given: { ends_at: null } }).openSalonCheckout(team, manager, "month"), "given");
});

const teamYear = () => ({ items: teamLines(1, "year") });
test("a salon that pays by the year is charged for someone new right away", async () => {
  const grown = salonPlans({ people: 4, subscription: teamYear() });
  await grown.settleSalonPlan(team, { subscriptionId: "sub_team" });
  const change = { items: [{ id: "si_seat", quantity: 2 }], proration_behavior: "always_invoice" };
  assert.deepEqual(grown.asked.at(-1), ["update", "sub_team", { ...change, payment_behavior: "pending_if_incomplete" }]);
  assert.deepEqual([grown.saved().seats, grown.saved().billing_period], [4, "year"]);
  // The first extra seat is held back until it's paid for as well. Giving one up is only a credit.
  const first = salonPlans({ people: 3, subscription: { items: teamLines(0, "year") } });
  await first.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(first.asked.at(-1)[2], { items: [{ price: seatYear.id, quantity: 1 }], proration_behavior: "always_invoice", payment_behavior: "pending_if_incomplete" });
  const shrunk = salonPlans({ people: 2, subscription: teamYear() });
  await shrunk.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(shrunk.asked.at(-1)[2], { items: [{ id: "si_seat", deleted: true }], proration_behavior: "always_invoice" });

  // A card that's declined leaves the plan as it was, so nobody else loses Pro. It isn't tried again until that invoice is settled.
  const declined = salonPlans({ people: 4, subscription: teamYear(), decline: () => ({ pending_update: { expires_at: 1 } }) });
  await declined.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual([declined.saved().seats, declined.saved().status], [3, "active"]);
  declined.asked.length = 0;
  await declined.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(declined.asked, []);

  // Stripe can't hold a change back for a bank account, so that one is charged as usual.
  const bank = salonPlans({ people: 4, subscription: teamYear(), decline: ({ payment_behavior }) => {
    if (payment_behavior) throw Object.assign(new Error("Not for this payment method."), { type: "StripeInvalidRequestError" });
  } });
  await bank.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(bank.asked.at(-1), ["update", "sub_team", change]);
  assert.equal(bank.saved().seats, 4);

  // Nothing more is charged while an earlier payment is owed.
  const owing = salonPlans({ people: 4, subscription: { ...teamYear(), status: "past_due" } });
  await owing.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual([owing.asked, owing.saved().status], [[], "past_due"]);

  // Whether the salon has paid is saved even when Stripe can't change the seats.
  const down = salonPlans({ people: 4, subscription: { status: "past_due" }, decline: () => { throw new Error("Stripe is down"); } });
  await assert.rejects(down.settleSalonPlan(team, { subscriptionId: "sub_team" }), /Stripe is down/);
  assert.deepEqual([down.saved().status, down.saved().seats], ["past_due", 3]);
});

test("a salon goes over to months when its year is up, with the team it has by then", async () => {
  const { settleSalonPlan, asked, salon, subscriptions } = salonPlans({ subscription: { ...teamYear(), metadata: { qbg_team: team, qbg_next_period: "month" } } });
  await settleSalonPlan(team, { subscriptionId: "sub_team" });
  const phases = (extra, discounts) => ["phases", "sched_2", {
    end_behavior: "release", proration_behavior: "none",
    phases: [
      { items: [{ price: seatYear.id, quantity: extra }, { price: teamsYear.id, quantity: 1 }], ...discounts, start_date: 1797400000, end_date: 1800000000 },
      { items: [{ price: teamsPrice.id, quantity: 1 }, { price: seatPrice.id, quantity: extra }], ...discounts, duration: { interval: "month", interval_count: 1 } },
    ],
  }];
  assert.deepEqual(asked.splice(0), [["schedule", { from_subscription: "sub_team" }], phases(1)]);
  await settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(asked, []);
  // Stripe would put back the seats that the schedule was made with, so it's made again. What someone
  // took off the bill by hand stays, though Stripe drops it from a phase that doesn't name it.
  salon.people = 4;
  subscriptions.sub_team.discounts = ["di_hand"];
  await settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(asked.map(([what]) => what), ["release", "update", "schedule", "phases"]);
  assert.deepEqual(asked.at(-1), phases(2, { discounts: [{ discount: "di_hand" }] }));
  // One that was lost is made again, and one for a plan that ends isn't.
  subscriptions.sub_team.schedule = null;
  asked.length = 0;
  await settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(asked.map(([what]) => what), ["schedule", "phases"]);
  Object.assign(subscriptions.sub_team, { schedule: null, cancel_at_period_end: true });
  asked.length = 0;
  await settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(asked, []);
});

test("someone's own plan ends once their salon pays, and unused time is refunded", async () => {
  const own = [{ subscription_id: "sub_sam", email: "sam@example.org" }];
  const { settleSalonPlan, asked, mail, saved, personal } = salonPlans({ own });
  await settleSalonPlan(team, { subscriptionId: "sub_team" });
  // The refund comes first, so that a plan never ends without it.
  assert.deepEqual(asked, [
    ["release", "sched_1"], ["unused", "sub_sam"], ["refund", "pi_sub_sam", 450, "ended-plan-sub_sam-pi_sub_sam"], ["cancel", "sub_sam"],
  ]);
  assert.deepEqual(personal, [["sub_sam", "canceled"]]);
  assert.deepEqual(mail.map(({ to }) => to.address), ["sam@example.org"]);
  assert.match(mail[0].text, /now covers your BlendIQ.*BlendIQ Pro has ended.*refunded \$4\.50/);
  assert.doesNotMatch(mail[0].subject + mail[0].text, /evil\.example/);
  assert.equal(saved().is_settled, true);
  // Doing it again finds nothing left to end.
  asked.length = mail.length = 0;
  await settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual([asked, mail], [[], []]);

  // One that was going to end anyway is refunded as well. One that's owed for isn't collected any more.
  const others = salonPlans({ own: [{ subscription_id: "sub_ending", email: "bea@example.org" }, { subscription_id: "sub_owing", email: "kit@example.org" }] });
  await others.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(others.asked.map(([what, id]) => [what, id]), [
    ["unused", "sub_ending"], ["refund", "pi_sub_ending"], ["cancel", "sub_ending"], ["cancel", "sub_owing"], ["void", "in_open"],
  ]);
  assert.doesNotMatch(others.mail[1].text, /refund/);

  // Not while the salon's payment is failing, or once it has chosen to stop.
  for (const subscription of [{ status: "past_due" }, { cancel_at_period_end: true }]) {
    const other = salonPlans({ own, subscription });
    await other.settleSalonPlan(team, { subscriptionId: "sub_team" });
    assert.deepEqual(other.asked, []);
  }

  // If one can't be stopped, it's tried again later. An email that fails isn't a reason to.
  mock.method(console, "error", () => {});
  const unlucky = salonPlans({ own: [{ subscription_id: "sub_missing", email: null }] });
  await assert.rejects(unlucky.settleSalonPlan(team, { subscriptionId: "sub_team" }));
  assert.deepEqual([unlucky.saved().status, unlucky.saved().is_settled], ["active", false]);
  assert.equal(await unlucky.settleBehind(), 1);
  const silent = salonPlans({ own, deliver: async () => { throw new Error("SMTP is down."); } });
  await silent.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.equal(silent.saved().is_settled, true);
});

test("a refund is never more than was paid, and never made twice", async () => {
  mock.method(console, "error", () => {});
  const own = [{ subscription_id: "sub_sam", email: "sam@example.org" }];
  const payment = (id, amount_paid, status = "paid") => ({ payments: { data: [{ status, amount_paid, payment: { type: "payment_intent", payment_intent: id } }] } });
  const settle = async (options) => {
    const salon = salonPlans({ own, ...options });
    await salon.settleSalonPlan(team, { subscriptionId: "sub_team" }).catch((error) => (salon.error = error));
    return { ...salon, refunded: salon.asked.filter(([what]) => what === "refund").map(([, id, cents]) => [id, cents]) };
  };
  // An upgrade in the middle of a month is paid for apart from the month itself.
  assert.deepEqual((await settle({ unused: 1500, paid: [payment("pi_upgrade", 1000), payment("pi_month", 899)] })).refunded, [["pi_upgrade", 1000], ["pi_month", 500]]);
  assert.deepEqual((await settle({ unused: 9999 })).refunded, [["pi_sub_sam", 1899]]);
  assert.deepEqual((await settle({ unused: 0 })).refunded, []);
  // Paid with credit from Stripe, or not through yet.
  assert.deepEqual((await settle({ paid: [{ payments: { data: [] } }, payment("pi_open", 899, "open")] })).refunded, []);

  // It stopped halfway last time, after the refund. The email still says what they got.
  const halfway = salonPlans({ own });
  halfway.refunds.push({ payment_intent: "pi_sub_sam", amount: 451, status: "succeeded", metadata: { qbg_ended_plan: "sub_sam" } });
  await halfway.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(halfway.asked.map(([what]) => what), ["release", "unused", "cancel"]);
  assert.match(halfway.mail[0].text, /refunded \$4\.51/);
  // Someone in support refunded part of it by hand.
  const byHand = salonPlans({ own, unused: 1899 });
  byHand.refunds.push({ payment_intent: "pi_sub_sam", amount: 1800, status: "succeeded" }, { payment_intent: "pi_sub_sam", amount: 1899, status: "failed" });
  await byHand.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(byHand.asked.find(([what]) => what === "refund").slice(1, 3), ["pi_sub_sam", 99]);
  // The webhook and the page got here in the same second, and the other one was first.
  const same = () => Object.assign(new Error("Keys for idempotent requests…"), { type: "StripeIdempotencyError" });
  const raced = salonPlans({ own, refund: () => {
    raced.refunds.push({ payment_intent: "pi_sub_sam", amount: 451, status: "succeeded", metadata: { qbg_ended_plan: "sub_sam" } });
    throw same();
  } });
  await raced.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual([raced.refunds.length, raced.subscriptions.sub_sam.status], [1, "canceled"]);
  assert.match((await settle({ refund: () => { throw same(); } })).error.message, /idempotent/);

  // A payment that can't be refunded doesn't keep the plan going. It runs out, and a person looks at it.
  const refused = await settle({ refund: () => { throw Object.assign(new Error("This charge is disputed."), { type: "StripeInvalidRequestError" }); } });
  assert.deepEqual(refused.asked.at(-1), ["update", "sub_sam", { cancel_at_period_end: true }]);
  assert.equal(refused.saved().is_settled, true);
  assert.match(refused.alerts[0].join(" "), /refund.*sub_sam.*disputed/i);
  assert.match(refused.mail[0].text, /won’t renew.*be in touch/);
  // Stripe being down is another matter: nothing has ended, and it's all tried again.
  const down = await settle({ refund: () => { throw new Error("Stripe is down"); } });
  assert.deepEqual([down.error.message, down.saved().is_settled, down.subscriptions.sub_sam.status], ["Stripe is down", false, "active"]);
});

test("a salon's plan is never mixed up with another one", async () => {
  await assert.rejects(salonPlans({ subscription: { metadata: { qbg_team: "other" } } }).settleSalonPlan(team, { subscriptionId: "sub_team" }), /another salon/);
  // News of an earlier plan that ended.
  const plan = { stripe_customer_id: "cus_team", stripe_subscription_id: "sub_new", status: "active" };
  const late = salonPlans({ plan, subscription: { status: "canceled" } });
  await late.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(late.saved(), plan);
  // A salon that was closed isn't charged any more.
  const gone = salonPlans({ closed: true });
  await gone.settleSalonPlan(team, { subscriptionId: "sub_team" });
  assert.deepEqual(gone.asked, [["cancel", "sub_team", { prorate: true }]]);
  // Someone's own plan is never saved from a team's, or the other way around.
  const settleSalonPlan = mock.fn(async () => {});
  for (const event of [
    { type: "checkout.session.completed", data: { object: { mode: "subscription", subscription: "sub_team", metadata: { qbg_team: team } } } },
    { type: "customer.subscription.updated", data: { object: { id: "sub_team" } } },
  ]) {
    const handler = billingRoute("stripe/webhook", null, {
      webhooks: { constructEvent: () => event }, settleSalonPlan,
      subscriptions: { retrieve: async (id) => ({ id, status: "active", metadata: { qbg_team: team }, items: { data: [{ price }] } }) },
      db: { from: () => assert.fail("A team's plan was saved as someone's own.") },
    });
    assert.equal((await handler(post({}, { "stripe-signature": "test" }))).status, 200);
  }
  assert.deepEqual(settleSalonPlan.mock.calls.map((call) => call.arguments), Array(2).fill([team, { subscriptionId: "sub_team" }]));
});

test("a team's checkout is for everyone on it, and only one is open", async () => {
  const manager = { id: "user-1", email: "sam@example.org" };
  const { openSalonCheckout, finishSalonCheckout, asked, saved } = salonPlans({ people: 4, sessions: [{ id: "cs_old" }] });
  assert.deepEqual(await openSalonCheckout(team, manager, "month"), { clientSecret: "secret" });
  const [[, customer], expired, [, session]] = asked;
  assert.deepEqual(customer.metadata, { qbg_team: team });
  assert.deepEqual(expired, ["expire", "cs_old"]);
  assert.deepEqual([session.line_items, session.discounts], [[{ price: teamsPrice.id, quantity: 1 }, { price: seatPrice.id, quantity: 2 }], undefined]);
  assert.deepEqual([session.customer, session.metadata, session.subscription_data.metadata], ["cus_team", { qbg_team: team }, { qbg_team: team }]);
  // With someone's id on it, the webhook would make it their own plan.
  assert.equal(session.client_reference_id, undefined);

  await finishSalonCheckout(team, "cs_test_1");
  assert.equal(saved().status, "active");
  await assert.rejects(finishSalonCheckout("other", "cs_test_1"), /isn’t finished/);
  assert.equal(await openSalonCheckout(team, manager, "month"), "paying");

  const byYear = salonPlans({ people: 1 });
  await byYear.openSalonCheckout(team, manager, "year");
  assert.deepEqual(byYear.asked.at(-1)[1].line_items, [{ price: teamsYear.id, quantity: 1 }]);
});

test("someone whose salon pays has nothing to buy until it stops", async () => {
  const services = { prices: { list: priceList }, checkout: { sessions: { create: async () => ({ client_secret: "secret" }) } } };
  const buy = async (endsAt, plan) => (await billingRoute("checkout", { ...account, paidBy: { name: "Studio", endsAt } }, services)(post({ plan }))).status;
  assert.deepEqual([await buy(null, "pro"), await buy("2099-01-01T00:00:00Z", "pro")], [409, 200]);
});

test("a plan that wasn't bought here counts as one, for as long as BlendIQ says it does", async () => {
  const lookUp = async (row, seat = null) => {
    const { getBillingAccount } = importTS("lib/billing.ts", {
      "server-only": {}, "@/lib/plan": plans, "@/lib/auth": { getCurrentUser: async () => account.user },
      "@/app/supabase/server": async () => ({
        from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row }) }) }) }),
        rpc: async () => ({ data: seat && { name: "Studio", ends_at: null, tier: seat } }),
      }),
    });
    return getBillingAccount();
  };
  const row = { status: "active", tier: "pro", has_teams: false, expires_at: null, stripe_customer_id: null, stripe_subscription_id: null };
  const later = "2099-01-01T18:00:00+00:00";
  const givenTo = async (changes, seat) => (await lookUp({ ...row, ...changes }, seat)).given;

  assert.deepEqual(await givenTo(), { plan: "pro", endsAt: null });
  assert.deepEqual(await givenTo({ expires_at: later }), { plan: "pro", endsAt: later });
  assert.deepEqual(await givenTo({ has_teams: true, expires_at: later }), { plan: "teams", endsAt: later });
  assert.deepEqual(await givenTo({ tier: "Tester" }), { plan: "pro", endsAt: null });
  // They had a card here once, and were given a plan since.
  assert.deepEqual(await givenTo({ stripe_customer_id: "cus_1" }), { plan: "pro", endsAt: null });
  for (const none of [{ expires_at: "2020-01-01T00:00:00Z" }, { status: "canceled" }, { tier: "free" }, { stripe_subscription_id: "sub_1" }, { stripe_subscription_id: "sub_1", has_teams: true }]) {
    assert.equal(await givenTo(none), null);
  }
  assert.equal((await lookUp(null)).given, null);
  // A payment that failed has a week. After that it's only something to fix.
  const failed = (days) => ({ ...row, status: "past_due", past_due_since: new Date(Date.now() - days * 864e5).toISOString() });
  assert.deepEqual([(await lookUp(failed(2))).given?.plan, (await lookUp(failed(8))).given], ["pro", null]);
  assert.equal(Math.round((Date.parse((await lookUp(failed(2))).graceEndsAt) - Date.now()) / 864e5), 5);
  assert.equal((await lookUp(row)).graceEndsAt, null);
  // A plan that has ended isn't more than what their salon gives them.
  assert.deepEqual((await lookUp(row, "pro")).paidBy, { name: "Studio", endsAt: null });
  assert.equal((await lookUp(row)).paidBy, null);

  assert.equal(plans.describeGiven({ plan: "pro", endsAt: null }), "You have BlendIQ Pro at no cost.");
  // It's still January 1 in the salon's time zone.
  assert.equal(plans.describeGiven({ plan: "pro", endsAt: "2027-01-02T02:44:42Z" }), "You have BlendIQ Pro until January 1, 2027, at no cost.");
});

test("nobody can buy a plan they were given, unless it's going to end", async () => {
  const services = { prices: { list: priceList }, checkout: { sessions: { create: mock.fn(async () => ({ client_secret: "secret" })) } } };
  const buy = async (given, plan) => {
    const response = await billingRoute("checkout", { ...account, given }, services)(post({ plan }));
    return [response.status, (await response.json()).error];
  };
  const nothingToBuy = (plan) => [409, `You have BlendIQ ${plan} at no cost. There’s nothing to buy.`];
  assert.deepEqual(await buy({ plan: "pro", endsAt: null }, "pro"), nothingToBuy("Pro"));
  assert.deepEqual(await buy({ plan: "teams", endsAt: null }, "pro"), nothingToBuy("Teams"));
  assert.equal(services.checkout.sessions.create.mock.callCount(), 0);
  assert.equal((await buy({ plan: "pro", endsAt: "2099-01-01T00:00:00Z" }, "pro"))[0], 200);
  assert.equal((await buy(null, "pro"))[0], 200);
});

test("BlendIQ can say that a team changed, and the daily check needs its secret", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  let user = account.user;
  const settleAfterChange = mock.fn(async () => {});
  const settleBehind = mock.fn(async () => 0);
  const alertTeam = mock.fn(async () => {});
  const sendWaitingEmails = mock.fn(async () => {});
  mock.method(console, "error", () => {});
  const { POST, GET } = importTS("app/api/salon-plans/route.ts", {
    "@/lib/account-emails": { sendWaitingEmails }, "@/lib/site-alerts": { alertTeam },
    "@/lib/salon-plans": { settleAfterChange, settleBehind },
    "@supabase/supabase-js": { createClient: () => ({ auth: { getUser: async () => ({ data: { user } }) } }) },
  });
  const signedIn = { authorization: "Bearer example-token" };
  assert.equal((await POST(post({ organizationId: team }))).status, 401);
  assert.equal((await POST(post({ organizationId: "1" }, signedIn))).status, 400);
  assert.equal((await POST(post({ organizationId: team }, signedIn))).status, 200);
  user = null;
  assert.equal((await POST(post({ organizationId: team }, signedIn))).status, 401);
  assert.deepEqual(settleAfterChange.mock.calls.map((call) => call.arguments), [[team]]);

  const daily = (authorization) => GET(new Request(site, { headers: authorization ? { authorization } : {} }));
  // Without a secret, "undefined" must not be one.
  assert.equal((await daily("Bearer undefined")).status, 401);
  process.env.CRON_SECRET = "example-secret";
  for (const wrong of [undefined, "Bearer wrong", "example-secret"]) assert.equal((await daily(wrong)).status, 401);
  assert.equal(settleBehind.mock.callCount(), 0);
  assert.equal((await daily("Bearer example-secret")).status, 200);
  assert.deepEqual([alertTeam.mock.callCount(), sendWaitingEmails.mock.callCount()], [0, 1]);
  // Whoever runs the site hears about a bill that can't be put right, and people still get their emails.
  settleBehind.mock.mockImplementation(async () => 2);
  assert.equal((await daily("Bearer example-secret")).status, 500);
  assert.match(alertTeam.mock.calls[0].arguments.join(" "), /2 salons’ bills/);
  assert.equal(sendWaitingEmails.mock.callCount(), 2);
  settleBehind.mock.mockImplementation(async () => { throw new Error("Database down"); });
  assert.equal((await daily("Bearer example-secret")).status, 500);
  assert.match(alertTeam.mock.calls[1].arguments.join(" "), /didn’t run.*Database down/);
});

// Someone on a BlendIQ plan, with a Stripe that remembers what it was asked to do.
function onPlan(billed, changes = {}) {
  const subscription = {
    id: "sub_1", status: "active", cancel_at: null, cancel_at_period_end: false, pending_update: null, schedule: null,
    items: { data: [{ id: "si_1", price: billed, quantity: 1, current_period_end: 1800000000 }] }, ...changes,
  };
  const asked = [];
  const record = (name, answer) => async (...args) => (asked.push([name, ...args]), typeof answer === "function" ? answer(...args) : answer);
  const stripe = {
    prices: { list: priceList },
    customers: { retrieve: async () => ({ invoice_settings: {} }) },
    invoices: { list: async () => ({ data: [] }), createPreview: record("preview", { amount_due: 512 }) },
    subscriptions: { retrieve: async () => subscription, update: record("update", { pending_update: null }) },
    subscriptionSchedules: {
      create: record("schedule", { id: "sched_1", phases: [{ start_date: 1797400000, end_date: 1800000000, items: [{ price: billed?.id, quantity: 1 }] }] }),
      update: record("phases", {}),
      release: record("release", {}),
    },
  };
  return { ...selfService(stripe), stripe, subscription, asked, names: () => asked.map(([name]) => name) };
}

test("a year is quoted, charged now and waits when the payment fails", async () => {
  const { getBillingOverview, changePlan, stripe, asked, names } = onPlan(price);
  const { plan } = await getBillingOverview("blendiq");
  assert.deepEqual([plan.current, plan.later], [proMonthly, []]);
  const { at } = plan.now[0];
  assert.deepEqual(plan.now, [{ ...proYearly, cents: 512, at }]);
  const [[, { subscription_details: quoted }]] = asked.splice(0);
  // A year starts today. Without that, Stripe keeps the old billing date and the first year is short.
  assert.deepEqual(quoted, { items: [{ id: "si_1", price: proYear.id }], proration_behavior: "always_invoice", proration_date: at, billing_cycle_anchor: "now" });

  // What they're charged for is exactly what they were quoted.
  assert.equal(await changePlan(plan.now[0], at), "changed");
  assert.deepEqual(asked.splice(0), [["update", "sub_1", { ...quoted, payment_behavior: "pending_if_incomplete" }]]);
  // A made-up or old quote is worked out again.
  for (const old of [1, 9999999999, null]) await changePlan(proYearly, old);
  assert.equal(asked.length, 3);
  for (const [, , { proration_date }] of asked) assert.ok(Math.abs(proration_date - Date.now() / 1000) < 60);
  stripe.subscriptions.update = async () => ({ pending_update: { expires_at: 1 } });
  assert.equal(await changePlan(proYearly, null), "unpaid");
  assert.ok(!names().includes("schedule"));
});

test("going back to months waits for the paid year to end and can be undone", async () => {
  const { getBillingOverview, changePlan, keepPlan, setPlanCancellation, stripe, subscription, asked, names } = onPlan(proYear);
  assert.deepEqual((await getBillingOverview("blendiq")).plan, { current: proYearly, now: [], later: [proMonthly], scheduled: null, awaitsPayment: false });
  asked.length = 0;
  assert.equal(await changePlan(proMonthly, null), "scheduled");
  assert.deepEqual(asked, [
    ["schedule", { from_subscription: "sub_1" }],
    ["phases", "sched_1", {
      end_behavior: "release", proration_behavior: "none",
      phases: [
        { items: [{ price: proYear.id, quantity: 1 }], start_date: 1797400000, end_date: 1800000000 },
        { items: [{ price: price.id, quantity: 1 }], duration: { interval: "month", interval_count: 1 } },
      ],
    }],
  ]);

  subscription.schedule = {
    id: "sched_1", current_phase: { start_date: 1797400000, end_date: 1800000000 },
    phases: [
      { start_date: 1797400000, end_date: 1800000000, items: [{ price: proYear }] },
      { start_date: 1800000000, end_date: 1802678400, items: [{ price }] },
    ],
  };
  assert.deepEqual((await getBillingOverview("blendiq")).plan, {
    current: proYearly, now: [], later: [], scheduled: { ...proMonthly, on: 1800000000 }, awaitsPayment: false,
  });
  asked.length = 0;
  await keepPlan();
  // Canceling replaces the change, because Stripe allows only one of them.
  await setPlanCancellation("blendiq", true, null);
  assert.deepEqual(names(), ["release", "release", "update"]);

  // A schedule that couldn't be finished isn't left behind.
  subscription.schedule = null;
  asked.length = 0;
  stripe.subscriptionSchedules.update = async () => { throw new Error("Stripe is down"); };
  await assert.rejects(changePlan(proMonthly, null), /Stripe is down/);
  assert.deepEqual(names(), ["schedule", "release"]);
});

test("plans only change when there is something to change", async () => {
  for (const [billed, to, changes] of [
    [price, proMonthly, {}],
    [price, proYearly, { status: "past_due" }],
    [price, proYearly, { cancel_at_period_end: true }],
    [price, proYearly, { pending_update: { expires_at: 1 } }],
    [{ ...price, lookup_key: "founders" }, proYearly, {}],
    [price, proYearly, { status: "canceled" }],
    // Teams isn't someone's own plan. It's turned on for a salon.
    [price, teamsMonthly, {}],
    [price, teamsYearly, {}],
  ]) {
    const { changePlan, asked } = onPlan(billed, changes);
    await assert.rejects(changePlan(to, null));
    assert.deepEqual(asked, []);
  }
  // Without a price to show, nobody is offered the year.
  const { getBillingOverview, stripe } = onPlan(price);
  mock.method(console, "error", () => {});
  stripe.invoices.createPreview = async () => { throw new Error("Stripe is down"); };
  assert.deepEqual((await getBillingOverview("blendiq")).plan.now, []);
  assert.equal((await onPlan(price, { pending_update: {} }).getBillingOverview("blendiq")).plan.awaitsPayment, true);
});

test("invoice PDFs download from this site and hide every failure as not found", async () => {
  mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url, "https://stripe.example/pdf");
    return new Response("%PDF", { headers: { "set-cookie": "stripe=1" } });
  });
  const billing = selfService({
    invoices: { retrieve: async (id) => ({ id, customer: account.customerId, number: 'QBG"-001', invoice_pdf: "https://stripe.example/pdf" }) },
  });
  const { GET } = importTS("app/account/billing/invoices/[scope]/[invoiceId]/route.ts", { "@/lib/self-service-billing": billing });
  const get = (scope, invoiceId) => GET(new Request(site), { params: Promise.resolve({ scope, invoiceId }) });
  const response = await get("blendiq", "in_1");
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "%PDF");
  assert.equal(response.headers.get("content-disposition"), 'attachment; filename="QBG-001.pdf"');
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.equal(response.headers.get("set-cookie"), null);
  for (const [scope, id] of [["rent", "in_1"], ["other", "in_1"], ["blendiq", "sub_1"]])
    assert.equal((await get(scope, id)).status, 404);
});

test("checkout phone numbers are normalized before Stripe sees them", () => {
  const { toE164 } = importTS("lib/phone.ts");
  for (const value of ["(812) 555-0100", "1-812-555-0100", "+1 812 555 0100"]) assert.equal(toE164(value), "+18125550100");
  assert.equal(toE164("+44 20 7946 0958"), "+442079460958");
  for (const value of ["", "555-0100", "112 555 0100", "+", "+0123456789"]) assert.equal(toE164(value), null);
});

test("no page sends customers to a Stripe-hosted session", () => {
  const files = ["app", "components", "lib", "utils"].flatMap((directory) =>
    fs.readdirSync(new URL("../" + directory, import.meta.url), { recursive: true })
      .filter((name) => /\.tsx?$/.test(name)).map((name) => `${directory}/${name}`));
  assert.ok(files.length > 50);
  for (const file of files) {
    const source = fs.readFileSync(new URL("../" + file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /billingPortal|hosted_invoice_url|success_url|cancel_url|session\.url/, file);
  }
});

test("webhook requires both a signing secret and a valid signature before database access", async () => {
  const handler = billingRoute("stripe/webhook", null, {
    webhooks: {
      constructEvent() {
        throw new Error("invalid");
      },
    },
  });
  assert.equal((await handler(post({}))).status, 400);
  assert.equal((await handler(post({}, { "stripe-signature": "invalid" }))).status, 400);
  delete process.env.STRIPE_WEBHOOK_SECRET;
  assert.equal((await handler(post({}, { "stripe-signature": "invalid" }))).status, 503);
});
test("webhook maps completed sessions to the unique user row and scopes later events to the subscription", async () => {
  const upsert = mock.fn(async () => ({ error: null }));
  const eq = mock.fn(async () => ({ error: null }));
  const update = mock.fn(() => ({ eq }));
  let billed = price;
  const event = {
    type: "checkout.session.completed",
    data: { object: { client_reference_id: account.user.id, subscription: "sub_1", mode: "subscription" } },
  };
  const services = {
    webhooks: { constructEvent: () => event },
    subscriptions: {
      retrieve: async (id) => ({
        id,
        customer: account.customerId,
        status: "active",
        items: { data: [{ price: billed, current_period_end: 1234567890 }] },
      }),
    },
    db: {
      from(table) {
        assert.equal(table, "Subscriptions");
        return { upsert, update, select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) };
      },
    },
  };
  const handler = billingRoute("stripe/webhook", null, services);
  const notify = () => handler(post({}, { "stripe-signature": "test" }));
  assert.equal((await notify()).status, 200);
  const [row, options] = upsert.mock.calls[0].arguments;
  assert.equal(row.user_id, account.user.id);
  assert.equal(row.stripe_subscription_id, "sub_1");
  assert.equal(row.stripe_customer_id, account.customerId);
  assert.equal(options.onConflict, "user_id");
  // A beta or gifted plan's end date must not lock someone who now pays.
  assert.equal(row.expires_at, null);
  assert.equal(row.tier, "pro");
  event.type = "customer.subscription.deleted";
  event.data.object = { id: "sub_old" };
  assert.equal((await notify()).status, 200);
  assert.deepEqual(eq.mock.calls[0].arguments, ["stripe_subscription_id", "sub_old"]);
  assert.equal(update.mock.calls[0].arguments[0].expires_at, null);
  assert.equal(upsert.mock.callCount(), 1);

  // A price this site doesn't know changes nothing about the plan, and neither does one that only a salon has.
  event.type = "customer.subscription.updated";
  for (const [at, one] of [{ ...price, lookup_key: "founders" }, teamsPrice].entries()) {
    billed = one;
    await notify();
    assert.equal("tier" in update.mock.calls[at + 1].arguments[0], false);
  }
  // Neither a checkout for something else nor one for a salon is mistaken for Pro.
  event.type = "checkout.session.completed";
  event.data.object = { client_reference_id: account.user.id, subscription: "sub_1", mode: "subscription" };
  await notify();
  assert.equal(upsert.mock.callCount(), 1);
  // A plan paid by the year is the same plan.
  billed = proYear;
  await notify();
  assert.equal(upsert.mock.calls[1].arguments[0].tier, "pro");
});

const shopId = "00000000-0000-4000-8000-000000000001";
const teamPeople = () => importTS("lib/team-people.ts", {
  "@/lib/organizations": { organizationPath, offerTo: ({ email }, invitations) => invitations.find((one) => one.email === email?.toLowerCase()) },
  "@/lib/team-terms": teamTerms, "@/lib/utils": utils,
});

// Run the actions that add and remove people at Quantum Beauty Group, recording what each of them asks for.
function personActions({ people = [], members = [], running = false, refuse = {}, roster = null } = {}) {
  const { createClient } = load("@supabase/supabase-js");
  const service = createClient("https://db.example", "mock");
  const [logins, rentals, asked, emailed] = [[], [], [], []];
  mock.method(globalThis, "fetch", async (url, request) => {
    const path = new URL(url).pathname;
    const body = request.body && JSON.parse(request.body);
    if (path === "/rest/v1/business_locations") return Response.json([{ id: shopId }]);
    if (path === "/rest/v1/salon_accounts" && request.method === "GET") return Response.json(roster ? [roster] : []);
    if (path === "/rest/v1/salon_accounts" && request.method === "POST") {
      if (refuse.rental) return Response.json(refuse.rental, { status: 400 });
      rentals.push(body);
      return Response.json({ id: "portal-1" });
    }
    if (request.method === "PATCH") {
      asked.push([path.split("/").at(-1), body, new URL(url).searchParams.get("id")]);
      return Response.json({ renter_id: "booth-1" });
    }
    assert.equal(path, "/auth/v1/admin/users");
    logins.push(body);
    if (refuse.login) return Response.json({ error_code: refuse.login, message: "No" }, { status: 422 });
    return Response.json(account.user);
  });
  const invitePending = mock.fn(async () => refuse.email ? { error: "Email delivery failed. Choose Resend link on their page." } : { success: "Setup link sent." });
  const context = { user: account.user, membership: { role: "owner", organizationName: "QBG" }, organizationId: "qbg" };
  const access = { salonService: () => service, requireSalonManager: async () => context };
  const password = importTS("lib/salon/password.ts");
  const actions = importTS("app/account/organizations/person-actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { notFound() { throw new Error("Not found"); } },
    "@/lib/booth-rentals": booth, "@/lib/business-locations": { LOCATIONS_PATH: "/locations" }, "@/lib/invite-emails": importTS("lib/invite-emails.ts"),
    "@/lib/organization-invitations": { emailInvitation: async (invitation) => (emailed.push(invitation), "sent") },
    "@/lib/organizations": {
      organizationPath, requireOrganizationManager: async () => context, getOrganizationPeople: async () => ({ members, invitations: [] }),
    },
    "@/lib/salon/access": access,
    "@/lib/salon/contracts": { hasRunningContract: async () => running },
    "@/lib/salon/invitations": { invitePending },
    "@/lib/salon/onboarding": importTS("lib/salon/onboarding.ts", {
      "server-only": {}, "@/lib/booth-rentals": booth, "@/lib/salon/access": access, "@/lib/salon/password": password, "@/lib/utils": utils,
    }),
    "@/lib/salon/password": password,
    "@/lib/team-directory": { getTeamDirectory: async () => ({ people }) },
    "@/lib/team-functions": {
      callTeam: async (name, args) => (asked.push([name, args]), refuse.team ? { error: refuse.team } : { data: "invitation-1" }),
    },
    "@/lib/team-terms": teamTerms, "@/lib/utils": utils,
    "./actions": {
      invitePeople: async (...args) => (asked.push(["invitePeople", args[2].get("emails")]), { success: "Invitation sent." }),
      removeMember: async (organizationId, id) => (asked.push(["removeMember", id]), refuse.remove ? { error: refuse.remove } : { success: "Gone." }),
    },
  });
  return { ...actions, logins, rentals, asked, emailed, invitePending };
}
const newRenter = {
  emails: account.user.email, first_name: "Sam", last_name: "Gray", location_id: shopId, employment_type: "booth_renter", role: "stylist", billing: "individual",
};
const strong = { method: "password", password: "Stronger123!", confirm: "Stronger123!" };

test("one form adds a renter to BlendIQ and the salon portal, with one email", async () => {
  const { addPerson, logins, rentals, asked, emailed, invitePending } = personActions();
  const add = (fields) => addPerson("qbg", {}, formOf({ ...newRenter, method: "email", ...fields }));
  assert.ok((await add()).success);
  assert.deepEqual(asked, [["invite_team_member", { p_organization_id: "qbg", p_email: account.user.email, ...asArguments(renting) }]]);
  // They choose their own password, from the link in their setup email.
  assert.equal("password" in logins[0], false);
  assert.deepEqual([logins[0].email_confirm, logins[0].app_metadata.qbg_salon_invite], [false, "qbg"]);
  assert.deepEqual([rentals[0].activated_at, rentals[0].location_id, rentals[0].role], [null, shopId, "booth_renter"]);
  assert.deepEqual(invitePending.mock.calls[0].arguments, ["qbg", "portal-1"]);
  assert.equal(emailed.length, 0);

  // Someone who only rents isn't asked to join BlendIQ.
  assert.ok((await add({ on_blendiq: "no" })).success);
  assert.equal(asked.length, 1);
  assert.equal(rentals.length, 2);

  assert.match((await add({ emails: "a@example.org, b@example.org" })).error, /one at a time/);
  assert.match((await add({ first_name: "" })).error, /first and last name/);
  assert.match((await add({ location_id: "elsewhere" })).error, /Choose a salon/);
  assert.equal(rentals.length, 2);
  await assert.rejects(addPerson("another-salon", {}, formOf(newRenter)), /Not found/);
});

test("a password makes a login that works right away, and joining BlendIQ is still theirs to accept", async () => {
  const { addPerson, logins, rentals, asked, emailed, invitePending } = personActions();
  const add = (fields) => addPerson("qbg", {}, formOf({ ...newRenter, ...strong, ...fields }));
  assert.match((await add({ password: "short", confirm: "short" })).error, /at least 8/);
  assert.match((await add({ confirm: "typo" })).error, /match/);
  assert.equal(asked.length + logins.length, 0);

  assert.match((await add()).success, /can sign in now.*BlendIQ invitation/);
  assert.deepEqual([logins[0].password, logins[0].email_confirm], ["Stronger123!", true]);
  assert.ok(rentals[0].activated_at);
  assert.equal(emailed[0].invitation_id, "invitation-1");
  // People on commission can have one too, without a booth.
  assert.ok((await add(commission)).success);
  assert.deepEqual([logins.length, rentals.length, emailed.length], [2, 1, 2]);
  assert.equal(invitePending.mock.callCount(), 0);
  // Without one, they get the invitation that any salon sends.
  await addPerson("qbg", {}, formOf({ emails: "a@example.org b@example.org", ...commission }));
  assert.deepEqual(asked.at(-1), ["invitePeople", "a@example.org b@example.org"]);
});

test("nobody is left half added", async () => {
  const add = (options, fields) => {
    const actions = personActions(options);
    return actions.addPerson("qbg", {}, formOf({ ...newRenter, ...fields })).then((result) => ({ ...actions, result }));
  };
  // BlendIQ said no, so there's no login either.
  const refused = await add({ refuse: { team: "This person is already on your team." } });
  assert.deepEqual([refused.result.error, refused.logins.length], ["This person is already on your team.", 0]);
  // Without a way to sign in, the invitation is taken back.
  for (const [refuse, fields, message] of [
    [{ login: "weak_password" }, strong, /uppercase/], [{ login: "email_exists" }, strong, /already has a login/],
    [{ rental: { code: "23505", message: "duplicate" } }, {}, /already have a salon portal login/],
  ]) {
    const failed = await add({ refuse }, fields);
    assert.match(failed.result.error, message);
    assert.deepEqual(failed.asked.at(-1), ["withdraw_team_invitation", { p_invitation_id: "invitation-1" }]);
  }
  // Someone with a login keeps their password, and the link asks for it.
  const existing = await add({ refuse: { login: "email_exists" } });
  assert.ok(existing.result.success);
  assert.equal(existing.rentals[0].user_id, null);
  assert.match((await add({ roster: { status: "archived" } })).result.error, /rented a booth here before/);
  // Someone on BlendIQ gets a booth from their own page, so they're never here twice.
  const twice = await add({ members: [{ user_id: "sam", email: account.user.email.toUpperCase() }] }, { on_blendiq: "no" });
  assert.match(twice.result.error, /already on your team/);
  assert.deepEqual([twice.logins.length, twice.rentals.length], [0, 0]);
  // They're added, so there's only the email to send again.
  const undelivered = await add({ refuse: { email: true } });
  assert.deepEqual([undelivered.result.saved, undelivered.result.error], [true, undefined]);
  assert.match(undelivered.result.warning, /Resend link/);
});

test("removing someone takes them off BlendIQ and the portal, unless their contract is running", async () => {
  const member = { member_id: "member-1" };
  const portal = { id: "portal-1", status: "active", renter_id: "booth-1" };
  const both = { user_id: "bea", member, offer: null, account: portal };
  const remove = async (person, options) => {
    const actions = personActions({ people: [person], ...options });
    return { result: await actions.removePerson("qbg", "bea"), asked: actions.asked };
  };
  const gone = await remove(both);
  assert.ok(gone.result.success);
  assert.deepEqual(gone.asked.map(([name]) => name), ["removeMember", "salon_accounts", "booth_renters"]);
  assert.ok(gone.asked[1][1].archived_at);
  assert.deepEqual(gone.asked[2].slice(1), [{ status: "inactive" }, "eq.booth-1"]);

  const running = await remove(both, { running: true });
  assert.match(running.result.error, /contract is still running/);
  assert.deepEqual(running.asked, []);
  // If BlendIQ keeps them, so does the portal.
  const kept = await remove(both, { refuse: { remove: "Only the owner can do that." } });
  assert.deepEqual([kept.result.error, kept.asked.length], ["Only the owner can do that.", 1]);
  // Someone who only rents, with an invitation to BlendIQ they haven't answered.
  const renter = await remove({ ...both, member: null, offer: { invitation_id: "invitation-1" } });
  assert.deepEqual(renter.asked.map(([name]) => name), ["withdraw_team_invitation", "salon_accounts", "booth_renters"]);
  // Other salons have no portal.
  assert.deepEqual((await remove({ ...both, account: null })).asked, [["removeMember", "member-1"]]);
});

test("someone who joined BlendIQ as a renter gets a booth without another login", async () => {
  const bea = { user_id: "bea", email: "Bea@example.org", employment_type: "booth_renter" };
  const setUp = async (member) => {
    const actions = personActions({ members: [member] });
    return { ...actions, result: await actions.setUpRental("qbg", "bea", {}, formOf({ first_name: "Bea", last_name: "Quinn", location_id: shopId })) };
  };
  const { result, rentals, logins } = await setUp(bea);
  assert.ok(result.success);
  assert.deepEqual([rentals[0].user_id, rentals[0].email, Boolean(rentals[0].activated_at), logins.length], ["bea", "bea@example.org", true, 0]);
  const other = await setUp({ ...bea, employment_type: "commission" });
  assert.match(other.result.error, /booth renter/);
  assert.equal(other.rentals.length, 0);
});

test("everyone at the salon is listed once, by the name they have on BlendIQ", () => {
  const { mergePeople, hasLeft, personLabel, personPath, setupStatus } = teamPeople();
  const portal = (user_id, more) => ({ id: "portal-" + user_id, user_id, first_name: "Old", last_name: user_id, email: user_id + "@example.org", role: "booth_renter", status: "active", renter_id: "booth-" + user_id, ...more });
  const members = [
    { member_id: "1", user_id: "ann", name: "Ann", email: "ann@example.org", role: "owner" },
    { member_id: "2", user_id: "bea", name: "Bea", email: "Bea@example.org", role: "booth_renter", ...renting },
  ];
  const invitations = ["bea", "zoe", "new"].map((name) => ({ invitation_id: name, email: name + "@example.org", role: "booth_renter" }));
  const booths = [{ id: "booth-bea", phone: "555", outstanding_cents: 100 }];
  const merged = mergePeople({ members, invitations }, [portal("zoe"), portal("bea"), portal("kit", { status: "archived" })], booths);
  assert.deepEqual(merged.people.map(({ name }) => name), ["Ann", "Bea", "Old kit", "Old zoe"]);
  // Only someone who isn't here in any way is still an invitation.
  assert.deepEqual(merged.invitations.map(({ email }) => email), ["new@example.org"]);
  const [ann, bea, kit, zoe] = merged.people;
  assert.deepEqual([ann.account, ann.booth, bea.booth.outstanding_cents, bea.phone, zoe.offer.invitation_id], [null, null, 100, "555", "zoe"]);
  assert.deepEqual([bea, zoe, { ...zoe, offer: null }].map(personLabel), ["Stylist · Booth renter", "Booth renter · Invited to BlendIQ", "Booth renter · Rent only"]);
  assert.deepEqual([ann, bea, kit, zoe].map(hasLeft), [false, false, true, false]);
  assert.equal(personPath("qbg", "bea"), "/account/organizations/qbg/team/bea");
  // Another salon only has its team.
  assert.deepEqual(mergePeople({ members, invitations: [] }).people.map(({ account }) => account), [null, null]);

  assert.equal(setupStatus(bea.account), null);
  const soon = new Date(Date.now() + 1000).toISOString();
  for (const [more, message] of [
    [{ delivery: "failed" }, /delivered/], [{ delivery: "sent" }, /new setup link/], [{ delivery: "sent", setup_expires_at: new Date(0).toISOString() }, /expired/],
    [{ delivery: "sent", setup_expires_at: soon }, /haven’t used/], [{ delivery: "sending", setup_expires_at: soon }, /couldn’t confirm/],
  ]) assert.match(setupStatus({ status: "pending", ...more }), message);
});

// What a designed email links to, and the facts in its panel.
const linksIn = (html) => [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href);
const factsIn = (html) => Object.fromEntries(
  [...html.matchAll(/<td class="t muted line" width="88"[^>]*>([^<]*)<\/td>\s*<td class="t ink line"[^>]*>([^<]*)<\/td>/g)].map(([, label, value]) => [label, value]),
);

test("every email has its pictures, closes its tags and shows text as it was given", () => {
  const pictures = fs.readdirSync(new URL("../public/email", import.meta.url), { recursive: true });
  const names = pictures.flatMap((file) => file.match(/^([a-z_]+)-light\.jpg$/)?.[1] ?? []);
  assert.equal(names.length, 8);
  const email = (more) => emailDesign.emailHtml({ preview: "Soon", heading: "Hello", body: "One\nTwo", note: "Bye", ...more });
  for (const html of [
    ...names.map((art) => email({ art, button: "Open", href: site + "/a?b=1&c=2", rows: [["When", "Now"]] })),
    email(), email({ from: "Quantum Beauty Group" }), email({ from: { stylist: "Jane" } }),
  ]) {
    for (const [, file] of html.matchAll(/https:\/\/quantumbeautygroup\.com\/email\/([^"]+)"/g)) assert.ok(pictures.includes(file), file);
    const open = [];
    for (const [, close, tag] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>/g)) {
      if (["meta", "img", "source", "br"].includes(tag)) continue;
      if (close) assert.equal(open.pop(), tag);
      else open.push(tag);
    }
    assert.deepEqual(open, []);
    assert.doesNotMatch(html, /undefined|\[object/);
    // Gmail cuts off longer ones.
    assert.ok(html.length < 100_000);
  }
  // The stripes behind a picture fill the header in both themes.
  for (const art of names) assert.equal(email({ art }).match(/ 100%\)/g).length, 2);
  const hostile = email({ from: { stylist: "<i>J" }, heading: "<b>", body: "<script>", note: "\"'&", rows: [["<u>", "<s>"]], button: "<em>", href: '"><i>' });
  assert.doesNotMatch(hostile, /<(b|i|u|s|em|script)>/);
});

// Run lib/mail.ts against a fake mail server.
const mailer = (sendMail) =>
  importTS("lib/mail.ts", {
    "server-only": {}, "@/lib/seo": { SITE_NAME: "Quantum Beauty Group" }, nodemailer: { createTransport: () => ({ sendMail }) },
  });

test("setup links survive delivery errors, rotate, expire and allow only one password write", async () => {
  const org = "qbg";
  process.env.QBG_ORGANIZATION_ID = org;
  const row = { id: "salon-id", user_id: account.user.id, email: account.user.email, status: "pending" };
  const user = { ...account.user, app_metadata: { qbg_salon_invite: org } };
  const { createClient } = load("@supabase/supabase-js");
  const service = createClient("https://db.example", "mock");
  mock.method(service.auth.admin, "getUserById", async () => ({ data: { user } }));
  const update = mock.method(service.auth.admin, "updateUserById", async () => ({ data: { user } }));
  mock.method(globalThis, "fetch", async (url, request) => {
    const params = new URL(url).searchParams;
    const hash = params.get("setup_hash");
    const expiry = params.get("setup_expires_at");
    if ((hash && hash !== "eq." + row.setup_hash) || (expiry && row.setup_expires_at <= expiry.slice(3)))
      return Response.json(request.method === "PATCH" ? null : []);
    if (request.method === "PATCH") Object.assign(row, JSON.parse(request.body));
    return Response.json(request.method === "PATCH" ? row : [row]);
  });
  const access = { PORTAL_PATH: "/account/salon", salonService: () => service };
  const joining = [{ invitation_id: "another", organization_id: "another-salon" }];
  const mail = [];
  const invitations = importTS("lib/salon/invitations.ts", {
    "server-only": {}, "@/lib/salon/access": access, "@/lib/seo": { SITE_URL: site },
    "@/lib/email-design": emailDesign,
    "@/lib/mail": mailer(async (message) => {
      mail.push(message);
      if (mail.length === 1) throw new Error("Delivery failed");
      return { accepted: [row.email] };
    }),
  });
  const { finishSetup } = importTS("app/(account-access)/account/salon/setup/actions.ts", {
    "@/lib/salon/access": access, "@/lib/salon/invitations": invitations,
    "@/lib/salon/password": importTS("lib/salon/password.ts"), "@/lib/organizations": { invitationPath: (id) => "/account/invitations/" + id },
    "@/app/supabase/server": async () => ({
      auth: { signInWithPassword: async () => ({ data: { user } }) }, rpc: async () => ({ data: { invitations: joining }, error: null }),
    }),
    "next/navigation": { redirect(url) { throw new Error("redirect " + url); } },
  });
  const send = () => invitations.invitePending(org, row.id);
  assert.match((await send()).error, /Resend link/);
  assert.equal(row.delivery, "failed");
  assert.equal(row.status, "pending");
  const firstHash = row.setup_hash;
  assert.ok((await send()).success);
  assert.notEqual(row.setup_hash, firstHash);
  assert.equal(row.delivery, "sent");
  assert.match(mail[1].html, />Quantum Beauty Group<\/td>/);
  assert.equal(mail[1].from.name, "Quantum Beauty Group");
  const form = new FormData();
  form.set("password", "example-password");
  form.set("confirm", "example-password");
  const token = (message) => message.text.match(/#setup=([a-f0-9]{64})/)[1];
  form.set("token", token(mail[0]));
  assert.match((await finishSetup({}, form)).error, /expired/);
  form.set("token", token(mail[1]));
  assert.equal(row.setup_hash, invitations.setupHash(form.get("token")));
  const expires = row.setup_expires_at;
  row.setup_expires_at = new Date(0).toISOString();
  assert.match((await finishSetup({}, form)).error, /expired/);
  row.setup_expires_at = expires;
  form.set("confirm", "typo");
  assert.match((await finishSetup({}, form)).error, /match/);
  assert.equal(update.mock.callCount(), 0);
  form.set("confirm", "example-password");
  const attempts = await Promise.allSettled([finishSetup({}, form), finishSetup({}, form)]);
  assert.equal(attempts.filter((result) => result.reason?.message === "redirect /account/salon").length, 1);
  assert.equal(update.mock.callCount(), 1);
  assert.equal(row.setup_hash, null);
  assert.ok(row.activated_at);
  assert.match((await finishSetup({}, form)).error, /expired/);

  // Someone the salon also invited to BlendIQ goes on to answer that.
  Object.assign(row, { status: "pending", activated_at: null });
  joining.push({ invitation_id: "mine", organization_id: org });
  assert.ok((await send()).success);
  form.set("token", token(mail.at(-1)));
  await assert.rejects(finishSetup({}, form), /redirect \/account\/invitations\/mine$/);
});

test("rent invoice events update the rent ledger and never a BlendIQ subscription", async () => {
  const parent = { subscription_details: { metadata: { qbg_contract: "contract-1" } } };
  const invoice = { id: "in_rent", parent, collection_method: "charge_automatically" };
  const event = { data: { object: invoice } };
  const syncRentInvoice = mock.fn(async () => {});
  const handler = billingRoute("stripe/webhook", null, {
    webhooks: { constructEvent: () => event }, syncRentInvoice,
    db: { from() { assert.fail("Rent must not update Subscriptions"); } },
  });
  const notify = async (type) => {
    event.type = type;
    return (await handler(post({}, { "stripe-signature": "test" }))).status;
  };
  for (const type of ["invoice.paid", "invoice.payment_failed", "invoice.voided", "invoice.marked_uncollectible"])
    assert.equal(await notify(type), 200);
  assert.deepEqual(syncRentInvoice.mock.calls.map((call) => call.arguments), Array(4).fill(["in_rent"]));

  // A new card invoice waits for Stripe to try the card. A cash invoice is due right away.
  assert.equal(await notify("invoice.created"), 200);
  assert.equal(syncRentInvoice.mock.callCount(), 4);
  invoice.collection_method = "send_invoice";
  assert.equal(await notify("invoice.created"), 200);
  assert.equal(syncRentInvoice.mock.callCount(), 5);

  // BlendIQ invoices are ignored, and failures ask Stripe to retry.
  invoice.parent = null;
  assert.equal(await notify("invoice.paid"), 200);
  assert.equal(syncRentInvoice.mock.callCount(), 5);
  invoice.parent = parent;
  syncRentInvoice.mock.mockImplementation(async () => { throw new Error("Database down"); });
  mock.method(console, "error", () => {});
  assert.equal(await notify("invoice.paid"), 500);
});

test("rent subscription events apply the contract's end instead of a BlendIQ plan", async () => {
  const event = {
    type: "checkout.session.completed",
    data: { object: { mode: "subscription", subscription: "sub_rent", metadata: { qbg_contract: "contract-1" } } },
  };
  const syncRentBilling = mock.fn(async () => {});
  const handler = billingRoute("stripe/webhook", null, {
    webhooks: { constructEvent: () => event }, syncRentBilling,
    subscriptions: { retrieve: async (id) => ({ id, metadata: { qbg_contract: "contract-1" }, items: { data: [] } }) },
    db: { from() { assert.fail("Rent must not update Subscriptions"); } },
  });
  const notify = () => handler(post({}, { "stripe-signature": "test" }));
  assert.equal((await notify()).status, 200);
  event.type = "customer.subscription.updated";
  event.data.object = { id: "sub_rent" };
  assert.equal((await notify()).status, 200);
  assert.deepEqual(syncRentBilling.mock.calls.map((call) => call.arguments), [["contract-1"], ["contract-1"]]);
});

const booth = importTS("lib/booth-rentals.ts");
const shiftDay = (days) => new Date(Date.parse(booth.salonToday()) + days * 864e5).toISOString().slice(0, 10);

// Run lib/salon/rent.ts against in-memory rows and a fake Stripe client.
function rentBilling(rows, stripe) {
  process.env.QBG_ORGANIZATION_ID = "qbg";
  const { createClient } = load("@supabase/supabase-js");
  const service = createClient("https://db.example", "mock");
  const queries = [];
  const recorded = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith("/rpc/record_rent_invoice")) {
      recorded.push(JSON.parse(request.body));
      return rows.rpcError ? Response.json(rows.rpcError, { status: 400 }) : new Response(null, { status: 204 });
    }
    const row = rows[pathname.split("/").at(-1)];
    queries.push(Object.fromEntries(searchParams));
    // .single() asks PostgREST for one object rather than a list.
    const single = new Headers(request.headers).get("Accept")?.includes("vnd.pgrst.object");
    return Response.json(single ? row : row ? [row] : []);
  });
  const billing = importTS("lib/salon/rent.ts", {
    "server-only": {},
    "@/lib/booth-rentals": booth,
    "@/lib/seo": { SITE_URL: site },
    "@/lib/salon/access": { PORTAL_PATH: "/account/salon", salonService: () => service },
    stripe: class {
      constructor(key) {
        assert.equal(key, process.env.STRIPE_SECRET_KEY);
        return stripe;
      }
    },
  });
  return { ...billing, queries, recorded };
}

const rentInvoice = (fields) => ({
  id: "in_rent", status: "paid", customer: "cus_booth", total: 16500, amount_due: 16500, amount_remaining: 0, currency: "usd",
  billing_reason: "subscription_cycle", collection_method: "charge_automatically", metadata: {},
  parent: { subscription_details: { metadata: { qbg_contract: "contract-1" } } },
  payments: { data: [{ status: "paid", payment: { type: "payment_intent" } }] },
  status_transitions: { paid_at: 1700000001 },
  lines: { data: [{ period: { start: 1700000000 } }] },
  ...fields,
});
const unpaidInvoice = { status: "open", amount_remaining: 16500, status_transitions: { paid_at: null }, payments: { data: [] } };

test("rent invoices record Stripe's current state", async () => {
  let invoice = rentInvoice();
  const rows = {};
  const { syncRentInvoice, recorded } = rentBilling(rows, { invoices: { retrieve: async () => invoice } });
  const paid = {
    contract: "contract-1", customer: "cus_booth", invoice: "in_rent", state: "paid", cents: 16500,
    period_start: new Date(1700000000000).toISOString(), paid_at: new Date(1700000001000).toISOString(),
    method: "card", recorder: null,
  };
  await syncRentInvoice("in_rent");
  assert.deepEqual(recorded[0], paid);
  invoice = rentInvoice(unpaidInvoice);
  await syncRentInvoice("in_rent");
  assert.deepEqual(recorded[1], { ...paid, state: "open", paid_at: null });

  // A card declined at checkout never started the rent, and Stripe has not tried a draft yet.
  for (const fields of [{ billing_reason: "subscription_create" }, { status: "draft" }, { total: 0 }, { parent: null }]) {
    invoice = rentInvoice({ ...unpaidInvoice, ...fields });
    await syncRentInvoice("in_rent");
  }
  assert.equal(recorded.length, 2);

  invoice = rentInvoice();
  rows.rpcError = { code: "P0002" };
  await assert.rejects(syncRentInvoice("in_rent"), { code: "P0002" });
});

test("cash rent is due as soon as Stripe creates its invoice, without Stripe emailing the renter", async () => {
  const cash = { ...unpaidInvoice, collection_method: "send_invoice", billing_reason: "subscription_create" };
  let invoice = rentInvoice({ ...cash, status: "draft" });
  const finalizeInvoice = mock.fn(async () => (invoice = rentInvoice(cash)));
  const { syncRentInvoice, recorded } = rentBilling({}, { invoices: { retrieve: async () => invoice, finalizeInvoice } });
  await syncRentInvoice("in_rent");
  assert.deepEqual(finalizeInvoice.mock.calls[0].arguments, ["in_rent", { auto_advance: false }]);
  // Unlike a declined card, an unpaid first cash invoice is owed.
  assert.equal(recorded[0].state, "open");

  // Losing the race to open it is fine. Failing to open it is not.
  invoice = rentInvoice({ ...cash, status: "draft" });
  finalizeInvoice.mock.mockImplementation(async () => {
    invoice = rentInvoice(cash);
    throw new Error("Already finalized");
  });
  await syncRentInvoice("in_rent");
  assert.equal(recorded.length, 2);
  invoice = rentInvoice({ ...cash, status: "draft" });
  finalizeInvoice.mock.mockImplementation(async () => { throw new Error("Stripe down"); });
  await assert.rejects(syncRentInvoice("in_rent"), /Stripe down/);
  assert.equal(recorded.length, 2);
});

test("recording cash settles exactly the invoice the owner was shown, without a charge", async () => {
  const recordedBy = "00000000-0000-4000-8000-000000000009";
  const payment = { cents: 16500, receivedOn: "2026-12-01", recordedBy };
  let invoice = rentInvoice(unpaidInvoice);
  const calls = [];
  const { recordRentCash, recorded } = rentBilling({}, { invoices: {
    retrieve: async () => invoice,
    update: async (id, { metadata }) => { calls.push(["update", id]); invoice = { ...invoice, metadata }; },
    pay: async (...args) => {
      calls.push(["pay", ...args]);
      // Stripe cancels the card payment it had prepared for the invoice.
      invoice = rentInvoice({ metadata: invoice.metadata, payments: { data: [{ status: "canceled", payment: { type: "payment_intent" } }] } });
    },
  } });
  // A different amount, or an invoice paid in the meantime, is refused but refreshed for the owner.
  assert.equal(await recordRentCash("in_rent", { ...payment, cents: 16499 }), "changed");
  invoice = rentInvoice();
  assert.equal(await recordRentCash("in_rent", payment), "changed");
  assert.deepEqual(recorded.map(({ state, method }) => [state, method]), [["open", "card"], ["paid", "card"]]);
  assert.equal(calls.length, 0);

  invoice = rentInvoice(unpaidInvoice);
  assert.equal(await recordRentCash("in_rent", payment), "recorded");
  assert.deepEqual(calls, [["update", "in_rent"], ["pay", "in_rent", { paid_out_of_band: true }]]);
  const { state, paid_at, method, recorder } = recorded[2];
  assert.deepEqual({ state, method, recorder }, { state: "paid", method: "cash", recorder: recordedBy });
  // The ledger uses the day the cash arrived, not the day it was recorded.
  assert.equal(new Date(paid_at).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }), "2026-12-01");
});

test("an invoice marked paid in the Stripe Dashboard counts as cash even with unusable details", async () => {
  const invoice = rentInvoice({ payments: { data: [] }, metadata: { qbg_cash_received_on: "soon", qbg_cash_recorded_by: "Sam" } });
  const { syncRentInvoice, recorded } = rentBilling({}, { invoices: { retrieve: async () => invoice } });
  await syncRentInvoice("in_rent");
  const { method, recorder, paid_at } = recorded[0];
  assert.deepEqual({ method, recorder, paid_at }, { method: "cash", recorder: null, paid_at: new Date(1700000001000).toISOString() });
});

// A renter with a signed contract, and a Stripe client that logs every change made to it.
function cashSetup({ contract = {}, subscriptions = [], invoices = [], sessions = [] } = {}) {
  const changes = [];
  const log = (name, result) => async (...args) => {
    changes.push([name, ...args]);
    return result?.(...args);
  };
  const rows = {
    salon_accounts: { id: "salon-id", user_id: "user-1", renter_id: "renter-1", email: "sam@example.org", stripe_customer_id: "cus_booth" },
    booth_rental_contracts: {
      id: "contract-1", renter_id: "renter-1", status: "signed", starts_on: shiftDay(-1), ends_on: null, amount_cents: 16500, cadence: "biweekly", ...contract,
    },
  };
  const stripe = {
    checkout: { sessions: { list: async () => ({ data: sessions }), expire: log("expire") } },
    prices: { create: log("price", () => ({ id: "price_rent" })) },
    subscriptions: {
      list: async () => ({ data: subscriptions }),
      update: log("subscription"),
      cancel: log("cancel"),
      create: log("subscribe", (params) => {
        const created = { id: "sub_cash", status: "active", cancel_at: null, ...params };
        subscriptions.unshift(created);
        invoices.push({ ...rentInvoice(unpaidInvoice), id: "in_first", status: "draft", collection_method: params.collection_method });
        return created;
      }),
    },
    invoices: {
      list: async () => ({ data: invoices.map((invoice) => ({ ...invoice })) }),
      retrieve: async (id) => ({ ...invoices.find((invoice) => invoice.id === id) }),
      update: log("invoice", (id, fields) => { Object.assign(invoices.find((invoice) => invoice.id === id), fields); }),
      finalizeInvoice: log("finalize", (id) => Object.assign(invoices.find((invoice) => invoice.id === id), { status: "open" })),
    },
  };
  return { ...rentBilling(rows, stripe), rows, changes };
}

test("starting cash rent bills the signed terms on schedule and closes open card forms", async () => {
  const { startCashRent, rentCollection, changes, queries, recorded } = cashSetup({
    contract: { ends_on: "2099-06-30" },
    sessions: [{ id: "cs_open", metadata: { qbg_contract: "contract-1" } }],
  });
  assert.equal(await rentCollection("renter-1"), null);
  queries.length = 0;
  await startCashRent("renter-1");
  // Renters who never opened the portal can pay cash too.
  assert.equal(queries[0].renter_id, "eq.renter-1");
  assert.equal(queries[0].status, undefined);

  assert.deepEqual(changes.map(([name]) => name), ["expire", "price", "subscribe", "subscription", "finalize"]);
  const [, [, price], [, subscription, options], [, , end]] = changes;
  assert.equal(price.unit_amount, 16500);
  assert.deepEqual(price.recurring, { interval: "week", interval_count: 2 });
  assert.equal(subscription.collection_method, "send_invoice");
  assert.equal(subscription.customer, "cus_booth");
  assert.deepEqual(subscription.metadata, { qbg_contract: "contract-1" });
  assert.deepEqual(subscription.items, [{ price: "price_rent" }]);
  assert.match(options.idempotencyKey, /contract-1/);
  // Billing stops with the contract, as it does for card rent.
  assert.equal(end.cancel_at, Date.parse("2099-07-01T05:00:00Z") / 1000);
  assert.deepEqual(recorded.map(({ invoice, state }) => [invoice, state]), [["in_first", "open"]]);
  assert.deepEqual(await rentCollection("renter-1"), { status: "active", cash: true });

  // Repeating it neither bills twice nor changes the subscription.
  changes.length = 0;
  await startCashRent("renter-1");
  assert.ok(changes.every(([name]) => !["price", "subscribe", "finalize"].includes(name)));
});

test("moving a card renter to cash keeps their billing dates and stops charging the card", async () => {
  const subscription = { id: "sub_card", status: "past_due", collection_method: "charge_automatically", cancel_at: null, metadata: { qbg_contract: "contract-1" } };
  const { startCashRent, changes, recorded } = cashSetup({
    subscriptions: [subscription],
    invoices: [
      rentInvoice({ id: "in_paid" }),
      rentInvoice({ ...unpaidInvoice, id: "in_declined" }),
      rentInvoice({ ...unpaidInvoice, id: "in_next", status: "draft" }),
    ],
  });
  await startCashRent("renter-1");
  assert.deepEqual(changes, [
    ["subscription", "sub_card", { collection_method: "send_invoice", days_until_due: 1 }],
    ["invoice", "in_declined", { auto_advance: false }],
    ["invoice", "in_next", { collection_method: "send_invoice", days_until_due: 1 }],
    ["finalize", "in_next", { auto_advance: false }],
  ]);
  assert.deepEqual(recorded.map(({ invoice, state }) => [invoice, state]), [["in_declined", "open"], ["in_next", "open"]]);
});

test("cash rent needs a current signed contract and never takes over another contract's billing", async () => {
  const other = { id: "sub_old", status: "active", metadata: { qbg_contract: "contract-0" } };
  const replaced = cashSetup({ subscriptions: [other] });
  await assert.rejects(replaced.startCashRent("renter-1"), /earlier contract/);
  const upcoming = cashSetup({ contract: { starts_on: shiftDay(1) } });
  await assert.rejects(upcoming.startCashRent("renter-1"), /signed contract/);
  const unsigned = cashSetup();
  unsigned.rows.booth_rental_contracts = null;
  await assert.rejects(unsigned.startCashRent("renter-1"), /signed contract/);
  for (const { changes } of [replaced, upcoming, unsigned]) assert.deepEqual(changes, []);
});

test("the portal shows cash renters what they owe and when rent is next due", async () => {
  const subscription = {
    id: "sub_cash", status: "active", collection_method: "send_invoice", cancel_at: null, cancel_at_period_end: false,
    metadata: { qbg_contract: "contract-1" }, items: { data: [{ current_period_end: 1800000000 }] },
  };
  const { rentOverview, rows, queries } = cashSetup({ subscriptions: [subscription] });
  rows.booth_rent_invoices = { id: "in_rent", due_on: "2026-12-01", amount_cents: 16500, status: "open" };
  const owed = await rentOverview("user-1");
  assert.equal(owed.cash, true);
  assert.equal(owed.nextRent, 1800000000);
  assert.deepEqual(owed.unpaid, [rows.booth_rent_invoices]);
  assert.equal(queries.at(-1).renter_id, "eq.renter-1");
  assert.equal(queries.at(-1).status, "eq.open");

  // A contract that ends later still has a next rent date. One in its last period does not.
  subscription.cancel_at = 1900000000;
  assert.equal((await rentOverview("user-1")).nextRent, 1800000000);
  subscription.cancel_at = 1800000000;
  assert.equal((await rentOverview("user-1")).nextRent, undefined);
  // A June 30 contract stops at midnight that night, which must not read as July 1.
  subscription.cancel_at = Date.parse("2099-07-01T05:00:00Z") / 1000;
  const { periodEnd } = await rentOverview("user-1");
  assert.equal(new Date(periodEnd * 1000).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }), "2099-06-30");
  subscription.collection_method = "charge_automatically";
  const card = await rentOverview("user-1");
  assert.deepEqual([card.cash, card.unpaid], [false, []]);
});

test("only an owner's confirmed payment for this renter's invoice reaches Stripe", async () => {
  const id = "00000000-0000-4000-8000-000000000002";
  let found = { id: "in_rent" };
  let allowed = true;
  const matched = [];
  const query = { select: () => query, match: (fields) => (matched.push(fields), query), maybeSingle: async () => ({ data: found, error: null }) };
  const recordRentCash = mock.fn(async () => "recorded");
  const startCashRent = mock.fn(async () => {});
  const { recordCashPayment, collectRentInCash } = importTS("app/account/dashboard/locations/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": {},
    "@/lib/business-dashboard": { BUSINESS_DASHBOARD_PATH: "/dashboard" },
    "@/lib/business-locations": {
      locationPath: () => "/location",
      requireBoothRenter: async () => {
        if (!allowed) throw new Error("NEXT_NOT_FOUND");
        return { user: { id: "owner-1" }, supabase: { from: () => query }, organizationId: "qbg", location: { id }, renter: { id } };
      },
    },
    "@/lib/booth-rentals": booth, "@/lib/organizations": { organizationPath }, "@/lib/salon/access": {},
    "@/lib/salon/rent": { recordRentCash, startCashRent },
  });
  const form = new FormData();
  const record = () => recordCashPayment(id, id, "in_rent", 16500, {}, form);
  form.set("received_on", shiftDay(1));
  form.set("received", "on");
  assert.match((await record()).error, /today or earlier/);
  form.set("received_on", "2026-02-30");
  assert.match((await record()).error, /valid date received/);
  form.set("received_on", booth.salonToday());
  form.delete("received");
  assert.match((await record()).error, /Confirm/);
  form.set("received", "on");
  found = null;
  assert.match((await record()).error, /changed/);
  assert.equal(recordRentCash.mock.callCount(), 0);

  found = { id: "in_rent" };
  assert.match((await record()).success, /recorded/);
  assert.deepEqual(matched.at(-1), { organization_id: "qbg", location_id: id, renter_id: id, id: "in_rent" });
  assert.deepEqual(recordRentCash.mock.calls[0].arguments, ["in_rent", { cents: 16500, receivedOn: booth.salonToday(), recordedBy: "owner-1" }]);
  recordRentCash.mock.mockImplementation(async () => "changed");
  assert.match((await record()).error, /has changed/);

  assert.match((await collectRentInCash(id, id)).success, /cash/);
  mock.method(console, "error", () => {});
  startCashRent.mock.mockImplementation(async () => { throw new Error("Stripe down"); });
  assert.match((await collectRentInCash(id, id)).error, /try again/);
  allowed = false;
  await assert.rejects(record(), /NOT_FOUND/);
  await assert.rejects(collectRentInCash(id, id), /NOT_FOUND/);
  assert.equal(recordRentCash.mock.callCount() + startCashRent.mock.callCount(), 4);
});

test("rent checkout bills the signed contract's amount and schedule", async () => {
  const customer = "cus_rent";
  const contract = { id: "contract-1", starts_on: shiftDay(-1), ends_on: null, amount_cents: 65000, cadence: "monthly" };
  const rows = { salon_accounts: { id: "salon-id", renter_id: "renter-1", stripe_customer_id: customer }, booth_rental_contracts: contract };
  let previous;
  const subscriptions = [];
  const create = mock.fn(async () => ({ client_secret: "cs_new_secret" }));
  const expire = mock.fn(async () => ({}));
  const { rentCheckoutSecret, rentCustomer, queries } = rentBilling(rows, {
    checkout: { sessions: { create, expire, list: async () => ({ data: previous ? [previous] : [] }) } },
    subscriptions: { list: async () => ({ data: subscriptions }) },
  });
  const start = () => rentCheckoutSecret(account.user.id);

  const schedules = {
    weekly: { interval: "week", interval_count: 1 },
    biweekly: { interval: "week", interval_count: 2 },
    monthly: { interval: "month", interval_count: 1 },
  };
  for (const [cadence, recurring] of Object.entries(schedules)) {
    contract.cadence = cadence;
    assert.equal(await start(), "cs_new_secret");
    const [session, options] = create.mock.calls.at(-1).arguments;
    assert.equal(session.mode, "subscription");
    assert.equal(session.ui_mode, "custom");
    assert.equal(session.return_url, site + "/account/salon");
    assert.equal(session.customer, customer);
    assert.equal(session.subscription_data.metadata.qbg_contract, "contract-1");
    assert.equal(session.line_items[0].price_data.unit_amount, 65000);
    assert.equal(session.line_items[0].price_data.currency, "usd");
    assert.deepEqual(session.line_items[0].price_data.recurring, recurring);
    assert.match(options.idempotencyKey, /contract-1/);
  }
  const [accounts, contracts] = queries;
  assert.equal(accounts.organization_id, "eq.qbg");
  assert.equal(accounts.user_id, "eq.user-1");
  assert.equal(accounts.role, "eq.booth_renter");
  assert.equal(accounts.status, "eq.active");
  assert.equal(contracts.renter_id, "eq.renter-1");
  assert.equal(contracts.status, "eq.signed");
  assert.match(contracts.or, new RegExp(`ends_on\\.gte\\.${booth.salonToday()}`));

  // Resume checkout for this contract, but never one with an earlier contract's terms.
  previous = { id: "cs_1", status: "open", client_secret: "cs_resume_secret", metadata: { qbg_contract: "contract-1" } };
  assert.equal(await start(), "cs_resume_secret");
  assert.equal(create.mock.callCount(), 3);
  previous.metadata.qbg_contract = "contract-0";
  assert.equal(await start(), "cs_new_secret");
  assert.deepEqual(expire.mock.calls[0].arguments, ["cs_1"]);
  // A hosted session left open by an earlier release is replaced, not resumed.
  previous = { id: "cs_hosted", status: "open", url: "https://stripe.example/pay", client_secret: null, metadata: { qbg_contract: "contract-1" } };
  assert.equal(await start(), "cs_new_secret");
  assert.deepEqual(expire.mock.calls[1].arguments, ["cs_hosted"]);

  subscriptions.push({ status: "past_due" });
  await assert.rejects(start(), /already exists/);
  subscriptions.pop();
  contract.starts_on = shiftDay(1);
  await assert.rejects(start(), /signed contract/);
  rows.booth_rental_contracts = null;
  await assert.rejects(start(), /signed contract/);
  assert.equal(create.mock.callCount(), 5);
  // Past renters can still open their invoices.
  assert.equal((await rentCustomer(account.user.id)).customer, customer);
  rows.salon_accounts.stripe_customer_id = null;
  assert.equal(await rentCustomer(account.user.id), null);
});

test("ending a contract stops its Stripe payments and an end date schedules the stop", async () => {
  const contract = { renter_id: "renter-1", status: "signed", ends_on: null };
  const rows = { booth_rental_contracts: contract, salon_accounts: { stripe_customer_id: "cus_rent" } };
  const subscription = { id: "sub_1", status: "active", metadata: { qbg_contract: "contract-1" }, cancel_at: null, cancel_at_period_end: false };
  const sessions = [
    { id: "cs_same", metadata: { qbg_contract: "contract-1" } }, { id: "cs_other", metadata: { qbg_contract: "contract-2" } },
  ];
  const cancel = mock.fn(async () => ({}));
  const update = mock.fn(async () => ({}));
  const expire = mock.fn(async () => ({}));
  const { syncRentBilling } = rentBilling(rows, {
    checkout: { sessions: { list: async () => ({ data: sessions }), expire } },
    subscriptions: { list: async () => ({ data: [subscription] }), cancel, update },
  });

  await syncRentBilling("contract-1");
  assert.equal(update.mock.callCount() + cancel.mock.callCount(), 0);

  contract.ends_on = "2099-06-30";
  await syncRentBilling("contract-1");
  const cancel_at = Date.parse("2099-07-01T05:00:00Z") / 1000;
  assert.deepEqual(update.mock.calls[0].arguments, ["sub_1", { cancel_at, proration_behavior: "none" }]);
  // Repeated events, and a renter's own earlier cancellation, leave Stripe alone.
  for (const existing of [cancel_at, cancel_at - 86400]) {
    subscription.cancel_at = existing;
    await syncRentBilling("contract-1");
  }
  assert.equal(update.mock.callCount(), 1);
  assert.equal(expire.mock.callCount() + cancel.mock.callCount(), 0);

  contract.status = "ended";
  await syncRentBilling("contract-2");
  assert.equal(cancel.mock.callCount(), 0);
  await syncRentBilling("contract-1");
  assert.deepEqual(cancel.mock.calls[0].arguments, ["sub_1"]);
  assert.deepEqual(expire.mock.calls.map((call) => call.arguments[0]), ["cs_other", "cs_same"]);

  // Resuming in the Stripe Dashboard cannot outlast the contract.
  Object.assign(contract, { status: "signed", ends_on: shiftDay(-2) });
  subscription.cancel_at = null;
  await syncRentBilling("contract-1");
  assert.equal(cancel.mock.callCount(), 2);
  rows.salon_accounts = null;
  await syncRentBilling("contract-1");
  assert.equal(cancel.mock.callCount(), 2);
});

test("saving a contract explains locked terms and reports when Stripe could not be stopped", async () => {
  const id = "00000000-0000-4000-8000-000000000002";
  let result = { data: { id }, error: null };
  const query = { select: () => query, match: () => query, maybeSingle: async () => result };
  const supabase = { from: () => ({ update: () => query, insert: () => query }) };
  const syncRentBilling = mock.fn(async () => {});
  const { saveContract } = importTS("app/account/dashboard/locations/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": {},
    "@/lib/business-dashboard": { BUSINESS_DASHBOARD_PATH: "/dashboard" },
    "@/lib/business-locations": {
      locationPath: () => "/location",
      requireBoothRenter: async () => ({ supabase, organizationId: "qbg", location: { id }, renter: { id } }),
    },
    "@/lib/booth-rentals": booth, "@/lib/organizations": { organizationPath }, "@/lib/salon/access": {},
    "@/lib/salon/rent": { syncRentBilling },
  });
  const form = new FormData();
  for (const [name, value] of Object.entries({
    title: "Booth", status: "signed", starts_on: "2026-12-01", signed_on: "2026-12-01", amount: "650", cadence: "monthly",
  })) form.set(name, value);
  const save = () => saveContract(id, id, id, {}, form);
  assert.ok((await save()).success);
  assert.equal(syncRentBilling.mock.callCount(), 0);

  result = { data: null, error: { code: "23505" } };
  assert.match((await save()).error, /already has a signed contract/);
  result = { data: null, error: { code: "23514" } };
  assert.match((await save()).error, /locked/);
  form.set("cadence", "other");
  assert.match((await save()).error, /rent schedule/);
  form.set("cadence", "monthly");
  form.set("amount", "0.49");
  assert.match((await save()).error, /\$0\.50/);
  form.set("amount", "650");

  result = { data: { id }, error: null };
  form.set("status", "sent");
  assert.match((await save()).success, /sign it in their salon portal/);
  form.set("status", "ended");
  assert.match((await save()).success, /No more rent/);
  assert.deepEqual(syncRentBilling.mock.calls[0].arguments, [id]);
  syncRentBilling.mock.mockImplementation(async () => { throw new Error("Stripe down"); });
  mock.method(console, "error", () => {});
  assert.match((await save()).error, /Save it again/);
});

// Run lib/salon/contracts.ts against in-memory contracts and stored PDFs.
function contractPortal({ contracts = [], pdfs = [], updated = {} }) {
  const { createClient } = load("@supabase/supabase-js");
  const service = createClient("https://db.example", "mock");
  const requests = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.includes("/object/list/")) return Response.json(pdfs);
    if (pathname.includes("/storage/")) {
      requests.push({ download: pathname });
      return new Response("%PDF");
    }
    requests.push({ method: request.method, query: Object.fromEntries(searchParams), body: request.body && JSON.parse(request.body) });
    if (request.method !== "PATCH") return Response.json(contracts);
    return updated.error ? Response.json(updated.error, { status: 406 }) : Response.json(updated.data);
  });
  const portal = importTS("lib/salon/contracts.ts", {
    "server-only": {}, "@/lib/booth-rentals": booth, "@/lib/salon/access": { salonService: () => service },
  });
  return { ...portal, requests };
}
const rentalId = "00000000-0000-4000-8000-000000000003";

test("renters see sent and signed contracts but never drafts or another renter's", async () => {
  const contract = { id: rentalId, status: "sent" };
  const { portalContracts, requests } = contractPortal({
    contracts: [contract], pdfs: [{ name: `${rentalId}.pdf`, updated_at: "v1" }],
  });
  assert.deepEqual(await portalContracts("renter-1"), [{ ...contract, pdf: "v1" }]);
  const { query } = requests[0];
  assert.equal(query.renter_id, "eq.renter-1");
  assert.equal(query.status, "in.(sent,signed)");
  // Owner notes are private, so they must not reach the renter's page.
  assert.doesNotMatch(query.select, /notes|\*/);
});

test("signing records the renter against exactly the terms and PDF they were shown", async () => {
  const shown = {
    id: rentalId, title: "Booth rental agreement", starts_on: "2026-12-21", ends_on: null,
    amount_cents: 100, cadence: "weekly", pdf: "v1",
  };
  const signer = { renterId: "renter-1", userId: "user-1", name: "Sam Lee" };
  const state = { pdfs: [{ name: `${rentalId}.pdf`, updated_at: "v1" }], updated: { data: { id: rentalId } } };
  let { signContract, requests } = contractPortal(state);
  assert.equal(await signContract(signer, shown), "signed");
  const [{ method, query, body }] = requests;
  assert.equal(method, "PATCH");
  for (const [column, value] of Object.entries({
    id: rentalId, renter_id: "renter-1", status: "sent", title: shown.title,
    starts_on: "2026-12-21", amount_cents: "100", cadence: "weekly",
  })) assert.equal(query[column], "eq." + value);
  assert.equal(query.ends_on, "is.null");
  assert.ok(Date.parse(body.signed_at));
  delete body.signed_at;
  assert.deepEqual(body, { status: "signed", signed_on: booth.salonToday(), signed_name: "Sam Lee", signed_by: "user-1" });

  await signContract(signer, { ...shown, ends_on: "2099-12-31" });
  assert.equal(requests[1].query.ends_on, "eq.2099-12-31");

  // A replaced or removed PDF and an expired contract stop before any write.
  for (const stale of [{ pdf: "v0" }, { pdf: null }, { ends_on: shiftDay(-1) }])
    assert.equal(await signContract(signer, { ...shown, ...stale }), "changed");
  assert.equal(requests.length, 2);

  // No row matches when the owner edited, withdrew or already signed the contract.
  ({ signContract } = contractPortal({ ...state, updated: { error: { code: "PGRST116", details: "The result contains 0 rows" } } }));
  assert.equal(await signContract(signer, shown), "changed");
  ({ signContract } = contractPortal({ ...state, updated: { error: { code: "23505" } } }));
  assert.equal(await signContract(signer, shown), "already-signed");
  ({ signContract } = contractPortal({ ...state, updated: { error: { code: "42501" } } }));
  await assert.rejects(signContract(signer, shown));
});

test("the signing form requires a name and consent and signs only as the session's renter", async () => {
  const session = { user: { id: "user-1" }, account: { role: "booth_renter", renter_id: "renter-1" } };
  const signContract = mock.fn(async () => "signed");
  const { signRentalContract } = importTS("app/account/salon/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { notFound() { throw new Error("Not found"); } },
    "@/lib/salon/access": { PORTAL_PATH: "/account/salon", requireSalonAccount: async () => session },
    "@/lib/salon/contracts": { signContract },
    "@/lib/salon/rent": {},
  });
  const shown = { id: rentalId };
  const sign = (fields) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    return signRentalContract(shown, {}, form);
  };
  assert.match((await sign({ signed_name: "  ", agree: "on" })).error, /full legal name/);
  assert.match((await sign({ signed_name: "x".repeat(121), agree: "on" })).error, /full legal name/);
  assert.match((await sign({ signed_name: "Sam Lee" })).error, /agree/);
  assert.equal(signContract.mock.callCount(), 0);

  const complete = { signed_name: " Sam Lee ", agree: "on", renterId: "renter-2" };
  assert.ok((await sign(complete)).success);
  assert.deepEqual(signContract.mock.calls[0].arguments, [{ renterId: "renter-1", userId: "user-1", name: "Sam Lee" }, shown]);
  signContract.mock.mockImplementation(async () => "changed");
  assert.match((await sign(complete)).error, /has changed/);
  signContract.mock.mockImplementation(async () => "already-signed");
  assert.match((await sign(complete)).error, /already have a signed contract/);
  mock.method(console, "error", () => {});
  signContract.mock.mockImplementation(async () => { throw new Error("Database down"); });
  assert.match((await sign(complete)).error, /Try again/);
  session.account = { role: "stylist", renter_id: null };
  await assert.rejects(sign(complete), /Not found/);
});

test("contract PDFs open only for their own renter", async () => {
  const session = { account: { renter_id: "renter-1" } };
  const contracts = [{ id: rentalId }];
  const portal = contractPortal({ contracts });
  const { GET } = importTS("app/account/salon/contracts/[contractId]/route.ts", {
    "@/lib/salon/access": { requireSalonAccount: async () => session }, "@/lib/salon/contracts": portal,
  });
  const get = (contractId) => GET(new Request(site), { params: Promise.resolve({ contractId }) });
  const response = await get(rentalId);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "%PDF");
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.equal(portal.requests[0].query.renter_id, "eq.renter-1");
  assert.equal(portal.requests[0].query.status, "neq.draft");
  assert.match(portal.requests[1].download, new RegExp(`renter-1/${rentalId}\\.pdf$`));

  assert.equal((await get("../other")).status, 404);
  contracts.length = 0;
  assert.equal((await get(rentalId)).status, 404);
  session.account.renter_id = null;
  assert.equal((await get(rentalId)).status, 404);
  assert.equal(portal.requests.filter(({ download }) => download).length, 1);
});

test("salon roster access is restricted to owners and admins", async () => {
  const membership = { role: "member" };
  const { requireSalonManager } = importTS("lib/salon/access.ts", {
    "server-only": {}, "@/lib/auth": {}, "@/app/supabase/server": {},
    "next/navigation": { notFound() { throw new Error("Denied"); } },
    "@/lib/business-dashboard": { getBusinessDashboardContext: async () => ({ membership }) },
  });
  for (const role of ["member", "stylist", "booth_renter", "unknown"]) {
    membership.role = role;
    await assert.rejects(requireSalonManager(), /Denied/);
  }
  for (const role of ["admin", "owner"]) {
    membership.role = role;
    assert.equal((await requireSalonManager()).membership.role, role);
  }
});


test("dashboard guard requires the configured organization and an allowed role", async () => {
  const shared = {
    "server-only": {},
    "@/app/supabase/server": () => ({}),
    "@/lib/auth": { requireUser: async () => account.user },
    "@/lib/organization-roles": teamRoles,
    "@/lib/salon-sections": salonSections,
  };
  const { normalizeRole } = importTS("lib/organizations.ts", shared);
  const membership = { organizationId: "qbg", role: "member" };
  const { requireBusinessDashboardAccess } = importTS("lib/business-dashboard.ts", {
    ...shared,
    "next/navigation": {
      notFound() {
        throw new Error("Not found");
      },
    },
    "@/lib/organizations": { getMyMemberships: async () => [membership] },
  });
  process.env.QBG_ORGANIZATION_ID = "qbg";
  for (const role of ["owner", " Admin ", "MEMBER"]) {
    membership.role = normalizeRole(role);
    assert.equal((await requireBusinessDashboardAccess()).membership, membership);
  }
  // Joining the QBG team in BlendIQ doesn't open QBG's business data.
  for (const role of ["front_desk", "stylist", "booth_renter", "guest"]) {
    membership.role = role;
    await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
  }
  membership.role = "owner";
  membership.organizationId = "other";
  await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
  delete process.env.QBG_ORGANIZATION_ID;
  mock.method(console, "warn", () => {});
  await assert.rejects(requireBusinessDashboardAccess(), /Not found/);
});

// Run lib/organizations.ts for a signed-in person, answering its Supabase requests with `respond`.
function organizations(respond) {
  const { createClient } = load("@supabase/supabase-js");
  if (respond) mock.method(globalThis, "fetch", async (url) => respond(new URL(url).pathname.split("/").at(-1)));
  return importTS("lib/organizations.ts", {
    "@/lib/salon-sections": salonSections,
    "server-only": {},
    "next/navigation": { notFound() { throw new Error("Not found"); } },
    "@/app/supabase/server": async () => createClient("https://db.example", "mock"),
    "@/lib/auth": { getCurrentUser: async () => account.user, requireUser: async () => account.user },
    "@/lib/organization-roles": teamRoles,
    "@/lib/salon-sections": salonSections,
  });
}

test("each page of a salon opens for the people it's for", async () => {
  const commission = { employment_type: "commission", billing: "organization" };
  const renter = { employment_type: "booth_renter", billing: "individual" };
  const pages = (role, terms) => salonSections.SALON_SECTIONS.filter(({ id }) => salonSections.canOpen({ role, ...terms }, id)).map(({ id }) => id);
  // The same as in the app's salon_pages_test.dart.
  for (const [role, terms] of [["owner"], ["admin", commission], ["admin", renter]]) assert.equal(pages(role, terms).length, 10);
  assert.deepEqual(pages("stylist", commission), ["team", "calendar", "services", "inventory", "finances"]);
  assert.deepEqual(pages("front_desk", commission), ["team", "calendar", "clients", "services", "inventory"]);
  assert.deepEqual(pages("booth_renter", renter), ["team", "calendar", "finances"]);
  assert.deepEqual(pages("member"), ["team", "calendar"]);

  const place = { organization_id: "salon-1", role: "stylist", ...commission };
  const { requireOrganizationMember, requireSection } = organizations(() => Response.json({ teams: [place], invitations: [] }));
  assert.equal((await requireOrganizationMember("salon-1")).place.role, "stylist");
  await requireSection("salon-1", "finances");
  await assert.rejects(requireSection("salon-1", "settings"), /Not found/);
  await assert.rejects(requireOrganizationMember("salon-2"), /Not found/);
});

test("an organization's members page opens only for its own owner and managers", async () => {
  const row = { member_id: "member-1", organization_id: "salon-1", organization: { organization_name: "Salon" } };
  const { requireOrganizationManager } = organizations(() => Response.json([row]));
  for (const role of ["Owner", " admin "]) {
    row.role = role;
    assert.equal((await requireOrganizationManager("salon-1")).membership.organizationName, "Salon");
    await assert.rejects(requireOrganizationManager("salon-2"), /Not found/);
  }
  for (const role of ["front_desk", "stylist", "booth_renter", "member", null]) {
    row.role = role;
    await assert.rejects(requireOrganizationManager("salon-1"), /Not found/);
  }
});

test("members and invitations that can't be loaded are not shown as an empty team", async () => {
  const { getOrganizationPeople, getMyInvitations } = organizations(() => Response.json({ code: "XX000" }, { status: 500 }));
  await assert.rejects(getOrganizationPeople("salon-1"), /members/);
  await assert.rejects(getMyInvitations(), /invitations/);
});

test("owners and managers are only offered changes that the database allows", () => {
  const { assignableRoles, canChangePerson, ORGANIZATION_ROLES } = teamRoles;
  const changeable = (mine) => ORGANIZATION_ROLES.filter((theirs) => canChangePerson(mine, theirs));
  assert.deepEqual(assignableRoles("owner"), ["admin", "front_desk", "stylist", "booth_renter"]);
  assert.deepEqual(changeable("owner"), ["admin", "front_desk", "stylist", "booth_renter", "member"]);
  // Managers can't choose, change or remove each other, and nobody changes the owner.
  assert.deepEqual(assignableRoles("admin"), ["front_desk", "stylist", "booth_renter"]);
  assert.deepEqual(changeable("admin"), ["front_desk", "stylist", "booth_renter", "member"]);
  for (const role of ["front_desk", "stylist", "booth_renter", "member", "guest"])
    assert.deepEqual([assignableRoles(role), changeable(role)], [[], []]);
});

const teamFunctions = () => {
  const { createClient } = load("@supabase/supabase-js");
  return importTS("lib/team-functions.ts", {
    "server-only": {}, "@/app/supabase/server": async () => createClient("https://db.example", "mock"),
  });
};
// Next.js leaves an action by throwing.
const redirect = (path) => { throw new Error("Redirected to " + path); };

// Run the organization actions, recording each database function they call.
function organizationActions(respond = () => new Response(null, { status: 204 }), people = { members: [], invitations: [] }) {
  const calls = [];
  const refreshed = [];
  const guard = mock.fn(async () => ({ user: account.user, membership: { organizationName: "Salon" } }));
  const emailInvitation = mock.fn(async () => "sent");
  mock.method(globalThis, "fetch", async (url, request) => {
    calls.push([new URL(url).pathname.split("/").at(-1), JSON.parse(request.body)]);
    return respond();
  });
  const settleAfterChange = mock.fn(async () => {});
  const sendEmailsSoon = mock.fn();
  const handovers = { startHandoverCard: mock.fn(async () => "seti_secret"), acceptWithCard: mock.fn(async () => undefined) };
  const settleSalonPlan = mock.fn(async () => {});
  const teamPlan = { unpaid_people: 0 };
  const actions = importTS("app/account/organizations/actions.ts", {
    "@/lib/account-emails": { sendEmailsSoon }, "@/lib/salon-handover": handovers, "@/lib/invite-emails": importTS("lib/invite-emails.ts"),
    "@/lib/salon-plans": { settleAfterChange, settleSalonPlan },
    "next/cache": { revalidatePath: (path) => refreshed.push(path) },
    "next/navigation": { redirect },
    "@/lib/auth": { requireUser: async () => account.user },
    "@/lib/organization-invitations": { emailInvitation },
    "@/lib/organizations": {
      organizationPath: (id) => "/organizations/" + id, requireOrganizationManager: guard,
      requireOrganizationMember: async () => ({ user: account.user, place: { member_id: "member-me" } }),
      getOrganizationPeople: async () => people, offerTo: organizations().offerTo, getTeamPlan: async () => teamPlan,
      getMyInvitations: async () => [{ invitation_id: "invitation-1", organization_id: "salon-1" }],
    },
    "@/lib/team-functions": teamFunctions(),
    "@/lib/team-terms": teamTerms,
    "@/lib/utils": utils,
  });
  return { ...actions, calls, refreshed, guard, emailInvitation, settleAfterChange, sendEmailsSoon, ...handovers, settleSalonPlan, teamPlan };
}
const formOf = (fields) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) for (const one of [value].flat()) form.append(name, one);
  return form;
};
const commission = { employment_type: "commission", role: "stylist", billing: "organization", takes_clients: true };
const renting = { employment_type: "booth_renter", role: "stylist", billing: "individual", takes_clients: true };
const asArguments = ({ role, employment_type, billing, takes_clients }) =>
  ({ p_role: role, p_employment_type: employment_type, p_membership: "pro", p_billing: billing, p_takes_clients: takes_clients });

test("organization changes go through the database's team functions and only for managers", async () => {
  const { invitePeople, changeTerms, removeMember, handOver, withdrawInvitation, calls, refreshed, guard } = organizationActions();
  const changes = [
    () => invitePeople("salon-1", {}, formOf({ emails: " Sam@example.org ", ...commission })),
    () => invitePeople("salon-1", {}, formOf({ emails: "bea@example.org", role: "booth_renter", only_role: "yes" })),
    () => changeTerms("salon-1", "member-1", {}, formOf(renting)),
    () => removeMember("salon-1", "member-1"),
    () => handOver("salon-1", "member-1"),
    () => withdrawInvitation("salon-1", "invitation-1"),
  ];
  for (const change of changes) assert.ok((await change()).success);
  assert.deepEqual(calls, [
    ["invite_team_member", { p_organization_id: "salon-1", p_email: "sam@example.org", ...asArguments(commission) }],
    // One from before there were terms is sent again as it was.
    ["invite_to_team", { p_organization_id: "salon-1", p_email: "bea@example.org", p_role: "booth_renter" }],
    ["set_team_terms", { p_organization_id: "salon-1", p_member_id: "member-1", ...asArguments(renting) }],
    ["remove_team_member", { p_member_id: "member-1" }],
    ["hand_over_team", { p_member_id: "member-1" }],
    ["withdraw_team_invitation", { p_invitation_id: "invitation-1" }],
  ]);
  assert.deepEqual(refreshed, Array(6).fill("/organizations/salon-1"));

  guard.mock.mockImplementation(async () => { throw new Error("Not found"); });
  for (const change of changes) await assert.rejects(change(), /Not found/);
  assert.equal(calls.length, 6);
});

test("commission is always billed to the organization, and every choice has to be made", async () => {
  const { invitePeople, changeTerms, calls } = organizationActions();
  // Browsers leave a locked field out, and someone could send the other one.
  for (const billing of [undefined, "individual"]) {
    const { employment_type, role } = commission;
    await invitePeople("salon-1", {}, formOf({ emails: "sam@example.org", employment_type, role, ...(billing && { billing }) }));
    assert.equal(calls.at(-1)[1].p_billing, "organization");
  }
  const sent = calls.length;
  for (const missing of ["employment_type", "role", "billing"]) {
    for (const value of ["", "everything"]) {
      assert.match((await changeTerms("salon-1", "member-1", {}, formOf({ ...renting, [missing]: value }))).error, /Choose an employment type/);
      assert.match((await invitePeople("salon-1", {}, formOf({ emails: "sam@example.org", ...renting, [missing]: value }))).error, /Choose an employment type/);
    }
  }
  assert.equal(calls.length, sent);
});

test("only a manager can be someone who doesn't take clients, and then there's nothing to pay", async () => {
  const { invitePeople, calls } = organizationActions();
  const invited = async (fields) => {
    await invitePeople("salon-1", {}, formOf({ emails: "sam@example.org", ...renting, ...fields }));
    const { p_role: role, p_billing: billing, p_takes_clients: takesClients } = calls.at(-1)[1];
    return [role, billing, takesClients];
  };
  assert.deepEqual(await invited({ role: "admin", takes_clients: "no", billing: "individual" }), ["admin", "organization", false]);
  assert.deepEqual(await invited({ role: "admin", takes_clients: "yes" }), ["admin", "individual", true]);
  assert.deepEqual(await invited({ role: "front_desk", takes_clients: "yes" }), ["front_desk", "organization", false]);
  assert.deepEqual(await invited({ role: "stylist", takes_clients: "no" }), ["stylist", "individual", true]);

  const { hasSeat, isFree, membershipLabel, sharesBook, termFields, termsFrom, freeAccountsFull, agreement, billingAgreement } = teamTerms;
  const manager = { ...commission, role: "admin" };
  const freeManager = { ...manager, takes_clients: false };
  assert.deepEqual([{ role: "owner" }, commission, renting, manager, freeManager, { ...commission, role: "front_desk", takes_clients: false }]
    .map((person) => [hasSeat(person), isFree(person), membershipLabel(person)]), [
    [true, false, "Included in Teams"], [true, false, "Teams seat"], [false, false, "Pro of their own"],
    [true, false, "Teams seat"], [false, true, "Free account"], [false, true, "Free account"],
  ]);
  assert.deepEqual([sharesBook(manager), sharesBook(freeManager)], [true, false]);
  // Sending the same invitation again goes through the same form.
  assert.deepEqual(termsFrom(formOf(Object.fromEntries(termFields(freeManager)))), freeManager);
  assert.deepEqual([freeAccountsFull(2), freeAccountsFull(0, 3)], [null, null]);
  // How someone works for the salon only matters when they take clients.
  assert.deepEqual([renting, { ...renting, role: "front_desk" }, { ...renting, role: "admin", takes_clients: false }, { role: "owner" }].map(teamTerms.placeLabel), [
    "Stylist · Booth renter", "Assistant", "Manager", "Owner",
  ]);
  assert.match(freeAccountsFull(3), /up to 3 free accounts, and 3 are taken/);
  assert.match(freeAccountsFull(1, 3), /1 is taken/);
  assert.match(agreement(freeManager).join(" "), /Nobody can book you here/);
  assert.match(billingAgreement(freeManager, { hasPlan: false }), /Your account is free.*BlendIQ Free, unless you choose a plan/);
});

test("the billing page changes who pays and leaves the rest of someone's terms alone", async () => {
  const members = [
    { member_id: "sam", role: "stylist", ...commission }, { member_id: "bea", ...renting, role: "booth_renter" }, { member_id: "kit", role: "stylist" },
  ];
  const { changeSeat, calls, settleAfterChange } = organizationActions(() => Response.json("changed"), { members, invitations: [] });
  // The salon always pays for people on commission.
  await changeSeat("salon-1", "sam", {}, formOf({ billing: "individual" }));
  assert.deepEqual(calls.at(-1)[1], { p_organization_id: "salon-1", p_member_id: "sam", ...asArguments(commission) });
  await changeSeat("salon-1", "bea", {}, formOf({ billing: "organization" }));
  assert.deepEqual(calls.at(-1)[1], { p_organization_id: "salon-1", p_member_id: "bea", ...asArguments({ ...renting, billing: "organization" }) });
  assert.equal(settleAfterChange.mock.callCount(), 2);
  // Someone from before there were terms has to be given the rest first.
  assert.match((await changeSeat("salon-1", "kit", {}, formOf({ billing: "organization" }))).error, /under Team first/);
  assert.equal(calls.length, 2);
});

test("a salon's bill is checked after its people change, and not otherwise", async () => {
  let respond = () => new Response(null, { status: 204 });
  const { answerInvitation, removeMember, changeTerms, handOver, leaveTeam, settleAfterChange, calls } = organizationActions(() => respond());
  const shown = { role: "stylist", terms: commission };
  await answerInvitation("invitation-1", shown, false);
  assert.equal(settleAfterChange.mock.callCount(), 0);
  await answerInvitation("invitation-1", shown, true);
  await removeMember("salon-1", "member-1");
  await changeTerms("salon-1", "member-1", {}, formOf(commission));
  // Who owns the salon doesn't change who it pays for.
  await handOver("salon-1", "member-1");
  await assert.rejects(leaveTeam("salon-1"), /Redirected to \/account/);
  assert.deepEqual(calls.at(-1), ["remove_team_member", { p_member_id: "member-me" }]);
  assert.deepEqual(settleAfterChange.mock.calls.map((call) => call.arguments), Array(4).fill(["salon-1"]));
  respond = () => Response.json("asked");
  await changeTerms("salon-1", "member-1", {}, formOf(commission));
  respond = () => Response.json({ code: "P0001", message: "No." }, { status: 400 });
  await answerInvitation("invitation-1", shown, true);
  await removeMember("salon-1", "member-1");
  assert.deepEqual(await handOver("salon-1", "member-1"), { error: "No." });
  assert.deepEqual(await leaveTeam("salon-1"), { error: "No." });
  assert.equal(settleAfterChange.mock.callCount(), 4);
});

test("an invitation is accepted on the terms that were shown", async () => {
  const { answerInvitation, calls } = organizationActions();
  // A stylist who rents a booth is stored with a role of their own, which is what the database compares.
  await answerInvitation("invitation-1", { role: "booth_renter", terms: renting }, true);
  assert.deepEqual(calls.at(-1), ["answer_team_terms", {
    p_invitation_id: "invitation-1", p_accept: true, p_terms: { ...renting, membership: "pro", role: "booth_renter" },
  }]);
  await answerInvitation("invitation-1", { role: "stylist", terms: null }, true);
  assert.deepEqual(calls.at(-1), ["answer_team_invitation", { p_invitation_id: "invitation-1", p_role: "stylist", p_accept: true }]);

  const { termsOf, agreement, billingAgreement } = teamTerms;
  assert.deepEqual(termsOf({ ...renting, role: "booth_renter" }), renting);
  assert.equal(termsOf({ role: "stylist", employment_type: null, billing: null }), null);
  assert.match(agreement(commission).join(" "), /are the salon’s.*keeps that record if you leave/);
  assert.match(agreement(renting).join(" "), /The salon keeps nothing if you leave/);
  assert.match(billingAgreement(renting, { hasPlan: false }), /\$18\.99 a month or \$189\.99 a year\. The team’s pages open once you’ve started it/);
  assert.match(billingAgreement(commission, { hasPlan: false }), /The salon pays for your seat, with everything in BlendIQ Pro/);
});

test("a new salon opens its billing, or its settings for someone who was given Teams", async () => {
  let respond = () => new Response(null, { status: 204 });
  const { createSalon, calls } = organizationActions(() => respond());
  await assert.rejects(createSalon("salon-9", {}, formOf({ name: " Fern " })), /Redirected to \/organizations\/salon-9\/settings/);
  assert.deepEqual(calls, [["create_team", { p_organization_id: "salon-9", p_name: "Fern" }]]);
  for (const [is_covered, page] of [[true, "settings"], [false, "billing"]]) {
    respond = () => Response.json({ teams: [{ organization_id: "salon-1", is_covered: !is_covered }, { organization_id: "salon-9", is_covered }] });
    await assert.rejects(createSalon("salon-9", {}, formOf({ name: "Fern" })), new RegExp(`Redirected to /organizations/salon-9/${page}\\?new`));
  }
  respond = () => Response.json({ code: "P0001", message: "You can own up to 10 salons." }, { status: 400 });
  assert.deepEqual(await createSalon("salon-9", {}, formOf({ name: "Fern" })), { error: "You can own up to 10 salons." });
});

test("terms that share or cost more are emailed to accept, not reported as changed", async () => {
  let outcome = "changed";
  const offer = { invitation_id: "invitation-2", email: "sam@example.org", ...commission };
  const people = {
    members: [{ member_id: "member-1", email: "Sam@example.org" }, { member_id: "member-2", email: null }],
    invitations: [{ invitation_id: "invitation-1", email: "kit@example.org", role: "admin" }, offer],
  };
  const { changeTerms, emailInvitation } = organizationActions(() => Response.json(outcome), people);
  const change = (member = "member-1") => changeTerms("salon-1", member, {}, formOf(commission));
  assert.match((await change()).success, /updated/);
  assert.equal(emailInvitation.mock.callCount(), 0);

  outcome = "asked";
  assert.match((await change()).success, /have to accept this first.* We’ve emailed them/);
  assert.deepEqual(emailInvitation.mock.calls[0].arguments, [offer, { sender: account.user, organizationName: "Salon", isMember: true }]);
  emailInvitation.mock.mockImplementation(async () => "sender");
  assert.match((await change()).warning, /have to accept this first.*limit of 20.* Let them know/);
  // Without an address to write to, the offer still stands.
  assert.match((await change("member-2")).warning, /couldn’t be sent\. Let them know/);
  assert.equal(emailInvitation.mock.callCount(), 2);
});

test("a saved invitation says whether it was emailed, and why not", async () => {
  const { invitePeople, emailInvitation, calls } = organizationActions(() => Response.json("invitation-1"));
  const invite = () => invitePeople("salon-1", {}, formOf({ emails: "sam@example.org", ...commission }));
  assert.deepEqual(await invite(), { success: "Invitation sent to sam@example.org." });
  assert.deepEqual(emailInvitation.mock.calls[0].arguments, [
    { invitation_id: "invitation-1", email: "sam@example.org", ...commission },
    { sender: account.user, organizationName: "Salon", isMember: false },
  ]);
  for (const [result, reason] of [["recipient", /3 invitation emails/], ["sender", /limit of 20/], ["failed", /couldn’t be sent/]]) {
    emailInvitation.mock.mockImplementation(async () => result);
    const { success, error, warning, saved } = await invite();
    // Not an error, as trying again wouldn't help and the invitation is there.
    assert.deepEqual([success, error, saved], [undefined, undefined, true]);
    assert.match(warning, /invitation is saved, but/);
    assert.match(warning, reason);
    assert.match(warning, /Let them know/);
  }
  assert.equal(calls.length, 4);
});

test("an invitation the database refuses is never emailed", async () => {
  const { invitePeople, emailInvitation } = organizationActions(() =>
    Response.json({ code: "P0001", message: "This person is already on your team." }, { status: 400 }));
  assert.deepEqual(
    await invitePeople("salon-1", {}, formOf({ emails: "sam@example.org", ...commission })), { error: "This person is already on your team." },
  );
  assert.equal(emailInvitation.mock.callCount(), 0);
});

// Run lib/organization-invitations.ts against a fake sending limit and mail server.
function invitationEmails({ claim = "send", deliver = async ({ to }) => ({ accepted: [to.address] }) } = {}) {
  const { createClient } = load("@supabase/supabase-js");
  const claims = [];
  const mail = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    claims.push([new URL(url).pathname.split("/").at(-1), JSON.parse(request.body)]);
    return Response.json(claim, { status: typeof claim === "string" ? 200 : 404 });
  });
  const { emailInvitation } = importTS("lib/organization-invitations.ts", {
    "server-only": {},
    "@/lib/email-design": emailDesign,
    "@/lib/mail": mailer(async (message) => {
      mail.push(message);
      return deliver(message);
    }),
    "@/lib/organization-roles": teamRoles,
    "@/lib/organizations": { invitationPath: organizations().invitationPath },
    "@/lib/plan": plans,
    "@/lib/team-terms": teamTerms,
    "@/lib/seo": { SITE_URL: site },
    "@/lib/salon/access": { salonService: () => createClient("https://db.example", "mock") },
  });
  const send = ({ email = "sam@example.org", organizationName = "Lee’s Salon", isMember = false, sender = {}, terms } = {}) => emailInvitation(
    { invitation_id: "invitation-1", email, role: "stylist", ...terms },
    { organizationName, isMember, sender: { ...account.user, email: "lee@example.org", email_confirmed_at: "2026-12-01", ...sender } },
  );
  return { send, claims, mail };
}

test("invitation emails name their sender and only link to the invitation", async () => {
  const { send, claims, mail } = invitationEmails();
  assert.equal(await send(), "sent");
  assert.deepEqual(claims, [["claim_invitation_email", { invitation: "invitation-1", sender: account.user.id }]]);
  const [{ to, subject, text, html }] = mail;
  assert.deepEqual(to, { name: "", address: "sam@example.org" });
  assert.doesNotMatch(subject, /Lee|sam/);
  assert.match(text, /Your role would be Stylist/);
  assert.deepEqual(factsIn(html), { "Your role": "Stylist" });
  // The page shows it to nobody but the address that was invited, so the link signs no one in.
  assert.deepEqual(text.match(/https?:\S+/g), [site + "/account/invitations/invitation-1"]);
  assert.deepEqual(linksIn(html), [site + "/account/invitations/invitation-1"]);
  for (const part of [text, html]) assert.match(part, /lee@example\.org invited you to join “Lee’s Salon”/);
  assert.equal(await send({ isMember: true }), "sent");
  assert.match(mail[1].text, /offered you the Stylist role.*Until then, your role stays the same/);
  assert.deepEqual(factsIn(mail[1].html), { "New role": "Stylist" });
  // Nobody should have to sign in to learn that they'd be paying.
  await send({ terms: { ...renting, role: "booth_renter" } });
  assert.match(mail[2].text, /Your role would be Stylist\. It’s for booth renter work, with BlendIQ Pro paid by you\./);
  assert.deepEqual(factsIn(mail[2].html), { "Your role": "Stylist", Work: "Booth renter", Plan: "BlendIQ Pro paid by you" });
  await send({ terms: commission });
  assert.match(mail[3].text, /for commission work, with a seat the salon pays for\./);
  assert.deepEqual(factsIn(mail[3].html), { "Your role": "Stylist", Work: "Commission", Plan: "A seat the salon pays for" });
  await send({ terms: { ...commission, role: "front_desk", takes_clients: false } });
  assert.match(mail[4].text, /for commission work, with a free account\./);
});

test("an organization's name can't add links, markup or a message to the email", async () => {
  const { send, mail } = invitationEmails();
  await send({ organizationName: '<a href="https://evil.example/x">Pay</a>\r\nwww.evil.example\u202e me@evil.example' });
  await send({ organizationName: "x".repeat(120) });
  const [{ text, html }, long] = mail;
  for (const part of [text, html]) assert.doesNotMatch(part, /evil\.example|\/\/evil|www\.e|@evil|\u202e/);
  assert.equal(html.match(/<a /g).length, 1);
  assert.match(html, /&#60;a href=&#34;https/);
  assert.equal(text.split("\n").length, 4);
  assert.match(long.text, /“x{60}”/);
});

test("invitation emails stop at the database's limits and whenever those can't be checked", async () => {
  mock.method(console, "error", () => {});
  for (const [claim, result] of [
    ["recipient", "recipient"], ["sender", "sender"], ["site", "failed"], ["closed", "failed"], [{ code: "PGRST202" }, "failed"],
  ]) {
    const { send, mail } = invitationEmails({ claim });
    assert.equal(await send(), result);
    assert.equal(mail.length, 0);
  }
  // Someone could sign up with an address that isn't theirs, so an unconfirmed one is never named.
  const { send, claims, mail } = invitationEmails();
  assert.equal(await send({ sender: { email_confirmed_at: undefined } }), "failed");
  assert.equal(claims.length, 0);
  assert.equal(await send({ email: "sam@example.org,kit@example.org" }), "failed");
  assert.equal(mail.length, 0);

  assert.equal(await invitationEmails({ deliver: async () => ({ accepted: [] }) }).send(), "failed");
  assert.equal(await invitationEmails({ deliver: async () => { throw new Error("Mail server down"); } }).send(), "failed");
});

// Run the route BlendIQ calls, with the database answering as it would for the caller.
function appInvitationRoute({ user = account.user, people } = {}) {
  const requests = [];
  const emailInvitation = mock.fn(async () => "sent");
  mock.method(globalThis, "fetch", async (url, request) => {
    const { pathname } = new URL(url);
    requests.push([pathname, new Headers(request.headers).get("authorization")]);
    if (pathname.endsWith("/user")) {
      return user ? Response.json(user) : Response.json({ error_code: "bad_jwt", msg: "Invalid token" }, { status: 403 });
    }
    if (pathname.endsWith("/team_people")) {
      return people ? Response.json(people) : Response.json({ code: "P0001", message: "Not on this team" }, { status: 400 });
    }
    return Response.json([{ organization_name: "Salon" }]);
  });
  const { POST, OPTIONS } = importTS("app/api/invitation-email/route.ts", {
    "@/lib/organization-invitations": { emailInvitation },
    "@/lib/organizations": { offerTo: organizations().offerTo },
  });
  return { POST, OPTIONS, requests, emailInvitation };
}

test("BlendIQ can have an invitation emailed, as the person who's signed in", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  const organizationId = "11111111-1111-4111-8111-111111111111";
  const invitationId = "22222222-2222-4222-8222-222222222222";
  const invitation = { invitation_id: invitationId, email: "sam@example.org", role: "stylist", expires_at: "2027-01-01" };
  const people = { members: [{ member_id: "m", email: "kit@example.org" }], invitations: [invitation] };
  const signedIn = { authorization: "Bearer example-token" };
  const ask = { organizationId, invitationId };

  const route = appInvitationRoute({ people });
  const response = await route.POST(post(ask, signedIn));
  assert.deepEqual(await response.json(), { result: "sent" });
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(response.headers.get("Access-Control-Allow-Credentials"), null);
  assert.deepEqual(route.emailInvitation.mock.calls[0].arguments, [
    invitation, { organizationName: "Salon", sender: account.user, isMember: false },
  ]);
  // Never as the server, which could see everyone's invitations.
  assert.equal(route.requests.length, 3);
  for (const [, authorization] of route.requests) assert.equal(authorization, "Bearer example-token");
  assert.match(route.OPTIONS().headers.get("Access-Control-Allow-Headers"), /authorization/);

  // Someone already on the team is being offered another role.
  const offered = appInvitationRoute({ people: { ...people, members: [{ member_id: "m", email: "Sam@Example.org" }] } });
  await offered.POST(post(ask, signedIn));
  assert.equal(offered.emailInvitation.mock.calls[0].arguments[1].isMember, true);
});

test("the invitation email route refuses anyone who couldn't have sent it", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  const ask = {
    organizationId: "11111111-1111-4111-8111-111111111111", invitationId: "22222222-2222-4222-8222-222222222222",
  };
  const signedIn = { authorization: "Bearer example-token" };
  for (const [setup, body, headers, status] of [
    [{}, ask, {}, 401],
    [{ user: null }, ask, signedIn, 401],
    [{}, { ...ask, invitationId: "1" }, signedIn, 400],
    // Not on the team, and on it without managing it.
    [{}, ask, signedIn, 404],
    [{ people: { members: [], invitations: [] } }, ask, signedIn, 404],
  ]) {
    const { POST, emailInvitation } = appInvitationRoute(setup);
    assert.equal((await POST(post(body, headers))).status, status);
    assert.equal(emailInvitation.mock.callCount(), 0);
  }
});

// Client emails that BlendIQ asks for, with the database answering as it would for the caller.
function clientEmails({ user = {}, visit = {}, contact, profile, claim = "send", deliver } = {}) {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  const sender = user && { ...account.user, email_confirmed_at: "2026-01-01", user_metadata: { full_name: "Jane Doe" }, ...user };
  const saved = visit && {
    appointment_id: 7, identity_id: "maya", client_name: "Maya Rivera", client_email: null, services: "Balayage",
    appointment_date: "2099-01-06", appointment_start_time: "10:00:00", status: "confirmed", ...visit,
  };
  const requests = [];
  const claims = [];
  const mail = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    const { pathname, searchParams } = new URL(url);
    requests.push([pathname, new Headers(request.headers).get("authorization"), searchParams]);
    if (pathname.endsWith("/user")) {
      return sender ? Response.json(sender) : Response.json({ error_code: "bad_jwt", msg: "Invalid token" }, { status: 403 });
    }
    if (pathname.endsWith("/Appointments")) return Response.json(saved ? [saved] : []);
    if (pathname.endsWith("/IdentityContacts")) return Response.json(contact === null ? [] : [{ email: "maya@example.org", ...contact }]);
    return Response.json([{ display_name: "Jane’s Chair", email: "jane@example.org", ...profile }]);
  });
  const emails = importTS("lib/client-emails.ts", {
    "server-only": {},
    "@/lib/salon/access": {
      salonService: () => ({ rpc: async (name, args) => (claims.push([name, args]), { data: claim, error: null }) }),
    },
    "@/lib/email-design": emailDesign,
    "@/lib/mail": mailer(deliver ?? (async (message) => (mail.push(message), { accepted: [message.to.address] }))),
  });
  const { POST } = importTS("app/api/client-email/route.ts", { "@/lib/client-emails": emails });
  const send = async (body = {}, headers = { authorization: "Bearer example-token" }) => {
    const response = await POST(post({ appointmentId: 7, update: "bookingConfirmed", ...body }, headers));
    return { status: response.status, ...(await response.json()) };
  };
  return { send, mail, claims, requests };
}

test("BlendIQ can have a client emailed about their appointment", async () => {
  const { send, mail, claims, requests } = clientEmails();
  assert.deepEqual(await send(), { status: 200, result: "sent" });
  assert.deepEqual(claims, [["claim_client_email", { p_appointment_id: 7, p_sender: account.user.id }]]);
  const [message] = mail;
  assert.equal(message.subject, "Your appointment is confirmed");
  assert.deepEqual(message.to, { name: "", address: "maya@example.org" });
  assert.deepEqual(message.from, { name: "Jane’s Chair via BlendIQ", address: "site@example.org" });
  assert.equal(message.replyTo.address, "jane@example.org");
  assert.match(message.text, /^Hi Maya, Jane’s Chair confirmed your appointment on Tuesday, January 6 at 10:00 AM\. Service: Balayage\./);
  assert.match(message.html, />Jane’s Chair<\/td>/);
  assert.match(message.html, /Hi Maya, Jane’s Chair confirmed your appointment\./);
  assert.deepEqual(factsIn(message.html), { When: "Tuesday, January 6 at 10:00 AM", Service: "Balayage" });
  assert.doesNotMatch(message.html, /<a |undefined/);
  // Only ever their own appointments, never as the server.
  for (const [, authorization] of requests) assert.equal(authorization, "Bearer example-token");
  const [, , filters] = requests.find(([path]) => path.endsWith("/Appointments"));
  assert.equal(filters.get("user_id"), `eq.${account.user.id}`);
});

test("a stylist who shows no address keeps theirs private", async () => {
  const { send, mail } = clientEmails({ profile: { email: null, display_name: null } });
  assert.equal((await send()).result, "sent");
  assert.equal(mail[0].replyTo, undefined);
  assert.equal(mail[0].from.name, "Jane Doe via BlendIQ");
  assert.match(mail[0].text, /replies to this email aren’t read/);
  assert.ok(!JSON.stringify(mail[0]).includes(account.user.email));
});

test("names can’t put links or markup in a client's email", async () => {
  const { send, mail } = clientEmails({
    visit: { client_name: "<b>Win</b> https://evil.example/x", services: "see evil.example/now " + "x".repeat(200) },
    profile: { display_name: "Jane\r\nBcc: x@evil.example" },
  });
  assert.equal((await send()).result, "sent");
  assert.doesNotMatch(mail[0].text, /evil\.example|https:\/\//);
  assert.doesNotMatch(mail[0].html, /<b>/);
  assert.doesNotMatch(mail[0].from.name, /[\r\n]/);
  assert.ok(mail[0].text.length < 600);
});

test("clients only hear what is true of their appointment", async () => {
  for (const [setup, body, status] of [
    [{ user: null }, {}, 401],
    [{}, { update: "anything" }, 400],
    [{}, { update: "toString" }, 400],
    [{}, { appointmentId: "7" }, 400],
    [{ visit: null }, {}, 404],
    // Still a request, already canceled, and in the past.
    [{ visit: { status: "requested" } }, {}, 409],
    [{ visit: { status: "confirmed" } }, { update: "cancelled" }, 409],
    [{ visit: { appointment_date: "2020-01-01" } }, {}, 409],
  ]) {
    const { send, mail, claims } = clientEmails(setup);
    assert.equal((await send(body)).status, status);
    assert.equal(mail.length + claims.length, 0);
  }
  const { send } = clientEmails();
  assert.equal((await send({}, {})).status, 401);
  for (const [update, visitStatus] of [["bookingDenied", "denied"], ["seriesCancelled", "cancelled"], ["booked", null]]) {
    const { send, mail } = clientEmails({ visit: { status: visitStatus } });
    assert.equal((await send({ update })).result, "sent");
    assert.equal(mail.length, 1);
  }
});

test("limits and problems with a client's email are reported", async () => {
  for (const [setup, result] of [
    [{ claim: "recipient" }, "client"],
    [{ claim: "sender" }, "sender"],
    [{ claim: "site" }, "failed"],
    [{ claim: "closed" }, "failed"],
    [{ contact: { email: " " } }, "no_address"],
    [{ contact: null }, "no_address"],
    [{ contact: { email: "maya@example.org,kit@example.org" } }, "failed"],
    [{ user: { email_confirmed_at: undefined } }, "failed"],
    [{ deliver: async () => ({ accepted: [] }) }, "failed"],
  ]) {
    const { send, mail } = clientEmails(setup);
    assert.equal((await send()).result, result);
    assert.equal(mail.length, 0);
  }
  // Someone who asked online but isn't a client yet only has the address they typed.
  const typed = clientEmails({ contact: null, visit: { client_email: "rose@example.org" } });
  assert.equal((await typed.send()).result, "sent");
  assert.equal(typed.mail[0].to.address, "rose@example.org");
});

test("BlendIQ can have an invitation to a book emailed", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  const shareId = "33333333-3333-4333-8333-333333333333";
  const share = { share_id: shareId, email: "bea@example.org", status: "invited" };
  async function ask({ mine = [share], user = {}, claim = "send", body = { shareId }, headers = { authorization: "Bearer example-token" } } = {}) {
    const sender = user && { ...account.user, email_confirmed_at: "2026-01-01", user_metadata: { full_name: "Sam O.\nhttps://evil.example" }, ...user };
    const mail = [];
    const claims = [];
    mock.method(globalThis, "fetch", async (url, request) => {
      assert.equal(new Headers(request.headers).get("authorization"), "Bearer example-token");
      if (new URL(url).pathname.endsWith("/user")) {
        return sender ? Response.json(sender) : Response.json({ error_code: "bad_jwt", msg: "Invalid token" }, { status: 403 });
      }
      return Response.json({ mine });
    });
    const emails = importTS("lib/share-emails.ts", {
      "server-only": {}, "@/lib/seo": { SITE_URL: site },
      "@/lib/salon/access": {
        salonService: () => ({ rpc: async (...args) => (claims.push(args), { data: claim, error: null }) }),
      },
      "@/lib/email-design": emailDesign,
      "@/lib/mail": mailer(async (message) => (mail.push(message), { accepted: [message.to.address] })),
    });
    const { POST } = importTS("app/api/share-email/route.ts", { "@/lib/share-emails": emails });
    const response = await POST(post(body, headers));
    return { status: response.status, ...(await response.json()), mail, claims };
  }

  const { result, mail, claims } = await ask();
  assert.equal(result, "sent");
  assert.deepEqual(claims, [["claim_share_email", { p_share_id: shareId, p_sender: account.user.id }]]);
  assert.equal(mail[0].to.address, "bea@example.org");
  assert.ok(mail[0].text.includes(account.user.email));
  assert.doesNotMatch(mail[0].subject + mail[0].text, /evil\.example/);

  for (const [setup, status] of [
    [{ headers: {} }, 401],
    [{ user: null }, 401],
    [{ body: { shareId: "1" } }, 400],
    // Somebody else's, and one that was already answered.
    [{ mine: [] }, 404],
    [{ mine: [{ ...share, status: "accepted" }] }, 404],
  ]) {
    const refused = await ask(setup);
    assert.equal(refused.status, status);
    assert.equal(refused.mail.length + refused.claims.length, 0);
  }
  for (const [setup, expected] of [
    [{ claim: "recipient" }, "recipient"], [{ claim: "sender" }, "sender"], [{ claim: "closed" }, "failed"],
    [{ user: { email_confirmed_at: undefined } }, "failed"],
  ]) {
    const limited = await ask(setup);
    assert.equal(limited.result, expected);
    assert.equal(limited.mail.length, 0);
  }
});

test("refusals from the team functions are repeated and other failures stay private", async () => {
  let error = { code: "P0001", message: "Only the owner can change a manager." };
  const { changeTerms, answerInvitation, calls, refreshed } = organizationActions(() => Response.json(error, { status: 400 }));
  const shown = { role: "stylist", terms: null };
  assert.deepEqual(await changeTerms("salon-1", "member-1", {}, formOf(commission)), { error: error.message });
  // Someone else may have changed the team first, so the page catches up either way.
  assert.deepEqual(refreshed, ["/organizations/salon-1"]);

  // The database compares the role with the one that was shown before anything is shared.
  assert.deepEqual(await answerInvitation("invitation-1", shown, true), { error: error.message });
  assert.deepEqual(calls.at(-1), ["answer_team_invitation", { p_invitation_id: "invitation-1", p_role: "stylist", p_accept: true }]);

  const logged = mock.method(console, "error", () => {});
  error = { code: "42501", message: "permission denied for schema team_private" };
  const { error: message } = await answerInvitation("invitation-1", shown, false);
  assert.match(message, /Refresh the page/);
  assert.doesNotMatch(message, /team_private/);
  assert.equal(logged.mock.callCount(), 1);
});

const salonData = () => importTS("lib/salon-data.ts", { "@/lib/booth-rentals": importTS("lib/booth-rentals.ts") });
// Run the actions of a salon's workspace, recording each database function they call.
function salonActions(respond = () => new Response(null, { status: 204 })) {
  const calls = [];
  mock.method(globalThis, "fetch", async (url, request) => {
    const name = new URL(url).pathname.split("/").at(-1);
    calls.push([name, JSON.parse(request.body)]);
    return respond(name);
  });
  const booths = importTS("lib/booth-rentals.ts");
  const actions = importTS("app/account/organizations/salon-actions.ts", {
    "next/cache": { revalidatePath() {} }, "next/navigation": { redirect },
    "@/lib/auth": { requireUser: async () => account.user },
    "@/lib/booth-rentals": booths,
    "@/lib/organizations": { organizationPath: (id) => "/organizations/" + id },
    "@/lib/salon-data": salonData(),
    "@/lib/team-functions": teamFunctions(), "@/lib/utils": utils,
  });
  return { ...actions, calls };
}
const item = "55555555-5555-4555-8555-555555555555";

test("a salon's details are saved a part at a time", async () => {
  const { saveDetails, calls } = salonActions();
  const save = (part, fields) => saveDetails(team, part, {}, formOf(fields));
  const saved = () => calls.at(-1)[1].p_changes;
  await save("business", { name: "Fern", was_name: "Fern", phone: " 555 ", email: "", website: "" });
  assert.deepEqual(calls, [["save_salon_details", { p_organization_id: team, p_changes: { phone: "555", email: "", website: "" } }]]);
  await save("business", { name: "Olive", was_name: "Fern" });
  assert.deepEqual(calls[1], ["rename_team", { p_organization_id: team, p_name: "Olive" }]);
  await save("hours", { open_0: "yes", opens_0: "09:00", closes_0: "17:30", opens_1: "09:00", closes_1: "08:00" });
  assert.deepEqual(saved(), { hours: [{ day: 0, opens: "09:00", closes: "17:30" }] });
  await save("policies", { min_notice_hours: "24", max_days_ahead: "", cancellation_hours: "48", policy_text: "Be on time." });
  assert.deepEqual(saved(), { min_notice_hours: 24, max_days_ahead: null, cancellation_hours: 48, policy_text: "Be on time." });
  await save("branding", { brand_color: "#112233" });
  assert.deepEqual(saved(), { brand_color: null });
  const count = calls.length;
  assert.match((await save("hours", { open_2: "yes", opens_2: "17:00", closes_2: "09:00" })).error, /Wednesday has to close after it opens/);
  assert.match((await save("policies", { min_notice_hours: "soon" })).error, /from the lists/);
  assert.match((await save("business", { name: " " })).error, /name/);
  assert.match((await save("everything", {})).error, /what to change/);
  assert.match((await saveDetails("../other", "business", {}, formOf({ name: "x", was_name: "x" }))).error, /Choose a salon/);
  assert.equal(calls.length, count);
});

test("a salon's texts only use what can be filled in, and fit in one text", async () => {
  const { saveTemplate, saveTexts, calls } = salonActions((name) =>
    name === "salon_details" ? Response.json({ text_templates: { booked: "Booked!", reminder: "Old" } }) : new Response(null, { status: 204 }));
  const save = (id, fields) => saveTemplate(team, id, {}, formOf(fields));
  for (const [text, problem] of [
    ["", /Enter a message/], ["See you {{appointment_day}}", /Unknown variable: appointment_day/], ["See you {{appointment_date", /Complete the variable/],
    ["x".repeat(161), /161 characters/],
  ]) assert.match((await save("reminder", { text })).error, problem);
  assert.match((await save("other", { text: "Hi" })).error, /Choose a text/);
  assert.equal(calls.length, 0);
  // Pasted curly quotes and dashes would cut a text short, so they're made plain. The others stay.
  await save("reminder", { text: "We’re ready – {{ client_first_name }}" });
  assert.deepEqual(calls.at(-1)[1].p_changes, { text_templates: { booked: "Booked!", reminder: "We're ready - {{ client_first_name }}" } });
  const { TEXT_TEMPLATES } = salonData();
  await save("reminder", { text: ` ${TEXT_TEMPLATES.find(({ id }) => id === "reminder").standard}\n` });
  assert.deepEqual(calls.at(-1)[1].p_changes, { text_templates: { booked: "Booked!" } });
  await saveTexts(team, {}, formOf({ sends_texts: "yes", confirmations: "yes", changes: "yes", waitlist: "yes" }));
  assert.deepEqual(calls.at(-1)[1].p_changes, { sends_texts: true, text_kinds: { cancellations: false, reminders: false } });
  // The page hides the kinds then, and still sends them.
  await saveTexts(team, {}, formOf({ confirmations: "yes", changes: "yes", cancellations: "yes", reminders: "yes" }));
  assert.deepEqual(calls.at(-1)[1].p_changes, { sends_texts: false, text_kinds: { waitlist: false } });
});

test("a text's variables can be shown as chips, and filled in for a preview", () => {
  const { TEXT_KINDS, TEXT_TEMPLATES, templateParts, templateProblem, sampleText, textLength } = salonData();
  assert.deepEqual(templateParts("Hi {{ client_first_name }}{{appointment_time}}, {{nope}} }}"), [
    "Hi ", { variable: "client_first_name" }, { variable: "appointment_time" }, ", {{nope}} }}",
  ]);
  assert.deepEqual(templateParts(""), []);
  assert.equal(sampleText(" {{client_name}}, {{appointment_date}} {{nope}}\n"), "Maya Rivera, Tuesday, Nov. 10th {{nope}}");
  assert.equal(textLength("{{client_name}} [€]"), "Alexandria Montgomery [€]".length + 3);
  for (const { id, kind, standard } of TEXT_TEMPLATES) {
    assert.ok(TEXT_KINDS.some((one) => one.id === kind), id);
    assert.equal(templateProblem(standard), null, id);
    // What the editor reads back from its chips is what it was given.
    assert.equal(templateParts(standard).map((part) => part.variable ? `{{${part.variable}}}` : part).join(""), standard);
  }
});

test("services, stock, commission and rent are checked before they're saved", async () => {
  const { saveService, saveStock, changeStock, saveCommission, saveRent, recordRent, undoRent, closeSalon, calls } = salonActions();
  const service = { name: " Gloss ", price: "$1,045.50", minutes: "45", is_active: "yes", people: [item, "everyone"] };
  await saveService(team, item, {}, formOf(service));
  assert.deepEqual(calls.at(-1)[1], {
    p_organization_id: team, p_service_id: item, p_people: [item],
    p_service: { name: "Gloss", category: "", description: "", price: 1045.5, minutes: 45, price_is_from: false, is_active: true, for_everyone: false },
  });
  await saveStock(team, item, {}, formOf({ kind: "retail", name: "Oil", quantity: "2", low_at: "", cost: "4.10", price: "12" }));
  assert.deepEqual(calls.at(-1)[1].p_item, { kind: "retail", name: "Oil", brand: "", size: "", quantity: 2, low_at: null, cost_cents: 410, price_cents: 1200 });
  await changeStock(team, item, {}, formOf({ amount: "1.5", direction: "take" }));
  assert.equal(calls.at(-1)[1].p_change, -1.5);
  await saveCommission(team, item, {}, formOf({ service: "45.5%", retail: "10", starts_on: "2027-03-01" }));
  assert.deepEqual(calls.at(-1), ["set_commission", { p_organization_id: team, p_member_id: item, p_service_percent: 45.5, p_retail_percent: 10, p_starts_on: "2027-03-01" }]);
  await saveRent(team, item, {}, formOf({ amount: "$1,200.50", every: "month", starts_on: "2027-03-01" }));
  assert.equal(calls.at(-1)[1].p_amount_cents, 120050);
  await saveRent(team, item, {}, formOf({ amount: "0", every: "week", starts_on: "2027-03-01" }));
  assert.equal(calls.at(-1)[1].p_amount_cents, 0);
  await recordRent(team, item, "2027-03-01", {}, formOf({ paid_on: "2027-03-02", method: "Gold" }));
  assert.deepEqual([calls.at(-1)[1].p_paid_on, calls.at(-1)[1].p_method], ["2027-03-02", null]);
  await undoRent(team, item, "2027-03-01");
  assert.equal(calls.at(-1)[1].p_paid_on, null);

  const count = calls.length;
  for (const wrong of [
    saveService(team, item, {}, formOf({ ...service, name: "" })), saveService(team, item, {}, formOf({ ...service, price: "free" })),
    saveService(team, item, {}, formOf({ ...service, minutes: "4" })), saveService(team, item, {}, formOf({ ...service, minutes: "" })),
    saveStock(team, item, {}, formOf({ kind: "retail", name: "Oil", quantity: "-1" })), changeStock(team, item, {}, formOf({ amount: "0" })),
    saveCommission(team, item, {}, formOf({ service: "101", retail: "10", starts_on: "2027-03-01" })),
    saveCommission(team, item, {}, formOf({ service: "40", retail: "10", starts_on: "soon" })),
    saveRent(team, item, {}, formOf({ amount: "", every: "week", starts_on: "2027-03-01" })),
    saveRent(team, item, {}, formOf({ amount: "10", every: "day", starts_on: "2027-03-01" })),
    closeSalon(team, {}, formOf({})),
  ]) assert.ok((await wrong).error);
  assert.equal(calls.length, count);
  await assert.rejects(closeSalon(team, {}, formOf({ sure: "yes" })), /Redirected to \/account/);
  assert.equal(calls.at(-1)[0], "close_team");
});

const formResult = importTS("lib/form-result.ts");

test("a toast says how an action went, a few at a time", () => {
  const { announce, showToast, dismissToast, toastStore } = importTS("lib/toasts.ts", { "@/lib/form-result": formResult });
  const seen = () => toastStore.read().map(({ tone, message }) => [tone, message]);
  const changed = mock.fn();
  const stop = toastStore.subscribe(changed);

  // Its id lets the control that asked take it away when it tries again.
  assert.equal(announce({ success: "Location saved." }), toastStore.read()[0].id);
  announce({ warning: "The invitation is saved, but the email couldn’t be sent.", saved: true });
  announce({ error: "Enter a name." });
  assert.deepEqual(seen(), [
    ["success", "Location saved."], ["warning", "The invitation is saved, but the email couldn’t be sent."], ["error", "Enter a name."],
  ]);
  // Nothing to say.
  assert.equal(announce({}), undefined);
  assert.equal(changed.mock.callCount(), 3);

  // Trying again and getting the same answer doesn't stack up, but shows again.
  const before = toastStore.read().at(-1).id;
  showToast("Enter a name.", "error");
  assert.equal(seen().length, 3);
  assert.notEqual(toastStore.read().at(-1).id, before);
  showToast("Rent marked as paid.", "success");
  assert.deepEqual(seen().map(([tone]) => tone), ["warning", "error", "success"]);

  dismissToast(toastStore.read()[0].id);
  assert.deepEqual(seen().map(([tone]) => tone), ["error", "success"]);
  stop();
  showToast("Later.", "success");
  assert.equal(changed.mock.callCount(), 6);
});

test("only a change that was made counts as saved", () => {
  const { wasSaved } = formResult;
  assert.deepEqual([{ success: "Saved." }, { warning: "But…", saved: true }].map(wasSaved), [true, true]);
  assert.deepEqual([{}, { error: "No." }, { warning: "We couldn’t confirm this was saved." }].map(wasSaved), [false, false, false]);

  const { connectionError } = importTS("components/business-dashboard/use-save.ts", {
    "next/navigation": { unstable_rethrow(error) { if (error.digest) throw error; } },
    "@/lib/form-result": formResult, "@/lib/toasts": {}, "@/components/ui/save-button": {},
  });
  // It may have been saved, so it mustn't offer to do it again.
  const unanswered = connectionError(new Error("Failed to fetch"));
  assert.match(unanswered.warning, /couldn’t confirm/);
  assert.deepEqual([unanswered.error, wasSaved(unanswered)], [undefined, false]);
  assert.throws(() => connectionError(Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/account;307;" })), /NEXT_REDIRECT/);
});

test("a save button's drops always have a shape, and settle as a check or an exclamation mark", () => {
  // Remembers every number that a shape was drawn with.
  class Path2D {
    numbers = [];
    static {
      for (const name of ["moveTo", "lineTo", "arc", "quadraticCurveTo", "bezierCurveTo", "closePath"])
        this.prototype[name] = function (...numbers) { this.numbers.push(...numbers); };
    }
  }
  globalThis.Path2D = Path2D;
  try {
    const motion = importTS("lib/save-button-motion.ts");
    const check = (mark, when) => {
      assert.ok(mark.path.numbers.length > 0 && mark.path.numbers.every(Number.isFinite), when);
      assert.ok([mark.first.x, mark.first.y, mark.second.x, mark.second.y, mark.angle, mark.distance].every(Number.isFinite), when);
    };
    const settled = { savedMark: new Set(), failedMark: new Set() };
    for (let answered = 0; answered <= 2400; answered += 37) {
      const from = motion.stirringMark(answered, { labelWidth: 90 });
      check(from, `stirring at ${answered}`);
      check(motion.stirringMark(answered, { again: true }), `again at ${answered}`);
      for (const name of ["savedMark", "failedMark"]) {
        for (let time = 0; time <= 700; time += 13) check(motion[name](time, from), `${name} at ${time}, answered at ${answered}`);
        settled[name].add(JSON.stringify(motion[name](9999, from).path.numbers.map((number) => Math.round(number * 100) / 100 + 0)));
      }
    }
    // The check is the same wherever the drops were. The exclamation mark may be drawn from either drop.
    assert.equal(settled.savedMark.size, 1);
    assert.ok(settled.failedMark.size <= 4, `${settled.failedMark.size} exclamation marks`);
    // Upright, with the bar above the dot.
    const mark = motion.failedMark(9999, motion.stirringMark(500));
    const [top, bottom] = [mark.first.y, mark.second.y].sort((a, b) => a - b);
    assert.ok(Math.abs(mark.first.x) < 0.01 && Math.abs(mark.second.x) < 0.01 && top < 0 && bottom > 0);
    // They come in from outside the label.
    assert.ok(Math.abs(motion.stirringMark(0, { labelWidth: 90 }).second.x) > 45);
  } finally {
    delete globalThis.Path2D;
  }
});

function accountMenu({ teams = [], business = null, salon = null, invitations = [], ...overrides } = {}) {
  const { getAccountMenu } = importTS("lib/account-menu.ts", {
    "server-only": {},
    "@/lib/business-dashboard": { getBusinessDashboardMembership: async () => business },
    "@/lib/business-locations": { LOCATIONS_PATH: "/account/dashboard/locations" },
    "@/lib/organizations": {
      getMyInvitations: overrides.getMyInvitations ?? (async () => invitations),
      getMyTeam: overrides.getMyTeam ?? (async () => ({ teams, invitations })),
    },
    "@/lib/salon/access": {
      managesSalon: (role) => role === "owner" || role === "admin",
      mySalonAccount: async () => salon,
      PORTAL_PATH: "/account/salon",
    },
    "@/lib/salon-sections": salonSections,
  });
  return getAccountMenu(account.user);
}
const menuOf = (groups) => groups.map(({ label, links }) => [label, links.map((link) => link.label)]);
const everyone = [undefined, ["Account", "BlendIQ plan"]];
const allSections = ["Overview", "Team", "Calendar", "Clients", "Services", "Messaging", "Inventory", "Finances", "Billing", "Settings"];

test("one account menu has every page that a person's roles open", async () => {
  const qbg = (role, terms) => ({ business: { organizationId: "qbg", role }, teams: [{ organization_id: "qbg", name: "Quantum Beauty Group", role, ...terms }] });
  assert.deepEqual(menuOf(await accountMenu()), [everyone]);

  const owner = await accountMenu(qbg("owner"));
  assert.deepEqual(menuOf(owner), [everyone, ["Business", ["Overview", "Locations", ...allSections.slice(1)]]]);
  const hrefs = owner.flatMap(({ links }) => links.map(({ href }) => href));
  assert.equal(new Set(hrefs).size, hrefs.length);
  assert.deepEqual(hrefs.slice(2, 5), ["/account/organizations/qbg/overview", "/account/dashboard/locations", "/account/organizations/qbg"]);
  assert.deepEqual(owner[1].links.filter(({ divided }) => divided).map(({ label }) => label), ["Services", "Finances"]);

  // Only owners can open locations.
  assert.deepEqual(menuOf(await accountMenu(qbg("admin"))), [everyone, ["Business", allSections]]);
  assert.deepEqual(menuOf(await accountMenu(qbg("member"))), [everyone, ["Business", ["Team", "Calendar"]]]);

  assert.deepEqual(menuOf(await accountMenu({ salon: { role: "stylist" } })), [everyone, ["Salon", ["Salon portal"]]]);
  assert.deepEqual(menuOf(await accountMenu({ salon: { role: "booth_renter" } })), [everyone, ["Salon", ["Salon portal", "Booth rent billing"]]]);

  // Everyone can open the salons they're in, and two may have the same name.
  const teams = [
    { organization_id: "a", name: "Bloom", role: "admin" },
    { organization_id: "b", name: "Bloom", role: "stylist", employment_type: "commission" },
    { organization_id: "c", name: null, role: "booth_renter" },
  ];
  const several = await accountMenu({ teams });
  assert.deepEqual(menuOf(several), [
    everyone, ["Bloom", allSections], ["Bloom", ["Team", "Calendar", "Services", "Inventory", "Finances"]], ["Organization", ["Team", "Calendar", "Finances"]],
  ]);
  assert.equal(new Set(several.map(({ id }) => id)).size, 4);
  assert.ok(several.slice(2).every(({ links }) => links.every(({ divided }) => !divided)));
});

test("the account menu counts invitations and leaves out what it can't load", async () => {
  const [{ links: [overview] }] = await accountMenu({ invitations: [{}, {}] });
  assert.equal(overview.waiting, 2);
  // A salon someone wants to hand over waits for an answer as well.
  const offered = await accountMenu({ getMyTeam: async () => ({ teams: [], invitations: [{}], handovers: [{}] }) });
  assert.equal(offered[0].links[0].waiting, 2);

  const logged = mock.method(console, "error", () => {});
  const down = async () => { throw new Error("Database down"); };
  const groups = await accountMenu({ business: { organizationId: "qbg", role: "owner" }, getMyTeam: down });
  assert.deepEqual(menuOf(groups), [everyone, ["Business", ["Locations"]]]);
  assert.equal(groups[0].links[0].waiting, undefined);
  assert.equal(logged.mock.callCount(), 1);
});

test("every page in the account menu exists, with the menu's words as its heading", async () => {
  const groups = await accountMenu({
    business: { organizationId: "qbg", role: "owner" }, teams: [{ organization_id: "qbg", name: "QBG", role: "owner" }], salon: { role: "booth_renter" },
  });
  const folders = { "/account": "(overview)", "/account/salon": "(portal)", "/account/organizations/qbg": "(team)", "/account/organizations/qbg/clients": "(list)", "/account/dashboard/locations": "(list)" };
  for (const { href, label } of groups.flatMap(({ links }) => links)) {
    const folder = `app${href.replace("/qbg", "/[organizationId]")}/${folders[href] ?? ""}`;
    assert.ok(fs.existsSync(new URL(`../${folder}/page.tsx`, import.meta.url)), folder);
    const layout = fs.readFileSync(new URL(`../${folder}/layout.tsx`, import.meta.url), "utf8");
    // A salon's sections take their heading from the same list as the menu.
    const section = salonSections.SALON_SECTIONS.find((one) => one.label === label && href.startsWith("/account/organizations/"));
    assert.match(layout, new RegExp(section ? `section="${section.id}"` : `title="${label}"`), folder);
  }
});

test("the old business dashboard address leads to the overview, or to the team for people without one", async () => {
  const open = (role) => importTS("app/account/dashboard/page.tsx", {
    "next/navigation": { redirect: (path) => { throw new Error(`Redirected to ${path}`); } },
    "@/lib/business-dashboard": { requireBusinessDashboardAccess: async () => ({ membership: { organizationId: "qbg", role } }) },
    "@/lib/organization-roles": { managesPeople: (mine) => mine === "owner" || mine === "admin" },
    "@/lib/salon-sections": salonSections,
  }).default();
  await assert.rejects(open("owner"), /Redirected to \/account\/organizations\/qbg\/overview$/);
  await assert.rejects(open("admin"), /Redirected to \/account\/organizations\/qbg\/overview$/);
  await assert.rejects(open("member"), /Redirected to \/account\/organizations\/qbg$/);
});

test("reset callback exchanges a PKCE code once, persists cookies and removes the code from the URL", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  const { NextRequest } = load("next/server");
  const { proxy } = importTS("proxy.ts");
  const { createServerClient } = load("@supabase/ssr");
  const cookies = new Map();
  const api = mock.method(globalThis, "fetch", async (url, options) => {
    const endpoint = new URL(url);
    if (endpoint.pathname.endsWith("/recover")) return Response.json({});
    assert.equal(endpoint.searchParams.get("grant_type"), "pkce");
    const body = JSON.parse(options.body);
    assert.equal(body.auth_code, "example_code");
    assert.ok(body.code_verifier);
    return Response.json({
      access_token: "example",
      refresh_token: "refresh",
      token_type: "bearer",
      expires_in: 3600,
      user: account.user,
    });
  });
  const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, "test", {
    cookies: {
      getAll: () => [],
      setAll: (entries) => entries.forEach(({ name, value }) => cookies.set(name, value)),
    },
  });
  assert.equal((await client.auth.resetPasswordForEmail(account.user.email)).error, null);
  const req = new NextRequest(site + "/account/password-reset?code=example_code");
  for (const [name, value] of cookies) req.cookies.set(name, value);
  const result = await proxy(req);
  assert.equal(api.mock.callCount(), 2);
  assert.equal(result.headers.get("Location"), site + "/account/password-reset?reset=ready");
  assert.match(result.headers.get("Cache-Control"), /no-store/);
  assert.ok(result.cookies.get("sb-db-auth-token")?.value);
  const expired = await proxy(new NextRequest(site + "/account/password-reset?code=example_code"));
  assert.equal(expired.headers.get("Location"), site + "/account/password-reset?reset=expired");
  assert.equal(api.mock.callCount(), 2);
});

test("email links that land on the welcome page are told apart", () => {
  const { readEmailLink } = importTS("lib/auth-messages.ts", {
    "@/lib/salon/password": importTS("lib/salon/password.ts"),
  });
  const read = (search, hash = "") => readEmailLink({ search, hash });
  assert.equal(read(""), null);
  assert.equal(read("", "#section"), null);
  assert.equal(read("", "#error=access_denied&error_code=otp_expired"), "failed");
  assert.equal(read("?error=access_denied&error_code=otp_expired"), "failed");
  assert.equal(read("", "#access_token=a&refresh_token=b&type=recovery"), "recovery");
  assert.equal(read("", "#access_token=a&refresh_token=b&type=signup"), "confirmed");
  assert.equal(read("?code=example"), "confirmed");
});

test("sign-in errors say what to do, and network errors use the caller's words", () => {
  const { passwordGuidance } = importTS("lib/salon/password.ts");
  const { authErrorText } = importTS("lib/auth-messages.ts", {
    "@/lib/salon/password": { passwordGuidance },
  });
  const failure = (code, name = "AuthApiError") => Object.assign(new Error("From Supabase"), { code, name });
  assert.match(authErrorText(failure("invalid_credentials"), "Fallback"), /don’t match/);
  assert.equal(authErrorText(failure("weak_password"), "Fallback"), passwordGuidance);
  assert.match(authErrorText(failure("over_email_send_rate_limit"), "Fallback"), /Wait a minute/);
  assert.equal(authErrorText(failure("user_banned"), "Fallback"), "From Supabase");
  assert.equal(authErrorText(failure(undefined, "AuthRetryableFetchError"), "Fallback"), "Fallback");
  assert.equal(authErrorText("unexpected", "Fallback"), "Fallback");
});

test("the text demo sends what BlendIQ sends by default", () => {
  const variables = importTS("components/blendiq/appointment-text-variables.ts");
  const { appointmentTextTypes, fillMessage, messageLength, smsCharacterLimit } = importTS(
    "components/blendiq/appointment-text-messages.ts",
    { "./appointment-text-variables": variables },
  );
  // From AppointmentSmsType in the app's appointment_sms.dart.
  assert.deepEqual(appointmentTextTypes.map(({ template }) => fillMessage(template, "example")), [
    "Hi Dana, Maya booked an appointment for you on Tuesday, Jan. 12th at 10:00 AM. Contact your stylist with any questions.",
    "Hi Dana Kowalski, your online booking request has been confirmed! See you on Tuesday, Jan. 12th at 10:00 AM.",
    "Hi Dana, your appointment on Tuesday, Jan. 12th at 10:00 AM has been canceled. Please contact your stylist to rebook.",
    "Hi Dana, your appointment has been rescheduled to Tuesday, Jan. 12th at 10:00 AM.",
  ]);
  for (const { template } of appointmentTextTypes) assert.ok(messageLength(template) <= smsCharacterLimit);
});

test("the level calculator demo mixes what BlendIQ mixes", () => {
  const { mixLevels } = importTS("components/blendiq/hair-levels.ts");
  const mix = (...levels) => {
    const { lowGrams, highGrams, lowPercent, highPercent } = mixLevels(...levels);
    return [lowGrams, highGrams, lowPercent, highPercent];
  };
  // From LevelCalculatorService in the app's level_calculator_service.dart.
  assert.deepEqual(mix(5, 6, 8, 60), [40, 20, 67, 33]);
  // Neighbors in one category are an even mix, even among the darkest levels.
  assert.deepEqual(mix(4, 5, 6, 60), [30, 30, 50, 50]);
  assert.deepEqual(mix(1, 2, 3, 50), [25, 25, 50, 50]);
  // Otherwise a dark low level counts for a fifth less.
  assert.deepEqual(mix(2, 5, 8, 60), [24, 36, 40, 60]);
});

const demoMoney = () => {
  const levels = importTS("components/blendiq/hair-levels.ts");
  const backbar = importTS("components/blendiq/backbar-stock.ts", { "./hair-levels": levels });
  return { backbar, finance: importTS("components/blendiq/finance-month.ts", { "./backbar-stock": backbar }) };
};

test("the backbar demo counts stock the way BlendIQ does", () => {
  const { colorVisits, costOf, openingStock, runningLow, takeFormula } = demoMoney().backbar;
  const low = (stock) => runningLow(stock).map(({ name }) => name);
  const [dana, amara] = colorVisits.map(({ formula }) => formula);
  assert.deepEqual(low(openingStock), ["Copper"]);
  // From inventoryQuantityAfterConsumption in the app's backbar_butler_services.dart.
  const afterDana = takeFormula(openingStock, dana);
  assert.deepEqual([afterDana["5n"], afterDana["6n"], afterDana["20vol"]], [2, 2.75, 1.12]);
  assert.equal(takeFormula({ ...openingStock, "5n": 0.2 }, dana)["5n"], 0);
  // At its low-stock number counts as low, and the lowest is first.
  assert.deepEqual(low(afterDana), ["Copper", "5 neutral"]);
  assert.deepEqual(low(takeFormula(afterDana, amara)), ["Copper", "9 gold", "20 vol developer", "5 neutral"]);
  // From costOfMaterials in the app's product_cost.dart.
  assert.deepEqual([costOf(dana), costOf(amara)], [10.34, 14.36]);
});

test("the finance demo adds up the way BlendIQ does", () => {
  const { monthSoFar, newExpenses, serviceProfits, setAside, visitsToday } = demoMoney().finance;
  const everyone = visitsToday.map(({ client }) => client);
  // The day demo's Finance Tracker shows the same evening.
  const { income, expenses, profit } = monthSoFar(everyone, []);
  assert.deepEqual([income, expenses, profit, setAside(profit, 20)], [2696, 512, 2184, 436.8]);
  assert.equal(monthSoFar(everyone, newExpenses.map(({ name }) => name)).expenses, 784);
  assert.equal(setAside(-50, 20), 0);
  // Services can't have earned more than the month did. The rest is tips and retail.
  assert.equal(serviceProfits([]).reduce((total, { earned }) => total + earned, 0) + 406, monthSoFar([], []).income);
  const order = (done) => serviceProfits(done).map(({ service }) => service);
  assert.deepEqual(order(everyone.slice(0, 2)), ["Root touch-up", "Haircut", "Balayage + Gloss", "Blowout"]);
  assert.deepEqual(order(everyone.slice(0, 3)), ["Balayage + Gloss", "Root touch-up", "Haircut", "Blowout"]);
  const [balayage] = serviceProfits(everyone);
  assert.equal(balayage.hourly.toFixed(2), "74.26");
});

test("the punch card demo counts, words and discounts the way BlendIQ does", () => {
  const { blowoutCard, conditionOf, discountOn, offerOf, punchesAfter, rewardLabel, rewards } = importTS(
    "components/blendiq/punch-card.ts",
    { "./finance-month": demoMoney().finance },
  );
  // From PunchCard in the app's punch_card_models.dart.
  assert.deepEqual(rewards.map(rewardLabel), ["Free service", "50% off", "$15 off"]);
  assert.equal(conditionOf(blowoutCard), "After 9 Blowout visits");
  assert.equal(offerOf(blowoutCard), "After 9 Blowout visits, get a free service.");
  assert.equal(offerOf({ ...blowoutCard, services: [], reward: rewards[1] }), "After 9 visits, get 50% off.");
  assert.equal(offerOf({ ...blowoutCard, services: ["Blowout", "Haircut"], reward: rewards[2] }), "After 9 Blowout or Haircut visits, get $15 off.");
  // From use_reward and count_visit in its punch card migrations.
  assert.deepEqual(rewards.map((reward) => discountOn(60, reward)), [60, 30, 15]);
  assert.equal(discountOn(10, rewards[2]), 10);
  assert.equal(discountOn(33.33, rewards[1]), 16.67);
  assert.equal(punchesAfter(8, blowoutCard, false), 9);
  assert.equal(punchesAfter(11, blowoutCard, true), 2);
});

test("the formula selector demo weighs, words and lists formulas the way BlendIQ does", () => {
  const levels = importTS("components/blendiq/hair-levels.ts");
  const { formulaColor, formulaNamed, hairColors, recipeOf, weigh } = importTS("components/blendiq/formulas.ts", { "./hair-levels": levels });
  const grams = (name, batch) => weigh(formulaNamed(name), batch).map(({ shade, grams }) => [shade, grams]);
  // From buildFormulaBlock and FormulaSelectorService in the app's formula_selector_service.dart.
  assert.deepEqual(grams("Ginger Snap", 60), [["07CB", 52], ["Yellow Kicker", 8]]);
  assert.deepEqual(grams("Rose Sangria", 100), [["05RV", 50], ["06VRO", 30], ["Red Kicker", 7], ["Violet Kicker", 13]]);
  assert.deepEqual(grams("Sexy Satin", 50), [["06N", 17], ["06NCH", 17], ["06NB", 17]]);
  assert.equal(recipeOf(formulaNamed("Ginger Snap"), 60), "• Ginger Snap:\n- 52 g [SEQ 07CB]\n- 8 g [SEQ Yellow Kicker]\n- 60 g [Developer]");
  assert.match(recipeOf(formulaNamed("Forged Steel"), 60), /Step 1:\n- Pretone with equal parts 07V & 000 on lifted level 8 hair\.\nStep 2:\n- 30 g \[SEQ 06T\]/);
  for (const { levels: byLevel } of hairColors) for (const byTone of Object.values(byLevel)) for (const formulas of Object.values(byTone)) {
    // A tone that's there has something to fan out, and no two swatches in a fan are the same.
    assert.ok(formulas.length > 0 && new Set(formulas.map(({ name }) => name)).size === formulas.length);
    for (const formula of formulas) {
      assert.equal(formula.parts.reduce((sum, [, part]) => sum + part, 0), 30);
      assert.doesNotMatch(formulaColor(formula), /undefined|NaN/);
    }
  }
});

test("the client vault demo warns about the same things BlendIQ does", () => {
  const photo = { default: {} };
  const { clients, isPatchTestOld, lastSeen, today } = importTS("components/blendiq/client-cards.ts", {
    "./backbar-stock": demoMoney().backbar,
    ...Object.fromEntries(["blonde-after", "blonde-before", "copper-after", "gloss-after", "gloss-before"].map((name) => [`@/public/blendiq/portfolio/${name}.webp`, photo])),
  });
  const seen = (...dates) => lastSeen({ visits: dates.map((date) => ({ date })) });
  // From RetentionSettings in the app's retention_settings.dart: 31 days is moderate and 61 is high.
  assert.deepEqual(seen("2026-12-13"), { days: 30, risk: "Low risk" });
  assert.deepEqual(seen("2026-12-12"), { days: 31, risk: "Moderate risk" });
  assert.deepEqual(seen("2026-11-13"), { days: 60, risk: "Moderate risk" });
  assert.deepEqual(seen("2026-11-12"), { days: 61, risk: "High risk" });
  // Only visits that happened count.
  assert.equal(lastSeen({ visits: [{ date: today, status: "Scheduled" }, { date: "2026-12-01" }] }).days, 42);
  // From ClientSafety.patchTestIsOld in its client_safety.dart.
  assert.equal(isPatchTestOld("2026-07-12"), false);
  assert.equal(isPatchTestOld("2026-07-11"), true);
  for (const { name, visits } of clients) {
    assert.ok(visits.some(({ status }) => !status), name);
    assert.deepEqual(visits.map(({ date }) => date), visits.map(({ date }) => date).toSorted().reverse(), name);
  }
});

test("every service map in the demo has its drawing, and its marks stay on the paper", () => {
  const { isNote, kinds, lastHaircut, pathOf, sheetHeight, sheetWidth } = importTS("components/blendiq/service-maps.ts");
  for (const { opensOn, start, shortcuts, views } of kinds) {
    assert.ok(views.some(({ id }) => id === opensOn));
    // The waiver is drawn by the page itself.
    for (const { id } of views) if (id !== "waiver") assert.match(fs.readFileSync(new URL(`../public/blendiq/maps/${id}.svg`, import.meta.url), "utf8"), /viewBox="0 0 300 400"/);
    for (const mark of [...start, ...lastHaircut, ...shortcuts.flatMap(({ marks }) => marks)])
      for (const [x, y] of isNote(mark) ? [mark.at] : mark.points) assert.ok(x >= 0 && x <= sheetWidth && y >= 0 && y <= sheetHeight);
    // A shortcut takes off what it put on, so its marks have to be known by its name.
    for (const { label, marks } of shortcuts) assert.ok(marks.length && marks.every(({ from }) => from === label));
  }
  // From _paintStroke in the app's service_map_painter.dart. A tap is a dot.
  assert.equal(pathOf([[1, 2]]), "M1 2L1 2");
  assert.equal(pathOf([[0, 0], [10, 0], [10, 10]]), "M0 0Q10 0 10 5L10 10");
});

test("a first checkout makes one Stripe customer, and closes the ones left open", async () => {
  // Another window can have saved its own customer a moment earlier.
  for (const [saved, expected] of [[null, "cus_new"], ["cus_first", "cus_first"]]) {
    let row = saved && { stripe_customer_id: saved };
    const asked = [];
    const db = { from: () => ({
      upsert: async (fields, { ignoreDuplicates }) => (assert.equal(ignoreDuplicates, true), (row ??= fields), { error: null }),
      update: (fields) => ({ eq: () => ({ is: async () => ((row.stripe_customer_id ??= fields.stripe_customer_id), { error: null }) }) }),
      select: () => ({ eq: () => ({ single: async () => ({ data: row, error: null }) }) }),
    }) };
    const services = {
      db, prices: { list: priceList },
      customers: { create: async (fields) => (asked.push(["customer", fields]), { id: "cus_new" }) },
      checkout: { sessions: {
        list: async ({ customer, status }) => (asked.push(["open", customer, status]), { data: [{ id: "cs_old" }, { id: "cs_paid" }] }),
        // One that was paid just now can't be closed any more.
        expire: async (id) => { asked.push(["expire", id]); if (id === "cs_paid") throw Object.assign(new Error("Not open"), { type: "StripeInvalidRequestError" }); },
        create: async (fields) => (asked.push(["checkout", fields.customer]), { client_secret: "secret" }),
      } },
    };
    assert.equal((await billingRoute("checkout", { ...account, customerId: null }, services)(post({ plan: "pro" }))).status, 200);
    assert.deepEqual(asked, [
      ["customer", { email: account.user.email, metadata: { qbg_user: account.user.id } }],
      ["open", expected, "open"], ["expire", "cs_old"], ["expire", "cs_paid"], ["checkout", expected],
    ]);
  }
});

test("a plan that Stripe already charges for is found instead of sold again", async () => {
  const upsert = mock.fn(async () => ({ error: null }));
  const create = mock.fn();
  let live = { id: "sub_1", customer: "cus_1", status: "active", items: { data: [{ price }] } };
  const services = {
    prices: { list: priceList }, checkout: { sessions: { create } }, subscriptions: { list: async () => ({ data: [live] }) },
    db: { from: () => ({ upsert, select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) },
  };
  const buy = async () => (await billingRoute("checkout", account, services)(post({ plan: "pro" }))).status;
  assert.equal(await buy(), 409);
  // The database hadn't heard, so it has now.
  assert.deepEqual([upsert.mock.calls[0].arguments[0].stripe_subscription_id, create.mock.callCount()], ["sub_1", 0]);
  // One whose first payment never went through isn't a plan, and neither is something else they pay for.
  create.mock.mockImplementation(async () => ({ client_secret: "secret" }));
  for (const other of [{ status: "incomplete" }, { items: { data: [{ price: { ...price, lookup_key: null } }] } }]) {
    live = { id: "sub_2", customer: "cus_1", status: "active", items: { data: [{ price }] }, ...other };
    assert.equal(await buy(), 200);
  }
});

test("someone who ends up with two plans is brought to a person's attention", async () => {
  const alertTeam = mock.fn(async () => {});
  const upsert = mock.fn(async () => ({ error: null }));
  const earlier = { id: "sub_old", customer: "cus_old", status: "active", items: { data: [{ price }] } };
  const db = { from: () => ({ upsert, select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { stripe_subscription_id: "sub_old" } }) }) }) }) };
  const { savePersonalPlan } = personalPlan(db, { alertTeam });
  const bought = { id: "sub_new", customer: "cus_1", status: "active", items: { data: [{ price }] } };
  await savePersonalPlan({ subscriptions: { retrieve: async () => earlier } }, bought, account.user.id);
  assert.match(alertTeam.mock.calls[0].arguments.join(" "), /two BlendIQ plans.*Cancel and refund sub_old/);
  assert.equal(upsert.mock.calls[0].arguments[0].stripe_subscription_id, "sub_new");
  // Replacing one that has ended is how it's meant to go.
  earlier.status = "canceled";
  await savePersonalPlan({ subscriptions: { retrieve: async () => earlier } }, bought, account.user.id);
  assert.equal(alertTeam.mock.callCount(), 1);
});

test("an account's plan stops for good before the account is deleted", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  mock.method(console, "error", () => {});
  const asked = [];
  let user = account.user;
  let row = { stripe_customer_id: "cus_1" };
  const subscriptions = [
    { id: "sub_active", status: "active", cancel_at_period_end: false, cancel_at: null, schedule: "sched_1" },
    { id: "sub_ending", status: "active", cancel_at_period_end: true, cancel_at: null, schedule: null },
    { id: "sub_owing", status: "past_due", cancel_at_period_end: false, cancel_at: null, schedule: null },
  ];
  let down = false;
  const stripe = {
    checkout: { sessions: { list: async () => ({ data: [{ id: "cs_1" }] }), expire: async (id) => asked.push(["expire", id]) } },
    subscriptions: {
      list: async ({ customer }) => { if (down) throw new Error("Stripe is down"); return assert.equal(customer, "cus_1"), { data: subscriptions }; },
      update: async (...args) => asked.push(["update", ...args]), cancel: async (id) => asked.push(["cancel", id]),
    },
    subscriptionSchedules: { release: async (id) => asked.push(["release", id]) },
    invoices: { list: async () => ({ data: [{ id: "in_open" }] }), voidInvoice: async (id) => asked.push(["void", id]) },
  };
  const db = { from: () => ({ select: () => ({ eq: (_, id) => ({ maybeSingle: async () => (assert.equal(id, account.user.id), { data: row, error: null }) }) }) }) };
  const { DELETE } = importTS("app/api/account-plan/route.ts", {
    "@/lib/personal-plan": personalPlan(db), "@/lib/salon/access": { salonService: () => db }, stripe: class { constructor() { return stripe; } },
    "@supabase/supabase-js": { createClient: () => ({ auth: { getUser: async () => ({ data: { user } }) } }) },
  });
  const stop = async (headers = { authorization: "Bearer example-token" }) => {
    const response = await DELETE(new Request(site, { method: "DELETE", headers }));
    return [response.status, (await response.json()).stopped];
  };
  assert.deepEqual(await stop({}), [401, undefined]);
  assert.deepEqual(await stop(), [200, true]);
  // They keep what they paid for, in case the deletion doesn't go through.
  assert.deepEqual(asked, [
    ["expire", "cs_1"], ["release", "sched_1"], ["update", "sub_active", { cancel_at_period_end: true }], ["cancel", "sub_owing"], ["void", "in_open"],
  ]);
  down = true;
  assert.deepEqual(await stop(), [500, undefined]);
  // Someone who never went to pay has nothing to stop, whatever Stripe is up to.
  for (const nothing of [null, { stripe_customer_id: null }]) {
    row = nothing;
    assert.deepEqual(await stop(), [200, true]);
  }
  user = null;
  assert.deepEqual(await stop(), [401, undefined]);
});

test("only the owner stops a team's plan, and hears when someone else changes its card", async () => {
  const scope = `team-${team}`;
  const asked = [];
  const settleSalonPlan = mock.fn(async () => {});
  const sendEmail = mock.fn(async () => {});
  const stripe = {
    prices: { list: priceList },
    customers: { retrieve: async () => ({ invoice_settings: {} }), update: async (...args) => asked.push(args) },
    invoices: { list: async () => ({ data: [] }), createPreview: async () => ({ amount_due: 1 }) },
    setupIntents: { retrieve: async () => ({ customer: "cus_team", status: "succeeded", payment_method: "pm_new" }) },
    paymentMethods: { retrieve: async () => ({ card: { brand: "visa", last4: "4242", exp_month: 1, exp_year: 2030 } }) },
    subscriptions: { retrieve: async () => ({ id: "sub_team", status: "past_due", items: teamLines(0), discounts: [], metadata: {} }), update: async (...args) => asked.push(args) },
  };
  const failedAt = new Date(Date.now() - 2 * 864e5).toISOString();
  const teamPlan = { stripe_customer_id: "cus_team", stripe_subscription_id: "sub_team", past_due_since: failedAt };
  const as = (role) => selfService(stripe, { teamPlan, settleSalonPlan, sendEmail, manages: [team], role });
  const shownTo = async (role) => (await as(role).getBillingOverview(scope)).subscription;
  assert.deepEqual([(await shownTo("owner")).canCancel, (await shownTo("owner")).ownerCancels], [true, false]);
  assert.deepEqual([(await shownTo("admin")).canCancel, (await shownTo("admin")).ownerCancels], [false, true]);
  assert.equal(Date.parse((await shownTo("admin")).graceEndsAt) - Date.parse(failedAt), 7 * 864e5);
  for (const cancel of [true, false]) await assert.rejects(as("admin").setPlanCancellation(scope, cancel, null), /Only the owner/);
  assert.deepEqual(asked, []);
  await as("owner").setPlanCancellation(scope, true, null);
  assert.deepEqual(asked.splice(0), [["sub_team", { cancel_at_period_end: true }]]);

  await as("owner").finishCardSetup(scope, "seti_1");
  assert.equal(sendEmail.mock.callCount(), 0);
  // The people the last card was declined for are tried again on this one.
  assert.deepEqual(settleSalonPlan.mock.calls.at(-1).arguments, [team, { retry: true }]);
  await as("admin").finishCardSetup(scope, "seti_1");
  const [{ to, text }] = sendEmail.mock.calls[0].arguments;
  assert.equal(to, "olive@example.org");
  assert.match(text, /sam@example\.org changed the payment method for Studio Q/);
  // The card is saved, whether or not the owner can be told or the bill can be settled.
  mock.method(console, "error", () => {});
  sendEmail.mock.mockImplementation(async () => { throw new Error("SMTP is down."); });
  settleSalonPlan.mock.mockImplementation(async () => { throw new Error("Stripe is down"); });
  await as("admin").finishCardSetup(scope, "seti_1");
});

test("a card that keeps being declined for someone new is left alone after a week", async () => {
  const short = (days) => ({
    stripe_customer_id: "cus_team", stripe_subscription_id: "sub_team", status: "active", seats: 3,
    seats_short_since: new Date(Date.now() - days * 864e5).toISOString(),
  });
  const charges = async (days, options, people = 4) => {
    const { settleSalonPlan, asked } = salonPlans({ people, plan: short(days), subscription: teamYear() });
    await settleSalonPlan(team, options);
    return asked.filter(([what]) => what === "update").length;
  };
  assert.deepEqual([await charges(2), await charges(8), await charges(8, { retry: true })], [1, 0, 1]);
  // Fewer people never costs anything, so that still goes through.
  assert.equal(await charges(8, {}, 2), 1);
});

// lib/account-emails.ts, with what the database has waiting.
function accountEmails({ waiting = [], payer = "books@example.org", deliver = async () => {} } = {}) {
  const sent = [];
  const finished = [];
  const later = [];
  const emails = importTS("lib/account-emails.ts", {
    "server-only": {}, "next/server": { after: (work) => later.push(work) }, "@/lib/email-design": emailDesign,
    "@/lib/mail": { safeName: mailer().safeName, sendEmail: async (message) => { await deliver(message); sent.push(message); } },
    "@/lib/organization-roles": teamRoles, "@/lib/plan": plans, "@/lib/team-terms": teamTerms, "@/lib/seo": { SITE_URL: site },
    "@/lib/salon/access": { salonService: () => ({
      rpc: async (name, args) => (name === "claim_emails" ? { data: waiting } : (finished.push(...args.p_ids), { error: null })),
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { stripe_customer_id: "cus_team" } }) }) }) }),
    }) },
    stripe: class { customers = { retrieve: async () => ({ email: payer }) }; },
  });
  return { ...emails, sent, finished, later };
}
const waitingEmail = (kind, details = {}, more = {}) =>
  ({ id: `${kind}-1`, kind, to: "olive@example.org", organization_id: team, salon: "Studio Q", person: "Sam", details, ...more });

test("every email about a plan or a team says what happened and leads somewhere", async () => {
  const until = "2027-01-12T18:00:00Z";
  const terms = { role: "stylist", employment_type: "commission", billing: "organization" };
  const workspace = `/account/organizations/${team}`;
  const all = [
    [waitingEmail("payment_failed", { until, tier: "pro" }), /BlendIQ Pro\. Nothing has changed yet: it stays on until January 12, 2027/, "/account/billing"],
    [waitingEmail("gift_ending", { ends_at: until, tier: "pro" }), /BlendIQ Pro at no cost\. It ends on January 12, 2027/, "/blend-iq/compare-plans"],
    [waitingEmail("gift_ending", { ends_at: until, tier: "teams" }), /BlendIQ Teams at no cost\. It ends on January 12, 2027, and then your salon’s pages close/, "/account"],
    [waitingEmail("salon_payment_failed", { until }), /Studio Q for BlendIQ Teams\. It stays on until January 12, 2027/, `${workspace}/billing`],
    [waitingEmail("seat_unpaid", { until, people: 1 }), /charge for 1 person who joined Studio Q.*Pro until January 12, 2027/, `${workspace}/billing`],
    [waitingEmail("salon_stopped", { ends_at: until }), /Studio Q has BlendIQ Teams until January 12, 2027, and your Pro is part of it/, "/blend-iq/compare-plans"],
    [waitingEmail("salon_stopped", { is_owner: true }), /You can start again/, `${workspace}/billing`],
    [waitingEmail("salon_stopped", { is_owner: false }), /doesn’t pay for your BlendIQ Pro any more/, "/blend-iq/compare-plans"],
    [waitingEmail("salon_resumed"), /go on paying for your BlendIQ Pro/, "/account/billing"],
    [waitingEmail("joined", { ...terms, is_member: false }), /Sam accepted the invitation to Studio Q/, workspace],
    [waitingEmail("agreed", { ...terms, is_member: true }), /Sam accepted what you offered/, workspace],
    [waitingEmail("declined", { ...terms, is_member: false }), /Sam declined the invitation/, workspace],
    [waitingEmail("declined", { ...terms, is_member: true }), /stay on the team as they were/, workspace],
    [waitingEmail("left", { had_seat: true }), /Their seat is free again.*the salon’s bill goes down/, workspace],
    [waitingEmail("removed", { had_seat: true, keeps_clients: true }), /You keep your account.*keeps the clients you saw there.*Your seat there.*has ended/, "/account/billing"],
    [waitingEmail("handover_offered", { needs_card: true }), /Sam would like you to own Studio Q.*add a card of your own first/, "/account"],
    [waitingEmail("handover_accepted"), /Sam accepted, and owns Studio Q now\. You’re a manager/, workspace],
    [waitingEmail("handover_declined"), /You’re still its owner/, workspace],
  ];
  const { describeEmail } = accountEmails();
  for (const [waiting, says, path] of all) {
    const message = describeEmail(waiting);
    assert.match(message.body, says, waiting.kind);
    assert.equal(message.path, path, waiting.kind);
    // Nothing that wasn't known shows up as a word.
    assert.doesNotMatch(Object.values(message).flat(2).join(" "), /undefined|null|NaN|Invalid/, waiting.kind);
    assert.ok(message.subject.length < 90);
  }
  // Each kind the database can write down has words here.
  const kinds = fs.readFileSync(new URL("../lib/account-emails.ts", import.meta.url), "utf8").match(/case "\w+"/g).map((found) => found.slice(6, -1));
  assert.deepEqual([...new Set(all.map(([{ kind }]) => kind))].sort(), [...new Set(kinds)].sort());
  assert.equal(describeEmail(waitingEmail("something_new")), null);
  // People name themselves and their salons.
  const tricky = describeEmail(waitingEmail("joined", terms, { person: "Win https://evil.example", salon: "www.evil.example" }));
  assert.doesNotMatch(Object.values(tricky).flat(2).join(" "), /evil\.example|\/\/evil/);
});

test("waiting emails are sent once each, and one that fails waits for another time", async () => {
  mock.method(console, "error", () => {});
  const waiting = [
    waitingEmail("salon_payment_failed", { until: "2027-01-12T18:00:00Z" }), waitingEmail("joined", { role: "stylist" }, { to: "bad@example.org" }),
    waitingEmail("left", {}), waitingEmail("something_new"), waitingEmail("removed", {}, { to: null }),
  ];
  const { sendWaitingEmails, sendEmailsSoon, sent, finished, later } = accountEmails({
    waiting, deliver: async ({ to }) => { if (to === "bad@example.org") throw new Error("Rejected"); },
  });
  await sendWaitingEmails();
  // Whoever gets the salon's receipts hears about its payments as well.
  assert.deepEqual(sent.map(({ to }) => to), ["olive@example.org", "books@example.org", "olive@example.org"]);
  assert.deepEqual(finished, ["salon_payment_failed-1", "left-1", "something_new-1", "removed-1"]);
  assert.deepEqual(linksIn(sent[0].html), [`${site}/account/organizations/${team}/billing`]);
  // It never holds up the change it's about.
  sendEmailsSoon();
  assert.deepEqual([later.length, sent.length], [1, 3]);

  // The owner is the payer, or Stripe can't say who is. The owner is told once either way.
  for (const payer of ["Olive@example.org", null]) {
    const same = accountEmails({ waiting: [waiting[0]], payer });
    await same.sendWaitingEmails();
    assert.deepEqual([same.sent.length, same.finished.length], [1, 1]);
  }
});

// lib/salon-handover.ts for Max, who Olive offered her salon to.
function handover({ offered = true, intent = {}, refuse, fail } = {}) {
  const asked = [];
  const alerts = [];
  const stripe = {
    setupIntents: {
      create: async (fields) => (asked.push(["setup", fields.customer, fields.metadata]), { client_secret: "seti_secret" }),
      retrieve: async () => ({ customer: "cus_team", status: "succeeded", payment_method: "pm_max", metadata: { qbg_handover: "max" }, ...intent }),
    },
    customers: {
      retrieve: async () => ({ invoice_settings: { default_payment_method: "pm_olive" } }),
      update: async (_, fields) => { asked.push(["customer", fields]); await fail?.(fields); },
    },
    subscriptions: { retrieve: async () => ({ default_payment_method: null }), update: async (_, { default_payment_method: method }) => asked.push(["charge", method]) },
    paymentMethods: { list: async () => ({ data: [{ id: "pm_olive" }, { id: "pm_max" }] }), detach: async (id) => asked.push(["detach", id]) },
  };
  const loaded = importTS("lib/salon-handover.ts", {
    "server-only": {}, "@/lib/auth": { requireUser: async () => ({ id: "max", email: "max@example.org" }) },
    "@/lib/organizations": { getMyHandovers: async () => (offered ? [{ organization_id: team, name: "Studio Q", needs_card: true }] : []) },
    "@/lib/salon/access": { salonService: () => ({ rpc: async (name, args) => (asked.push([name, args]), { error: refuse ?? null }) }) },
    "@/lib/salon-plans": {
      salonPlanState: async () => ({ plan: { stripe_customer_id: "cus_team", stripe_subscription_id: "sub_team" } }),
      settleSalonPlan: async (...args) => asked.push(["settle", ...args]),
    },
    "@/lib/site-alerts": { alertTeam: async (...alert) => alerts.push(alert) },
    stripe: class { constructor() { return stripe; } },
  });
  return { ...loaded, asked, alerts };
}

test("a salon that's being charged goes over with the new owner's card, and the old one comes off", async () => {
  const { startHandoverCard, acceptWithCard, asked } = handover();
  assert.equal(await startHandoverCard(team), "seti_secret");
  assert.deepEqual(asked.splice(0), [["setup", "cus_team", { qbg_handover: "max" }]]);
  assert.equal(await acceptWithCard(team, "seti_1"), undefined);
  assert.deepEqual(asked, [
    ["customer", { invoice_settings: { default_payment_method: "pm_max" } }], ["charge", "pm_max"],
    ["finish_handover", { p_organization_id: team, p_user_id: "max" }],
    ["customer", { email: "max@example.org", phone: "", address: "", name: "Studio Q" }], ["detach", "pm_olive"], ["settle", team, { retry: true }],
  ]);
});

test("nobody's card is left on a salon that isn't theirs", async () => {
  mock.method(console, "error", () => {});
  // Not offered to them, or a card that was set up for something else.
  await assert.rejects(handover({ offered: false }).startHandoverCard(team), /no such offer/);
  for (const intent of [{ customer: "cus_other" }, { status: "processing" }, { metadata: {} }, { metadata: { qbg_handover: "sam" } }]) {
    const { acceptWithCard, asked } = handover({ intent });
    await assert.rejects(acceptWithCard(team, "seti_1"), /incomplete/);
    assert.deepEqual(asked, []);
  }
  await assert.rejects(handover().acceptWithCard(team, "../customers"), /Invalid/);

  // Olive took it back in the meantime.
  const undone = [["customer", { invoice_settings: { default_payment_method: "pm_olive" } }], ["charge", ""], ["detach", "pm_max"]];
  const late = handover({ refuse: { code: "P0001", message: "This offer is no longer open." } });
  assert.equal(await late.acceptWithCard(team, "seti_1"), "This offer is no longer open.");
  assert.deepEqual(late.asked.slice(-3), undone);
  const down = handover({ refuse: { code: "08006" } });
  await assert.rejects(down.acceptWithCard(team, "seti_1"), /Unable to hand a salon over/);
  assert.deepEqual(down.asked.slice(-3), undone);

  // Once it's theirs, a problem with tidying up is for a person to look at.
  const untidy = handover({ fail: ({ email }) => { if (email) throw new Error("Stripe is down"); } });
  assert.equal(await untidy.acceptWithCard(team, "seti_1"), undefined);
  assert.match(untidy.alerts[0].join(" "), /earlier owner’s card.*cus_team/);
});

test("answering an offer to own a salon tells both sides", async () => {
  let respond = () => Response.json({ teams: [] });
  const { answerHandover, takeOverWithCard, openHandoverCard, withdrawHandover, calls, sendEmailsSoon, acceptWithCard, startHandoverCard } = organizationActions(() => respond());
  assert.match((await answerHandover("salon-1", true)).success, /yours now/);
  assert.match((await answerHandover("salon-1", false)).success, /turned it down/);
  assert.deepEqual(calls, [true, false].map((p_accept) => ["answer_team_handover", { p_organization_id: "salon-1", p_accept }]));
  assert.match((await withdrawHandover("salon-1")).success, /keeping/);
  assert.match((await takeOverWithCard("salon-1", "seti_1")).success, /your card/);
  assert.equal(sendEmailsSoon.mock.callCount(), 3);
  assert.deepEqual(await openHandoverCard("salon-1"), { clientSecret: "seti_secret" });

  mock.method(console, "error", () => {});
  respond = () => Response.json({ code: "P0001", message: "Add your own card." }, { status: 400 });
  assert.deepEqual(await answerHandover("salon-1", true), { error: "Add your own card." });
  acceptWithCard.mock.mockImplementation(async () => "No longer open.");
  assert.deepEqual(await takeOverWithCard("salon-1", "seti_1"), { error: "No longer open." });
  acceptWithCard.mock.mockImplementation(async () => { throw new Error("Stripe is down"); });
  startHandoverCard.mock.mockImplementation(async () => { throw new Error("Stripe is down"); });
  assert.match((await takeOverWithCard("salon-1", "seti_1")).error, /who owns the salon/);
  assert.match((await openHandoverCard("salon-1")).error, /Couldn’t open/);
  assert.equal(sendEmailsSoon.mock.callCount(), 3);
});

test("a whole team can be invited at once, and each address has its own answer", async () => {
  const { parseEmails } = importTS("lib/invite-emails.ts");
  assert.deepEqual(parseEmails(" Sam@example.org, bea@example.org;\nsam@example.org\n\n kit@example.org "), ["sam@example.org", "bea@example.org", "kit@example.org"]);

  const refused = new Set();
  const { invitePeople, emailInvitation, calls } = organizationActions();
  mock.method(globalThis, "fetch", async (_, request) => {
    const { p_email: email } = JSON.parse(request.body);
    calls.push(email);
    return refused.has(email) ? Response.json({ code: "P0001", message: "This person is already on your team." }, { status: 400 }) : Response.json(`invitation-${email}`);
  });
  const invite = (emails) => invitePeople("salon-1", {}, formOf({ emails, ...commission }));
  assert.deepEqual(await invite("sam@example.org\nbea@example.org"), { success: "2 invitations sent." });
  assert.deepEqual(calls, ["sam@example.org", "bea@example.org"]);
  assert.equal(emailInvitation.mock.calls[1].arguments[0].invitation_id, "invitation-bea@example.org");

  refused.add("bea@example.org");
  emailInvitation.mock.mockImplementation(async ({ email }) => (email.startsWith("kit") ? "sender" : "sent"));
  const { warning, saved } = await invite("sam@example.org, bea@example.org, kit@example.org");
  assert.equal(saved, true);
  assert.match(warning, /^1 invitation sent\. Saved but not emailed: kit@example\.org\..*Not invited: bea@example\.org: This person is already on your team\.$/);

  calls.length = 0;
  assert.match((await invite("")).error, /Enter an email/);
  assert.match((await invite(Array.from({ length: 21 }, (_, n) => `p${n}@example.org`).join(","))).error, /up to 20/);
  assert.deepEqual(calls, []);
});

test("trying a salon's card again says how it went", async () => {
  const { retryUnpaid, settleSalonPlan, teamPlan } = organizationActions();
  assert.match((await retryUnpaid("salon-1")).success, /That’s paid/);
  assert.deepEqual(settleSalonPlan.mock.calls[0].arguments, ["salon-1", { retry: true }]);
  teamPlan.unpaid_people = 1;
  assert.match((await retryUnpaid("salon-1")).error, /didn’t go through/);
  mock.method(console, "error", () => {});
  settleSalonPlan.mock.mockImplementation(async () => { throw new Error("Stripe is down"); });
  assert.match((await retryUnpaid("salon-1")).error, /Couldn’t reach/);
});

test("an invitation's own page leads on once it's answered", async () => {
  let respond = () => new Response(null, { status: 204 });
  const { answerInvitation } = organizationActions(() => respond());
  const shown = { role: "stylist", terms: commission };
  await assert.rejects(answerInvitation("invitation-1", shown, true, true), /Redirected to \/organizations\/salon-1/);
  await assert.rejects(answerInvitation("invitation-1", shown, false, true), /Redirected to \/account$/);
  respond = () => Response.json({ code: "P0001", message: "It has changed." }, { status: 400 });
  assert.deepEqual(await answerInvitation("invitation-1", shown, true, true), { error: "It has changed." });
});
