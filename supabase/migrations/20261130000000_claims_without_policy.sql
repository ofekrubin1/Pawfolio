-- A claim can exist without a policy (e.g. an old claim from before the policy was entered).
-- The claim now belongs directly to the dog; the policy is optional.
-- Safe with the previous app version: it doesn't send pet_id, so the trigger fills it from the policy.

alter table public.insurance_claims add column pet_id uuid references public.pets(id) on delete cascade;
update public.insurance_claims c set pet_id = ip.pet_id
  from public.insurance_policies ip where ip.id = c.policy_id;
alter table public.insurance_claims alter column pet_id set not null;
alter table public.insurance_claims alter column policy_id drop not null;
create index on public.insurance_claims (pet_id);

create or replace function public.fill_claim_pet()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.pet_id is null and new.policy_id is not null then
    select pet_id into new.pet_id from insurance_policies where id = new.policy_id;
  end if;
  return new;
end $$;
create trigger claims_fill_pet before insert on public.insurance_claims
  for each row execute function public.fill_claim_pet();

-- Access follows the dog; a linked policy must be of the same dog.
drop policy "family manages insurance_claims" on public.insurance_claims;
create policy "family manages insurance_claims" on public.insurance_claims for all to authenticated
  using (public.can_access_pet(pet_id))
  with check (
    public.can_access_pet(pet_id)
    and (policy_id is null or exists (
      select 1 from public.insurance_policies ip
      where ip.id = insurance_claims.policy_id and ip.pet_id = insurance_claims.pet_id))
  );

create or replace view public.insurance_refunds with (security_invoker = true) as
  select c.pet_id, c.paid_on as date, c.amount_paid as amount, c.id as claim_id
  from public.insurance_claims c
  where c.amount_paid > 0 and c.paid_on is not null;
