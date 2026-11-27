// Core habitat model: hull shapes, zone definitions, mission-scaled rules, scoring.
// Grid: 1 cell = 0.5 m. All areas in m², volumes in m³.

export const CELL_M = 0.5;
export const CELL_AREA = CELL_M * CELL_M;

export type ZoneType = 'sleep' | 'exercise' | 'hygiene' | 'food' | 'work' | 'medical' | 'storage';
export type ShapeId = 'cylinder' | 'dome' | 'mars';

export interface Zone { id: string; type: ZoneType; x: number; y: number; w: number; h: number }
export interface Mission { crew: number; days: number; shape: ShapeId }
export interface Hatch { c: number; r: number; label: string }

export interface Hull {
  id: ShapeId;
  name: string;
  short: string;
  cols: number;
  rows: number;
  height: number; // deck height in m
  kind: 'rect' | 'circle';
  hatches: Hatch[];
}

export const HULLS: Record<ShapeId, Hull> = {
  cylinder: {
    id: 'cylinder', name: 'Cylindrical module', short: 'Ø8 m × 12 m, single deck', cols: 24, rows: 13, height: 2.5, kind: 'rect',
    hatches: [{ c: 0, r: 6, label: 'Fwd hatch' }, { c: 23, r: 6, label: 'Aft hatch' }],
  },
  dome: {
    id: 'dome', name: 'Lunar surface dome', short: 'Ø12 m, 3 m ceiling', cols: 24, rows: 24, height: 3, kind: 'circle',
    hatches: [{ c: 0, r: 11, label: 'West airlock' }, { c: 23, r: 12, label: 'East airlock' }],
  },
  mars: {
    id: 'mars', name: 'Mars surface habitat', short: '10 m × 8 m, 2.5 m ceiling', cols: 20, rows: 16, height: 2.5, kind: 'rect',
    hatches: [{ c: 0, r: 3, label: 'Airlock A' }, { c: 19, r: 12, label: 'Airlock B' }],
  },
};

export function inside(h: Hull, c: number, r: number): boolean {
  if (c < 0 || r < 0 || c >= h.cols || r >= h.rows) return false;
  if (h.kind === 'rect') return true;
  const R = h.cols / 2;
  const dx = c + 0.5 - R, dy = r + 0.5 - R;
  return dx * dx + dy * dy <= R * R;
}

export function hullArea(h: Hull): number {
  let n = 0;
  for (let r = 0; r < h.rows; r++) for (let c = 0; c < h.cols; c++) if (inside(h, c, r)) n++;
  return n * CELL_AREA;
}

export interface ZoneDef { label: string; short: string; color: string; noise: number; tolerance: number | null; partition: number }

// noise = emitted level (dBA) at the zone boundary; tolerance = max acceptable level inside;
// partition = attenuation (dB) of the zone's own enclosure for incoming noise.
export const ZONES: Record<ZoneType, ZoneDef> = {
  sleep:    { label: 'Crew quarters', short: 'Sleep',    color: '#8ea4d8', noise: 35, tolerance: 40, partition: 20 },
  exercise: { label: 'Exercise',      short: 'Exercise', color: '#e08a5a', noise: 68, tolerance: null, partition: 0 },
  hygiene:  { label: 'Hygiene',       short: 'Hygiene',  color: '#5fb8b6', noise: 55, tolerance: null, partition: 0 },
  food:     { label: 'Galley & wardroom', short: 'Galley', color: '#d4b25c', noise: 58, tolerance: null, partition: 0 },
  work:     { label: 'Work & science', short: 'Work',    color: '#a893d6', noise: 55, tolerance: null, partition: 0 },
  medical:  { label: 'Medical',       short: 'Medical',  color: '#d97a95', noise: 40, tolerance: 45, partition: 10 },
  storage:  { label: 'Stowage',       short: 'Stowage',  color: '#a9a9ae', noise: 30, tolerance: null, partition: 0 },
};
export const ZONE_ORDER: ZoneType[] = ['sleep', 'exercise', 'hygiene', 'food', 'work', 'medical', 'storage'];

export const area = (z: Zone) => z.w * z.h * CELL_AREA;

// ---------- Mission-scaled requirements ----------

export interface Requirement { type: ZoneType; required: boolean; minArea: number; why: string }

export function nhvTarget(days: number): { perCrew: number; why: string } {
  if (days <= 14) return { perCrew: 10, why: 'short sortie (≤14 d)' };
  if (days <= 60) return { perCrew: 15, why: 'short stay (≤60 d)' };
  if (days <= 180) return { perCrew: 20, why: 'long stay (≤180 d)' };
  return { perCrew: 25, why: 'exploration class (>180 d), NASA HRP minimum' };
}

export function requirements(m: Mission): Requirement[] {
  const { crew, days } = m;
  const crewDays = crew * Math.min(days, 180); // assumes resupply at least every 180 days
  return [
    { type: 'sleep', required: true, minArea: 2.5 * crew, why: `private quarters, 2.5 m² × ${crew} crew` },
    { type: 'hygiene', required: true, minArea: 2 + 0.5 * crew, why: 'waste + hygiene station, scales with crew' },
    { type: 'food', required: true, minArea: 2 + 1.2 * crew, why: 'galley plus a table the whole crew can share' },
    { type: 'work', required: true, minArea: 1.5 * crew, why: '1.5 m² workstation per crew member' },
    {
      type: 'exercise', required: days > 14, minArea: crew > 4 ? 6 : 4,
      why: days > 14 ? `required past 14 days to limit bone and muscle loss${crew > 4 ? '; 2 devices for >4 crew' : ''}` : 'optional for short missions',
    },
    {
      type: 'medical', required: days > 30, minArea: days > 180 ? 4.5 : 3,
      why: days > 30 ? (days > 180 ? 'dedicated medical bay for exploration missions' : 'medical station required past 30 days') : 'optional for short missions',
    },
    { type: 'storage', required: true, minArea: Math.round((2 + 0.012 * crewDays) * 2) / 2, why: `${crewDays} crew-days of consumables (resupply ≤180 d)` },
  ];
}

// ---------- Geometry helpers ----------

export type Grid<T> = T[][];
function grid<T>(h: Hull, v: T): Grid<T> { return Array.from({ length: h.rows }, () => Array<T>(h.cols).fill(v)); }

export function occupancy(h: Hull, zones: Zone[]): Grid<number> {
  const g = grid(h, -1);
  zones.forEach((z, i) => {
    for (let r = z.y; r < z.y + z.h; r++) for (let c = z.x; c < z.x + z.w; c++)
      if (r >= 0 && c >= 0 && r < h.rows && c < h.cols && g[r][c] === -1) g[r][c] = i;
  });
  return g;
}

/** gap in cells between two rectangles (0 = touching) */
export function gap(a: Zone, b: Zone): number {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
  return Math.max(dx, dy);
}

function rectDist(c: number, r: number, z: Zone): number {
  const dx = Math.max(z.x - (c + 0.5), 0, (c + 0.5) - (z.x + z.w));
  const dy = Math.max(z.y - (r + 0.5), 0, (r + 0.5) - (z.y + z.h));
  return Math.hypot(dx, dy) * CELL_M;
}

// ---------- Acoustics ----------

/** Level (dBA) at a cell, energy-summed over active sources. Receiver partition applied if the cell is in a zone. */
export function noiseAt(c: number, r: number, zones: Zone[], receiver: Zone | null, active?: Set<ZoneType>): number {
  let energy = 0;
  for (const s of zones) {
    if (s === receiver) continue;
    if (active && !active.has(s.type)) continue;
    const def = ZONES[s.type];
    const d = rectDist(c, r, s);
    const L = def.noise - 20 * Math.log10(1 + d) - (receiver ? ZONES[receiver.type].partition : 0);
    energy += Math.pow(10, L / 10);
  }
  energy += Math.pow(10, 30 / 10); // ECLSS background ~30 dBA
  return 10 * Math.log10(energy);
}

export function zoneNoise(z: Zone, zones: Zone[], active?: Set<ZoneType>): number {
  let max = 0;
  for (let r = z.y; r < z.y + z.h; r++) for (let c = z.x; c < z.x + z.w; c++)
    max = Math.max(max, noiseAt(c, r, zones, z, active));
  return max;
}

export function noiseField(h: Hull, zones: Zone[], active?: Set<ZoneType>): Grid<number> {
  const g = grid(h, 0);
  for (let r = 0; r < h.rows; r++) for (let c = 0; c < h.cols; c++)
    if (inside(h, c, r)) g[r][c] = noiseAt(c, r, zones, null, active);
  return g;
}

// ---------- Egress ----------

/** Corridor cells that are free and part of a ≥1 m × 1 m clear block (body width). */
export function wideCorridor(h: Hull, occ: Grid<number>): Grid<boolean> {
  const free = (c: number, r: number) => inside(h, c, r) && occ[r][c] === -1;
  const g = grid(h, false);
  for (let r = 0; r < h.rows - 1; r++) for (let c = 0; c < h.cols - 1; c++) {
    if (free(c, r) && free(c + 1, r) && free(c, r + 1) && free(c + 1, r + 1)) {
      g[r][c] = g[r][c + 1] = g[r + 1][c] = g[r + 1][c + 1] = true;
    }
  }
  return g;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function bfs(h: Hull, passable: (c: number, r: number) => boolean, starts: [number, number][]): Grid<number> {
  const d = grid(h, Infinity);
  const q: [number, number][] = [];
  for (const [c, r] of starts) if (passable(c, r)) { d[r][c] = 0; q.push([c, r]); }
  for (let i = 0; i < q.length; i++) {
    const [c, r] = q[i];
    for (const [dc, dr] of DIRS) {
      const nc = c + dc, nr = r + dr;
      if (nr < 0 || nc < 0 || nr >= h.rows || nc >= h.cols) continue;
      if (d[nr][nc] !== Infinity || !passable(nc, nr)) continue;
      d[nr][nc] = d[r][c] + 1; q.push([nc, nr]);
    }
  }
  return d;
}

/** Hatch access cells: the hatch cell plus its inward neighbours (a hatch has a 1 m opening). */
export function hatchCells(h: Hull, hatch: Hatch): [number, number][] {
  const cells: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = 0; dc <= 1; dc++) {
    const c = hatch.c === 0 ? hatch.c + dc : hatch.c - dc;
    const r = hatch.r + dr;
    if (inside(h, c, r)) cells.push([c, r]);
  }
  return cells;
}

export interface EgressInfo { hatchDist: Grid<number>[]; corridor: Grid<boolean>; occ: Grid<number>; zoneRoutes: { reach: number[]; dist: number }[] }

export function egress(h: Hull, zones: Zone[], blockedHatch = -1): EgressInfo {
  const occ = occupancy(h, zones);
  const corridor = wideCorridor(h, occ);
  const pass = (c: number, r: number) => corridor[r][c];
  const hatchDist = h.hatches.map((ht, i) => i === blockedHatch ? grid(h, Infinity) : bfs(h, pass, hatchCells(h, ht)));
  const zoneRoutes = zones.map((z) => {
    const reach: number[] = [];
    let best = Infinity;
    hatchDist.forEach((dm, hi) => {
      let m = Infinity;
      for (let r = z.y - 1; r <= z.y + z.h; r++) for (let c = z.x - 1; c <= z.x + z.w; c++) {
        if (r < 0 || c < 0 || r >= h.rows || c >= h.cols) continue;
        const edge = (r === z.y - 1 || r === z.y + z.h) !== (c === z.x - 1 || c === z.x + z.w); // 4-neighbour ring, no corners
        if (!edge) continue;
        m = Math.min(m, dm[r][c]);
      }
      if (m < Infinity) { reach.push(hi); best = Math.min(best, m); }
    });
    return { reach, dist: best * CELL_M + Math.max(z.w, z.h) * CELL_M / 2 };
  });
  return { hatchDist, corridor, occ, zoneRoutes };
}

// ---------- Rules ----------

export type Category = 'volume' | 'acoustics' | 'adjacency' | 'egress' | 'layout';
export const CATEGORIES: { id: Category; label: string; weight: number }[] = [
  { id: 'volume', label: 'Volume', weight: 0.25 },
  { id: 'acoustics', label: 'Acoustics', weight: 0.2 },
  { id: 'adjacency', label: 'Adjacency', weight: 0.2 },
  { id: 'egress', label: 'Egress', weight: 0.25 },
  { id: 'layout', label: 'Fit', weight: 0.1 },
];

export type Fix =
  | { kind: 'move'; zoneId: string; label: string }
  | { kind: 'add'; type: ZoneType; label: string }
  | { kind: 'grow'; zoneId: string; minArea: number; label: string };

export interface Check {
  id: string; cat: Category; level: 'fail' | 'warn' | 'pass';
  title: string; detail: string; source?: string; zoneIds?: string[]; fix?: Fix;
}

const ADJ_RULES: { a: ZoneType; b: ZoneType; level: 'fail' | 'warn' | 'pass'; title: string; detail: string; move: ZoneType }[] = [
  { a: 'exercise', b: 'sleep', level: 'fail', title: 'Exercise next to crew quarters', detail: 'Treadmill and cycle vibration carries straight into the sleep partition.', move: 'exercise' },
  { a: 'hygiene', b: 'food', level: 'fail', title: 'Hygiene next to galley', detail: 'Waste and hygiene areas beside food prep risk contamination.', move: 'hygiene' },
  { a: 'exercise', b: 'food', level: 'warn', title: 'Exercise next to galley', detail: 'Sweat, heat and debris from exercise reach the eating area.', move: 'exercise' },
  { a: 'exercise', b: 'medical', level: 'warn', title: 'Exercise next to medical', detail: 'Medical care needs a calm, clean, low-vibration space.', move: 'exercise' },
  { a: 'storage', b: 'medical', level: 'pass', title: '', detail: '', move: 'storage' },
];

export const SOURCES = {
  nhv: 'NASA HRP expert consensus: 25 m³ NHV per person minimum for long-duration missions (NTRS 20140016951)',
  nhvScale: 'NASA-STD-3001 Vol 2 §8: volume depends on crew size, mission days and activities; tiers below 180 d are team assumptions',
  noise: 'NASA recommends ≈NC-30 or lower in sleep quarters (ISS acoustics, NTRS 20170011521); approximated here as 40 dBA',
  layout: 'Burke & Howard, Internal Layout of a Lunar Surface Habitat (NTRS 20220013669)',
  egress: 'Two independent escape routes and a ≥1 m clear path: team design rule from emergency-egress practice',
};

export function evaluate(m: Mission, zones: Zone[]): Check[] {
  const h = HULLS[m.shape];
  const out: Check[] = [];
  const name = (z: Zone) => ZONES[z.type].label;

  // Fit: out of hull / overlap
  zones.forEach((z) => {
    let outside = false;
    for (let r = z.y; r < z.y + z.h && !outside; r++) for (let c = z.x; c < z.x + z.w; c++) if (!inside(h, c, r)) { outside = true; break; }
    if (outside) out.push({ id: `out-${z.id}`, cat: 'layout', level: 'fail', title: `${name(z)} extends past the hull`, detail: 'Part of this zone sits outside the pressure vessel.', zoneIds: [z.id], fix: { kind: 'move', zoneId: z.id, label: 'Move inside hull' } });
  });
  for (let i = 0; i < zones.length; i++) for (let j = i + 1; j < zones.length; j++) {
    const a = zones[i], b = zones[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)
      out.push({ id: `ov-${a.id}-${b.id}`, cat: 'layout', level: 'fail', title: `${name(a)} overlaps ${name(b)}`, detail: 'Two zones cannot share the same floor area.', zoneIds: [a.id, b.id], fix: { kind: 'move', zoneId: b.id, label: `Move ${ZONES[b.type].short}` } });
  }

  // Volume: NHV per crew
  const storageArea = zones.filter((z) => z.type === 'storage').reduce((s, z) => s + area(z), 0);
  const nhv = (hullArea(h) - storageArea) * h.height;
  const per = nhv / m.crew;
  const tgt = nhvTarget(m.days);
  out.push({
    id: 'nhv', cat: 'volume', level: per >= tgt.perCrew ? 'pass' : per >= tgt.perCrew * 0.85 ? 'warn' : 'fail',
    title: `${per.toFixed(1)} m³ habitable volume per crew`,
    detail: `Target ${tgt.perCrew} m³ for ${tgt.why}. Net volume ${nhv.toFixed(0)} m³ after stowage.`,
    source: m.days > 180 ? SOURCES.nhv : SOURCES.nhvScale,
  });

  // Volume: required zones & minimum areas
  for (const req of requirements(m)) {
    const zs = zones.filter((z) => z.type === req.type);
    const a = zs.reduce((s, z) => s + area(z), 0);
    const def = ZONES[req.type];
    if (zs.length === 0) {
      if (req.required) out.push({ id: `miss-${req.type}`, cat: 'volume', level: 'fail', title: `No ${def.label.toLowerCase()}`, detail: `Required for this mission: ${req.why}.`, fix: { kind: 'add', type: req.type, label: `Add ${def.short}` } });
      continue;
    }
    if (a + 1e-6 < req.minArea) {
      const big = zs.reduce((p, z) => (area(z) > area(p) ? z : p));
      out.push({ id: `small-${req.type}`, cat: 'volume', level: a < req.minArea * 0.7 ? 'fail' : 'warn', title: `${def.label}: ${a.toFixed(1)} of ${req.minArea.toFixed(1)} m²`, detail: `Undersized: ${req.why}.`, zoneIds: zs.map((z) => z.id), fix: { kind: 'grow', zoneId: big.id, minArea: big.w * big.h * CELL_AREA + (req.minArea - a), label: `Resize to ${req.minArea.toFixed(1)} m²` } });
    } else {
      out.push({ id: `ok-${req.type}`, cat: 'volume', level: 'pass', title: `${def.label}: ${a.toFixed(1)} m²`, detail: `Meets ${req.minArea.toFixed(1)} m² (${req.why}).` });
    }
  }

  // Adjacency
  let adjIssues = 0;
  for (let i = 0; i < zones.length; i++) for (let j = 0; j < zones.length; j++) {
    if (i === j) continue;
    const a = zones[i], b = zones[j];
    const rule = ADJ_RULES.find((r) => r.a === a.type && r.b === b.type && r.level !== 'pass');
    if (!rule || gap(a, b) > 1) continue;
    adjIssues++;
    const mover = rule.move === a.type ? a : b;
    out.push({ id: `adj-${a.id}-${b.id}`, cat: 'adjacency', level: rule.level as 'fail' | 'warn', title: rule.title, detail: rule.detail, zoneIds: [a.id, b.id], source: SOURCES.layout, fix: { kind: 'move', zoneId: mover.id, label: `Relocate ${ZONES[mover.type].short}` } });
  }
  if (adjIssues === 0 && zones.length > 1) out.push({ id: 'adj-ok', cat: 'adjacency', level: 'pass', title: 'No conflicting neighbours', detail: 'Noisy, dirty and clean zones are separated.' });

  // Acoustics: worst case at quiet zones
  let acIssues = 0;
  zones.forEach((z) => {
    const tol = ZONES[z.type].tolerance;
    if (tol === null) return;
    const L = zoneNoise(z, zones);
    if (L > tol) {
      acIssues++;
      const loudest = zones.filter((s) => s !== z).sort((p, q) => (ZONES[q.type].noise - 20 * Math.log10(1 + rectDist(z.x, z.y, q))) - (ZONES[p.type].noise - 20 * Math.log10(1 + rectDist(z.x, z.y, p))))[0];
      out.push({
        id: `noise-${z.id}`, cat: 'acoustics', level: L > tol + 6 ? 'fail' : 'warn',
        title: `${name(z)} reaches ${L.toFixed(0)} dBA`, detail: `Limit ${tol} dBA. Loudest source: ${loudest ? ZONES[loudest.type].label.toLowerCase() : 'background'}.${m.crew > 4 && z.type === 'sleep' ? ' With more than 4 crew, shifts are staggered, so someone is always asleep.' : ''}`,
        zoneIds: [z.id, ...(loudest ? [loudest.id] : [])], source: z.type === 'sleep' ? SOURCES.noise : undefined,
        fix: loudest ? { kind: 'move', zoneId: loudest.id, label: `Move ${ZONES[loudest.type].short} away` } : undefined,
      });
    }
  });
  if (acIssues === 0 && zones.some((z) => ZONES[z.type].tolerance !== null)) out.push({ id: 'noise-ok', cat: 'acoustics', level: 'pass', title: 'Quiet zones within limits', detail: 'Crew quarters and medical meet their noise targets.', source: SOURCES.noise });

  // Egress
  const eg = egress(h, zones);
  h.hatches.forEach((ht, hi) => {
    const free = hatchCells(h, ht).some(([c, r]) => eg.corridor[r][c]);
    if (!free) {
      const blocker = zones[eg.occ[ht.r][ht.c]] ?? zones.find((z) => gap(z, { id: '', type: 'storage', x: ht.c, y: ht.r, w: 1, h: 1 }) === 0);
      out.push({ id: `hatch-${hi}`, cat: 'egress', level: 'fail', title: `${ht.label} is blocked`, detail: 'Nothing may stand within 1 m of a hatch.', zoneIds: blocker ? [blocker.id] : [], source: SOURCES.egress, fix: blocker ? { kind: 'move', zoneId: blocker.id, label: `Clear ${ht.label.toLowerCase()}` } : undefined });
    }
  });
  let egIssues = 0;
  const single: Zone[] = [];
  zones.forEach((z, i) => {
    if (z.type === 'storage') return;
    const rt = eg.zoneRoutes[i];
    if (rt.reach.length === 0) {
      egIssues++;
      out.push({ id: `trap-${z.id}`, cat: 'egress', level: 'fail', title: `${name(z)} has no way out`, detail: 'No 1 m wide path from this zone to any hatch.', zoneIds: [z.id], source: SOURCES.egress, fix: { kind: 'move', zoneId: z.id, label: 'Open a path' } });
    } else if (rt.reach.length < h.hatches.length) {
      single.push(z);
    } else if (rt.dist > 12) {
      egIssues++;
      out.push({ id: `far-${z.id}`, cat: 'egress', level: 'warn', title: `${name(z)} is ${rt.dist.toFixed(0)} m from a hatch`, detail: 'Keep every zone within 12 m of an exit.', zoneIds: [z.id] });
    }
  });
  if (single.length) {
    egIssues++;
    const hatchBlock = out.find((c) => c.id.startsWith('hatch-'));
    out.push({
      id: 'single-route', cat: 'egress', level: single.length === zones.filter((q) => q.type !== 'storage').length ? 'fail' : 'warn',
      title: single.length === 1 ? `${name(single[0])} has one escape route` : `${single.length} zones have only one escape route`,
      detail: `${single.map((q) => ZONES[q.type].short).join(', ')} can reach just one hatch. If it is lost, the crew is trapped.`,
      zoneIds: single.map((q) => q.id), source: SOURCES.egress,
      fix: hatchBlock?.fix ?? { kind: 'move', zoneId: single[0].id, label: 'Find second route' },
    });
  }
  if (egIssues === 0 && !out.some((c) => c.id.startsWith('hatch-')) && zones.length) out.push({ id: 'eg-ok', cat: 'egress', level: 'pass', title: 'Two clear routes from every zone', detail: 'All zones reach both hatches through a ≥1 m path.', source: SOURCES.egress });

  return out;
}

export interface Score { total: number; cats: Record<Category, number> }

export function score(checks: Check[], zones: Zone[]): Score {
  const cats = {} as Record<Category, number>;
  for (const c of CATEGORIES) {
    const list = checks.filter((k) => k.cat === c.id);
    let s = 100;
    for (const k of list) s -= k.level === 'fail' ? 34 : k.level === 'warn' ? 12 : 0;
    cats[c.id] = Math.max(0, s);
  }
  if (zones.length === 0) for (const c of CATEGORIES) cats[c.id] = 0;
  const total = Math.round(CATEGORIES.reduce((s, c) => s + cats[c.id] * c.weight, 0));
  return { total, cats };
}

export function evalScore(m: Mission, zones: Zone[]): number {
  return score(evaluate(m, zones), zones).total;
}

// ---------- Fixes & optimisation ----------

export function bestPlacement(m: Mission, zones: Zone[], z: Zone, sizes?: [number, number][]): Zone {
  const h = HULLS[m.shape];
  const others = zones.filter((o) => o.id !== z.id);
  const options = sizes ?? [[z.w, z.h], [z.h, z.w]];
  let best = z, bestS = -1;
  for (const [w, hh] of options) {
    for (let y = 0; y + hh <= h.rows; y++) for (let x = 0; x + w <= h.cols; x++) {
      const cand = { ...z, x, y, w, h: hh };
      let ok = true;
      for (let r = y; r < y + hh && ok; r++) for (let c = x; c < x + w; c++) if (!inside(h, c, r)) { ok = false; break; }
      if (!ok) continue;
      if (others.some((o) => o.x < x + w && x < o.x + o.w && o.y < y + hh && y < o.y + o.h)) continue;
      const s = evalScore(m, [...others, cand]);
      if (s > bestS) { bestS = s; best = cand; }
    }
  }
  return best;
}

export function sizeFor(minArea: number): [number, number][] {
  const cells = Math.ceil(minArea / CELL_AREA);
  const out: [number, number][] = [];
  for (let w = 2; w <= 12; w++) {
    const hh = Math.ceil(cells / w);
    if (hh < 2 || hh > 12) continue;
    if (Math.max(w, hh) / Math.min(w, hh) > 3) continue;
    out.push([w, hh]);
  }
  return out;
}

export function applyFix(m: Mission, zones: Zone[], fix: Fix, newId: () => string): Zone[] {
  if (fix.kind === 'move') {
    const z = zones.find((q) => q.id === fix.zoneId);
    if (!z) return zones;
    const nz = bestPlacement(m, zones, z);
    return zones.map((q) => (q.id === z.id ? nz : q));
  }
  if (fix.kind === 'grow') {
    const z = zones.find((q) => q.id === fix.zoneId);
    if (!z) return zones;
    const nz = bestPlacement(m, zones, z, sizeFor(fix.minArea));
    return zones.map((q) => (q.id === z.id ? nz : q));
  }
  const req = requirements(m).find((r) => r.type === fix.type)!;
  const z: Zone = { id: newId(), type: fix.type, x: 0, y: 0, w: 2, h: 2 };
  const nz = bestPlacement(m, zones, z, sizeFor(Math.max(req.minArea, 2)));
  return [...zones, nz];
}

export function optimise(m: Mission, zones: Zone[]): Zone[] {
  // Greedy: repeatedly relocate the zones named in failing checks, keep only improvements.
  let cur = zones;
  let curS = evalScore(m, cur);
  for (let iter = 0; iter < 6; iter++) {
    const bad = evaluate(m, cur).filter((c) => c.level !== 'pass');
    const ids = [...new Set(bad.flatMap((c) => (c.fix && c.fix.kind !== 'add' ? [c.fix.zoneId] : c.zoneIds ?? [])))];
    let improved = false;
    for (const id of ids) {
      const z = cur.find((q) => q.id === id);
      if (!z) continue;
      const next = cur.map((q) => (q.id === id ? bestPlacement(m, cur, z) : q));
      const s = evalScore(m, next);
      if (s > curS) { cur = next; curS = s; improved = true; }
    }
    for (const c of bad) {
      if (c.fix?.kind !== 'add' && c.fix?.kind !== 'grow') continue;
      const next = applyFix(m, cur, c.fix, () => `z${Math.random().toString(36).slice(2, 8)}`);
      const s = evalScore(m, next);
      if (s > curS) { cur = next; curS = s; improved = true; }
    }
    if (!improved) break;
  }
  return cur;
}
