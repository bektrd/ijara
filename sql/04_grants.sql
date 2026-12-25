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
