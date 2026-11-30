-- New expense category: treats (חטיפים). Existing expenses don't change.
alter table public.expenses drop constraint expenses_category_check;
alter table public.expenses add constraint expenses_category_check
  check (category in ('grooming', 'treats', 'equipment', 'toys', 'boarding', 'training', 'license', 'other'));
