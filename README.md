# Quantum Beauty Group website

The public QBG marketing, education-booking, BlendIQ, and account site. Built with Next.js App Router, TypeScript, Tailwind CSS, and shadcn-style UI primitives.

## Local development

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and add the service credentials needed for the features you are testing.
3. Start the app with `npm run dev`.

The marketing pages render without service credentials. Supabase is required for authentication and account features; Stripe is required for subscription checkout and billing; SMTP settings are required for contact, booking, and beta-request delivery.

## Account and billing setup

Allow `/account/password-reset` on each site's origin in the Supabase Auth
redirect URL list. Email recovery links should open in the browser that requested
the reset. The proxy exchanges the authorization code and persists the session.
Older BlendIQ links with a recovery token pair are still supported.

BlendIQ has three plans: Free, Pro and Teams. Someone buys Pro for themselves. Teams is
bought for a salon, under its own Billing. Checkout uses the active USD prices with these
lookup keys, with a product for each. Keep the prices in `lib/plan.ts` aligned with Stripe: a
plan whose price differs isn't sold.

| | Monthly | Yearly |
| --- | --- | --- |
| Pro | `pro-monthly`, $18.99 | `pro-yearly`, $189.99 |
| Teams | `teams-monthly`, $39.99 | `teams-yearly`, $399.99 |
| An extra seat | `teams-seat-monthly`, $11.99 | `teams-seat-yearly`, $119.99 |

Paying yearly is offered once all three yearly amounts there are filled in. Subscribe
`/api/stripe/webhook` to `checkout.session.completed`,
`customer.subscription.updated`, `customer.subscription.deleted`, and `invoice.paid`.
Booth rent needs a few more (see below).
Keep the Supabase service key on the server for verified webhook writes and
salon account administration and billing. The shared `Subscriptions` table
has a unique constraint on `user_id`.

Each person has one Stripe customer, made and saved before their first payment
(`lib/personal-plan.ts`). Opening a checkout closes the ones left open in other windows, so
nobody can start two plans. The success page saves the plan as well as the webhook does, so
it's on by the time someone is back in the app.

BlendIQ unlocks Pro from that row: `tier` is `pro`, `status` is
`active`, and `expires_at` is empty or in the future. After a payment fails (`past_due`) the
plan stays on for 7 days, while Stripe tries the card again. The database keeps when that
started in `past_due_since`, and `GRACE_DAYS` in `lib/plan.ts` is the same number as its
`plan_private.grace`. Beta and gifted plans set
`expires_at`. Checkout clears it, because a paid plan ends through its Stripe
status. The database decides which plan counts, for the app and the booking site too
(BlendIQ's `20261230130000_teams_plan.sql`). `getBillingAccount` in `lib/billing.ts` follows the
same rule, so someone given a plan sees it here and can't buy it again, though Stripe
doesn't know them. The app shows the prices in
`blend_iq/lib/src/widgets/subscription_gate.dart` and `membershipCents` in
`blend_iq/lib/src/services/subscription_service.dart`, and a team's in
`blend_iq/lib/src/features/team/team_price.dart`, so change them there too.

People choose on `/account/billing` to pay monthly or yearly. `planMoves` in `lib/plan.ts`
has the rules. A year starts right away and is charged the amount they were shown, with the
rest of the old period taken off. Going back to months waits for the year they've paid for to
end, with a Stripe subscription schedule. A salon does the same under its own Billing.

To give someone a plan, set `tier` to `pro` in `Subscriptions`, with `expires_at` if it should
end. `has_teams` gives Teams as well, to every salon they own, for as long as that Pro lasts.
It only counts for a plan nobody pays for.

Deleting a BlendIQ account stops its plan first. The app's `delete-account` function calls
`DELETE /api/account-plan` with the person's access token, and deletes nothing unless that
answers `stopped`.

### Payments stay on this site

Customers pay and manage billing without leaving the site. Do not redirect to
Stripe-hosted Checkout, the customer portal or hosted invoice pages.

- `components/checkout/CheckoutForm.tsx` renders a Checkout Session
  (`ui_mode: "custom"`) in place for BlendIQ Pro and booth rent.
- `/account/billing` and `/account/salon/billing` replace the customer portal.
  Both use `lib/self-service-billing.ts` for payment methods, invoices, billing
  details and canceling a BlendIQ plan.

Set `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to the publishable key from the same
Stripe account and mode as `STRIPE_SECRET_KEY`. It is built into the browser
code, so rebuild after changing it. Without it, checkout does not open. Register
the site's domain under
[payment method domains](https://dashboard.stripe.com/settings/payment_method_domains)
to offer Apple Pay, Google Pay and Link in the form.

Amazon Pay, Cash App, crypto and Klarna finish on another site, so
`app/api/checkout/route.ts` leaves them out. Add any other redirect-based method
to that list before enabling it in Stripe.

`stripe`, `@stripe/stripe-js` and `@stripe/react-stripe-js` must target the same
Stripe API release. Upgrade them together.

## Consulting: Stripe Connect OAuth

This is the one flow that leaves the site. Clients must sign in and approve
access on Stripe's own domain, which cannot be embedded.


The consulting connection flow starts at `GET /api/stripe/connect` and returns to
`GET /api/stripe/connect/callback`. Configure these server environment variables:

```dotenv
CONSULTING_STRIPE_SECRET_KEY=sk_test_replace_with_your_consulting_platform_secret_key
STRIPE_CONNECT_CLIENT_ID=ca_replace_with_your_platform_client_id
STRIPE_CONNECT_REDIRECT_URI=https://quantumbeautygroup.com/api/stripe/connect/callback
```

Use the consulting platform account's secret key and Connect client ID from the
same Stripe account and mode (test or live). The Connect routes require
`CONSULTING_STRIPE_SECRET_KEY` and do not fall back to `STRIPE_SECRET_KEY`, which
is used by the site's subscription and billing features. Register the exact callback URL in your
[Stripe Connect OAuth settings](https://dashboard.stripe.com/settings/connect/onboarding-options/oauth).
For local testing, register and set
`http://localhost:3000/api/stripe/connect/callback` instead. Production uses HTTPS.

After setting or changing these variables, restart the local server or redeploy
the site, then begin a fresh flow at `/api/stripe/connect` to obtain a new code.

Send clients to `/api/stripe/connect` in their browser to begin authorization.
This route creates a random state token in an HttpOnly, SameSite=Lax cookie that
expires after ten minutes and redirects to Stripe. In production the cookie is
Secure and uses the `__Host-` prefix to prevent subdomain cookie injection. The
callback compares the returned state with the browser cookie before exchanging
the code, clears the cookie, logs only the connected account ID, and returns a
JSON success message. A direct Stripe authorization link bypassing the start
route will fail state validation. Start and callback must use the same host.

The token exchange uses the existing Stripe SDK and
[Stripe's OAuth token endpoint](https://docs.stripe.com/connect/oauth-reference#post-token)
with automatic retries disabled because authorization codes are single-use.
The callback contains a TODO for storing `stripe_user_id`; database persistence
and associating the connection with a verified consulting client remain to be
implemented when the consulting account model is defined.

## Account pages

Signed-in pages under `/account` share the side menu in `app/account/layout.tsx`. On
phones and tablets it opens from a bar at the top of the page. `lib/account-menu.ts`
decides which areas each person is offered. Add new account pages there, with the same
condition that the page checks. The menu grants nothing: every page still checks access
itself.

Password reset and salon setup come before signing in, so they are in
`app/(account-access)` to keep their addresses without the menu.

### The account menu

`lib/account-menu.ts` has every account page in one side menu. Keep it that way: a page's
heading uses the same words as its link, and nothing has a second menu of its own.

- **Account** and **BlendIQ plan** are the person's own.
- **Business** is Quantum Beauty Group's salon. It has the sections every salon has, and
  **Locations** for its owners.
- Each other salon is a group under its own name. With several, one is unfolded at a time.
- **Salon** has the portal for Quantum Beauty Group's stylists and booth renters.

### Saving, and saying how it went

Every control on the account pages that changes something shows how it went, the way
BlendIQ does. Use `ActionForm` for a form and `useSave` with a `SaveButton` for anything
else, and both parts come with it:

- **The button** stirs while it saves, then turns green with a check, or drains and
  offers to try again. `lib/save-button-motion.ts` is a port of BlendIQ's
  `save_button_motion.dart`, so change both.
- **A toast** says what happened, even when the change takes the button off the page or
  leads to another one (`redirected`).

An action answers with a `FormResult`, which has one message. `success` says what
changed. `error` means it didn't work and can be tried again. `warning` is for a change
that was made but needs attention (`saved: true`), such as an invitation whose email
failed, or one that may or may not have been made. Neither offers to try again.

## Organizations and the business section

Users belong to organizations through the Supabase tables `Organizations` and
`OrganizationMembers`, which are also BlendIQ's teams. Each membership has a role:
`owner`, `admin` (shown as Manager), `front_desk`, `stylist` or `booth_renter`.
`member` is from before teams and can't be given to anyone new. The account page
lists a user's organizations, their roles, and invitations waiting for them.

### Team

The owner and managers of any organization open **Team** in the account menu
(`/account/organizations/[organizationId]`) to invite people. Each person has one page
there (`/team/[userId]`) to change their role and remove them. Only the owner can choose
managers or hand the organization over.

The page calls the database functions added by BlendIQ's `teams` migration
(`20261225035954` in the shared Supabase project) as the signed-in person. Those
functions check the caller's role and make every change, so don't write to the
tables directly. Keep the rules and descriptions in `lib/organization-roles.ts`
the same as theirs.

- Invitations are open for 14 days. The person accepts on their account page or in
  BlendIQ, signed in with the address that was invited.
- A role that opens someone's calendar to the team waits until they accept it.
- A person is their sign-in. `getTeamDirectory` in `lib/team-directory.ts` puts together what
  each one has: their place in BlendIQ, and at Quantum Beauty Group a salon portal login
  (`salon_accounts`) and a booth as well. BlendIQ comes first, so someone on it has the name
  and email they use there.

The page emails invitations and role offers with the same SMTP variables and
`CONTACT_FROM_EMAIL` as salon invitations. Anyone with a BlendIQ login can create an
organization, so the database limits these emails, over any 24 hours, to 3 for one
address, 20 from one person and 200 in total. An invitation over a limit is still
saved, and the page asks its sender to pass it on.

The BlendIQ app saves its invitations itself, then asks
`app/api/invitation-email/route.ts` to email them, within the same limits. It sends the
person's access token, and the route reads the invitation as that person.

The shared Blend IQ project already has the limits, from
`supabase/migrations/20261225060029_invitation_emails.sql`. On a matching database,
apply it after `teams`. Without it, nothing is emailed.

### Teams

A salon's pages need Teams. It includes the owner and one more person who takes clients, called
"bookable" here, and everyone with one of those seats has everything in Pro. Each further
bookable person is an extra seat.

- **Commission** always uses a seat. **Booth renters** use one too, unless they pay for a Pro
  of their own.
- **Front desk, and managers who don't take clients,** have free accounts, up to 3. They get the
  team's pages, and Free for anything of their own. The database refuses a fourth, counts the
  ones that have been offered, and doesn't let anyone book them.

It's turned on at `/account/organizations/[organizationId]/billing`, by the month or the year.
`/blend-iq/go-pro?plan=teams` leads there. The salon has its own Stripe customer, and one
subscription with a line for Teams and, when there are any, one for its extra seats. Its metadata
`qbg_team` holds the organization's ID, and the webhook never saves it as one person's plan.

A salon that pays monthly makes up the difference on its next bill when it adds or gives up a
seat. One that pays yearly is charged for a new seat right away. If that fails, Stripe holds the
change back, and the people who had Pro keep it. The new person has Pro for 7 days, and then
only theirs stops. The daily check stops trying the card then too. Another card, a change to
the team or **Try the payment again** under Billing tries it once more. Going from yearly to
monthly waits for the year to be up: the metadata `qbg_next_period` remembers it, and the
schedule in Stripe is made again from that each time the team changes.

`settleSalonPlan` in `lib/salon-plans.ts` makes the bill match the team and saves it in
`salon_plans`. It also ends the plans that people with a seat pay for themselves, refunds the
time they haven't used to the card they paid with, and emails them. It runs from the webhook, after someone joins or leaves on
this site, when the app calls `POST /api/salon-plans`, and once a day from `vercel.json`
for anything that was missed. The daily run needs `CRON_SECRET` in the Vercel project's
production settings. Without it, it's refused every day and the logs say so. When a bill can't be put
right, it emails `CONTACT_TO_EMAIL`.

Only the owner can stop a salon's plan. Managers can change its card, and the owner is emailed
when they do. Anyone can create a salon, and then lands on Billing to turn on Teams.

Handing a salon over takes the new owner's yes. If the salon is being charged they add a card
first (`lib/salon-handover.ts`): it goes on the salon's billing, the database changes the owner,
and the old owner's card comes off. If the database refuses, the old card goes back. Teams that
was given to an owner stays theirs, so the salon needs billing of its own first.

### Emails about plans and teams

The database writes down who should hear about what, in the same step as the change itself, and
`lib/account-emails.ts` words and sends it. So it doesn't matter whether someone was removed in the
app or here, and nobody hears twice. `sendEmailsSoon` runs after anything that changes a plan or a
team, and the daily check sends what's left. A new kind needs its name in the check on
`plan_private.emails` and its words in `describeEmail`.

Apply BlendIQ's migrations up to `supabase/migrations/20261230130000_teams_plan.sql` before
deploying this. Without it, nobody's plan can be read.

### A salon's workspace

`/account/organizations/[organizationId]` has the same sections as the BlendIQ app, for
the same people (`lib/salon-sections.ts`): overview, team, calendar, clients, services,
messaging, inventory, finances, billing and settings. Every page and form calls the
database functions that the app calls, as the person who's signed in, and the database
decides what they may see and change. `lib/team-terms.ts` and `lib/salon-data.ts` have
the choices and words that are also in the app, so change both.

Apply BlendIQ's five `20261229` migrations before deploying this. The order is in BlendIQ's
`supabase/operations/organization-workspace-rollout.md` and `team-pricing-rollout.md`.

## Client emails from BlendIQ

Texts that BlendIQ sends are part of Pro. On Free, the app asks
`app/api/client-email/route.ts` to email a client about their appointment, with the same
SMTP variables. It sends the stylist's access token, and the route reads the appointment
as that stylist. `lib/client-emails.ts` writes the whole email from the saved appointment.
Answers go to the address on the stylist's booking page, if they show one.

The database limits these emails, over any 24 hours, to 6 for one client, 60 from one
stylist and 500 in total. The limits are in BlendIQ's
`supabase/migrations/20261228190000_client_emails.sql`. Until that is applied, nothing is
emailed. Check that the Resend plan allows for the total.

When a stylist shares their book with someone, the app asks
`app/api/share-email/route.ts` to email the invitation. It counts toward the same limits
as team invitations, and needs BlendIQ's `20261228210000_book_sharing.sql`.

### Email design

`lib/email-design.ts` has the design of every email this site sends. It's the same as the
sign-in emails', which Supabase sends from BlendIQ's `supabase/templates`, so change them
together. The header pictures are in `public/email`. Mail apps load them from
quantumbeautygroup.com, so an email sent from a preview deployment shows only colored stripes
until its pictures are live.

### Business section

The pages under `/account/dashboard` are open only to the Quantum Beauty Group
organization's owners: **Locations**. Everyone else gets a 404, and signed-out visitors are
sent to sign in first. `/account/dashboard` itself leads to the organization's overview, and
the old addresses for salon onboarding and for a renter lead to **Team**. Setup:

1. The shared Blend IQ project already has migration
   `supabase/migrations/20261214045111_organization_access.sql`. On a matching
   database, apply it once to allow signed-in users to read their own memberships
   and associated organizations. The existing primary key on Organizations is
   spelled `oganization_id`. The app joins through the membership foreign key.
2. Set `QBG_ORGANIZATION_ID` to the Quantum Beauty Group organization's id,
   both locally and in Vercel:

   ```sql
   select oganization_id from "Organizations" where organization_name = 'Quantum Beauty Group';
   ```

   The organization is pinned by id, not by name. If the variable is unset,
   nobody can open these pages.

Access is enforced twice. In the app, every dashboard page, Server Action, and
Route Handler calls `requireBusinessDashboardAccess()`, and data reads go
through `getBusinessDashboardContext()` in `lib/business-dashboard.ts`. In the
database, membership and organization reads are subject to RLS. For future
dashboard tables, enable RLS and scope SELECT policies to authenticated users
with `public.can_view_business_dashboard(organization_id)`. This helper checks
the caller's role in the supplied organization.

### Locations and booth rentals

Apply `supabase/migrations/20261217040812_business_locations_and_booth_rentals.sql`
to the shared Supabase project after the organization access migration. It creates
the location, renter, rent, and contract records and the private contract PDF
bucket. Location records and booth rentals are limited to organization owners
through application checks and database policies.

In **Business → Locations** (`/account/dashboard/locations`), choose **Set up QBG Salon**
to create the Evansville location, or **Add a location**. A salon's page links to each renter's
own page under **Team**, which has their contracts and rent payments. Rent is in USD, and
uploaded PDFs can be up to 5 MB. Rent totals use Central Time. What is outstanding also shows on the overview.

### Adding someone to Quantum Beauty Group

`supabase/migrations/20261221002913_salon_portal.sql` has the salon portal's logins. Owners
and managers add people under **Business → Team → Add someone**, and an owner can start from a
salon's **Add a booth renter**. Set up a salon location before adding renters. Use the email on
an existing rental record at that location to retain its ledger and agreements.

- **Commission** is a BlendIQ invitation, the same as at any salon.
- **Booth renter** also makes their salon portal login. They can use BlendIQ as well or only
  rent. Someone who only rents never needs BlendIQ, and can be invited to it later from their
  page. One email sets up their login, and then opens the BlendIQ invitation if there is one.
- **Set a password** makes a login that works right away. Joining BlendIQ is still theirs to
  accept.
- Someone who joined BlendIQ as a booth renter in the app gets their booth from their page.

Managers see who rents a booth. Contracts and rent are only for the owner.

**Remove from the team** takes someone off BlendIQ and turns their portal login off. Their
contracts and rent stay on their page, under **Past renters**, where they can be brought back.
It's refused while a signed contract is running, and so is moving them to commission. The
database refuses both in the app too (BlendIQ's `20261230120000_contract_rent.sql`).

Configure `NEXT_PUBLIC_SITE_URL` with the site's HTTPS origin and set the
SMTP variables and `CONTACT_FROM_EMAIL` for invitations. Setup links expire
after 24 hours. Resending replaces the old link. Existing QBG users accept
with their current password. Passwords set for someone are for new logins.
Turning a portal login off blocks it right away, also for someone who's signed in,
and leaves the login they share with BlendIQ alone. Bring back someone who hadn't
finished, and choose **Resend link** to restart setup.

### Booth rent

Rent is billed through Stripe subscriptions and paid by card or in cash. Apply
`supabase/migrations/20261222022832_contract_rent_billing.sql` when deploying
this version. It replaces the manual rent ledger, and stops without changing
anything if that ledger has records.

Then apply `supabase/migrations/20261222032642_contract_signing.sql`. It stores
renters' signatures and must be in place before this version is deployed.
Apply `supabase/migrations/20261222035214_cash_rent.sql` before deploying as well.
It adds the cash records that the dashboard reads.
`supabase/migrations/20261226040000_renter_account_deletion.sql` lets a renter
delete their BlendIQ login once their rental has ended and is paid. The salon
keeps the signed contract, with the name and time it was signed, and the invoices.

1. An owner adds a contract on the renter's page under **Team**. Keep it a **Draft** while
   attaching the PDF, then mark it **Sent**. Its amount and schedule (weekly,
   biweekly or monthly) set the rent. No email goes out, so let the renter know.
2. The renter opens **Salon portal** in the account menu (`/account/salon`), reviews the
   terms and PDF, and signs by typing their name. If the owner changed either
   one in the meantime, the renter has to review it again. Signing locks the
   dates, amount, schedule and PDF, and a renter can have one signed contract.
   For a contract signed on paper, mark it **Signed** and enter the date instead.
3. From the contract's start date, the renter sets up payments on the same page.
   The first charge is due at checkout, and that day sets the billing cycle.
4. Billing stops on the contract's end date, with a partial last period
   prorated by Stripe. Marking a contract **Ended** cancels its subscription
   immediately without a refund. To change the rent, end the contract and
   sign a new one. The renter then sets up payments again.

**Finances** shows the same rent, on this site and in BlendIQ. Apply BlendIQ's
`20261230120000_contract_rent.sql` before deploying this version, as Finances reads it from
there. A salon with a location here can't also keep rent by hand. Other salons still do.

#### Cash rent

An owner opens the renter's page and chooses **Collect rent in cash** once the
signed contract has started. The renter does not need to use the portal. For a new renter the first rent is due that day. A renter
already paying by card keeps their billing dates, and the card is no longer charged.

Stripe still creates every invoice on the contract's schedule, but charges and
emails nothing. When the cash arrives, the owner chooses **Record cash payment** on
the invoice and enters the date received. This also works for a card renter's
unpaid invoice. It records the full amount only. **Received this month** counts
the date received and shows how much of it was cash.

Before using cash rent, open **Settings > Billing > Subscriptions and emails** in
Stripe. Under **Manage invoices sent to customers**, leave past-due subscriptions
and invoices as they are. If Stripe cancels a subscription because cash is late,
that renter's rent stops being invoiced.

A cash payment cannot be undone in the dashboard, and the rent ledger treats paid
invoices as final. Paying an invoice outside Stripe from the Stripe Dashboard is
also listed as cash, without a record of who took it.

Renters see what they owe in the portal, and can download each invoice once it is
paid. To return to card payments, the renter adds a card under **Manage booth rent**
and agrees to automatic charges.

Use QBG's `STRIPE_SECRET_KEY`. Renters pay and manage billing on this site at
`/account/salon` and `/account/salon/billing`. They cannot cancel there, because
rent follows the signed contract. Each renter gets a dedicated Stripe customer.

The signed `/api/stripe/webhook` endpoint in the same Stripe account needs:

- `invoice.created`, to list cash rent as soon as it is due.
- `checkout.session.completed` and `customer.subscription.updated`, to apply
  the contract's end date to the subscription.
- `invoice.paid`, `invoice.payment_failed`, `invoice.voided` and
  `invoice.marked_uncollectible`, to list rent on the renter's page. A failed
  renewal shows as unpaid, then overdue. Void or write off invoices in Stripe.

## Quality checks

- `npm run lint` checks Next.js, React, accessibility, and TypeScript rules.
- `npx tsc --noEmit` checks types.
- `npm run build` creates the production build.
- `npm test` runs all regression tests locally with mocked services.
- `npm run test:stripe-connect` checks OAuth state validation and the callback
  outcomes with a mocked Stripe SDK; it makes no live Stripe requests.

## Design system

Shared color, typography, radius, surface, and dark-mode values live in `app/globals.css`. Reusable interface primitives live in `components/ui`; compose those primitives instead of introducing one-off control styles.
