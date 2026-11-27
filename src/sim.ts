// Mission Stress Test: emergency evacuation and 24-hour acoustic schedule.
import { bfs, CELL_M, HULLS, hatchCells, occupancy, wideCorridor, zoneNoise, ZONES, type Mission, type Zone, type ZoneType } from './model';

export const WALK_SPEED = 0.8; // m/s through a cluttered habitat in an emergency

export interface Agent { id: number; name: string; zone: Zone; path: [number, number][]; trapped: boolean; time: number; hatch: string | null }
export interface Drill { kind: 'fire' | 'hatch'; label: string; fireZone: Zone | null; blockedHatch: number; heat: Set<string>; agents: Agent[]; evacTime: number; trapped: number }

const CREW_NAMES = ['CDR', 'PLT', 'MS1', 'MS2', 'MS3', 'MS4', 'MS5', 'MS6'];
const DAY_POSTS: ZoneType[] = ['work', 'food', 'exercise', 'work', 'hygiene', 'medical', 'sleep', 'work'];

/** Where each crew member is when the alarm sounds (mid-shift). */
function crewPositions(zones: Zone[], crew: number): Zone[] {
  const out: Zone[] = [];
  for (let i = 0; i < crew; i++) {
    const want = DAY_POSTS[i % DAY_POSTS.length];
    out.push(zones.find((z) => z.type === want) ?? zones.find((z) => z.type !== 'storage') ?? zones[0]);
  }
  return out;
}

export function runDrill(m: Mission, zones: Zone[], opts: { kind: 'fire'; zoneId: string } | { kind: 'hatch'; hatch: number }): Drill {
  const h = HULLS[m.shape];
  const occ = occupancy(h, zones);
  const corridor = wideCorridor(h, occ);
  const fireZone = opts.kind === 'fire' ? zones.find((z) => z.id === opts.zoneId) ?? null : null;
  const blockedHatch = opts.kind === 'hatch' ? opts.hatch : -1;

  // Heat/smoke: corridor cells within 1.5 m of the fire zone are impassable.
  const heat = new Set<string>();
  if (fireZone) {
    const pad = Math.round(1.5 / CELL_M);
    for (let r = fireZone.y - pad; r < fireZone.y + fireZone.h + pad; r++)
      for (let c = fireZone.x - pad; c < fireZone.x + fireZone.w + pad; c++) heat.add(`${c},${r}`);
  }

  const agents: Agent[] = crewPositions(zones, m.crew).map((zone, i) => {
    const own = (c: number, r: number) => c >= zone.x && c < zone.x + zone.w && r >= zone.y && r < zone.y + zone.h;
    const pass = (c: number, r: number) => own(c, r) || (corridor[r]?.[c] && !heat.has(`${c},${r}`));
    // start at zone centre
    const sc = Math.min(zone.x + Math.floor(zone.w / 2), zone.x + zone.w - 1), sr = Math.min(zone.y + Math.floor(zone.h / 2), zone.y + zone.h - 1);
    const dist = bfs(h, pass, [[sc, sr]]);
    let bestCell: [number, number] | null = null, bestD = Infinity, bestHatch: string | null = null;
    h.hatches.forEach((ht, hi) => {
      if (hi === blockedHatch) return;
      for (const [c, r] of hatchCells(h, ht)) if (dist[r][c] < bestD) { bestD = dist[r][c]; bestCell = [c, r]; bestHatch = ht.label; }
    });
    if (!bestCell) return { id: i, name: CREW_NAMES[i] ?? `C${i + 1}`, zone, path: [[sc, sr]], trapped: true, time: 0, hatch: null };
    // walk back from target to start
    const path: [number, number][] = [bestCell];
    let [c, r] = bestCell as [number, number];
    while (dist[r][c] > 0) {
      const opts2: [number, number][] = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
      const nxt = opts2.find(([nc, nr]) => dist[nr]?.[nc] === dist[r][c] - 1)!;
      [c, r] = nxt; path.push(nxt);
    }
    path.reverse();
    return { id: i, name: CREW_NAMES[i] ?? `C${i + 1}`, zone, path, trapped: false, time: ((path.length - 1) * CELL_M) / WALK_SPEED, hatch: bestHatch };
  });

  const free = agents.filter((a) => !a.trapped);
  return {
    kind: opts.kind,
    label: fireZone ? `Fire in ${ZONES[fireZone.type].label.toLowerCase()}` : `${h.hatches[blockedHatch]?.label} lost`,
    fireZone, blockedHatch, heat, agents,
    evacTime: free.length ? Math.max(...free.map((a) => a.time)) : 0,
    trapped: agents.length - free.length,
  };
}

/** Position of an agent at time t (seconds) along its path, in cell units. */
export function agentAt(a: Agent, t: number): [number, number] {
  if (a.path.length === 1) return [a.path[0][0] + 0.5, a.path[0][1] + 0.5];
  const steps = Math.max(0, (t * WALK_SPEED) / CELL_M) || 0;
  const i = Math.min(Math.floor(steps), a.path.length - 1);
  const f = Math.min(steps - i, 1);
  const p = a.path[i], q = a.path[Math.min(i + 1, a.path.length - 1)];
  return [p[0] + 0.5 + (q[0] - p[0]) * f, p[1] + 0.5 + (q[1] - p[1]) * f];
}

// ---------- 24-hour schedule ----------

type Block = { type: ZoneType; from: number; to: number };
const SHIFT_A: Block[] = [
  { type: 'sleep', from: 22, to: 30 },
  { type: 'hygiene', from: 6, to: 7 }, { type: 'hygiene', from: 21, to: 22 },
  { type: 'food', from: 7, to: 8 }, { type: 'food', from: 12, to: 13 }, { type: 'food', from: 18, to: 19 },
  { type: 'work', from: 8, to: 12 }, { type: 'work', from: 13, to: 18 },
  { type: 'exercise', from: 19, to: 21 },
  { type: 'medical', from: 17, to: 18 },
];

function inBlock(hour: number, b: Block, offset: number) {
  const hh = ((hour - offset) % 24 + 24) % 24;
  return (hh >= b.from && hh < b.to) || (hh + 24 >= b.from && hh + 24 < b.to);
}

export interface HourState { hour: number; active: Set<ZoneType>; sleeping: boolean; level: number; disrupted: boolean }

/** Crew of >4 work two shifts offset by 6 h, so exercise and galley run while someone sleeps. */
export function schedule(m: Mission, zones: Zone[]): HourState[] {
  const offsets = m.crew > 4 ? [0, 6] : [0];
  const sleepZones = zones.filter((z) => z.type === 'sleep');
  return Array.from({ length: 24 }, (_, hour) => {
    const active = new Set<ZoneType>();
    let sleeping = false;
    for (const off of offsets) for (const b of SHIFT_A) {
      if (!inBlock(hour, b, off)) continue;
      if (b.type === 'sleep') sleeping = true; else active.add(b.type);
    }
    active.add('storage');
    const level = sleeping && sleepZones.length ? Math.max(...sleepZones.map((z) => zoneNoise(z, zones, active))) : 0;
    return { hour, active, sleeping, level, disrupted: sleeping && level > (ZONES.sleep.tolerance ?? 40) };
  });
}
