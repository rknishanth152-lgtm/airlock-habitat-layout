import { create } from 'zustand';
import { applyFix, evaluate, optimise, score, type Fix, type Mission, type Score, type Zone, type ZoneType, requirements, sizeFor, bestPlacement } from './model';
import { runDrill, type Drill } from './sim';

export interface Saved { id: string; name: string; mission: Mission; zones: Zone[]; savedAt: number; score: Score }

export interface Preset { id: string; name: string; mission: Mission; zones: Zone[] }

const z = (id: string, type: ZoneType, x: number, y: number, w: number, h: number): Zone => ({ id, type, x, y, w, h });

export const PRESETS: Preset[] = [
  {
    id: 'lunar', name: 'Lunar surface dome · 4 crew · 180 d (draft)',
    mission: { crew: 4, days: 180, shape: 'dome' },
    zones: [
      z('a1', 'sleep', 7, 3, 10, 4),
      z('a2', 'exercise', 8, 7, 6, 3),
      z('a3', 'food', 3, 13, 6, 4),
      z('a4', 'hygiene', 9, 13, 3, 4),
      z('a5', 'work', 13, 17, 6, 4),
      z('a6', 'storage', 19, 8, 4, 8),
    ],
  },
  {
    id: 'gateway', name: 'Cylindrical module · 4 crew · 30 d',
    mission: { crew: 4, days: 30, shape: 'cylinder' },
    zones: [
      z('b1', 'medical', 1, 0, 4, 5),
      z('b2', 'sleep', 5, 0, 8, 5),
      z('b3', 'work', 13, 0, 5, 5),
      z('b4', 'hygiene', 18, 0, 4, 5),
      z('b5', 'storage', 1, 8, 5, 5),
      z('b6', 'food', 6, 8, 6, 5),
      z('b7', 'exercise', 18, 8, 5, 5),
    ],
  },
  { id: 'mars', name: 'Mars surface habitat · 6 crew · 900 d (empty)', mission: { crew: 6, days: 900, shape: 'mars' }, zones: [] },
];

const KEY = 'deckplan.saved.v1';
function loadSaved(): Saved[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}
function persist(s: Saved[]) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

export const uid = () => `z${Math.random().toString(36).slice(2, 8)}`;

export type Overlay = 'none' | 'noise' | 'egress';

const PKEY = 'deckplan.profile.v1';
function loadProfile(): { callsign: string; role: string } {
  try { return JSON.parse(localStorage.getItem(PKEY) ?? '') ?? { callsign: '', role: '' }; } catch { return { callsign: '', role: '' }; }
}

export interface LogEntry { id: number; text: string; tone: 'neutral' | 'fail' | 'warn' | 'pass' }
let logId = 0;

interface State {
  log: LogEntry[];
  say: (text: string, tone?: LogEntry['tone']) => void;
  irising: { callsign: string; role: string; preset: string } | null;
  beginEnter: (callsign: string, role: string, preset: string) => void;
  finishIris: () => void;
  entered: boolean;
  callsign: string;
  role: string;
  enter: (callsign: string, role: string, preset: string) => void;
  leave: () => void;
  name: string;
  mission: Mission;
  zones: Zone[];
  past: Zone[][];
  selected: string | null;
  overlay: Overlay;
  hour: number | null;
  drill: Drill | null;
  view: 'editor' | 'compare';
  saved: Saved[];
  compare: string[];
  flash: string | null;
  carry: { type: ZoneType; x: number; y: number } | null;
  setCarry: (c: { type: ZoneType; x: number; y: number } | null) => void;

  setMission: (m: Partial<Mission>) => void;
  setZones: (zs: Zone[], record?: boolean) => void;
  commit: () => void;
  undo: () => void;
  select: (id: string | null) => void;
  addZone: (type: ZoneType, at?: { x: number; y: number }) => void;
  removeZone: (id: string) => void;
  rotate: (id: string) => void;
  fix: (f: Fix) => void;
  optimiseAll: () => void;
  setOverlay: (o: Overlay) => void;
  setHour: (h: number | null) => void;
  startDrill: (o: { kind: 'fire'; zoneId: string } | { kind: 'hatch'; hatch: number }) => void;
  stopDrill: () => void;
  loadPreset: (id: string) => void;
  setName: (n: string) => void;
  save: () => void;
  deleteSaved: (id: string) => void;
  loadSavedLayout: (id: string) => void;
  toggleCompare: (id: string) => void;
  setView: (v: 'editor' | 'compare') => void;
  importJSON: (data: unknown) => boolean;
  toast: (msg: string) => void;
}

const first = PRESETS[0];

export const useStore = create<State>((set, get) => ({
  log: [],
  say: (text, tone = 'neutral') => set((st) => ({ log: [...st.log.slice(-30), { id: ++logId, text, tone }] })),
  irising: null,
  beginEnter: (callsign, role, preset) => set({ irising: { callsign, role, preset } }),
  finishIris: () => set({ irising: null }),
  entered: false,
  callsign: loadProfile().callsign,
  role: loadProfile().role,
  enter: (callsign, role, preset) => {
    try { localStorage.setItem(PKEY, JSON.stringify({ callsign, role })); } catch { /* storage unavailable */ }
    set({ callsign, role, entered: true });
    get().loadPreset(preset);
    const { mission, zones } = get();
    const n = evaluate(mission, zones).filter((c) => c.level !== 'pass').length;
    get().say(`${callsign}, you have the deck. ${mission.crew} crew, ${mission.days} days.${n ? ` ${n} problem${n > 1 ? 's' : ''} stand between them and launch.` : ' Start placing zones.'}`, n ? 'fail' : 'neutral');
  },
  leave: () => set({ entered: false, drill: null }),
  name: 'Lunar dome draft',
  mission: first.mission,
  zones: first.zones,
  past: [],
  selected: null,
  overlay: 'none',
  hour: null,
  drill: null,
  view: 'editor',
  saved: loadSaved(),
  compare: [],
  flash: null,
  carry: null,
  setCarry: (c) => set({ carry: c }),

  setMission: (m) => set((s) => ({ mission: { ...s.mission, ...m }, drill: null, past: m.shape && m.shape !== s.mission.shape ? [...s.past, s.zones] : s.past, zones: m.shape && m.shape !== s.mission.shape ? [] : s.zones })),
  setZones: (zs, record = false) => set((s) => ({ zones: zs, past: record ? [...s.past.slice(-40), s.zones] : s.past, drill: null })),
  commit: () => set((s) => ({ past: [...s.past.slice(-40), s.zones] })),
  undo: () => set((s) => (s.past.length ? { zones: s.past[s.past.length - 1], past: s.past.slice(0, -1), drill: null } : {})),
  select: (id) => set({ selected: id }),
  addZone: (type, at) => {
    const { mission, zones } = get();
    const req = requirements(mission).find((r) => r.type === type)!;
    const sizes = sizeFor(Math.max(req.minArea, 2));
    let nz: Zone;
    if (at) {
      const [w, h] = sizes[Math.floor(sizes.length / 2)] ?? [4, 4];
      nz = { id: uid(), type, x: Math.max(0, at.x - Math.floor(w / 2)), y: Math.max(0, at.y - Math.floor(h / 2)), w, h };
    } else {
      nz = bestPlacement(mission, zones, { id: uid(), type, x: 0, y: 0, w: 2, h: 2 }, sizes);
    }
    set((s) => ({ zones: [...s.zones, nz], past: [...s.past.slice(-40), s.zones], selected: nz.id, drill: null }));
  },
  removeZone: (id) => set((s) => ({ zones: s.zones.filter((q) => q.id !== id), past: [...s.past.slice(-40), s.zones], selected: null, drill: null })),
  rotate: (id) => set((s) => ({ zones: s.zones.map((q) => (q.id === id ? { ...q, w: q.h, h: q.w } : q)), past: [...s.past.slice(-40), s.zones], drill: null })),
  fix: (f) => {
    const { mission, zones } = get();
    const before = score(evaluate(mission, zones), zones).total;
    const next = applyFix(mission, zones, f, uid);
    const after = score(evaluate(mission, next), next).total;
    set((s) => ({ zones: next, past: [...s.past.slice(-40), s.zones], drill: null }));
    get().toast(after > before ? `${f.label}: score ${before} → ${after}` : `${f.label}: no better position found`);
    if (after > before) get().say(`${f.label}. Score ${before} → ${after}.${after >= 90 ? ' Layout is mission ready.' : ''}`, 'pass');
  },
  optimiseAll: () => {
    const { mission, zones } = get();
    const before = score(evaluate(mission, zones), zones).total;
    const next = optimise(mission, zones);
    const after = score(evaluate(mission, next), next).total;
    set((s) => ({ zones: next, past: [...s.past.slice(-40), s.zones], drill: null }));
    get().toast(after > before ? `Optimised: score ${before} → ${after}` : 'Already at a local best');
    if (after > before) get().say(`Airlock rearranged ${next.filter((z, i) => z.x !== zones[i]?.x || z.y !== zones[i]?.y).length} zones. Score ${before} → ${after}. Now prove it: run a fire drill.`, 'pass');
  },
  setOverlay: (o) => set({ overlay: o }),
  setHour: (h) => set({ hour: h }),
  startDrill: (o) => {
    const d = runDrill(get().mission, get().zones, o);
    set({ drill: d, overlay: 'none', hour: null });
    const ok = d.agents.length - d.trapped;
    get().say(d.trapped
      ? `${d.label}: ${d.trapped} of ${d.agents.length} crew trapped. Clear a second route and try again.`
      : `${d.label}: all ${ok} crew reached an airlock in ${d.evacTime.toFixed(1)} s.`, d.trapped ? 'fail' : 'pass');
  },
  stopDrill: () => set({ drill: null }),
  loadPreset: (id) => {
    const p = PRESETS.find((q) => q.id === id);
    if (!p) return;
    set((s) => ({ mission: p.mission, zones: p.zones.map((q) => ({ ...q })), past: [...s.past, s.zones], name: p.name.split(' · ')[0], selected: null, drill: null, view: 'editor' }));
  },
  setName: (n) => set({ name: n }),
  save: () => {
    const { name, mission, zones, saved } = get();
    const entry: Saved = { id: uid(), name: name || 'Untitled layout', mission, zones, savedAt: Date.now(), score: score(evaluate(mission, zones), zones) };
    const next = [entry, ...saved].slice(0, 20);
    persist(next);
    set({ saved: next, compare: [...get().compare.slice(-2), entry.id] });
    get().toast(`Saved “${entry.name}” (${entry.score.total})`);
    get().say(`Revision saved as “${entry.name}” at ${entry.score.total}. Open Compare to weigh it against others.`);
  },
  deleteSaved: (id) => { const next = get().saved.filter((s) => s.id !== id); persist(next); set({ saved: next, compare: get().compare.filter((c) => c !== id) }); },
  loadSavedLayout: (id) => {
    const s0 = get().saved.find((s) => s.id === id);
    if (!s0) return;
    set((s) => ({ mission: s0.mission, zones: s0.zones, name: s0.name, past: [...s.past, s.zones], view: 'editor', drill: null, selected: null }));
  },
  toggleCompare: (id) => set((s) => ({ compare: s.compare.includes(id) ? s.compare.filter((c) => c !== id) : [...s.compare.slice(-2), id] })),
  setView: (v) => set({ view: v, drill: null }),
  importJSON: (data) => {
    const d = data as { mission?: Mission; zones?: Zone[]; name?: string };
    if (!d?.mission || !Array.isArray(d.zones)) return false;
    set((s) => ({ mission: d.mission!, zones: d.zones!, name: d.name ?? 'Imported layout', past: [...s.past, s.zones], drill: null }));
    return true;
  },
  toast: (msg) => {
    set({ flash: msg });
    window.setTimeout(() => { if (get().flash === msg) set({ flash: null }); }, 2600);
  },
}));
