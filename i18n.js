// i18n.js: uch til. Kod HAMMA matnni o'zbek lotinida yozadi, tarjima shu yerda, ekranga chiqish paytida bo'ladi:
//   kr (ЎЗБ): kir() avtomatik kirillga o'giradi, lug'at kerak emas;
//   ru (РУС): ru.js lug'ati. Lug'atda yo'q matn o'zbekcha qoladi.
// Odam yozgan xabarlar (data-raw) tarjima qilinmaydi. Kodda matn yig'ilganda esa T(matn) ishlatiladi (sarlavha, ulashish).
const LANGS = { uz: 'O‘ZB', ru: 'РУС', kr: 'ЎЗБ' };
let LANG = 'uz'; try { const l = localStorage.getItem('til'); if (LANGS[l]) LANG = l; } catch { }
document.documentElement.lang = { uz: 'uz', ru: 'ru', kr: 'uz-Cyrl' }[LANG];
let RU = {}, RUP = [];   // ru.js to'ldiradi
const LANG_READY = LANG !== 'ru' ? Promise.resolve() : new Promise(res => { const s = document.createElement('script'); s.src = 'ru.js' + (document.currentScript.src.match(/\?.*/)?.[0] || ''); s.onload = s.onerror = res; document.head.append(s); });

// ---------- lotin → kirill ----------
const KIR1 = { a: 'а', b: 'б', c: 'с', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'х', y: 'й', z: 'з' };
const KIRW = { yanvar: 'январь', fevral: 'февраль', aprel: 'апрель', iyun: 'июнь', iyul: 'июль', sentabr: 'сентябрь', oktabr: 'октябрь', noyabr: 'ноябрь', dekabr: 'декабрь', parol: 'пароль', mebel: 'мебель', profil: 'профиль' };   // faqat qo'shimchasiz so'z
const KIRS = [[/konditsioner/gi, 'кондиционер'], [/farmatsevtika/gi, 'фармацевтика'], [/sentabr/gi, 'сентябр'], [/oktabr/gi, 'октябр'], [/filtr/gi, 'фильтр'], [/Telegram[’']/g, 'Телеграм'], [/Tuzel/g, 'Тузель']];
const KEEP = /https?:\/\/\S+|t\.me\/\S+|@\w+|Wi-Fi|OpenStreetMap|OpenMapTiles|OpenFreeMap|Supabase|OSRM|Chrome|Safari|JavaScript|Tashkent International University|Green University|\bVIP\b|\bemail\b/g;
const caseOf = (src, out) => src === src.toUpperCase() && src !== src.toLowerCase() && src.replace(/[^A-Za-z]/g, '').length > 1 ? out.toUpperCase() : src[0] !== src[0].toLowerCase() ? out[0].toUpperCase() + out.slice(1) : out;
function kirPart(s) {
  for (const [re, to] of KIRS) s = s.replace(re, m => caseOf(m, to));
  s = s.replace(/[A-Za-z]+(?![\w‘’'ʻ`])/g, w => KIRW[w.toLowerCase()] ? caseOf(w, KIRW[w.toLowerCase()]) : w);
  const two = (re, to) => { s = s.replace(re, m => m === m.toUpperCase() && /[A-Z]/.test(m[0]) && m.replace(/[^A-Za-z]/g, '').length > 1 ? to.toUpperCase() : m[0] === m[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to); };
  two(/yo[‘’'ʻ`]/gi, 'йў'); two(/o[‘’'ʻ`]/gi, 'ў'); two(/g[‘’'ʻ`]/gi, 'ғ'); two(/sh/gi, 'ш'); two(/ch/gi, 'ч'); two(/yo/gi, 'ё'); two(/yu/gi, 'ю'); two(/ya/gi, 'я'); two(/ye/gi, 'е');
  s = s.replace(/(?<=[\p{L}])[‘’'ʻ`](?=\p{L})/gu, 'ъ').replace(/(?<!\p{L})e/gu, 'э').replace(/(?<!\p{L})E/gu, 'Э');
  return s.replace(/[A-Za-z]/g, c => { const l = c.toLowerCase(), k = KIR1[l]; return c === l ? k : k.toUpperCase(); });
}
function kir(s) { let out = '', at = 0; for (const m of s.matchAll(KEEP)) { out += kirPart(s.slice(at, m.index)) + m[0]; at = m.index + m[0].length; } return out + kirPart(s.slice(at)); }
// ruscha imlo: qidiruv va ko'cha nomlari uchun soddalashtirilgan kirill
const RUL = { қ: 'к', ғ: 'г', ҳ: 'х', ў: 'у', Қ: 'К', Ғ: 'Г', Ҳ: 'Х', Ў: 'У' };
const kirRu = s => kir(s).replace(/[қғҳўҚҒҲЎ]/g, c => RUL[c]);
const norm = s => kirRu(String(s)).toLowerCase().replace(/[ъь’‘']/g, '').replace(/-/g, ' ').replace(/ё/g, 'е').replace(/э/g, 'е').trim();   // "Сайрам", "Sayram", "sayram" bir xil topiladi

// ---------- ruscha: aniq matn, keyin qoliplar ----------
// qolip: {n} son, {m} pul ("1,2 mln"), {d} sana, {t} vaqt, {s} istalgan matn, {k} ko'cha nomi, {l} vergulli ro'yxat. Javobda $1, $2 va [1|дом|дома|домов]
const MON = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'], MONR = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const PH = { n: '(\\d[\\d ]*(?:\\+)?)', m: '(\\d+(?:,\\d+)? (?:mln|ming))', d: `((?:\\d{4}-yil )?\\d{1,2}-(?:${MON.join('|')}))`, t: `((?:(?:\\d{4}-yil )?\\d{1,2}-(?:${MON.join('|')}), )?\\d\\d:\\d\\d)`, s: '(.+?)', k: '([^,№.:]+?)', l: '(.+?)' };
const dateRu = s => s.replace(new RegExp(`(?:(\\d{4})-yil )?(\\d{1,2})-(${MON.join('|')})`), (_, y, d, m) => `${d} ${MONR[MON.indexOf(m)]}${y ? ' ' + y : ''}`);
const PCONV = { n: s => s, m: s => s.replace('mln', 'млн').replace('ming', 'тыс.'), d: dateRu, t: dateRu, s: s => ru(s), k: s => RU[s] || kirRu(s), l: s => s.split(', ').map(ru).join(', ') };
const plural = (n, a, b, c) => { n = Math.abs(parseInt(String(n).replace(/\D/g, ''), 10)) || 0; const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x > 1 && x < 5 && (y < 12 || y > 14) ? b : c; };
let RUX = null; const RUC = new Map(), MISS = new Set();
function ru(s) {
  const key = s.replace(/\u00a0/g, ' '), hit = RU[key]; if (hit !== undefined) return hit; if (RUC.has(key)) return RUC.get(key);
  RUX ??= RUP.map(([a, b]) => { const t = []; return [new RegExp('^' + a.replace(/[.*+?^$()|[\]\\/]/g, '\\$&').replace(/\{(\w)\}/g, (_, k) => { t.push(k); return PH[k]; }) + '$'), b, t]; });
  let out = s; for (const [re, b, t] of RUX) { const m = key.match(re); if (!m) continue; const v = m.slice(1).map((x, i) => PCONV[t[i]](x)); out = b.replace(/\[(\d)\|([^|\]]*)\|([^|\]]*)\|([^\]]*)\]/g, (_, i, x, y, z) => plural(m[i], x, y, z)).replace(/\$(\d)/g, (_, i) => v[i - 1]); break; }
  if (out === s && /[A-Za-z]{2}/.test(s)) MISS.add(key); if (RUC.size > 4000) RUC.clear(); RUC.set(key, out); return out;
}
const T = LANG === 'uz' ? s => s : s => { s = String(s); const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/); return m[2] ? m[1] + (LANG === 'kr' ? kir(m[2]) : ru(m[2])) + m[3] : s; };
// bazadagi avtomatik xabarlar tarjima qilinadi, odam yozgani o'z holicha qoladi
const sysT = s => /^(E’loningiz \(№|“[^”]+” reklama|Reklama so‘rovi: )/.test(s) ? T(s) : s;

// ---------- ekrandagi matnni o'girish (chizilishdan oldin, bir zumda) ----------
const LATTR = ['placeholder', 'aria-label', 'title', 'alt'];
function loc(root) {
  if (LANG === 'uz' || !root) return;
  const one = n => { const p = n.parentElement; if (!p || p.closest('[data-raw],script,style,noscript,textarea')) return; const v = n.nodeValue; if (!/[A-Za-z]/.test(v)) return; const t = T(v); if (t !== v) n.nodeValue = t; };
  const attrs = e => { for (const a of LATTR) { const v = e.getAttribute(a); if (v && /[A-Za-z]/.test(v)) { const t = T(v); if (t !== v) e.setAttribute(a, t); } } };
  if (root.nodeType === 3) return one(root); if (root.nodeType !== 1) return;
  attrs(root); root.querySelectorAll(LATTR.map(a => `[${a}]`).join()).forEach(attrs);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const all = []; while ((n = w.nextNode())) all.push(n); all.forEach(one);
}
let LOB = null;
const locRun = rs => { for (const r of rs) { if (r.type === 'childList') r.addedNodes.forEach(loc); else if (r.type === 'characterData') loc(r.target); else { const e = r.target, v = e.getAttribute(r.attributeName); if (v && /[A-Za-z]/.test(v)) { const t = T(v); if (t !== v) e.setAttribute(r.attributeName, t); } } } LOB.takeRecords(); };
const locNow = () => { if (LOB) locRun(LOB.takeRecords()); };   // o'lchamdan oldin (xarita yozuvlari) darhol o'girish
if (LANG !== 'uz') { LOB = new MutationObserver(locRun); LANG_READY.then(() => { loc(document.body); LOB.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: LATTR }); }); }

// ---------- til tugmalari ----------
const langSeg = () => `<div class="lng" role="group" aria-label="Til">${Object.entries(LANGS).map(([k, t]) => `<button type="button" data-lang="${k}" data-raw lang="${{ uz: 'uz', ru: 'ru', kr: 'uz-Cyrl' }[k]}" aria-pressed="${k === LANG}">${t}</button>`).join('')}</div>`;
const langSel = () => `<select class="mini lngs" aria-label="Til">${Object.entries(LANGS).map(([k, t]) => `<option value="${k}" data-raw${k === LANG ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
async function setLang(k) {
  if (k === LANG || !LANGS[k]) return;
  if (document.querySelector('#phs .phx:not(.add)') && !await ask('Til almashsinmi?', 'Yozganlaringiz saqlanadi, lekin rasmlarni qayta qo‘shasiz.', 'Almashtirish')) return document.querySelectorAll('.lngs').forEach(s => { s.value = LANG; });
  try { localStorage.setItem('til', k); } catch { } location.reload();
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-lang]'); if (b) setLang(b.dataset.lang); });
document.addEventListener('change', e => { if (e.target.matches?.('.lngs')) setLang(e.target.value); });
