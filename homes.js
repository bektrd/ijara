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
  ...f.am.map(a => [a, AMENITIES[a], { am: f.am.filter(x => x !== a) }]), f.util && ['util', 'Kommunal ichida', { util: false }], f.nodep && ['nodep', 'Depozitsiz', { nodep: false }], f.now && ['now', 'Hozir bo‘sh', { now: false }], f.short && ['short', '3 oygacha ham', { short: false }], f.nosmoke && ['nosmoke', 'Uyda chekilmaydi', { nosmoke: false }]].filter(Boolean);
function matchHomes(list = HOMES, f = F) {
  const q = f.q.trim().toLowerCase();
  return list.filter(h => h.places_free >= f.ppl && (!f.g || h.gender === f.g || h.gender === 'a') && (!f.min || h.price >= f.min) && (!f.max || h.price <= f.max) && (!f.dist || h.district === f.dist)
    && (!f.rooms.length || f.rooms.includes(Math.min(h.rooms, 4))) && f.am.every(a => h.amenities.includes(a)) && (!f.util || h.utilities) && (!f.nodep || !h.deposit) && (!f.now || !h.free_from || new Date(h.free_from) <= new Date())
    && (!f.short || h.min_months <= 3) && (!f.nosmoke || ['yoq', 'kochada'].includes(h.habits?.smoke)) && (!f.near || (walkOf(h, nearest(h, 'm')[0]?.id) ?? 999) <= 10) && (!f.st || !f.walk || (walkOf(h, f.st) ?? 999) <= f.walk) && (!q || (h.street + ' ' + DISTRICTS[h.district]).toLowerCase().includes(q)));
}
// TOP: qidiruvga mos bo'lganlaridan ko'pi bilan 3 tasi tepada, har soatda navbat almashadi
function ranked(list) {
  const by = { new: (a, b) => new Date(b.sort_at) - new Date(a.sort_at), price: (a, b) => a.price - b.price, walk: (a, b) => (walkOf(a, F.st) ?? 999) - (walkOf(b, F.st) ?? 999) }[F.sort === 'walk' && !F.st ? 'new' : F.sort];
  const hr = Math.floor(Date.now() / 36e5), tops = list.filter(h => h.is_top).sort((a, b) => ((a.id * 7919 + hr) % 97) - ((b.id * 7919 + hr) % 97)).slice(0, 3), ids = new Set(tops.map(h => h.id));
  return { tops, rest: list.filter(h => !ids.has(h.id)).sort(by) };
}
const tg = (name, o, on) => `<div class="tgs">${Object.entries(o).map(([k, t]) => `<label><input type="checkbox" name="${name}" value="${k}"${on.includes(k) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
const thou = n => n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : '';
const catForm = () => `<div class="fld"><span>Nechta odamga joy kerak?</span>${seg('ppl', { 0: 'Farqi yo‘q', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5+' }, F.ppl)}<small>2 ni tanlasangiz, 2 va undan ko‘p bo‘sh joyi bor uylar chiqadi.</small></div>
  <div class="fld"><span>Narx, bir kishiga oyiga (so‘m)</span><div class="two"><label class="pre"><i>dan</i><input class="inp" name="min" inputmode="numeric" placeholder="0" value="${thou(F.min)}" aria-label="Eng kam narx"></label><label class="pre"><i>gacha</i><input class="inp" name="max" inputmode="numeric" placeholder="istalgan" value="${thou(F.max)}" aria-label="Eng baland narx"></label></div>
    <div class="rng"><i id="rb"></i><input type="range" id="r1" min="${PMIN}" max="${PMAX}" step="50" value="${F.min ? F.min / 1e3 : PMIN}" aria-label="Eng kam narx, chiziqda"><input type="range" id="r2" min="${PMIN}" max="${PMAX}" step="50" value="${F.max ? F.max / 1e3 : PMAX}" aria-label="Eng baland narx, chiziqda"></div></div>
  <div class="fld"><span>Kimga</span>${seg('g', { '': 'Hammasi', q: 'Qizlarga', y: 'Yigitlarga' }, F.g)}</div>
  <div class="fld"><span>Tuman</span>${seg('dist', { '': 'Hammasi', ...DISTRICTS }, F.dist)}</div>
  <div class="fld"><span>Metro yoki universitet</span><select class="inp" name="st" aria-label="Metro yoki universitet"><option value="">Farqi yo‘q</option>${['m', 'u'].map(t => `<optgroup label="${t === 'm' ? 'Metro' : 'Universitet'}">${STATIONS.filter(s => s.t === t).map(s => `<option value="${s.id}"${s.id === F.st ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select><div id="wkf"${F.st ? '' : ' hidden'}>${seg('walk', { 0: 'Istalgan vaqt', 10: '10 daq', 15: '15 daq', 20: '20 daq', 30: '30 daq' }, F.walk)}</div></div>
  <div class="fld"><span>Xonalar soni</span>${tg('rooms', { 1: '1', 2: '2', 3: '3', 4: '4+' }, F.rooms.map(String))}</div>
  <div class="fld"><span>Shartlar</span>${tg('fl', { near: 'Metroga 10 daqiqa', nodep: 'Depozitsiz', util: 'Kommunal ichida', now: 'Hozir bo‘sh', short: '3 oygacha ham bo‘ladi', nosmoke: 'Uyda chekilmaydi' }, ['near', 'nodep', 'util', 'now', 'short', 'nosmoke'].filter(k => F[k]))}</div>
  <div class="fld"><span>Uyda bo‘lsin</span>${tg('am', AMENITIES, F.am)}</div>`;
function readCat(f) {
  const v = formData(f), all = n => $$(`[name=${n}]:checked`, f).map(x => x.value), fl = all('fl'); let mn = digits(v.min), mx = digits(v.max); if (mn && mx && mn > mx) [mn, mx] = [mx, mn];
  return { ...F, ppl: +v.ppl, g: v.g, dist: v.dist, st: v.st || null, walk: v.st ? +v.walk : 0, min: mn, max: mx, rooms: all('rooms').map(Number), am: all('am'), ...Object.fromEntries(['near', 'nodep', 'util', 'now', 'short', 'nosmoke'].map(k => [k, fl.includes(k)])) };
}
function bindCat(f, onChange) {
  const a = $('#r1', f), b = $('#r2', f), bar = () => { const x = v => (v - PMIN) / (PMAX - PMIN) * 100; $('#rb', f).style.cssText = `left:${x(Math.min(a.value, b.value))}%;right:${100 - x(Math.max(a.value, b.value))}%`; };
  priceInput(f.min); priceInput(f.max); const slide = () => { let x = +a.value, y = +b.value; if (x > y) [x, y] = [y, x]; f.min.value = x <= PMIN ? '' : thou(x * 1e3); f.max.value = y >= PMAX ? '' : thou(y * 1e3); };
  f.addEventListener('input', e => { if (e.target === a || e.target === b) slide(); else if (e.target === f.min || e.target === f.max) { a.value = f.min.value ? digits(f.min.value) / 1e3 : PMIN; b.value = f.max.value ? digits(f.max.value) / 1e3 : PMAX; } $('#wkf', f).hidden = !f.st.value; bar(); onChange(readCat(f)); });
  bar();
}
function filterSheet(done) {
  sheet(`<form id="ff" class="col cat"><div class="shh"><h2>Katalog</h2><button type="button" class="icb" data-close aria-label="Yopish">${ic('x')}</button></div>${catForm()}<div class="row2 stick"><button type="button" class="btn sec" id="fclr">Tozalash</button><button class="btn pri" id="fgo"></button></div></form>`, d => {
    const f = $('#ff', d), show = k => { const n = matchHomes(HOMES, k).length; $('#fgo', d).textContent = n ? n + ' ta uyni ko‘rsatish' : 'Mos uy yo‘q'; }; bindCat(f, show); show(F);
    f.onsubmit = e => { e.preventDefault(); F = readCat(f); saveF(); d.close(); done(); }; $('#fclr', d).onclick = () => { F = { ...F0, sort: F.sort }; saveF(); d.close(); done(); };
  });
}
// tayyor bo'limlar: bir bosishda qidiruv
const CATS = [['1 kishiga joy', { ppl: 1 }], ['2 kishi birga', { ppl: 2 }], ['3 va undan ko‘p', { ppl: 3 }], ['Qizlarga', { g: 'q' }], ['Yigitlarga', { g: 'y' }], ['1 mln so‘mgacha', { max: 1e6 }], ['Metroga 10 daqiqa', { near: true }], ['Depozitsiz', { nodep: true }]];
const catTiles = () => `<div class="tiles2">${CATS.map(([t, f], i) => `<button data-cat="${i}" aria-pressed="${Object.entries(f).every(([k, v]) => F[k] === v) && active().length === 1}"><b>${t}</b><span>${matchHomes(HOMES, { ...F0, ...f }).length} ta uy</span></button>`).join('')}</div>`;
const pickCat = i => { const f = CATS[i][1], on = Object.entries(f).every(([k, v]) => F[k] === v) && active().length === 1; F = { ...F0, st: F.st, sort: F.sort, ...(on ? {} : f) }; saveF(); };
const aChips = () => active().map(([k, t]) => `<button class="ac" data-off="${k}" aria-label="${esc(t)}, olib tashlash">${esc(t)}${ic('x', 16)}</button>`).join('');
const offChip = k => { const x = active().find(a => a[0] === k); if (x) { F = { ...F, ...x[2] }; saveF(); } };
function stationSheet(done) {
  const li = (t, q) => STATIONS.filter(s => s.t === t && s.name.toLowerCase().includes(q)).map(s => `<button type="button" class="li" data-s="${s.id}" aria-pressed="${F.st === s.id}">${mark(s)}<span>${esc(s.name)}</span>${F.st === s.id ? ic('ok') : ''}</button>`).join('');
  sheet(`<div class="shh"><h2>Metro yoki universitet</h2><button class="icb" data-close aria-label="Yopish">${ic('x')}</button></div><p class="mut">Tanlang: har uydan o‘sha joygacha piyoda vaqt chiqadi.</p><input class="inp" id="sq" type="search" placeholder="Nomini yozing" aria-label="Bekat qidirish"><div id="sl" class="lis"></div>`, d => {
    const draw = () => { const q = $('#sq', d).value.trim().toLowerCase().replace(/['’`ʻ]/g, '‘'); const m = li('m', q), u = li('u', q); $('#sl', d).innerHTML = (F.st ? `<button type="button" class="li" data-s="">${ic('x')}<span>Tanlovni bekor qilish</span></button>` : '') + (m ? `<h3>Metro</h3>${m}` : '') + (u ? `<h3>Universitet</h3>${u}` : '') || '<p class="mut">Topilmadi.</p>'; };
    $('#sq', d).oninput = draw; draw(); $('#sl', d).onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; F.st = b.dataset.s || null; if (!F.st) F.walk = 0; saveF(); d.close(); done(F.st); };
  });
}
// ---------- umumiy bo'laklar ----------
function roomArt(seed, i = 0) {   // namuna e'lonlar uchun chizilgan xona (haqiqiy rasm emas)
  const P = [['#E9D9C4', '#B98B5E', '#3E6C8F', '#D86F3C'], ['#DCE6DF', '#A98460', '#5B4B8A', '#C8762F'], ['#E3E3EE', '#9C7B5B', '#3F7D6B', '#C2554A'], ['#F0E4D2', '#A37A52', '#8A4B5E', '#4B7F9C']][(seed + i) % 4];
  const bed = `<rect x="24" y="98" width="14" height="104" rx="4" fill="#7A5230"/><rect x="30" y="146" width="180" height="42" rx="8" fill="#F7F4EE"/><rect x="92" y="140" width="122" height="48" rx="10" fill="${P[2]}"/><rect x="42" y="130" width="50" height="26" rx="10" fill="#FFF"/>`;
  const desk = `<rect x="36" y="142" width="150" height="10" rx="3" fill="#7A5230"/><path d="M48 152v50M174 152v50" stroke="#7A5230" stroke-width="7"/><rect x="70" y="104" width="66" height="38" rx="4" fill="#12213F"/><rect x="96" y="158" width="44" height="12" rx="5" fill="${P[2]}"/><path d="M118 170v32" stroke="#55607A" stroke-width="6"/>`;
  const kit = `<rect x="24" y="126" width="170" height="70" rx="4" fill="${P[2]}"/><rect x="20" y="118" width="178" height="10" rx="3" fill="#F7F4EE"/><rect x="24" y="40" width="112" height="46" rx="4" fill="${P[2]}" opacity=".8"/><circle cx="60" cy="116" r="9" fill="#12213F"/><path d="M80 126v70M136 126v70" stroke="#FFF" stroke-width="2"/>`;
  return `<svg viewBox="0 0 390 236" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Namuna rasm"><rect width="390" height="236" fill="${P[0]}"/><rect y="186" width="390" height="50" fill="${P[1]}"/><rect x="236" y="30" width="104" height="100" fill="#BFE0EE"/><path d="M236 108l30-26 24 18 22-14 28 22v22H236z" fill="#8DBB8C"/><path d="M288 30v100M236 80h104" stroke="#FFF" stroke-width="6"/><path d="M218 22h28v124h-28zM330 22h28v124h-28z" fill="${P[3]}"/>${[bed, desk, kit][i % 3]}</svg>`;
}
const cover = (h, i = 0) => h.photos?.length ? `<img src="${photoUrl(h.photos[i])}" alt="${esc(h.street)}, ${i + 1}-rasm" loading="lazy">` : roomArt(h.id, i);
const badge = h => h.demo ? '<span class="tag gr">Namuna</span>' : h.is_vip ? '<span class="tag ink">VIP, reklama</span>' : h.is_top ? '<span class="tag or">TOP, reklama</span>' : '';
const who = h => h.gender === 'a' ? `${h.places_free} ta joy bo‘sh` : `${GENDER[h.gender]} ${h.places_free} ta joy bo‘sh`;
function walkLine(h) {
  const s = F.st ? ST[F.st] : nearest(h, 'm')[0]; if (!s) return ''; const t = walkOf(h, s.id);
  return `<span class="wl">${mark(s)}<span>${esc(s.name)}</span><b>${t != null ? t + ' daqiqa' : '2 soatdan ko‘p'}</b></span>`;
}
const card = (h, cls = '') => `<a class="hc ${cls}${h.is_top || h.is_vip ? ' pro' : ''}" href="#/uy/${h.id}" data-h="${h.id}"><span class="ph">${cover(h)}</span><span class="tx"><span class="r1"><b class="pr">${money(h.price)} so‘m</b>${badge(h)}</span><span>${who(h)}, ${h.rooms} xona</span><span class="mut">${esc(h.street)}, ${h.floor}/${h.floors}-qavat</span>${walkLine(h)}</span></a>`;
function listHtml(list) {
  const { tops, rest } = ranked(list), all = [...tops, ...rest], vip = list.filter(h => h.is_vip && !tops.includes(h)).slice(0, 2);
  if (!all.length) return `<div class="card empty"><h2>Mos uy topilmadi</h2><p class="mut">Narx chegarasini ko‘taring yoki filtrni tozalang.</p><button class="btn pri" data-act="clear">Filtrni tozalash</button></div>`;
  const c = all.map(h => card(h)); if (vip.length) c.splice(Math.min(6, c.length), 0, `<div class="vip"><h3>Sizga mos takliflar</h3><div class="vgrid">${vip.map(h => card(h, 'wide')).join('')}</div></div>`);
  return c.join('');
}
const demoNote = () => HOMES.some(h => h.demo) ? `<p class="note">${ic('info', 20)}<span>“Namuna” belgili uylar sayt qanday ishlashini ko‘rsatadi, ular haqiqiy emas. Haqiqiy e’lonlar qo‘shilgan sari namunalar olib tashlanadi.</span></p>` : '';

// ---------- 1. XARITA ----------
route(/^\/$/, async ({ live }) => {
  view(`<section class="side" aria-label="Uylar ro‘yxati"><div class="sideh"><h1 id="cnt">Uylar</h1><select id="srt" class="mini" aria-label="Saralash">${opts({ new: 'Yangilari', price: 'Arzonlari', walk: 'Yaqinlari' }, F.sort)}</select></div><div id="slist" class="slist"></div></section>
    <section class="mapw" aria-label="Xarita"><div id="maph"></div>
      <div class="mtop"><button class="cbtn" id="fbtn">${ic('filter', 20)}Katalog<b class="bdg" id="fn" hidden></b></button><button class="srch" id="srch">${ic('search', 20)}<span id="srt2">Metro yoki universitet</span></button></div>
      <div class="chips" id="chips"></div><button class="zpill" id="zp" hidden></button>
      <div class="zoom"><button id="zi" aria-label="Kattalashtirish">${ic('plus')}</button><button id="zo" aria-label="Kichiklashtirish">${ic('minus')}</button><button id="zl" aria-label="Mening joyim">${ic('loc')}</button></div>
      <div id="peek"></div></section>`, 'vmap');
  if (!MAP_OK) $('#maph').innerHTML = `<div class="card empty"><h2>Xarita ochilmadi</h2><p class="mut">Brauzeringiz xaritani qo‘llamaydi. Uylarni ro‘yxatda ko‘ring.</p><a class="btn pri" href="#/uylar">Ro‘yxat</a></div>`;
  let sel = null; const ids = ['biy', 'yun', 'inha', 'push', 'shah', 'tatu'], zone = () => MAP_OK ? HM.zone : null;
  const refresh = () => {
    const l = matchHomes(), z = zone(), zl = z ? l.filter(h => h.district === z) : l; if (sel && !l.some(h => h.id === sel.id)) sel = null;
    $('#cnt').textContent = (z ? DIST[z].name + ': ' : '') + zl.length + ' ta uy'; $('#slist').innerHTML = (zl.length ? demoNote() : '') + (zl.length || !z ? listHtml(zl) : `<div class="card empty"><h2>${esc(DIST[z].name)}da ${OPEN_D.includes(z) ? 'mos uy yo‘q' : 'hozircha uy yo‘q'}</h2><p class="mut">${OPEN_D.includes(z) ? 'Katalogda shartlarni yengillashtiring.' : 'Bu tumanga tez orada boramiz. Hozir Mirzo Ulug‘bek va Yunusobod ochiq.'}</p><button class="btn pri" data-act="city">Butun shahar</button></div>`);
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
      p.className = 'peek'; p.innerHTML = `<a class="cntb" href="#/uylar"><span class="cx"><b>${z ? esc(DIST[z].name) + ': ' : ''}${s.n ? s.n + ' ta uy' : 'uy yo‘q'}</b><span>${!s.n ? (z && !OPEN_D.includes(z) ? 'Tez orada' : 'Shartlarni yengillashtiring') : z ? `o‘rtacha ${money(s.avg)} so‘m${d}` : F.st ? 'Piyoda vaqt: ' + esc(ST[F.st].name) + d : `${s.joy} ta bo‘sh joy${d}`}</span></span>${ic('next', 20)}</a>`; return;
    }
    const h = sel, s = F.st ? ST[F.st] : nearest(h, 'm')[0], t = s && walkOf(h, s.id);
    p.className = 'peek open'; p.innerHTML = `<div class="pk"><button class="icb" id="pkx" aria-label="Yopish">${ic('x')}</button><div class="pkh"><span class="ph">${cover(h)}</span><div><b class="big">${money(h.price)} so‘m</b><span>kishi boshiga, oyiga</span><span class="mut">${esc(h.street)}</span>${badge(h)}</div></div>
      ${s ? `<div class="wrow">${mark(s)}<span>${esc(s.name)}gacha piyoda</span><b>${t != null ? t + ' daqiqa' : '2 soatdan ko‘p'}</b></div>` : ''}
      <dl class="facts"><div><dd>${h.places_free} ta</dd><dt>bo‘sh joy</dt></div><div><dd>${h.gender === 'q' ? 'Qizlar' : h.gender === 'y' ? 'Yigitlar' : 'Hamma'}</dd><dt>jami ${h.places_total} kishi</dt></div><div><dd>${h.rooms}</dd><dt>xona</dt></div><div><dd>${h.floor}/${h.floors}</dd><dt>qavat</dt></div></dl>
      <div class="row2"><button class="btn sec" id="pkp">Raqamni ko‘rsatish</button><a class="btn pri" href="#/uy/${h.id}">Batafsil</a></div></div>`;
    $('#pkx').onclick = () => pick(null); $('#pkp').onclick = e => busy(e.currentTarget, () => reveal(h, $('#pkp')));
  };
  const pick = h => { sel = h; refresh(); if (!MAP_OK) return; if (h) { const s = F.st || nearest(h, 'm')[0]?.id; HM.fly(h, 14.4, innerWidth < 900 ? -130 : 0); HM.route(h, s); } else HM.route(null); };
  const near = () => { if (!MAP_OK) return; HM.route(null); if (F.st) HM.fly(ST[F.st], 13.9); };
  const station = id => { F.st = F.st === id ? null : id; if (!F.st) F.walk = 0; saveF(); sel = null; if (MAP_OK) HM.setZone(null); refresh(); near(); };
  // katalogdan keyin: hamma mos uy bitta tumanda bo'lsa o'sha tumanga, aks holda butun shaharga
  const search = () => { sel = null; const l = matchHomes(), ds = [...new Set(l.map(h => h.district))]; if (!MAP_OK) return refresh(); HM.route(null); if (F.st) { HM.setZone(null); refresh(); near(); } else if (F.dist || (ds.length === 1 && active().length)) { refresh(); HM.enter(F.dist || ds[0]); } else { refresh(); HM.city(); } if (!l.length) toast('Mos uy topilmadi. Bitta-ikkita shartni olib tashlab ko‘ring.'); };
  if (MAP_OK) { HM.mount($('#maph')); HM.onPick = h => pick(h); HM.onStation = station; HM.onZone = () => refresh(); HM.onMany = hs => sheet(`<div class="shh"><h2>Shu joyda ${hs.length} ta uy</h2><button class="icb" data-close aria-label="Yopish">${ic('x')}</button></div><div class="col">${hs.map(h => card(h)).join('')}</div>`); }
  $('#zi').onclick = () => HM.map?.zoomIn(); $('#zo').onclick = () => HM.map?.zoomOut(); $('#zl').onclick = e => MAP_OK && HM.locate(e.currentTarget); $('#zp').onclick = () => { sel = null; HM.route(null); HM.city(); };
  $('#srch').onclick = () => stationSheet(() => { sel = null; if (MAP_OK) HM.setZone(null); refresh(); near(); });
  $('#fbtn').onclick = () => filterSheet(search); $('#srt').onchange = e => { F.sort = e.target.value; saveF(); if (F.sort === 'walk' && !F.st) stationSheet(() => { refresh(); near(); }); refresh(); };
  $('#chips').onclick = e => { const b = e.target.closest('[data-st]'), o = e.target.closest('[data-off]'); if (b) station(b.dataset.st); if (o) { offChip(o.dataset.off); refresh(); } };
  $('#slist').onclick = e => { if (e.target.closest('[data-act=clear]')) { F = { ...F0, sort: F.sort }; saveF(); search(); return; } if (e.target.closest('[data-act=city]')) return HM.city(); const a = e.target.closest('[data-h]'); if (a && MAP_OK && sel?.id !== +a.dataset.h) { e.preventDefault(); pick(HOMES.find(h => h.id === +a.dataset.h)); } };
  onLeave(() => { if (MAP_OK) HM.stopFlight(); }); refresh(); await loadHomes(); if (live()) refresh();
});

// ---------- 2. RO'YXAT: chapda katalog (kompyuter), o'ngda natija ----------
route(/^\/uylar$/, async ({ live }) => {
  view(`<div class="page"><div class="ph1"><h1 id="cnt">Uylar</h1><a class="btn sm ink" href="#/">${ic('map', 18)}Xaritada</a></div><div id="tls"></div>
    <div class="bar"><button class="pill cb" id="bf"></button><button class="pill" id="bst"></button><select class="pill" id="srt" aria-label="Saralash">${opts({ new: 'Yangilari', price: 'Arzonlari', walk: 'Yaqinlari' }, F.sort)}</select><input class="pill" id="qs" type="search" placeholder="Ko‘cha nomi" aria-label="Ko‘cha bo‘yicha qidirish" value="${esc(F.q)}"></div><div class="acs" id="acs"></div>
    <div class="catg"><aside class="card" id="cside" aria-label="Katalog"></aside><div class="col"><div id="note"></div><div id="lst" class="grid"></div></div></div></div>`);
  const results = () => {
    const l = matchHomes(), n = active().length; $('#cnt').textContent = l.length + ' ta uy'; $('#note').innerHTML = demoNote(); $('#lst').innerHTML = listHtml(l); $('#tls').innerHTML = catTiles(); $('#acs').innerHTML = aChips();
    $('#bst').innerHTML = F.st ? mark(ST[F.st]) + esc(ST[F.st].name) : ic('search', 18) + 'Metro, universitet'; $('#bf').innerHTML = ic('filter', 18) + 'Katalog' + (n ? `<b class="bdg">${n}</b>` : '');
  };
  const side = () => { $('#cside').innerHTML = `<form id="cf2" class="col cat"><div class="r1"><h2>Katalog</h2><button type="button" class="lnk" data-act="clear">Tozalash</button></div>${catForm()}</form>`; const f = $('#cf2'); f.onsubmit = e => e.preventDefault(); bindCat(f, k => { F = k; saveF(); results(); }); }, refresh = () => { results(); side(); };
  $('#bst').onclick = () => stationSheet(refresh); $('#bf').onclick = () => filterSheet(refresh); $('#qs').oninput = e => { F.q = e.target.value; saveF(); results(); };
  $('#srt').onchange = e => { F.sort = e.target.value; saveF(); if (F.sort === 'walk' && !F.st) stationSheet(refresh); results(); };
  $('.page').onclick = e => { const c = e.target.closest('[data-cat]'), o = e.target.closest('[data-off]'); if (c) { pickCat(+c.dataset.cat); refresh(); } if (o) { offChip(o.dataset.off); refresh(); } if (e.target.closest('[data-act=clear]')) { F = { ...F0, sort: F.sort }; saveF(); $('#qs').value = ''; refresh(); } };
  await loadHomes(); if (live()) refresh();
});

// ---------- 3. UY SAHIFASI ----------
async function reveal(h, btn) {
  if (h.demo) return toast('Bu namuna e’lon, raqami yo‘q.');
  if (needLogin('Egasining raqami faqat ro‘yxatdan o‘tganlarga ko‘rinadi.')) return;
  const r = await rpc('reveal_phone', { p_id: h.id }), a = document.createElement('a');
  a.className = 'btn acc'; a.href = 'tel:' + r.phone; a.innerHTML = ic('phone', 20) + esc(phoneFmt(r.phone)); btn.replaceWith(a);
}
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
route(/^\/uy\/(\d+)$/, async ({ a: [id], live }) => {
  view('<div class="page"><div class="boot">Yuklanmoqda…</div></div>'); await loadHomes().catch(() => { });
  let h = HOMES.find(x => x.id === +id);
  if (!h) { const { data } = await SB.from('listing_cards').select('*').eq('id', id).maybeSingle(); h = data; }
  if (!live()) return;
  if (!h) return view(`<div class="page nar"><div class="card empty"><h2>Bu e’lon endi yo‘q</h2><p class="mut">Joy topshirilgan yoki muddati tugagan bo‘lishi mumkin.</p><a class="btn pri" href="#/">Boshqa uylarni ko‘rish</a></div></div>`);
  const mine = ME && h.owner === ME.id, near = [...new Set([F.st && ST[F.st], ...nearest(h, 'm', 2), ...nearest(h, 'u', 2)].filter(Boolean))], n = h.photos.length || 3, hb = Object.entries(h.habits || {}).filter(([k]) => HABITS[k]);
  const dt = h.deposit ? 'depozit ' + som(h.deposit) : 'depozit yo‘q', free = h.free_from && new Date(h.free_from) > new Date() ? day(h.free_from) : 'Hozir';
  view(`<div class="page home"><div class="gal"><div class="gs" id="gs" tabindex="0" aria-label="Rasmlar">${Array.from({ length: n }, (_, i) => `<div>${cover(h, i)}</div>`).join('')}</div><button class="icb gb" id="bk" aria-label="Orqaga">${ic('back')}</button><div class="gr2"><button class="icb hrt" id="sv" aria-label="Saqlash" aria-pressed="${SAVED.has(h.id)}">${ic('heart')}</button><button class="icb" id="shr" aria-label="Ulashish">${ic('share')}</button></div>
      <button class="icb gp" id="gp" aria-label="Oldingi rasm">${ic('back')}</button><button class="icb gn" id="gn" aria-label="Keyingi rasm">${ic('next')}</button><span class="gc" id="gc">1 / ${n} rasm</span></div>
    <div class="hgrid"><div class="col g22">
      ${h.status !== 'active' ? `<p class="note">${ic('info', 20)}<span>Bu e’lon hozir faqat sizga ko‘rinadi (${{ pending: 'tekshiruvda', rejected: 'rad etilgan', archived: 'yopilgan' }[h.status]}).</span></p>` : ''}
      ${h.demo ? `<p class="note">${ic('info', 20)}<span>Bu namuna e’lon: uy, egasi va rasmlar haqiqiy emas. Joylashuv va piyoda vaqt xaritadan olingan.</span></p>` : ''}
      <div><div class="r1"><h1>${money(h.price)} so‘m</h1>${badge(h)}</div><p class="mut">kishi boshiga, oyiga. Kommunal ${h.utilities ? 'ichida' : 'alohida'}, ${dt}</p><p class="lead">${who(h)}, ${esc(h.street)} yaqinida</p></div>
      <div class="near">${near.map(s => `<button data-r="${s.id}">${mark(s)}<span>${esc(s.name)}</span><b>${walkOf(h, s.id) != null ? walkOf(h, s.id) + ' daqiqa' : '2 soatdan ko‘p'}</b></button>`).join('') || '<p class="mut">Piyoda vaqt hali hisoblanmagan.</p>'}</div>
      <section><h2>Uy haqida</h2><dl class="facts f3"><div><dd>${h.rooms}</dd><dt>xona</dt></div><div><dd>${h.floor} / ${h.floors}</dd><dt>qavat</dt></div><div><dd>${free}</dd><dt>bo‘shaydi</dt></div><div><dd>${h.places_total}</dd><dt>jami kishi</dt></div><div><dd>${h.min_months} oy</dd><dt>eng kam muddat</dt></div><div><dd>${DISTRICTS[h.district]}</dd><dt>tuman</dt></div></dl>
        ${h.amenities.length ? `<ul class="ams">${h.amenities.map(x => `<li>${ic('ok', 18)}${esc(AMENITIES[x] || x)}</li>`).join('')}</ul>` : ''}${h.description ? `<p class="desc">${esc(h.description)}</p>` : ''}</section>
      ${h.who_lives || hb.length ? `<section><h2>Kim bilan yashaysiz</h2>${h.who_lives ? `<p>${esc(h.who_lives)}</p>` : ''}<div class="hbs">${hb.map(([k, v]) => `<div><span>${HABITS[k][0]}</span><b>${esc(HABITS[k][1][v] || v)}</b></div>`).join('')}</div></section>` : ''}
      <section><h2>Joylashuvi</h2><div class="mm" id="mm"></div><p class="mut sm">Doira ichida. Aniq manzilni egasi ko‘rishga kelishganda aytadi.</p></section></div>
    <aside><div class="card own"><div class="r0"><span class="ava">${initial(h.owner_name)}</span><div><b>${esc(h.owner_name)}</b><span class="mut">Uy egasi</span></div></div>
      ${h.verified_at ? `<p class="ver">${ic('shield', 22)}<span><b>Admin video orqali ko‘rgan</b>${day(h.verified_at)}da tekshirilgan. Bu kafolat emas: pul berishdan oldin uyni o‘zingiz ko‘ring.</span></p>` : ''}
      ${mine ? `<a class="btn pri" href="#/elonlarim">E’lonlarimga o‘tish</a>` : `<button class="btn acc" id="rv">${ic('phone', 20)}Raqamni ko‘rsatish</button><button class="btn sec" id="wr">${ic('chat', 20)}Yozish</button>`}
      <button class="lnk" id="rp">${ic('flag', 18)}E’lon ustidan shikoyat</button><p class="mut sm">№${h.id}, ${h.published_at ? day(h.published_at) + 'da chiqqan, ' : ''}${h.views} marta ko‘rilgan</p></div></aside></div></div>`);
  const gs = $('#gs'); gs.onscroll = () => { $('#gc').textContent = `${Math.round(gs.scrollLeft / gs.clientWidth) + 1} / ${n} rasm`; };
  $('#gp').onclick = () => gs.scrollBy({ left: -gs.clientWidth, behavior: 'smooth' }); $('#gn').onclick = () => gs.scrollBy({ left: gs.clientWidth, behavior: 'smooth' });
  $('#bk').onclick = () => history.length > 1 ? history.back() : go('#/'); $('#sv').onclick = e => busy(e.currentTarget, () => toggleSave(h, $('#sv')));
  $('#shr').onclick = async () => { const u = { title: money(h.price) + ' so‘m, ' + h.street, url: location.href }; try { navigator.share ? await navigator.share(u) : (await navigator.clipboard.writeText(u.url), toast('Havola nusxalandi')); } catch { } };
  if (!mine) { $('#rv').onclick = e => busy(e.currentTarget, () => reveal(h, $('#rv'))); $('#wr').onclick = () => h.demo ? toast('Bu namuna e’lon, egasi yo‘q.') : needLogin('Egasiga yozish uchun hisob kerak.') || go(`#/chat/dm/${h.owner}?l=${h.id}`); }
  $('#rp').onclick = () => reportSheet('listing', { p_listing: h.id });
  let mm = miniMap($('#mm'), h, { st: near[0]?.id });
  $('.near').onclick = e => { const b = e.target.closest('[data-r]'); if (!b || !mm) return; $$('.near button').forEach(x => x.classList.toggle('on', x === b)); walkRoute(h, ST[b.dataset.r]).then(r => { lineTo(mm, r.coords); const bb = new maplibregl.LngLatBounds(); r.coords.forEach(c => bb.extend(c)); mm.fitBounds(bb, { padding: 44, maxZoom: 16 }); $('#mm').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }).catch(() => toast('Yo‘l hozir chizilmadi, birozdan keyin urinib ko‘ring.', true)); };
  if (h.status === 'active' && !mine) { const k = 'v' + h.id; try { if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, 1); SB.rpc('view_listing', { p_id: h.id }).then(() => { }); } } catch { } }
});

route(/^\/saqlangan$/, async ({ live }) => {
  if (!ME) return toLogin(); await loadHomes(true); if (!live()) return; const l = HOMES.filter(h => SAVED.has(h.id));
  view(`<div class="page"><h1>Saqlangan uylar</h1>${l.length ? `<div class="grid">${l.map(h => card(h)).join('')}</div>` : `<div class="card empty"><h2>Hali saqlangan uy yo‘q</h2><p class="mut">Uy sahifasidagi yurakchani bossangiz, shu yerda turadi.</p><a class="btn pri" href="#/">Uylarni ko‘rish</a></div>`}</div>`);
});
