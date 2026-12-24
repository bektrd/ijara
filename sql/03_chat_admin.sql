-- 03_chat_admin.sql: xabarlar, shikoyatlar, moderator va admin funksiyalari.
-- Rollar: user < moderator (suhbatlarni FAQAT o'qiydi, adminga bildiradi) < admin < boss (bosh admin).

-- ---------- xabarlar ----------
create or replace function private.can_contact(me uuid, oth uuid, p_listing bigint) returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from profiles where id = oth and not blocked) and me <> oth
    and not exists (select 1 from user_blocks where (blocker = me and target = oth) or (blocker = oth and target = me))
    and (exists (select 1 from messages m where not m.support and ((m.sender = me and m.recipient = oth) or (m.sender = oth and m.recipient = me)))
      or exists (select 1 from listings l where l.id = p_listing and l.owner = oth and l.status = 'active' and l.expires_at > now())
      or exists (select 1 from mates a join mates b on b.user_id = oth and b.active join profiles pa on pa.id = me join profiles pb on pb.id = oth
                 where a.user_id = me and a.active and pa.gender = pb.gender)) $$;

create or replace function public.send_message(p_to uuid, p_body text, p_support boolean default false, p_listing bigint default null) returns bigint language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); b text := btrim(coalesce(p_body, '')); nid bigint;
begin
  if b = '' then raise exception 'msg_empty'; end if;
  if char_length(b) > 2000 then raise exception 'msg_long'; end if;
  if (select count(*) from messages where sender = me and created_at > now() - interval '1 minute') >= 15 then raise exception 'msg_rate'; end if;
  if p_support then
    if p_to is not null then
      perform private.need_admin();
      if not exists (select 1 from profiles where id = p_to) or p_to = me then raise exception 'user_not_found'; end if;
    end if;
  else
    if p_to is null or not private.can_contact(me, p_to, p_listing) then raise exception 'no_contact'; end if;
    if not exists (select 1 from messages where not support and ((sender = me and recipient = p_to) or (sender = p_to and recipient = me)))
       and (select count(distinct recipient) from messages where sender = me and not support and created_at > now() - interval '1 day') >= 20 then raise exception 'contact_limit'; end if;
  end if;
  insert into messages(sender, recipient, support, listing_id, body)
  values (me, p_to, p_support, (select id from listings where id = p_listing), b) returning id into nid;
  return nid;
end $$;

create or replace function public.my_threads() returns table(kind text, other uuid, name text, role text, last_body text, last_at timestamptz, last_mine boolean, unread bigint, listing_id bigint)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare me uuid := private.need_user(); adm boolean := private.is_admin();
begin
  return query
  with x as (
    select 'dm'::text k, case when m.sender = me then m.recipient else m.sender end oth, m.body, m.created_at, m.sender = me mine, (m.recipient = me and m.read_at is null) un, m.listing_id
      from messages m where not m.support and (m.sender = me or m.recipient = me)
    union all
    select 'support', null, m.body, m.created_at, m.sender = me, (m.recipient = me and m.read_at is null), m.listing_id
      from messages m where m.support and ((m.recipient is null and m.sender = me) or m.recipient = me)
    union all
    select 'inbox', coalesce(m.recipient, m.sender), m.body, m.created_at, m.recipient is not null, (m.recipient is null and m.read_at is null), m.listing_id
      from messages m where adm and m.support and coalesce(m.recipient, m.sender) <> me
  )
  select x.k, x.oth, p.name, p.role, (array_agg(x.body order by x.created_at desc))[1], max(x.created_at), (array_agg(x.mine order by x.created_at desc))[1],
    count(*) filter (where x.un), (array_agg(x.listing_id order by x.created_at desc) filter (where x.listing_id is not null))[1]
  from x left join profiles p on p.id = x.oth group by x.k, x.oth, p.name, p.role order by max(x.created_at) desc limit 300;
end $$;

-- p_kind: 'dm' | 'support' (o'z yordam suhbatim) | 'inbox' (admin: foydalanuvchining yordam suhbati)
create or replace function public.get_thread(p_kind text, p_other uuid default null, p_listing bigint default null) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user(); peer jsonb; msgs jsonb; ok boolean := true;
begin
  if p_kind = 'dm' then
    update messages set read_at = now() where not support and recipient = me and sender = p_other and read_at is null;
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'mine', m.sender = me, 'body', m.body, 'at', m.created_at, 'read', m.read_at is not null, 'listing_id', m.listing_id) order by m.id), '[]') into msgs
      from (select * from messages where not support and ((sender = me and recipient = p_other) or (sender = p_other and recipient = me)) order by id desc limit 300) m;
    ok := private.can_contact(me, p_other, p_listing);
    if not ok and jsonb_array_length(msgs) = 0 then raise exception 'no_contact'; end if;
    select jsonb_build_object('id', id, 'name', name, 'kind', kind, 'blocked_by_me', exists(select 1 from user_blocks where blocker = me and target = p_other)) into peer from profiles where id = p_other;
  elsif p_kind = 'support' then
    update messages set read_at = now() where support and recipient = me and read_at is null;
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'mine', m.sender = me, 'body', m.body, 'at', m.created_at, 'read', m.read_at is not null, 'listing_id', m.listing_id) order by m.id), '[]') into msgs
      from (select * from messages where support and ((recipient is null and sender = me) or recipient = me) order by id desc limit 300) m;
  elsif p_kind = 'inbox' then
    perform private.need_admin();
    update messages set read_at = now() where support and recipient is null and sender = p_other and read_at is null;
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'mine', m.recipient is not null, 'by', case when m.recipient is not null then s.name end, 'body', m.body, 'at', m.created_at, 'read', m.read_at is not null, 'listing_id', m.listing_id) order by m.id), '[]') into msgs
      from (select * from messages where support and ((recipient is null and sender = p_other) or recipient = p_other) order by id desc limit 300) m join profiles s on s.id = m.sender;
    select jsonb_build_object('id', id, 'name', name, 'kind', kind, 'username', username, 'phone', phone) into peer from profiles where id = p_other;
    if peer is null then raise exception 'user_not_found'; end if;
  else raise exception 'bad_kind';
  end if;
  return jsonb_build_object('peer', peer, 'messages', msgs, 'can_send', ok);
end $$;

create or replace function public.set_user_block(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user();
begin
  if p_on then insert into user_blocks(blocker, target) select me, id from profiles where id = p_id and id <> me on conflict do nothing;
  else delete from user_blocks where blocker = me and target = p_id; end if;
end $$;

create or replace function public.send_report(p_kind text, p_reason text, p_note text default '', p_listing bigint default null, p_a uuid default null, p_b uuid default null) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_user();
begin
  if (select count(*) from reports where reporter = me and created_at > now() - interval '1 day') >= (case when private.is_staff() then 200 else 10 end) then raise exception 'report_limit'; end if;
  if p_kind = 'listing' and not exists (select 1 from listings where id = p_listing) then raise exception 'not_found'; end if;
  if p_kind = 'user' and (p_a is null or p_a = me) then raise exception 'not_found'; end if;
  if p_kind = 'chat' and not private.is_staff() then raise exception 'not_staff'; end if;
  insert into reports(reporter, kind, listing_id, user_a, user_b, reason, note)
  values (me, p_kind, case when p_kind = 'listing' then p_listing end, case when p_kind <> 'listing' then p_a end, case when p_kind = 'chat' then p_b end, btrim(p_reason), left(btrim(coalesce(p_note, '')), 500));
end $$;

-- ---------- moderator va admin: suhbatlar ----------
create or replace function public.staff_conversations(p_q text default null) returns table(kind text, a_id uuid, a_name text, a_username text, b_id uuid, b_name text, b_username text, n bigint, last_body text, last_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare q text := lower(btrim(coalesce(p_q, '')));
begin
  if not private.is_staff() then raise exception 'not_staff'; end if;
  return query
  with c as (select case when m.support then 'support' else 'dm' end k, case when m.support then coalesce(m.recipient, m.sender) else least(m.sender, m.recipient) end a,
      case when m.support then null else greatest(m.sender, m.recipient) end b, m.body, m.created_at from messages m)
  select c.k, c.a, pa.name, pa.username, c.b, pb.name, pb.username, count(*), (array_agg(c.body order by c.created_at desc))[1], max(c.created_at)
  from c left join profiles pa on pa.id = c.a left join profiles pb on pb.id = c.b
  where q = '' or position(q in lower(concat_ws(' ', pa.name, pa.username, pb.name, pb.username))) > 0
  group by c.k, c.a, pa.name, pa.username, c.b, pb.name, pb.username order by max(c.created_at) desc limit 300;
end $$;
-- suhbatni o'qish; har ochilish chat_log ga yoziladi, "o'qildi" belgisi o'zgarmaydi
create or replace function public.staff_conversation(p_a uuid, p_b uuid default null) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_staff() then raise exception 'not_staff'; end if;
  if not exists (select 1 from chat_log where staff = auth.uid() and a = p_a and b is not distinct from p_b and opened_at > now() - interval '10 minutes') then
    insert into chat_log(staff, a, b) select auth.uid(), p_a, p_b where exists (select 1 from profiles where id = p_a);
  end if;
  return jsonb_build_object(
    'a', (select jsonb_build_object('id', id, 'name', name, 'username', username) from profiles where id = p_a),
    'b', (select jsonb_build_object('id', id, 'name', name, 'username', username) from profiles where id = p_b),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'sender', m.sender, 'name', p.name, 'left', m.sender = p_a, 'body', m.body, 'at', m.created_at, 'read', m.read_at is not null, 'listing_id', m.listing_id) order by m.id), '[]')
      from (select * from messages where (p_b is null and support and ((recipient is null and sender = p_a) or recipient = p_a))
        or (p_b is not null and not support and ((sender = p_a and recipient = p_b) or (sender = p_b and recipient = p_a))) order by id desc limit 1000) m join profiles p on p.id = m.sender));
end $$;

-- ---------- admin ----------
create or replace function private.can_manage(p_id uuid) returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r text; mine text := private.role();
begin
  perform private.need_admin();
  if p_id = auth.uid() then raise exception 'not_self'; end if;
  select role into r from profiles where id = p_id;
  if r is null then raise exception 'user_not_found'; end if;
  if r = 'boss' or (r = 'admin' and mine <> 'boss') then raise exception 'boss_only'; end if;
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
    'income', (select coalesce(sum(price), 0) from promo_orders where status = 'active' and handled_at > now() - interval '30 days'));
end $$;

create or replace function public.admin_users(p_q text default null, p_limit int default 50, p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare q text := lower(btrim(coalesce(p_q, '')));
begin
  perform private.need_admin();
  return jsonb_build_object('total', (select count(*) from profiles p where q = '' or position(q in lower(concat_ws(' ', p.name, p.username, p.phone, p.telegram))) > 0),
    'list', (select coalesce(jsonb_agg(to_jsonb(u) order by u.created_at desc), '[]') from (
      select p.*, (select count(*) from listings l where l.owner = p.id) listings, (select count(*) from messages m where m.sender = p.id) messages
      from profiles p where q = '' or position(q in lower(concat_ws(' ', p.name, p.username, p.phone, p.telegram))) > 0
      order by p.created_at desc limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0)) u));
end $$;

create or replace function public.admin_user(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return (select jsonb_build_object('profile', to_jsonb(p), 'mate', (select to_jsonb(m) from mates m where m.user_id = p.id),
    'listings', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'street', l.street, 'price', l.price, 'status', l.status, 'photos', l.photos) order by l.id desc), '[]') from listings l where l.owner = p.id),
    'phones', (select count(*) from phone_views v where v.user_id = p.id), 'reports', (select count(*) from reports r where r.user_a = p.id or r.user_b = p.id),
    'chats', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'n', c.n, 'last_at', c.la) order by c.la desc), '[]')
      from (select case when m.sender = p.id then m.recipient else m.sender end oth, count(*) n, max(m.created_at) la from messages m where not m.support and (m.sender = p.id or m.recipient = p.id) group by 1) c join profiles o on o.id = c.oth))
    from profiles p where p.id = p_id);
end $$;

create or replace function public.admin_set_role(p_id uuid, p_role text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.can_manage(p_id);
  if p_role not in ('user','moderator','admin') then raise exception 'bad_role'; end if;
  if p_role = 'admin' and private.role() <> 'boss' then raise exception 'boss_only'; end if;
  update profiles set role = p_role where id = p_id;
end $$;
create or replace function public.admin_set_gender(p_id uuid, p_gender text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin perform private.can_manage(p_id); update profiles set gender = p_gender where id = p_id; end $$;
create or replace function public.admin_set_blocked(p_id uuid, p_blocked boolean) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.can_manage(p_id);
  update profiles set blocked = p_blocked where id = p_id;
  update auth.users set banned_until = case when p_blocked then 'infinity'::timestamptz else null end where id = p_id;
  if p_blocked then
    update listings set status = 'archived' where owner = p_id and status in ('active','pending');
    update mates set active = false where user_id = p_id;
    delete from auth.sessions where user_id = p_id;
  end if;
end $$;
create or replace function public.admin_set_password(p_id uuid, p_password text) returns void language plpgsql security definer set search_path = public, extensions, pg_temp as $$
begin
  perform private.can_manage(p_id);
  if char_length(coalesce(p_password, '')) < 8 then raise exception 'password_short'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = p_id;
  delete from auth.sessions where user_id = p_id;
end $$;
create or replace function public.admin_delete_user(p_id uuid) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin perform private.can_manage(p_id); delete from auth.users where id = p_id; end $$;
create or replace function public.admin_delete_message(p_id bigint) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin perform private.need_admin(); delete from messages where id = p_id; end $$;

create or replace function public.admin_listings(p_status text default 'pending', p_id bigint default null) returns setof jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return query select to_jsonb(l) || jsonb_build_object('expired', coalesce(l.expires_at <= now(), false), 'is_top', coalesce(l.top_until > now(), false), 'is_vip', coalesce(l.vip_until > now(), false),
      'x_lat', x.lat, 'x_lon', x.lon, 'address', x.address, 'phone', x.phone, 'checks', coalesce(x.checks, '{}'), 'reject_reason', x.reject_reason,
      'handled_name', h.name, 'u_name', p.name, 'u_username', p.username, 'u_phone', p.phone, 'u_telegram', p.telegram, 'u_kind', p.kind, 'u_since', p.created_at,
      'same_phone', (select count(*) from listing_private y join listings yl on yl.id = y.listing_id where y.phone = x.phone and yl.id <> l.id and yl.owner is distinct from l.owner),
      'reports', (select count(*) from reports r where r.listing_id = l.id and r.status = 'open'))
    from listings l left join listing_private x on x.listing_id = l.id left join profiles p on p.id = l.owner left join profiles h on h.id = x.handled_by
    where (p_id is null and l.status = p_status and not l.demo) or l.id = p_id order by l.created_at desc limit 200;
end $$;

-- tasdiqlash: beshala tekshiruv belgilanmasa, baza ham ruxsat bermaydi
create or replace function public.admin_decide(p_id bigint, p_ok boolean, p_checks jsonb default '{}', p_reason text default null, p_walk jsonb default null) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_admin(); l listings; k text;
begin
  select * into l from listings where id = p_id;
  if l.id is null or l.demo then raise exception 'not_found'; end if;
  if p_ok then
    foreach k in array array['phone','photos','video','doc','price'] loop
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
create or replace function public.admin_set_walk(p_id bigint, p_walk jsonb) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin perform private.need_admin(); update listings set walk = private.clean_walk(p_walk) where id = p_id; end $$;

create or replace function public.admin_orders() returns setof jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return query select to_jsonb(o) || jsonb_build_object('pack_name', k.name, 'street', l.street, 'u_name', p.name, 'u_phone', p.phone)
    from promo_orders o join promo_packs k on k.key = o.pack join listings l on l.id = o.listing_id join profiles p on p.id = o.user_id order by (o.status = 'new') desc, o.id desc limit 200;
end $$;
create or replace function public.admin_order_set(p_id bigint, p_ok boolean) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := private.need_admin(); o promo_orders; k promo_packs;
begin
  select * into o from promo_orders where id = p_id and status = 'new' for update;
  if o.id is null then raise exception 'not_found'; end if;
  select * into k from promo_packs where key = o.pack;
  update promo_orders set status = case when p_ok then 'active' else 'cancelled' end, handled_by = me, handled_at = now() where id = p_id;
  if p_ok then
    update listings set top_until = case when k.top_days > 0 then greatest(now(), coalesce(top_until, now())) + make_interval(days => k.top_days) else top_until end,
      vip_until = case when k.vip_days > 0 then greatest(now(), coalesce(vip_until, now())) + make_interval(days => k.vip_days) else vip_until end,
      raise_from = case when k.raises > 0 then now() else raise_from end, raise_count = case when k.raises > 0 then k.raises else raise_count end,
      raise_every_h = case when k.raises > 0 then k.raise_every_h else raise_every_h end,
      expires_at = case when k.top_days > 0 then greatest(expires_at, now() + make_interval(days => k.top_days)) else expires_at end where id = o.listing_id;
    perform private.notify(o.user_id, '“' || k.name || '” reklamasi yoqildi: e’lon №' || o.listing_id || '.', o.listing_id);
  else perform private.notify(o.user_id, '“' || k.name || '” reklama so‘rovi bekor qilindi: e’lon №' || o.listing_id || '.', o.listing_id);
  end if;
end $$;

create or replace function public.admin_reports() returns setof jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return query select to_jsonb(r) || jsonb_build_object('reporter_name', p.name, 'reporter_role', p.role, 'a_name', a.name, 'b_name', b.name, 'street', l.street, 'l_status', l.status)
    from reports r left join profiles p on p.id = r.reporter left join profiles a on a.id = r.user_a left join profiles b on b.id = r.user_b left join listings l on l.id = r.listing_id
    order by (r.status = 'open') desc, r.id desc limit 200;
end $$;
create or replace function public.admin_report_done(p_id bigint) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin perform private.need_admin(); update reports set status = 'done', handled_by = auth.uid(), handled_at = now() where id = p_id; end $$;
create or replace function public.admin_chat_log() returns table(staff_name text, staff_role text, a_name text, b_name text, opened_at timestamptz) language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  return query select s.name, s.role, a.name, b.name, c.opened_at from chat_log c left join profiles s on s.id = c.staff left join profiles a on a.id = c.a left join profiles b on b.id = c.b order by c.id desc limit 200;
end $$;
create or replace function public.admin_set_setting(p_key text, p_value text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform private.need_admin();
  if p_key not in ('show_demo','promo_enabled','support_telegram','announce') then raise exception 'bad_key'; end if;
  if p_key in ('show_demo','promo_enabled') and p_value not in ('on','off') then raise exception 'bad_value'; end if;
  if p_key = 'support_telegram' and p_value !~ '^[A-Za-z0-9_]{0,32}$' then raise exception 'bad_telegram'; end if;
  update settings set value = left(p_value, 200) where key = p_key;
end $$;

grant execute on function public.send_message(uuid, text, boolean, bigint), public.my_threads(), public.get_thread(text, uuid, bigint), public.set_user_block(uuid, boolean),
  public.send_report(text, text, text, bigint, uuid, uuid), public.staff_conversations(text), public.staff_conversation(uuid, uuid), public.admin_stats(), public.admin_users(text, int, int),
  public.admin_user(uuid), public.admin_set_role(uuid, text), public.admin_set_gender(uuid, text), public.admin_set_blocked(uuid, boolean), public.admin_set_password(uuid, text), public.admin_delete_user(uuid),
  public.admin_delete_message(bigint), public.admin_listings(text, bigint), public.admin_decide(bigint, boolean, jsonb, text, jsonb), public.admin_set_walk(bigint, jsonb), public.admin_orders(),
  public.admin_order_set(bigint, boolean), public.admin_reports(), public.admin_report_done(bigint), public.admin_chat_log(), public.admin_set_setting(text, text) to authenticated;
