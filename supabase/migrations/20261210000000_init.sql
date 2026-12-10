-- Finanzas personales: esquema, RLS y registro por invitación.

create table public.allowed_emails (email text primary key check (email = lower(email)));

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  display_name text not null default '',
  currency text not null default 'COP' check (currency in ('COP','USD','MXN','EUR','ARS','CLP','PEN')),
  locale text not null default 'es-CO',
  month_start_day int not null default 1 check (month_start_day between 1 and 28),
  theme text not null default 'system' check (theme in ('system','light','dark')),
  accent text not null default '#10B981' check (accent ~ '^#[0-9A-Fa-f]{6}$'),
  debt_mode text not null default 'seguimiento' check (debt_mode in ('seguimiento','sugerir')),
  debt_suggest_pct numeric(5,4) not null default 0.3 check (debt_suggest_pct between 0 and 1),
  language text not null default 'es' check (language = 'es'),
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  icon text not null,
  color text not null,
  sort_order int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.income_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  is_extra boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  lender text,
  monthly_rate numeric(12,8) not null default 0 check (monthly_rate >= 0),
  installment bigint not null default 0 check (installment >= 0),
  payment_day int not null check (payment_day between 1 and 31),
  start_date date not null,
  starting_balance bigint not null check (starting_balance >= 0),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.fixed_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  amount bigint not null check (amount > 0),
  day_of_month int not null check (day_of_month between 1 and 31),
  category_id uuid not null,
  debt_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete restrict,
  foreign key (debt_id, user_id) references public.debts (id, user_id) on delete restrict
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('saldo_inicial','ingreso','gasto','pago_fijo','abono')),
  date date not null,
  amount bigint not null check (amount > 0),
  note text,
  income_type_id uuid,
  category_id uuid,
  fixed_payment_id uuid,
  period_start date,
  interest bigint check (interest >= 0),
  principal bigint check (principal >= 0),
  debt_id uuid,
  mode text check (mode in ('plazo','cuota')),
  created_at timestamptz not null default now(),
  foreign key (income_type_id, user_id) references public.income_types (id, user_id) on delete restrict,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete restrict,
  foreign key (fixed_payment_id, user_id) references public.fixed_payments (id, user_id) on delete restrict,
  foreign key (debt_id, user_id) references public.debts (id, user_id) on delete restrict,
  constraint transactions_kind_columns check (
    case kind
      when 'saldo_inicial' then true
      when 'ingreso' then income_type_id is not null
      when 'gasto' then category_id is not null
      when 'pago_fijo' then fixed_payment_id is not null and period_start is not null
        and interest is not null and principal is not null and interest + principal <= amount
      when 'abono' then debt_id is not null and mode is not null
    end
  )
);

create table public.allocations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  period_start date not null,
  bucket text not null check (bucket in ('categoria','fijo','colchon')),
  -- bucket_id apunta a una categoría o a un pago fijo según `bucket`; lo valida la app.
  bucket_id uuid,
  amount bigint not null,
  created_at timestamptz not null default now(),
  constraint allocations_bucket_id check (bucket = 'colchon' or bucket_id is not null)
);

create table public.debt_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  debt_id uuid not null,
  date date not null,
  balance bigint not null check (balance >= 0),
  created_at timestamptz not null default now(),
  foreign key (debt_id, user_id) references public.debts (id, user_id) on delete cascade
);

create index on public.categories (user_id);
create index on public.income_types (user_id);
create index on public.debts (user_id);
create index on public.fixed_payments (user_id);
create index on public.transactions (user_id, date);
create index on public.allocations (user_id, period_start);
create index on public.debt_adjustments (user_id, debt_id);

-- RLS: cada usuario solo accede a sus filas.
do $$
declare t text;
begin
  foreach t in array array['profiles','categories','income_types','fixed_payments','debts','transactions','allocations','debt_adjustments']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_owner', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- allowed_emails: RLS sin políticas (solo service role).
alter table public.allowed_emails enable row level security;

-- Registro solo por invitación.
create function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.allowed_emails where email = lower(new.email)) then
    raise exception 'registro_cerrado';
  end if;
  return new;
end $$;

create trigger enforce_invite before insert on auth.users
  for each row execute function public.enforce_invite();

-- Perfil por defecto al crear la cuenta.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
