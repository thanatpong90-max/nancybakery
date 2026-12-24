create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  category text not null check (category in ('cake', 'bread', 'cookie')),
  price numeric(10, 2) not null check (price >= 0),
  unit text not null default 'ชิ้น' check (char_length(unit) <= 30),
  badge text not null default '' check (char_length(badge) <= 30),
  description text not null default '' check (char_length(description) <= 500),
  image_url text not null,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_product_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at
before update on public.products
for each row execute function public.set_product_updated_at();

create or replace function public.is_nancy_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_nancy_admin() from public;
grant execute on function public.is_nancy_admin() to authenticated;

alter table public.admin_users enable row level security;
alter table public.products enable row level security;

create index if not exists products_available_sort_idx
on public.products (is_available, sort_order, created_at desc);

revoke all on table public.admin_users from anon, authenticated;
grant select on table public.admin_users to authenticated;
revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

drop policy if exists "Owners can verify their own account" on public.admin_users;
create policy "Owners can verify their own account"
on public.admin_users for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Visitors can view available products" on public.products;
create policy "Visitors can view available products"
on public.products for select
to anon, authenticated
using (is_available = true);

drop policy if exists "Owners can view all products" on public.products;
create policy "Owners can view all products"
on public.products for select
to authenticated
using ((select public.is_nancy_admin()));

drop policy if exists "Owners can insert products" on public.products;
create policy "Owners can insert products"
on public.products for insert
to authenticated
with check ((select public.is_nancy_admin()));

drop policy if exists "Owners can update products" on public.products;
create policy "Owners can update products"
on public.products for update
to authenticated
using ((select public.is_nancy_admin()))
with check ((select public.is_nancy_admin()));

drop policy if exists "Owners can delete products" on public.products;
create policy "Owners can delete products"
on public.products for delete
to authenticated
using ((select public.is_nancy_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Owners can upload product images" on storage.objects;
create policy "Owners can upload product images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.is_nancy_admin())
);

drop policy if exists "Owners can update product images" on storage.objects;
create policy "Owners can update product images"
on storage.objects for update
to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.is_nancy_admin())
)
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.is_nancy_admin())
);

drop policy if exists "Owners can delete product images" on storage.objects;
create policy "Owners can delete product images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.is_nancy_admin())
);

insert into public.products
  (id, name, category, price, unit, badge, image_url, is_available, sort_order)
values
  ('00000000-0000-4000-8000-000000000001', 'เค้กสตรอว์เบอร์รีครีมสด', 'cake', 159, 'ชิ้น', 'ขายดี', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=760&q=80', true, 1),
  ('00000000-0000-4000-8000-000000000002', 'ครัวซองต์เนยสด', 'bread', 75, 'ชิ้น', 'อบเช้านี้', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=760&q=80', true, 2),
  ('00000000-0000-4000-8000-000000000003', 'คุกกี้ช็อกโกแลตชังก์', 'cookie', 89, '3 ชิ้น', 'ลูกค้ารัก', 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=760&q=80', true, 3),
  ('00000000-0000-4000-8000-000000000004', 'คัพเค้กวานิลลาครีมชมพู', 'cake', 69, 'ชิ้น', 'หวานละมุน', 'https://images.unsplash.com/photo-1486427944299-d1955d23e34d?auto=format&fit=crop&w=760&q=80', true, 4),
  ('00000000-0000-4000-8000-000000000005', 'ช็อกโกแลตฟัดจ์เค้ก', 'cake', 145, 'ชิ้น', 'เข้มข้น', 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=760&q=80', true, 5),
  ('00000000-0000-4000-8000-000000000006', 'ขนมปังซาวร์โดว์โฮมเมด', 'bread', 120, 'ก้อน', 'โฮมเมด', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=760&q=80', true, 6),
  ('00000000-0000-4000-8000-000000000007', 'โดนัทเคลือบช็อกโกแลต', 'cookie', 65, 'ชิ้น', 'ชิ้นโปรด', 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=760&q=80', true, 7),
  ('00000000-0000-4000-8000-000000000008', 'ชีสเค้กหน้าไหม้', 'cake', 135, 'ชิ้น', 'เนื้อนุ่ม', 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=760&q=80', true, 8)
on conflict (id) do nothing;
