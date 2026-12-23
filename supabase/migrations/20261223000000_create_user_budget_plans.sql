create table public.user_budget_plans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan jsonb not null
);

alter table public.user_budget_plans enable row level security;

revoke all on table public.user_budget_plans from anon, authenticated;
grant select, insert, update on table public.user_budget_plans to authenticated;

create policy "Users can read their own budget plan"
  on public.user_budget_plans
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own budget plan"
  on public.user_budget_plans
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own budget plan"
  on public.user_budget_plans
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
