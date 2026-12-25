-- 02_functions.sql: ro'yxatdan o'tish, profil, e'lonlar, telefon ko'rsatish, xonadosh anketasi, reklama so'rovi.
-- Hamma funksiya security definer: ichida kim chaqirayotgani tekshiriladi.

-- ---------- umumiy ----------
create or replace function private.need_user() returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'not_signed_in'; end if;
  if exists (select 1 from profiles where id = auth.uid() and blocked) then raise exception 'blocked'; end if;
  return auth.uid();
end $$;
create or replace function private.need_admin() returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() then raise exception 'not_admin'; end if;
  return auth.uid();
end $$;
create or replace function private.clean_walk(p jsonb) returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select coalesce((select jsonb_object_agg(k, v::int) from jsonb_each_text(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) e(k, v)
    where k ~ '^[a-z0-9_]{2,16}$' and v ~ '^[0-9]{1,3}$'), '{}'::jsonb) $$;
-- admindan foydalanuvchiga xabar (yordam suhbatiga tushadi)
create or replace function private.notify(p_to uuid, p_body text, p_listing bigint default null) returns void language sql security definer set search_path = public, pg_temp as $$
  insert into messages(sender, recipient, support, listing_id, body) select auth.uid(), p_to, true, p_listing, left(p_body, 2000) where p_to is not null and p_to <> auth.uid() $$;

-- ---------- ro'yxatdan o'tish (faqat Edge Function, service_role) ----------
create or replace function public.signup_begin(p_ip text, p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare u text := lower(btrim(coalesce(p->>'username', '')));
begin
  delete from private.signup_log where created_at < now() - interval '1 day';
  delete from private.signup_tickets where created_at < now() - interval '10 minutes';
  if (select count(*) from private.signup_log where ip_hash = p_ip and created_at > now() - interval '1 hour') >= 20 then raise exception 'signup_rate'; end if;
  if u !~ '^[a-z0-9_]{3,20}$' then raise exception 'bad_username'; end if;
  if u ~ '(admin|moder|support|yordam)' then raise exception 'username_reserved'; end if;
  if char_length(btrim(coalesce(p->>'name', ''))) not between 2 and 40 then raise exception 'bad_name'; end if;
  if coalesce(p->>'phone', '') !~ '^\+998[0-9]{9}$' then raise exception 'bad_phone'; end if;
  if coalesce(p->>'gender', '') not in ('q', 'y') then raise exception 'bad_gender'; end if;
  if coalesce(p->>'agree', '') <> 'true' then raise exception 'need_agree'; end if;
  if exists (select 1 from profiles where username = u) or exists (select 1 from private.signup_tickets where username = u) then raise exception 'username_taken'; end if;
  insert into private.signup_log(ip_hash) values (p_ip);
  insert into private.signup_tickets(username, data) values (u, p);
end $$;
create or replace function public.signup_cancel(p_username text) returns void language sql security definer set search_path = public, pg_temp as $$
  delete from private.signup_tickets where username = lower(btrim(p_username)) $$;

create or replace function private.handle_new_user() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare u text := split_part(coalesce(new.email, ''), '@', 1); t jsonb;
begin
  delete from private.signup_tickets where username = u and created_at > now() - interval '10 minutes' returning data into t;
  if t is null or new.email <> u || '@ijara.invalid' then raise exception 'signup_only_via_site'; end if;
  insert into profiles(id, username, name, phone, gender, kind, university)
  values (new.id, u, btrim(t->>'name'), t->>'phone', t->>'gender', case when t->>'kind' = 'owner' then 'owner' else 'student' end, nullif(left(btrim(coalesce(t->>'university', '')), 40), ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

-- ---------- profil ----------
create or replace function public.me() returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if auth.uid() is null then return null; end if;
  update profiles set last_active = now() where id = auth.uid() and last_active < now() - interval '1 minute';
  select to_jsonb(p) || jsonb_build_object(
    'unread', (select count(*) from messages m where not p.blocked and ((m.recipient = p.id and m.read_at is null)
        or (p.role in ('admin','boss') and m.support and m.recipient is null and m.sender <> p.id and m.read_at is null))),
    'todo', case when p.role in ('admin','boss') and not p.blocked then
        (select count(*) from listings where status = 'pending') + (select count(*) from reports where status = 'open') + (select count(*) from promo_orders where status = 'new') else 0 end,
    'has_mate', exists(select 1 from mates where user_id = p.id))
  into r from profiles p where p.id = auth.uid();
  return r;
end $$;

create or replace function public.update_profile(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); tg text := btrim(coalesce(p->>'telegram', ''));
begin
  if char_length(btrim(coalesce(p->>'name', ''))) not between 2 and 40 then raise exception 'bad_name'; end if;
  if coalesce(p->>'phone', '') !~ '^\+998[0-9]{9}$' then raise exception 'bad_phone'; end if;
  tg := regexp_replace(tg, '^(https?://)?(t\.me/|@)', '');
  if tg <> '' and tg !~ '^[A-Za-z0-9_]{4,32}$' then raise exception 'bad_telegram'; end if;
  update profiles set name = btrim(p->>'name'), phone = p->>'phone', telegram = nullif(tg, ''),
    kind = case when p->>'kind' = 'owner' then 'owner' else 'student' end,
    university = nullif(left(btrim(coalesce(p->>'university', '')), 40), '') where id = me;
end $$;

create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from profiles where id = auth.uid() and role = 'boss') then raise exception 'boss_cannot_leave'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- e'lonlar ----------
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

-- muddati o'tgan faol reklama "yakunlangan" deb ko'rsatiladi
create or replace function private.promo_status(s text, e timestamptz) returns text language sql stable set search_path = public, pg_temp as $$ select case when s = 'active' and e <= now() then 'done' else s end $$;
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

create or replace function public.view_listing(p_id bigint) returns void language sql security definer set search_path = public, pg_temp as $$
  update listings set views = views + 1 where id = p_id and status = 'active' and owner is distinct from auth.uid() $$;

-- egasining raqami: faqat kirgan foydalanuvchiga, kuniga 15 ta yangi e'longacha, har biri yozib boriladi
create or replace function public.reveal_phone(p_id bigint) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); l listings; ph text;
begin
  select * into l from listings where id = p_id;
  if l.id is null or (l.owner is distinct from me and not private.is_admin() and not (l.status = 'active' and l.expires_at > now())) then raise exception 'not_found'; end if;
  if l.demo then raise exception 'demo_listing'; end if;
  select phone into ph from listing_private where listing_id = p_id;
  if l.owner is distinct from me and not private.is_admin() and not exists (select 1 from phone_views where user_id = me and listing_id = p_id) then
    if (select count(*) from phone_views where user_id = me and created_at > now() - interval '1 day') >= 15 then raise exception 'phone_limit'; end if;
    insert into phone_views(user_id, listing_id) values (me, p_id) on conflict do nothing;
  end if;
  return jsonb_build_object('phone', ph, 'name', l.owner_name);
end $$;

-- ---------- xonadosh anketasi ----------
create or replace function public.save_mate(p jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); ds text[];
begin
  select coalesce(array_agg(distinct x), '{}') into ds from jsonb_array_elements_text(coalesce(p->'districts', '[]')) x where x in ('mu','yu');
  insert into mates as m(user_id, active, age, university, course, has_home, budget, districts, station, move_in, months, sleep, clean, smoke, guests, food, social, must, about, updated_at)
  values (me, true, (p->>'age')::int, btrim(p->>'university'), (p->>'course')::int, coalesce((p->>'has_home')::boolean, false), (p->>'budget')::int, ds, left(coalesce(p->>'station', ''), 40),
    nullif(p->>'move_in', '')::date, coalesce((p->>'months')::int, 6), p->>'sleep', p->>'clean', p->>'smoke', p->>'guests', p->>'food', p->>'social',
    left(btrim(coalesce(p->>'must', '')), 120), left(btrim(coalesce(p->>'about', '')), 300), now())
  on conflict (user_id) do update set active = true, age = excluded.age, university = excluded.university, course = excluded.course, has_home = excluded.has_home, budget = excluded.budget,
    districts = excluded.districts, station = excluded.station, move_in = excluded.move_in, months = excluded.months, sleep = excluded.sleep, clean = excluded.clean, smoke = excluded.smoke,
    guests = excluded.guests, food = excluded.food, social = excluded.social, must = excluded.must, about = excluded.about, updated_at = now();
end $$;
create or replace function public.set_mate_active(p_on boolean) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin update mates set active = p_on, updated_at = now() where user_id = private.need_user(); end $$;
-- o'z anketam + bir xil jinsdagi boshqa faol anketalar (o'z anketasi borlarga)
create or replace function public.list_mates() returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); g text; mine jsonb; n int;
begin
  select gender into g from profiles where id = me;
  select to_jsonb(m) - 'user_id' into mine from mates m where user_id = me;
  select count(*) into n from mates m join profiles p on p.id = m.user_id where m.active and not p.blocked and p.gender = g and m.user_id <> me and m.updated_at > now() - interval '60 days';
  return jsonb_build_object('mine', mine, 'count', n, 'list', case when mine is null then '[]'::jsonb else
    (select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object('name', p.name, 'last_active', p.last_active) order by m.updated_at desc), '[]')
     from (select * from mates where active and user_id <> me and updated_at > now() - interval '60 days' order by updated_at desc limit 300) m
     join profiles p on p.id = m.user_id where not p.blocked and p.gender = g
       and not exists (select 1 from user_blocks b where (b.blocker = me and b.target = p.id) or (b.blocker = p.id and b.target = me))) end);
end $$;

-- ---------- reklama so'rovi (to'lov hozircha admin orqali) ----------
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

grant execute on function public.me(), public.update_profile(jsonb), public.delete_my_account(), public.save_listing(jsonb, bigint), public.my_listings(),
  public.quick_update(bigint, int, int), public.listing_action(bigint, text), public.reveal_phone(bigint), public.save_mate(jsonb), public.set_mate_active(boolean),
  public.list_mates(), public.order_promo(bigint, text) to authenticated;
grant execute on function public.view_listing(bigint) to anon, authenticated;
grant execute on function public.signup_begin(text, jsonb), public.signup_cancel(text) to service_role;
