// FOLDCOAST world data and rules. The coast is a paper map: 12 named regions,
// 24 named landmarks, 16 fold seams. Folding one seam brings its far end to
// your feet and unfolds whichever seam was open before it, so the road home
// is never the road out. Pure data + helpers; rendering lives in render.js.
'use strict';

const WORLD = { w: 3600, h: 2600 };
const VIEW = { w: 1280, h: 720 };
const WALK_SPEED = 165;          // px/s on foot
const TRIKE_SPEED = 340;         // px/s on the post trike, roads or not
const SPRINT_MULT = 1.45;        // kite-sprint, drains stamina
const SEAM_REACH = 120;          // how close you must stand to fold a seam
const TASK_REACH = 95;           // pickup / delivery radius at a landmark

// Deterministic scatter so every visit (and every screenshot) is the same coast.
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry(20261224);
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 12 regions in a 4x3 paper grid. Each tints its quadrant of the map.
const REGIONS = [
  { name: 'Saltmarsh Reach',   c: '#9fd8c9', c2: '#7fc7b2' },
  { name: 'Crane Heights',     c: '#b7e3a8', c2: '#93cf82' },
  { name: 'Ember Pines',       c: '#8fcb9b', c2: '#6db37e' },
  { name: 'Glass Dunes',       c: '#f2ddab', c2: '#e6c98c' },
  { name: 'Millbrook Vale',    c: '#cdeaa4', c2: '#aed884' },
  { name: 'Lantern City',      c: '#f6d9b8', c2: '#eec493' },
  { name: 'Riverbend Farms',   c: '#d9ef9e', c2: '#bde07c' },
  { name: 'Foxglove Hollow',   c: '#c3b2e8', c2: '#a58fd6' },
  { name: 'Harbor of Bells',   c: '#cfe8c8', c2: '#a9d6a4' },
  { name: 'Turtle Shoals',     c: '#d8ecc0', c2: '#b5dc9a' },
  { name: 'Orchard Steps',     c: '#f4c6c6', c2: '#e8a3a3' },
  { name: 'Night Market Flats',c: '#c9c2e8', c2: '#a99eda' },
];
function regionAt(x, y) {
  const col = clamp(Math.floor(x / (WORLD.w / 4)), 0, 3);
  const row = clamp(Math.floor(y / (WORLD.h / 3)), 0, 2);
  return REGIONS[row * 4 + col];
}

// 24 named landmarks, two per region. kind drives the drawn silhouette.
const LANDMARKS = [
  ['Brinegate Arch', 420, 430, 'arch'], ['The Listening Reeds', 700, 180, 'reeds'],
  ['The Paper Crane', 1330, 330, 'crane'], ['Kitefall Terrace', 1620, 640, 'terrace'],
  ['Emberwatch Tower', 2280, 300, 'tower'], ['Charcoal Kilns', 2560, 620, 'kiln'],
  ['Mirror Dune', 3120, 360, 'dune'], ['The Sunken Bell', 3340, 700, 'bell'],
  ['Millbrook Mill', 460, 1150, 'mill'], ['Goosebridge', 760, 1420, 'bridge'],
  ['Lantern City Post', 1330, 1180, 'post'], ['The Clock Garden', 1640, 1450, 'clock'],
  ['Riverbend Barn', 2240, 1120, 'barn'], ['Honeycomb Apiary', 2540, 1440, 'apiary'],
  ['Foxglove Chapel', 3100, 1180, 'chapel'], ['The Hollow Oak', 3360, 1480, 'oak'],
  ['Bell Lighthouse', 430, 2050, 'lighthouse'], ['Harbor of Bells', 740, 2320, 'harbor'],
  ['Turtle Shoals', 1320, 2080, 'turtle'], ['Ferry of Small Hours', 1630, 2350, 'ferry'],
  ['Orchard Steps', 2260, 2060, 'orchard'], ['Cider Press Hall', 2550, 2340, 'press'],
  ['Night Market', 3110, 2100, 'market'], ['The Last Tram Stop', 3380, 2380, 'tram'],
].map(([name, x, y, kind], i) => ({ id: i, name, x, y, kind, r: kind === 'crane' ? 120 : 46 }));

// Roads: a hand-laid graph between landmarks (the slow, honest way across).
const ROADS = [
  [0,1],[1,2],[2,3],[3,5],[5,4],[4,6],[6,7],[7,14],[14,15],[15,22],[22,23],
  [0,8],[8,9],[9,10],[10,11],[11,12],[12,13],[13,14],[2,10],[3,11],[5,13],
  [8,16],[9,17],[10,18],[11,19],[12,20],[13,21],[16,17],[17,18],[18,19],
  [19,20],[20,21],[21,22],[16,9],[18,11],[20,13],
];

// 16 fold seams. Each joins two far-apart crease posts. Only ONE seam may be
// open at a time: folding a new one unfolds the old, moving the shortcut.
const SEAMS = [
  ['Harbor crease', 820, 2240, 'Crane crease', 1240, 470],
  ['Dune crease', 3040, 480, 'Mill crease', 560, 1260],
  ['Market crease', 3020, 2210, 'Reeds crease', 640, 300],
  ['Foxglove crease', 3220, 1300, 'Shoals crease', 1420, 2190],
  ['Ember crease', 2180, 420, 'Orchard crease', 2360, 2170],
  ['Lantern crease', 1430, 1290, 'Sunken crease', 3260, 810],
  ['Saltmarsh crease', 330, 540, 'Tram crease', 3300, 2280],
  ['Kitefall crease', 1540, 750, 'Ferry crease', 1740, 2260],
  ['Apiary crease', 2450, 1330, 'Lighthouse crease', 540, 2160],
  ['Terrace crease', 1720, 560, 'Barn crease', 2150, 1230],
  ['Chapel crease', 3010, 1290, 'Goose crease', 860, 1530],
  ['Kiln crease', 2470, 730, 'Turtle crease', 1230, 2190],
  ['Clock crease', 1550, 1560, 'Dune-mirror crease', 3220, 470],
  ['Press crease', 2460, 2250, 'Arch crease', 520, 540],
  ['Oak crease', 3270, 1590, 'Post crease', 1240, 1290],
  ['Vale crease', 370, 1260, 'Night crease', 3200, 2210],
].map(([an, ax, ay, bn, bx, by], i) => ({
  id: i, a: { name: an, x: ax, y: ay }, b: { name: bn, x: bx, y: by },
}));

// The river: blocks feet and trike except at its two bridges; the ferry
// landing and the shoals are where the rowboat tool (R) crosses it.
const RIVER = [[1980, -40], [1900, 420], [2010, 900], [1930, 1350], [2040, 1800], [1960, 2280], [2030, 2660]];
const BRIDGES = [{ x: 1965, y: 1130 }, { x: 1990, y: 2040 }];
function riverDist(x, y) {
  let best = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1);
    best = Math.min(best, dist(x, y, ax + dx * t, ay + dy * t));
  }
  return best;
}
const onBridge = (x, y) => BRIDGES.some(b => dist(x, y, b.x, b.y) < 120);

// 12 deliveries: carry a named parcel landmark to landmark, against par.
const DELIVERIES = [
  ['a jar of harbor bells', 17, 10, 150], ['the miller\u2019s wedding cake', 8, 11, 170],
  ['a crate of clockwork bees', 13, 22, 210], ['the lighthouse keeper\u2019s soup', 10, 16, 200],
  ['one very patient turtle', 18, 14, 230], ['a kite that remembers wind', 3, 7, 220],
  ['twelve jars of orchard cider', 21, 22, 150], ['the foxglove choir\u2019s hymnals', 14, 2, 240],
  ['a bag of glass-dune sand', 6, 12, 230], ['the night market\u2019s moon lanterns', 22, 5, 260],
  ['a reed flute for the marsh', 10, 1, 190], ['the last tram ticket, framed', 23, 2, 280],
].map(([parcel, from, to, par], i) => ({ id: i, parcel, from, to, par }));

// 8 tools, every one wired to a key and a real effect.
const TOOLS = [
  ['Fold', 'F', 'fold the nearest seam; the last fold unfolds'],
  ['Post trike', 'E', 'ride: twice walking speed, anywhere'],
  ['Route pin', 'Click', 'pin a route; the dashed line re-plans live'],
  ['Coast map', 'M', 'full map: regions, seams, route, task'],
  ['Kite-sprint', 'Shift', 'run with the wind while stamina lasts'],
  ['Harbor bell', 'B', 'ring: foxes scatter, neighbours wave'],
  ['Lantern', 'L', 'light the dusk; cranes glint further'],
  ['Rowboat', 'R', 'cross the river where you stand'],
];

// 64 hidden paper cranes, seeded across the coast, off the roads.
const CRANES = [];
while (CRANES.length < 64) {
  const x = 90 + rng() * (WORLD.w - 180), y = 90 + rng() * (WORLD.h - 180);
  if (riverDist(x, y) < 60) continue;
  if (LANDMARKS.some(l => dist(x, y, l.x, l.y) < 90)) continue;
  CRANES.push({ x, y, got: false, bob: rng() * 6.28 });
}
// Scenery scatter: pines, round trees, houses, rocks, flowers, thorn patches.
const TREES = [], HOUSES = [], ROCKS = [], FLOWERS = [], THORNS = [], PATCHES = [];
for (let i = 0; i < 520; i++) {
  const x = 40 + rng() * (WORLD.w - 80), y = 40 + rng() * (WORLD.h - 80);
  if (riverDist(x, y) < 55 || LANDMARKS.some(l => dist(x, y, l.x, l.y) < 110)) continue;
  TREES.push({ x, y, s: 0.7 + rng() * 0.9, pine: x > 1750 && y < 950 ? rng() < 0.8 : rng() < 0.25, hue: rng() });
}
for (const l of LANDMARKS) {
  const n = 3 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.28, d = 95 + rng() * 130;
    const x = clamp(l.x + Math.cos(a) * d, 60, WORLD.w - 60);
    const y = clamp(l.y + Math.sin(a) * d, 60, WORLD.h - 60);
    if (riverDist(x, y) > 70) HOUSES.push({ x, y, s: 0.8 + rng() * 0.6, roof: ['#c65d4e', '#4e7fc6', '#7a5fc0', '#3f9e8a', '#d99a3d'][Math.floor(rng() * 5)] });
  }
}
for (let i = 0; i < 130; i++) ROCKS.push({ x: rng() * WORLD.w, y: rng() * WORLD.h, s: 0.5 + rng() });
for (let i = 0; i < 700; i++) FLOWERS.push({ x: rng() * WORLD.w, y: rng() * WORLD.h, c: ['#fff', '#ffd166', '#ef6f9c', '#b388eb'][Math.floor(rng() * 4)] });
for (let i = 0; i < 26; i++) THORNS.push({ x: 150 + rng() * (WORLD.w - 300), y: 150 + rng() * (WORLD.h - 300), r: 55 + rng() * 60 });
for (let i = 0; i < 240; i++) PATCHES.push({ x: rng() * WORLD.w, y: rng() * WORLD.h, r: 60 + rng() * 170, a: 0.05 + rng() * 0.08 });

// 18 named neighbours who wander the roads and wave when the bell rings.
const NPC_NAMES = ['Mira', 'Tobin', 'Sable', 'Juno', 'Kaito', 'Petra', 'Rook', 'Wren', 'Alba',
  'Fen', 'Ivo', 'Lark', 'Noor', 'Odile', 'Pax', 'Rune', 'Sorin', 'Tilda'];
const NPCS = NPC_NAMES.map((name, i) => {
  const home = LANDMARKS[(i * 7) % LANDMARKS.length];
  return { name, x: home.x + 60, y: home.y + 40, tx: home.x, ty: home.y, wait: rng() * 4,
    c: ['#e5534b', '#4f8fc9', '#7a5fc0', '#3f9e8a', '#d99a3d', '#ef6f9c'][i % 6], wave: 0, phase: rng() * 6.28 };
});
// Foxes drift toward a carried parcel; the bell sends them off.
const FOXES = Array.from({ length: 6 }, (_, i) => ({
  x: 600 + i * 480, y: 500 + (i % 3) * 700, vx: 0, vy: 0, flee: 0, phase: rng() * 6.28,
}));

/** Nearest seam end to (x,y) within reach, as {seam, end:'a'|'b', d} or null. */
function nearestSeamEnd(x, y, reach = SEAM_REACH) {
  let best = null;
  for (const seam of SEAMS) for (const end of ['a', 'b']) {
    const d = dist(x, y, seam[end].x, seam[end].y);
    if (d <= reach && (!best || d < best.d)) best = { seam, end, d };
  }
  return best;
}
/** Walking distance to a point if you fold `seam` from its near end first. */
function foldedDistance(x, y, tx, ty, seam, end) {
  const near = seam[end], far = seam[end === 'a' ? 'b' : 'a'];
  return dist(x, y, near.x, near.y) + dist(far.x, far.y, tx, ty);
}
function inThorns(x, y) { return THORNS.some(t => dist(x, y, t.x, t.y) < t.r); }
function blocked(x, y) {
  if (x < 36 || y < 36 || x > WORLD.w - 36 || y > WORLD.h - 36) return true;
  if (riverDist(x, y) < 46 && !onBridge(x, y)) return true;
  return LANDMARKS.some(l => l.kind !== 'crane' && dist(x, y, l.x, l.y) < 34);
}
