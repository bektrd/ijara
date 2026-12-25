-- 01_schema.sql: jadvallar, RLS va yordamchi funksiyalar.
-- Qoida: sayt jadvallarga to'g'ridan-to'g'ri YOZMAYDI. Hamma yozish 02_functions.sql dagi funksiyalar orqali.
-- anon/authenticated faqat ochiq e'lonlarni, sozlamalarni va narxlarni o'qiy oladi.

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;

-- ---------- foydalanuvchilar ----------
create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  name text not null check (char_length(name) between 2 and 40),
  phone text check (phone ~ '^\+998[0-9]{9}$'),
  telegram text check (telegram ~ '^[A-Za-z0-9_]{4,32}$'),
  gender text check (gender in ('q','y')),                 -- q = qiz/ayol, y = yigit/erkak
  kind text not null default 'student' check (kind in ('student','owner')),
  university text check (char_length(university) <= 40),
  role text not null default 'user' check (role in ('user','moderator','admin','boss')),
  blocked boolean not null default false,
  agreed_at timestamptz not null default now(),            -- qoidalarga va adminlar suhbatni ko'rishiga rozilik
  created_at timestamptz not null default now(),
  last_active timestamptz not null default now()
);

-- ro'yxatdan o'tish chiptasi: faqat "signup" Edge Function yozadi, trigger ishlatadi
create table private.signup_tickets(
  username text primary key, data jsonb not null, created_at timestamptz not null default now()
);
create table private.signup_log(ip_hash text not null, created_at timestamptz not null default now());
create index on private.signup_log(ip_hash, created_at);

-- ---------- sozlamalar ----------
create table public.settings(key text primary key, value text not null default '');
insert into public.settings(key, value) values
  ('show_demo', 'on'), ('promo_enabled', 'on'), ('support_telegram', ''), ('announce', '');

-- ---------- e'lonlar ----------
create table public.listings(
  id bigint generated always as identity (start with 101) primary key,
  owner uuid references public.profiles(id) on delete cascade,      -- null faqat namuna e'lonlarda
  demo boolean not null default false,
  status text not null default 'pending' check (status in ('pending','active','rejected','archived')),
  owner_name text not null check (char_length(owner_name) between 2 and 40),
  district text not null check (district in ('mu','yu')),
  street text not null check (char_length(street) between 3 and 60),
  price int not null check (price between 100000 and 20000000),     -- bir kishiga, oyiga, so'm
  places_free smallint not null check (places_free between 1 and 12),
  places_total smallint not null check (places_total between 1 and 20),
  rooms smallint not null check (rooms between 1 and 12),
  floor smallint not null check (floor between 0 and 40),
  floors smallint not null check (floors between 1 and 40),
  gender text not null check (gender in ('q','y','o')),             -- q = qizlarga, y = yigitlarga, o = oilaga (butun uy, narx ham butun uyga)
  utilities boolean not null default false,
  deposit int not null default 0 check (deposit between 0 and 50000000),
  min_months smallint not null default 1 check (min_months between 1 and 24),
  free_from date,
  amenities text[] not null default '{}',
  habits jsonb not null default '{}'::jsonb,
  who_lives text not null default '' check (char_length(who_lives) <= 200),
  description text not null default '' check (char_length(description) <= 1000),
  photos text[] not null default '{}',
  lat double precision not null,        -- TAXMINIY nuqta (haqiqiysi listing_private da)
  lon double precision not null,
  walk jsonb not null default '{}'::jsonb,   -- {bekat_id: piyoda daqiqa}
  views int not null default 0,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  verified_at timestamptz,
  expires_at timestamptz,
  top_until timestamptz,
  vip_until timestamptz,
  raise_from timestamptz,
  raise_count smallint not null default 0,
  raise_every_h smallint not null default 24,
  check (places_free <= places_total),
  check (floor <= floors),
  check (demo or owner is not null)
);
create index listings_status_idx on public.listings(status, expires_at);
create index listings_owner_idx on public.listings(owner);

create table public.listing_private(
  listing_id bigint primary key references public.listings(id) on delete cascade,
  lat double precision not null, lon double precision not null,
  address text not null check (char_length(address) between 3 and 160),
  phone text not null check (phone ~ '^\+998[0-9]{9}$'),
  resp_name text check (char_length(resp_name) between 5 and 80),     -- mas'ul shaxs: admin qo'ng'iroq qilib tekshiradi, saytda ko'rinmaydi
  resp_phone text check (resp_phone ~ '^\+998[0-9]{9}$'),
  checks jsonb not null default '{}'::jsonb,
  reject_reason text,
  handled_by uuid references public.profiles(id) on delete set null,
  handled_at timestamptz
);

create table public.saved(
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  listing_id bigint not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, listing_id)
);
create index saved_listing_idx on public.saved(listing_id);

create table public.phone_views(
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id bigint not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, listing_id)
);
create index phone_views_listing_idx on public.phone_views(listing_id);

-- ---------- xabarlar ----------
create table public.messages(
  id bigint generated always as identity primary key,
  sender uuid not null references public.profiles(id) on delete cascade,
  recipient uuid references public.profiles(id) on delete cascade,   -- null = adminlarga
  support boolean not null default false,
  listing_id bigint references public.listings(id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (support or recipient is not null)
);
create index messages_sender_idx on public.messages(sender, created_at desc);
create index messages_recipient_idx on public.messages(recipient, created_at desc);
create index messages_listing_idx on public.messages(listing_id);

create table public.user_blocks(
  blocker uuid not null references public.profiles(id) on delete cascade,
  target uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(blocker, target)
);
create index user_blocks_target_idx on public.user_blocks(target);

-- kim qaysi suhbatni ochgani (admin va moderatorlar uchun nazorat jurnali)
create table public.chat_log(
  id bigint generated always as identity primary key,
  staff uuid references public.profiles(id) on delete set null,
  a uuid references public.profiles(id) on delete cascade,
  b uuid references public.profiles(id) on delete cascade,
  opened_at timestamptz not null default now()
);
create index chat_log_staff_idx on public.chat_log(staff, opened_at desc);
create index chat_log_a_idx on public.chat_log(a);
create index chat_log_b_idx on public.chat_log(b);

create table public.reports(
  id bigint generated always as identity primary key,
  reporter uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('listing','user','chat')),
  listing_id bigint references public.listings(id) on delete cascade,
  user_a uuid references public.profiles(id) on delete cascade,
  user_b uuid references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 2 and 60),
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now(),
  handled_by uuid references public.profiles(id) on delete set null,
  handled_at timestamptz
);
create index reports_status_idx on public.reports(status, created_at desc);

-- ---------- xonadosh anketasi ----------
create table public.mates(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  active boolean not null default true,
  age smallint not null check (age between 16 and 45),
  university text not null check (char_length(university) between 2 and 40),
  course smallint not null check (course between 1 and 7),
  has_home boolean not null default false,
  budget int not null check (budget between 100000 and 20000000),
  districts text[] not null default '{}',
  station text not null default '' check (char_length(station) <= 40),
  move_in date,
  months smallint not null default 6 check (months between 1 and 24),
  sleep text not null check (sleep in ('erta','kech','farqsiz')),
  clean text not null check (clean in ('kunlik','haftalik','farqsiz')),
  smoke text not null check (smoke in ('yoq','kochada','ha')),
  guests text not null check (guests in ('yoq','kam','tez')),
  food text not null check (food in ('birga','alohida','farqsiz')),
  social text not null check (social in ('tinch','ochiq','farqsiz')),
  must text not null default '' check (char_length(must) <= 120),
  about text not null default '' check (char_length(about) <= 300),
  updated_at timestamptz not null default now()
);

-- ---------- reklama ----------
create table public.promo_packs(
  key text primary key, sort smallint not null, name text not null, price int not null,
  top_days smallint not null default 0, raises smallint not null default 0, raise_every_h smallint not null default 24, vip_days smallint not null default 0
);
insert into public.promo_packs(key, sort, name, price, top_days, raises, raise_every_h, vip_days) values
  ('yengil', 1, 'Yengil', 7000, 3, 0, 24, 0),
  ('tez', 2, 'Tez', 15000, 7, 3, 56, 0),
  ('turbo', 3, 'Turbo', 45000, 30, 9, 80, 7),
  ('top7', 4, 'TOP 7 kun', 13000, 7, 0, 24, 0),
  ('raise7', 5, 'Ko‘tarish 7 marta', 7000, 0, 7, 24, 0),
  ('vip7', 6, 'VIP 7 kun', 29000, 0, 0, 24, 7);

create table public.promo_orders(
  id bigint generated always as identity primary key,
  listing_id bigint not null references public.listings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  pack text not null references public.promo_packs(key),
  price int not null,                                      -- 0 = admin bepul bergan
  -- new: ariza, approved: tasdiqlandi (to'lov kutilmoqda), active: saytda, paused: to'xtatilgan, done: yakunlangan, cancelled: rad etilgan
  status text not null default 'new' check (status in ('new','approved','active','paused','done','cancelled')),
  reason text check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  handled_by uuid references public.profiles(id) on delete set null,
  handled_at timestamptz,
  paid_at timestamptz, starts_at timestamptz, ends_at timestamptz, paused_at timestamptz,
  top_until timestamptz, vip_until timestamptz, raise_from timestamptz
);
create index promo_orders_listing_idx on public.promo_orders(listing_id);
create index promo_orders_user_idx on public.promo_orders(user_id);
create unique index promo_orders_one_open on public.promo_orders(listing_id, pack) where status in ('new','approved');
create index promo_orders_handled_idx on public.promo_orders(handled_by);

-- adminlar nima qilgani (e'lon o'chirish, reklama)
create table public.admin_log(
  id bigint generated always as identity primary key,
  staff uuid references public.profiles(id) on delete set null,
  action text not null check (char_length(action) <= 60),
  detail text not null default '' check (char_length(detail) <= 400),
  created_at timestamptz not null default now()
);
create index admin_log_staff_idx on public.admin_log(staff);

-- ---------- yordamchi funksiyalar ----------
create or replace function private.role() returns text language sql stable security definer set search_path = public, pg_temp as $$
  select role from profiles where id = auth.uid() and not blocked $$;
create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(private.role() in ('admin','boss'), false) $$;
create or replace function private.is_staff() returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(private.role() in ('moderator','admin','boss'), false) $$;
create or replace function private.demo_on() returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select value = 'on' from settings where key = 'show_demo'), false) $$;
create or replace function private.last_raise(f timestamptz, n smallint, every smallint) returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select case when f is null or n < 1 then null
    else f + make_interval(hours => every * least(n - 1, greatest(0, floor(extract(epoch from now() - f) / 3600 / every)::int))) end $$;
create or replace function private.photo_quota_ok() returns boolean language sql stable security definer set search_path = public, storage, pg_temp as $$
  select private.role() is not null
     and (select count(*) from storage.objects o where o.bucket_id = 'photos' and (storage.foldername(o.name))[1] = auth.uid()::text) < 60 $$;
grant execute on function private.role(), private.is_admin(), private.is_staff(), private.demo_on(),
  private.last_raise(timestamptz, smallint, smallint), private.photo_quota_ok() to anon, authenticated;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.listings enable row level security;
alter table public.listing_private enable row level security;
alter table public.saved enable row level security;
alter table public.phone_views enable row level security;
alter table public.messages enable row level security;
alter table public.user_blocks enable row level security;
alter table public.chat_log enable row level security;
alter table public.reports enable row level security;
alter table public.mates enable row level security;
alter table public.promo_packs enable row level security;
alter table public.promo_orders enable row level security;
alter table public.admin_log enable row level security;
alter table private.signup_tickets enable row level security;
alter table private.signup_log enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.settings, public.promo_packs, public.listings to anon, authenticated;
grant select, insert, delete on public.saved to authenticated;

create policy "sozlamalar ochiq" on public.settings for select to anon, authenticated using (true);
create policy "narxlar ochiq" on public.promo_packs for select to anon, authenticated using (true);
create policy "ochiq e'lonlar" on public.listings for select to anon, authenticated using (
  (status = 'active' and expires_at > now() and (not demo or (select private.demo_on())))
  or owner = (select auth.uid()) or (select private.is_admin()));
create policy "o'z saqlanganlari" on public.saved for select to authenticated using (user_id = (select auth.uid()));
create policy "saqlash" on public.saved for insert to authenticated with check (user_id = (select auth.uid()));
create policy "saqlashni bekor qilish" on public.saved for delete to authenticated using (user_id = (select auth.uid()));

-- ro'yxat va xarita uchun ko'rinish: RLS so'rayotgan odamning huquqi bilan ishlaydi
create view public.listing_cards with (security_invoker = true) as
  select l.*, coalesce(l.top_until > now(), false) as is_top, coalesce(l.vip_until > now(), false) as is_vip,
    greatest(l.published_at, private.last_raise(l.raise_from, l.raise_count, l.raise_every_h)) as sort_at
  from public.listings l;
revoke all on public.listing_cards from anon, authenticated;
grant select on public.listing_cards to anon, authenticated;

-- ---------- rasm ombori ----------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 716800, array['image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 716800, allowed_mime_types = array['image/jpeg','image/webp'];
create policy "rasm: o'z papkasini ko'rish" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin())));
create policy "rasm: o'z papkasiga yuklash" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text and private.photo_quota_ok());
create policy "rasm: o'chirish" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin())));
