-- Registro abierto: cualquier correo (enlace o Google) puede crear cuenta.
-- Los datos siguen aislados por usuario con RLS.
drop trigger if exists enforce_invite on auth.users;
drop function if exists public.enforce_invite();
drop table if exists public.allowed_emails;
