-- Lets a renter delete their login without touching the salon's records.
--
-- A contract signed in the portal and a recorded cash payment both pointed at a
-- login that couldn't be removed while they existed, so BlendIQ's account
-- deletion failed for renters. Both now outlive it: the contract keeps the name
-- and time it was signed with, and stays locked. BlendIQ refuses to delete an
-- account while a rental is running or rent is unpaid.
--
-- Apply before deploying BlendIQ's delete-account function. The website works
-- with it before and after. Safe to run again.
set local lock_timeout = '5s';

alter table public.booth_rental_contracts
  drop constraint if exists booth_rental_contracts_signed_by_fkey,
  add constraint booth_rental_contracts_signed_by_fkey
    foreign key (signed_by) references auth.users (id) on delete set null,
  drop constraint if exists booth_rental_contracts_signature_check,
  add constraint booth_rental_contracts_signature_check check (
    (signed_name is null) = (signed_at is null)
    and (signed_by is null or signed_at is not null)
    and (signed_at is null or status in ('signed', 'ended'))
  );

alter table public.booth_rent_invoices
  drop constraint if exists booth_rent_invoices_recorded_by_fkey,
  add constraint booth_rent_invoices_recorded_by_fkey
    foreign key (recorded_by) references auth.users (id) on delete set null;

-- signed_at now says that a contract was signed in the portal. The only change a
-- signature allows is losing its login once that login is gone.
create or replace function business_location_internal.lock_signed_contract()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status in ('signed', 'ended') and (
    new.status not in (old.status, 'ended')
    or (new.amount_cents, new.cadence, new.starts_on, new.ends_on)
      is distinct from (old.amount_cents, old.cadence, old.starts_on, old.ends_on)
    or (new.signed_name, new.signed_at) is distinct from (old.signed_name, old.signed_at)
    or (old.signed_at is not null
      and (new.title, new.signed_on) is distinct from (old.title, old.signed_on))
  ) then
    raise check_violation using message = 'Signed contract terms cannot be changed.';
  end if;
  if old.status in ('signed', 'ended') and new.signed_by is distinct from old.signed_by then
    if new.signed_by is not null
      or exists (select from auth.users u where u.id = old.signed_by) then
      raise check_violation using message = 'Signed contract terms cannot be changed.';
    end if;
  end if;
  return new;
end;
$$;

-- The PDF stays locked with the terms when the login goes.
alter policy owner_upload_booth_contract_pdf on storage.objects
with check (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c
    where name = c.renter_id || '/' || c.id || '.pdf' and c.signed_at is null
  )
);
alter policy owner_replace_booth_contract_pdf on storage.objects
using (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c
    where name = c.renter_id || '/' || c.id || '.pdf' and c.signed_at is null
  )
)
with check (
  bucket_id = 'booth-contracts' and exists (
    select 1 from public.booth_rental_contracts c
    where name = c.renter_id || '/' || c.id || '.pdf' and c.signed_at is null
  )
);
