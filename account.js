// account.js: kirish, ro'yxatdan o'tish, profil, e'lon berish, e'lonlarim, reklama, xonadosh anketasi, qoidalar.
'use strict';
const uniSelect = (v, req) => `<select name="university" class="inp"${req ? ' required' : ''}><option value="">Tanlang</option>${UNIS.map(u => `<option value="${esc(u)}"${u === v ? ' selected' : ''}>${esc(u)}</option>`).join('')}</select>`;
const supportLink = () => SETTINGS.support_telegram ? `<a href="https://t.me/${esc(SETTINGS.support_telegram)}" target="_blank" rel="noopener">Telegram: @${esc(SETTINGS.support_telegram)}</a>` : '';
async function afterLogin() {
  await loadMe(); HOMES_AT = 0; let h = '#/'; try { h = sessionStorage.getItem('after') || '#/'; sessionStorage.removeItem('after'); } catch { }
  if (/^#\/(kirish|royxat)/.test(h)) h = '#/'; swap(h);
}
route(/^\/kirish$/, async () => {
  if (ME) return swap('#/');
  view(`<div class="page nar"><form class="card col" id="lf"><h1>Kirish</h1>${field('Login', '<input class="inp" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required>')}${field('Parol', pwInput('name="password" autocomplete="current-password" required'))}
    <button class="btn pri">Kirish</button><p class="mut">Hisobingiz yo‘qmi? <a href="#/royxat">Ro‘yxatdan o‘ting</a>, bepul.</p><details><summary>Parolni unutdim</summary><p class="mut">Saytda email yo‘q, parolni admin tiklab beradi. ${supportLink() || 'Aloqa manzili tez orada shu yerda chiqadi.'}</p></details></form></div>`);
  $('#lf').onsubmit = e => { e.preventDefault(); const v = formData(e.target); busy($('#lf .pri'), async () => { const { error } = await SB.auth.signInWithPassword({ email: v.username.trim().toLowerCase() + '@ijara.invalid', password: v.password }); if (error) throw error; await afterLogin(); }); };
});
route(/^\/royxat$/, async () => {
  if (ME) return swap('#/');
  view(`<div class="page nar"><form class="card col" id="rf"><h1>Ro‘yxatdan o‘tish</h1><div class="fld"><span>Siz kimsiz?</span>${seg('kind', { student: 'Talaba', owner: 'Uy egasi' }, 'student')}</div>
    ${field('Ismingiz', '<input class="inp" name="name" autocomplete="given-name" maxlength="40" required>')}<div class="fld"><span>Jins</span>${seg('gender', { q: 'Ayol', y: 'Erkak' }, '')}<small>Xonadosh faqat bir xil jinsdagilar orasidan taklif qilinadi. Keyin faqat admin o‘zgartiradi.</small></div>
    ${field('Telefon', '<input class="inp" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="90 123 45 67" required>', 'Boshqa foydalanuvchilarga ko‘rinmaydi.')}<div id="unif">${field('Universitet (shart emas)', uniSelect(''))}</div>
    ${field('Login', '<input class="inp" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" pattern="[a-zA-Z0-9_]{3,20}" maxlength="20" required>', 'Lotin harflari, raqam va _ belgisi, 3-20 ta.')}${field('Parol', pwInput('name="password" autocomplete="new-password" minlength="8" maxlength="72" required'), 'Kamida 8 belgi.')}
    <label class="chk"><input type="checkbox" name="agree" required><span><a href="#/qoidalar" target="_blank">Qoidalarga</a> roziman. Xavfsizlik uchun administratorlar saytdagi suhbatlarni ko‘ra olishini bilaman.</span></label>
    <button class="btn pri">Hisob ochish</button><p class="mut">Hisobingiz bormi? <a href="#/kirish">Kiring</a></p></form></div>`);
  const f = $('#rf'); f.onchange = () => { $('#unif').hidden = formData(f).kind === 'owner'; };
  f.onsubmit = e => {
    e.preventDefault(); const v = formData(f), phone = phoneNorm(v.phone); if (!phone) return fieldErr(f, 'phone', ERR.bad_phone); if (!v.gender) return fieldErr(f, 'gender', ERR.bad_gender);
    busy($('#rf .pri'), async () => {
      const u = v.username.trim().toLowerCase(), r = await fetch(SUPABASE_URL + '/functions/v1/signup', { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify({ username: u, password: v.password, name: v.name.trim(), phone, gender: v.gender, kind: v.kind, university: v.kind === 'owner' ? '' : v.university, agree: !!v.agree }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'server');
      const { error } = await SB.auth.signInWithPassword({ email: u + '@ijara.invalid', password: v.password }); if (error) throw error;
      toast('Xush kelibsiz, ' + v.name.trim() + '!'); await afterLogin();
    });
  };
});

// ---------- profil ----------
route(/^\/profil$/, async ({ live }) => {
  if (!ME) return toLogin(); await loadMe(); if (!live() || !ME) return; const m = ME, row = (h, i, t, s) => `<a class="li" href="${h}">${ic(i)}<span>${t}${s ? `<small>${s}</small>` : ''}</span>${ic('next', 18)}</a>`;
  view(`<div class="page nar"><div class="card r0"><span class="ava xl">${initial(m.name)}</span><div><h1>${esc(m.name)}</h1><span class="mut"><span data-raw>@${esc(m.username)}</span>${m.role !== 'user' ? `, <span>${ROLES[m.role]}</span>` : ''}</span></div></div>
    <div class="card lis">${row('#/elonlarim', 'list', 'E’lonlarim')}${row('#/saqlangan', 'heart', 'Saqlangan uylar')}${row('#/sherik/anketa', 'mate', 'Xonadosh anketam')}${row('#/chat/support', 'chat', 'Adminga yozish')}${isStaff() ? row('#/admin', 'shield', isAdmin() ? 'Admin panel' : 'Moderator paneli') : ''}${row('#/qoidalar', 'info', 'Qoidalar va maxfiylik')}</div>
    <form class="card col" id="pf"><h2>Ma’lumotlarim</h2>${field('Ism', `<input class="inp" name="name" maxlength="40" required value="${esc(m.name)}">`)}<div class="fld"><span>Siz kimsiz?</span>${seg('kind', { student: 'Talaba', owner: 'Uy egasi' }, m.kind)}</div>${field('Telefon', `<input class="inp" name="phone" type="tel" required value="${esc(phoneFmt(m.phone))}">`, 'Boshqalarga ko‘rinmaydi. E’londa alohida raqam yoziladi.')}${field('Telegram (shart emas)', `<input class="inp" name="telegram" placeholder="@nom" value="${m.telegram ? '@' + esc(m.telegram) : ''}">`)}${field('Universitet', uniSelect(m.university))}<button class="btn pri">Saqlash</button></form>
    <form class="card col" id="pw"><h2>Parolni almashtirish</h2>${field('Yangi parol', pwInput('name="p" minlength="8" maxlength="72" autocomplete="new-password" required'), 'Kamida 8 belgi.')}<button class="btn sec">Almashtirish</button></form>
    <div class="card col"><button class="btn sec" id="out">Chiqish</button>${m.role === 'boss' ? '' : '<button class="lnk dng" id="del">Hisobimni o‘chirish</button>'}</div></div>`);
  $('#pf').onsubmit = e => { e.preventDefault(); const v = formData(e.target), phone = phoneNorm(v.phone); if (!phone) return fieldErr(e.target, 'phone', ERR.bad_phone); busy($('#pf .pri'), async () => { await rpc('update_profile', { p: { ...v, phone } }); await loadMe(); toast('Saqlandi'); render(); }); };
  $('#pw').onsubmit = e => { e.preventDefault(); busy($('#pw .btn'), async () => { const { error } = await SB.auth.updateUser({ password: formData(e.target).p }); if (error) throw error; e.target.reset(); toast('Parol almashtirildi'); }); };
  $('#out').onclick = async () => { dropDraft(); await SB.auth.signOut(); ME = null; SAVED.clear(); HOMES_AT = 0; go('#/'); };
  if ($('#del')) $('#del').onclick = async () => {
    if (!await ask('Hisobni o‘chirasizmi?', 'E’lonlaringiz, anketangiz va suhbatlaringiz butunlay o‘chadi, qaytarib bo‘lmaydi.', 'Butunlay o‘chirish', true)) return;
    busy($('#del'), async () => { await removePhotos((await rpc('my_listings')).flatMap(l => l.photos)); await rpc('delete_my_account'); await SB.auth.signOut().catch(() => { }); ME = null; toast('Hisob o‘chirildi'); go('#/'); });
  };
});
const removePhotos = async ps => { if (ps.length) await SB.storage.from('photos').remove(ps); };

// ---------- qoralama: yarim qolgan e'lon shu qurilmada saqlanadi (rasmlarsiz) ----------
const draftKey = () => 'qoralama:' + ME?.id;
const readDraft = () => { try { const d = JSON.parse(localStorage.getItem(draftKey())); return d && Date.now() - d.t < 7 * 864e5 ? d : null; } catch { return null; } };
const dropDraft = () => { try { localStorage.removeItem(draftKey()); } catch { } };
function keepDraft(f, pos) {
  const els = () => [...f.elements].filter(e => e.name && e.type !== 'file'), d = readDraft();
  if (d) {
    for (const e of els()) { const v = d.v[e.name]; if (v === undefined) continue; if (e.type === 'radio') e.checked = v === e.value; else if (e.type === 'checkbox') e.checked = Array.isArray(v) && v.includes(e.value); else e.value = v; }
    const n = document.createElement('p'); n.className = 'note'; n.innerHTML = `${ic('info', 20)}<span>Oldin boshlagan e’loningiz tiklandi, rasmlarni qayta qo‘shing. <button type="button" class="tl">Boshidan boshlash</button></span>`; f.firstElementChild.after(n); $('.tl', n).onclick = () => { dropDraft(); render(); };
  }
  let t; const save = () => { clearTimeout(t); t = setTimeout(() => { if (!f.isConnected) return; const v = {}; for (const e of els()) { if (e.type === 'radio') { if (e.checked) v[e.name] = e.value; } else if (e.type === 'checkbox') (v[e.name] ??= []).push(...(e.checked ? [e.value] : [])); else v[e.name] = e.value; } try { localStorage.setItem(draftKey(), JSON.stringify({ t: Date.now(), v, pos: pos() })); } catch { } }, 500); };
  f.addEventListener('input', save); f.addEventListener('change', save);
}

// ---------- e'lon berish ----------
async function shrink(file) {   // 1400px gacha kichraytiradi, GPS va boshqa yashirin ma'lumotlarni olib tashlaydi
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('bad_photo'); }
  const k = Math.min(1, 1400 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close();
  for (const q of [.82, .7, .55, .4]) for (const t of ['image/webp', 'image/jpeg']) { const x = await new Promise(r => c.toBlob(r, t, q)); if (x && x.type === t && x.size < 7e5) return x; }
  throw new Error('bad_photo');
}
route(/^\/elon(?:\/(\d+))?$/, async ({ a: [id], live }) => {
  if (!ME) { setAfter(); view('<div class="page nar"><div class="card empty"><h1>Uyingizni joylang</h1><p class="mut">E’lon bepul, 30 kun turadi. Avval hisob oching.</p><a class="btn pri" href="#/royxat">Ro‘yxatdan o‘tish</a><a class="btn sec" href="#/kirish">Kirish</a></div></div>'); return; }
  let L = null; if (id) { L = (await rpc('my_listings')).find(x => x.id === +id); if (!live()) return; if (!L) throw new Error('not_yours'); }
  const v = L || { price: 0, places_free: 1, places_total: 4, rooms: 2, floor: 1, floors: 4, gender: '', district: '', amenities: [], habits: {}, photos: [], min_months: 1, owner_name: ME.name, phone: ME.phone, resp_phone: ME.phone }, num = (n, l, mn, mx) => field(`<i id="l_${n}">${l}</i>`, `<input class="inp" name="${n}" type="number" inputmode="numeric" min="${mn}" max="${mx}" required value="${v[n]}">`);
  view(`<div class="page nar"><form class="col g22" id="ef"><div><h1>${L ? 'E’lonni tahrirlash' : 'Uyingizni joylang'}</h1><p class="mut">${L ? 'O‘zgartirgandan keyin admin qayta tekshiradi.' : 'To‘ldirish 3 daqiqa, bepul. Keyin admin qo‘ng‘iroq qilib tekshiradi.'}</p></div>
    <section class="card col"><h2>Rasmlar, kamida 3 ta</h2><p class="mut">Xona, oshxona, hammom va kirish eshigi. Birinchisi muqova bo‘ladi.</p><div class="phs" id="phs"></div></section>
    <section class="card col"><h2>Uy qayerda?</h2><p class="mut">Xaritani suring: qizil belgi uy ustida tursin. Talabalar aniq nuqtani emas, taxminiy doirani ko‘radi.</p><div class="pickw"><div id="pm" class="mm tall"></div><span class="pinc" aria-hidden="true"></span><button type="button" class="icb pl" id="ploc" aria-label="Mening joyim">${ic('loc')}</button></div>
      <div class="fld"><span>Tuman</span>${seg('district', DISTRICTS, v.district)}<small>Belgi qo‘yilganda o‘zi tanlanadi. Hozircha faqat shu ikki tumandan e’lon olamiz.</small></div><p class="note bad" id="dwarn" hidden></p>${field('Ko‘cha yoki mavze', `<input class="inp" name="street" maxlength="60" required value="${esc(v.street || '')}" placeholder="Sayram ko‘chasi">`, 'Hammaga ko‘rinadi.')}${field('To‘liq manzil', `<input class="inp" name="address" maxlength="160" required value="${esc(v.address || '')}" placeholder="12-uy, 34-xonadon, 2-yo‘lak">`, 'Faqat admin ko‘radi, tekshirish uchun.')}</section>
    <section class="card col"><h2>Narx va joy</h2><div class="fld"><span>Kimga</span>${seg('gender', GENDER, v.gender)}<small id="gh" hidden>Oilaga uy butunicha beriladi: narxni ham butun uy uchun yozing.</small></div><label class="fld"><span id="prl">${PLB(v.gender)}</span><input class="inp big" name="price" inputmode="numeric" required placeholder="${v.gender === 'o' ? '4 500 000' : '1 200 000'}" value="${v.price ? som(v.price).replace(' so‘m', '') : ''}"></label>
      <div class="two">${num('places_free', 'Bo‘sh joy', 1, 12)}${num('places_total', 'Jami yashaydi', 1, 20)}${num('rooms', 'Xonalar', 1, 12)}${num('min_months', 'Eng kam muddat, oy', 1, 24)}${num('floor', 'Qavat', 0, 40)}${num('floors', 'Uy necha qavatli', 1, 40)}${field('Depozit (so‘m)', `<input class="inp" name="deposit" inputmode="numeric" placeholder="yo‘q" value="${v.deposit ? som(v.deposit).replace(' so‘m', '') : ''}">`)}${field('Qachon bo‘shaydi', `<input class="inp" name="free_from" type="date" value="${v.free_from || ''}">`)}</div>
      <label class="chk"><input type="checkbox" name="utilities"${v.utilities ? ' checked' : ''}><span>Kommunal to‘lov narx ichida</span></label></section>
    <section class="card col"><h2>Uyda nimalar bor</h2><div class="cks">${Object.entries(AMENITIES).map(([k, t]) => `<label><input type="checkbox" name="am" value="${k}"${v.amenities.includes(k) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>${field('Qo‘shimcha (shart emas)', `<textarea name="description" rows="4" maxlength="1000">${esc(v.description || '')}</textarea>`)}</section>
    <section class="card col" id="hbs"><h2>Kim bilan yashaydi</h2>${field('Hozir kimlar yashaydi (shart emas)', `<input class="inp" name="who_lives" maxlength="200" value="${esc(v.who_lives || '')}" placeholder="2 qiz, Inha 2-kurs">`)}<div class="two">${['sleep', 'clean', 'smoke', 'guests'].map(k => field(HABITS[k][0], `<select class="inp" name="h_${k}"><option value="">Aytilmagan</option>${opts(HABITS[k][1], v.habits[k])}</select>`)).join('')}</div></section>
    <section class="card col"><h2>Aloqa, talabalar uchun</h2>${field('Ismingiz', `<input class="inp" name="owner_name" maxlength="40" required value="${esc(v.owner_name)}">`)}${field('Telefon', `<input class="inp" name="phone" type="tel" required value="${esc(phoneFmt(v.phone))}">`, 'Telegram ochilgan raqam. Faqat ro‘yxatdan o‘tganlar tugma bosib ko‘radi.')}</section>
    <section class="card col resp"><h2>Mas’ul shaxs</h2>${field('Ism va familiya', `<input class="inp" name="resp_name" maxlength="80" autocomplete="name" required value="${esc(v.resp_name || '')}" placeholder="Karimov Jasur">`)}${field('Hozir ishlaydigan telefon raqami', `<input class="inp" name="resp_phone" type="tel" inputmode="tel" autocomplete="tel" required value="${esc(phoneFmt(v.resp_phone))}" placeholder="90 123 45 67">`)}
      <p class="note">${ic('phone', 20)}<span><b>Nima uchun kerak?</b> E’lonni saytga qo‘yishdan oldin admin shu raqamga qo‘ng‘iroq qiladi va e’lon haqiqiymi yoki shunchaki ermakka qo‘yilganmi, tekshiradi. Ism-familiya va raqam saytda ko‘rinmaydi, faqat adminlar ko‘radi.</span></p>
      <label class="chk"><input type="checkbox" required><span>Men uy egasiman yoki shu uyda yashayman, makler emasman.</span></label></section>
    <button class="btn pri" id="esub">${L ? 'Saqlash va tekshiruvga yuborish' : 'Tekshiruvga yuborish'}</button></form></div>`);
  const f = $('#ef'); priceInput(f.price); priceInput(f.deposit);
  // rasmlar: {path} yoki {blob, url}
  let P = v.photos.map(p => ({ path: p })); const removed = [];
  const draw = () => {
    $('#phs').innerHTML = P.map((p, i) => `<div class="phx"><img src="${p.path ? photoUrl(p.path) : p.url}" alt="${i + 1}-rasm">${i ? `<button type="button" class="mv" data-f="${i}">Muqova qilish</button>` : '<span class="mv">Muqova</span>'}<button type="button" class="icb" data-d="${i}" aria-label="${i + 1}-rasmni olib tashlash">${ic('x', 16)}</button></div>`).join('') + (P.length < 10 ? `<label class="phx add">${ic('cam', 26)}<span>Rasm qo‘shish</span><input type="file" accept="image/*" multiple id="pfile"></label>` : '');
    const pf = $('#pfile'); if (pf) pf.onchange = async () => { const fs = [...pf.files].slice(0, 10 - P.length); for (const x of fs) { try { const blob = await shrink(x); P.push({ blob, url: URL.createObjectURL(blob) }); draw(); } catch { toast(`“${x.name}” rasmini o‘qib bo‘lmadi.`, true); } } };
  };
  $('#phs').onclick = e => { const d = e.target.closest('[data-d]'), s = e.target.closest('[data-f]'); if (d) { const x = P.splice(+d.dataset.d, 1)[0]; if (x.path) removed.push(x.path); draw(); } if (s) { P.unshift(P.splice(+s.dataset.f, 1)[0]); draw(); } }; draw();
  // joy tanlash
  const D = L ? null : readDraft(); let pos = L ? { lat: L.x_lat, lon: L.x_lon } : D?.pos || null, streetTouched = !!(L || D?.v?.street); f.street.oninput = () => { streetTouched = true; };
  if (MAP_OK) {
    const m = newMap($('#pm'), pos ? { center: [pos.lon, pos.lat], zoom: 17 } : { zoom: 11.5 }); onLeave(() => m.remove()); m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.on('moveend', e => {
      if (!e.originalEvent && !m._mine) return; m._mine = false; const c = m.getCenter(); if (m.getZoom() < 14.5) return; pos = { lat: +c.lat.toFixed(6), lon: +c.lng.toFixed(6) };
      const dk = districtAt(pos.lon, pos.lat), out = !OPEN_D.includes(dk); if (!out) f.elements.district.value = dk; $('#dwarn').hidden = !out; if (out) $('#dwarn').textContent = `Belgi ${dk ? DIST[dk].name + ' tumanida' : 'Toshkentdan tashqarida'} turibdi. Hozircha Mirzo Ulug‘bek va Yunusobod ochiq.`;
      if (streetTouched) return; const p = m.project(c), r = m.queryRenderedFeatures([[p.x - 90, p.y - 90], [p.x + 90, p.y + 90]], { layers: ['road-n'] })[0]?.properties; const n = r && (r['name:uz'] || r['name:latin'] || r.name); if (n) f.street.value = n.slice(0, 60);
    });
    $('#ploc').onclick = e => { const b = e.currentTarget; b.classList.add('wait'); navigator.geolocation?.getCurrentPosition(p => { b.classList.remove('wait'); m._mine = true; m.jumpTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 17 }); }, () => { b.classList.remove('wait'); toast('Joylashuvga ruxsat berilmadi.', true); }, { enableHighAccuracy: true, timeout: 10000 }); };
  } else $('#pm').innerHTML = '<p class="mut pad">Xarita bu brauzerda ochilmadi. E’lonni Chrome yoki Safari orqali bering.</p>';
  if (!L) keepDraft(f, () => pos);
  // oilaga: uy butunicha beriladi, "bo'sh joy" va "kim bilan yashaydi" so'ralmaydi
  const famForm = () => { const o = f.elements.gender.value === 'o'; $('#prl').textContent = PLB(o ? 'o' : ''); f.price.placeholder = o ? '4 500 000' : '1 200 000'; $('#gh').hidden = !o; f.places_free.closest('.fld').hidden = o; $('#hbs').hidden = o; $('#l_places_total').textContent = o ? 'Necha kishi sig‘adi' : 'Jami yashaydi'; if (o) f.places_free.value = 1; };
  $$('[name=gender]', f).forEach(r => { r.onchange = famForm; }); famForm();
  f.onsubmit = e => {
    e.preventDefault(); const x = formData(f), phone = phoneNorm(x.phone), rp = phoneNorm(x.resp_phone), rn = x.resp_name.trim().replace(/\s+/g, ' '), price = digits(x.price), famy = x.gender === 'o';
    if (P.length < 3) { $('#phs').scrollIntoView({ block: 'center' }); return toast(ERR.need_photos, true); } if (!pos) { $('#pm').scrollIntoView({ block: 'center' }); return toast('Xaritani uyingizgacha yaqinlashtirib, belgini uy ustiga qo‘ying.', true); }
    if (!$('#dwarn').hidden) { $('#pm').scrollIntoView({ block: 'center' }); return toast($('#dwarn').textContent, true); } if (!x.district) return fieldErr(f, 'district', 'Tumanni tanlang.'); if (price < 1e5) return fieldErr(f, 'price', 'Narxni so‘mda to‘liq yozing, masalan 1 200 000.'); if (!x.gender) return fieldErr(f, 'gender', 'Uy kimga ekanini tanlang.'); if (!phone) return fieldErr(f, 'phone', ERR.bad_phone); if (!/^\S{2,}( \S{2,})+$/.test(rn)) return fieldErr(f, 'resp_name', ERR.bad_resp_name); if (!rp) return fieldErr(f, 'resp_phone', ERR.bad_resp_phone);
    if (!famy && +x.places_free > +x.places_total) return fieldErr(f, 'places_free', 'Jami kishidan ko‘p bo‘lmaydi.'); if (+x.floor > +x.floors) return fieldErr(f, 'floor', 'Uy qavatidan baland bo‘lmaydi.');
    busy($('#esub'), async () => {
      const b = $('#esub'), t = b.textContent; try {
        for (const [i, p] of P.entries()) if (!p.path) { b.textContent = `Rasm yuklanmoqda: ${i + 1} / ${P.length}`; const path = `${ME.id}/${crypto.randomUUID()}.${p.blob.type === 'image/webp' ? 'webp' : 'jpg'}`; const { error } = await SB.storage.from('photos').upload(path, p.blob, { contentType: p.blob.type, cacheControl: '31536000' }); if (error) throw new Error('bad_photo'); p.path = path; }
        const nid = await rpc('save_listing', { p_id: L ? L.id : null, p: { ...pos, photos: P.map(p => p.path), amenities: $$('[name=am]:checked', f).map(c => c.value), habits: Object.fromEntries(['sleep', 'clean', 'smoke', 'guests'].map(k => [k, x['h_' + k]]).filter(y => y[1])), utilities: !!x.utilities, price, deposit: digits(x.deposit), phone, resp_name: rn, resp_phone: rp, district: x.district, gender: x.gender, street: x.street, address: x.address, places_free: +x.places_free, places_total: +x.places_total, rooms: +x.rooms, floor: +x.floor, floors: +x.floors, min_months: +x.min_months, free_from: x.free_from, who_lives: x.who_lives, description: x.description, owner_name: x.owner_name } });
        if (!L) dropDraft(); await removePhotos(removed).catch(() => { }); toast(`E’lon №${nid} tekshiruvga yuborildi`); HOMES_AT = 0; swap('#/elonlarim');
      } finally { b.textContent = t; }
    });
  };
});

// ---------- e'lonlarim ----------
// reklama arizalari: egasi holatini ko'radi
const packLines = p => [p.top_days && `${p.top_days} kun TOP: qidiruv va filtrda birinchilar qatorida`, p.raises && `${p.raises} marta ro‘yxat tepasiga ko‘tariladi`, p.vip_days && `${p.vip_days} kun VIP: “Sizga mos takliflar”da katta rasm bilan`].filter(Boolean);
const promoTag = s => `<span class="tag ${PROMO[s][1]}">${PROMO[s][0]}</span>`;
const promoRows = os => os.length ? `<ul class="prs">${os.map(o => `<li><span><b>“${esc(o.name)}” reklamasi</b><small>${{ new: 'Admin ko‘rib chiqyapti', approved: `Tasdiqlandi. ${som(o.price)} to‘langach yoqiladi`, active: o.ends_at ? day(o.ends_at) + 'gacha ko‘rinadi' : '', paused: 'Qolgan muddati saqlanadi', done: 'Muddati tugagan', cancelled: '' }[o.status]}</small>${o.status === 'cancelled' && o.reason ? `<small>${esc(o.reason)}</small>` : ''}</span>${promoTag(o.status)}</li>`).join('')}</ul>` : '';
const STAT = { pending: ['Tekshiruvda', 'bl'], active: ['Saytda', 'gn'], rejected: ['Qabul qilinmadi', 'rd'], archived: ['Yopilgan', 'gr'] };
route(/^\/elonlarim$/, async ({ live }) => {
  if (!ME) return toLogin(); const ls = await rpc('my_listings'); if (!live()) return;
  view(`<div class="page nar"><div class="ph1"><h1>E’lonlarim</h1><a class="btn sm acc" href="#/elon">${ic('plus', 18)}Yangi</a></div>${ls.map(l => { const [t, c] = l.expired && l.status === 'active' ? ['Muddati tugagan', 'rd'] : STAT[l.status], soon = l.status === 'active' && new Date(l.expires_at) < Date.now() + 7 * 864e5;
    return `<article class="card col" data-id="${l.id}"><a class="hc flat" href="#/uy/${l.id}"><span class="ph">${cover(l)}</span><span class="tx"><span class="r1"><b class="pr">${money(l.price)} so‘m</b><span class="tag ${c}">${t}</span></span><span>${who(l)}</span><span class="mut el">${esc(l.street)}</span><span class="mut">${l.views} marta ko‘rilgan, ${l.reveals} kishi raqamni ochgan</span>${l.status === 'active' ? `<span class="mut">${day(l.expires_at)}gacha turadi</span>` : ''}</span></a>
      ${l.status === 'pending' ? '<p class="note"><span>Admin mas’ul shaxsga qo‘ng‘iroq qiladi, keyin Telegram orqali video ko‘rsatuv so‘raydi. Uy hujjatini tayyorlab qo‘ying, nusxasi olinmaydi.</span></p>' : ''}${l.status === 'rejected' ? `<p class="note bad"><span>Sabab: ${esc(l.reject_reason)}</span></p>` : ''}${promoRows(l.orders)}
      <div class="acts">${l.status === 'active' && !l.expired && SETTINGS.promo_enabled === 'on' ? `<a class="btn sm acc" href="#/reklama/${l.id}">Reklama qilish</a>` : ''}${soon ? '<button class="btn sm pri" data-a="renew">30 kunga uzaytirish</button>' : ''}${l.status === 'active' ? '<button class="btn sm sec" data-a="quick">Narxni o‘zgartirish</button>' : ''}<a class="btn sm sec" href="#/elon/${l.id}">Tahrirlash</a>${l.status === 'archived' ? '<button class="btn sm sec" data-a="reopen">Qayta ochish</button>' : l.status !== 'rejected' ? '<button class="btn sm sec" data-a="archive">Topshirildi, yopish</button>' : ''}<button class="btn sm dngs" data-a="delete">O‘chirish</button></div></article>`; }).join('') || `<div class="card empty"><h2>Hali e’lon yo‘q</h2><p class="mut">E’lon bepul, 30 kun turadi.</p><a class="btn pri" href="#/elon">E’lon berish</a></div>`}</div>`);
  $('.page').onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const id = +b.closest('[data-id]').dataset.id, l = ls.find(x => x.id === id), act = b.dataset.a;
    if (act === 'quick') return sheet(`<form id="qf" class="col"><h2>${fam(l) ? 'Narxni o‘zgartirish' : 'Narx va bo‘sh joy'}</h2>${field(PLB(l.gender), `<input class="inp big" name="price" inputmode="numeric" value="${som(l.price).replace(' so‘m', '')}">`)}${fam(l) ? `<input type="hidden" name="places" value="${l.places_total}">` : field('Bo‘sh joy', `<input class="inp" name="places" type="number" min="1" max="${l.places_total}" value="${l.places_free}">`)}<button class="btn pri">Saqlash</button></form>`, d => { const f = $('#qf', d); priceInput(f.price); f.onsubmit = ev => { ev.preventDefault(); busy($('.pri', f), async () => { await rpc('quick_update', { p_id: id, p_price: digits(f.price.value), p_places: +f.places.value }); HOMES_AT = 0; d.close(); toast('Saqlandi'); render(); }); }; });
    if (act === 'delete' && !await ask('E’lonni o‘chirasizmi?', 'E’lon va rasmlari butunlay o‘chadi.', 'O‘chirish', true)) return;
    busy(b, async () => { await rpc('listing_action', { p_id: id, p_action: act }); if (act === 'delete') await removePhotos(l.photos).catch(() => { }); HOMES_AT = 0; toast({ renew: '30 kunga uzaytirildi', archive: 'E’lon yopildi', reopen: 'E’lon qayta ochildi', delete: 'O‘chirildi' }[act]); render(); });
  };
});

// ---------- reklama ----------
route(/^\/reklama\/(\d+)$/, async ({ a: [id], live }) => {
  if (!ME) return toLogin(); const [ls, { data: packs }] = await Promise.all([rpc('my_listings'), SB.from('promo_packs').select('*').order('sort')]); if (!live()) return;
  const l = ls.find(x => x.id === +id); if (!l) throw new Error('not_yours'); const has = k => l.orders.some(o => o.pack === k && ['new', 'approved'].includes(o.status)), lines = packLines;
  const pk = (p, main) => `<div class="card col pack${p.key === 'tez' ? ' hot' : ''}"><div class="r1"><h2>${esc(p.name)}</h2><b class="big">${som(p.price)}</b></div>${main ? `<ul class="ams one">${lines(p).map(t => `<li>${ic('ok', 18)}${t}</li>`).join('')}</ul>` : `<p class="mut">${lines(p)[0]}</p>`}<button class="btn ${p.key === 'tez' ? 'acc' : 'sec'}" data-k="${p.key}"${has(p.key) ? ' disabled' : ''}>${has(p.key) ? 'Ariza yuborilgan' : 'Tanlash'}</button></div>`;
  view(`<div class="page nar"><h1>Reklama</h1><p class="mut">E’lon №${l.id}, ${esc(l.street)}, ${money(l.price)} so‘m. Oddiy e’lon bepulligicha qoladi, reklama faqat ko‘proq odam ko‘rishi uchun.</p>${promoRows(l.orders)}${packs.slice(0, 3).map(p => pk(p, 1)).join('')}<h2>Alohida</h2>${packs.slice(3).map(p => pk(p)).join('')}
    <p class="note">${ic('info', 20)}<span>Ariza yuborasiz, admin tasdiqlaydi va suhbatda to‘lov usulini aytadi, to‘lovdan keyin reklama saytda yoqiladi. Holati “E’lonlarim”da ko‘rinib turadi. Reklama e’londa “reklama” deb yoziladi, tekshiruvni chetlab o‘tmaydi va filtrga mos kelmagan odamga ko‘rinmaydi.</span></p></div>`);
  $('.page').onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; const p = packs.find(x => x.key === b.dataset.k); if (!await ask(`“${p.name}” reklamasiga ariza yuborasizmi?`, `Narxi ${som(p.price)}. Hozir pul yechilmaydi, admin suhbatda yozadi.`, 'Ariza yuborish')) return; busy(b, async () => { await rpc('order_promo', { p_listing: l.id, p_pack: p.key }); toast('Ariza yuborildi, holati shu yerda ko‘rinadi'); swap('#/elonlarim'); }); };
});

// ---------- xonadosh ----------
function mateScore(a, b) {   // 100 ballik moslik; sabablarini ham qaytaradi
  let s = 0; const yes = [], no = [], eq = (k, w, soft) => { const x = a[k], y = b[k]; if (x === y || x === 'farqsiz' || y === 'farqsiz') { s += w; if (x === y && x !== 'farqsiz') yes.push(HABITS[k][0].toLowerCase()); } else if (soft?.includes(x + y) || soft?.includes(y + x)) s += w / 2; else no.push(HABITS[k][0].toLowerCase()); };
  eq('sleep', 18); eq('clean', 18); eq('smoke', 16, ['yoqkochada', 'kochadaha']); eq('guests', 8, ['yoqkam', 'kamtez']); eq('social', 6); eq('food', 4);
  const d = Math.abs(a.budget - b.budget) / Math.max(a.budget, b.budget); if (d <= .15) { s += 10; yes.push('budjet'); } else if (d <= .3) s += 5; else no.push('budjet');
  if (!a.districts.length || !b.districts.length || a.districts.some(x => b.districts.includes(x))) { s += 10; if (a.districts.some(x => b.districts.includes(x))) yes.push('tuman'); } else no.push('tuman');
  if (a.university === b.university) { s += 10; yes.unshift('universitet'); } return { s: Math.round(s), yes, no };
}
// anketasi yo'q odamga: nima bo'lishini oldindan ko'rsatamiz
const mateIntro = (lead, btns) => `<div class="page"><div class="mint"><div class="col g22"><div><h1>O‘zingizga mos xonadosh toping</h1><p class="mut sub">${lead}</p></div>
  <ol class="steps"><li><b>14 ta savolga javob bering</b><span>Uyqu, tozalik, chekish, budjet, universitet. 2 daqiqa, bepul.</span></li><li><b>Moslik foizini ko‘ring</b><span>Kim bilan nimangiz bir xil, nimangiz farq qilishi yozib qo‘yiladi. Faqat bir xil jinsdagilar chiqadi.</span></li><li><b>Shu yerda yozishing</b><span>Telefon raqamingiz hech kimga ko‘rinmaydi.</span></li></ol><div class="mbt">${btns}</div></div>
  <div class="card col mate" aria-label="Namuna natija"><div class="r0"><span class="ava">M</span><div><b>Madina, 19 yosh</b><span class="mut">TATU, 2-kurs</span></div><span class="sc hi">87%</span></div><p><span>Uyni birga qidiradi.</span> <span>1,2 mln so‘mgacha, Mirzo Ulug‘bek.</span> <span>Hozirdan, 6 oyga.</span></p><ul class="hb2"><li><span>Uyqu</span>23:00 gacha</li><li><span>Tozalik</span>Har kuni</li><li><span>Chekish</span>Yo‘q</li><li><span>Mehmon</span>Kamdan-kam</li></ul><p class="mut sm"><span>Mos: universitet, tozalik, chekish, budjet.</span> <span>Farq: uyqu.</span></p><span class="tag gr" style="align-self:flex-start">Namuna, haqiqiy odam emas</span></div></div></div>`;
route(/^\/sherik$/, async ({ live }) => {
  if (!ME) return view(mateIntro('Odatlari, budjeti va universiteti sizga yaqin talabalar foizi bilan chiqadi.', '<a class="btn pri" href="#/royxat">Ro‘yxatdan o‘tish</a><a class="btn sec" href="#/kirish">Hisobim bor</a>'));
  view(`<div class="page"><h1>Xonadosh</h1>${skel(3)}</div>`); const r = await rpc('list_mates'); if (!live()) return; const m = r.mine;
  if (!m) return view(mateIntro(r.count ? `Hozir ${r.count} ta ${ME.gender === 'q' ? 'qiz' : 'yigit'} xonadosh qidiryapti. Ularni ko‘rish uchun anketangizni to‘ldiring.` : 'Odatlari, budjeti va universiteti sizga yaqin talabalar foizi bilan chiqadi.', '<a class="btn pri" href="#/sherik/anketa">Anketani to‘ldirish</a>'));
  const l = r.list.map(x => ({ x, ...mateScore(m, x) })).sort((a, b) => b.s - a.s);
  view(`<div class="page"><div class="ph1"><h1>Xonadosh</h1><a class="btn sm sec" href="#/sherik/anketa">Anketam</a></div>${m.active ? '' : `<p class="note">${ic('info', 20)}<span>Anketangiz yashirilgan, boshqalar sizni ko‘rmaydi. <a href="#/sherik/anketa">Yoqish</a></span></p>`}
    ${l.length ? `<div class="grid">${l.map(({ x, s, yes, no }) => `<article class="card col mate"><div class="r0"><span class="ava">${initial(x.name)}</span><div><b>${esc(x.name)}, ${x.age} yosh</b><span class="mut">${esc(x.university)}, ${x.course}-kurs</span></div><span class="sc ${s >= 75 ? 'hi' : s >= 50 ? 'md' : ''}">${s}%</span></div>
      <p>${x.has_home ? '<b>Uyi bor, xonadosh kerak.</b>' : '<span>Uyni birga qidiradi.</span>'} <span>${money(x.budget)} so‘mgacha${x.districts.length ? ', ' + x.districts.map(d => DISTRICTS[d]).join(' yoki ') : ''}${x.station ? ', ' + esc(x.station) + ' yaqini' : ''}.</span> <span>${x.move_in && new Date(x.move_in) > new Date() ? day(x.move_in) + 'dan' : 'Hozirdan'}, ${x.months} oyga.</span></p>
      <ul class="hb2">${Object.keys(HABITS).map(k => `<li><span>${HABITS[k][0]}</span>${esc(HABITS[k][1][x[k]])}</li>`).join('')}</ul>${x.must ? `<p><b>Muhim shart:</b> ${esc(x.must)}</p>` : ''}${x.about ? `<p class="mut">${esc(x.about)}</p>` : ''}
      <p class="mut sm">${yes.length ? `<span>Mos: ${yes.join(', ')}.</span> ` : ''}${no.length ? `<span>Farq: ${no.join(', ')}.</span>` : ''}</p><div class="row2"><button class="btn sec" data-r="${x.user_id}">Shikoyat</button><a class="btn pri" href="#/chat/dm/${x.user_id}">Yozish</a></div></article>`).join('')}</div>` : `<div class="card empty"><h2>Hali mos anketa yo‘q</h2><p class="mut">Siz birinchilardansiz. Yangi anketa qo‘shilsa, shu yerda chiqadi. Do‘stlaringizga ham ayting.</p></div>`}</div>`);
  $('.page').onclick = e => { const b = e.target.closest('[data-r]'); if (b) reportSheet('user', { p_a: b.dataset.r }); };
});
route(/^\/sherik\/anketa$/, async ({ live }) => {
  if (!ME) return toLogin(); const r = await rpc('list_mates'); if (!live()) return;
  const m = r.mine || { course: 1, months: 6, districts: [], university: ME.university || '' }, q = k => `<div class="fld"><span>${HABITS[k][0]}</span>${seg(k, HABITS[k][1], m[k])}</div>`;
  view(`<div class="page nar"><form class="col g22" id="mf"><div><h1>Xonadosh anketasi</h1><p class="mut">Ismingiz, yoshingiz va javoblaringiz faqat ro‘yxatdan o‘tgan, sizga o‘xshab xonadosh qidirayotgan ${ME.gender === 'q' ? 'qizlarga' : 'yigitlarga'} ko‘rinadi. Telefon raqamingiz ko‘rinmaydi.</p></div>
    <section class="card col"><h2>O‘zingiz haqingizda</h2><div class="two">${field('Yosh', `<input class="inp" name="age" type="number" min="16" max="45" required value="${m.age || ''}">`)}${field('Kurs', `<input class="inp" name="course" type="number" min="1" max="7" required value="${m.course}">`)}</div>${field('Universitet', uniSelect(m.university, 1))}<div class="fld"><span>Uyingiz bormi?</span>${seg('has_home', { false: 'Birga qidiramiz', true: 'Uyim bor, odam kerak' }, String(!!m.has_home))}</div></section>
    <section class="card col"><h2>Qidiruv</h2>${field('Budjet, oyiga ko‘pi bilan (so‘m)', `<input class="inp big" name="budget" inputmode="numeric" required placeholder="1 200 000" value="${m.budget ? som(m.budget).replace(' so‘m', '') : ''}">`)}<div class="fld"><span>Tuman</span><div class="cks">${Object.entries(DISTRICTS).map(([k, t]) => `<label><input type="checkbox" name="ds" value="${k}"${m.districts.includes(k) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
      ${field('Qaysi metro yaqini (shart emas)', `<select class="inp" name="station"><option value="">Farqi yo‘q</option>${STATIONS.filter(s => s.t === 'm').map(s => `<option value="${esc(s.name)}"${s.name === m.station ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`)}<div class="two">${field('Qachondan', `<input class="inp" name="move_in" type="date" value="${m.move_in || ''}">`)}${field('Necha oyga', `<input class="inp" name="months" type="number" min="1" max="24" required value="${m.months}">`)}</div></section>
    <section class="card col"><h2>Odatlaringiz</h2>${Object.keys(HABITS).map(q).join('')}</section>
    <section class="card col">${field('Kelisha olmaydigan bitta narsangiz', `<input class="inp" name="must" maxlength="120" value="${esc(m.must || '')}" placeholder="Uyda chekilmasin">`)}${field('Yana nima aytasiz (shart emas)', `<textarea name="about" rows="3" maxlength="300">${esc(m.about || '')}</textarea>`, 'Telefon va manzil yozmang.')}</section>
    <button class="btn pri">Saqlash va mos odamlarni ko‘rish</button>${r.mine ? `<button type="button" class="btn sec" id="hid">${m.active ? 'Anketani yashirish' : 'Anketani yoqish'}</button>` : ''}</form></div>`);
  const f = $('#mf'); priceInput(f.budget);
  f.onsubmit = e => { e.preventDefault(); const v = formData(f); for (const k in HABITS) if (!v[k]) return fieldErr(f, k, 'Birini tanlang.'); if (digits(v.budget) < 1e5) return fieldErr(f, 'budget', 'Budjetni so‘mda to‘liq yozing, masalan 1 200 000.'); busy($('#mf .pri'), async () => { await rpc('save_mate', { p: { ...v, has_home: v.has_home === 'true', budget: digits(v.budget), districts: $$('[name=ds]:checked', f).map(x => x.value) } }); toast('Anketa saqlandi'); swap('#/sherik'); }); };
  if ($('#hid')) $('#hid').onclick = e => busy(e.currentTarget, async () => { await rpc('set_mate_active', { p_on: !m.active }); toast(m.active ? 'Anketa yashirildi' : 'Anketa yoqildi'); render(); });
});

// ---------- qoidalar ----------
route(/^\/qoidalar$/, async () => view(`<div class="page nar"><article class="card doc"><h1>Qoidalar va maxfiylik</h1>
  <h2>E’lonlar</h2><p>E’lonni uy egasi yoki shu uyda yashayotgan talaba beradi. Maklerlarga joy yo‘q: aniqlansa, e’lon o‘chadi va hisob bloklanadi. Bir hisobda ko‘pi bilan 3 ta faol e’lon bo‘ladi, oddiy e’lon bepul va 30 kun turadi.</p><p>Har e’lon chiqishidan oldin admin tekshiradi: mas’ul shaxsga qo‘ng‘iroq, Telegram raqami, rasmlar, jonli video ko‘rsatuv, uy hujjati va narx. “Admin video orqali ko‘rgan” belgisi kafolat emas.</p>
  <h2>Firibgarlikdan saqlaning</h2><p>Uyni o‘zingiz ko‘rmasdan va egasi bilan shartnoma qilmasdan pul bermang. Karta raqami, SMS kod va parolni hech kimga yubormang, saytdagi admin ham so‘ramaydi. Shubhali narsani ko‘rsangiz “Shikoyat” tugmasini bosing.</p>
  <h2>Suhbatlar</h2><p>Xavfsizlik uchun administratorlar va moderatorlar saytdagi suhbatlarni o‘qiy oladi. Kim qaysi suhbatni ochgani yozib boriladi. Moderator faqat o‘qiydi, o‘zgartira olmaydi. Bunga rozi bo‘lmasangiz, saytda yozishmang.</p>
  <h2>Qanday ma’lumot saqlanadi</h2><p>Ism, telefon, jins, universitet, e’lonlar, anketa va suhbatlar. Telefoningiz boshqalarga ko‘rinmaydi, e’londagi raqamni esa ro‘yxatdan o‘tganlar tugma bosib ko‘radi. E’londagi mas’ul shaxsning ism-familiyasi va raqamini faqat adminlar ko‘radi, u tekshirish uchun olinadi. Uyning aniq manzilini faqat admin biladi, xaritada taxminiy doira turadi. Pasport va uy hujjatining nusxasi olinmaydi. Ma’lumotlar Supabase serverida (Yevropa Ittifoqi) saqlanadi va sotilmaydi.</p>
  <h2>O‘chirish</h2><p>Profil sahifasidagi “Hisobimni o‘chirish” tugmasi hisob, e’lon, anketa va suhbatlaringizni butunlay o‘chiradi.</p><p class="mut">Xarita: OpenStreetMap ishtirokchilari, OpenMapTiles, OpenFreeMap. Piyoda yo‘l: OSRM. Oxirgi yangilanish: 2026-yil 26-dekabr.</p></article></div>`));
