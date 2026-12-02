-- Dog sitter: each visit is an expense that stays "not paid" until the family pays the sitter.
-- The unpaid visits of the whole family add up to a running balance; the family sets the price of a
-- visit and the amount at which they pay, and the app shows a reminder when the balance gets there.

alter table public.expenses drop constraint expenses_category_check;
alter table public.expenses add constraint expenses_category_check
  check (category in ('grooming', 'treats', 'dogsitter', 'equipment', 'toys', 'boarding', 'training', 'license', 'other'));

-- When the sitter was paid for this visit. Empty = not paid yet (used only for dog sitter visits).
alter table public.expenses add column paid_on date;
create index on public.expenses (pet_id) where category = 'dogsitter' and paid_on is null;

alter table public.households
  add column sitter_price numeric(10,2) check (sitter_price > 0),
  add column sitter_pay_at numeric(10,2) check (sitter_pay_at > 0);

-- Only the owner may update households (and only its name), but any family member may set these two.
create or replace function public.set_sitter_settings(p_price numeric, p_pay_at numeric)
returns void language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  select household_id into hid from household_members where user_id = auth.uid();
  if hid is null then raise exception 'not_in_household'; end if;
  update households set sitter_price = p_price, sitter_pay_at = p_pay_at where id = hid;
end $$;
revoke execute on function public.set_sitter_settings(numeric, numeric) from anon, public;
grant execute on function public.set_sitter_settings(numeric, numeric) to authenticated;
