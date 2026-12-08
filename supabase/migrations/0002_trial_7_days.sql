-- Prueba gratis de 7 días (antes 30) para los gimnasios nuevos.
-- Solo afecta a los registros que se creen después de aplicar esta migración;
-- los gimnasios que ya están en prueba conservan su fecha de fin.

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
