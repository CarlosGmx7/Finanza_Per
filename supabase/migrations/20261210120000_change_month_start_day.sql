-- Cambio del día de inicio de mes atómico: el perfil y las llaves de periodo guardadas cambian juntas o no cambian.

-- Misma regla que `remapPeriodStart` (src/domain/period.ts): el periodo que está k meses (por año/mes) del periodo
-- actual con el día viejo va al que está k meses del periodo actual con el día nuevo. Con el mismo día, identidad.
-- Los días son 1–28, así que todo mes tiene ese día y sumar meses no recorta.
-- El periodo de una fecha `t` con día de inicio `d` empieza en el mes de `t - (d - 1)` días (vale para d ≤ 28).
create function public.remap_period_start(start date, old_day int, new_day int, today date) returns date
language sql immutable set search_path = '' as $$
  select case when old_day = new_day then start else make_date(x / 12, x % 12 + 1, new_day) end
  from (
    select
      -- mes (índice desde 0) del periodo actual nuevo + k, con k = meses entre el periodo actual viejo y `start`
      (extract(year from today - (new_day - 1))::int * 12 + extract(month from today - (new_day - 1))::int - 1)
      + (extract(year from start)::int * 12 + extract(month from start)::int)
      - (extract(year from today - (old_day - 1))::int * 12 + extract(month from today - (old_day - 1))::int) as x
  ) s
$$;

-- security invoker: corre con los permisos de quien llama, así que RLS aplica; además filtra por auth.uid().
create function public.change_month_start_day(new_day int, today date) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  old_day int;
begin
  if new_day is null or new_day < 1 or new_day > 28 then
    raise exception 'month_start_day fuera de rango: %', new_day using errcode = '22023';
  end if;
  if today is null then
    raise exception 'today es obligatorio' using errcode = '22023';
  end if;
  -- Bloquea el perfil: dos cambios simultáneos (doble toque) se ejecutan uno tras otro y el segundo ve el día nuevo.
  select p.month_start_day into old_day from public.profiles p where p.user_id = uid for update;
  if not found then
    raise exception 'perfil no encontrado' using errcode = 'P0002';
  end if;
  if old_day = new_day then
    return;
  end if;

  -- El perfil va primero: el trigger de llaves de periodo compara contra el día nuevo al reescribir las filas.
  update public.profiles p set month_start_day = new_day where p.user_id = uid;
  update public.allocations a
     set period_start = public.remap_period_start(a.period_start, old_day, new_day, today)
   where a.user_id = uid;
  update public.transactions t
     set period_start = public.remap_period_start(t.period_start, old_day, new_day, today)
   where t.user_id = uid and t.kind = 'pago_fijo';
end $$;

revoke execute on function public.remap_period_start(date, int, int, date) from public;
revoke execute on function public.change_month_start_day(int, date) from public;
-- Supabase da EXECUTE a anon por privilegios por defecto: se quita explícitamente.
revoke execute on function public.remap_period_start(date, int, int, date) from anon;
revoke execute on function public.change_month_start_day(int, date) from anon;
grant execute on function public.remap_period_start(date, int, int, date) to authenticated;
grant execute on function public.change_month_start_day(int, date) to authenticated;

-- Un cliente desactualizado (con el día de inicio viejo en memoria) no puede guardar una llave de periodo con otro día:
-- toda llave de asignación o de pago fijo debe usar el día de inicio actual del perfil del dueño de la fila.
create function public.check_period_start_day() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  msd int;
begin
  if new.period_start is null then
    return new;
  end if;
  -- En un UPDATE solo se revisa si cambia la llave (o, en movimientos, el tipo): editar el monto no la toca.
  if tg_op = 'UPDATE' and new.period_start is not distinct from old.period_start then
    if tg_table_name <> 'transactions' then
      return new;
    elsif new.kind is not distinct from old.kind then
      return new;
    end if;
  end if;
  select p.month_start_day into msd from public.profiles p where p.user_id = new.user_id;
  if msd is null or extract(day from new.period_start)::int <> msd then
    raise exception 'period_start % no usa el día de inicio de mes actual (%)', new.period_start, msd
      using errcode = '23514', hint = 'Recarga los datos: el día de inicio de mes cambió.';
  end if;
  return new;
end $$;

create trigger allocations_period_start_day before insert or update on public.allocations
  for each row execute function public.check_period_start_day();
create trigger transactions_period_start_day before insert or update on public.transactions
  for each row when (new.kind = 'pago_fijo') execute function public.check_period_start_day();
