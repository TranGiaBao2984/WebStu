alter table public.studio_models
  add column if not exists photo_notes jsonb not null default '{}'::jsonb;