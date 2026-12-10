-- Endurecimiento de seguridad.
--
-- 1. email_exists ya no se puede llamar desde fuera: permitía a cualquiera
--    averiguar si un correo está registrado. La app no la usa.
-- 2. Recepcionistas y entradas: el dueño puede crear, cambiar y borrar entradas
--    como antes. Un recepcionista solo puede registrar entradas con la hora
--    actual (margen de 12 horas por relojes mal configurados) y solo puede
--    cambiar o borrar las de los últimos 15 minutos, para corregir errores.
--    Así no puede borrar ni cambiar la fecha de cobros anteriores.
-- 3. Validación de datos: montos no negativos, días de planes razonables,
--    textos con largo máximo y logo de hasta 300 KB.

-- =========================================================
-- 1. Consulta de correos registrados
-- =========================================================

revoke all on function public.email_exists(text) from public, anon, authenticated;

-- =========================================================
-- 2. Entradas: límites para recepcionistas
-- =========================================================

create or replace function public.now_ms()
returns bigint
language sql
stable
as $$
  select (extract(epoch from now()) * 1000)::bigint;
$$;

grant execute on function public.now_ms() to authenticated;

drop policy if exists entries_insert on public.entries;
create policy entries_insert on public.entries
  for insert with check (
    public.can_owner_write_gym(gym_id)
    or (public.can_write_gym(gym_id) and abs(ts - public.now_ms()) <= 12 * 3600000)
  );

drop policy if exists entries_update on public.entries;
create policy entries_update on public.entries
  for update using (
    public.can_owner_write_gym(gym_id)
    or (public.can_write_gym(gym_id) and ts >= public.now_ms() - 15 * 60000)
  )
  with check (
    public.can_owner_write_gym(gym_id)
    or (public.can_write_gym(gym_id) and ts >= public.now_ms() - 15 * 60000)
  );

drop policy if exists entries_delete on public.entries;
create policy entries_delete on public.entries
  for delete using (
    public.can_owner_write_gym(gym_id)
    or (public.can_write_gym(gym_id) and ts >= public.now_ms() - 15 * 60000)
  );

-- =========================================================
-- 3. Validación de datos
-- =========================================================

alter table public.entries
  drop constraint if exists entries_amount_ok,
  add constraint entries_amount_ok check (amount >= 0 and amount <= 100000),
  drop constraint if exists entries_text_ok,
  add constraint entries_text_ok check (length(name) <= 200 and length(coalesce(note, '')) <= 500);

alter table public.payments
  drop constraint if exists payments_amount_ok,
  add constraint payments_amount_ok check (amount >= 0);

alter table public.closings
  drop constraint if exists closings_counted_ok,
  add constraint closings_counted_ok check (counted >= 0);

alter table public.openings
  drop constraint if exists openings_amount_ok,
  add constraint openings_amount_ok check (amount >= 0);

alter table public.cash_movements
  drop constraint if exists cash_movements_amount_ok,
  add constraint cash_movements_amount_ok check (amount > 0),
  drop constraint if exists cash_movements_note_ok,
  add constraint cash_movements_note_ok check (length(note) <= 500);

alter table public.plans
  drop constraint if exists plans_values_ok,
  add constraint plans_values_ok check (price >= 0 and days between 1 and 3650 and length(name) <= 80);

alter table public.clients
  drop constraint if exists clients_text_ok,
  add constraint clients_text_ok check (
    length(name) <= 200 and length(phone) <= 40 and length(cedula) <= 40
  );

alter table public.gyms
  drop constraint if exists gyms_values_ok,
  add constraint gyms_values_ok check (
    price >= 0
    and length(name) <= 120
    and length(city) <= 120
    and length(coalesce(logo, '')) <= 300000
  );
