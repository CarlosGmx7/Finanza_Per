-- Pagos fijos marcados como suscripción (Netflix, Spotify…): en Inicio se agrupan en un botón desplegable.
alter table public.fixed_payments add column if not exists subscription boolean not null default false;
