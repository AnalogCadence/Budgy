-- Apply only in the dedicated Budgy Supabase project, not in a shared database.
begin;

create table public.budgy_workspaces (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision integer not null default 1 check (revision >= 1),
  snapshot jsonb not null,
  updated_at timestamptz not null default now(),
  constraint budgy_snapshot_format check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot ?& array['rows', 'accounts', 'code']
    and jsonb_typeof(snapshot->'rows') = 'array'
    and jsonb_typeof(snapshot->'accounts') = 'array'
    and jsonb_typeof(snapshot->'code') = 'string'
    and octet_length(snapshot::text) <= 5242880
  )
);

alter table public.budgy_workspaces enable row level security;
revoke all on table public.budgy_workspaces from public, anon, authenticated;
grant select on table public.budgy_workspaces to authenticated;
grant insert (snapshot), update (snapshot) on table public.budgy_workspaces to authenticated;

create policy "Read own Budgy workspace" on public.budgy_workspaces
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Create own Budgy workspace" on public.budgy_workspaces
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Update own Budgy workspace" on public.budgy_workspaces
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create function public.budgy_next_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;
revoke all on function public.budgy_next_revision() from public, anon, authenticated;

create trigger budgy_workspace_revision
  before update on public.budgy_workspaces
  for each row execute function public.budgy_next_revision();

commit;
