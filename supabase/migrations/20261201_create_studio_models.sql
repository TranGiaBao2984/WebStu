create table if not exists public.studio_models (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  avatar_url text,
  gallery_urls text[] not null default '{}',
  phone text,
  social_link text,
  styles text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.studio_models enable row level security;

drop policy if exists "Users manage own studio_models" on public.studio_models;
create policy "Users manage own studio_models"
  on public.studio_models
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('models', 'models', true)
on conflict (id) do nothing;