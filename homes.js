// homes.js: xarita sahifasi, uylar ro'yxati, uy sahifasi, saqlanganlar.
'use strict';
let HOMES = [], HOMES_AT = 0, SAVED = new Set();
async function loadHomes(force) {
  if (!force && HOMES_AT > Date.now() - 6e4) return HOMES;
  const { data, error } = await SB.from('listing_cards').select('*').eq('status', 'active').gt('expires_at', new Date().toISOString()).order('sort_at', { ascending: false }).limit(1000);
  if (error) throw error;
  HOMES = data.filter(h => !h.demo || SETTINGS.show_demo !== 'off'); HOMES_AT = Date.now();
  if (ME) { const s = await SB.from('saved').select('listing_id'); if (s.data) SAVED = new Set(s.data.map(x => x.listing_id)); }
  return HOMES;
}
// ---------- katalog (filtr) ----------
const F0 = { st: null, walk: 0, ppl: 0, g: '', min: 0, max: 0, dist: '', rooms: [], am: [], util: false, nodep: false, now: false, short: false, nosmoke: false, near: false, sort: 'new', q: '' };
let F = { ...F0 }; try { F = { ...F0, ...JSON.parse(sessionStorage.getItem('filtr2') || '{}') }; } catch { }
const saveF = () => { try { sessionStorage.setItem('filtr2', JSON.stringify(F)); } catch { } };
const PMIN = 300, PMAX = 3000;   // narx chizig'i chegaralari, ming so'm
// faol shartlar: [kalit, yozuvi, o'chirilganda]
const active = (f = F) => [f.ppl && ['ppl', f.ppl + (f.ppl > 4 ? '+' : '') + ' kishiga', { ppl: 0 }], f.g && ['g', GENDER[f.g], { g: '' }], (f.min || f.max) && ['narx', f.min && f.max ? `${money(f.min)} – ${money(f.max)}` : f.max ? money(f.max) + ' so‘mgacha' : money(f.min) + ' so‘mdan', { min: 0, max: 0 }],
  f.dist && ['dist', DISTRICTS[f.dist], { dist: '' }], f.st && f.walk && ['walk', `${ST[f.st].name}: ${f.walk} daqiqagacha`, { walk: 0 }], f.near && ['near', 'Metroga 10 daqiqa', { near: false }], f.rooms.length && ['rooms', f.rooms.map(r => r + (r > 3 ? '+' : '')).join(', ') + ' xona', { rooms: [] }],
  ...f.am.map(a => [a, AMENITIES[a], { am: f.am.filter(x => x !== a) }]), f.util && ['util', 'Kommunal ichida', { util: false }], f.nodep && ['nodep', 'Depozitsiz', { nodep: false }], f.now && ['now', 'Hozir bo‘sh', { now: false }], f.short && ['short', '3 oygacha ham', { short: false }], f.nosmoke && ['nosmoke', 'Uyda chekilmaydi', { nosmoke: false }], f.q.trim() && ['q', f.q.trim(), { q: '' }]].filter(Boolean);
function matchHomes(list = HOMES, f = F) {
  const q = norm(f.q);
  return list.filter(h => h.places_free >= f.ppl && (!f.g || h.gender === f.g) && (!f.min || h.price >= f.min) && (!f.max || h.price <= f.max) && (!f.dist || h.district === f.dist)
    && (!f.rooms.length || f.rooms.includes(Math.min(h.rooms, 4))) && f.am.every(a => h.amenities.includes(a)) && (!f.util || h.utilities) && (!f.nodep || !h.deposit) && (!f.now || !h.free_from || new Date(h.free_from) <= new Date())
    && (!f.short || h.min_months <= 3) && (!f.nosmoke || ['yoq', 'kochada'].includes(h.habits?.smoke)) && (!f.near || (walkOf(h, nearest(h, 'm')[0]?.id) ?? 999) <= 10) && (!f.st || !f.walk || (walkOf(h, f.st) ?? 999) <= f.walk) && (!q || norm(h.street + ' ' + DISTRICTS[h.district]).includes(q)));
}
// TOP: qidiruvga mos bo'lganlaridan ko'pi bilan 3 tasi tepada, har soatda navbat almashadi
function ranked(list) {
  const by = { new: (a, b) => new Date(b.sort_at) - new Date(a.sort_at), price: (a, b) => a.price - b.price, walk: (a, b) => (walkOf(a, F.st) ?? 999) - (walkOf(b, F.st) ?? 999) }[F.sort === 'walk' && !F.st ? 'new' : F.sort];
  const hr = Math.floor(Date.now() / 36e5), tops = list.filter(h => h.is_top).sort((a, b) => ((a.id * 7919 + hr) % 97) - ((b.id * 7919 + hr) % 97)).slice(0, 3), ids = new Set(tops.map(h => h.id));
  return { tops, rest: list.filter(h => !ids.has(h.id)).sort(by) };
}
const tg = (name, o, on) => `<div class="tgs">${Object.entries(o).map(([k, t]) => `<label><input type="checkbox" name="${name}" value="${k}"${on.includes(k) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
const thou = n => n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : '';
const PLB = g => g === 'o' ? 'Narx, butun uyga oyiga (so‘m)' : 'Narx, bir kishiga oyiga (so‘m)';
const catForm = () => `<div class="fld n5"><span>Nechta odamga joy kerak?</span>${seg('ppl', { 0: 'Farqi yo‘q', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5+' }, F.ppl)}<small>2 ni tanlasangiz, 2 va undan ko‘p bo‘sh joyi bor uylar chiqadi.</small></div>
  <div class="fld"><span id="plb">${PLB(F.g)}</span><div class="two"><label class="pre"><i>dan</i><input class="inp" name="min" inputmode="numeric" placeholder="0" value="${thou(F.min)}" aria-label="Eng kam narx"></label><label class="pre"><i>gacha</i><input class="inp" name="max" inputmode="numeric" placeholder="istalgan" value="${thou(F.max)}" aria-label="Eng baland narx"></label></div>
    <div class="rng"><i id="rb"></i><input type="range" id="r1" min="${PMIN}" max="${pmax(F.g)}" step="50" value="${F.min ? F.min / 1e3 : PMIN}" aria-label="Eng kam narx, chiziqda"><input type="range" id="r2" min="${PMIN}" max="${pmax(F.g)}" step="50" value="${F.max ? F.max / 1e3 : pmax(F.g)}" aria-label="Eng baland narx, chiziqda"></div></div>
  <div class="fld"><span>Kimga</span>${seg('g', GENDER, F.g)}</div>
  <div class="fld"><span>Tuman</span>${seg('dist', { '': 'Hammasi', ...DISTRICTS }, F.dist)}</div>
  <div class="fld"><span>Metro yoki universitet</span><select class="inp" name="st" aria-label="Metro yoki universitet"><option value="">Farqi yo‘q</option>${['m', 'u'].map(t => `<optgroup label="${t === 'm' ? 'Metro' : 'Universitet'}">${STATIONS.filter(s => s.t === t).map(s => `<option value="${s.id}"${s.id === F.st ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select><div id="wkf"${F.st ? '' : ' hidden'}>${seg('walk', { 0: 'Istalgan vaqt', 10: '10 daq', 15: '15 daq', 20: '20 daq', 30: '30 daq' }, F.walk)}</div></div>
  ${field('Ko‘cha yoki mavze', `<input class="inp" name="q" type="search" maxlength="40" placeholder="Masalan, Sayram" value="${esc(F.q)}">`)}
  <div class="fld"><span>Xonalar soni</span>${tg('rooms', { 1: '1', 2: '2', 3: '3', 4: '4+' }, F.rooms.map(String))}</div>
  <div class="fld"><span>Shartlar</span>${tg('fl', { near: 'Metroga 10 daqiqa', nodep: 'Depozitsiz', util: 'Kommunal ichida', now: 'Hozir bo‘sh', short: '3 oygacha ham bo‘ladi', nosmoke: 'Uyda chekilmaydi' }, ['near', 'nodep', 'util', 'now', 'short', 'nosmoke'].filter(k => F[k]))}</div>
  <div class="fld"><span>Uyda bo‘lsin</span>${tg('am', AMENITIES, F.am)}</div>`;
function readCat(f) {
  const v = formData(f), all = n => $$(`[name=${n}]:checked`, f).map(x => x.value), fl = all('fl'); let mn = digits(v.min), mx = digits(v.max); if (mn && mx && mn > mx) [mn, mx] = [mx, mn];
  return { ...F, q: v.q, ppl: +v.ppl, g: v.g || '', dist: v.dist, st: v.st || null, walk: v.st ? +v.walk : 0, min: mn, max: mx, rooms: all('rooms').map(Number), am: all('am'), ...Object.fromEntries(['near', 'nodep', 'util', 'now', 'short', 'nosmoke'].map(k => [k, fl.includes(k)])) };
}
// tanlangan "Kimga"ni yana bossa, tanlov bekor bo'ladi
function unRadio(f, name) {
  const all = $$(`[name=${name}]`, f); all.forEach(r => { r._on = r.checked; r.onclick = () => { if (r._on) { r.checked = false; r.dispatchEvent(new Event('input', { bubbles: true })); } all.forEach(x => { x._on = x.checked; }); }; });
}
const pmax = g => g === 'o' ? 15000 : PMAX;   // oilaviy uy butunicha beriladi, narxi ham baland
function bindCat(f, onChange) {
  unRadio(f, 'g'); let G = F.g;
  const a = $('#r1', f), b = $('#r2', f), bar = () => { const x = v => (v - PMIN) / (a.max - PMIN) * 100; $('#rb', f).style.cssText = `left:${x(Math.min(a.value, b.value))}%;right:${100 - x(Math.max(a.value, b.value))}%`; };
  priceInput(f.min); priceInput(f.max); const slide = () => { let x = +a.value, y = +b.value; if (x > y) [x, y] = [y, x]; f.min.value = x <= PMIN ? '' : thou(x * 1e3); f.max.value = y >= +a.max ? '' : thou(y * 1e3); };
  f.addEventListener('input', e => { const g = formData(f).g || ''; if (pmax(g) !== pmax(G)) { f.min.value = f.max.value = ''; a.max = b.max = pmax(g); a.value = PMIN; b.value = pmax(g); } if (g !== G) { G = g; $('#plb', f).textContent = PLB(g); }
    if (e.target === a || e.target === b) slide(); else if (e.target === f.min || e.target === f.max) { a.value = f.min.value ? digits(f.min.value) / 1e3 : PMIN; b.value = f.max.value ? digits(f.max.value) / 1e3 : a.max; } $('#wkf', f).hidden = !f.st.value; bar(); onChange(readCat(f)); });
  bar();
}
function filterSheet(done) {
  sheet(`<form id="ff" class="col cat"><div class="shh"><h2>Katalog</h2><button type="button" class="icb" data-close aria-label="Yopish">${ic('x')}</button></div>${catForm()}<div class="row2 stick"><button type="button" class="btn sec" id="fclr">Tozalash</button><button class="btn pri" id="fgo"></button></div></form>`, d => {
    const f = $('#ff', d), show = k => { const n = matchHomes(HOMES, k).length; $('#fgo', d).textContent = n ? n + ' ta uyni ko‘rsatish' : 'Mos uy yo‘q'; }; bindCat(f, show); show(F);
    f.onsubmit = e => { e.preventDefault(); F = readCat(f); saveF(); d.close(); done(); }; $('#fclr', d).onclick = () => { F = { ...F0, sort: F.sort }; saveF(); d.close(); done(); };
  });
}
// tayyor bo'limlar: bir bosishda qidiruv
const CATS = [['1 kishiga joy', { ppl: 1 }], ['2 kishi birga', { ppl: 2 }], ['3 va undan ko‘p', { ppl: 3 }], ['Qizlarga', { g: 'q' }], ['Yigitlarga', { g: 'y' }], ['Oilaga', { g: 'o' }], ['1 mln so‘mgacha', { max: 1e6 }], ['Metroga 10 daqiqa', { near: true }], ['Depozitsiz', { nodep: true }]];
const catTiles = () => `<div class="tiles2">${CATS.map(([t, f], i) => `<button data-cat="${i}" aria-pressed="${Object.entries(f).every(([k, v]) => F[k] === v) && active().length === 1}"><b>${t}</b><span>${matchHomes(HOMES, { ...F0, ...f }).length} ta uy</span></button>`).join('')}</div>`;
const pickCat = i => { const f = CATS[i][1], on = Object.entries(f).every(([k, v]) => F[k] === v) && active().length === 1; F = { ...F0, st: F.st, sort: F.sort, ...(on ? {} : f) }; saveF(); };
const aChips = () => active().map(([k, t]) => `<button class="ac" data-off="${k}" aria-label="${esc(t)}, olib tashlash">${esc(t)}${ic('x', 16)}</button>`).join('');
const offChip = k => { const x = active().find(a => a[0] === k); if (x) { F = { ...F, ...x[2] }; saveF(); } };
function stationSheet(done) {
  const li = (t, q) => STATIONS.filter(s => s.t === t && (norm(s.name).includes(q) || norm(T(s.name)).includes(q))).map(s => `<button type="button" class="li" data-s="${s.id}" aria-pressed="${F.st === s.id}">${mark(s)}<span>${esc(s.name)}</span>${F.st === s.id ? ic('ok') : ''}</button>`).join('');
  sheet(`<div class="shh"><h2>Metro yoki universitet</h2><button class="icb" data-close aria-label="Yopish">${ic('x')}</button></div><p class="mut">Tanlang: har uydan o‘sha joygacha piyoda vaqt chiqadi.</p><input class="inp" id="sq" type="search" placeholder="Nomini yozing" aria-label="Bekat qidirish"><div id="sl" class="lis"></div>`, d => {
    const draw = () => { const q = norm($('#sq', d).value); const m = li('m', q), u = li('u', q); $('#sl', d).innerHTML = (F.st ? `<button type="button" class="li" data-s="">${ic('x')}<span>Tanlovni bekor qilish</span></button>` : '') + (m ? `<h3>Metro</h3>${m}` : '') + (u ? `<h3>Universitet</h3>${u}` : '') || '<p class="mut">Topilmadi.</p>'; };
    $('#sq', d).oninput = draw; draw(); $('#sl', d).onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; F.st = b.dataset.s || null; if (!F.st) F.walk = 0; saveF(); d.close(); done(F.st); };
  });
}
// ---------- umumiy bo'laklar ----------
function roomArt(seed, i = 0) {   // namuna e'lonlar uchun chizilgan xona (haqiqiy rasm emas). Asosiy narsalar o'rtada: kvadrat kesimda ham butun chiqadi
  const [wall, floor, acc, cur] = [['#E4ECF9', '#CBA780', '#2F5FD0', '#F2C66F'], ['#EAF0E6', '#BF9B74', '#3F7D6B', '#EBB9A2'], ['#F5EDE3', '#B88C62', '#C4664A', '#B9D0EC'], ['#ECEAF5', '#C6A27C', '#566BA8', '#F0D7A2']][(seed + i) % 4], w = '#7A5230', k = '#1E293B';
  const win = `<rect x="206" y="28" width="88" height="82" rx="3" fill="#C4E1F2"/><path d="M206 92l24-22 20 15 18-12 26 21v16H206z" fill="#93BF93"/><path d="M250 28v82M206 68h88" stroke="#FFF" stroke-width="5"/><rect x="206" y="28" width="88" height="82" rx="3" fill="none" stroke="#FFF" stroke-width="6"/><path d="M196 20h22v98h-26zM282 20h22l4 98h-26z" fill="${cur}"/>`;
  const plant = `<path d="M346 176c-2-26-18-32-22-46 14 2 22 14 23 26 1-20 2-34 14-46 6 18-4 32-10 44 6-8 14-12 24-12-3 16-15 22-25 34z" fill="#4E9A6B"/><path d="M332 172h32l-5 34h-22z" fill="#FFF"/>`;
  const bed = `<rect x="14" y="48" width="58" height="154" rx="4" fill="#FFF"/><path d="M43 50v150M38 120v14M48 120v14" stroke="#CBD5E1" stroke-width="3"/><rect x="100" y="42" width="56" height="42" rx="3" fill="#FFF"/><path d="M106 78l14-18 10 12 8-8 12 14z" fill="${acc}" opacity=".55"/><rect x="88" y="112" width="13" height="94" rx="5" fill="${w}"/><rect x="292" y="150" width="11" height="56" rx="5" fill="${w}"/><rect x="96" y="158" width="200" height="36" rx="8" fill="#FFF"/><path d="M160 148h124a12 12 0 0 1 12 12v32H152v-36a8 8 0 0 1 8-8z" fill="${acc}"/><path d="M152 164h144" stroke="#FFF" stroke-width="3" opacity=".5"/><rect x="104" y="140" width="50" height="24" rx="10" fill="#FFF" stroke="#E2E8F0" stroke-width="2"/>${plant}`;
  const desk = `<rect x="14" y="40" width="58" height="162" rx="3" fill="${w}"/><path d="M20 46h46v32H20zM20 84h46v32H20zM20 122h46v32H20zM20 160h46v36H20z" fill="#5F3F24"/><path d="M24 54h7v24h-7zM33 50h8v28h-8zM43 56h6v22h-6zM24 92h9v24h-9zM36 96h6v20h-6zM50 130h8v24h-8zM40 134h7v20h-7z" fill="${acc}"/><rect x="92" y="136" width="206" height="10" rx="3" fill="${w}"/><path d="M104 146v58M286 146v58" stroke="${w}" stroke-width="7"/><path d="M140 100h72a4 4 0 0 1 4 4v28h-80v-28a4 4 0 0 1 4-4z" fill="${k}"/><rect x="143" y="105" width="66" height="25" fill="#BFD4F7"/><rect x="128" y="131" width="96" height="6" rx="3" fill="#94A3B8"/><path d="M112 136V96l22-12" stroke="${k}" stroke-width="4" fill="none"/><path d="M128 74l18 12-10 12-14-10z" fill="${acc}"/><rect x="238" y="122" width="12" height="14" rx="2" fill="#FFF"/><rect x="154" y="162" width="56" height="12" rx="6" fill="${acc}"/><path d="M182 174v22M164 204l18-10 18 10" stroke="${k}" stroke-width="5" fill="none"/>${plant}`;
  const kit = `<rect x="14" y="44" width="60" height="160" rx="6" fill="#FFF"/><path d="M14 104h60M64 62v24M64 116v34" stroke="#CBD5E1" stroke-width="3"/><rect x="92" y="30" width="92" height="46" rx="4" fill="${acc}"/><path d="M138 30v46" stroke="#FFF" stroke-width="2"/><rect x="92" y="136" width="210" height="68" rx="4" fill="${acc}"/><rect x="86" y="126" width="222" height="11" rx="3" fill="#FFF"/><path d="M162 137v67M232 137v67M126 158h16M190 158h16M256 158h16" stroke="#FFF" stroke-width="2.500"/><rect x="106" y="106" width="42" height="20" rx="5" fill="${k}"/><path d="M148 112h16" stroke="${k}" stroke-width="5"/><path d="M234 126v-16a10 10 0 0 1 20 0" stroke="#94A3B8" stroke-width="4" fill="none"/><circle cx="196" cy="118" r="8" fill="#E98A4B"/><circle cx="210" cy="119" r="7" fill="#F2C66F"/>${plant}`;
  return `<svg viewBox="0 0 390 236" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Namuna rasm"><rect width="390" height="236" fill="${wall}"/><rect y="184" width="390" height="52" fill="${floor}"/><rect y="180" width="390" height="5" fill="#FFF"/>${win}${[bed, desk, kit][(seed + i) % 3]}</svg>`;
}
const cover = (h, i = 0) => h.photos?.length ? `<img src="${photoUrl(h.photos[i])}" alt="${esc(h.street)}, ${i + 1}-rasm" loading="lazy">` : roomArt(h.id, i);
const badge = h => h.demo ? '<span class="tag gr">Namuna</span>' : h.is_vip ? '<span class="tag or">VIP, reklama</span>' : h.is_top ? '<span class="tag or">TOP, reklama</span>' : '';
const fam = h => h.gender === 'o', who = h => `${GENDER[h.gender]} <b class="fr">${fam(h) ? 'butun uy' : h.places_free + ' ta joy bo‘sh'}</b>`;
function walkLine(h) {
  const s = F.st ? ST[F.st] : nearest(h, 'm')[0]; if (!s) return ''; const t = walkOf(h, s.id);
  return `<span class="wl">${mark(s)}<span>${esc(s.name)}</span><b>${t != null ? t + ' daqiqa' : '2 soatdan ko‘p'}</b></span>`;
}
const card = (h, cls = '') => `<a class="hc ${cls}${h.is_top || h.is_vip ? ' pro' : ''}" href="#/uy/${h.id}" data-h="${h.id}"><span class="ph">${cover(h)}</span><span class="tx"><span class="r1"><b class="pr">${money(h.price)} so‘m</b>${badge(h)}</span><span>${who(h)}</span><span class="mut el">${esc(h.street)}</span><span class="mut">${h.rooms} xona, ${h.floor}/${h.floors}-qavat</span>${walkLine(h)}</span></a>`;
function listHtml(list) {
  const { tops, rest } = ranked(list), all = [...tops, ...rest], vip = list.filter(h => h.is_vip && !tops.includes(h)).slice(0, 2);
  if (!all.length) return `<div class="card empty"><h2>Mos uy topilmadi</h2><p class="mut">Narx chegarasini ko‘taring yoki filtrni tozalang.</p><button class="btn pri" data-act="clear">Filtrni tozalash</button></div>`;
  const c = all.map(h => card(h)); if (vip.length) c.splice(Math.min(6, c.length), 0, `<div class="vip"><h3>Sizga mos takliflar</h3><div class="vgrid">${vip.map(h => card(h, 'wide')).join('')}</div></div>`);
  return c.join('');
}
const demoNote = () => HOMES.some(h => h.demo) ? `<p class="note">${ic('info', 20)}<span>“Namuna” belgili uylar haqiqiy emas, ular sayt qanday ishlashini ko‘rsatadi.</span></p>` : '';

// ---------- 1. XARITA ----------
let SIDE_Y = 0;
route(/^\/$/, async ({ live }) => {
  view(`<section class="side" aria-label="Uylar ro‘yxati"><div class="sideh"><h1 id="cnt">Uylar</h1><select id="srt" class="mini" aria-label="Saralash">${opts({ new: 'Yangilari', price: 'Arzonlari', walk: 'Yaqinlari' }, F.sort)}</select></div><div id="slist" class="slist"></div></section>
    <section class="mapw" aria-label="Xarita"><div id="maph"></div>
      <div class="mtop"><button class="cbtn" id="fbtn">${ic('filter', 20)}Katalog<b class="bdg" id="fn" hidden></b></button><button class="srch" id="srch">${ic('search', 20)}<span id="srt2">Metro yoki universitet</span></button></div>
      <div class="chips" id="chips"></div><button class="zpill" id="zp" hidden></button>
      <div class="zoom"><button id="zi" aria-label="Kattalashtirish">${ic('plus')}</button><button id="zo" aria-label="Kichiklashtirish">${ic('minus')}</button><button id="zl" aria-label="Mening joyim">${ic('loc')}</button></div>
      <div id="peek"></div><section id="intro" hidden aria-label="Tanishuv"><button class="icb" id="inx" aria-label="Yopish">${ic('x')}</button>${langSeg()}<h2>Talabalar uchun ijara, maklersiz</h2><p>Tumanni bosing: narx, bo‘sh joy va metrogacha piyoda vaqt chiqadi. Har e’lonni admin tekshiradi.</p><div class="row2"><a class="btn sec" href="#/sherik">Xonadosh topish</a><button class="btn pri" id="ing">Uy qidirish</button></div></section></section>`, 'vmap');
  if (!MAP_OK) $('#maph').innerHTML = `<div class="card empty"><h2>Xarita ochilmadi</h2><p class="mut">Brauzeringiz xaritani qo‘llamaydi. Uylarni ro‘yxatda ko‘ring.</p><a class="btn pri" href="#/uylar">Ro‘yxat</a></div>`;
  const seen = () => { $('#intro').hidden = true; try { localStorage.setItem('tanishuv', 1); } catch { } };
  try { $('#intro').hidden = !MAP_OK || !!ME || !!F.st || active().length > 0 || !!localStorage.getItem('tanishuv'); } catch { }
  $('#inx').onclick = seen; $('#ing').onclick = () => { seen(); filterSheet(search); };
  let sel = null; const ids = ['biy', 'yun', 'inha', 'push', 'shah', 'tatu'], zone = () => MAP_OK ? HM.zone : null;
  const refresh = () => {
    if (!HOMES_AT) { $('#slist').innerHTML = skel(5); return; }
    const l = matchHomes(), z = zone(), zl = z ? l.filter(h => h.district === z) : l; if (sel && !l.some(h => h.id === sel.id)) sel = null;
    $('#cnt').textContent = (z ? DIST[z].name + ': ' : '') + zl.length + ' ta uy'; $('#slist').innerHTML = (zl.length ? demoNote() : '') + (zl.length || !z ? listHtml(zl) : `<div class="card empty"><h2>${esc(DIST[z].name)} tumanida ${OPEN_D.includes(z) ? 'mos uy yo‘q' : 'hozircha uy yo‘q'}</h2><p class="mut">${OPEN_D.includes(z) ? 'Katalogda shartlarni yengillashtiring.' : 'Bu tumanga tez orada boramiz. Hozir Mirzo Ulug‘bek va Yunusobod ochiq.'}</p><button class="btn pri" data-act="city">Butun shahar</button></div>`);
    $('#srt2').textContent = F.st ? ST[F.st].name : 'Metro yoki universitet'; $('#srch').classList.toggle('on', !!F.st);
    const n = active().length; $('#fn').hidden = !n; $('#fn').textContent = n; const cs = F.st && !ids.includes(F.st) ? [F.st, ...ids] : ids;
    $('#chips').innerHTML = aChips() + cs.map(id => `<button data-st="${id}" aria-pressed="${F.st === id}">${mark(ST[id])}${esc(ST[id].name.replace(' universiteti', ''))}</button>`).join('');
    $('#zp').hidden = !z; if (z) $('#zp').innerHTML = ic('back', 18) + 'Butun shahar';
    if (MAP_OK) HM.set(l, F.st, sel?.id); peek(l, zl, z);
  };
  const peek = (l, zl, z) => {
    const p = $('#peek');
    if (!sel) {
      const s = stats(zl), d = s.demo ? (s.demo === s.n ? ', hammasi namuna' : `, ${s.demo} tasi namuna`) : '';
      p.className = 'peek'; p.innerHTML = `<a class="cntb" href="#/uylar"><span class="cx"><b>${z ? esc(DIST[z].name) + ': ' : ''}${s.n ? s.n + ' ta uy' : 'uy yo‘q'}</b><span>${!s.n ? (z && !OPEN_D.includes(z) ? 'Tez orada' : 'Shartlarni yengillashtiring') : z ? `o‘rtacha ${money(s.avg)} so‘m${d}` : F.st ? 'Piyoda vaqt: ' + esc(ST[F.st].name) + d : s.joy ? `${s.joy} ta bo‘sh joy${d}` : `${s.fam} ta oilaviy uy${d}`}</span></span>${ic('next', 20)}</a>`; return;
    }
    const h = sel, s = F.st ? ST[F.st] : nearest(h, 'm')[0], t = s && walkOf(h, s.id);
    p.className = 'peek open'; p.innerHTML = `<div class="pk"><button class="icb" id="pkx" aria-label="Yopish">${ic('x')}</button><div class="pkh"><span class="ph">${cover(h)}</span><div><b class="big">${money(h.price)} so‘m</b><span>${fam(h) ? 'butun uyga, oyiga' : 'kishi boshiga, oyiga'}</span><span class="mut">${esc(h.street)}</span>${badge(h)}</div></div>
      ${s ? `<div class="wrow">${mark(s)}<span>${esc(s.name)}gacha piyoda</span><b>${t != null ? t + ' daqiqa' : '2 soatdan ko‘p'}</b></div>` : ''}
      <dl class="facts">${fam(h) ? `<div><dd>Butun uy</dd><dt>beriladi</dt></div><div><dd>Oila</dd><dt>${h.places_total} kishigacha</dt></div>` : `<div><dd>${h.places_free} ta</dd><dt>bo‘sh joy</dt></div><div><dd>${h.gender === 'q' ? 'Qizlar' : 'Yigitlar'}</dd><dt>jami ${h.places_total} kishi</dt></div>`}<div><dd>${h.rooms}</dd><dt>xona</dt></div><div><dd>${h.floor}/${h.floors}</dd><dt>qavat</dt></div></dl>
      <div class="row2"><button class="btn sec" id="pkp">Raqamni ko‘rsatish</button><a class="btn pri" href="#/uy/${h.id}">Batafsil</a></div></div>`;
    $('#pkx').onclick = () => pick(null); $('#pkp').onclick = e => busy(e.currentTarget, () => reveal(h, $('#pkp')));
  };
  const pick = h => { sel = h; if (h) seen(); refresh(); if (!MAP_OK) return; locNow(); if (h) { const s = F.st || nearest(h, 'm')[0]?.id; s ? HM.pair(h, ST[s], $('#peek').offsetHeight) : HM.fly(h, 14.4, innerWidth < 900 ? -130 : 0); HM.route(h, s); } else HM.route(null); };
  const near = () => { if (!MAP_OK) return; HM.route(null); if (F.st) HM.fly(ST[F.st], 13.9); };
  const station = id => { F.st = F.st === id ? null : id; if (!F.st) F.walk = 0; saveF(); sel = null; if (MAP_OK) HM.setZone(null); refresh(); near(); };
  // katalogdan keyin: hamma mos uy bitta tumanda bo'lsa o'sha tumanga, aks holda butun shaharga
  const search = () => { sel = null; const l = matchHomes(), ds = [...new Set(l.map(h => h.district))]; if (!MAP_OK) return refresh(); HM.route(null); if (F.st) { HM.setZone(null); refresh(); near(); } else if (F.dist || (ds.length === 1 && active().length)) { refresh(); HM.enter(F.dist || ds[0]); } else { refresh(); HM.city(); } if (!l.length) toast('Mos uy topilmadi. Bitta-ikkita shartni olib tashlab ko‘ring.'); };
  if (MAP_OK) { HM.mount($('#maph')); HM.onPick = h => pick(h); HM.onStation = station; HM.onZone = z => { if (z) seen(); refresh(); }; HM.onMany = hs => sheet(`<div class="shh"><h2>Shu joyda ${hs.length} ta uy</h2><button class="icb" data-close aria-label="Yopish">${ic('x')}</button></div><div class="col">${hs.map(h => card(h)).join('')}</div>`); }
  $('#zi').onclick = () => HM.map?.zoomIn(); $('#zo').onclick = () => HM.map?.zoomOut(); $('#zl').onclick = e => MAP_OK && HM.locate(e.currentTarget); $('#zp').onclick = () => { sel = null; HM.route(null); HM.city(); };
  $('#srch').onclick = () => stationSheet(() => { sel = null; if (MAP_OK) HM.setZone(null); refresh(); near(); });
  $('#fbtn').onclick = () => filterSheet(search); $('#srt').onchange = e => { F.sort = e.target.value; saveF(); if (F.sort === 'walk' && !F.st) stationSheet(() => { refresh(); near(); }); refresh(); };
  $('#chips').onclick = e => { const b = e.target.closest('[data-st]'), o = e.target.closest('[data-off]'); if (b) station(b.dataset.st); if (o) { offChip(o.dataset.off); refresh(); } };
  $('#slist').onclick = e => { if (e.target.closest('[data-act=clear]')) { F = { ...F0, sort: F.sort }; saveF(); search(); return; } if (e.target.closest('[data-act=city]')) return HM.city(); const a = e.target.closest('[data-h]'); if (a && MAP_OK && sel?.id !== +a.dataset.h) { e.preventDefault(); pick(HOMES.find(h => h.id === +a.dataset.h)); } };
  onLeave(() => { SIDE_Y = $('#slist').scrollTop; if (MAP_OK) HM.stopFlight(); }); refresh(); await loadHomes(); if (!live()) return; refresh(); $('#slist').scrollTop = SIDE_Y;
});

// ---------- 2. RO'YXAT: chapda katalog (kompyuter), o'ngda natija ----------
route(/^\/uylar$/, async ({ live }) => {
  view(`<div class="page wide"><div class="ph1"><h1 id="cnt" data-t="Uylar">Uylar</h1><div class="r1"><select class="pill" id="srt" aria-label="Saralash">${opts({ new: 'Yangilari', price: 'Arzonlari', walk: 'Yaqinlari' }, F.sort)}</select><a class="btn sm wh donly" href="#/">${ic('map', 18)}Xaritada</a></div></div><div id="tls"></div>
    <div class="bar"><button class="pill cb" id="bf"></button><button class="pill" id="bst"></button></div><div class="acs" id="acs"></div>
    <div class="catg"><aside class="card" id="cside" aria-label="Katalog"></aside><div class="col"><div id="note"></div><div id="lst" class="grid"></div></div></div></div>`);
  const results = () => {
    const l = matchHomes(), n = active().length; $('#cnt').textContent = l.length + ' ta uy'; $('#note').innerHTML = demoNote(); $('#lst').innerHTML = listHtml(l); $('#tls').innerHTML = catTiles(); $('#acs').innerHTML = aChips();
    $('#bst').innerHTML = F.st ? `${mark(ST[F.st])}<span class="el">${esc(ST[F.st].name)}</span>` : ic('search', 18) + '<span class="el">Metro yoki universitet</span>'; $('#bf').innerHTML = ic('filter', 18) + 'Katalog' + (n ? `<b class="bdg">${n}</b>` : '');
  };
  const side = () => { $('#cside').innerHTML = `<form id="cf2" class="col cat"><div class="r1"><h2>Katalog</h2><button type="button" class="lnk" data-act="clear">Tozalash</button></div>${catForm()}</form>`; const f = $('#cf2'); f.onsubmit = e => e.preventDefault(); bindCat(f, k => { F = k; saveF(); results(); }); }, refresh = () => { results(); side(); };
  $('#bst').onclick = () => stationSheet(refresh); $('#bf').onclick = () => filterSheet(refresh);
  $('#srt').onchange = e => { F.sort = e.target.value; saveF(); if (F.sort === 'walk' && !F.st) stationSheet(refresh); results(); };
  $('.page').onclick = e => { const c = e.target.closest('[data-cat]'), o = e.target.closest('[data-off]'); if (c) { pickCat(+c.dataset.cat); refresh(); } if (o) { offChip(o.dataset.off); refresh(); } if (e.target.closest('[data-act=clear]')) { F = { ...F0, sort: F.sort }; saveF(); refresh(); } };
  if (!HOMES_AT) $('#lst').innerHTML = skel(6); await loadHomes(); if (live()) refresh();
});

// ---------- 3. UY SAHIFASI ----------
async function reveal(h, btn) {
  if (h.demo) return toast('Bu namuna e’lon, raqami yo‘q.');
  if (needLogin('Egasining raqami faqat ro‘yxatdan o‘tganlarga ko‘rinadi.')) return;
  const r = await rpc('reveal_phone', { p_id: h.id }), a = document.createElement('a');
  a.className = 'btn pri'; a.href = 'tel:' + r.phone; a.innerHTML = ic('phone', 20) + esc(phoneFmt(r.phone)); btn.replaceWith(a);
}
function lightbox(h, at) {   // rasmni butun ekranda ko'rish: surish, tugma, klaviatura
  const n = h.photos.length, d = document.createElement('dialog'); d.className = 'lb'; d.setAttribute('aria-label', 'Rasmlar');
  d.innerHTML = `<div class="lbs" tabindex="0">${h.photos.map((p, i) => `<div><img src="${photoUrl(p)}" alt="${esc(h.street)}, ${i + 1}-rasm" loading="lazy"></div>`).join('')}</div><button class="icb lbx" aria-label="Yopish">${ic('x')}</button><button class="icb lbp" aria-label="Oldingi rasm">${ic('back')}</button><button class="icb lbn" aria-label="Keyingi rasm">${ic('next')}</button><span class="gc">${at + 1} / ${n}</span>`;
  document.body.append(d); d.showModal(); const s = $('.lbs', d), move = x => s.scrollBy({ left: x * s.clientWidth, behavior: 'smooth' }); s.scrollLeft = at * s.clientWidth;
  s.onscroll = () => { $('.gc', d).textContent = `${Math.round(s.scrollLeft / s.clientWidth) + 1} / ${n}`; }; $('.lbp', d).onclick = () => move(-1); $('.lbn', d).onclick = () => move(1); $('.lbx', d).onclick = () => d.close();
  d.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? -1 : 1); } }; // telefondagi "orqaga" sahifadan chiqarmaydi, rasmni yopadi
  history.pushState({ ...history.state, lb: 1 }, ''); const pop = () => d.close(); addEventListener('popstate', pop);
  d.onclose = () => { removeEventListener('popstate', pop); d.remove(); if (history.state?.lb) history.back(); }; onLeave(() => d.close());
}
// o'xshash uylar: jinsi mos, narxi va joyi yaqin
const similar = h => HOMES.filter(x => x.id !== h.id && x.places_free > 0 && x.gender === h.gender).map(x => [Math.abs(x.price - h.price) / (fam(h) ? 1e6 : 3e5) + Math.hypot((x.lat - h.lat) * 111, (x.lon - h.lon) * 84) / 1.5, x]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]);
async function toggleSave(h, btn) {
  if (needLogin('Uylarni saqlash uchun hisob kerak.')) return; const on = SAVED.has(h.id);
  const { error } = on ? await SB.from('saved').delete().eq('listing_id', h.id) : await SB.from('saved').insert({ listing_id: h.id }); if (error) throw error;
  on ? SAVED.delete(h.id) : SAVED.add(h.id); btn.setAttribute('aria-pressed', !on); toast(on ? 'Saqlanganlardan olindi' : 'Saqlandi');
}
function reportSheet(kind, args) {
  if (needLogin('Shikoyat yuborish uchun hisob kerak.')) return;
  sheet(`<form id="rf" class="col"><div class="shh"><h2>${kind === 'chat' ? 'Adminga bildirish' : 'Shikoyat qilish'}</h2><button type="button" class="icb" data-close aria-label="Yopish">${ic('x')}</button></div>${seg('reason', Object.fromEntries(REPORTS[kind].map(r => [r, r])), REPORTS[kind][0])}
    ${field('Izoh (shart emas)', '<textarea name="note" rows="3" maxlength="500"></textarea>')}<button class="btn pri">Adminga yuborish</button></form>`, d => {
    $('#rf', d).onsubmit = e => { e.preventDefault(); const v = formData(e.target); busy($('#rf .btn.pri', d), async () => { await rpc('send_report', { p_kind: kind, p_reason: v.reason, p_note: v.note, ...args }); d.close(); toast('Yuborildi. Admin ko‘rib chiqadi.'); }); };
  });
}
// admin: istalgan e'lonni (namunani ham) o'chirish
function deleteSheet(h, done) {
  sheet(`<form id="dfm" class="col"><div class="shh"><h2>E’lonni o‘chirasizmi?</h2><button type="button" class="icb" data-close aria-label="Yopish">${ic('x')}</button></div><p>№${h.id}, ${esc(h.street)}, ${money(h.price)} so‘m</p><p class="mut">E’lon va rasmlari butunlay o‘chadi, qaytarib bo‘lmaydi.${h.demo ? '' : ' Egasiga xabar boradi, kim o‘chirgani jurnalga yoziladi.'}</p>
    ${h.demo ? '' : `<div class="seg wrap" id="drs">${[...REJECTS, 'Uy berilgan'].map(r => `<button type="button" class="pill" data-r="${r}">${r}</button>`).join('')}</div>${field('Sabab, egasi ko‘radi (shart emas)', '<input class="inp" name="r" maxlength="300">')}`}
    <div class="row2"><button type="button" class="btn sec" data-close>Bekor qilish</button><button class="btn dan">O‘chirish</button></div></form>`, d => {
    const f = $('#dfm', d); if ($('#drs', d)) $('#drs', d).onclick = e => { const b = e.target.closest('[data-r]'); if (b) f.r.value = b.dataset.r; };
    f.onsubmit = e => { e.preventDefault(); busy($('.dan', f), async () => { const ps = await rpc('admin_delete_listing', { p_id: h.id, p_reason: f.r?.value || null }); await removePhotos(ps || []).catch(() => { }); HOMES_AT = 0; HOMES = HOMES.filter(x => x.id !== h.id); d.close(); toast(`E’lon №${h.id} o‘chirildi`); await loadMe(); done(); }); };
  });
}
route(/^\/uy\/(\d+)$/, async ({ a: [id], live }) => {
  view(`<div class="page home"><div class="gal"><div class="gs sk"></div></div>${skel(1)}</div>`); await loadHomes().catch(() => { });
  let h = HOMES.find(x => x.id === +id);
  if (!h) { const { data } = await SB.from('listing_cards').select('*').eq('id', id).maybeSingle(); h = data; }
  if (!live()) return;
  if (!h) return view(`<div class="page nar"><div class="card empty"><h2>Bu e’lon endi yo‘q</h2><p class="mut">Joy topshirilgan yoki muddati tugagan bo‘lishi mumkin.</p><a class="btn pri" href="#/">Boshqa uylarni ko‘rish</a></div></div>`);
  const mine = ME && h.owner === ME.id, near = [...new Set([F.st && ST[F.st], ...nearest(h, 'm', 2), ...nearest(h, 'u', 2)].filter(Boolean))], real = h.photos.length, n = real || 3, sim = similar(h), hb = Object.entries(h.habits || {}).filter(([k]) => HABITS[k]);
  const dt = h.deposit ? 'depozit ' + som(h.deposit) : 'depozit yo‘q', free = h.free_from && new Date(h.free_from) > new Date() ? day(h.free_from) : 'Hozir';
  view(`<div class="page home"><div class="gal"><div class="gs${n > 2 ? ' g3' : ''}" id="gs" tabindex="0" aria-label="Rasmlar">${Array.from({ length: n }, (_, i) => real ? `<button class="gi" data-i="${i}" aria-label="${i + 1}-rasmni kattalashtirish">${cover(h, i)}</button>` : `<div class="gi">${cover(h, i)}</div>`).join('')}</div><button class="icb gb" id="bk" aria-label="Orqaga">${ic('back')}</button><div class="gr2"><button class="icb hrt" id="sv" aria-label="Saqlash" aria-pressed="${SAVED.has(h.id)}">${ic('heart')}</button><button class="icb" id="shr" aria-label="Ulashish">${ic('share')}</button></div>
      <button class="icb gp" id="gp" aria-label="Oldingi rasm">${ic('back')}</button><button class="icb gn" id="gn" aria-label="Keyingi rasm">${ic('next')}</button>${real ? `<button class="gc" id="gc">1 / ${n} rasm</button>` : `<span class="gc" id="gc">1 / ${n} rasm</span>`}</div>
    <div class="hgrid"><div class="col g22">
      ${h.status !== 'active' ? `<p class="note">${ic('info', 20)}<span>Bu e’lon hozir faqat sizga ko‘rinadi (${{ pending: 'tekshiruvda', rejected: 'rad etilgan', archived: 'yopilgan' }[h.status]}).</span></p>` : ''}
      ${h.demo ? `<p class="note">${ic('info', 20)}<span>Bu namuna e’lon: uy, egasi va rasmlar haqiqiy emas. Joylashuv va piyoda vaqt xaritadan olingan.</span></p>` : ''}
      <div><div class="r1"><h1 data-t="${esc(money(h.price) + ' so‘m, ' + h.street)}">${money(h.price)} so‘m</h1>${badge(h)}</div><p class="mut">${fam(h) ? 'butun uyga, oyiga' : 'kishi boshiga, oyiga'}. Kommunal ${h.utilities ? 'ichida' : 'alohida'}, ${dt}</p><p class="lead">${who(h)}, ${esc(h.street)} yaqinida</p></div>
      <div class="near">${near.map(s => `<button data-r="${s.id}">${mark(s)}<span>${esc(s.name)}</span><b>${walkOf(h, s.id) != null ? walkOf(h, s.id) + ' daqiqa' : '2 soatdan ko‘p'}</b></button>`).join('') || '<p class="mut">Piyoda vaqt hali hisoblanmagan.</p>'}</div>
      <section><h2>Uy haqida</h2><dl class="facts f3"><div><dd>${h.rooms}</dd><dt>xona</dt></div><div><dd>${h.floor} / ${h.floors}</dd><dt>qavat</dt></div><div><dd>${free}</dd><dt>bo‘shaydi</dt></div><div><dd>${h.places_total}</dd><dt>${fam(h) ? 'kishigacha' : 'jami kishi'}</dt></div><div><dd>${h.min_months} oy</dd><dt>eng kam muddat</dt></div><div><dd>${DISTRICTS[h.district]}</dd><dt>tuman</dt></div></dl>
        ${h.amenities.length ? `<ul class="ams">${h.amenities.map(x => `<li>${ic('ok', 18)}${esc(AMENITIES[x] || x)}</li>`).join('')}</ul>` : ''}${h.description ? `<p class="desc">${esc(h.description)}</p>` : ''}</section>
      ${h.who_lives || hb.length ? `<section><h2>Kim bilan yashaysiz</h2>${h.who_lives ? `<p>${esc(h.who_lives)}</p>` : ''}<div class="hbs">${hb.map(([k, v]) => `<div><span>${HABITS[k][0]}</span><b>${esc(HABITS[k][1][v] || v)}</b></div>`).join('')}</div></section>` : ''}
      <section><h2>Joylashuvi</h2><div class="mm" id="mm"></div><p class="mut sm">Doira ichida. Aniq manzilni egasi ko‘rishga kelishganda aytadi.</p></section></div>
    <aside><div class="card own"><div class="r0"><span class="ava">${initial(h.owner_name)}</span><div><b>${esc(h.owner_name)}</b><span class="mut">Uy egasi</span></div></div>
      ${h.verified_at ? `<p class="ver">${ic('shield', 22)}<span><b>Admin video orqali ko‘rgan</b>${day(h.verified_at)}da tekshirilgan. Bu kafolat emas: pul berishdan oldin uyni o‘zingiz ko‘ring.</span></p>` : ''}
      ${mine ? `<a class="btn pri" href="#/elonlarim">E’lonlarimga o‘tish</a>` : `<button class="btn pri donly" data-act="tel">${ic('phone', 20)}Raqamni ko‘rsatish</button><button class="btn sec donly" data-act="dm">${ic('chat', 20)}Yozish</button>`}
      <button class="lnk" id="rp">${ic('flag', 18)}E’lon ustidan shikoyat</button><p class="mut sm">№${h.id}, ${h.published_at ? day(h.published_at) + 'da chiqqan, ' : ''}${h.views} marta ko‘rilgan</p></div>
      ${isAdmin() ? `<div class="card col" id="adb"><h2>Admin</h2><a class="btn sec" href="#/admin/elon/${h.id}">Admin panelda ochish</a><button class="btn dngs" data-act="del">${ic('del', 20)}E’lonni o‘chirish</button></div>` : ''}</aside></div>
    ${sim.length ? `<section class="sim"><h2>O‘xshash uylar</h2><div class="grid">${sim.map(x => card(x)).join('')}</div></section>` : ''}</div>
    ${mine ? '' : `<div class="abar"><span class="abp"><b>${money(h.price)} so‘m</b><span>${fam(h) ? 'oyiga, butun uy' : 'oyiga, bir kishi'}</span></span><button class="btn sec" data-act="dm">${ic('chat', 20)}Yozish</button><button class="btn pri" data-act="tel">${ic('phone', 20)}Raqam</button></div>`}`);
  const gs = $('#gs'), cnt = () => { $('#gc').textContent = getComputedStyle(gs).display === 'grid' ? n + ' ta rasm' : `${Math.round(gs.scrollLeft / gs.clientWidth) + 1} / ${n} rasm`; }; gs.onscroll = cnt; cnt();
  if (real) { gs.onclick = e => { const b = e.target.closest('[data-i]'); if (b) lightbox(h, +b.dataset.i); }; $('#gc').onclick = () => lightbox(h, Math.round(gs.scrollLeft / gs.clientWidth)); }
  $('#gp').onclick = () => gs.scrollBy({ left: -gs.clientWidth, behavior: 'smooth' }); $('#gn').onclick = () => gs.scrollBy({ left: gs.clientWidth, behavior: 'smooth' });
  $('#bk').onclick = goBack; $('#sv').onclick = e => busy(e.currentTarget, () => toggleSave(h, $('#sv')));
  $('#shr').onclick = async () => { const u = { title: T(money(h.price) + ' so‘m') + ', ' + T(h.street), url: location.href }; try { navigator.share ? await navigator.share(u) : (await navigator.clipboard.writeText(u.url), toast('Havola nusxalandi')); } catch { } };
  $$('#view [data-act=tel]').forEach(b => { b.onclick = () => busy(b, () => reveal(h, b)); }); $$('#view [data-act=dm]').forEach(b => { b.onclick = () => h.demo ? toast('Bu namuna e’lon, egasi yo‘q.') : needLogin('Egasiga yozish uchun hisob kerak.') || go(`#/chat/dm/${h.owner}?l=${h.id}`); });
  $('#rp').onclick = () => reportSheet('listing', { p_listing: h.id }); if ($('#adb')) $('#adb').onclick = e => { if (e.target.closest('[data-act=del]')) deleteSheet(h, goBack); };
  let mm = miniMap($('#mm'), h, { st: near[0]?.id });
  $('.near').onclick = e => { const b = e.target.closest('[data-r]'); if (!b || !mm) return; $$('.near button').forEach(x => x.classList.toggle('on', x === b)); walkRoute(h, ST[b.dataset.r]).then(r => { lineTo(mm, r.coords); fitWalk(mm, h, r.coords); $('#mm').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }).catch(() => toast('Yo‘l hozir chizilmadi, birozdan keyin urinib ko‘ring.', true)); };
  if (h.status === 'active' && !mine) { const k = 'v' + h.id; try { if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, 1); SB.rpc('view_listing', { p_id: h.id }).then(() => { }); } } catch { } }
});

route(/^\/saqlangan$/, async ({ live }) => {
  if (!ME) return toLogin(); await loadHomes(true); if (!live()) return; const l = HOMES.filter(h => SAVED.has(h.id));
  view(`<div class="page"><h1>Saqlangan uylar</h1>${l.length ? `<div class="grid">${l.map(h => card(h)).join('')}</div>` : `<div class="card empty"><h2>Hali saqlangan uy yo‘q</h2><p class="mut">Uy sahifasidagi yurakchani bossangiz, shu yerda turadi.</p><a class="btn pri" href="#/">Uylarni ko‘rish</a></div>`}</div>`);
});
