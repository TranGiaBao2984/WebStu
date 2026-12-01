create table if not exists public.studio_model_styles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

alter table public.studio_model_styles enable row level security;

drop policy if exists "Users manage own studio_model_styles" on public.studio_model_styles;
create policy "Users manage own studio_model_styles"
  on public.studio_model_styles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);