// map.js: haqiqiy xarita (OpenStreetMap ma'lumoti, OpenFreeMap plitkalari), pinlar, klasterlar, piyoda yo'l.
'use strict';
const MAP_OK = (() => { try { return !!window.maplibregl && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const HOME_VIEW = { center: [69.3105, 41.3445], zoom: 12.1 };
const HOME_BOX = [[69.278, 41.316], [69.344, 41.376]];   // Mirzo Ulug'bek va Yunusoboddagi asosiy hudud
const OSRM = 'https://routing.openstreetmap.de/routed-foot';

const mapStyle = () => {
  const nm = ['coalesce', ['get', 'name:uz'], ['get', 'name:latin'], ['get', 'name']], src = { source: 'o' };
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
      { id: 'walk-c', type: 'line', source: 'walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 9 } },
      { id: 'walk', type: 'line', source: 'walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#E4570F', 'line-width': 5, 'line-dasharray': [.1, 1.8] } },
      { id: 'zone', type: 'fill', source: 'zone', paint: { 'fill-color': '#FF7A2F', 'fill-opacity': .2 } }, { id: 'zone-l', type: 'line', source: 'zone', paint: { 'line-color': '#E4570F', 'line-width': 2 } },
      { id: 'hn', ...src, 'source-layer': 'housenumber', type: 'symbol', minzoom: 15.6, layout: { 'text-field': ['get', 'housenumber'], 'text-font': ['Noto Sans Regular'], 'text-size': 10.5 }, paint: { 'text-color': '#A39C8E' } },
      { id: 'road-n', ...src, 'source-layer': 'transportation_name', type: 'symbol', minzoom: 13, filter: ['all', ['has', 'name'], ['!', ['in', 'treet', ['to-string', nm]]]], layout: { 'symbol-placement': 'line', 'text-field': nm, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10.5, 17, 13.5] }, paint: { 'text-color': '#6F6A5E', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.4 } },
      { id: 'poi', ...src, 'source-layer': 'poi', type: 'symbol', minzoom: 15, filter: ['all', ['has', 'name'], ['<=', ['get', 'rank'], 25], ['!', isc('railway', 'bus')], ['!', ['in', 'treet', ['to-string', nm]]]], layout: { 'text-field': nm, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8, 'text-padding': 6 }, paint: { 'text-color': '#7A7466', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.3 } },
      { id: 'place', ...src, 'source-layer': 'place', type: 'symbol', minzoom: 9, maxzoom: 15.5, filter: isc('city', 'town', 'suburb', 'quarter', 'neighbourhood', 'village'), layout: { 'text-field': nm, 'text-transform': 'uppercase', 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'class'], ['city'], 15, ['suburb', 'town'], 12, 10], 'text-letter-spacing': .06, 'text-max-width': 8 }, paint: { 'text-color': '#8D8AAE', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.4 } }
    ]
  };
};
const EMPTY = { type: 'FeatureCollection', features: [] };
function newMap(el, o = {}) {
  const st = mapStyle(); st.sources.walk = { type: 'geojson', data: EMPTY }; st.sources.zone = { type: 'geojson', data: EMPTY };
  const m = new maplibregl.Map({ container: el, style: st, ...HOME_VIEW, minZoom: 9, maxZoom: 18.5, maxBounds: [[68.9, 41.05], [69.75, 41.6]], attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 120, ...o });
  m.rdy = new Promise(r => m.once('style.load', r)); m.touchZoomRotate.disableRotation();
  el.classList.add('ld'); m.once('load', () => el.classList.remove('ld'));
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
const HM = {
  el: null, map: null, homes: [], st: null, sel: null, marks: [], stMarks: new Map(), onPick: null, onStation: null, onMany: null,
  mount(host) {
    if (!this.el) {
      this.el = document.createElement('div'); this.el.className = 'mapbox'; host.append(this.el);
      this.map = newMap(this.el, { bounds: HOME_BOX, fitBoundsOptions: { padding: innerWidth < 900 ? { top: 150, bottom: 110, left: 24, right: 40 } : { top: 130, bottom: 60, left: 60, right: 80 } } });
      this.map.on('moveend', () => this.draw()); this.map.on('load', () => this.draw());
      this.map.on('click', e => { if (!e.originalEvent.target.closest?.('button')) this.onPick?.(null); });
      for (const s of STATIONS) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'stm ' + s.t; b.innerHTML = `${mark(s)}<span>${esc(s.name)}</span>`; b.setAttribute('aria-label', (s.t === 'm' ? 'Metro: ' : 'Universitet: ') + s.name);
        b.onclick = e => { e.stopPropagation(); this.onStation?.(s.id); };
        this.stMarks.set(s.id, { b, m: new maplibregl.Marker({ element: b, anchor: 'top', offset: [0, -13] }).setLngLat([s.lon, s.lat]).addTo(this.map) });
      }
    } else { host.append(this.el); }
    requestAnimationFrame(() => this.map.resize());
  },
  set(homes, st, sel) { this.homes = homes; this.st = st; this.sel = sel; this.draw(); },
  draw() {
    const m = this.map; if (!m) return; const z = m.getZoom();
    this.el.dataset.z = z < 11.3 ? 0 : z < 12.6 ? 1 : z < 13.6 ? 2 : 3;
    for (const [id, x] of this.stMarks) x.b.classList.toggle('on', id === this.st);
    this.marks.forEach(x => x.remove()); this.marks = [];
    const pts = this.homes.map(h => ({ h, p: m.project([h.lon, h.lat]) })), used = new Set(), W = this.el.clientWidth, H = this.el.clientHeight;
    const rx = z >= 15.5 ? 34 : z >= 14 ? 62 : 78, ry = z >= 15.5 ? 22 : z >= 14 ? 40 : 62;
    const sel = pts.find(x => x.h.id === this.sel); if (sel) { used.add(sel.h.id); this.pin(sel.h, true); }
    for (const a of pts) {
      if (used.has(a.h.id)) continue; used.add(a.h.id);
      const g = [a]; for (const b of pts) if (!used.has(b.h.id) && Math.abs(a.p.x - b.p.x) < rx && Math.abs(a.p.y - b.p.y) < ry) { g.push(b); used.add(b.h.id); }
      if (a.p.x < -200 || a.p.y < -200 || a.p.x > W + 200 || a.p.y > H + 200) continue;
      g.length === 1 ? this.pin(a.h, false) : this.cluster(g.map(x => x.h));
    }
  },
  pin(h, on) {
    const t = this.st ? walkOf(h, this.st) : null, b = document.createElement('button'); b.type = 'button'; b.className = 'pin' + (on ? ' on' : '') + (h.is_top || h.is_vip ? ' top' : '');
    const sub = (this.st ? (t != null ? t + ' daq, ' : '120+ daq, ') : '') + h.places_free + ' joy';
    b.innerHTML = `<b>${money(h.price)}</b><span>${sub}</span>`; b.setAttribute('aria-label', `${money(h.price)} so‘m, ${h.street}, ${sub}`);
    b.onclick = e => { e.stopPropagation(); this.onPick?.(h); };
    this.marks.push(new maplibregl.Marker({ element: b, anchor: 'bottom', offset: [0, -5] }).setLngLat([h.lon, h.lat]).addTo(this.map));
    if (on) b.style.zIndex = 5;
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
    this.marks.push(new maplibregl.Marker({ element: b }).setLngLat(c).addTo(this.map));
  },
  async route(h, st) { const n = this.rn = (this.rn || 0) + 1; await lineTo(this.map, null); if (!h || !st) return null; try { const r = await walkRoute(h, ST[st]); if (n === this.rn) await lineTo(this.map, r.coords); return r; } catch { return null; } },
  fly(p, zoom, dy = 0) { this.map.easeTo({ center: [p.lon, p.lat], zoom: Math.max(this.map.getZoom(), zoom), offset: [0, dy], duration: 600 }); },
  locate(btn) {
    if (!navigator.geolocation) return toast('Brauzer joylashuvni bera olmadi.', true); btn.classList.add('wait');
    navigator.geolocation.getCurrentPosition(p => { btn.classList.remove('wait'); const c = [p.coords.longitude, p.coords.latitude]; if (c[0] < 68.9 || c[0] > 69.75 || c[1] < 41.05 || c[1] > 41.6) return toast('Siz Toshkentdan tashqaridasiz.'); this.me ||= new maplibregl.Marker({ element: Object.assign(document.createElement('div'), { className: 'medot' }) }); this.me.setLngLat(c).addTo(this.map); this.map.easeTo({ center: c, zoom: 14.5 }); },
      () => { btn.classList.remove('wait'); toast('Joylashuvga ruxsat berilmadi.', true); }, { enableHighAccuracy: true, timeout: 10000 });
  }
};
// kichik xarita: uy sahifasi (doira) yoki admin (aniq nuqta)
function miniMap(el, h, { exact, st } = {}) {
  if (!MAP_OK) { el.innerHTML = '<p class="mut pad">Xarita bu brauzerda ochilmadi.</p>'; return null; }
  const m = newMap(el, { center: [h.lon, h.lat], zoom: 15, scrollZoom: false, cooperativeGestures: false });
  ready(m).then(() => m.getSource('zone').setData(circle(h.lat, h.lon)));
  if (exact) new maplibregl.Marker({ color: '#C8102E' }).setLngLat(exact).addTo(m);
  for (const s of STATIONS) if (Math.abs(s.lat - h.lat) < .03 && Math.abs(s.lon - h.lon) < .04) { const d = document.createElement('div'); d.className = 'stm z ' + s.t; d.innerHTML = `${mark(s)}<span>${esc(s.name)}</span>`; new maplibregl.Marker({ element: d, anchor: 'top', offset: [0, -13] }).setLngLat([s.lon, s.lat]).addTo(m); }
  onLeave(() => m.remove());
  if (st) walkRoute(h, ST[st]).then(r => { lineTo(m, r.coords); const bb = new maplibregl.LngLatBounds(); r.coords.forEach(c => bb.extend(c)); m.fitBounds(bb, { padding: 44, maxZoom: 16, duration: 0 }); }).catch(() => { });
  return m;
}
