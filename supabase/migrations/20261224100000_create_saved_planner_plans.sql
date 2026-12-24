create table public.saved_planner_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  planner_type text not null check (planner_type in ('trip', 'monthly')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  plan jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index saved_planner_plans_user_type_created_idx
  on public.saved_planner_plans (user_id, planner_type, created_at desc);

alter table public.saved_planner_plans enable row level security;

revoke all on table public.saved_planner_plans from anon, authenticated;
grant select, insert, update, delete on table public.saved_planner_plans to authenticated;

create policy "Users can read their own saved planner plans"
  on public.saved_planner_plans
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own saved planner plans"
  on public.saved_planner_plans
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own saved planner plans"
  on public.saved_planner_plans
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own saved planner plans"
  on public.saved_planner_plans
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
