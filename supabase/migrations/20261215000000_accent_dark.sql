alter table public.profiles add column accent_dark text not null default '#4DA8FF' check (accent_dark ~ '^#[0-9A-Fa-f]{6}$');
