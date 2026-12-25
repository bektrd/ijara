// map.js: haqiqiy xarita (OpenStreetMap ma'lumoti, OpenFreeMap plitkalari), pinlar, klasterlar, piyoda yo'l.
'use strict';
const MAP_OK = (() => { try { return !!window.maplibregl && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const HOME_VIEW = { center: [69.3105, 41.3445], zoom: 12.1 };
const OSRM = 'https://routing.openstreetmap.de/routed-foot';

const ZD = 11.2;   // shundan uzoqda tumanlar, yaqinda uylar ko'rinadi
const mapStyle = () => {
  const nm = ['coalesce', ...(LANG === 'ru' ? ['name:ru'] : LANG === 'kr' ? ['name:uz-Cyrl', 'name:ru'] : []).concat('name:uz', 'name:latin', 'name').map(k => ['get', k])], src = { source: 'o' };
  const w = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
  const road = (id, cls, casing, fill, stops, minzoom, extra = 1.6) => {
    const base = { ...src, 'source-layer': 'transportation', type: 'line', minzoom, layout: { 'line-cap': 'round', 'line-join': 'round' }, filter: ['all', ['match', ['get', 'class'], cls, true, false], ['!=', ['get', 'brunnel'], 'tunnel']] };
    return [{ ...base, id: id + '-c', paint: { 'line-color': casing, 'line-width': w(...stops.map((v, i) => i % 2 ? v + extra : v)) } }, { ...base, id, paint: { 'line-color': fill, 'line-width': w(...stops) } }];
  };
  const R = [road('path', ['path', 'track'], '#DAD7CF', '#FFFFFF', [14, .6, 16, 2, 18, 5], 14.2, 1), road('service', ['service'], '#E2DFD8', '#FFFFFF', [13, .5, 15, 2, 17, 8], 13.3, 1.2), road('minor', ['minor'], '#DAD6CD', '#FFFFFF', [11, .6, 13, 2.2, 16, 10], 11.5),
    road('tertiary', ['tertiary'], '#E8D9A8', '#FFF6D6', [11, 1, 13, 3.6, 16, 15], 10.5), road('secondary', ['secondary'], '#EACB78', '#FFEBB0', [11, 1.6, 13, 4.6, 16, 19], 9), road('primary', ['primary', 'trunk', 'motorway'], '#E9BE62', '#FFE09A', [11, 2, 13, 5.6, 16, 22], 6)];
  const fill = (id, layer, color, filter, more = {}) => ({ id, ...src, 'source-layer': layer, type: 'fill', ...(filter ? { filter } : {}), paint: { 'fill-color': color, ...more } });
  const isc = (...c) => ['match', ['get', 'class'], c, true, false];
  return {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { o: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, <a href="https://openmaptiles.org" target="_blank" rel="noopener">OpenMapTiles</a>, <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#F5F4F0' } },
      fill('res', 'landuse', '#F7F6F1', isc('residential')), fill('ind', 'landuse', '#EFEEEB', isc('industrial', 'commercial', 'retail', 'railway', 'military')),
      fill('edu', 'landuse', '#EFEBF6', isc('school', 'university', 'college', 'kindergarten')), fill('hosp', 'landuse', '#FBE9EA', isc('hospital')), fill('cem', 'landuse', '#DCEAD0', isc('cemetery')),
      fill('grass', 'landcover', '#D9EDC4', isc('grass', 'wood', 'farmland'), { 'fill-opacity': .8 }), fill('park', 'park', '#CDE9B4'),
      fill('water', 'water', '#B4DCF2'), { id: 'river', ...src, 'source-layer': 'waterway', type: 'line', paint: { 'line-color': '#B4DCF2', 'line-width': w(11, 1, 14, 3, 17, 9) } },
      ...R.map(r => r[0]), ...R.map(r => r[1]),
      { id: 'rail', ...src, 'source-layer': 'transportation', type: 'line', minzoom: 12, filter: ['all', isc('rail'), ['!=', ['get', 'brunnel'], 'tunnel']], paint: { 'line-color': '#9C9FA6', 'line-width': w(12, 1, 16, 3) } },
      { id: 'rail-d', ...src, 'source-layer': 'transportation', type: 'line', minzoom: 13, filter: ['all', isc('rail'), ['!=', ['get', 'brunnel'], 'tunnel']], paint: { 'line-color': '#FFFFFF', 'line-width': w(12, .5, 16, 1.8), 'line-dasharray': [4, 4] } },
      { ...fill('building', 'building', '#EAE5DD', null, { 'fill-outline-color': '#D9D2C6', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 14.2, 1] }), minzoom: 13.6 },
      { id: 'd-fill', type: 'fill', source: 'dist', paint: { 'fill-color': ['case', ['>', ['coalesce', ['feature-state', 'n'], 0], 0], '#1D4ED8', '#7C86A3'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], ZD - .5, ['case', ['boolean', ['feature-state', 'hover'], false], .55, ['coalesce', ['feature-state', 'o'], .1]], ZD + .5, 0] } },
      { id: 'd-mask', type: 'fill', source: 'mask', paint: { 'fill-color': '#0F172A', 'fill-opacity': .13 } },
      { id: 'd-line', type: 'line', source: 'dist', layout: { 'line-join': 'round' }, paint: { 'line-color': ['case', ['boolean', ['feature-state', 'hover'], false], '#0F172A', '#5B6788'], 'line-width': ['interpolate', ['linear'], ['zoom'], 9, ['case', ['boolean', ['feature-state', 'hover'], false], 3.5, 1.2], 12, ['case', ['boolean', ['feature-state', 'hover'], false], 4, 1.8]], 'line-opacity': ['interpolate', ['linear'], ['zoom'], ZD, .95, 13.5, .4] } },
      { id: 'd-on', type: 'line', source: 'dist', filter: ['==', ['get', 'k'], ''], layout: { 'line-join': 'round' }, paint: { 'line-color': '#1D4ED8', 'line-width': 4 } },
      { id: 'walk-c', type: 'line', source: 'walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 9 } },
      { id: 'walk', type: 'line', source: 'walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1D4ED8', 'line-width': 5, 'line-dasharray': [.1, 1.8] } },
      { id: 'zone', type: 'fill', source: 'zone', paint: { 'fill-color': '#1D4ED8', 'fill-opacity': .18 } }, { id: 'zone-l', type: 'line', source: 'zone', paint: { 'line-color': '#1D4ED8', 'line-width': 2 } },
      { id: 'hn', ...src, 'source-layer': 'housenumber', type: 'symbol', minzoom: 15.6, layout: { 'text-field': ['get', 'housenumber'], 'text-font': ['Noto Sans Regular'], 'text-size': 10.5 }, paint: { 'text-color': '#A39C8E' } },
      { id: 'road-n', ...src, 'source-layer': 'transportation_name', type: 'symbol', minzoom: 13, filter: ['all', ['has', 'name'], ['!', ['in', 'treet', ['to-string', nm]]]], layout: { 'symbol-placement': 'line', 'text-field': nm, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10.5, 17, 13.5] }, paint: { 'text-color': '#6F6A5E', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.4 } },
      { id: 'poi', ...src, 'source-layer': 'poi', type: 'symbol', minzoom: 15, filter: ['all', ['has', 'name'], ['<=', ['get', 'rank'], 25], ['!', isc('railway', 'bus')], ['!', ['in', 'treet', ['to-string', nm]]]], layout: { 'text-field': nm, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8, 'text-padding': 6 }, paint: { 'text-color': '#7A7466', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.3 } },
      { id: 'place', ...src, 'source-layer': 'place', type: 'symbol', minzoom: 11.6, maxzoom: 15.5, filter: isc('city', 'town', 'suburb', 'quarter', 'neighbourhood', 'village'), layout: { 'text-field': nm, 'text-transform': 'uppercase', 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'class'], ['city'], 15, ['suburb', 'town'], 12, 10], 'text-letter-spacing': .06, 'text-max-width': 8 }, paint: { 'text-color': '#8D8AAE', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.4 } }
    ]
  };
};
const EMPTY = { type: 'FeatureCollection', features: [] };
function newMap(el, o = {}) {
  const st = mapStyle(); st.sources.walk = { type: 'geojson', data: EMPTY }; st.sources.zone = { type: 'geojson', data: EMPTY };
  st.sources.dist = { type: 'geojson', data: DIST_GEO, promoteId: 'k' }; st.sources.mask = { type: 'geojson', data: EMPTY };
  const m = new maplibregl.Map({ container: el, style: st, ...HOME_VIEW, minZoom: 9, maxZoom: 18.5, maxBounds: [[68.9, 41.05], [69.75, 41.6]], attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 120, locale: { 'NavigationControl.ZoomIn': 'Kattalashtirish', 'NavigationControl.ZoomOut': 'Kichiklashtirish', 'Map.Title': 'Xarita', 'Marker.Title': 'Belgi', 'AttributionControl.ToggleAttribution': 'Manbalar' }, ...o });
  m.rdy = new Promise(r => m.once('style.load', r)); m.touchZoomRotate.disableRotation();
  el.classList.add('ld'); el.dataset.ld = T('Xarita yuklanmoqda…'); m.once('load', () => el.classList.remove('ld'));
  m.addControl(new maplibregl.AttributionControl({ compact: false }), 'bottom-left');
  return m;
}
const ready = m => m.rdy;
const lineTo = async (m, coords) => { await ready(m); m.getSource('walk')?.setData(coords ? { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } } : EMPTY); };
const circle = (lat, lon, r = 100) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [Array.from({ length: 49 }, (_, i) => { const a = i / 48 * 2 * Math.PI; return [lon + r * Math.sin(a) / (111320 * Math.cos(lat * Math.PI / 180)), lat + r * Math.cos(a) / 111320]; })] } });

// ---------- piyoda vaqt va yo'l (OSRM, piyoda rejimi) ----------
const routeCache = new Map();
async function walkRoute(h, s) {
  const k = h.id + s.id; if (routeCache.has(k)) return routeCache.get(k);
  const r = await fetch(`${OSRM}/route/v1/foot/${h.lon},${h.lat};${s.lon},${s.lat}?overview=full&geometries=geojson`);
  if (!r.ok) throw new Error('fetch'); const j = await r.json(), x = j.routes?.[0]; if (!x) throw new Error('fetch');
  const v = { coords: [[h.lon, h.lat], ...x.geometry.coordinates, [s.lon, s.lat]], min: Math.max(1, Math.round(x.duration / 60)) };
  routeCache.set(k, v); return v;
}
async function walkTimes(lat, lon) {
  const pts = [[lon, lat], ...STATIONS.map(s => [s.lon, s.lat])].map(p => p.join(',')).join(';');
  const r = await fetch(`${OSRM}/table/v1/foot/${pts}?sources=0&annotations=duration`); if (!r.ok) throw new Error('fetch');
  const j = await r.json(), out = {};
  STATIONS.forEach((s, i) => { const d = j.durations?.[0]?.[i + 1]; if (d != null && d <= 7200) out[s.id] = Math.max(1, Math.round(d / 60)); });
  if (!Object.keys(out).length) throw new Error('fetch'); return out;
}
const walkOf = (h, id) => h.walk?.[id];
const nearest = (h, t, n = 1) => STATIONS.filter(s => (!t || s.t === t) && walkOf(h, s.id) != null).sort((a, b) => walkOf(h, a.id) - walkOf(h, b.id)).slice(0, n);

// ---------- asosiy xarita (bir marta yasaladi, sahifalar orasida saqlanadi) ----------
// Uzoqdan: 12 tuman chegarasi, har birida bo'sh joy va o'rtacha narx. Tuman bosilsa, silliq yaqinlashib uylar ochiladi.
const CALM = matchMedia('(prefers-reduced-motion: reduce)'), HOVER = matchMedia('(hover: hover)');
// oilaviy uy narxi butun uyga, shuning uchun talabalar narxi bilan qo'shib o'rtacha olinmaydi
const stats = hs => { const r = hs.filter(h => h.gender !== 'o'), p = r.length ? r : hs; return { n: hs.length, joy: r.reduce((s, h) => s + h.places_free, 0), fam: hs.length - r.length, avg: p.length ? p.reduce((s, h) => s + h.price, 0) / p.length : 0, min: Math.min(...p.map(h => h.price)), demo: hs.filter(h => h.demo).length }; };
const HM = {
  el: null, map: null, homes: [], st: null, sel: null, zone: null, hov: null, over: true, marks: [], stMarks: new Map(), dl: {}, onPick: null, onStation: null, onMany: null, onZone: null,
  pad() { return innerWidth < 900 ? { top: 132, bottom: 92, left: 12, right: 12 } : { top: 136, bottom: 36, left: 40, right: 80 }; },
  mount(host) {
    if (!this.el) {
      this.el = document.createElement('div'); this.el.className = 'mapbox'; host.append(this.el);
      const m = this.map = newMap(this.el, { bounds: CITY_BOX, fitBoundsOptions: { padding: this.pad() } });
      m.rdy.then(() => { this.ok = true; }); m.on('zoom', () => this.level()); m.on('moveend', () => { if (!this.fl) this.settle(); }); m.on('load', () => this.draw());
      ['mousedown', 'wheel', 'touchstart'].forEach(e => m.on(e, () => this.stopFlight()));
      m.on('mousemove', e => this.hover(HOVER.matches && this.over && !this.fl ? this.at(e) : null, e.point)); m.on('mouseout', () => this.hover(null));
      m.on('click', e => { if (e.originalEvent.target.closest?.('button')) return; if (this.over) { const k = this.at(e); if (k) this.enter(k); } else this.onPick?.(null); });
      this.tip = document.createElement('div'); this.tip.className = 'dtip'; this.tip.hidden = true; this.el.append(this.tip);
      for (const s of STATIONS) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'stm ' + s.t; b.innerHTML = `${mark(s)}<span>${esc(s.name)}</span>`; b.setAttribute('aria-label', (s.t === 'm' ? 'Metro: ' : 'Universitet: ') + s.name);
        b.onclick = e => { e.stopPropagation(); this.onStation?.(s.id); };
        this.stMarks.set(s.id, { b, m: new maplibregl.Marker({ element: b, anchor: 'top', offset: [0, -13] }).setLngLat([s.lon, s.lat]).addTo(m) });
      }
      for (const [k, d] of Object.entries(DIST)) {   // sichqoncha uchun ostidagi xarita ishlaydi, tugma klaviatura va ekran o'qigich uchun
        const w = document.createElement('div'), b = document.createElement('button'); w.className = 'dlw'; b.type = 'button'; b.className = 'dl'; w.append(b);
        b.onclick = e => { e.stopPropagation(); this.enter(k); }; b.onfocus = () => this.hover(k, m.project(d.c)); b.onblur = () => this.hover(null); this.dl[k] = b;
        new maplibregl.Marker({ element: w }).setLngLat(d.c).addTo(m);
      }
    } else { host.append(this.el); }
    requestAnimationFrame(() => this.map.resize());
  },
  at(e) { return districtAt(e.lngLat.lng, e.lngLat.lat); },
  set(homes, st, sel) { this.homes = homes; this.st = st; this.sel = sel; this.by = {}; for (const h of homes) (this.by[h.district] ??= []).push(h); this.labels(); this.draw(); },
  labels() {
    const S = Object.fromEntries(Object.keys(DIST).map(k => [k, stats(this.by[k] || [])])), top = Math.max(1, ...Object.values(S).map(s => s.joy + s.fam)); this.S = S;
    for (const [k, d] of Object.entries(DIST)) {
      const s = S[k], b = this.dl[k], open = OPEN_D.includes(k); b.className = 'dl' + (s.n ? ' has' : ''); b._w = (s.joy + s.fam) * 1000 + (open ? 500 : 0);
      b.innerHTML = `<b>${esc(d.name)}</b>` + (s.n ? `<span><i>${s.joy ? s.joy + ' joy' : s.fam + ' uy'}</i> ${s.joy ? 'bo‘sh' : 'oilaga'}</span><span>o‘rtacha ${money(s.avg)}</span>` : open ? '<span>mos uy yo‘q</span>' : ''); b.setAttribute('aria-label', `${d.name} tumani: ${s.n ? `${s.n} ta uy, o‘rtacha ${money(s.avg)} so‘m` : 'uy yo‘q'}. Yaqinlashtirish`);
    }
    locNow(); this.map.rdy.then(() => { for (const k in S) this.map.setFeatureState({ source: 'dist', id: k }, { n: S[k].n, o: S[k].n ? .2 + .22 * (S[k].joy + S[k].fam) / top : .07 }); });
  },
  // tumanlar ustida: chegarasi yonadi, yonida ma'lumot oynasi
  hover(k, p) {
    if (!this.ok) return;
    if (k !== this.hov) { if (this.hov) this.map.setFeatureState({ source: 'dist', id: this.hov }, { hover: false }); if (k) this.map.setFeatureState({ source: 'dist', id: k }, { hover: true }); this.hov = k; this.map.getCanvas().style.cursor = k ? 'pointer' : '';
      if (k) { const s = this.S?.[k]; this.tip.innerHTML = `<b>${esc(DIST[k].name)} tumani</b>` + (s?.n ? `<span>${s.n} ta uy${s.joy ? `, <strong>${s.joy} ta bo‘sh joy</strong>` : ''}</span>${s.fam ? `<span>Oilaga: ${s.fam} ta uy</span>` : ''}<span>O‘rtacha narx: <strong>${money(s.avg)} so‘m</strong></span><span>Eng arzoni: ${money(s.min)} so‘m</span>${s.demo ? `<small>${s.demo === s.n ? 'Hammasi' : s.demo + ' tasi'} namuna e’lon</small>` : ''}` : `<span>${OPEN_D.includes(k) ? 'Mos uy yo‘q' : 'Hozircha uy yo‘q, tez orada'}</span>`); } }
    this.tip.hidden = !k; if (!k) return; locNow(); const w = this.tip.offsetWidth, h = this.tip.offsetHeight, W = this.el.clientWidth, H = this.el.clientHeight;
    this.tip.style.transform = `translate(${Math.round(Math.min(W - w - 8, p.x + 18 + w > W ? p.x - w - 14 : p.x + 18))}px,${Math.round(Math.max(8, Math.min(H - h - 8, p.y + 18)))}px)`;
  },
  level() { const z = this.map.getZoom(), o = z < ZD; this.el.dataset.z = o ? 0 : z < 12.6 ? 1 : z < 13.6 ? 2 : 3; if (o !== this.over) { this.over = o; this.hover(null); if (o) { this.clearMarks(); this.collide(); } } },
  settle() {
    const c = this.map.getCenter(), d = this.zone && DIST[this.zone].main;
    if (this.zone && (this.over || c.lng < d[0][0] || c.lng > d[1][0] || c.lat < d[0][1] || c.lat > d[1][1])) this.setZone(null);
    if (this.over && this.sel) return this.onPick?.(null); this.draw();
  },
  // yozuvlar ustma-ust tushsa: uyi bor tumanniki yoniga suriladi, bo'sh tumanniki yashiriladi
  collide() {
    const placed = []; for (const [k, b] of Object.entries(this.dl).sort((a, c) => c[1]._w - a[1]._w)) {
      const p = this.map.project(DIST[k].c), w = b.offsetWidth / 2 + 2, h = b.offsetHeight / 2 + 2, tries = b._w >= 500 ? [[0, 0], [0, -1.1], [-.5, -1.1], [.5, -1.1], [0, 1.1], [-1.05, 0], [1.05, 0], [0, -2.1], [0, 2.1]] : [[0, 0]];
      const at = tries.map(([x, y]) => [x * w * 2 * .7, y * h * 2 * .7]).find(([x, y]) => !placed.some(q => p.x + x - w < q[2] && p.x + x + w > q[0] && p.y + y - h < q[3] && p.y + y + h > q[1]));
      b.classList.toggle('hid', !at); if (at) { b.style.transform = `translate(${Math.round(at[0])}px,${Math.round(at[1])}px)`; placed.push([p.x + at[0] - w, p.y + at[1] - h, p.x + at[0] + w, p.y + at[1] + h]); }
    }
  },
  setZone(k) {
    if (k === this.zone) return; this.zone = k; const m = this.map;
    m.rdy.then(() => { m.setFilter('d-on', ['==', ['get', 'k'], k || '']); m.getSource('mask').setData(k ? { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[60, 35], [80, 35], [80, 48], [60, 48], [60, 35]], ...DIST[k].rings] } } : EMPTY); }); this.onZone?.(k);
  },
  enter(k) {   // tuman ekranga sig'masa (telefon), uylar turgan qismi markazga olinadi
    this.hover(null); this.sel = null; this.setZone(k); const c = this.map.cameraForBounds(DIST[k].main, { padding: this.pad() }), z = Math.max(c.zoom, ZD + .55), hs = this.by?.[k] || []; let to = c.center;
    if (c.zoom < z && hs.length) { const b = new maplibregl.LngLatBounds(); hs.forEach(h => b.extend([h.lon, h.lat])); to = this.map.cameraForBounds(b, { padding: this.pad(), maxZoom: z }).center; }
    this.flight(to, z);
  },
  city() { this.sel = null; this.setZone(null); const c = this.map.cameraForBounds(CITY_BOX, { padding: this.pad() }); this.flight(c.center, Math.min(c.zoom, ZD - .3), 1300, 24); },
  // GTA'dagidek: bosilgan joyga tortilib, xarita biroz egilib yaqinlashadi va tekislanadi
  flight(center, zoom, ms = 1700, tilt = 46) {
    const m = this.map, M = maplibregl.MercatorCoordinate, a = M.fromLngLat(m.getCenter()), b = M.fromLngLat(center), z0 = m.getZoom(), dz = zoom - z0, id = this.fl = {}, t0 = performance.now(), end = 1 - 2 ** -dz;
    const at = (e, p) => { const k = Math.abs(dz) > .05 ? (1 - 2 ** (-dz * e)) / end : e; m.jumpTo({ center: new M(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k).toLngLat(), zoom: z0 + dz * e, pitch: p }); };
    const done = () => { at(1, 0); this.fl = null; this.level(); this.pop = true; this.draw(); };
    if (CALM.matches) return done(); this.clearMarks();
    const step = () => { if (this.fl !== id) return; const t = Math.min(1, (performance.now() - t0) / ms), e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; if (t >= 1) return done(); at(e, tilt * Math.sin(Math.PI * e)); (document.hidden ? setTimeout : requestAnimationFrame)(step); }; step();
  },
  stopFlight() { if (!this.fl) return; this.fl = null; this.map.jumpTo({ pitch: 0 }); this.level(); },
  clearMarks() { this.marks.forEach(x => x.remove()); this.marks = []; },
  draw() {
    const m = this.map; if (!m || this.fl) return; this.level(); const z = m.getZoom();
    for (const [id, x] of this.stMarks) x.b.classList.toggle('on', id === this.st);
    this.clearMarks(); if (this.over) { this.pop = true; return this.collide(); }
    const pts = this.homes.map(h => ({ h, p: m.project([h.lon, h.lat]) })), used = new Set(), W = this.el.clientWidth, H = this.el.clientHeight;
    const rx = z >= 15.5 ? 34 : z >= 14 ? 62 : 78, ry = z >= 15.5 ? 22 : z >= 14 ? 40 : 62;
    const sel = pts.find(x => x.h.id === this.sel); if (sel) { used.add(sel.h.id); this.pin(sel.h, true); }
    for (const a of pts) {
      if (used.has(a.h.id)) continue; used.add(a.h.id);
      const g = [a]; for (const b of pts) if (!used.has(b.h.id) && Math.abs(a.p.x - b.p.x) < rx && Math.abs(a.p.y - b.p.y) < ry) { g.push(b); used.add(b.h.id); }
      if (a.p.x < -200 || a.p.y < -200 || a.p.x > W + 200 || a.p.y > H + 200) continue;
      g.length === 1 ? this.pin(a.h, false) : this.cluster(g.map(x => x.h));
    }
    this.pop = false;
  },
  put(b, at, o) { const w = document.createElement('div'); w.className = 'mw'; w.append(b); if (this.pop) { b.classList.add('pop'); b.style.animationDelay = Math.min(this.marks.length * 45, 500) + 'ms'; } this.marks.push(new maplibregl.Marker({ element: w, ...o }).setLngLat(at).addTo(this.map)); return w; },
  pin(h, on) {
    const t = this.st ? walkOf(h, this.st) : null, b = document.createElement('button'); b.type = 'button'; b.className = 'pin' + (on ? ' on' : '') + (h.is_top || h.is_vip ? ' top' : '');
    const sub = (this.st ? (t != null ? t + ' daq, ' : '120+ daq, ') : '') + (h.gender === 'o' ? 'oilaga' : h.places_free + ' joy');
    b.innerHTML = `<b>${money(h.price)}</b><span>${sub}</span>`; b.setAttribute('aria-label', `${money(h.price)} so‘m, ${h.street}, ${sub}`);
    b.onclick = e => { e.stopPropagation(); this.onPick?.(h); };
    const w = this.put(b, [h.lon, h.lat], { anchor: 'bottom', offset: [0, -5] }); if (on) w.style.zIndex = 5;
  },
  cluster(hs) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'clu' + (hs.length > 9 ? ' big' : ''); b.textContent = hs.length; b.setAttribute('aria-label', hs.length + ' ta uy, kattalashtirish');
    const c = [hs.reduce((s, h) => s + h.lon, 0) / hs.length, hs.reduce((s, h) => s + h.lat, 0) / hs.length];
    b.onclick = e => {
      e.stopPropagation(); const bb = new maplibregl.LngLatBounds(); hs.forEach(h => bb.extend([h.lon, h.lat]));
      if (this.map.getZoom() > 17.4) return this.onMany?.(hs);
      const cam = this.map.cameraForBounds(bb, { padding: 90, maxZoom: 18 });
      this.map.easeTo({ center: cam?.center || c, zoom: Math.max(this.map.getZoom() + 1.2, Math.min(cam?.zoom ?? 0, 18)), duration: 500 });
    };
    this.put(b, c);
  },
  async route(h, st) { const n = this.rn = (this.rn || 0) + 1; await lineTo(this.map, null); if (!h || !st) return null; try { const r = await walkRoute(h, ST[st]); if (n === this.rn) await lineTo(this.map, r.coords); return r; } catch { return null; } },
  // uy va bekat birga ko'rinsin, ochilgan karta ularni yopib qo'ymasin
  pair(h, s, card = 0) {
    const W = this.el.clientWidth, H = this.el.clientHeight, wide = W > 760, pad = wide ? { top: 150, bottom: 60, left: 450, right: 80 } : { top: 185, bottom: Math.min(card + (innerWidth < 900 ? 44 : 84), H - 185 - 90), left: 56, right: 56 };
    const cam = this.map.cameraForBounds(new maplibregl.LngLatBounds().extend([h.lon, h.lat]).extend([s.lon, s.lat]), { padding: pad, maxZoom: 15.4 });
    if (!cam || cam.zoom < 12.3) return this.fly(h, 14.4, wide ? 0 : -130);
    const c = maplibregl.LngLat.convert(cam.center); Math.abs(cam.zoom - this.map.getZoom()) < 1.4 ? this.map.easeTo({ center: c, zoom: cam.zoom, duration: 600 }) : this.flight(c, cam.zoom);
  },
  fly(p, zoom, dy = 0) {
    const z = Math.max(this.map.getZoom(), zoom); if (z - this.map.getZoom() < 1.4) return this.map.easeTo({ center: [p.lon, p.lat], zoom: z, offset: [0, dy], duration: 600 });
    const c = maplibregl.MercatorCoordinate.fromLngLat([p.lon, p.lat]); c.y -= dy / (512 * 2 ** z); this.flight(c.toLngLat(), z);
  },
  locate(btn) {
    if (!navigator.geolocation) return toast('Brauzer joylashuvni bera olmadi.', true); btn.classList.add('wait');
    navigator.geolocation.getCurrentPosition(p => { btn.classList.remove('wait'); const c = [p.coords.longitude, p.coords.latitude]; if (c[0] < 68.9 || c[0] > 69.75 || c[1] < 41.05 || c[1] > 41.6) return toast('Siz Toshkentdan tashqaridasiz.'); this.me ||= new maplibregl.Marker({ element: Object.assign(document.createElement('div'), { className: 'medot' }) }); this.me.setLngLat(c).addTo(this.map); this.fly({ lon: c[0], lat: c[1] }, 14.5); },
      () => { btn.classList.remove('wait'); toast('Joylashuvga ruxsat berilmadi.', true); }, { enableHighAccuracy: true, timeout: 10000 });
  }
};
// kichik xarita: uy sahifasi (doira) yoki admin (aniq nuqta)
// yo'l, bekat va uy doirasi birga ko'rinsin
function fitWalk(m, h, coords, o = {}) { const bb = new maplibregl.LngLatBounds(), z = circle(h.lat, h.lon); [...coords, ...(z.features?.[0] || z).geometry.coordinates[0]].forEach(c => bb.extend(c)); m.fitBounds(bb, { padding: { top: 34, bottom: 34, left: 46, right: 46 }, maxZoom: 16, ...o }); }
function miniMap(el, h, { exact, st } = {}) {
  if (!MAP_OK) { el.innerHTML = '<p class="mut pad">Xarita bu brauzerda ochilmadi.</p>'; return null; }
  const m = newMap(el, { center: [h.lon, h.lat], zoom: 15, scrollZoom: false, cooperativeGestures: false });
  ready(m).then(() => m.getSource('zone').setData(circle(h.lat, h.lon)));
  if (exact) new maplibregl.Marker({ color: '#C8102E' }).setLngLat(exact).addTo(m);
  for (const s of STATIONS) if (Math.abs(s.lat - h.lat) < .03 && Math.abs(s.lon - h.lon) < .04) { const d = document.createElement('div'); d.className = 'stm z ' + s.t; d.innerHTML = `${mark(s)}<span>${esc(s.name)}</span>`; new maplibregl.Marker({ element: d, anchor: 'top', offset: [0, -13] }).setLngLat([s.lon, s.lat]).addTo(m); }
  onLeave(() => m.remove());
  if (st) walkRoute(h, ST[st]).then(r => { lineTo(m, r.coords); fitWalk(m, h, r.coords, { duration: 0 }); }).catch(() => { });
  return m;
}
