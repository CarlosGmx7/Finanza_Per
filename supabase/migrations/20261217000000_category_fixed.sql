-- Categoría con gasto fijo: su tope del mes se resta en "después de fijos" en Inicio.
alter table public.categories add column if not exists fixed boolean not null default false;
