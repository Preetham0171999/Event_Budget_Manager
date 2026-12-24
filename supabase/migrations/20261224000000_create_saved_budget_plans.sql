create table public.saved_budget_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  plan jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.saved_budget_plans (user_id, name, plan)
select
  user_id,
  coalesce(nullif(btrim(plan ->> 'eventType'), ''), 'Event') || ' - Existing plan',
  plan
from public.user_budget_plans;

create index saved_budget_plans_user_created_idx
  on public.saved_budget_plans (user_id, created_at desc);

alter table public.saved_budget_plans enable row level security;

revoke all on table public.saved_budget_plans from anon, authenticated;
grant select, insert, update, delete on table public.saved_budget_plans to authenticated;

create policy "Users can read their own saved budget plans"
  on public.saved_budget_plans
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own saved budget plans"
  on public.saved_budget_plans
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own saved budget plans"
  on public.saved_budget_plans
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own saved budget plans"
  on public.saved_budget_plans
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
