// core.js: umumiy yordamchilar, baza bilan aloqa, router, oynalar.
'use strict';
const SB = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Bazadan yoki odamdan kelgan har matn HTML ga faqat esc() orqali qo'yiladi
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const som = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' so‘m';
const money = p => p >= 1e6 ? (Math.round(p / 1e4) / 100).toString().replace('.', ',') + ' mln' : Math.round(p / 1e3) + ' ming';
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const pad = n => String(n).padStart(2, '0');
const day = d => { d = new Date(d); return d.getDate() + '-' + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
const hm = d => { d = new Date(d); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const when = d => { const t = new Date(d), n = new Date(); return t.toDateString() === n.toDateString() ? hm(t) : day(t) + ', ' + hm(t); };
const ago = d => { const m = (Date.now() - new Date(d)) / 6e4; return m < 5 ? 'hozir saytda' : m < 60 ? Math.round(m) + ' daqiqa oldin' : m < 1440 ? Math.round(m / 60) + ' soat oldin' : Math.round(m / 1440) + ' kun oldin'; };
const phoneFmt = p => String(p || '').replace(/^\+998(\d\d)(\d{3})(\d\d)(\d\d)$/, '+998 $1 $2 $3 $4');
const phoneNorm = s => { const d = String(s || '').replace(/\D/g, ''); return d.length === 9 ? '+998' + d : d.length === 12 && d.startsWith('998') ? '+' + d : null; };
const photoUrl = p => `${SUPABASE_URL}/storage/v1/object/public/photos/${p}`;
const initial = n => esc((String(n || '?').trim()[0] || '?').toUpperCase());

const I = {
  map: '<path d="M9 4L3 6.500v14L9 18l6 2.500 6-2.500V4l-6 2.500z"/><path d="M9 4v14M15 6.500v14"/>', list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.500 6h.01M3.500 12h.01M3.500 18h.01"/>',
  mate: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6"/><path d="M16 4.800a3.500 3.500 0 0 1 0 6.400M18.500 14.500c1.700.9 2.700 2.700 3 5.500"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.600 3.600-7 8-7s7.400 2.400 8 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M14.500 5L8 12l6.500 7"/>', next: '<path d="M9.500 5l6.500 7-6.500 7"/>',
  heart: '<path d="M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z"/>', share: '<path d="M12 15V4M8 7.500L12 4l4 3.500M5 12v8h14v-8"/>', filter: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', shield: '<path d="M12 3l7.500 3v5.500c0 4.700-3 8-7.500 9.500-4.500-1.500-7.500-4.800-7.500-9.500V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>', phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1.500 1.500 0 0 1-1.500 1.500C10.500 20 4 13.500 3.500 5.500A1.500 1.500 0 0 1 5 4z"/>',
  send: '<path d="M4 12l16-8-5.500 16-3-6.500z"/>', loc: '<circle cx="12" cy="12" r="3"/><path d="M12 2.500V6M12 18v3.500M2.500 12H6M18 12h3.500"/><circle cx="12" cy="12" r="7"/>', flag: '<path d="M5 21V4h13l-2.500 4.500L18 13H5"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', cam: '<path d="M4 8h4l1.500-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.800h.01"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200"/>', minus: '<path d="M5 12h14"/>', walk: '<circle cx="13" cy="4.500" r="1.800"/><path d="M9 21l2.500-6L9 12.500 10.500 8l3 1 2 3 3 1M11.500 15l3 2.500 1 3.500M10.500 8L7.500 10l-.5 3.500"/>'
};
const ic = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;
const mark = s => `<span class="mk ${s.t}" aria-hidden="true">${s.t === 'm' ? 'M' : 'U'}</span>`;

// ---------- xatolar ----------
const ERR = {
  not_signed_in: 'Avval saytga kiring.', blocked: 'Hisobingiz bloklangan. Adminga murojaat qiling.', not_admin: 'Bu bo‘lim faqat adminlar uchun.', not_staff: 'Bu bo‘lim faqat moderator va adminlar uchun.',
  signup_rate: 'Bu tarmoqdan juda ko‘p hisob ochildi. Bir soatdan keyin urinib ko‘ring.', bad_username: 'Login 3-20 belgi: kichik lotin harflari, raqam va _ bo‘lsin.', username_reserved: 'Bu loginni olib bo‘lmaydi, boshqasini tanlang.', username_taken: 'Bu login band. Boshqasini tanlang.',
  bad_name: 'Ism 2-40 belgi bo‘lsin.', bad_phone: 'Telefon raqamini to‘liq yozing: +998 90 123 45 67.', bad_gender: 'Jinsni tanlang.', need_agree: 'Davom etish uchun qoidalarga rozilik kerak.', password_short: 'Parol kamida 8 belgi bo‘lsin.', bad_telegram: 'Telegram nomini @nom ko‘rinishida yozing.',
  need_photos: 'Kamida 3 ta rasm qo‘shing.', many_photos: 'Ko‘pi bilan 10 ta rasm.', bad_photo: 'Rasmlardan biri yuklanmadi, qayta tanlang.', bad_place: 'Uy joyini xaritada Toshkent ichida belgilang.', bad_address: 'To‘liq manzilni yozing.',
  listing_limit: 'Bir hisobda ko‘pi bilan 3 ta faol e’lon bo‘ladi. Ko‘prog‘i kerak bo‘lsa, adminga yozing.', not_yours: 'Bu e’lon sizniki emas.', bad_state: 'Hozir bu amalni bajarib bo‘lmaydi.', not_found: 'Topilmadi yoki o‘chirilgan.', demo_listing: 'Bu namuna e’lon, raqami yo‘q.', phone_limit: 'Bir kunda 15 tagacha raqam ko‘rish mumkin. Ertaga davom eting.',
  msg_empty: 'Xabar bo‘sh.', msg_long: 'Xabar 2000 belgidan oshmasin.', msg_rate: 'Juda tez yozyapsiz, bir daqiqa kuting.', no_contact: 'Bu odamga yozib bo‘lmaydi.', contact_limit: 'Bugun yangi odamlarga yozish chegarasiga yetdingiz (20 ta).', user_not_found: 'Foydalanuvchi topilmadi.', report_limit: 'Bugun shikoyatlar chegarasiga yetdingiz.',
  promo_off: 'Reklama hozircha yopiq.', not_active: 'Reklama faqat tasdiqlangan e’longa ulanadi.', already_ordered: 'Bu paket bo‘yicha so‘rov yuborilgan, admin javobini kuting.', checks_missing: 'Beshala tekshiruvni belgilang.', need_reason: 'Rad etish sababini yozing.', not_self: 'O‘zingizga bu amalni qo‘llab bo‘lmaydi.', boss_only: 'Buni faqat bosh admin qila oladi.', boss_cannot_leave: 'Bosh admin hisobini o‘chirib bo‘lmaydi.', server: 'Serverda xato. Birozdan keyin urinib ko‘ring.'
};
function errText(e) {
  const m = String(e?.message || e || '');
  if (ERR[m]) return ERR[m];
  if (/check constraint|invalid input|out of range|not-null|null value/i.test(m)) return 'Ma’lumotlarni tekshiring: qaysidir maydon noto‘g‘ri yoki bo‘sh.';
  if (/fetch|network|load failed/i.test(m)) return 'Internet bilan aloqa yo‘q. Qayta urinib ko‘ring.';
  if (/invalid login/i.test(m)) return 'Login yoki parol noto‘g‘ri.';
  if (/banned/i.test(m)) return ERR.blocked;
  if (/jwt|session/i.test(m)) return 'Kirish muddati tugagan. Qayta kiring.';
  console.error(e); return 'Xato yuz berdi. Qayta urinib ko‘ring.';
}
async function rpc(name, args) { const { data, error } = await SB.rpc(name, args); if (error) throw error; return data; }

// ---------- oynalar ----------
function toast(text, bad) { const d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.textContent = text; $('#toasts').append(d); setTimeout(() => d.remove(), bad ? 6000 : 3500); }
const fail = e => toast(errText(e), true);
function sheet(html, onOpen) {
  const d = $('#dlg'); d.innerHTML = `<div class="sheet">${html}</div>`;
  if (!d.open) d.showModal();
  d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); };
  onOpen?.(d); return d;
}
$('#dlg').addEventListener('close', () => { const d = $('#dlg'); if (!d.open) d.innerHTML = ''; });
const closeSheet = () => $('#dlg').open && $('#dlg').close();
function ask(title, text, yes = 'Ha', danger = false) {
  return new Promise(res => {
    let ok = false;
    const d = sheet(`<h2>${esc(title)}</h2><p class="mut">${esc(text)}</p><div class="row2"><button class="btn sec" data-close>Bekor qilish</button><button class="btn ${danger ? 'dan' : 'pri'}" id="yes">${esc(yes)}</button></div>`);
    $('#yes', d).onclick = () => { ok = true; d.close(); };
    d.addEventListener('close', () => res(ok), { once: true });
  });
}
// tugma bosilganda ikki marta yuborilmasligi uchun
async function busy(btn, fn) {
  if (btn?.disabled) return; if (btn) { btn.disabled = true; btn.classList.add('wait'); }
  try { return await fn(); } catch (e) { fail(e); } finally { if (btn) { btn.disabled = false; btn.classList.remove('wait'); } }
}

// ---------- kim kirgan ----------
let ME = null, SETTINGS = {};
const isAdmin = () => !!ME && ['admin', 'boss'].includes(ME.role), isStaff = () => isAdmin() || ME?.role === 'moderator';
async function loadMe() {
  const { data: { session } } = await SB.auth.getSession();
  if (!session) { ME = null; return; }
  try { ME = await rpc('me'); if (ME?.blocked) { toast(ERR.blocked, true); await SB.auth.signOut(); ME = null; } } catch (e) { if (/jwt|session/i.test(e.message)) { await SB.auth.signOut(); ME = null; } }
}
async function loadSettings() { const { data } = await SB.from('settings').select('*'); if (data) SETTINGS = Object.fromEntries(data.map(r => [r.key, r.value])); }
const setAfter = () => { try { sessionStorage.setItem('after', location.hash); } catch { } };
const toLogin = () => { setAfter(); location.replace('#/kirish'); };
function needLogin(why) {
  if (ME) return false;
  setAfter();
  sheet(`<h2>Avval kiring</h2><p class="mut">${esc(why || 'Bu amal uchun hisob kerak. Ro‘yxatdan o‘tish bepul, bir daqiqa.')}</p><div class="row2"><a class="btn sec" href="#/kirish" data-close>Kirish</a><a class="btn pri" href="#/royxat" data-close>Ro‘yxatdan o‘tish</a></div>`);
  return true;
}

// ---------- router ----------
const ROUTES = []; let NAV = 0, CLEAN = [];
const route = (re, fn) => ROUTES.push([re, fn]);
const onLeave = f => CLEAN.push(f);                       // sahifadan chiqqanda (taymer, xarita) tozalash
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const view = (html, cls = '') => { const v = $('#view'); v.className = cls; v.innerHTML = html; return v; };
async function render() {
  const n = ++NAV; CLEAN.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } }); closeSheet();
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = h.split('?');
  chrome(path);
  for (const [re, fn] of ROUTES) {
    const m = path.match(re); if (!m) continue;
    try { await fn({ a: m.slice(1).map(x => x && decodeURIComponent(x)), q: new URLSearchParams(qs || ''), live: () => n === NAV }); }
    catch (e) { if (n === NAV) { view(`<div class="page nar"><div class="card empty"><h2>Sahifa ochilmadi</h2><p class="mut">${esc(errText(e))}</p><button class="btn pri" id="again">Qayta urinish</button></div></div>`); $('#again').onclick = render; } }
    if (n === NAV && path !== '/') scrollTo(0, 0);
    return;
  }
  view(`<div class="page nar"><div class="card empty"><h2>Bunday sahifa yo‘q</h2><a class="btn pri" href="#/">Xaritaga qaytish</a></div></div>`);
}
function chrome(path) {
  const on = p => (p === '/' ? path === '/' : path.startsWith(p)) ? ' aria-current="page"' : '';
  const un = ME?.unread ? `<b class="bdg">${ME.unread > 99 ? '99+' : ME.unread}</b>` : '', td = ME?.todo ? `<b class="bdg">${ME.todo > 99 ? '99+' : ME.todo}</b>` : '';
  $('#top').innerHTML = `<a class="logo" href="#/"><img src="logo.svg" alt="" width="34" height="34"><span><b>${esc(SITE_NAME)}</b><i>${esc(SITE_TAG)}</i></span></a>
    <nav class="dnav" aria-label="Asosiy"><a href="#/"${on('/')}>Xarita</a><a href="#/uylar"${on('/uylar')}>Uylar</a><a href="#/sherik"${on('/sherik')}>Xonadosh</a><a href="#/xabarlar"${on('/xabarlar')}>Xabarlar${un}</a>${isStaff() ? `<a href="#/admin"${on('/admin')}>${isAdmin() ? 'Admin' : 'Moderator'}${td}</a>` : ''}</nav>
    <div class="tright">${isStaff() ? `<a class="btn sm sec monly" href="#/admin">${isAdmin() ? 'Admin' : 'Moderator'}${td}</a>` : ''}<a class="btn sm acc" href="#/elon">${ic('plus', 18)}<span>E’lon berish</span></a>${ME ? `<a class="ava donly" href="#/profil" aria-label="Profil">${initial(ME.name)}</a>` : `<a class="btn sm sec donly" href="#/kirish">Kirish</a>`}</div>`;
  $('#tabs').innerHTML = [['/', 'map', 'Xarita', ''], ['/uylar', 'list', 'Uylar', ''], ['/sherik', 'mate', 'Xonadosh', ''], ['/xabarlar', 'chat', 'Xabarlar', un], [ME ? '/profil' : '/kirish', 'user', ME ? 'Profil' : 'Kirish', '']]
    .map(([p, i, t, b]) => `<a href="#${p}"${on(p)}>${ic(i, 24)}${b}<span>${t}</span></a>`).join('');
  const a = $('#announce'); a.hidden = !SETTINGS.announce; a.textContent = SETTINGS.announce || '';
  document.body.dataset.page = path === '/' ? 'map' : path.startsWith('/chat') || path.startsWith('/admin/suhbat/') ? 'chat' : 'page';
}
// maydonlar uchun kichik yordamchilar
const opts = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k === String(v ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
const seg = (name, o, v) => `<div class="seg" role="radiogroup">${Object.entries(o).map(([k, t]) => `<label><input type="radio" name="${name}" value="${k}"${k === String(v ?? '') ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
const field = (label, input, hint = '') => `<label class="fld"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ''}</label>`;
const formData = f => Object.fromEntries(new FormData(f));
const digits = s => parseInt(String(s || '').replace(/\D/g, ''), 10) || 0;
const priceInput = el => el.addEventListener('input', () => { const n = digits(el.value); el.value = n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : ''; });
