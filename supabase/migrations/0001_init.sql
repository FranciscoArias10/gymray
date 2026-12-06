-- GymRay backend schema, row level security and signup trigger.
-- Run this in the Supabase SQL Editor (or `supabase db push`).

create extension if not exists pgcrypto;

-- =========================================================
-- Tables
-- =========================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.gyms (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  city text not null default '',
  price numeric not null default 2.5,
  accent text not null default '#c9f23a',
  logo text,
  purge_days int not null default 2,
  last_purge_ts bigint,
  last_purge_count int,
  email text not null default '',
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.billing (
  gym_id text primary key references public.gyms(id) on delete cascade,
  assisted boolean not null default false,
  setup_fee numeric not null default 100,
  setup_paid boolean not null default false,
  monthly numeric not null default 15,
  trial_ends bigint not null default 0,
  paid_until bigint not null default 0,
  suspended boolean not null default false
);

create table if not exists public.gym_members (
  id text primary key,
  gym_id text not null references public.gyms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'receptionist')),
  name text not null default '',
  email text not null default '',
  active boolean not null default true,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  unique (gym_id, user_id)
);

create table if not exists public.plans (
  id text primary key,
  gym_id text not null references public.gyms(id) on delete cascade,
  name text not null,
  days int not null,
  price numeric not null,
  sort int not null default 0
);

create table if not exists public.clients (
  id text primary key,
  gym_id text not null references public.gyms(id) on delete cascade,
  name text not null,
  phone text not null default '',
  cedula text not null default '',
  created_at bigint not null,
  membership_plan_id text,
  membership_plan_name text,
  membership_start bigint,
  membership_end bigint
);

create table if not exists public.entries (
  id text primary key,
  gym_id text not null references public.gyms(id) on delete cascade,
  client_id text not null default '',
  name text not null default '',
  amount numeric not null default 0,
  method text not null default 'efectivo',
  kind text not null default 'day',
  note text,
  ts bigint not null
);

create table if not exists public.closings (
  id text primary key,
  gym_id text not null references public.gyms(id) on delete cascade,
  day text not null,
  expected numeric not null,
  counted numeric not null,
  ts bigint not null
);

create table if not exists public.openings (
  id text primary key,
  gym_id text not null references public.gyms(id) on delete cascade,
  day text not null,
  amount numeric not null,
  ts bigint not null
);

create table if not exists public.cash_movements (
  id text primary key,
  gym_id text not null references public.gyms(id) on delete cascade,
  kind text not null check (kind in ('deposit', 'withdrawal')),
  amount numeric not null,
  note text not null default '',
  ts bigint not null
);

create table if not exists public.payments (
  id text primary key,
  gym_id text not null references public.gyms(id) on delete cascade,
  ts bigint not null,
  amount numeric not null,
  concept text not null
);

create index if not exists gyms_owner_idx on public.gyms(owner_id);
create index if not exists gym_members_user_idx on public.gym_members(user_id);
create index if not exists gym_members_gym_idx on public.gym_members(gym_id);
create index if not exists clients_gym_idx on public.clients(gym_id);
create index if not exists entries_gym_ts_idx on public.entries(gym_id, ts);
create index if not exists cash_movements_gym_ts_idx on public.cash_movements(gym_id, ts);
create index if not exists closings_gym_idx on public.closings(gym_id);
create index if not exists openings_gym_idx on public.openings(gym_id);
create index if not exists payments_gym_idx on public.payments(gym_id);

-- =========================================================
-- Helper functions (security definer avoids recursive RLS)
-- =========================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

create or replace function public.is_gym_member(p_gym text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.gym_members m
    where m.gym_id = p_gym and m.user_id = auth.uid() and m.active
  );
$$;

create or replace function public.is_gym_owner(p_gym text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.gym_members m
    where m.gym_id = p_gym and m.user_id = auth.uid() and m.role = 'owner' and m.active
  );
$$;

create or replace function public.email_exists(p_email text)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from auth.users u where lower(u.email) = lower(p_email)
  );
$$;

-- =========================================================
-- Row Level Security
-- =========================================================

alter table public.profiles enable row level security;
alter table public.gyms enable row level security;
alter table public.billing enable row level security;
alter table public.gym_members enable row level security;
alter table public.plans enable row level security;
alter table public.clients enable row level security;
alter table public.entries enable row level security;
alter table public.closings enable row level security;
alter table public.openings enable row level security;
alter table public.cash_movements enable row level security;
alter table public.payments enable row level security;

-- profiles: each user reads their own row; admins read all. Role changes only via SQL/service role.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.is_admin());

-- gyms
drop policy if exists gyms_select on public.gyms;
create policy gyms_select on public.gyms
  for select using (owner_id = auth.uid() or public.is_gym_member(id) or public.is_admin());

drop policy if exists gyms_insert on public.gyms;
create policy gyms_insert on public.gyms
  for insert with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists gyms_update on public.gyms;
create policy gyms_update on public.gyms
  for update using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists gyms_delete on public.gyms;
create policy gyms_delete on public.gyms
  for delete using (owner_id = auth.uid() or public.is_admin());

-- billing: members read, only admins write (owners cannot change their billing)
drop policy if exists billing_select on public.billing;
create policy billing_select on public.billing
  for select using (public.is_gym_member(gym_id) or public.is_admin());

drop policy if exists billing_write on public.billing;
create policy billing_write on public.billing
  for all using (public.is_admin()) with check (public.is_admin());

-- gym_members: members see their gym's members, owner/admin can manage
drop policy if exists gym_members_select on public.gym_members;
create policy gym_members_select on public.gym_members
  for select using (user_id = auth.uid() or public.is_gym_owner(gym_id) or public.is_admin());

drop policy if exists gym_members_update on public.gym_members;
create policy gym_members_update on public.gym_members
  for update using (public.is_gym_owner(gym_id) or public.is_admin())
  with check (public.is_gym_owner(gym_id) or public.is_admin());

drop policy if exists gym_members_delete on public.gym_members;
create policy gym_members_delete on public.gym_members
  for delete using (public.is_gym_owner(gym_id) or public.is_admin());

-- plans: members read, owner/admin write
drop policy if exists plans_select on public.plans;
create policy plans_select on public.plans
  for select using (public.is_gym_member(gym_id) or public.is_admin());

drop policy if exists plans_write on public.plans;
create policy plans_write on public.plans
  for all using (public.is_gym_owner(gym_id) or public.is_admin())
  with check (public.is_gym_owner(gym_id) or public.is_admin());

-- clients / entries / closings: any active member can read and write
drop policy if exists clients_all on public.clients;
create policy clients_all on public.clients
  for all using (public.is_gym_member(gym_id) or public.is_admin())
  with check (public.is_gym_member(gym_id) or public.is_admin());

drop policy if exists entries_all on public.entries;
create policy entries_all on public.entries
  for all using (public.is_gym_member(gym_id) or public.is_admin())
  with check (public.is_gym_member(gym_id) or public.is_admin());

drop policy if exists closings_all on public.closings;
create policy closings_all on public.closings
  for all using (public.is_gym_member(gym_id) or public.is_admin())
  with check (public.is_gym_member(gym_id) or public.is_admin());

-- openings / cash movements: members read, owner/admin write
drop policy if exists openings_select on public.openings;
create policy openings_select on public.openings
  for select using (public.is_gym_member(gym_id) or public.is_admin());

drop policy if exists openings_write on public.openings;
create policy openings_write on public.openings
  for all using (public.is_gym_owner(gym_id) or public.is_admin())
  with check (public.is_gym_owner(gym_id) or public.is_admin());

drop policy if exists cash_movements_select on public.cash_movements;
create policy cash_movements_select on public.cash_movements
  for select using (public.is_gym_member(gym_id) or public.is_admin());

drop policy if exists cash_movements_write on public.cash_movements;
create policy cash_movements_write on public.cash_movements
  for all using (public.is_gym_owner(gym_id) or public.is_admin())
  with check (public.is_gym_owner(gym_id) or public.is_admin());

-- payments: members read, admin writes
drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments
  for select using (public.is_gym_member(gym_id) or public.is_admin());

drop policy if exists payments_write on public.payments;
create policy payments_write on public.payments
  for all using (public.is_admin()) with check (public.is_admin());

-- =========================================================
-- Grants
-- =========================================================

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.email_exists(text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_gym_member(text) to authenticated;
grant execute on function public.is_gym_owner(text) to authenticated;

-- =========================================================
-- Signup trigger: create profile + gym + membership + plans
-- =========================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_gid text;
  v_name text;
begin
  insert into public.profiles (id, email, role)
  values (new.id, coalesce(new.email, ''), 'user')
  on conflict (id) do nothing;

  if coalesce(v_meta->>'gym_name', '') <> '' then
    v_gid := 'g' || replace(substr(new.id::text, 1, 24), '-', '');

    insert into public.gyms (id, owner_id, name, city, price, accent, purge_days, email, created_at)
    values (
      v_gid,
      new.id,
      v_meta->>'gym_name',
      coalesce(v_meta->>'gym_city', ''),
      coalesce(nullif(v_meta->>'gym_price', '')::numeric, 2.5),
      coalesce(nullif(v_meta->>'gym_accent', ''), '#c9f23a'),
      2,
      coalesce(new.email, ''),
      (extract(epoch from now()) * 1000)::bigint
    )
    on conflict (id) do nothing;

    insert into public.billing (
      gym_id, assisted, setup_fee, setup_paid, monthly, trial_ends, paid_until, suspended
    )
    values (
      v_gid,
      coalesce(nullif(v_meta->>'assisted', '')::boolean, false),
      coalesce(nullif(v_meta->>'setup_fee', '')::numeric, 100),
      false,
      coalesce(nullif(v_meta->>'monthly', '')::numeric, 15),
      (extract(epoch from now()) * 1000)::bigint + 30::bigint * 86400000::bigint,
      0,
      false
    )
    on conflict (gym_id) do nothing;

    insert into public.plans (id, gym_id, name, days, price, sort) values
      (v_gid || '-semanal', v_gid, 'Semanal', 7, 10, 0),
      (v_gid || '-mensual', v_gid, 'Mensual', 30, 25, 1),
      (v_gid || '-trimestral', v_gid, 'Trimestral', 90, 65, 2)
    on conflict (id) do nothing;

    v_name := coalesce(nullif(v_meta->>'owner_name', ''), split_part(coalesce(new.email, ''), '@', 1));

    insert into public.gym_members (id, gym_id, user_id, role, name, email, active, created_at)
    values (
      'm' || replace(substr(new.id::text, 1, 24), '-', ''),
      v_gid,
      new.id,
      'owner',
      v_name,
      coalesce(new.email, ''),
      true,
      (extract(epoch from now()) * 1000)::bigint
    )
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for any auth.users created before the trigger was installed
insert into public.profiles (id, email, role)
select u.id, coalesce(u.email, ''), 'user'
from auth.users u
on conflict (id) do nothing;

-- Enable Realtime notifications across operational tables (idempotent)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'gyms',
    'billing',
    'plans',
    'clients',
    'entries',
    'closings',
    'openings',
    'cash_movements',
    'gym_members',
    'payments'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end;
$$;
