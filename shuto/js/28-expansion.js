/* SHUTO / EDENFALL | Route 1 and Hanamachi.
   A highway leaves the north edge of the city, runs under the mountain ring in
   the Mizuho tunnel and crosses open country to the old town of Hanamachi.
   Same conventions as the city: metres, forward is -Z, right is +X, roads at y=0.
   Everything here is procedural: no network requests and no image files.

   Integration points (kept small on purpose):
   - globalThis.SHUTO_WORLD   collision, recovery, district names, minimap, cover
   - window.createExpansion   called from main.js with the scene and the surface */
(() => {
'use strict';
const T = THREE;
const {abs, min, max, sin, cos, atan2, hypot, sqrt, floor, round, PI, exp} = Math;
const TAU = PI * 2;
const clamp = (x, a, b) => max(a, min(b, x));
const sat = x => clamp(x, 0, 1);
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;

// Deterministic randomness so the world is identical on every start.
let seed = 20261221;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const range = (a, b) => a + (b - a) * rnd();
const pick = list => list[floor(rnd() * list.length)];
function hash2(x, z) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const xi = floor(x), zi = floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) {
  let f = 0, a = .5;
  for (let i = 0; i < 4; i++) { f += a * vnoise(x, z); x *= 2.03; z *= 2.03; a *= .5; }
  return f / .9375;
}

/* ------------------------------------------------------------------ route */
// Control points. The first three run straight up the x=0 street; the last two
// only carry terrain past the town.
const CP = [
  [0, -560], [0, -700], [0, -900], [40, -1450], [200, -2000], [420, -2550],
  [560, -3250], [480, -4000], [150, -4700], [-250, -5400], [-420, -6200],
  [-250, -7000], [120, -7700], [260, -8700], [120, -9600], [-250, -10400],
  [-350, -11200], [-150, -12000], [200, -12800],
  // Shiokaze coast: the sea opens up on the right.
  [450, -13600], [650, -14500], [620, -15400], [420, -16300], [260, -17200], [300, -18100],
  // Approach and town.
  [300, -19000], [300, -19700], [300, -20100], [300, -20900], [300, -21800], [300, -23000], [300, -24400]
];
const curve = new T.CatmullRomCurve3(CP.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal');
curve.arcLengthDivisions = 8000;
const LENGTH = curve.getLength();
const DS = 4;
const N = Math.ceil(LENGTH / DS);
const step = LENGTH / N;
const PX = new Float64Array(N + 1), PZ = new Float64Array(N + 1);
const FX = new Float64Array(N + 1), FZ = new Float64Array(N + 1);
curve.getSpacedPoints(N).forEach((p, i) => { PX[i] = p.x; PZ[i] = p.z; });
for (let i = 0; i <= N; i++) {
  const a = max(0, i - 1), b = min(N, i + 1);
  const dx = PX[b] - PX[a], dz = PZ[b] - PZ[a], l = hypot(dx, dz) || 1;
  FX[i] = dx / l; FZ[i] = dz / l;
}
// Right of the forward direction (fx,fz) is (-fz,fx): forward -Z gives right +X.
function frame(s, o, out = {}) {
  const f = clamp(s / step, 0, N), i = min(N - 1, floor(f)), k = f - i;
  const fx = lerp(FX[i], FX[i + 1], k), fz = lerp(FZ[i], FZ[i + 1], k), l = hypot(fx, fz) || 1;
  out.fx = fx / l; out.fz = fz / l;
  out.x = lerp(PX[i], PX[i + 1], k) - out.fz * o;
  out.z = lerp(PZ[i], PZ[i + 1], k) + out.fx * o;
  out.yaw = atan2(out.fx, -out.fz);
  return out;
}
// Yaw that turns an object's local +X along / across the road at frame p.
const alongYaw = p => atan2(-p.fz, p.fx);
const acrossYaw = p => atan2(-p.fx, -p.fz);
// mesh.rotation.y that makes a plane (normal +Z) face back towards drivers heading along +s.
const faceBack = p => atan2(-p.fx, -p.fz);
function nearestSample(x, z) {
  let best = Infinity, bi = 0;
  for (let i = 0; i <= N; i += 4) { const d = (PX[i] - x) ** 2 + (PZ[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
  for (let i = max(0, bi - 4); i <= min(N, bi + 4); i++) { const d = (PX[i] - x) ** 2 + (PZ[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
  return bi;
}
const sOf = (x, z) => nearestSample(x, z) * step;
let firstOut = 0; while (firstOut < N && PZ[firstOut] > -641) firstOut++;
const S_ROAD = firstOut * step;                       // ribbon starts where the city ground ends
let firstEdge = 0; while (firstEdge < N && PZ[firstEdge] > -600) firstEdge++;
const S_EDGE = firstEdge * step;                      // collision corridor starts in the last city block
let ringExit = 0; while (ringExit < N && hypot(PX[ringExit], PZ[ringExit]) < 2010) ringExit++;
const S_GATE = sOf(300, -20100);
const S_PLAZA = sOf(300, -20680);
const TOWN = {x0: 120, x1: 480, z0: -20860, z1: -20090};
const sections = {
  tunnel1: [sOf(0, -935), ringExit * step],
  paddy: [ringExit * step + 160, sOf(150, -4700) - 150],
  river: (sOf(150, -4700) + sOf(-250, -5400)) / 2,
  forest: [sOf(-250, -5400) - 120, sOf(120, -7700) - 40],
  tunnel2: [sOf(120, -7700) + 60, sOf(260, -8700) + 60],
  lake: [sOf(260, -8700) + 260, sOf(-250, -10400) + 120],
  sakura: [sOf(-250, -10400) + 200, sOf(200, -12800)],
  coast: [sOf(200, -12800) + 150, sOf(300, -18100)],
  approach: [sOf(300, -18400), S_GATE]
};
const tunnels = [sections.tunnel1, sections.tunnel2];
// City districts along Route 1. side: which sides are built up (-1 left, 1 right).
const DISTRICTS = [
  {s0: S_ROAD + 8, s1: sections.tunnel1[0] - 30, zone: 1, fl: [3, 9], tower: .25, sides: [-1, 1], name: ['KITA-AOBA', '北青葉']},
  {s0: sections.tunnel1[1] + 50, s1: sections.river - 105, zone: 0, fl: [4, 15], tower: 1, sides: [-1, 1], name: ['SHIN-MIZUHO', '新瑞穂']},
  {s0: sections.river + 105, s1: sections.tunnel2[0] - 50, zone: 1, fl: [3, 11], tower: .7, sides: [-1, 1], name: ['SUGIMACHI', '杉町']},
  {s0: sections.tunnel2[1] + 50, s1: sections.lake[1], zone: 2, fl: [2, 8], tower: .35, sides: [1], name: ['KAGAMI BAY', '鏡湾']},
  {s0: sections.lake[1], s1: sections.coast[0], zone: 3, fl: [1, 6], tower: .3, sides: [-1, 1], name: ['SAKURA ROAD', '桜街道']},
  {s0: sections.coast[0], s1: sections.coast[1], zone: 2, fl: [3, 10], tower: .5, sides: [-1], name: ['SHIOKAZE COAST', '潮風海岸']},
  {s0: sections.coast[1], s1: S_GATE - 60, zone: 3, fl: [1, 4], tower: .1, sides: [-1, 1], name: ['SANDŌ', '参道']}
];
const districtAt = s => DISTRICTS.find(d => s >= d.s0 && s <= d.s1);
function urban(s, o) {
  let k = 0;
  for (const d of DISTRICTS) if (d.sides.includes(Math.sign(o) || 1)) k = max(k, smooth(d.s0 - 60, d.s0, s) * (1 - smooth(d.s1, d.s1 + 60, s)));
  return k;
}
const inRange = (s, [a, b]) => s >= a && s <= b;
const zone = (s, [a, b], r) => smooth(a - r, a, s) * (1 - smooth(b, b + r, s));

/* ------------------------------------------------------------------ terrain */
function mountain(s, a) {
  let m = 0;
  for (const [s0, s1] of tunnels) {
    const ramp = 6 + a * .9;
    m = max(m, smooth(s0 - ramp, s0 + 26, s) * (1 - smooth(s1 - 26, s1 + ramp, s)));
  }
  return m;
}
function heightAt(s, o) {
  const a = abs(o);
  const edge = s > S_GATE - 20 ? 10.6 : 16.6;
  if (a < edge) {
    if (inRange(s, [S_GATE - 40, LENGTH])) return -.05;
    return a < 1 ? -.35 : -.05;
  }
  if (a < edge + 1.6) return .06;
  const p = frame(s, o, tmpF);
  const away = smooth(18, 95, a), far = smooth(60, 520, a);
  const n1 = fbm(p.x * .0042 + 11, p.z * .0042 - 7), n2 = fbm(p.x * .011 - 3, p.z * .011 + 5);
  let h = away * (2 + 9 * n2) + far * (20 + 120 * n1 * n1);
  // Outskirts between the city edge and the first portal stay low.
  h *= .12 + .88 * smooth(S_ROAD + 120, S_ROAD + 600, s);
  const m = mountain(s, a);
  // Rises only outside the tunnel wall (11.2 m), so the hillside never cuts into it.
  if (m > 0) h = lerp(h, 15 + 32 * smooth(18, 76, a) + 70 * smooth(30, 260, a) + 190 * far * n1, m * smooth(18.4, 23, a));
  const paddy = zone(s, sections.paddy, 160) * (1 - smooth(200, 300, a));
  h = lerp(h, -.55, paddy);
  const river = exp(-(((s - sections.river) / 48) ** 2));
  h = lerp(h, -9.5, river * smooth(17, 32, a));
  const lake = zone(s, sections.lake, 180) * smooth(28, 76, -o);
  h = lerp(h, -5.5, lake);
  const coast = zone(s, sections.coast, 220);
  if (coast > 0) {
    h = lerp(h, -7 - 12 * smooth(60, 320, o), coast * smooth(31, 70, o));
    h += coast * smooth(22, 150, -o) * (30 + 110 * n1);
  }
  const town = zone(s, [S_GATE - 30, LENGTH], 60) * (1 - smooth(230, 330, a));
  h = lerp(h, -.05, town);
  // City districts: flat ground under the buildings.
  const city = urban(s, o);
  if (city > 0) h = lerp(h, .1, city * (1 - smooth(130, 210, a)));
  if (s < S_ROAD + 5) h = min(h, .02);
  for (const [px, pz, py, pr] of PADS) {
    const d = hypot(p.x - px, p.z - pz);
    if (d < pr) h = lerp(h, py, 1 - smooth(pr * .55, pr, d));
  }
  return h;
}
const PADS = [];
const tmpF = {};

/* ------------------------------------------------------------------ helpers */
function mergeGeometries(list) {
  const parts = list.map(g => g.index ? g.toNonIndexed() : g);
  let count = 0; for (const g of parts) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  let col = null;
  if (parts.some(g => g.attributes.color)) col = new Float32Array(count * 3).fill(1);
  let o = 0;
  for (const g of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
const tint = (g, hex) => {
  const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
};
const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
// A gabled prism, ridge along local X, base on y=0, spanning z in [-.5,.5].
function prism() {
  const v = [], n = [], uv = [];
  const quad = (a, b, c, d, nx, ny, nz) => {
    for (const p of [a, b, c, a, c, d]) v.push(...p);
    for (let i = 0; i < 6; i++) n.push(nx, ny, nz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  };
  const L = .70710678;
  quad([-.5, 0, .5], [.5, 0, .5], [.5, 1, 0], [-.5, 1, 0], 0, L, L);
  quad([.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, 0], [.5, 1, 0], 0, L, -L);
  for (const sx of [-.5, .5]) {
    const tri = sx < 0 ? [[sx, 0, -.5], [sx, 0, .5], [sx, 1, 0]] : [[sx, 0, .5], [sx, 0, -.5], [sx, 1, 0]];
    for (const p of tri) v.push(...p);
    for (let i = 0; i < 3; i++) n.push(sx * 2, 0, 0);
    uv.push(0, 0, 1, 0, .5, 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}
function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
  return t;
}
const JP = "'Yu Gothic','Hiragino Sans','Noto Sans CJK JP','Meiryo','MS Gothic',sans-serif";
const JPS = "'Yu Mincho','Hiragino Mincho ProN','Noto Serif CJK JP','MS Mincho',serif";

/* ------------------------------------------------------------------ collision world */
// Corridors are capsules (segments with a half width), plazas are rectangles,
// obstacles are circles. A point is drivable when it lies in any corridor or
// plaza and in no obstacle. Inside the city box the original rules apply.
const segs = [];      // [ax,az,bx,bz,hw]
const rects = [];     // [x0,z0,x1,z1]
const posts = [];     // [x,z,r]
const CELL = 48, grid = new Map();
const key = (i, j) => i * 100003 + j;
function addToGrid(item, x0, z0, x1, z1) {
  for (let i = floor(x0 / CELL); i <= floor(x1 / CELL); i++)
    for (let j = floor(z0 / CELL); j <= floor(z1 / CELL); j++) {
      const k = key(i, j); let list = grid.get(k); if (!list) grid.set(k, list = []); list.push(item);
    }
}
function corridor(ax, az, bx, bz, hw) {
  const s = [ax, az, bx, bz, hw]; segs.push(s);
  addToGrid({type: 0, s}, min(ax, bx) - hw - 2, min(az, bz) - hw - 2, max(ax, bx) + hw + 2, max(az, bz) + hw + 2);
}
function plaza(x0, z0, x1, z1) { const r = [x0, z0, x1, z1]; rects.push(r); addToGrid({type: 1, r}, x0 - 2, z0 - 2, x1 + 2, z1 + 2); }
function post(x, z, r) { const p = [x, z, r]; posts.push(p); addToGrid({type: 2, p}, x - r - 2, z - r - 2, x + r + 2, z + r + 2); }
const HW = 10;
const ROAD = 16;                       // Route 1 half width: four lanes each way
const roadHalf = s => s < S_GATE - 70 ? ROAD : s > S_GATE - 20 ? HW : lerp(ROAD, HW, (s - S_GATE + 70) / 50);
for (let i = firstEdge; i < round(S_PLAZA / step) + 3; i++) corridor(PX[i], PZ[i], PX[i + 1], PZ[i + 1], roadHalf(i * step));

function segmentDistance(px, pz, s, out) {
  const [ax, az, bx, bz] = s, dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  out.x = ax + dx * t; out.z = az + dz * t;
  return hypot(px - out.x, pz - out.z);
}
const near = {x: 0, z: 0};
function push(x, z, r, limit) {
  const list = grid.get(key(floor(x / CELL), floor(z / CELL)));
  let bestDepth = Infinity, bnx = 0, bnz = 0, inside = false;
  if (list) {
    for (const it of list) {
      if (it.type === 0) {
        const d = segmentDistance(x, z, it.s, near), room = it.s[4] - r;
        if (d <= room) { inside = true; continue; }
        const depth = d - room;
        if (depth < bestDepth) { bestDepth = depth; bnx = (near.x - x) / d; bnz = (near.z - z) / d; }
      } else if (it.type === 1) {
        const [x0, z0, x1, z1] = it.r;
        const cx = clamp(x, x0 + r, x1 - r), cz = clamp(z, z0 + r, z1 - r), d = hypot(cx - x, cz - z);
        if (d === 0) { inside = true; continue; }
        if (d < bestDepth) { bestDepth = d; bnx = (cx - x) / d; bnz = (cz - z) / d; }
      }
    }
    if (inside) {
      for (const it of list) {
        if (it.type !== 2) continue;
        const [px, pz, pr] = it.p, d = hypot(x - px, z - pz), need = pr + r;
        if (d < need && d > 1e-4) return [(x - px) / d, (z - pz) / d, need - d];
      }
      return null;
    }
  }
  // Back into the city box: identical to the original edge wall.
  const cx = clamp(x, -limit, limit), cz = clamp(z, -limit, limit), dc = hypot(cx - x, cz - z);
  if (dc > 0 && dc < bestDepth) { bestDepth = dc; bnx = (cx - x) / dc; bnz = (cz - z) / dc; }
  if (bestDepth === Infinity) {
    // Far from everything (a teleport or a glitch): go to the nearest road.
    const i = nearestSample(x, z), d = hypot(PX[i] - x, PZ[i] - z) || 1;
    return [(PX[i] - x) / d, (PZ[i] - z) / d, min(3, d)];
  }
  return [bnx, bnz, min(bestDepth, 3)];
}

/* ------------------------------------------------------------------ town plan */
const MAIN_X = 300;
const crossZ = [-20220, -20380, -20540, -20700];
const backX = [150, 450];
const SIDE_HW = 7;
for (const z of crossZ) corridor(backX[0], z, backX[1], z, SIDE_HW);
for (const x of backX) corridor(x, crossZ[0], x, crossZ[3], SIDE_HW);
plaza(212, -20852, 388, -20672);
post(300, -20785, 15.5);             // pagoda podium
// Stone lanterns line the approach to the pagoda.
const PLAZA_LANTERNS = [];
for (let z = -20690; z > -20762; z -= 12) for (const side of [-1, 1]) { PLAZA_LANTERNS.push([300 + side * 15, z]); post(300 + side * 15, z, 1); }
const TORII_STREET = 450;             // the senbon torii street
for (let z = crossZ[0] - 14; z > crossZ[2] + 14; z -= 7.5) {
  post(TORII_STREET - 5.9, z, .5); post(TORII_STREET + 5.9, z, .5);
}

function inCity(x, z) { return abs(x) < 641 && abs(z) < 641; }
function inTown(x, z) { return (x > TOWN.x0 - 40 && x < TOWN.x1 + 40 && z > TOWN.z0 - 40 && z < TOWN.z1 + 15) || (abs(x - 450) < 80 && z < TOWN.z0 && z > -24300); }
function placeName(x, z) {
  if (inCity(x, z)) return null;
  if (inTown(x, z)) {
    if (abs(x - TORII_STREET) < 12 && z < crossZ[0] && z > crossZ[3]) return ['SENBON TORII', '千本鳥居'];
    if (abs(x - 450) < 70 && z < -20720) return ['FUJI-DŌ', '富士道'];
    if (z < -20660) return ['GOJŪ-NO-TŌ', '五重塔'];
    return ['HANAMACHI', '花街'];
  }
  const s = sOf(x, z);
  if (inRange(s, sections.tunnel1)) return ['MIZUHO TUNNEL', '瑞穂隧道'];
  if (inRange(s, sections.tunnel2)) return ['KUMOI TUNNEL', '雲居隧道'];
  if (abs(s - sections.river) < 120) return ['KAWASE BRIDGE', '川瀬橋'];
  const dist = districtAt(s);
  if (dist && !inRange(s, sections.lake) && !inRange(s, sections.coast)) return dist.name;
  if (inRange(s, sections.paddy)) return ['SHIN-MIZUHO', '新瑞穂'];
  if (inRange(s, sections.forest)) return ['SUGIMACHI', '杉町'];
  if (inRange(s, sections.lake)) return ['LAKE KAGAMI', '鏡湖'];
  if (inRange(s, sections.sakura)) return ['SAKURA ROAD', '桜街道'];
  if (inRange(s, sections.coast)) return ['SHIOKAZE COAST', '潮風海岸'];
  if (inRange(s, sections.approach)) return ['SANDŌ', '参道'];
  return ['ROUTE 1', '国道1号'];
}

/* ------------------------------------------------------------------ shared city assets */
// These lists are read by the city modules while they build (10-retail lots,
// 13-skywell basins, 14-gardens trees), so they are filled when this script loads.

// Waterfall basins from the city's own kit: [x, z, angle, scale, two tiers].
const BASINS = [];
function basinBy(s, o, scale, tier = true) {
  const p = frame(s, o, {}), side = Math.sign(o);
  // The water falls towards the road.
  const a = atan2(side * p.fz, -side * p.fx);
  BASINS.push([p.x, p.z, a, scale, tier]);
  PADS.push([p.x, p.z, -.05, 46 * scale]);
}
// Big two-tier falls with their wind turbines, on open ground beside the road.
basinBy(sections.tunnel1[1] + 270, 118, 2.6);
basinBy(sections.river - 40, -150, 2.9);
basinBy(sections.river + 60, 150, 2.4);
basinBy(sections.tunnel2[1] + 280, -120, 2.7);
basinBy((sections.lake[0] + sections.lake[1]) / 2, -150, 3.1);
basinBy(sections.lake[1] - 300, -140, 2.2);
basinBy(sections.coast[0] + 1500, 125, 2.8);
basinBy(sections.coast[0] + 3800, 130, 3);
basinBy(11900, -120, 2.4);
// Hanamachi plaza: a two-tier fall beside the pagoda.
BASINS.push([238, -20826, .35, .82, true]);
post(238, -20826, 13);
// Fuji-dō: the senbon torii street runs on, straight north, to the foot of a
// giant peak built from the city's own alpine mesh.
const FUJI = {x: 330, z: -27600, road: [450, -20700, -24050]};
globalThis.SHUTO_PEAKS = [[FUJI.x, -260, FUJI.z, 3600, 4300, 3300, .3]];
corridor(450, -20700, 450, FUJI.road[2], 10);
plaza(392, -24190, 508, FUJI.road[2] + 4);
basinBy2(368, -22650, Math.PI / 2, 2.6);
basinBy2(532, -23250, -Math.PI / 2, 2.6);
function basinBy2(x, z, a, scale) { BASINS.push([x, z, a, scale, true]); PADS.push([x, z, -.05, 46 * scale]); }
// Bird flocks circling over the route and the town: [x, z, height, radius].
globalThis.SHUTO_FLOCKS = [];
for (let s = 900; s < LENGTH - 400; s += 1100) { const p = frame(s, (s / 1100 | 0) % 2 ? 60 : -60, {}); globalThis.SHUTO_FLOCKS.push([p.x, p.z, 38 + (s % 37), 55]); }
globalThis.SHUTO_FLOCKS.push([450, -21800, 45, 70], [450, -23200, 60, 80]);
globalThis.SHUTO_BASINS = BASINS;

// City building lots along the Hanamachi streets. w is the x extent, d the z
// extent, edges are the faces with shopfronts: 0 +z, 1 +x, 2 -z, 3 -x.
const LOTS = [];
{
  const floors = (a, b) => 4.96 + (a + floor(rnd() * (b - a + 1))) * 3.34;
  // Fill one side of an axis-aligned street frontage.
  function frontage(axis, at, from, to, away, edge, tall, extraEdge) {
    let t = min(from, to) + range(0, 1.2);
    const end = max(from, to);
    while (end - t > 7) {
      let w = range(9, 16); if (end - t - w < 7) w = end - t;
      const depth = range(13, 18), c = t + w / 2;
      const edges = [edge];
      if (extraEdge && (t === min(from, to) || t + w >= end - .01)) edges.push(...extraEdge.filter(k => (k === 2) === (t + w >= end - .01) || (k === 0) === (t === min(from, to))));
      if (axis === 'z') LOTS.push({x: at + away * depth / 2, z: c, w: depth, d: w - .4, edges, h: floors(...tall)});
      else LOTS.push({x: c, z: at + away * depth / 2, w: w - .4, d: depth, edges, h: floors(...tall)});
      t += w + range(.2, .9);
    }
  }
  const zs = [TOWN.z1 - 14, ...crossZ.flatMap(z => [z + 11, z - 11])];
  for (let k = 0; k < zs.length - 1; k += 2) {
    const za = zs[k], zb = max(zs[k + 1], -20660);
    if (za <= -20660) break;
    // Main street: four and five storeys.
    frontage('z', MAIN_X + 15, zb, za, 1, 3, [2, 5]);
    frontage('z', MAIN_X - 15, zb, za, -1, 1, [2, 5]);
    // West back street, both sides.
    frontage('z', backX[0] - 11, zb, za, -1, 1, [1, 3]);
    frontage('z', backX[0] + 11, zb + 19, za - 19, 1, 3, [1, 3]);
  }
  // Cross streets between the main street and the back streets.
  for (const z of crossZ.slice(0, 3)) {
    for (const [xa, xb] of [[MAIN_X + 34, backX[1] - 30], [backX[0] + 30, MAIN_X - 34]]) {
      frontage('x', z - 11, xa, xb, -1, 0, [1, 3]);
      frontage('x', z + 11, xa, xb, 1, 2, [1, 3]);
    }
  }
  // Around the plaza.
  frontage('z', 210, -20850, -20716, -1, 1, [1, 2]);
  frontage('z', 390, -20850, -20716, 1, 3, [1, 2]);
}
// Route 1 city corridor: buildings face the road behind 5 m sidewalks, a second
// row and Blender towers behind them form the skyline.
const SPIRES = [], SECTIONS = [], WALKS = [];
{
  const nearBasin = (x, z, r) => BASINS.some(([bx, bz, , sc]) => hypot(x - bx, z - bz) < r + 62 * sc);
  const floors = d => 4.96 + (d.fl[0] + floor(rnd() ** 1.6 * (d.fl[1] - d.fl[0] + 1))) * 3.34;
  for (const d of DISTRICTS) for (const side of d.sides) {
    // First row: shopfronts on the sidewalk.
    for (let s = d.s0; s < d.s1 - 10;) {
      const w = range(11, 21), depth = range(14, 24), sc = s + w / 2;
      const p = frame(sc, side * (21 + depth / 2), {});
      if (!nearBasin(p.x, p.z, 42) && abs(sc - sections.river) > 105)
        LOTS.push({x: p.x, z: p.z, w: w - .6, d: depth, rot: atan2(-p.fz, p.fx), edges: [side > 0 ? 2 : 0], h: floors(d), zone: d.zone});
      s += w + range(.3, 1.4);
    }
    // Second row: taller blocks without shopfronts, then towers.
    for (let s = d.s0 + 10; s < d.s1 - 20;) {
      const w = range(16, 30), depth = range(16, 26), sc = s + w / 2, off = range(50, 64);
      const p = frame(sc, side * (off + depth / 2), {});
      if (!nearBasin(p.x, p.z, 48) && rnd() < .75)
        LOTS.push({x: p.x, z: p.z, w: w - 1, d: depth, rot: atan2(-p.fz, p.fx), edges: [], h: floors(d) + range(3, 20), zone: d.zone});
      s += w + range(2, 9);
    }
    for (let s = d.s0 + 30; s < d.s1 - 30; s += range(55, 95) / d.tower) {
      const p = frame(s, side * range(100, 150), {});
      if (nearBasin(p.x, p.z, 50)) continue;
      const tall = d.zone === 0 ? range(110, 210) : d.zone === 1 ? range(70, 150) : range(48, 100);
      SPIRES.push({spire: true, x: p.x, z: p.z, w: range(24, 36), d: range(24, 34), h: tall, key: rnd() * .999, zone: d.zone});
    }
    for (let s = d.s0 + 60; s < d.s1 - 60; s += range(120, 200) / max(.3, d.tower)) {
      const p = frame(s, side * range(170, 280), {});
      if (nearBasin(p.x, p.z, 60)) continue;
      SPIRES.push({spire: true, x: p.x, z: p.z, w: range(26, 38), d: range(26, 36), h: d.zone === 0 ? range(150, 260) : range(90, 180), key: rnd() * .999, zone: d.zone});
    }
    // City sidewalks every 89 m (the street kit is 90 m long).
    for (let s = d.s0 + 45; s < d.s1 - 45; s += 89) {
      if (abs(s - sections.river) < 150) continue;
      const o = side * 6, p = frame(s, o, {});
      // (X,Z) points from the sidewalk to the road; local +z then runs along the road.
      const X = side > 0 ? p.fz : -p.fz, Z = side > 0 ? -p.fx : p.fx;
      const n = floor(rnd() * 17);
      SECTIONS.push({x: p.x, z: p.z, X, Z, face: floor(rnd() * 4), district: [4, 1, 3, 2][d.zone], idx: floor(rnd() * 4),
        wires: d.zone >= 2 && rnd() < .5, gantry: side < 0 && n <= 2, trees: true, drinks: n >= 6 && n <= 11});
      if (rnd() < .7) {
        const q = frame(s, side * 18.6, {});
        WALKS.push({x: q.x, z: q.z, tx: q.fx, tz: q.fz, nx: -q.fz * side, nz: q.fx * side});
      }
    }
  }
}
{
  const floors = () => 4.96 + (1 + floor(rnd() * 4)) * 3.34;
  for (const side of [-1, 1]) {
    for (let z = -20720; z > -22200;) {
      const w = range(11, 19), depth = range(14, 20), cz = z - w / 2;
      LOTS.push({x: 450 + side * (15 + depth / 2), z: cz, w: depth, d: w - .6, edges: [side > 0 ? 3 : 1], h: floors(), zone: 3});
      z -= w + range(.3, 1.2);
    }
    for (let z = -20765; z > -23950; z -= 89) {
      SECTIONS.push({x: 450, z, X: -side, Z: 0, face: floor(rnd() * 4), district: 2, idx: floor(rnd() * 4), wires: false, gantry: false, trees: true, drinks: rnd() < .3});
      if (rnd() < .7) WALKS.push({x: 450 + side * 12.6, z, tx: 0, tz: -1, nx: side, nz: 0});
    }
  }
}
window.SHUTO_LOTS = LOTS;
// Route geometry for other modules (read at load time or later).
globalThis.SHUTO_ROUTE = {frame: (s, o) => frame(s, o, {}), sOf, length: LENGTH, gate: S_GATE, step,
  sections, tunnels, districts: DISTRICTS, basins: BASINS, roadHalf: 16, road: [S_ROAD, S_GATE - 20]};
window.SHUTO_SPIRES = SPIRES;
window.SHUTO_SECTIONS = SECTIONS;
window.SHUTO_WALKS = WALKS;

// Trees from the city's botanical library (14-gardens): maple, sakura, pine, shrub.
{
  const spots = (window.bioSpots ||= []);
  const tree = (kind, s, o, size) => {
    const p = frame(s, o, {});
    spots.push({kind, x: p.x, y: heightAt(s, o) + .05, z: p.z, s: size, yaw: rnd() * TAU, stretch: range(.86, 1.14)});
  };
  for (const sec of SECTIONS) {
    // Tree pits on the sidewalk, 0.87 m in from the kerb, as in the city.
    const ax = -sec.Z, az = sec.X;          // along the street
    for (const along of [-28.5, -9, 6.3, 31]) {
      if (rnd() < .12) continue;
      const x = sec.x - sec.X * 10.87 + ax * along, z = sec.z - sec.Z * 10.87 + az * along;
      spots.push({kind: 'bed', x, y: .153, z, s: 1, yaw: atan2(sec.X, sec.Z), stretch: 1});
      const r = rnd(), dist = districtAt(sOf(x, z));
      const kind = r < .5 ? 'sakura' : r < .92 ? 'maple' : 'pine';
      spots.push({kind, x, y: .374, z, s: range(.72, .95), yaw: rnd() * TAU, stretch: range(.86, 1.08)});
    }
  }
  // Parks: trees around the waterfalls and on the hills behind the districts.
  for (const [bx, bz, , sc] of BASINS) for (let k = 0; k < 10; k++) {
    const a = rnd() * TAU, r = range(18, 34) * sc;
    spots.push({kind: pick(['pine', 'maple', 'sakura', 'shrub']), x: bx + cos(a) * r, y: .1, z: bz + sin(a) * r, s: range(.8, 1.2), yaw: rnd() * TAU, stretch: 1});
  }
  // Hanamachi: sakura along the streets and the plaza, a pine wood around the torii street.
  const add = (kind, x, z, size) => spots.push({kind, x, y: 0, z, s: size, yaw: rnd() * TAU, stretch: range(.9, 1.1)});
  for (let z = crossZ[0] - 8; z > crossZ[3] + 8; z -= range(4, 7)) for (const side of [-1, 1])
    add(rnd() < .8 ? 'pine' : 'maple', TORII_STREET + side * range(9, 28), z, range(1, 1.5));
  for (const [x, z] of [[222, -20684], [378, -20684], [378, -20842], [258, -20734], [342, -20734], [258, -20836], [342, -20836]])
    add('sakura', x, z, range(1.05, 1.25));
  for (let z = -20120; z > -20650; z -= 22) {
    if (crossZ.some(c => abs(c - z) < 14)) continue;
    for (const side of [-1, 1]) add(rnd() < .7 ? 'sakura' : 'maple', MAIN_X + side * 12.8, z, range(.75, .9));
  }
}

/* ------------------------------------------------------------------ build */
window.createExpansion = function (scene, surface) {
  const root = new T.Group(); root.name = 'Route 1 / Hanamachi'; scene.add(root);
  const shared = ['Kōsei | living infrastructure', 'Hanamachi skyline', 'Skywell | canal & watershed', 'Kōsen elevated district',
    'Shuto / residents and couriers', 'Kosei  |  municipal works', 'Sazanami / storm control'];
  const cityObjects = scene.children.filter(o => o !== root && !o.isLight && !shared.includes(o.name) && !o.userData?.routeShared &&
    !(o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters?.radius === 2));
  const chunks = new Map();             // id -> {x,z,group,reach}
  const CHUNK = 400;
  function chunkAt(x, z) {
    const id = floor(x / CHUNK) * 1000 + floor(z / CHUNK);
    let c = chunks.get(id);
    if (!c) {
      c = {x: (floor(x / CHUNK) + .5) * CHUNK, z: (floor(z / CHUNK) + .5) * CHUNK, group: new T.Group(), parts: new Map(), reach: 1000};
      c.group.name = 'chunk ' + id; root.add(c.group); chunks.set(id, c);
    }
    return c;
  }
  // Instances are collected per chunk and part, then sealed into InstancedMesh.
  const kinds = new Map();
  function kind(name, geometry, material, options = {}) { kinds.set(name, {geometry, material, ...options}); }
  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), v3 = new T.Vector3(), s3 = new T.Vector3(), e3 = new T.Euler();
  function put(name, x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1, color, roll = 0, pitch = 0) {
    const c = chunkAt(x, z);
    let list = c.parts.get(name); if (!list) c.parts.set(name, list = []);
    e3.set(pitch, yaw, roll, 'YXZ'); q4.setFromEuler(e3);
    m4.compose(v3.set(x, y, z), q4, s3.set(sx, sy, sz));
    list.push([m4.clone(), color]);
  }
  function seal() {
    const col = new T.Color();
    for (const c of chunks.values()) {
      for (const [name, list] of c.parts) {
        const k = kinds.get(name);
        const mesh = new T.InstancedMesh(k.geometry, k.material, list.length);
        mesh.name = name;
        list.forEach(([m, color], i) => {
          mesh.setMatrixAt(i, m);
          if (k.colors) mesh.setColorAt(i, col.set(color ?? 0xffffff));
        });
        mesh.computeBoundingSphere();
        c.group.add(mesh);
      }
      c.parts.clear();
    }
  }

  /* ---------- materials */
  const std = (color, rough = .8, metal = 0, extra = {}) => new T.MeshStandardMaterial({color, roughness: rough, metalness: metal, ...extra});
  const emissive = (color, power) => new T.MeshStandardMaterial({color: 0x111111, emissive: color, emissiveIntensity: power, roughness: .6});
  const white = std(0xffffff, .78);
  const vcol = std(0xffffff, .85, 0, {vertexColors: true});
  const vcolSoft = std(0xffffff, .9, 0, {vertexColors: true, side: T.DoubleSide});

  /* ---------- road ribbons: the city's wet asphalt shader, mapped along the road */
  const ground = surface.ground.material;
  const roadMaterial = (() => {
    const fs = ground.fragmentShader;
    const a = fs.indexOf('vec2 r=mod(p+60.,120.)-60.;');
    const bKey = 'vec2 roadUV=axis?p:p.yx;';
    const b = fs.indexOf(bKey);
    if (a < 0 || b < 0) throw Error('Road shader anchor not found');
    const frag = fs.slice(0, a) + `vec2 local=vec2(vRoad.x,30.+mod(vRoad.y,60.));
   bool axis=true;
   float x=abs(local.x),z=abs(local.y);
   vec2 roadUV=vRoad;` + fs.slice(b + bKey.length);
    const vert = 'attribute vec2 road;\nvarying vec2 vRoad;\n' + ground.vertexShader.replace('void main(){', 'void main(){\n vRoad=road;');
    return new T.ShaderMaterial({uniforms: ground.uniforms, vertexShader: vert,
      fragmentShader: 'varying vec2 vRoad;\n' + frag});
  })();
  // Let the city ground stop where the highway landscape begins.
  ground.fragmentShader = ground.fragmentShader.replace('vec2 r=mod(p+60.,120.)-60.;',
    'if(p.y< -641. && abs(p.x)<652.)discard;\n   vec2 r=mod(p+60.,120.)-60.;');
  ground.needsUpdate = true;
  // Route 1 is 32 m wide: four 4 m lanes each way, edge line, kerb glow and lamp pools moved out.
  const roadWide = (() => {
    let f = roadMaterial.fragmentShader;
    for (const [a, b] of [
      ['float edge=band(x-9.43,.081,fw)*mainseg;', 'float edge=band(x-15.43,.081,fw)*mainseg;'],
      ['float lane=band(x-5.,.081,fw)*mainseg*', 'float lane=band(min(min(abs(x-4.),abs(x-8.)),abs(x-12.)),.081,fw)*mainseg*'],
      ['float gutter=band(x-9.81,.17,fw)', 'float gutter=band(x-15.81,.17,fw)'],
      ['vec2 lp=vec2(x-8.58,', 'vec2 lp=vec2(x-14.6,'],
      ['float power=exp(-abs(x-9.88)*1.22)', 'float power=exp(-abs(x-15.88)*1.22)'],
      ['c*=1.-.5*smoothstep(9.25,10.,x);', 'c*=1.-.5*smoothstep(15.25,16.,x);'],
      ['float tracks=band(abs(mod(x,5.)-2.5)-.83,.34,.22);', 'float tracks=band(abs(mod(x,4.)-2.)-.83,.34,.22);']]) {
      if (!f.includes(a)) throw Error('Wide road anchor missing: ' + a);
      f = f.replace(a, b);
    }
    return new T.ShaderMaterial({uniforms: ground.uniforms, vertexShader: roadMaterial.vertexShader, fragmentShader: f});
  })();
  const roadMeshes = [];
  let lighthouseBeam = null, holoMat = null, fujiBeam = null;
  function roadRibbon(points, hw, sStart, y = .012, wide = false) {
    // points: [{x,z,fx,fz}] along the road; each row spans [-hw,hw].
    const cols = [-hw, 0, hw], n = points.length;
    const pos = new Float32Array(n * 3 * 3), rd = new Float32Array(n * 3 * 2), idx = [];
    let s = sStart;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      if (i) s += hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
      cols.forEach((o, j) => {
        const k = i * 3 + j;
        pos[k * 3] = p.x - p.fz * o; pos[k * 3 + 1] = y; pos[k * 3 + 2] = p.z + p.fx * o;
        rd[k * 2] = wide ? o : o * 10 / hw; rd[k * 2 + 1] = s;
      });
      if (i) for (let j = 0; j < 2; j++) {
        const a = (i - 1) * 3 + j, b = a + 1, c = a + 3, d = a + 4;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('road', new T.BufferAttribute(rd, 2));
    g.setIndex(idx); g.computeBoundingSphere();
    const mesh = new T.Mesh(g, wide ? roadWide : roadMaterial); mesh.name = 'road';
    root.add(mesh); roadMeshes.push(mesh);
    return mesh;
  }
  {
    // Highway and main street in pieces of 400 m so they cull.
    const gate = round((S_GATE - 20) / step), end = round(S_PLAZA / step) + 4;
    for (let i0 = firstOut; i0 < gate; i0 += 100) {
      const pts = [];
      for (let i = i0; i <= min(gate, i0 + 100); i++) pts.push({x: PX[i], z: PZ[i], fx: FX[i], fz: FZ[i]});
      roadRibbon(pts, 16.4, i0 * step, .012, true);
    }
    const town = [];
    for (let i = gate; i <= end; i++) town.push({x: PX[i], z: PZ[i], fx: FX[i], fz: FZ[i]});
    roadRibbon(town, 10.4, gate * step, .014);
    // Town side streets.
    const straight = (ax, az, bx, bz, hw, s0, y) => {
      const l = hypot(bx - ax, bz - az), n = Math.ceil(l / 8), fx = (bx - ax) / l, fz = (bz - az) / l, pts = [];
      for (let i = 0; i <= n; i++) pts.push({x: ax + (bx - ax) * i / n, z: az + (bz - az) * i / n, fx, fz});
      roadRibbon(pts, hw, s0, y);
    };
    for (const z of crossZ) straight(backX[0] - 6, z, backX[1] + 6, z, SIDE_HW + .3, 1000, .007);
    for (const x of backX) straight(x, crossZ[0] + 6, x, crossZ[3] - 6, SIDE_HW + .3, 3000, .003);
    straight(450, -20700, 450, -24060, 10.4, 5000, .009);
  }
  surface.extra?.push(...roadMeshes);

  /* ---------- terrain ribbon */
  const OFFS = [-650, -520, -400, -300, -220, -160, -115, -80, -55, -38, -28, -22, -18.2, -16.6, -8, 0, 8, 16.6, 18.2, 22, 28, 38, 55, 80, 115, 160, 220, 300, 400, 520, 650];
  const terrainColor = (s, o, h, out) => {
    const a = abs(o), p = frame(s, o, tmpF);
    const n = fbm(p.x * .03, p.z * .03), m = mountain(s, a);
    let r = .055 + .03 * n, g = .085 + .045 * n, b = .05 + .02 * n;      // wet grass
    const rock = sat(m * smooth(25, 90, h) + smooth(90, 160, h));
    r = lerp(r, .11 + .04 * n, rock); g = lerp(g, .115 + .04 * n, rock); b = lerp(b, .12 + .04 * n, rock);
    if (a < 18.3) { r = .07; g = .072; b = .075; }                         // gravel shoulder
    const city = urban(s, o) * (1 - smooth(130, 210, a));
    r = lerp(r, .045 + .02 * n, city); g = lerp(g, .05 + .02 * n, city); b = lerp(b, .06 + .02 * n, city);
    const paddy = zone(s, sections.paddy, 160) * (1 - smooth(200, 300, a)) * smooth(12.5, 18, a);
    r = lerp(r, .085, paddy); g = lerp(g, .075, paddy); b = lerp(b, .055, paddy);
    const lakeShore = zone(s, sections.lake, 180) * smooth(20, 30, -o) * (1 - smooth(-1.5, 2, h));
    r = lerp(r, .16, lakeShore); g = lerp(g, .15, lakeShore); b = lerp(b, .12, lakeShore);
    const sand = zone(s, sections.coast, 220) * smooth(12.5, 16, o) * (1 - smooth(-3, 1, -h));
    r = lerp(r, .21, sand); g = lerp(g, .185, sand); b = lerp(b, .15, sand);
    for (const [px, pz, , pr] of PADS) {
      const k = 1 - smooth(pr * .5, pr * .95, hypot(p.x - px, p.z - pz));
      if (k > 0) { r = lerp(r, .04 + .02 * n, k); g = lerp(g, .1 + .05 * n, k); b = lerp(b, .045, k); }
    }
    const town = zone(s, [S_GATE - 30, LENGTH], 60) * (1 - smooth(230, 330, a));
    r = lerp(r, .1, town * .8); g = lerp(g, .095, town * .8); b = lerp(b, .085, town * .8);
    const sakura = zone(s, sections.sakura, 200) * smooth(12.5, 20, a) * (1 - smooth(60, 140, a)) * smooth(.45, .7, n);
    r = lerp(r, .3, sakura * .5); g = lerp(g, .15, sakura * .5); b = lerp(b, .17, sakura * .5);
    out[0] = r; out[1] = g; out[2] = b;
  };
  const heights = [];
  {
    const stride = 2, rows = [];
    for (let i = firstOut; i <= N; i += stride) rows.push(i);
    const rgb = [0, 0, 0];
    const per = 50;
    for (let r0 = 0; r0 < rows.length - 1; r0 += per) {
      const sub = rows.slice(r0, r0 + per + 1), W = OFFS.length;
      const pos = new Float32Array(sub.length * W * 3), col = new Float32Array(sub.length * W * 3), idx = [];
      sub.forEach((i, r) => {
        const s = i * step;
        OFFS.forEach((o, j) => {
          const k = r * W + j, h = heightAt(s, o);
          pos[k * 3] = PX[i] - FZ[i] * o; pos[k * 3 + 1] = h; pos[k * 3 + 2] = PZ[i] + FX[i] * o;
          terrainColor(s, o, h, rgb); col.set(rgb, k * 3);
        });
      });
      for (let r = 1; r < sub.length; r++) for (let j = 0; j < W - 1; j++) {
        const a = (r - 1) * W + j, b = a + 1, c = a + W, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      const mesh = new T.Mesh(g, vcol); mesh.name = 'terrain'; root.add(mesh);
    }
  }
  const groundY = (s, o) => heightAt(s, o);

  /* ---------- water: paddies, river and lake */
  const waterMat = std(0x0b1622, .06, .55, {envMapIntensity: 1.25});
  const paddyMat = std(0x1d2a2c, .1, .35, {envMapIntensity: 1.1});
  function waterRibbon(s0, s1, o0, o1, y, mat) {
    const pts = [];
    for (let s = s0; s <= s1; s += 8) pts.push(s);
    const pos = new Float32Array(pts.length * 2 * 3), idx = [];
    pts.forEach((s, r) => {
      [o0, o1].forEach((o, j) => { const p = frame(s, o, tmpF), k = r * 2 + j; pos[k * 3] = p.x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = p.z; });
      if (r) { const a = (r - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx);
    g.computeVertexNormals(); g.computeBoundingSphere();
    // Normals point up regardless of winding.
    const nrm = g.attributes.normal.array; for (let i = 0; i < nrm.length; i += 3) { nrm[i] = 0; nrm[i + 1] = 1; nrm[i + 2] = 0; }
    const mesh = new T.Mesh(g, mat); mat.side = T.DoubleSide; root.add(mesh); return mesh;
  }
  for (let s = sections.lake[0] - 100; s < sections.lake[1] + 100; s += 400)
    waterRibbon(s, min(sections.lake[1] + 100, s + 400), -660, -32, -2.1, waterMat);
  waterRibbon(sections.river - 70, sections.river + 70, -660, 660, -6.2, waterMat);
  const seaMat = std(0x0a1a26, .05, .6, {envMapIntensity: 1.35});
  for (let s = sections.coast[0] - 200; s < sections.coast[1] + 200; s += 400)
    waterRibbon(s, min(sections.coast[1] + 200, s + 400), 30, 660, -1.1, seaMat);

  /* ---------- part kinds */
  const trunk = new T.CylinderGeometry(.16, .3, 1, 6).translate(0, .5, 0);
  const cedarTop = mergeGeometries([
    new T.ConeGeometry(1, 1.1, 7).translate(0, 1.05, 0), new T.ConeGeometry(.8, 1, 7).translate(0, 1.55, 0),
    new T.ConeGeometry(.55, .9, 7).translate(0, 2.0, 0)]);
  const blob = mergeGeometries([
    new T.IcosahedronGeometry(1, 1).translate(0, 1.6, 0), new T.IcosahedronGeometry(.75, 1).translate(.6, 1.3, .3),
    new T.IcosahedronGeometry(.7, 1).translate(-.55, 1.35, -.2)]);
  kind('trunk', trunk, std(0xffffff, .9), {colors: true});
  kind('cedar', cedarTop, std(0xffffff, .88), {colors: true});
  kind('leafy', blob, std(0xffffff, .85), {colors: true});
  kind('sakura', blob, std(0xffffff, .75, 0, {emissive: 0x4a1424, emissiveIntensity: .22}), {colors: true});
  kind('bamboo', mergeGeometries([0, 1, 2, 3, 4, 5, 6].map(i => new T.CylinderGeometry(.06, .07, 1, 5)
    .translate(sin(i * 2.4) * .5 * (i % 3) / 2, .5, cos(i * 2.4) * .5 * (i % 3) / 2))), std(0x5d7a3a, .6));
  kind('bambooTop', new T.IcosahedronGeometry(1, 0), std(0x46632c, .8));
  kind('rock', new T.DodecahedronGeometry(1, 0), std(0xffffff, .9), {colors: true});
  const steel = std(0x9aa3ab, .35, .85);
  kind('pole', new T.CylinderGeometry(.12, .16, 1, 8).translate(0, .5, 0), steel);
  kind('arm', box(1, .14, .18, .5, 0, 0), steel);
  kind('lamp', box(.9, .16, .42), emissive(0xffe2b8, 6));
  kind('sodium', box(1.6, .1, .3), emissive(0xffc27a, 7));
  kind('railPost', box(.12, .8, .12, 0, .4, 0), steel);
  kind('rail', box(1, .32, .06), std(0xb9c2c9, .3, .9));
  kind('neonStrip', box(1, .05, .05), emissive(0x18e0c2, 5));
  kind('barrierWall', box(1, 1, .25, 0, .5, 0), std(0x6a7580, .55, .2));
  kind('dike', box(1, .35, 1.2, 0, .08, 0), std(0x2c2a22, .95));
  kind('woodPole', new T.CylinderGeometry(.13, .16, 1, 6).translate(0, .5, 0), std(0x4a3a2e, .9));
  kind('beam', box(1, 1, 1), std(0xffffff, .7), {colors: true});
  kind('roof', prism(), std(0xffffff, .55, .15), {colors: true});
  kind('lantern', new T.SphereGeometry(1, 12, 8), std(0x220704, .5, 0, {emissive: 0xff5a1e, emissiveIntensity: 3.2}));
  kind('lanternW', new T.SphereGeometry(1, 12, 8), std(0x221a12, .5, 0, {emissive: 0xffd9a0, emissiveIntensity: 2.6}));
  kind('stone', mergeGeometries([box(1.1, .3, 1.1, 0, .15, 0), new T.CylinderGeometry(.18, .22, 1, 6).translate(0, .8, 0),
    box(.8, .55, .8, 0, 1.55, 0), new T.ConeGeometry(.75, .5, 4).rotateY(PI / 4).translate(0, 2.05, 0),
    new T.SphereGeometry(.14, 6, 4).translate(0, 2.4, 0)]), std(0x7c7a74, .85));
  kind('stoneLight', box(.5, .4, .5), emissive(0xffcf8a, 2.6));
  kind('vermilion', new T.CylinderGeometry(1, 1, 1, 12).translate(0, .5, 0), std(0xc8361c, .45));
  kind('verBox', box(1, 1, 1), std(0xc8361c, .45));
  kind('blackBox', box(1, 1, 1), std(0x15171b, .5));
  kind('jetFan', new T.CylinderGeometry(.75, .75, 3.6, 12).rotateX(PI / 2), std(0x8d959c, .4, .7));
  kind('lampRail', box(1, .26, .46), std(0x1c1f23, .45, .5));
  kind('pylon', box(1, 1, 1, 0, .5, 0), std(0x2a2f36, .35, .7));
  kind('pylonLed', box(1, 1, 1, 0, .5, 0), emissive(0xff2fb4, 5));
  kind('aviation', new T.SphereGeometry(.7, 8, 6), emissive(0xff2010, 8));
  kind('stay', box(1, .09, .09), std(0x0a1214, .3, .5, {emissive: 0x19f2e0, emissiveIntensity: 2.6}));
  kind('kerbLed', box(1, .24, .5), std(0x15181c, .4, .6, {emissive: 0x19f2e0, emissiveIntensity: .9}));
  kind('ceilLed', box(1, .12, .7), emissive(0xd8ecff, 6));
  kind('ledSign', box(1, 1, .2), std(0x05070a, .3, .2, {emissive: 0x18ffb4, emissiveIntensity: 2.2}));
  kind('cableTray', box(1, .14, .5), std(0x5c6166, .5, .6));
  kind('delinG', box(.18, .18, .06), emissive(0x3dff9a, 5));
  kind('delinW', box(.18, .18, .06), emissive(0xfff2d8, 5));
  kind('sos', box(.7, 1.1, .2), std(0x8a1a12, .5, 0, {emissive: 0xff2a1a, emissiveIntensity: 1.8}));
  kind('exitSign', box(1.2, .5, .08), emissive(0x18ff6a, 3));

  /* ---------- trees and rocks scattered by section */
  const tree = (x, z, kindName, scale, color) => {
    const y = -.3;
    if (kindName === 'cedar') {
      put('trunk', x, y, z, 0, scale * .5, scale * 3, scale * .5, 0x3a2a20);
      put('cedar', x, y + scale * 1.6, z, rnd() * TAU, scale * 2.1, scale * 4.6, scale * 2.1, color);
    } else if (kindName === 'bamboo') {
      put('bamboo', x, y, z, rnd() * TAU, scale, scale * 9, scale, 0);
      put('bambooTop', x, y + scale * 8.5, z, rnd() * TAU, scale * 1.6, scale * 2.4, scale * 1.6);
    } else {
      put('trunk', x, y, z, 0, scale * .6, scale * 2.2, scale * .6, 0x3b2b22);
      put(kindName, x, y + scale * .5, z, rnd() * TAU, scale * 1.9, scale * 1.7, scale * 1.9, color);
    }
  };
  const place = (s, o) => { const p = frame(s, o, {}); return [p.x, groundY(s, o), p.z, p]; };
  function scatter(s0, s1, density, oMin, oMax, fn) {
    const count = floor((s1 - s0) * density);
    for (let i = 0; i < count; i++) {
      const s = range(s0, s1), side = rnd() < .5 ? -1 : 1, o = side * range(oMin, oMax);
      const [x, y, z, p] = place(s, o);
      if (inTunnelSurface(s, abs(o))) continue;
      fn(x, y, z, s, o, p);
    }
  }
  const inTunnelSurface = (s, a) => mountain(s, a) > .2 && a < 40;
  const coastal2 = s => inRange(s, [sections.coast[0] - 150, sections.coast[1] + 150]);
  const greens = [0x24361f, 0x2b3f22, 0x1f3020, 0x34452a, 0x283a2c];
  const cedarGreens = [0x1b2a1c, 0x203222, 0x172519, 0x22301e];
  const blossoms = [0xe48aa6, 0xd9768f, 0xf0a3b8, 0xf5b8c8, 0xc9637f];
  /* ---------- highway furniture */
  const sEndHighway = S_GATE;
  // Guardrails with posts, and the teal neon strip on the barrier.
  // Continuous paving under the city sidewalk pieces, so curves never show a gap.
  {
    const pave = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#2c3138'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 * 32; x < w + 64; x += 64) {
        const c = 40 + floor(rnd() * 16); g.fillStyle = `rgb(${c},${c + 4},${c + 10})`; g.fillRect(x - 62, y + 1, 61, 30);
      }
    }, true);
    const paveMat = std(0xffffff, .3, .1, {map: pave, envMapIntensity: 1.1});
    const kerbMat = std(0x3a434d, .4, .5);
    for (const d of DISTRICTS) for (const side of d.sides) {
      for (let s0 = d.s0; s0 < d.s1; s0 += 400) {
        const s1 = min(d.s1, s0 + 400), rows = [];
        for (let s = s0; s <= s1 + .01; s += 4) if (abs(s - sections.river) > 150) rows.push(min(s, s1));
        if (rows.length < 2) continue;
        const cols = [[16.1, 0], [16.1, .14], [21.8, .14]];
        const pos = new Float32Array(rows.length * 3 * 3), uv = new Float32Array(rows.length * 3 * 2), idx = [];
        rows.forEach((s, r) => {
          cols.forEach(([o, y], j) => {
            const p = frame(s, side * o, tmpF), k = r * 3 + j;
            pos[k * 3] = p.x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = p.z;
            uv[k * 2] = s / 4; uv[k * 2 + 1] = o / 4;
          });
          if (r && rows[r] - rows[r - 1] < 5) for (let j = 0; j < 2; j++) {
            const a2 = (r - 1) * 3 + j;
            if (side > 0) idx.push(a2, a2 + 3, a2 + 1, a2 + 1, a2 + 3, a2 + 4); else idx.push(a2, a2 + 1, a2 + 3, a2 + 1, a2 + 4, a2 + 3);
          }
        });
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
        const m = new T.Mesh(g, paveMat); m.name = 'route sidewalk'; m.material.side = T.DoubleSide; root.add(m);
      }
    }
  }
  const sidewalkAt = (s, side) => { const d = districtAt(s); return d && d.sides.includes(side) && abs(s - sections.river) >= 150 && s > d.s0 && s < d.s1; };
  for (let s = S_ROAD + 4; s < S_GATE - 6; s += 6) {
    if (tunnels.some(t => inRange(s, [t[0] + 2, t[1] - 2]))) continue;
    for (const side of [-1, 1]) {
      if (sidewalkAt(s, side)) continue;
      const a = frame(s, side * 16.9, {}), b = frame(s + 6, side * 16.9, {});
      const yaw = atan2(-(b.z - a.z), b.x - a.x), l = hypot(b.x - a.x, b.z - a.z);
      put('railPost', a.x, 0, a.z, yaw);
      put('rail', (a.x + b.x) / 2, .62, (a.z + b.z) / 2, yaw, l, 1, 1);
      put('neonStrip', (a.x + b.x) / 2, .86, (a.z + b.z) / 2, yaw, l, 1, 1);
    }
  }

  /* ---------- tunnels */
  // Cyberpunk tunnel: dark metal panels, cyan and magenta light lines along the
  // walls, a dark ceiling. v=1 is the floor (canvas top); u runs 12 m per tile.
  const concrete = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#0d1014'; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, 0, h * .9); grd.addColorStop(0, '#242a31'); grd.addColorStop(.6, '#181c22'); grd.addColorStop(1, '#0b0d10');
    g.fillStyle = grd; g.fillRect(0, 0, w, h * .9);
    for (let x = 0; x < w; x += 64) { g.fillStyle = '#07090c'; g.fillRect(x, 0, 3, h * .9); g.fillStyle = 'rgba(120,140,160,.12)'; g.fillRect(x + 3, 0, 2, h * .9); }
    for (const y of [.2, .42, .66]) { g.fillStyle = '#07090c'; g.fillRect(0, y * h, w, 3); }
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '140,160,180'},${rnd() * .07})`; g.fillRect(rnd() * w, rnd() * h * .9, 2, 2); }
    g.fillStyle = '#1a1d22'; g.fillRect(0, 0, w, h * .04);
    for (const [y, c] of [[.125, '#0f3b44'], [.5, '#3f1036'], [.89, '#2a2f36']]) { g.fillStyle = c; g.fillRect(0, y * h - 7, w, 14); }
  }, true);
  const glow = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (const [y, c, t] of [[.125, '#19f2e0', 6], [.5, '#ff2fb4', 5], [.89, '#cfe6ff', 3]]) {
      g.shadowColor = c; g.shadowBlur = 14; g.fillStyle = c; g.fillRect(0, y * h - t / 2, w, t);
    }
    g.shadowBlur = 0;
  }, true);
  concrete.repeat.set(1, 1); glow.repeat.set(1, 1);
  const tunnelMat = std(0xa8b0ba, .38, .55, {map: concrete, side: T.DoubleSide, envMapIntensity: .22, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 2.4});
  const profile = [[-17.2, -.2], [-17.2, 5.8], [-15.6, 8.2], [-12, 10], [-6, 11.1], [0, 11.4], [6, 11.1], [12, 10], [15.6, 8.2], [17.2, 5.8], [17.2, -.2]];
  for (const [t0, t1] of tunnels) {
    for (let s0 = t0; s0 < t1; s0 += 400) {
      const s1 = min(t1, s0 + 400), rows = [];
      for (let s = s0; s <= s1 + .01; s += 8) rows.push(min(s, s1));
      const W = profile.length, pos = new Float32Array(rows.length * W * 3), uv = new Float32Array(rows.length * W * 2), idx = [];
      rows.forEach((s, r) => {
        let acc = 0;
        profile.forEach(([o, y], j) => {
          if (j) acc += hypot(o - profile[j - 1][0], y - profile[j - 1][1]);
          const p = frame(s, o, tmpF), k = r * W + j;
          pos[k * 3] = p.x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = p.z;
          uv[k * 2] = s / 8; uv[k * 2 + 1] = j < W / 2 ? acc / 8 : (acc / 8);
        });
        if (r) for (let j = 0; j < W - 1; j++) { const a = (r - 1) * W + j; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
      });
      // Wall texture: the stripe band sits low on the walls.
      rows.forEach((s, r) => profile.forEach(([o, y], j) => { uv[(r * W + j) * 2 + 1] = 1 - sat(y / 7.2); uv[(r * W + j) * 2] = s / 12; }));
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      const shell = new T.Mesh(g, tunnelMat); shell.name = 'tunnel'; root.add(shell);
    }
    for (let s = t0 + 2; s < t1; s += 4) for (const side of [-1, 1]) {
      const p = frame(s, side * 12, {});
      put('sodium', p.x, 9.85, p.z, alongYaw(p), 1.15, 1, 1, undefined, side * .38);
    }
    for (let s = t0; s < t1; s += 8) for (const side of [-1, 1]) {
      const a = frame(s, side * 12.05, {}), b = frame(s + 8, side * 12.05, {});
      put('lampRail', (a.x + b.x) / 2, 10.02, (a.z + b.z) / 2, alongYaw(a), 8.02, 1, 1, undefined, side * .38);
      const c = frame(s, side * 16.85, {}), d = frame(s + 8, side * 16.85, {});
      put('kerbLed', (c.x + d.x) / 2, .12, (c.z + d.z) / 2, alongYaw(c), 8.02, 1, 1);
      const m = frame(s, 0, {}), m2 = frame(s + 8, 0, {});
      if (side > 0) put('ceilLed', (m.x + m2.x) / 2, 11.32, (m.z + m2.z) / 2, alongYaw(m), 8.02, 1, 1);
      const e = frame(s, side * 14.6, {}), f2 = frame(s + 8, side * 14.6, {});
      put('cableTray', (e.x + f2.x) / 2, 9.7, (e.z + f2.z) / 2, alongYaw(e), 8.02, 1, 1, undefined, side * .25);
    }
    for (let s = t0 + 12; s < t1; s += 24) for (const side of [-1, 1]) {
      const p = frame(s, side * 17.12, {});
      put(((s - t0) / 24 | 0) % 2 ? 'delinW' : 'delinG', p.x, 1.15, p.z, alongYaw(p));
    }
    for (let s = t0 + 150; s < t1 - 60; s += 200) { const p = frame(s, -17.1, {}); put('sos', p.x, 1.6, p.z, alongYaw(p)); }
    for (let s = t0 + 100; s < t1 - 60; s += 160) for (const o of [-6, 6]) { const p = frame(s, o, {}); put('jetFan', p.x, 9.9, p.z, atan2(p.fx, p.fz)); }
    // Lane-control LED boards over each carriageway every 250 m.
    for (let s = t0 + 120; s < t1 - 40; s += 250) for (const o of [-8, 8]) { const p = frame(s, o, {}); put('ledSign', p.x, 8.3, p.z, acrossYaw(p), 12, 1.6, 1); }
    for (let s = t0 + 50; s < t1; s += 200) for (const side of [-1, 1]) {
      const p = frame(s, side * 17.1, {}); put('exitSign', p.x, 3.2, p.z, alongYaw(p));
    }
    for (let s = t0; s < t1; s += 6) for (const side of [-1, 1]) {
      const a = frame(s, side * 16.9, {}), b = frame(s + 6, side * 16.9, {});
      put('neonStrip', (a.x + b.x) / 2, .3, (a.z + b.z) / 2, atan2(-(b.z - a.z), b.x - a.x), 6.02, 1.4, 1.4);
    }
    // Portal facades with the tunnel name.
    for (const [s, facing] of [[t0, 1], [t1, -1]]) portal(s, facing, t0 === tunnels[0][0] ? ['瑞穂隧道', 'MIZUHO TUNNEL'] : ['雲居隧道', 'KUMOI TUNNEL']);
  }
  function portal(s, facing, [jp, en]) {
    const shape = new T.Shape();
    shape.moveTo(-42, -2); shape.lineTo(42, -2); shape.lineTo(42, 30); shape.lineTo(-42, 30); shape.lineTo(-42, -2);
    const hole = new T.Path();
    hole.moveTo(profile[0][0], -2);
    for (const [o, y] of profile) hole.lineTo(o, max(y, -2));
    hole.lineTo(profile[0][0], -2);
    shape.holes.push(hole);
    const g = new T.ExtrudeGeometry(shape, {depth: 5, bevelEnabled: false});
    g.translate(0, 0, -2.5);
    const mesh = new T.Mesh(g, std(0x7d8186, .7, .05));
    const p = frame(s, 0, {});
    mesh.position.set(p.x, 0, p.z); mesh.rotation.y = atan2(p.fx, p.fz); root.add(mesh);
    const plaque = canvasTexture(1024, 192, (g2, w, h) => {
      g2.fillStyle = '#20262c'; g2.fillRect(0, 0, w, h);
      g2.strokeStyle = '#b6bcc2'; g2.lineWidth = 8; g2.strokeRect(6, 6, w - 12, h - 12);
      g2.fillStyle = '#e9edf0'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.font = `bold 96px ${JPS}`; g2.fillText(jp, w * .3, h / 2 + 4);
      g2.font = `bold 58px Arial`; g2.fillText(en, w * .72, h / 2 + 4);
    });
    const sign = new T.Mesh(new T.PlaneGeometry(16, 3), new T.MeshStandardMaterial({map: plaque, emissiveMap: plaque, emissive: 0xffffff, emissiveIntensity: .45, roughness: .5}));
    const q = frame(s - facing * 2.65, 0, {});
    sign.position.set(q.x, 13.6, q.z); sign.rotation.y = facing > 0 ? faceBack(q) : atan2(q.fx, q.fz);
    root.add(sign);
    // Lamps either side of the arch.
    for (const side of [-1, 1]) {
      const r = frame(s - facing * 2.7, side * 20, {});
      const lampMesh = new T.Mesh(new T.BoxGeometry(1.2, .5, .5), emissive(0xffb36b, 6));
      lampMesh.position.set(r.x, 7.5, r.z); lampMesh.rotation.y = alongYaw(r); root.add(lampMesh);
    }
  }

  /* ---------- river bridge */
  {
    const s0 = sections.river - 75, s1 = sections.river + 75, rows = [];
    for (let s = s0; s <= s1; s += 6) rows.push(s);
    const deckProfile = [[-18.4, .05], [-18.4, -1.9], [18.4, -1.9], [18.4, .05]];
    const W = 4, pos = new Float32Array(rows.length * W * 3), idx = [];
    rows.forEach((s, r) => {
      deckProfile.forEach(([o, y], j) => { const p = frame(s, o, tmpF), k = r * W + j; pos[k * 3] = p.x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = p.z; });
      if (r) for (let j = 0; j < W - 1; j++) { const a = (r - 1) * W + j; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    root.add(new T.Mesh(g, std(0x6d7379, .6, .1, {side: T.DoubleSide})));
    for (let s = s0 + 15; s < s1; s += 30) for (const side of [-1, 1]) {
      const p = frame(s, side * 9, {});
      put('beam', p.x, -9, p.z, p.yaw, 2.6, 7.2, 2.6, 0x5f656b);
    }
    // Cable-stayed pylons with neon stays, the new landmark of the crossing.
    for (const ds of [-38, 38]) {
      const sc = sections.river + ds;
      for (const side of [-1, 1]) {
        const p = frame(sc, side * 21.5, {});
        put('pylon', p.x, -10, p.z, alongYaw(p), 3.2, 74, 4.2);
        put('aviation', p.x, 64.6, p.z, 0, 1, 1, 1);
        put('pylonLed', p.x - p.fz * side * -1.7, 0, p.z + p.fx * side * -1.7, alongYaw(p), .25, 62, .25);
        for (let k = 1; k <= 7; k++) for (const dir of [-1, 1]) {
          const q = frame(sc + dir * k * 7.5, side * 18.6, {});
          const dx = hypot(q.x - p.x, q.z - p.z), top = 60 - k * 1.6, dy = top - .9;
          const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, yaw = atan2(-(q.z - p.z), q.x - p.x);
          put('stay', mx, .9 + dy / 2, mz, yaw, hypot(dx, dy), 1, 1, undefined, atan2(-dy, dx));
        }
      }
      const a = frame(sc, -21.5, {});
      put('pylon', a.x - a.fz * 21.5, 60, a.z + a.fx * 21.5, acrossYaw(a), 46, 3, 3.6);
    }
    for (let s = s0; s < s1; s += 6) for (const side of [-1, 1]) {
      const a = frame(s, side * 18.45, {}), b = frame(s + 6, side * 18.45, {});
      put('neonStrip', (a.x + b.x) / 2, -.45, (a.z + b.z) / 2, atan2(-(b.z - a.z), b.x - a.x), 6.02, 2.2, 2.2);
      put('neonStrip', (a.x + b.x) / 2, -1.85, (a.z + b.z) / 2, atan2(-(b.z - a.z), b.x - a.x), 6.02, 1.6, 1.6);
    }
    kind('bridgeMast', Eden.geo('props', 'Mast'), Eden.mat());
    kind('bridgeMastDetail', Eden.geo('props', 'Detail'), Eden.mat());
    for (let s = s0 + 8; s < s1; s += 24) for (const side of [-1, 1]) {
      const p = frame(s, side * 17.6, {}), yaw = atan2(side * p.fx, side * p.fz);
      put('bridgeMast', p.x, 0, p.z, yaw); put('bridgeMastDetail', p.x, 0, p.z, yaw);
    }
    // Red arch railings, the landmark of the crossing.
    // Two tied arches per side: the chord follows the arch, hangers drop to the deck.
    const arch = u => .9 + 11 * sin(u * PI), n = 40, len = 130;
    for (const side of [-1, 1]) for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n, sa = s0 + 10 + u0 * len, sb = s0 + 10 + u1 * len;
      const a = frame(sa, side * 18, {}), b = frame(sb, side * 18, {});
      const ya = arch(u0), yb = arch(u1), l = hypot(b.x - a.x, b.z - a.z);
      put('verBox', (a.x + b.x) / 2, (ya + yb) / 2, (a.z + b.z) / 2, alongYaw(a), hypot(l, yb - ya) + .05, .55, .55, undefined, atan2(yb - ya, l));
      if (k % 2 === 0 && k) put('verBox', a.x, ya / 2, a.z, alongYaw(a), .14, ya, .14);
    }
  }

  /* ---------- overhead signs */
  const signTexture = canvasTexture(1024, 1280, (g, w, h) => {
    const rows = [['花街', 'HANAMACHI', '18 km'], ['花街', 'HANAMACHI', '12 km'], ['花街', 'HANAMACHI', '8 km'], ['花街', 'HANAMACHI', '4 km'], ['花街', 'HANAMACHI', '1 km']];
    rows.forEach(([jp, en, km], i) => {
      const y = i * 256;
      g.fillStyle = '#0d6b3d'; g.fillRect(0, y, w, 256);
      g.strokeStyle = '#f2f5f2'; g.lineWidth = 8; g.strokeRect(10, y + 10, w - 20, 236);
      g.fillStyle = '#f5f7f5'; g.textBaseline = 'middle';
      g.font = `bold 110px ${JP}`; g.textAlign = 'left'; g.fillText(jp, 60, y + 98);
      g.font = 'bold 54px Arial'; g.fillText(en, 64, y + 196);
      g.textAlign = 'right'; g.font = 'bold 120px Arial'; g.fillText(km, w - 60, y + 128);
      g.beginPath(); g.moveTo(w - 330, y + 40); g.lineTo(w - 300, y + 12); g.lineTo(w - 270, y + 40); g.fill();
    });
  });
  const signMat = new T.MeshStandardMaterial({map: signTexture, emissiveMap: signTexture, emissive: 0xffffff, emissiveIntensity: .55, roughness: .4, side: T.DoubleSide});
  const remain = [18000, 12000, 8000, 4000, 1000];
  remain.forEach((r, i) => {
    let s = S_GATE - r;
    while (tunnels.some(t => inRange(s, [t[0] - 60, t[1] + 60])) || abs(s - sections.river) < 100) s -= 80;
    const p = frame(s, 0, {});
    for (const side of [-1, 1]) { const q = frame(s, side * 17.3, {}); put('pole', q.x, 0, q.z, 0, 1.6, 8.6, 1.6); }
    put('beam', p.x, 8.1, p.z, acrossYaw(p), 34.6, .5, .5, 0x8f979e);
    const geo = new T.PlaneGeometry(11, 2.75);
    const uv = geo.attributes.uv.array;
    for (let k = 1; k < uv.length; k += 2) uv[k] = 1 - (i + (1 - uv[k])) / 5;
    const panel = new T.Mesh(geo, signMat);
    const c = frame(s, -8, {});
    panel.position.set(c.x, 9.9, c.z); panel.rotation.y = faceBack(c); root.add(panel);
  });

  /* ---------- torii over the approach and stone lanterns along it */
  function torii(x, z, yaw, span, height, thick) {
    const ax = cos(yaw), az = -sin(yaw);       // local x axis in world
    for (const side of [-1, 1]) put('vermilion', x + ax * side * span / 2, 0, z + az * side * span / 2, 0, thick, height, thick);
    put('blackBox', x, height + thick * .75, z, yaw, span + thick * 7, thick * 1.1, thick * 1.9);
    put('verBox', x, height - thick * .2, z, yaw, span + thick * 5, thick * .9, thick * 1.5);
    put('verBox', x, height * .8, z, yaw, span + thick * 2.6, thick * .7, thick * .7);
    put('blackBox', x, height * .9, z, yaw, thick * .8, height * .14, thick * .5);
  }
  for (const s of [sections.approach[0] + 40, (sections.approach[0] + S_GATE) / 2]) {
    const p = frame(s, 0, {}); torii(p.x, p.z, -p.yaw, 39, 15, 1.1);
  }
  for (let s = sections.approach[0]; s < S_GATE - 20; s += 30) for (const side of [-1, 1]) {
    const p = frame(s, side * 19.8, {});
    put('stone', p.x, 0, p.z, p.yaw); put('stoneLight', p.x, 1.55, p.z, p.yaw);
  }

  /* ---------- Shiokaze coast: breakwater, sea stacks, squid boats and a lighthouse */
  {
    const [c0, c1] = sections.coast;
    const arm = new T.ConeGeometry(.55, 1.5, 6).translate(0, .75, 0);
    const dirs = [[0, 1, 0], [.943, -.333, 0], [-.471, -.333, .816], [-.471, -.333, -.816]];
    kind('tetrapod', mergeGeometries(dirs.map(d => arm.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...d).normalize())))),
      std(0x8a8d8f, .85));
    for (let s = c0; s < c1; s += 2.6) for (const o of [22, 25.5, 29]) {
      const p = frame(s + range(-.8, .8), o + range(-.8, .8), {});
      put('tetrapod', p.x, range(-.9, -.2), p.z, rnd() * TAU, 1.6, 1.6, 1.6, undefined, range(-.6, .6), range(-.6, .6));
    }
    for (let i = 0; i < 70; i++) {
      const s = range(c0, c1), o = range(50, 520), p = frame(s, o, {}), r = range(5, 16);
      put('rock', p.x, -4, p.z, rnd() * TAU, r, r * range(.8, 1.8), r * range(.7, 1.1), pick([0x3a3d40, 0x34373a, 0x44474a]));
    }
    // Squid boats: bright bulbs strung over small hulls, far out at sea.
    for (let i = 0; i < 16; i++) {
      const s = range(c0, c1), o = range(160, 560), p = frame(s, o, {}), yaw = rnd() * TAU;
      put('beam', p.x, -1.2, p.z, yaw, 3.2, 1.6, 12, 0x1d2730);
      put('beam', p.x, .2, p.z, yaw, 2.4, 2, 3, 0xd9dde0);
      for (let k = 0; k < 6; k++) {
        const t = (k - 2.5) * 1.8;
        put('lanternW', p.x + sin(yaw) * t, 3, p.z + cos(yaw) * t, 0, .45, .45, .45);
      }
    }
    // Lighthouse on a rocky islet.
    const sl = (c0 + c1) / 2, lp = frame(sl, 140, {});
    put('rock', lp.x, -6, lp.z, 0, 30, 14, 26, 0x3d4043);
    const lh = new T.Group(); lh.position.set(lp.x, 6, lp.z); root.add(lh);
    for (let k = 0; k < 6; k++) {
      const m = new T.Mesh(new T.CylinderGeometry(3.6 - k * .3, 3.9 - k * .3, 4, 18), std(k % 2 ? 0xb8321f : 0xeeeeea, .5));
      m.position.y = 2 + k * 4; lh.add(m);
    }
    const lampRoom = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 2.6, 14), emissive(0xfff0c8, 8));
    lampRoom.position.y = 25.3; lh.add(lampRoom);
    const cap = new T.Mesh(new T.ConeGeometry(2.8, 2.4, 14), std(0x20262c, .4, .5)); cap.position.y = 27.8; lh.add(cap);
    const beamMat = new T.MeshBasicMaterial({color: 0xfff1c9, transparent: true, opacity: .16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide});
    const beam = new T.Mesh(new T.ConeGeometry(14, 260, 24, 1, true).translate(0, -130, 0).rotateX(-PI / 2), beamMat);
    beam.position.y = 25.3; lh.add(beam);
    lighthouseBeam = beam;
  }

  /* ---------- Hanamachi */
  buildTown();
  function buildTown() {
    const tex = {};
    tex.lattice = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#ffb565'; g.fillRect(0, 0, w, h);
      const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, 'rgba(60,20,0,.55)'); grd.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a1a12';
      for (let x = 0; x < w; x += 12) g.fillRect(x, 0, 6, h);
      g.fillRect(0, 0, w, 14); g.fillRect(0, h - 22, w, 22); g.fillRect(0, h * .45, w, 8);
    });
    tex.latticeGlow = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff9a40';
      for (let x = 6; x < w; x += 12) g.fillRect(x, 14, 6, h * .45 - 14), g.fillRect(x, h * .45 + 8, 6, h * .55 - 30);
    });
    tex.plaster = canvasTexture(256, 128, (g, w, h) => {
      g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,80,60,${rnd() * .07})`; g.fillRect(rnd() * w, rnd() * h, 3, 3); }
      g.fillStyle = '#2b2119'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
      g.fillStyle = '#3a2d22'; g.fillRect(w * .2, h * .3, w * .6, h * .4);
      g.fillStyle = '#ffcf8a'; for (let x = w * .2 + 6; x < w * .8 - 4; x += 14) g.fillRect(x, h * .3 + 6, 7, h * .4 - 12);
    });
    tex.plasterGlow = canvasTexture(256, 128, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffb860'; for (let x = w * .2 + 6; x < w * .8 - 4; x += 14) g.fillRect(x, h * .3 + 6, 7, h * .4 - 12);
    });
    tex.tiles = canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = '#2f343b'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) { g.fillStyle = '#20242a'; g.fillRect(0, y, w, 4); }
      for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, 0, 6, h); }
    }, true);
    tex.tiles.repeat.set(4, 2);
    tex.stone = canvasTexture(512, 512, (g, w, h) => {
      g.fillStyle = '#3c3d3f'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 * 32; x < w + 64; x += 64) {
        const c = 46 + floor(rnd() * 40); g.fillStyle = `rgb(${c},${c},${c + 4})`; g.fillRect(x - 62, y + 2, 60, 60);
      }
    }, true);
    tex.stone.repeat.set(24, 24);
    const latticeMat = new T.MeshStandardMaterial({map: tex.lattice, emissiveMap: tex.latticeGlow, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: .7});
    const plasterMat = new T.MeshStandardMaterial({map: tex.plaster, emissiveMap: tex.plasterGlow, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: .85});
    const roofMat = new T.MeshStandardMaterial({map: tex.tiles, color: 0xffffff, roughness: .45, metalness: .2});
    kind('facadeLow', new T.PlaneGeometry(1, 1).translate(0, .5, 0), latticeMat);
    kind('facadeHigh', new T.PlaneGeometry(1, 1).translate(0, .5, 0), plasterMat);
    kind('tileRoof', prism(), roofMat, {colors: true});
    kind('body', box(1, 1, 1, 0, .5, .5), std(0xffffff, .8), {colors: true});
    kind('eave', box(1, .12, 1, 0, 0, -.5), std(0xffffff, .55, .2), {colors: true});
    kind('vending', box(1, 1, 1, 0, .5, 0), std(0x111111, .4, 0, {emissive: 0xffffff, emissiveIntensity: 1}), {colors: true});
    // Noren curtains: six designs.
    const noren = ['酒', '麺', '茶', '湯', '宿', '菓'].map((ch, i) => {
      const t = canvasTexture(256, 160, (g, w, h) => {
        g.fillStyle = ['#1c2c58', '#6b1b1b', '#22402f', '#2c2c2c', '#4b2a5a', '#7a4a12'][i]; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = w / 3; x < w; x += w / 3) g.fillRect(x - 2, 30, 4, h);
        g.fillStyle = '#f4efe2'; g.font = `bold 110px ${JPS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, w / 2, h / 2 + 6);
      });
      const name = 'noren' + i;
      kind(name, new T.PlaneGeometry(1, 1).translate(0, -.5, 0), new T.MeshStandardMaterial({map: t, roughness: .9, side: T.DoubleSide, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .25}));
      return name;
    });
    // Sign atlases: vertical blade signs and neon panels share one texture.
    const words = ['居酒屋', 'ラーメン', '旅館', '甘味処', '寿司', '酒場', '焼鳥', '団子', 'カラオケ', '喫茶', '蕎麦', '花街', '銭湯', 'うどん', '天ぷら', '茶屋'];
    const atlas = canvasTexture(1024, 1024, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      words.forEach((word, i) => {
        const cx = (i % 8) * 128, cy = floor(i / 8) * 512;
        const neon = i % 3 === 0;
        g.fillStyle = neon ? '#06070c' : pick(['#efe4c8', '#7c1d16', '#1a2a4a', '#e8c25a']);
        g.fillRect(cx + 6, cy + 6, 116, 500);
        g.strokeStyle = neon ? pick(['#ff3fa4', '#27f0d2', '#ffb020']) : '#2a1a10'; g.lineWidth = neon ? 6 : 8;
        g.strokeRect(cx + 10, cy + 10, 108, 492);
        g.fillStyle = neon ? g.strokeStyle : (g.fillStyle === '#efe4c8' || g.fillStyle === '#e8c25a' ? '#1b120c' : '#f7efe0');
        if (neon) { g.shadowColor = g.fillStyle; g.shadowBlur = 18; }
        const chars = [...word], size = min(96, 460 / chars.length);
        g.font = `bold ${size}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        chars.forEach((c, k) => g.fillText(c, cx + 64, cy + 256 + (k - (chars.length - 1) / 2) * size * 1.02));
        g.shadowBlur = 0;
      });
    });
    const signGeo = [], uvRects = words.map((_, i) => [(i % 8) / 8, 1 - (floor(i / 8) + 1) / 2, 1 / 8, 1 / 2]);
    const signMesh = (x, y, z, yaw, w, h, i) => {
      const g = new T.PlaneGeometry(w, h);
      const [u0, v0, du, dv] = uvRects[i % words.length], uv = g.attributes.uv.array;
      for (let k = 0; k < uv.length; k += 2) { uv[k] = u0 + uv[k] * du; uv[k + 1] = v0 + uv[k + 1] * dv; }
      g.rotateY(yaw).translate(x, y, z); signGeo.push(g);
      const back = g.clone(); back.index && back.index.array.reverse(); signGeo.push(back);
    };
    const lanterns = [];
    const house = (fx, fz, ux, uz, ax, az, w, d, kindOf) => {
      // (fx,fz): facade centre at street level. (ux,uz): along the street. (ax,az): away from the street.
      const yaw = atan2(ax, az);
      const wood = pick([0x2e1f17, 0x3a271c, 0x24180f, 0x45301f]);
      const h1 = kindOf === 'tea' ? 3.6 : 3.3, h2 = kindOf === 'tea' ? 0 : range(2.5, 3.1);
      put('body', fx, 0, fz, yaw, w, h1, d, wood);
      put('facadeLow', fx - ax * .03, .05, fz - az * .03, yaw + PI, w * .96, h1 - .25, 1);
      put('eave', fx - ax * .05, h1 + .05, fz - az * .05, yaw, w + .4, 1, 1.5, 0x262a30, 0, -.32);
      let top = h1;
      if (h2) {
        put('body', fx + ax * 1.2, h1, fz + az * 1.2, yaw, w, h2, d - 1.2, 0xd8d1c1);
        put('facadeHigh', fx + ax * 1.17, h1 + .05, fz + az * 1.17, yaw + PI, w * .96, h2 - .1, 1);
        top = h1 + h2;
      }
      put('tileRoof', fx + ax * (d / 2 + (h2 ? .6 : 0)), top, fz + az * (d / 2 + (h2 ? .6 : 0)), yaw, w + .7, range(2.2, 3), d + 1.6, pick([0xffffff, 0xd8dde4, 0xc8ccd2]));
      // Door curtain and lantern.
      const u = range(-w * .25, w * .25);
      put(pick(noren), fx + ux * u - ax * .25, 2.75, fz + uz * u - az * .25, yaw + PI, 1.7, 1.05, 1);
      const lx = fx + ux * (u + 1.3) - ax * .7, lz = fz + uz * (u + 1.3) - az * .7;
      put(rnd() < .75 ? 'lantern' : 'lanternW', lx, 2.55, lz, 0, .33, .48, .33);
      lanterns.push([lx, lz]);
      if (rnd() < .45) {
        const e = fx + ux * (w / 2 - .4) - ax * .55, f = fz + uz * (w / 2 - .4) - az * .55;
        signMesh(e, h1 + 1.9, f, yaw + PI / 2, .75, 3, floor(rnd() * 64));
      }
      if (rnd() < .08) put('vending', fx + ux * (w / 2 + .7) - ax * .6, 0, fz + uz * (w / 2 + .7) - az * .6, yaw, .9, 1.85, .7, pick([0xff4a6a, 0x3ac0ff, 0xf2f2f2]));
    };
    // Fill a street frontage. The street runs from a to b; the buildings sit on side 'dir'.
    // Raised sidewalks between the roads and the shopfronts, in wet stone.
    const walk = [];
    const slab = (x0, z0, x1, z1) => {
      const g = new T.BoxGeometry(abs(x1 - x0), .18, abs(z1 - z0)).translate((x0 + x1) / 2, .09, (z0 + z1) / 2);
      const pos = g.attributes.position.array, uv = g.attributes.uv.array;
      for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { uv[j] = (pos[i] + pos[i + 1]) / 3; uv[j + 1] = (pos[i + 2] + pos[i + 1]) / 3; }
      walk.push(g);
    };
    const zs = [TOWN.z1 - 14, ...crossZ.flatMap(z => [z + 7, z - 7])];
    for (let k = 0; k < zs.length - 1; k += 2) {
      const za = zs[k], zb = max(zs[k + 1], -20672);
      if (za <= -20672) break;
      slab(MAIN_X + 10.4, zb, MAIN_X + 15, za); slab(MAIN_X - 15, zb, MAIN_X - 10.4, za);
      slab(backX[0] - 11, zb, backX[0] - 7.3, za); slab(backX[0] + 7.3, zb, backX[0] + 11, za);
    }
    for (const z of crossZ.slice(0, 3)) for (const [xa, xb] of [[MAIN_X + 10.4, backX[1] - 7.3], [backX[0] + 7.3, MAIN_X - 10.4]]) {
      slab(min(xa, xb), z - 11, max(xa, xb), z - 7.3); slab(min(xa, xb), z + 7.3, max(xa, xb), z + 11);
    }
    const paving = tex.stone.clone(); paving.repeat.set(1, 1); paving.needsUpdate = true;
    const walkMesh = new T.Mesh(mergeGeometries(walk), new T.MeshStandardMaterial({map: paving, roughness: .32, metalness: .1, envMapIntensity: 1.1}));
    walkMesh.name = 'sidewalks'; root.add(walkMesh);
    // Lantern strings across the main street.
    for (let z = TOWN.z1 - 22; z > -20660; z -= 16) {
      if (crossZ.some(c => abs(c - z) < 10)) continue;
      put('beam', MAIN_X, 8.6, z, 0, 30, .04, .04, 0x111111);
      for (let i = 0; i < 11; i++) {
        const x = MAIN_X - 12.5 + i * 2.5, sag = 1.1 * (1 - ((i - 5) / 5.5) ** 2);
        put(i % 2 ? 'lanternW' : 'lantern', x, 8.1 - sag, z, 0, .34, .48, .34);
      }
    }
    // The gate.
    torii(MAIN_X, TOWN.z1 - 6, 0, 28, 15.5, 1.05);
    // Senbon torii along the eastern back street.
    for (let z = crossZ[0] - 14; z > crossZ[2] + 14; z -= 7.5) torii(TORII_STREET, z, 0, 11.8, 6.2, .42);
    for (let z = crossZ[0] - 10; z > crossZ[2] + 10; z -= 11) for (const side of [-1, 1]) {
      put('stone', TORII_STREET + side * 7.7, 0, z, 0, .7, .7, .7); put('stoneLight', TORII_STREET + side * 7.7, 1.08, z, 0, .7, .7, .7);
    }
    // Plaza: wet stone pavement, the pagoda and the hall.
    const plazaMesh = new T.Mesh(new T.PlaneGeometry(176, 180).rotateX(-PI / 2), new T.MeshStandardMaterial({map: tex.stone, roughness: .28, metalness: .15, envMapIntensity: 1.2}));
    plazaMesh.position.set(300, .008, -20762); root.add(plazaMesh);
    pagoda(300, -20785);
    for (const [x, z] of PLAZA_LANTERNS) { put('stone', x, 0, z, 0, 1.25, 1.25, 1.25); put('stoneLight', x, 1.95, z, 0, 1.25, 1.25, 1.25); }
    for (const x of [244, 356]) for (let z = -20700; z > -20850; z -= 30) put('lanternW', x, 4.2, z, 0, .7, .9, .7);
    hall(300, -20900);
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
      const x = 300 + side * (36 + i * 9), z = -20850;
      put('stone', x, 0, z, 0, 1.1, 1.1, 1.1); put('stoneLight', x, 1.7, z, 0, 1.1, 1.1, 1.1);
    }
    for (let i = 0; i < 160; i++) {
      const x = range(TOWN.x0 - 160, TOWN.x1 + 160), z = range(TOWN.z0 - 220, TOWN.z1 + 60);
      if (x > TOWN.x0 - 40 && x < TOWN.x1 + 40 && z > TOWN.z0 - 60 && z < TOWN.z1 + 30) continue;
      tree(x, z, 'cedar', range(1.6, 3), pick(cedarGreens));
    }
    if (signGeo.length) {
      const mat = new T.MeshStandardMaterial({map: atlas, emissiveMap: atlas, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: .5});
      const g = mergeGeometries(signGeo), mesh = new T.Mesh(g, mat); mesh.name = 'signs'; root.add(mesh);
    }
  }
  function pagoda(x, z) {
    const group = new T.Group(); group.position.set(x, 0, z); group.scale.setScalar(1.75); root.add(group);
    const red = std(0xb8321f, .55), wood = std(0x3a2418, .7), roofM = std(0x252a30, .45, .25), gold = std(0xc9a24a, .3, .9, {emissive: 0x6b4a10, emissiveIntensity: .6});
    const add = (geo, mat, y) => { const m = new T.Mesh(geo, mat); m.position.y = y; group.add(m); return m; };
    add(new T.BoxGeometry(15, 1.6, 15).translate(0, .8, 0), std(0x6c6a66, .85), 0);
    add(new T.BoxGeometry(17, .5, 17).translate(0, .25, 0), std(0x5b5955, .9), 0);
    let y = 1.6;
    for (let i = 0; i < 5; i++) {
      const sz = 9.6 - i * 1.15, hgt = i ? 2.5 : 3.6;
      add(new T.BoxGeometry(sz, hgt, sz).translate(0, hgt / 2, 0), i ? red : wood, y);
      add(new T.BoxGeometry(sz * .98, .5, sz * .98).translate(0, hgt - .25, 0), std(0xe9e2d2, .7), y);
      for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) add(new T.BoxGeometry(.45, hgt, .45).translate(sx * sz / 2, hgt / 2, sz2 * sz / 2), red, y);
      y += hgt;
      const span = sz * 1.62;
      add(new T.BoxGeometry(span * 1.02, .45, span * 1.02).translate(0, .22, 0), std(0x1d2126, .5), y);
      const roof = add(new T.ConeGeometry(span * .74, 1.7, 4, 1, true).rotateY(PI / 4).translate(0, 1.05, 0), roofM, y);
      roof.material.side = T.DoubleSide;
      for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
        const l = add(new T.SphereGeometry(.28, 10, 8).scale(1, 1.35, 1), std(0x220704, .5, 0, {emissive: 0xff6a24, emissiveIntensity: 4}), y - .3);
        l.position.x = sx * span * .47; l.position.z = sz2 * span * .47;
      }
      y += .9;
    }
    add(new T.CylinderGeometry(.22, .3, 9, 8).translate(0, 4.5, 0), gold, y);
    for (let k = 0; k < 9; k++) add(new T.TorusGeometry(.62 - k * .025, .08, 6, 16).rotateX(PI / 2), gold, y + 1.6 + k * .62);
    add(new T.SphereGeometry(.42, 10, 8), gold, y + 9.2);
    // Floodlight glow at the base.
    for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
      const m = add(new T.BoxGeometry(.6, .35, .6), emissive(0xffd9a0, 5), 1.75);
      m.position.x = sx * 6.7; m.position.z = sz2 * 6.7;
    }
  }
  function hall(x, z) {
    const group = new T.Group(); group.position.set(x, 0, z); root.add(group);
    const add = (geo, mat, y = 0) => { const m = new T.Mesh(geo, mat); m.position.y = y; group.add(m); return m; };
    add(new T.BoxGeometry(56, 2.2, 30).translate(0, 1.1, 0), std(0x67645f, .85));
    add(new T.BoxGeometry(44, 8, 22).translate(0, 4, 0), std(0x3a2418, .7), 2.2);
    const shoji = canvasTexture(512, 128, (g, w, h) => {
      g.fillStyle = '#f4d9a6'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#3a2418'; g.lineWidth = 4;
      for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
      for (let j = 0; j <= h; j += 32) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); }
    });
    const front = add(new T.PlaneGeometry(40, 6), new T.MeshStandardMaterial({map: shoji, emissiveMap: shoji, emissive: 0xffffff, emissiveIntensity: 1.4}), 5.6);
    front.position.z = 11.05;
    for (let i = -5; i <= 5; i++) { const c = add(new T.CylinderGeometry(.42, .42, 8, 10).translate(0, 4, 0), std(0xb8321f, .5), 2.2); c.position.set(i * 4.2, 2.2, 12.2); }
    const roof = add(new T.ConeGeometry(38, 9, 4, 1, true).rotateY(PI / 4).scale(1, 1, .62), std(0x23272d, .45, .25, {side: T.DoubleSide}), 14.5);
    add(new T.BoxGeometry(30, 1.2, 1.2), std(0xc9a24a, .3, .9), 18.6);
    for (const sx of [-1, 1]) {
      const l = add(new T.SphereGeometry(.9, 12, 10).scale(1, 1.4, 1), std(0x220704, .5, 0, {emissive: 0xff5a1e, emissiveIntensity: 4}), 8.5);
      l.position.set(sx * 9, 8.5, 13.4);
    }
  }

  // Trees must sit on the terrain: re-run their heights from the stored matrices.
  for (const c of chunks.values()) for (const [name, list] of c.parts) {
    if (!['trunk', 'cedar', 'leafy', 'sakura', 'bamboo', 'bambooTop'].includes(name)) continue;
    for (const item of list) {
      const e = item[0].elements, x = e[12], z = e[14];
      const i = nearestSample(x, z), dx = x - PX[i], dz = z - PZ[i];
      const o = -FZ[i] * dx + FX[i] * dz;
      e[13] += .3 + groundY(i * step, o);
    }
  }

  /* ---------- neon: holographic ad gantries, billboard towers, crosswalks */
  {
    const ads = [['龍神電力', 'RYUJIN POWER', '#19f2e0'], ['AKARI MOTORS', '赤狩自動車', '#ff8a1e'], ['ホロ寿司', 'HOLO SUSHI', '#ff2fb4'],
      ['未来銀行', 'MIRAI BANK', '#7cf6ff'], ['KAGE CORP', '影株式会社', '#c37bff'], ['桜ネット', 'SAKURA NET 6G', '#ff6fa8'],
      ['NEO SHUTO', '新首都 2099', '#45ff9a'], ['夜明けラーメン', 'DAWN RAMEN', '#ffd23a']];
    const atlas = canvasTexture(1024, 1024, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      ads.forEach(([a, b, col], i) => {
        const x = (i % 2) * 512, y = floor(i / 2) * 256;
        g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip();
        const grd = g.createLinearGradient(x, y, x, y + 256); grd.addColorStop(0, 'rgba(10,20,40,.55)'); grd.addColorStop(1, 'rgba(0,0,0,.2)');
        g.fillStyle = grd; g.fillRect(x, y, 512, 256);
        g.strokeStyle = col; g.lineWidth = 6; g.shadowColor = col; g.shadowBlur = 18; g.strokeRect(x + 10, y + 10, 492, 236);
        g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `900 ${[...a].length > 6 ? 62 : 84}px ${JP}`; g.fillText(a, x + 256, y + 104, 470);
        g.font = `700 40px ${JP}`; g.globalAlpha = .85; g.fillText(b, x + 256, y + 190, 470); g.globalAlpha = 1;
        g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.06)';
        for (let k = 0; k < 256; k += 4) g.fillRect(x, y + k, 512, 1);
        g.restore();
      });
    });
    const holo = new T.MeshBasicMaterial({map: atlas, color: new T.Color(2.2, 2.2, 2.2), transparent: true, opacity: .92, blending: T.AdditiveBlending, depthWrite: false, side: T.FrontSide});
    holo.color.setScalar(3);
    const panels = [], towersGeo = [];
    const panel = (x, y, z, yaw, w, h, i, list = panels) => {
      const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv.array, u0 = (i % 2) / 2, v0 = 1 - (floor(i / 2) + 1) / 4;
      for (let k = 0; k < uv.length; k += 2) { uv[k] = u0 + uv[k] / 2; uv[k + 1] = v0 + uv[k + 1] / 4; }
      list.push(g.rotateY(yaw).translate(x, y, z));
    };
    kind('gantryPole', box(1, 1, 1, 0, .5, 0), std(0x1b1f25, .35, .7));
    kind('gantryLed', box(1, 1, 1), emissive(0x19f2e0, 4.5));
    kind('gantryLedPink', box(1, 1, 1), emissive(0xff2fb4, 4.5));
    kind('zebra', new T.PlaneGeometry(1, 1).rotateX(-PI / 2), std(0xdfe6ee, .55, 0, {emissive: 0x3a4550, emissiveIntensity: .5}));
    let ad = 0;
    for (const d of DISTRICTS) {
      for (let s = d.s0 + 180; s < d.s1 - 100; s += 340) {
        if (abs(s - sections.river) < 200 || BASINS.some(([bx, bz]) => { const p = frame(s, 0, tmpF); return hypot(p.x - bx, p.z - bz) < 120; })) continue;
        const c = frame(s, 0, {}), yaw = acrossYaw(c);
        for (const side of [-1, 1]) { const q = frame(s, side * 17.4, {}); put('gantryPole', q.x, 0, q.z, yaw, .9, 9.6, .9); }
        put('gantryPole', c.x, 9.2, c.z, yaw, 35.6, .8, .9);
        put(ad % 2 ? 'gantryLedPink' : 'gantryLed', c.x, 9.62, c.z, yaw, 35.6, .08, .95);
        put(ad % 2 ? 'gantryLed' : 'gantryLedPink', c.x, 8.8, c.z, yaw, 35.6, .06, .95);
        // Two holographic screens facing oncoming traffic, one per carriageway.
        // The left screen stays clear of the Route 1 train deck (o < -11, above 12.3 m).
        for (const o of [-4, 8]) {
          const q = frame(s, o, {});
          panel(q.x, 11.6, q.z, faceBack(q), 12, 6, (ad++) % ads.length);
          panel(q.x, 11.6, q.z, atan2(q.fx, q.fz), 12, 6, (ad + 3) % ads.length);
        }
        // A zebra crossing beside each gantry.
        const zc = frame(s + 14, 0, {});
        for (let k = -7; k <= 7; k++) { const q = frame(s + 14, k * 2.1, {}); put('zebra', q.x, .02, q.z, alongYaw(q) + PI / 2, .95, 1, 4.2); }
      }
      // Tall billboard towers behind the first row, above the rooftops.
      for (let s = d.s0 + 300; s < d.s1 - 200; s += 620) for (const side of d.sides) {
        const p = frame(s, side * range(58, 72), {});
        if (BASINS.some(([bx, bz, , sc]) => hypot(p.x - bx, p.z - bz) < 70 * sc)) continue;
        const hgt = d.zone === 0 ? range(58, 82) : range(40, 60);
        put('gantryPole', p.x, 0, p.z, 0, 2.4, hgt, 2.4);
        put('gantryLed', p.x, hgt / 2, p.z, 0, 2.6, hgt * .9, .2);
        panel(p.x - p.fz * side * -1.5, hgt + 9, p.z + p.fx * side * -1.5, atan2(side * p.fz, -side * p.fx), 30, 15, (ad++) % ads.length, towersGeo);
        panel(p.x - p.fz * side * -1.5, hgt + 9, p.z + p.fx * side * -1.5, atan2(-side * p.fz, side * p.fx), 30, 15, (ad + 2) % ads.length, towersGeo);
      }
    }
    for (const list of [panels, towersGeo]) if (list.length) { const m = new T.Mesh(mergeGeometries(list), holo); m.name = 'holograms'; m.renderOrder = 30; root.add(m); }
    holoMat = holo;
  }
  /* ---------- Fuji terrace beacon: a column of light into the sky */
  {
    const beam = new T.Mesh(new T.CylinderGeometry(4, 9, 900, 24, 1, true).translate(0, 450, 0),
      new T.MeshBasicMaterial({color: new T.Color(.3, 1.6, 1.8), transparent: true, opacity: .22, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}));
    beam.position.set(450, 0, -24215); root.add(beam);
    const ring = new T.Mesh(new T.TorusGeometry(18, .6, 8, 48).rotateX(PI / 2), emissive(0x19f2e0, 6));
    ring.position.set(450, 1.2, -24215); root.add(ring);
    const ring2 = new T.Mesh(new T.TorusGeometry(26, .5, 8, 48).rotateX(PI / 2), emissive(0xff2fb4, 6));
    ring2.position.set(450, 2.4, -24215); root.add(ring2);
    fujiBeam = beam;
  }
  // Fuji-dō: giant torii every 150 m, stone lanterns, and a viewing terrace at the end.
  for (let z = -20900; z > -24000; z -= 150) torii(450, z, 0, 26, 17, 1.15);
  for (let z = -22250; z > -24000; z -= 24) for (const side of [-1, 1]) {
    put('stone', 450 + side * 13, 0, z, 0, 1.2, 1.2, 1.2); put('stoneLight', 450 + side * 13, 1.86, z, 0, 1.2, 1.2, 1.2);
  }
  {
    const deck = new T.Mesh(new T.PlaneGeometry(116, 140).rotateX(-PI / 2), std(0x34363a, .3, .15, {envMapIntensity: 1.2}));
    deck.position.set(450, .01, -24120); root.add(deck);
    torii(450, -24180, 0, 60, 30, 2.2);
    for (let i = 0; i < 12; i++) for (const side of [-1, 1]) put('lantern', 450 + side * (20 + i * 3), 3.2, -24186, 0, .6, .85, .6);
  }
  seal();

  /* ------------------------------------------------------------------ runtime */
  const alps = [];
  scene.traverse(o => { if (/Tidal \/ (Crown|Foothill)/.test(o.name)) alps.push(o); });
  let far = false, saved = null, lastPlace = '', cover = 0, notified = new Set();
  const notice = (text, t) => { try { window.sim?.notice?.(text, t); } catch (_) {} };
  const minimapPts = [];
  for (let i = firstOut; i <= round(S_PLAZA / step); i += 6) minimapPts.push([PX[i], PZ[i]]);
  // Highway traffic. Cars keep to the left like the city (northbound on -o).
  // They live in a window around the player and are drawn by the city fleet.
  const fleetCars = [];
  const lanes = [[-2, 1, 31], [-6, 1, 28], [-10, 1, 25], [-14, 1, 22], [2, -1, 31], [6, -1, 28], [10, -1, 25], [14, -1, 22]];
  const sMin = S_ROAD + 60, sMax = S_GATE - 90;
  function respawn(c, sp, initial) {
    const F = globalThis.SHUTO_FLEET, [o, dir, v] = lanes[floor(rnd() * lanes.length)];
    c.model = min(4, floor(rnd() * 4.3));
    c.paint = pick(F.paints[c.model]);
    [c.width, c.length] = F.designs[c.model];
    c.collisionRadius = c.width * .49;
    c.o = o; c.dir = dir; c.goal = v * range(.88, 1.12); c.speed = c.goal;
    // Appear out of sight: ahead in the fog, or behind when starting up.
    const ahead = initial ? range(-700, 900) : (rnd() < .7 ? 1 : -1) * range(560, 950);
    c.s = clamp(sp + ahead, sMin, sMax);
    c.phase = rnd() * TAU; c.brake = 0; c.contact = 0; c.active = true;
  }
  function vehicles(dt, cx, cz) {
    const F = globalThis.SHUTO_FLEET;
    if (!F || cz > -560 || inTown(cx, cz)) return fleetCars.length = 0, fleetCars;
    const i0 = nearestSample(cx, cz), sp = i0 * step;
    if (sp < sMin - 400 || sp > sMax + 400) return fleetCars.length = 0, fleetCars;
    const player = window.sim?.state;
    let po = 0, ps = sp;
    if (player) { const f = frame(sp, 0, tmpF); po = -f.fz * (player.x - f.x) + f.fx * (player.z - f.z); }
    if (!fleetCars.length) for (let k = 0; k < 44; k++) { const c = {}; respawn(c, sp, true); fleetCars.push(c); }
    for (const c of fleetCars) {
      if (abs(c.s - sp) > 1150 || c.s <= sMin || c.s >= sMax) { respawn(c, sp, false); }
      // Follow the car ahead in the same lane, and the player.
      let gap = Infinity;
      for (const d of fleetCars) if (d !== c && d.o === c.o) { const g = (d.s - c.s) * c.dir; if (g > 0 && g < gap) gap = g; }
      if (abs(po - c.o) < 2.2) { const g = (ps - c.s) * c.dir; if (g > 0 && g < gap) gap = g - 2; }
      const safe = 12 + c.speed * 1.1;
      let target = c.goal;
      if (gap < safe) target = min(target, max(0, (gap - 8) / safe) * c.goal);
      if (c.contact > 0) { target *= .3; c.contact -= dt; }
      const accel = target > c.speed ? 2.6 : -7.5;
      c.speed = target > c.speed ? min(target, c.speed + accel * dt) : max(target, c.speed + accel * dt);
      c.brake = target < c.speed - .5 || c.speed < 1 ? 1 : 0;
      c.s += c.dir * c.speed * dt;
      const f = frame(c.s, c.o, tmpF);
      c.x = f.x; c.z = f.z; c.yaw = f.yaw + (c.dir < 0 ? PI : 0);
      c.phase += c.speed * dt / .33;
    }
    return fleetCars;
  }
  globalThis.SHUTO_WORLD = {
    push, inCity, district: placeName, vehicles,
    get cover() { return cover; },
    recover(state) {
      if (inCity(state.x, state.z)) return null;
      // Nearest drivable point, facing the closest road direction.
      let best = null, bd = Infinity;
      for (const s of segs) {
        const d = segmentDistance(state.x, state.z, s, near);
        if (d < bd) { bd = d; const fx = s[2] - s[0], fz = s[3] - s[1], l = hypot(fx, fz) || 1; best = {x: near.x, z: near.z, fx: fx / l, fz: fz / l}; }
      }
      if (!best) return null;
      let yaw = atan2(best.fx, -best.fz);
      const heading = state.yaw;
      if (abs(atan2(sin(yaw - heading), cos(yaw - heading))) > PI / 2) yaw += PI;
      return {x: best.x - cos(yaw) * 2.6, z: best.z - sin(yaw) * 2.6, yaw};
    },
    minimap(g, s, line) {
      if (abs(s.x) < 760 && abs(s.z) < 760 && s.z > -500) return;
      for (let pass = 0; pass <= 1; pass++) {
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.strokeStyle = pass ? '#a9bcc5' : '#627489'; g.lineWidth = pass ? 10 : 16;
        g.beginPath(); let open = false;
        for (const [x, z] of minimapPts) {
          if (abs(x - s.x) > 420 || abs(z - s.z) > 420) { open = false; continue; }
          if (!open) { g.moveTo(x, z); open = true; } else g.lineTo(x, z);
        }
        g.stroke();
        if (inTown(s.x, s.z) || s.z < -19500) {
          g.lineWidth = pass ? 7 : 12;
          for (const z of crossZ) { g.beginPath(); g.moveTo(backX[0], z); g.lineTo(backX[1], z); g.stroke(); }
          for (const x of backX) { g.beginPath(); g.moveTo(x, crossZ[0]); g.lineTo(x, crossZ[3]); g.stroke(); }
          g.strokeRect(212, -20852, 176, 180);
          g.beginPath(); g.moveTo(450, -20700); g.lineTo(450, -24050); g.stroke();
        }
      }
    },
    travelTarget: {x: MAIN_X - 2.6, z: TOWN.z1 + 30, yaw: 0}
  };

  function update(dt, time, camera, wet, display) {
    const cx = camera.position.x, cz = camera.position.z;
    const isFar = hypot(cx, cz) > 1820;
    if (isFar !== far) {
      far = isFar;
      if (far) saved = cityObjects.map(o => o.visible);
      else if (saved) cityObjects.forEach((o, i) => { o.visible = saved[i]; });
    }
    if (far) for (const o of cityObjects) o.visible = false;
    const r = hypot(cx, cz);
    if (r > 1650 && r < 4200) for (const o of alps) o.visible = false;
    for (const c of chunks.values()) c.group.visible = hypot(c.x - cx, c.z - cz) < c.reach;
    if (lighthouseBeam) lighthouseBeam.rotation.y = time * .55;
    if (holoMat) holoMat.opacity = .82 + .1 * sin(time * 7.3) * sin(time * 2.1) + (sin(time * 31) > .985 ? -.4 : 0);
    if (fujiBeam) fujiBeam.material.opacity = .18 + .06 * sin(time * 1.7);
    // Shelter from the rain inside the tunnels.
    let sheltered = 0;
    if (!inCity(cx, cz) && !inTown(cx, cz) && cz < -800) {
      const i = nearestSample(cx, cz), s = i * step;
      const o = -FZ[i] * (cx - PX[i]) + FX[i] * (cz - PZ[i]);
      if (abs(o) < 11.5 && camera.position.y < 9.6) for (const [t0, t1] of tunnels) sheltered = max(sheltered, smooth(t0 - 4, t0 + 22, s) * (1 - smooth(t1 - 22, t1 + 4, s)));
    }
    cover += (sheltered - cover) * (1 - exp(-dt * 3));
    // Announcements.
    if (display) {
      const name = placeName(display.x, display.z);
      const label = name ? name[0] : 'CITY';
      if (label !== lastPlace) {
        if (lastPlace === 'CITY' && label !== 'CITY' && !notified.has('route')) { notified.add('route'); notice('ROUTE 1  ·  HANAMACHI ' + round(S_GATE / 1000) + ' KM', 3.2); }
        if (label === 'HANAMACHI' && lastPlace !== 'SENBON TORII' && lastPlace !== 'GOJŪ-NO-TŌ') notice('WELCOME TO HANAMACHI  花街', 3.4);
        if (label === 'MIZUHO TUNNEL' || label === 'KUMOI TUNNEL') notice(label, 2);
        if (label === 'SENBON TORII') notice('SENBON TORII  千本鳥居', 2.4);
        lastPlace = label;
      }
      if (inCity(display.x, display.z)) notified.delete('route');
    }
  }
  function precompile(renderer, camera) {
    const shown = [];
    root.traverse(o => { shown.push([o, o.visible]); o.visible = true; });
    try { renderer.compile(scene, camera); } catch (_) {}
    for (const [o, v] of shown) o.visible = v;
  }
  return {group: root, update, precompile, world: globalThis.SHUTO_WORLD, sections, length: LENGTH, gate: S_GATE, frame: (s, o) => frame(s, o, {}), sOf};
};
})();
