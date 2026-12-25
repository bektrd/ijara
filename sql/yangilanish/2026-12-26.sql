-- 2026-12-26: oilaga uylar, mas'ul shaxs, reklama holatlari, admin o'chirishi. Jonli bazaga bir marta ishga tushirilgan.
-- Yangi baza uchun kerak emas: hammasi 01..04 fayllarda bor.
alter table public.listings drop constraint listings_gender_check;
alter table public.listings add constraint listings_gender_check check (gender in ('q','y','o'));
alter table public.listing_private add column resp_name text check (char_length(resp_name) between 5 and 80);
alter table public.listing_private add column resp_phone text check (resp_phone ~ '^\+998[0-9]{9}$');

alter table public.promo_orders drop constraint promo_orders_status_check;
alter table public.promo_orders add constraint promo_orders_status_check check (status in ('new','approved','active','paused','done','cancelled'));
alter table public.promo_orders add column reason text check (char_length(reason) <= 300), add column paid_at timestamptz, add column starts_at timestamptz, add column ends_at timestamptz, add column paused_at timestamptz,
  add column top_until timestamptz, add column vip_until timestamptz, add column raise_from timestamptz;
drop index public.promo_orders_one_open;
create unique index promo_orders_one_open on public.promo_orders(listing_id, pack) where status in ('new','approved');
create index promo_orders_handled_idx on public.promo_orders(handled_by);
-- oldin yoqilgan reklamalarga muddat yoziladi
update public.promo_orders o set paid_at = o.handled_at, starts_at = o.handled_at, top_until = case when k.top_days > 0 then l.top_until end,
  vip_until = case when k.vip_days > 0 then l.vip_until end, raise_from = case when k.raises > 0 then l.raise_from end
  from public.promo_packs k, public.listings l where k.key = o.pack and l.id = o.listing_id and o.status = 'active';
update public.promo_orders o set ends_at = greatest(o.top_until, o.vip_until, o.raise_from + make_interval(hours => k.raises * k.raise_every_h)) from public.promo_packs k where k.key = o.pack and o.status = 'active';

create table public.admin_log(
  id bigint generated always as identity primary key,
  staff uuid references public.profiles(id) on delete set null,
  action text not null check (char_length(action) <= 60),
  detail text not null default '' check (char_length(detail) <= 400),
  created_at timestamptz not null default now()
);
create index admin_log_staff_idx on public.admin_log(staff);
alter table public.admin_log enable row level security;
revoke all on public.admin_log from anon, authenticated;

drop function public.admin_order_set(bigint, boolean);
create or replace function private.promo_status(s text, e timestamptz) returns text language sql stable set search_path = public, pg_temp as $$ select case when s = 'active' and e <= now() then 'done' else s end $$;
create or replace function private.log(p_action text, p_detail text) returns void language sql security definer set search_path = public, pg_temp as $$
  insert into admin_log(staff, action, detail) values (auth.uid(), p_action, left(p_detail, 400)) $$;
create or replace function private.sync_promo(p_listing bigint) returns void language sql security definer set search_path = public, pg_temp as $$
  update listings l set
    top_until = (select max(o.top_until) from promo_orders o where o.listing_id = l.id and o.status = 'active'),
    vip_until = (select max(o.vip_until) from promo_orders o where o.listing_id = l.id and o.status = 'active'),
    raise_from = r.raise_from, raise_count = coalesce(r.raises, 0), raise_every_h = coalesce(r.raise_every_h, 24)
  from (select 1) one left join lateral (select o.raise_from, k.raises, k.raise_every_h from promo_orders o join promo_packs k on k.key = o.pack
    where o.listing_id = p_listing and o.status = 'active' and o.raise_from is not null order by o.raise_from desc limit 1) r on true
  where l.id = p_listing $$;
create or replace function public.save_listing(p jsonb, p_id bigint default null) returns bigint language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); ph text[]; am text[]; hb jsonb; la double precision; lo double precision; own uuid; nid bigint; ang double precision; d double precision; pla double precision; plo double precision; old_lat double precision; old_lon double precision; ex_lat double precision; ex_lon double precision; pf int; rn text := btrim(regexp_replace(coalesce(p->>'resp_name', ''), '\s+', ' ', 'g'));
begin
  select coalesce(array_agg(x), '{}') into ph from jsonb_array_elements_text(coalesce(p->'photos', '[]')) x;
  if cardinality(ph) < 3 then raise exception 'need_photos'; end if;
  if cardinality(ph) > 10 then raise exception 'many_photos'; end if;
  if exists (select 1 from unnest(ph) x where x !~ ('^' || me::text || '/[A-Za-z0-9_-]{6,40}\.(jpg|webp)$')) then raise exception 'bad_photo'; end if;
  select coalesce(array_agg(distinct x), '{}') into am from jsonb_array_elements_text(coalesce(p->'amenities', '[]')) x
    where x in ('wifi','kir','muzlatkich','konditsioner','gaz','isitish','mebel','lift','televizor','balkon','parking','oshxona');
  select coalesce(jsonb_object_agg(k, v), '{}') into hb from jsonb_each_text(coalesce(p->'habits', '{}')) e(k, v)
    where (k = 'sleep' and v in ('erta','kech','farqsiz')) or (k = 'clean' and v in ('kunlik','haftalik','farqsiz')) or (k = 'smoke' and v in ('yoq','kochada','ha')) or (k = 'guests' and v in ('yoq','kam','tez'));
  la := (p->>'lat')::double precision; lo := (p->>'lon')::double precision;
  if la is null or lo is null or la not between 41.15 and 41.45 or lo not between 69.10 and 69.50 then raise exception 'bad_place'; end if;
  if coalesce(p->>'phone', '') !~ '^\+998[0-9]{9}$' then raise exception 'bad_phone'; end if;
  if char_length(btrim(coalesce(p->>'address', ''))) not between 3 and 160 then raise exception 'bad_address'; end if;
  if rn !~ '^\S{2,}( \S{2,})+$' or char_length(rn) > 80 then raise exception 'bad_resp_name'; end if;
  if coalesce(p->>'resp_phone', '') !~ '^\+998[0-9]{9}$' then raise exception 'bad_resp_phone'; end if;
  if coalesce(p->>'gender', '') not in ('q','y','o') then raise exception 'bad_gender'; end if;
  -- oilaga: uy butunicha beriladi, bo'sh joy = sig'imi
  pf := case when p->>'gender' = 'o' then (p->>'places_total')::int else (p->>'places_free')::int end;

  if p_id is not null then
    select l.owner, l.lat, l.lon, x.lat, x.lon into own, old_lat, old_lon, ex_lat, ex_lon from listings l join listing_private x on x.listing_id = l.id where l.id = p_id;
    if own is distinct from me then raise exception 'not_yours'; end if;
  elsif not private.is_admin() and (select count(*) from listings where owner = me and status in ('pending','active')) >= 3 then raise exception 'listing_limit';
  end if;

  -- ochiq nuqta haqiqiy joydan 45-90 metr surilgan; joy o'zgarmasa, surilish ham o'zgarmaydi
  if p_id is not null and abs(ex_lat - la) < 1e-6 and abs(ex_lon - lo) < 1e-6 then pla := old_lat; plo := old_lon;
  else
    ang := random() * 2 * pi(); d := 45 + random() * 45;
    pla := la + d * cos(ang) / 111320; plo := lo + d * sin(ang) / (111320 * cos(radians(la)));
  end if;

  if p_id is null then
    insert into listings(owner, status, owner_name, district, street, price, places_free, places_total, rooms, floor, floors, gender, lat, lon)
    values (me, 'pending', btrim(p->>'owner_name'), p->>'district', btrim(p->>'street'), (p->>'price')::int, pf, (p->>'places_total')::int,
      (p->>'rooms')::int, (p->>'floor')::int, (p->>'floors')::int, p->>'gender', pla, plo) returning id into nid;
    insert into listing_private(listing_id, lat, lon, address, phone, resp_name, resp_phone) values (nid, la, lo, btrim(p->>'address'), p->>'phone', rn, p->>'resp_phone');
  else
    nid := p_id;
    update listing_private set lat = la, lon = lo, address = btrim(p->>'address'), phone = p->>'phone', resp_name = rn, resp_phone = p->>'resp_phone', checks = '{}', reject_reason = null where listing_id = nid;
  end if;
  update listings set status = 'pending', owner_name = btrim(p->>'owner_name'), district = p->>'district', street = btrim(p->>'street'), price = (p->>'price')::int,
    places_free = pf, places_total = (p->>'places_total')::int, rooms = (p->>'rooms')::int, floor = (p->>'floor')::int, floors = (p->>'floors')::int,
    gender = p->>'gender', lat = pla, lon = plo, utilities = coalesce((p->>'utilities')::boolean, false), deposit = coalesce((p->>'deposit')::int, 0),
    min_months = coalesce((p->>'min_months')::int, 1), free_from = nullif(p->>'free_from', '')::date, amenities = am, habits = hb,
    who_lives = left(btrim(coalesce(p->>'who_lives', '')), 200), description = left(btrim(coalesce(p->>'description', '')), 1000), photos = ph,
    verified_at = null,
    walk = case when pla = old_lat and plo = old_lon then walk else '{}'::jsonb end where id = nid;   -- piyoda vaqtni admin hisoblaydi
  return nid;
end $$;
create or replace function public.my_listings() returns setof jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user();
begin
  return query select to_jsonb(l) || jsonb_build_object('is_top', coalesce(l.top_until > now(), false), 'is_vip', coalesce(l.vip_until > now(), false),
      'expired', coalesce(l.expires_at <= now(), false), 'x_lat', x.lat, 'x_lon', x.lon, 'address', x.address, 'phone', x.phone, 'resp_name', x.resp_name, 'resp_phone', x.resp_phone, 'reject_reason', x.reject_reason,
      'reveals', (select count(*) from phone_views v where v.listing_id = l.id),
      'orders', (select coalesce(jsonb_agg(jsonb_build_object('pack', o.pack, 'name', k.name, 'price', o.price, 'status', private.promo_status(o.status, o.ends_at), 'ends_at', o.ends_at, 'reason', o.reason) order by o.id desc), '[]')
        from promo_orders o join promo_packs k on k.key = o.pack where o.listing_id = l.id and (o.status not in ('done','cancelled') or o.handled_at > now() - interval '7 days')))
    from listings l join listing_private x on x.listing_id = l.id where l.owner = me order by l.created_at desc;
end $$;
create or replace function public.quick_update(p_id bigint, p_price int, p_places int) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user();
begin
  update listings set price = p_price, places_free = case when gender = 'o' then places_total else p_places end where id = p_id and owner = me;
  if not found then raise exception 'not_yours'; end if;
end $$;
create or replace function public.listing_action(p_id bigint, p_action text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); l listings;
begin
  select * into l from listings where id = p_id;
  if l.id is null or (l.owner is distinct from me and not private.is_admin()) then raise exception 'not_yours'; end if;
  if p_action = 'archive' then update listings set status = 'archived' where id = p_id;
  elsif p_action = 'reopen' then
    if l.status <> 'archived' then raise exception 'bad_state'; end if;
    if not private.is_admin() and (select count(*) from listings where owner = l.owner and status in ('pending','active')) >= 3 then raise exception 'listing_limit'; end if;
    update listings set status = case when verified_at is null then 'pending' else 'active' end, expires_at = case when verified_at is null then null else now() + interval '30 days' end where id = p_id;
  elsif p_action = 'renew' then
    if l.status <> 'active' or l.expires_at > now() + interval '7 days' then raise exception 'bad_state'; end if;
    update listings set expires_at = now() + interval '30 days' where id = p_id;
  elsif p_action = 'delete' and l.owner = me then delete from listings where id = p_id;   -- birovnikini admin faqat admin_delete_listing orqali (jurnal, xabar)
  else raise exception 'bad_state';
  end if;
end $$;
create or replace function public.order_promo(p_listing bigint, p_pack text) returns bigint language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); pk promo_packs; nid bigint;
begin
  if (select value from settings where key = 'promo_enabled') is distinct from 'on' then raise exception 'promo_off'; end if;
  if not exists (select 1 from listings where id = p_listing and owner = me and status = 'active' and expires_at > now()) then raise exception 'not_active'; end if;
  select * into pk from promo_packs where key = p_pack;
  if pk.key is null then raise exception 'bad_pack'; end if;
  if exists (select 1 from promo_orders where listing_id = p_listing and pack = p_pack and status in ('new','approved')) then raise exception 'already_ordered'; end if;
  insert into promo_orders(listing_id, user_id, pack, price) values (p_listing, me, p_pack, pk.price) returning id into nid;
  insert into messages(sender, recipient, support, listing_id, body) values (me, null, true, p_listing,
    'Reklama so‘rovi: ' || pk.name || ', ' || replace(to_char(pk.price, 'FM999G999G999'), ',', ' ') || ' so‘m, e’lon №' || p_listing);
  return nid;
end $$;
create or replace function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return jsonb_build_object(
    'users', (select count(*) from profiles), 'users_week', (select count(*) from profiles where created_at > now() - interval '7 days'), 'online', (select count(*) from profiles where last_active > now() - interval '5 minutes'),
    'active', (select count(*) from listings where status = 'active' and expires_at > now() and not demo), 'pending', (select count(*) from listings where status = 'pending'),
    'mates', (select count(*) from mates where active), 'messages_day', (select count(*) from messages where created_at > now() - interval '1 day'),
    'phones_day', (select count(*) from phone_views where created_at > now() - interval '1 day'),
    'reports', (select count(*) from reports where status = 'open'), 'orders', (select count(*) from promo_orders where status = 'new'),
    'income', (select coalesce(sum(price), 0) from promo_orders where paid_at > now() - interval '30 days'));
end $$;
create or replace function public.admin_listings(p_status text default 'pending', p_id bigint default null) returns setof jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return query select to_jsonb(l) || jsonb_build_object('expired', coalesce(l.expires_at <= now(), false), 'is_top', coalesce(l.top_until > now(), false), 'is_vip', coalesce(l.vip_until > now(), false),
      'x_lat', x.lat, 'x_lon', x.lon, 'address', x.address, 'phone', x.phone, 'resp_name', x.resp_name, 'resp_phone', x.resp_phone, 'checks', coalesce(x.checks, '{}'), 'reject_reason', x.reject_reason,
      'handled_name', h.name, 'u_name', p.name, 'u_username', p.username, 'u_phone', p.phone, 'u_telegram', p.telegram, 'u_kind', p.kind, 'u_since', p.created_at,
      'same_phone', (select count(*) from listing_private y join listings yl on yl.id = y.listing_id where (y.phone in (x.phone, x.resp_phone) or y.resp_phone in (x.phone, x.resp_phone)) and yl.id <> l.id and yl.owner is distinct from l.owner),
      'reports', (select count(*) from reports r where r.listing_id = l.id and r.status = 'open'),
      'orders', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'pack', o.pack, 'name', k.name, 'price', o.price, 'status', private.promo_status(o.status, o.ends_at), 'ends_at', o.ends_at) order by o.id desc), '[]') from promo_orders o join promo_packs k on k.key = o.pack where o.listing_id = l.id))
    from listings l left join listing_private x on x.listing_id = l.id left join profiles p on p.id = l.owner left join profiles h on h.id = x.handled_by
    where (p_id is null and case when p_status = 'demo' then l.demo else l.status = p_status and not l.demo end) or l.id = p_id order by l.created_at desc limit 200;
end $$;
create or replace function public.admin_decide(p_id bigint, p_ok boolean, p_checks jsonb default '{}', p_reason text default null, p_walk jsonb default null) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_admin(); l listings; k text;
begin
  select * into l from listings where id = p_id;
  if l.id is null or l.demo then raise exception 'not_found'; end if;
  if p_ok then
    foreach k in array array['call','phone','photos','video','doc','price'] loop
      if coalesce(p_checks->>k, '') <> 'true' then raise exception 'checks_missing'; end if;
    end loop;
    update listings set status = 'active', published_at = coalesce(published_at, now()), verified_at = now(), expires_at = now() + interval '30 days',
      walk = case when p_walk is null then walk else private.clean_walk(p_walk) end where id = p_id;
    update listing_private set checks = p_checks, reject_reason = null, handled_by = me, handled_at = now() where listing_id = p_id;
    perform private.notify(l.owner, 'E’loningiz (№' || p_id || ') tasdiqlandi va saytda ko‘rinmoqda. 30 kun turadi.', p_id);
  else
    if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'need_reason'; end if;
    update listings set status = 'rejected', verified_at = null where id = p_id;
    update listing_private set checks = p_checks, reject_reason = left(btrim(p_reason), 300), handled_by = me, handled_at = now() where listing_id = p_id;
    perform private.notify(l.owner, 'E’loningiz (№' || p_id || ') qabul qilinmadi. Sabab: ' || left(btrim(p_reason), 300) || '. Tuzatib, qayta yuborishingiz mumkin.', p_id);
  end if;
end $$;
create or replace function public.admin_orders() returns setof jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return query select to_jsonb(o) || jsonb_build_object('status', private.promo_status(o.status, o.ends_at), 'pack_name', k.name, 'street', l.street, 'l_status', l.status, 'l_price', l.price, 'photos', l.photos, 'views', l.views,
      'u_name', p.name, 'u_username', p.username, 'u_phone', p.phone, 'handled_name', h.name)
    from promo_orders o join promo_packs k on k.key = o.pack join listings l on l.id = o.listing_id join profiles p on p.id = o.user_id left join profiles h on h.id = o.handled_by
    order by o.id desc limit 500;
end $$;
create or replace function public.admin_promo_status(p_id bigint, p_to text, p_reason text default null) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_admin(); o promo_orders; k promo_packs; l listings; cur text; gap interval; base timestamptz; msg text;
begin
  select * into o from promo_orders where id = p_id for update;
  if o.id is null then raise exception 'not_found'; end if;
  select * into k from promo_packs where key = o.pack; select * into l from listings where id = o.listing_id;
  cur := private.promo_status(o.status, o.ends_at);
  if not ((p_to = 'approved' and cur = 'new') or (p_to = 'active' and cur in ('approved','paused')) or (p_to = 'paused' and cur = 'active')
       or (p_to = 'done' and cur in ('active','paused')) or (p_to = 'cancelled' and cur in ('new','approved'))) then raise exception 'bad_state'; end if;
  msg := '“' || k.name || '” reklamasi, e’lon №' || o.listing_id || ': ';
  if p_to = 'active' then
    if l.status <> 'active' or l.expires_at <= now() then raise exception 'not_active'; end if;
    if cur = 'paused' then   -- to'xtab turgan vaqt qaytariladi
      gap := now() - o.paused_at;
      update promo_orders set status = 'active', paused_at = null, top_until = top_until + gap, vip_until = vip_until + gap, raise_from = raise_from + gap, ends_at = ends_at + gap where id = p_id;
      msg := msg || 'yana yoqildi.';
    else
      update promo_orders set status = 'active', starts_at = now(), paid_at = case when price > 0 then now() end,
        top_until = case when k.top_days > 0 then greatest(now(), coalesce(l.top_until, now())) + make_interval(days => k.top_days) end,
        vip_until = case when k.vip_days > 0 then greatest(now(), coalesce(l.vip_until, now())) + make_interval(days => k.vip_days) end,
        raise_from = case when k.raises > 0 then now() end where id = p_id;
      update promo_orders set ends_at = greatest(top_until, vip_until, raise_from + make_interval(hours => k.raises * k.raise_every_h)) where id = p_id;
      msg := msg || 'saytda yoqildi.';
    end if;
    select ends_at into base from promo_orders where id = p_id;
    update listings set expires_at = greatest(expires_at, base) where id = o.listing_id;
  elsif p_to = 'paused' then update promo_orders set status = 'paused', paused_at = now() where id = p_id; msg := msg || 'vaqtincha to‘xtatildi. Qolgan muddati saqlanadi.';
  elsif p_to = 'approved' then update promo_orders set status = 'approved' where id = p_id;
    msg := msg || 'arizangiz tasdiqlandi. To‘lovdan keyin saytda yoqamiz, narxi ' || replace(to_char(o.price, 'FM999G999G999'), ',', ' ') || ' so‘m.';
  elsif p_to = 'done' then update promo_orders set status = 'done', ends_at = now() where id = p_id; msg := msg || 'yakunlandi.';
  else update promo_orders set status = 'cancelled' where id = p_id;
    msg := msg || 'ariza rad etildi.' || case when char_length(btrim(coalesce(p_reason, ''))) > 0 then ' Sabab: ' || left(btrim(p_reason), 300) else '' end;
  end if;
  update promo_orders set handled_by = me, handled_at = now(), reason = case when p_to = 'cancelled' then nullif(left(btrim(coalesce(p_reason, '')), 300), '') else reason end where id = p_id;
  perform private.sync_promo(o.listing_id);
  perform private.notify(o.user_id, msg, o.listing_id);
  perform private.log('Reklama: ' || p_to, '“' || k.name || '”, e’lon №' || o.listing_id);
end $$;
create or replace function public.admin_promo_grant(p_listing bigint, p_pack text, p_paid boolean default false) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_admin(); l listings; k promo_packs; nid bigint;
begin
  select * into l from listings where id = p_listing; select * into k from promo_packs where key = p_pack;
  if l.id is null or k.key is null then raise exception 'not_found'; end if;
  if l.demo then raise exception 'demo_listing'; end if;
  if exists (select 1 from promo_orders where listing_id = p_listing and pack = p_pack and status in ('new','approved')) then raise exception 'already_ordered'; end if;
  insert into promo_orders(listing_id, user_id, pack, price, status) values (p_listing, l.owner, p_pack, case when p_paid then k.price else 0 end, 'approved') returning id into nid;
  perform public.admin_promo_status(nid, 'active');
end $$;
create or replace function public.admin_delete_listing(p_id bigint, p_reason text default null) returns text[] language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_admin(); l listings; r text := left(btrim(coalesce(p_reason, '')), 300);
begin
  select * into l from listings where id = p_id;
  if l.id is null then raise exception 'not_found'; end if;
  if l.owner is distinct from me and private.role() <> 'boss' and exists (select 1 from profiles where id = l.owner and role = 'boss') then raise exception 'boss_only'; end if;
  delete from listings where id = p_id;
  perform private.notify(l.owner, 'E’loningiz (№' || p_id || ', ' || l.street || ') admin tomonidan o‘chirildi.' || case when r <> '' then ' Sabab: ' || r else '' end);
  perform private.log('E’lon o‘chirildi', '№' || p_id || ', ' || l.street || case when l.demo then ' (namuna)' else ', ' || l.owner_name end || case when r <> '' then '. Sabab: ' || r else '' end);
  return l.photos;
end $$;
create or replace function public.admin_actions() returns table(staff_name text, action text, detail text, created_at timestamptz) language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return query select p.name, a.action, a.detail, a.created_at from admin_log a left join profiles p on p.id = a.staff order by a.id desc limit 200;
end $$;

-- 04_grants.sql: funksiyalarga ruxsatlar. HAR YANGI funksiyadan keyin shu faylni to'ldirib qayta ishga tushiring.
-- Postgres yangi funksiyani hammaga (PUBLIC) ochib qo'yadi, shuning uchun avval hammasi yopiladi, keyin keragi ochiladi.
alter default privileges revoke execute on functions from public;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

-- RLS qoidalari va ko'rinish ishlatadigan yordamchilar
grant execute on function private.role(), private.is_admin(), private.is_staff(), private.demo_on(),
  private.last_raise(timestamptz, smallint, smallint), private.photo_quota_ok() to anon, authenticated;

-- hamma (kirmagan ham)
grant execute on function public.view_listing(bigint) to anon, authenticated;

-- kirgan foydalanuvchi (rol tekshiruvi har funksiyaning ichida)
grant execute on function public.me(), public.update_profile(jsonb), public.delete_my_account(), public.save_listing(jsonb, bigint), public.my_listings(),
  public.quick_update(bigint, int, int), public.listing_action(bigint, text), public.reveal_phone(bigint), public.save_mate(jsonb), public.set_mate_active(boolean),
  public.list_mates(), public.order_promo(bigint, text), public.send_message(uuid, text, boolean, bigint), public.my_threads(), public.get_thread(text, uuid, bigint),
  public.set_user_block(uuid, boolean), public.send_report(text, text, text, bigint, uuid, uuid), public.staff_conversations(text), public.staff_conversation(uuid, uuid),
  public.admin_stats(), public.admin_users(text, int, int), public.admin_user(uuid), public.admin_set_role(uuid, text), public.admin_set_gender(uuid, text), public.admin_set_blocked(uuid, boolean),
  public.admin_set_password(uuid, text), public.admin_delete_user(uuid), public.admin_delete_message(bigint), public.admin_listings(text, bigint),
  public.admin_decide(bigint, boolean, jsonb, text, jsonb), public.admin_set_walk(bigint, jsonb), public.admin_orders(), public.admin_promo_status(bigint, text, text), public.admin_promo_grant(bigint, text, boolean),
  public.admin_delete_listing(bigint, text), public.admin_actions(), public.admin_reports(),
  public.admin_report_done(bigint), public.admin_chat_log(), public.admin_set_setting(text, text) to authenticated;

-- faqat server (Edge Function)
grant execute on function public.signup_begin(text, jsonb), public.signup_cancel(text) to service_role;
