// Ro'yxatdan o'tish. Email/SMS yo'q, shuning uchun hisobni server ochadi (login@ijara.invalid).
// Tekshiruv va cheklov (bir IP dan soatiga 20 ta) bazadagi signup_begin() ichida.
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function hash(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ijara:" + s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });
  let p: Record<string, unknown>;
  try { p = await req.json(); } catch { return reply(400, { error: "bad_request" }); }
  const username = String(p.username ?? "").trim().toLowerCase();
  const password = String(p.password ?? "");
  if (password.length < 8 || password.length > 72) return reply(400, { error: "password_short" });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const data = {
    username, name: String(p.name ?? ""), phone: String(p.phone ?? ""), gender: String(p.gender ?? ""),
    kind: String(p.kind ?? "student"), university: String(p.university ?? ""), agree: p.agree === true ? "true" : "",
  };
  const b = await db.rpc("signup_begin", { p_ip: await hash(ip), p: data });
  if (b.error) {
    const known = /^(signup_rate|bad_username|username_reserved|bad_name|bad_phone|bad_gender|need_agree|username_taken)$/;
    const m = b.error.message;
    if (!known.test(m)) console.error("signup_begin", m);
    return reply(400, { error: known.test(m) ? m : "server" });
  }
  const c = await db.auth.admin.createUser({ email: `${username}@ijara.invalid`, password, email_confirm: true });
  if (c.error) {
    console.error("createUser", c.error.message);
    await db.rpc("signup_cancel", { p_username: username });
    return reply(400, { error: /already/i.test(c.error.message) ? "username_taken" : "server" });
  }
  return reply(200, { ok: true });
});
