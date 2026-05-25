create table if not exists public.magic_hq_vaults (
  id uuid primary key default gen_random_uuid(),
  vault_name text not null unique,
  app_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_magic_hq_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists magic_hq_vaults_updated_at on public.magic_hq_vaults;
create trigger magic_hq_vaults_updated_at
before update on public.magic_hq_vaults
for each row execute function public.set_magic_hq_updated_at();

alter table public.magic_hq_vaults enable row level security;

drop policy if exists "Magic HQ read vaults" on public.magic_hq_vaults;
drop policy if exists "Magic HQ insert vaults" on public.magic_hq_vaults;
drop policy if exists "Magic HQ update vaults" on public.magic_hq_vaults;
drop policy if exists "Magic HQ delete vaults" on public.magic_hq_vaults;

create policy "Magic HQ read vaults" on public.magic_hq_vaults
for select to anon, authenticated using (true);

create policy "Magic HQ insert vaults" on public.magic_hq_vaults
for insert to anon, authenticated with check (true);

create policy "Magic HQ update vaults" on public.magic_hq_vaults
for update to anon, authenticated using (true) with check (true);

create policy "Magic HQ delete vaults" on public.magic_hq_vaults
for delete to anon, authenticated using (true);

insert into public.magic_hq_vaults (vault_name, app_data)
values ('nathanial-magic-hq', '{}'::jsonb)
on conflict (vault_name) do nothing;
