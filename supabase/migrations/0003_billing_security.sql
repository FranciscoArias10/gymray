-- Seguridad de facturación.
--
-- 1. El registro público ya no puede elegir su propio precio. Antes el trigger
--    leía monthly, setup_fee y assisted de raw_user_meta_data, que el usuario
--    controla al registrarse. Ahora esos valores solo se leen de
--    raw_app_meta_data, que únicamente puede escribir el service role (la
--    función admin-create-gym). Cualquier otro registro recibe los valores por
--    defecto: $15 al mes, instalación de $100 no contratada.
--
-- 2. El bloqueo por falta de pago se aplica también en la base de datos, con
--    las mismas reglas que la app (billingStatus en src/store.ts):
--      - suspendido                         -> bloqueado
--      - pagado o en prueba                 -> acceso completo
--      - vencido hasta 5 días (gracia)      -> acceso completo
--      - vencido de 6 a 15 días             -> solo lectura
--      - vencido más de 15 días             -> bloqueado
--    Los administradores no se ven afectados. Facturación, pagos, el gimnasio
--    y sus miembros siguen siendo visibles para que la app pueda mostrar el
--    aviso de pago, y el dueño puede borrar su cuenta aunque esté bloqueado.

-- =========================================================
-- 1. Registro: valores de facturación solo desde app_metadata
-- =========================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_app jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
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
      left(v_meta->>'gym_name', 80),
      left(coalesce(v_meta->>'gym_city', ''), 80),
      greatest(coalesce(nullif(v_meta->>'gym_price', '')::numeric, 2.5), 0),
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
      coalesce(nullif(v_app->>'assisted', '')::boolean, false),
      greatest(coalesce(nullif(v_app->>'setup_fee', '')::numeric, 100), 0),
      false,
      greatest(coalesce(nullif(v_app->>'monthly', '')::numeric, 15), 0),
      (extract(epoch from now()) * 1000)::bigint + 7::bigint * 86400000::bigint,
      0,
      false
    )
    on conflict (gym_id) do nothing;

    insert into public.plans (id, gym_id, name, days, price, sort) values
      (v_gid || '-semanal', v_gid, 'Semanal', 7, 10, 0),
      (v_gid || '-mensual', v_gid, 'Mensual', 30, 25, 1),
      (v_gid || '-trimestral', v_gid, 'Trimestral', 90, 65, 2)
    on conflict (id) do nothing;

    v_name := left(
      coalesce(nullif(v_meta->>'owner_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
      80
    );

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

-- =========================================================
-- 2. Acceso según el estado de pago
-- =========================================================

create or replace function public.gym_access(p_gym text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  b public.billing%rowtype;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
  v_day bigint := 86400000;
  v_since bigint;
  v_days bigint;
begin
  select * into b from public.billing where gym_id = p_gym;
  if not found then
    return 'blocked';
  end if;
  if b.suspended then
    return 'blocked';
  end if;
  if b.paid_until > v_now then
    return 'full';
  end if;
  if b.trial_ends > v_now and not exists (
    select 1 from public.payments p where p.gym_id = p_gym and p.concept = 'Mensualidad'
  ) then
    return 'full';
  end if;
  v_since := greatest(b.paid_until, b.trial_ends);
  v_days := greatest(1, ceil((v_now - v_since)::numeric / v_day)::bigint);
  if v_days > 15 then
    return 'blocked';
  end if;
  if v_days > 5 then
    return 'readonly';
  end if;
  return 'full';
end;
$$;

-- Puede leer: miembro activo de un gimnasio que no está bloqueado.
create or replace function public.can_read_gym(p_gym text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or (public.is_gym_member(p_gym) and public.gym_access(p_gym) <> 'blocked');
$$;

-- Puede escribir como miembro: acceso completo.
create or replace function public.can_write_gym(p_gym text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or (public.is_gym_member(p_gym) and public.gym_access(p_gym) = 'full');
$$;

-- Puede escribir como dueño: acceso completo.
create or replace function public.can_owner_write_gym(p_gym text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or (public.is_gym_owner(p_gym) and public.gym_access(p_gym) = 'full');
$$;

revoke all on function public.gym_access(text) from public, anon;
revoke all on function public.can_read_gym(text) from public, anon;
revoke all on function public.can_write_gym(text) from public, anon;
revoke all on function public.can_owner_write_gym(text) from public, anon;
grant execute on function public.gym_access(text) to authenticated;
grant execute on function public.can_read_gym(text) to authenticated;
grant execute on function public.can_write_gym(text) to authenticated;
grant execute on function public.can_owner_write_gym(text) to authenticated;

-- gyms: el dueño solo cambia ajustes con acceso completo
drop policy if exists gyms_update on public.gyms;
create policy gyms_update on public.gyms
  for update using (public.is_admin() or (owner_id = auth.uid() and public.gym_access(id) = 'full'))
  with check (public.is_admin() or (owner_id = auth.uid() and public.gym_access(id) = 'full'));

-- plans: leer si no está bloqueado, escribir el dueño con acceso completo
drop policy if exists plans_select on public.plans;
create policy plans_select on public.plans
  for select using (public.can_read_gym(gym_id));

drop policy if exists plans_write on public.plans;
drop policy if exists plans_insert on public.plans;
create policy plans_insert on public.plans
  for insert with check (public.can_owner_write_gym(gym_id));
drop policy if exists plans_update on public.plans;
create policy plans_update on public.plans
  for update using (public.can_owner_write_gym(gym_id)) with check (public.can_owner_write_gym(gym_id));
drop policy if exists plans_delete on public.plans;
create policy plans_delete on public.plans
  for delete using (public.can_owner_write_gym(gym_id));

-- clients / entries / closings: leer si no está bloqueado, escribir con acceso completo
drop policy if exists clients_all on public.clients;
drop policy if exists clients_select on public.clients;
create policy clients_select on public.clients
  for select using (public.can_read_gym(gym_id));
drop policy if exists clients_insert on public.clients;
create policy clients_insert on public.clients
  for insert with check (public.can_write_gym(gym_id));
drop policy if exists clients_update on public.clients;
create policy clients_update on public.clients
  for update using (public.can_write_gym(gym_id)) with check (public.can_write_gym(gym_id));
drop policy if exists clients_delete on public.clients;
create policy clients_delete on public.clients
  for delete using (public.can_write_gym(gym_id));

drop policy if exists entries_all on public.entries;
drop policy if exists entries_select on public.entries;
create policy entries_select on public.entries
  for select using (public.can_read_gym(gym_id));
drop policy if exists entries_insert on public.entries;
create policy entries_insert on public.entries
  for insert with check (public.can_write_gym(gym_id));
drop policy if exists entries_update on public.entries;
create policy entries_update on public.entries
  for update using (public.can_write_gym(gym_id)) with check (public.can_write_gym(gym_id));
drop policy if exists entries_delete on public.entries;
create policy entries_delete on public.entries
  for delete using (public.can_write_gym(gym_id));

drop policy if exists closings_all on public.closings;
drop policy if exists closings_select on public.closings;
create policy closings_select on public.closings
  for select using (public.can_read_gym(gym_id));
drop policy if exists closings_insert on public.closings;
create policy closings_insert on public.closings
  for insert with check (public.can_write_gym(gym_id));
drop policy if exists closings_update on public.closings;
create policy closings_update on public.closings
  for update using (public.can_write_gym(gym_id)) with check (public.can_write_gym(gym_id));
drop policy if exists closings_delete on public.closings;
create policy closings_delete on public.closings
  for delete using (public.can_write_gym(gym_id));

-- openings / cash movements: leer si no está bloqueado, escribir el dueño con acceso completo
drop policy if exists openings_select on public.openings;
create policy openings_select on public.openings
  for select using (public.can_read_gym(gym_id));

drop policy if exists openings_write on public.openings;
drop policy if exists openings_insert on public.openings;
create policy openings_insert on public.openings
  for insert with check (public.can_owner_write_gym(gym_id));
drop policy if exists openings_update on public.openings;
create policy openings_update on public.openings
  for update using (public.can_owner_write_gym(gym_id)) with check (public.can_owner_write_gym(gym_id));
drop policy if exists openings_delete on public.openings;
create policy openings_delete on public.openings
  for delete using (public.can_owner_write_gym(gym_id));

drop policy if exists cash_movements_select on public.cash_movements;
create policy cash_movements_select on public.cash_movements
  for select using (public.can_read_gym(gym_id));

drop policy if exists cash_movements_write on public.cash_movements;
drop policy if exists cash_movements_insert on public.cash_movements;
create policy cash_movements_insert on public.cash_movements
  for insert with check (public.can_owner_write_gym(gym_id));
drop policy if exists cash_movements_update on public.cash_movements;
create policy cash_movements_update on public.cash_movements
  for update using (public.can_owner_write_gym(gym_id)) with check (public.can_owner_write_gym(gym_id));
drop policy if exists cash_movements_delete on public.cash_movements;
create policy cash_movements_delete on public.cash_movements
  for delete using (public.can_owner_write_gym(gym_id));
