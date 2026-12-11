-- Tipos de gasto hormiga: catálogo por usuario y marca opcional en los gastos.

create table public.ant_types (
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

create index on public.ant_types (user_id);

alter table public.ant_types enable row level security;
create policy ant_types_owner on public.ant_types for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.ant_types to authenticated;

alter table public.transactions add column ant_type_id uuid;
alter table public.transactions
  add foreign key (ant_type_id, user_id) references public.ant_types (id, user_id) on delete restrict;
alter table public.transactions
  add constraint transactions_ant_type_only_gasto check (ant_type_id is null or kind = 'gasto');
create index on public.transactions (ant_type_id, user_id) where ant_type_id is not null;
