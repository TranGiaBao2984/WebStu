-- Phase 2: Schema & RLS Synchronization for Framevis
-- Có thể chạy lại nhiều lần an toàn (Idempotent)

-- 1. Cột ghi chú ẩn danh / tuân thủ Nghị định 13/2023/NĐ-CP trên bảng clients
alter table public.clients
  add column if not exists note text;

-- 2. Nhật ký kiểm toán quyền riêng tư dữ liệu cá nhân
create table if not exists public.privacy_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null,
  target_client_id uuid null references public.clients(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.privacy_audit_logs enable row level security;

drop policy if exists "privacy_audit_logs_select_own" on public.privacy_audit_logs;
create policy "privacy_audit_logs_select_own"
  on public.privacy_audit_logs
  for select
  to authenticated
  using (actor_user_id = auth.uid());

drop policy if exists "privacy_audit_logs_insert_own" on public.privacy_audit_logs;
create policy "privacy_audit_logs_insert_own"
  on public.privacy_audit_logs
  for insert
  to authenticated
  with check (actor_user_id = auth.uid());

-- 3. Bảng ảnh Portfolio công khai (/customer) & quản trị (/portfolio)
create table if not exists public.portfolio_photos (
  id uuid primary key default gen_random_uuid(),
  group_name text not null check (group_name in ('Concept', 'Ngoại cảnh')),
  album_name text not null,
  title text not null,
  image_url text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_portfolio_photos_group_album_order
  on public.portfolio_photos (group_name, album_name, sort_order, created_at desc);

alter table public.portfolio_photos enable row level security;

drop policy if exists "portfolio_photos_public_read" on public.portfolio_photos;
create policy "portfolio_photos_public_read"
  on public.portfolio_photos
  for select
  to anon, authenticated
  using (true);

drop policy if exists "portfolio_photos_authenticated_write" on public.portfolio_photos;
create policy "portfolio_photos_authenticated_write"
  on public.portfolio_photos
  for all
  to authenticated
  using (true)
  with check (true);

-- 4. Bảng liên kết Album Portfolio mở rộng (Drive / Facebook / Gallery ngoài)
create table if not exists public.portfolio_albums (
  id uuid primary key default gen_random_uuid(),
  group_name text not null check (group_name in ('Concept', 'Ngoại cảnh')),
  album_name text not null,
  external_url text null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint portfolio_albums_group_album_key unique (group_name, album_name)
);

alter table public.portfolio_albums enable row level security;

drop policy if exists "portfolio_albums_public_read" on public.portfolio_albums;
create policy "portfolio_albums_public_read"
  on public.portfolio_albums
  for select
  to anon, authenticated
  using (true);

drop policy if exists "portfolio_albums_authenticated_write" on public.portfolio_albums;
create policy "portfolio_albums_authenticated_write"
  on public.portfolio_albums
  for all
  to authenticated
  using (true)
  with check (true);

-- 5. Storage bucket "portfolio" (Public đọc ảnh, Authenticated tải lên/xóa)
insert into storage.buckets (id, name, public)
values ('portfolio', 'portfolio', true)
on conflict (id) do update set public = true;

drop policy if exists "portfolio_storage_public_read" on storage.objects;
create policy "portfolio_storage_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'portfolio');

drop policy if exists "portfolio_storage_authenticated_insert" on storage.objects;
create policy "portfolio_storage_authenticated_insert"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'portfolio');

drop policy if exists "portfolio_storage_authenticated_delete" on storage.objects;
create policy "portfolio_storage_authenticated_delete"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'portfolio');