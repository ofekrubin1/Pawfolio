-- Claims have four statuses: in_review (default), partial, rejected, approved.
-- Old ones are converted: draft / submitted -> in_review, paid -> approved.

-- A phone that still has the previous app version open may send an old status, so convert it on save too.
-- Runs before claims_status_changed (triggers run in name order), which compares the converted value.
create or replace function public.map_old_claim_status()
returns trigger language plpgsql set search_path = public as $$
begin
  new.status := case new.status
    when 'draft' then 'in_review'
    when 'submitted' then 'in_review'
    when 'paid' then 'approved'
    else new.status
  end;
  return new;
end $$;
create trigger claims_map_old_status before insert or update on public.insurance_claims
  for each row execute function public.map_old_claim_status();

-- Convert existing claims without changing when their status last changed.
alter table public.insurance_claims disable trigger claims_status_changed;
update public.insurance_claims set status = status where status in ('draft', 'submitted', 'paid');
alter table public.insurance_claims enable trigger claims_status_changed;

alter table public.insurance_claims alter column status set default 'in_review';
alter table public.insurance_claims drop constraint insurance_claims_status_check;
alter table public.insurance_claims add constraint insurance_claims_status_check
  check (status in ('in_review', 'partial', 'rejected', 'approved'));
