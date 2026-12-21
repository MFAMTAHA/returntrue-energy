create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  company_name text not null default '',
  region text not null default '',
  setup_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  region text not null default '',
  address text,
  facility_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  name text not null,
  type text not null default 'other',
  specialty text,
  phone text,
  username text,
  password text,
  pages jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  employee_id uuid references public.employees (id) on delete set null,
  title text not null,
  description text,
  priority text not null default 'medium',
  status text not null default 'open',
  due_date date,
  completion_note text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  name text not null,
  serial text,
  type text not null default 'meter',
  status text not null default 'online',
  last_reading text,
  unit text,
  connection text not null default 'manual',
  interval_min integer not null default 5,
  min_value numeric,
  max_value numeric,
  multiplier numeric not null default 1,
  asset_name text,
  last_seen timestamptz,
  battery numeric,
  signal numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.readings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  device_id uuid references public.devices (id) on delete set null,
  kind text not null default 'electricity' check (kind in ('electricity', 'diesel')),
  value numeric not null default 0,
  cost numeric,
  recorded_on date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  branch_id uuid references public.branches (id) on delete set null,
  device_id uuid references public.devices (id) on delete set null,
  title text not null,
  detail text,
  sev text not null default 'medium',
  cost numeric not null default 0,
  status text not null default 'open',
  employee_id uuid references public.employees (id) on delete set null,
  source_key text,
  created_at timestamptz not null default now()
);

create table if not exists public.monitored (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete cascade,
  name text not null,
  value numeric,
  unit text,
  threshold numeric,
  created_at timestamptz not null default now()
);

alter table public.employees add column if not exists username text;
alter table public.employees add column if not exists password text;
alter table public.employees add column if not exists pages jsonb not null default '[]'::jsonb;
alter table public.employees add column if not exists active boolean not null default true;
alter table public.devices add column if not exists connection text not null default 'manual';
alter table public.devices add column if not exists interval_min integer not null default 5;
alter table public.devices add column if not exists min_value numeric;
alter table public.devices add column if not exists max_value numeric;
alter table public.devices add column if not exists multiplier numeric not null default 1;
alter table public.devices add column if not exists asset_name text;
alter table public.devices add column if not exists last_seen timestamptz;
alter table public.devices add column if not exists battery numeric;
alter table public.devices add column if not exists signal numeric;
alter table public.devices add column if not exists remote_id text;
alter table public.alerts add column if not exists source_key text;
alter table public.tasks add column if not exists alert_id uuid references public.alerts (id) on delete set null;
alter table public.tasks add column if not exists completed_by uuid references public.employees (id) on delete set null;
alter table public.tasks add column if not exists manager_seen_at timestamptz;
alter table public.alerts add column if not exists resolved_by uuid references public.employees (id) on delete set null;
alter table public.alerts add column if not exists resolved_at timestamptz;
alter table public.alerts add column if not exists manager_seen_at timestamptz;

create index if not exists branches_owner_idx on public.branches (owner_id);
create index if not exists employees_owner_idx on public.employees (owner_id);
create index if not exists tasks_owner_idx on public.tasks (owner_id);
create index if not exists tasks_alert_idx on public.tasks (alert_id, status);
create index if not exists devices_owner_idx on public.devices (owner_id);
create index if not exists readings_owner_idx on public.readings (owner_id, recorded_on);
create index if not exists readings_device_idx on public.readings (device_id);
create index if not exists alerts_owner_idx on public.alerts (owner_id, status);
create index if not exists alerts_source_idx on public.alerts (owner_id, source_key);
create index if not exists monitored_owner_idx on public.monitored (owner_id, branch_id);
create unique index if not exists employees_username_unique_idx
  on public.employees (lower(username)) where username is not null and username <> '';
create unique index if not exists devices_owner_serial_unique_idx
  on public.devices (owner_id, lower(serial)) where serial is not null and serial <> '';
create unique index if not exists alerts_owner_source_unique_idx
  on public.alerts (owner_id, source_key) where source_key is not null;
create unique index if not exists tasks_open_alert_unique_idx
  on public.tasks (alert_id) where alert_id is not null and status <> 'done';

alter table public.profiles enable row level security;
alter table public.branches enable row level security;
alter table public.employees enable row level security;
alter table public.tasks enable row level security;
alter table public.devices enable row level security;
alter table public.readings enable row level security;
alter table public.alerts enable row level security;
alter table public.monitored enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

drop policy if exists "branches_select_own" on public.branches;
create policy "branches_select_own" on public.branches
  for select using (auth.uid() = owner_id);
drop policy if exists "branches_insert_own" on public.branches;
create policy "branches_insert_own" on public.branches
  for insert with check (auth.uid() = owner_id);
drop policy if exists "branches_update_own" on public.branches;
create policy "branches_update_own" on public.branches
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "branches_delete_own" on public.branches;
create policy "branches_delete_own" on public.branches
  for delete using (auth.uid() = owner_id);

drop policy if exists "employees_select_own" on public.employees;
create policy "employees_select_own" on public.employees
  for select using (auth.uid() = owner_id);
drop policy if exists "employees_insert_own" on public.employees;
create policy "employees_insert_own" on public.employees
  for insert with check (auth.uid() = owner_id);
drop policy if exists "employees_update_own" on public.employees;
create policy "employees_update_own" on public.employees
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "employees_delete_own" on public.employees;
create policy "employees_delete_own" on public.employees
  for delete using (auth.uid() = owner_id);

drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks
  for select using (auth.uid() = owner_id);
drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks
  for insert with check (auth.uid() = owner_id);
drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks
  for delete using (auth.uid() = owner_id);

drop policy if exists "devices_select_own" on public.devices;
create policy "devices_select_own" on public.devices
  for select using (auth.uid() = owner_id);
drop policy if exists "devices_insert_own" on public.devices;
create policy "devices_insert_own" on public.devices
  for insert with check (auth.uid() = owner_id);
drop policy if exists "devices_update_own" on public.devices;
create policy "devices_update_own" on public.devices
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "devices_delete_own" on public.devices;
create policy "devices_delete_own" on public.devices
  for delete using (auth.uid() = owner_id);

drop policy if exists "readings_select_own" on public.readings;
create policy "readings_select_own" on public.readings
  for select using (auth.uid() = owner_id);

drop policy if exists "readings_insert_own" on public.readings;
create policy "readings_insert_own" on public.readings
  for insert with check (auth.uid() = owner_id);

drop policy if exists "readings_update_own" on public.readings;
create policy "readings_update_own" on public.readings
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "readings_delete_own" on public.readings;
create policy "readings_delete_own" on public.readings
  for delete using (auth.uid() = owner_id);

drop policy if exists "alerts_select_own" on public.alerts;
create policy "alerts_select_own" on public.alerts
  for select using (auth.uid() = owner_id);

drop policy if exists "alerts_insert_own" on public.alerts;
create policy "alerts_insert_own" on public.alerts
  for insert with check (auth.uid() = owner_id);

drop policy if exists "alerts_update_own" on public.alerts;
create policy "alerts_update_own" on public.alerts
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "alerts_delete_own" on public.alerts;
create policy "alerts_delete_own" on public.alerts
  for delete using (auth.uid() = owner_id);

drop policy if exists "monitored_select_own" on public.monitored;
create policy "monitored_select_own" on public.monitored
  for select using (auth.uid() = owner_id);

drop policy if exists "monitored_insert_own" on public.monitored;
create policy "monitored_insert_own" on public.monitored
  for insert with check (auth.uid() = owner_id);

drop policy if exists "monitored_update_own" on public.monitored;
create policy "monitored_update_own" on public.monitored
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "monitored_delete_own" on public.monitored;
create policy "monitored_delete_own" on public.monitored
  for delete using (auth.uid() = owner_id);

create table if not exists public.password_resets (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  phone text,
  status text not null default 'pending' check (status in ('pending', 'done', 'rejected')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists password_resets_username_idx
  on public.password_resets (lower(username), status);

alter table public.password_resets enable row level security;

drop policy if exists "password_resets_insert_open" on public.password_resets;
create policy "password_resets_insert_open" on public.password_resets
  for insert to anon, authenticated
  with check (
    status = 'pending'
    and length(username) between 1 and 64
    and (phone is null or length(phone) <= 32)
  );

drop policy if exists "password_resets_select_owner" on public.password_resets;
create policy "password_resets_select_owner" on public.password_resets
  for select to authenticated
  using (exists (
    select 1 from public.employees e
    where e.owner_id = auth.uid()
      and lower(e.username) = lower(password_resets.username)
  ));

drop policy if exists "password_resets_update_owner" on public.password_resets;
create policy "password_resets_update_owner" on public.password_resets
  for update to authenticated
  using (exists (
    select 1 from public.employees e
    where e.owner_id = auth.uid()
      and lower(e.username) = lower(password_resets.username)
  ))
  with check (
    status in ('done', 'rejected')
    and exists (
      select 1 from public.employees e
      where e.owner_id = auth.uid()
        and lower(e.username) = lower(password_resets.username)
    )
  );

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, company_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'company_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
