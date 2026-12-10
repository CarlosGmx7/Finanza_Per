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

  update public.allocations a
     set period_start = public.remap_period_start(a.period_start, old_day, new_day, today)
   where a.user_id = uid;
  update public.transactions t
     set period_start = public.remap_period_start(t.period_start, old_day, new_day, today)
   where t.user_id = uid and t.kind = 'pago_fijo';
  update public.profiles p set month_start_day = new_day where p.user_id = uid;
end $$;

revoke execute on function public.remap_period_start(date, int, int, date) from public;
revoke execute on function public.change_month_start_day(int, date) from public;
grant execute on function public.remap_period_start(date, int, int, date) to authenticated;
grant execute on function public.change_month_start_day(int, date) to authenticated;
