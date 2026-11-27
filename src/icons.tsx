// Airlock icon set — drawn like the pencil sketches in a design review.
// 24×24 grid, 1.7 stroke, round joins. "duo" shapes carry a light colour wash (the pencil shading).
// Zone icons are modelled on real ISS equipment so each one tells what lives in that room.
import { motion } from 'motion/react';
import type { Category, ZoneType } from './model';

type P = { size?: number; color?: string; draw?: boolean; className?: string };
export type Part = { d: string; duo?: boolean };

function Frame({ size = 20, color = 'currentColor', className, children }: P & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

function Parts({ parts, color, draw }: { parts: Part[]; color: string; draw?: boolean }) {
  return (
    <>
      {parts.map((p, i) => {
        const props = { d: p.d, fill: p.duo ? color : 'none', fillOpacity: p.duo ? 0.2 : 1, stroke: p.duo ? 'none' : color };
        if (!draw || p.duo) return <path key={i} {...props} />;
        return <motion.path key={i} {...props} initial={({ pathLength: 0 } as never)} animate={({ pathLength: 1 } as never)} transition={{ duration: 0.55, delay: i * 0.07, ease: [0.16, 1, 0.3, 1] }} />;
      })}
    </>
  );
}

// ---------- zones (ISS-inspired) ----------
export const ZONE_PATHS: Record<ZoneType, Part[]> = {
  // vertical sleeping bag tethered in a crew quarters rack
  sleep: [
    { d: 'M8.5 3.5h7a3 3 0 0 1 3 3v12a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 5.5 18.5v-12a3 3 0 0 1 3-3z', duo: true },
    { d: 'M8.5 3.5h7a3 3 0 0 1 3 3v12a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 5.5 18.5v-12a3 3 0 0 1 3-3z' },
    { d: 'M12 6a2.2 2.2 0 1 1 0 4.4A2.2 2.2 0 0 1 12 6z' },
    { d: 'M12 12.5v6' },
    { d: 'M5.5 14.5h13' },
  ],
  // crew member running on the harnessed treadmill
  exercise: [
    { d: 'M3 17.5h18v3H3z', duo: true },
    { d: 'M3 17.5h18v3H3z' },
    { d: 'M13.6 2.4a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4z' },
    { d: 'M12.8 7.2 11.2 11.6l2.6 2 .8 3.4M11.2 11.6l-3 1.6M12.8 8.4l2.8 2.2' },
    { d: 'M5 17.5 7.5 9M19 17.5 16.5 9' },
  ],
  // personal hygiene: water globule with floating droplets
  hygiene: [
    { d: 'M12 3.2s-5.8 6.3-5.8 10.3a5.8 5.8 0 0 0 11.6 0C17.8 9.5 12 3.2 12 3.2z', duo: true },
    { d: 'M12 3.2s-5.8 6.3-5.8 10.3a5.8 5.8 0 0 0 11.6 0C17.8 9.5 12 3.2 12 3.2z' },
    { d: 'M9.3 14a2.8 2.8 0 0 0 2.6 2.6' },
    { d: 'M19.5 4.4a1 1 0 1 1 0 2 1 1 0 0 1 0-2zM4.6 6.8a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z' },
  ],
  // galley: warm meal with steam
  food: [
    { d: 'M3.8 11.5h16.4a8.2 8.2 0 0 1-16.4 0z', duo: true },
    { d: 'M3.8 11.5h16.4a8.2 8.2 0 0 1-16.4 0z' },
    { d: 'M2.8 11.5h18.4' },
    { d: 'M9 3.5c-1 1.3.8 2.2 0 4.2M12.6 3c-1 1.3.8 2.2 0 4.2M16.2 3.5c-1 1.3.8 2.2 0 4.2' },
  ],
  // laptop with an orbit plot on screen
  work: [
    { d: 'M4.5 4.5h15v10.5h-15z', duo: true },
    { d: 'M4.5 4.5h15v10.5h-15z' },
    { d: 'M2.5 18.5h19l-1.5 2h-16z' },
    { d: 'M7.5 9.75c1.8-3.4 7.2-3.4 9 0-1.8 3.4-7.2 3.4-9 0z' },
  ],
  // medical kit with the cross on its lid
  medical: [
    { d: 'M3.5 7.5h17v12.5h-17z', duo: true },
    { d: 'M3.5 7.5h17v12.5h-17z' },
    { d: 'M9 7.5V5.2h6v2.3' },
    { d: 'M12 10.5v6.5M8.8 13.75h6.4' },
  ],
  // cargo transfer bag with strap handles
  storage: [
    { d: 'M4 8h16v12H4z', duo: true },
    { d: 'M4 8h16v12H4z' },
    { d: 'M8.5 8c0-2.4 1.4-3.6 3.5-3.6s3.5 1.2 3.5 3.6' },
    { d: 'M9 8v12M15 8v12M4 13h16' },
  ],
};

function zoneIcon(type: ZoneType) {
  return function ZoneIcon(p: P) {
    return <Frame {...p}><Parts parts={ZONE_PATHS[type]} color={p.color ?? 'currentColor'} draw={p.draw} /></Frame>;
  };
}
export const ZONE_ICON: Record<ZoneType, (p: P) => React.JSX.Element> = {
  sleep: zoneIcon('sleep'), exercise: zoneIcon('exercise'), hygiene: zoneIcon('hygiene'), food: zoneIcon('food'),
  work: zoneIcon('work'), medical: zoneIcon('medical'), storage: zoneIcon('storage'),
};

// ---------- rule categories ----------
const CAT: Record<Category, Part[]> = {
  volume: [
    { d: 'M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2z', duo: true }, { d: 'M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2z' },
    { d: 'M4 7.2 12 11.6l8-4.4M12 11.6v9.6' }, { d: 'M8 11.3a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6zM6.3 17.6c.3-1.7 1-2.6 1.7-2.6s1.4.9 1.7 2.6' },
  ],
  acoustics: [
    { d: 'M5.5 5.5h5a2.5 2.5 0 0 1 2.5 2.5v10.5h-10V8a2.5 2.5 0 0 1 2.5-2.5z', duo: true }, { d: 'M5.5 5.5h5a2.5 2.5 0 0 1 2.5 2.5v10.5h-10V8a2.5 2.5 0 0 1 2.5-2.5z' },
    { d: 'M8 8.4a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8z' }, { d: 'M16.4 9.4c1 .9 1 4.3 0 5.2M19.2 7.4c2 1.9 2 7.3 0 9.2' },
  ],
  adjacency: [
    { d: 'M2.8 5.5h8.2v13H2.8z', duo: true }, { d: 'M2.8 5.5h8.2v13H2.8zM13 5.5h8.2v13H13z' }, { d: 'm13.2 7.4-2.8 4.2h3.4l-2.8 4.8' },
  ],
  egress: [
    { d: 'M10.6 12a5.4 5.4 0 1 0 10.8 0 5.4 5.4 0 1 0-10.8 0', duo: true }, { d: 'M10.6 12a5.4 5.4 0 1 0 10.8 0 5.4 5.4 0 1 0-10.8 0' },
    { d: 'M2.4 12h11.4m-3-3 3 3-3 3' },
  ],
  layout: [
    { d: 'M7.5 4.5h9a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5v-5a5 5 0 0 1 5-5z' }, { d: 'M13 9h8.6v6.4H13z', duo: true }, { d: 'M13 9h8.6v6.4H13z' },
  ],
};
function catGlyph(c: Category) {
  return function CatGlyph(p: P) { return <Frame {...p}><Parts parts={CAT[c]} color={p.color ?? 'currentColor'} draw={p.draw} /></Frame>; };
}
export const VolumeGlyph = catGlyph('volume');
export const AcousticsGlyph = catGlyph('acoustics');
export const AdjacencyGlyph = catGlyph('adjacency');
export const EgressGlyph = catGlyph('egress');
export const FitGlyph = catGlyph('layout');
export const CATEGORY_GLYPH: Record<Category, (p: P) => React.JSX.Element> = {
  volume: VolumeGlyph, acoustics: AcousticsGlyph, adjacency: AdjacencyGlyph, egress: EgressGlyph, layout: FitGlyph,
};

// ---------- actions ----------
/** Import: a layout docking in through the hatch. */
export function DockIcon(p: P) {
  return <Frame {...p}><Parts color={p.color ?? 'currentColor'} parts={[{ d: 'M14 6.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z', duo: true }, { d: 'M14 6.5a5.5 5.5 0 1 1 0 11' }, { d: 'M2.5 12H13m-3.2-3.2L13 12l-3.2 3.2' }]} /></Frame>;
}
/** Export: a layout leaving through the hatch. */
export function UndockIcon(p: P) {
  return <Frame {...p}><Parts color={p.color ?? 'currentColor'} parts={[{ d: 'M8 6.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z', duo: true }, { d: 'M8 17.5a5.5 5.5 0 1 1 0-11' }, { d: 'M8 12h13.5m-3.2-3.2 3.2 3.2-3.2 3.2' }]} /></Frame>;
}
/** Save: a review stamp. */
export function StampIcon(p: P) {
  return <Frame {...p}><Parts color={p.color ?? 'currentColor'} parts={[{ d: 'M5 14h14v4H5z', duo: true }, { d: 'M5 14h14v4H5zM3.5 21h17' }, { d: 'M9.5 14v-3.5a2.5 2.5 0 1 1 5 0V14' }]} /></Frame>;
}

// ---------- story & status ----------
const FLAME = 'M12 21c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.4-8.4 1.8 1.2 2.6 3 2.6 4.6.8-.6 1.4-1.8 1.4-3 2.4 1.8 4.6 4.2 4.6 6.8 0 3.2-2.4 5.6-6 5.6z';
export function FlameIcon(p: P) {
  return <Frame {...p}><Parts color={p.color ?? 'currentColor'} parts={[{ d: FLAME, duo: true }, { d: FLAME }, { d: 'M12 21c-1.4 0-2.4-1-2.4-2.4 0-1.4 1.2-2.2 2.4-3.6 1.2 1.4 2.4 2.2 2.4 3.6 0 1.4-1 2.4-2.4 2.4z' }]} /></Frame>;
}
const RING = 'M3.5 12a8.5 8.5 0 1 0 17 0 8.5 8.5 0 1 0-17 0';
export function HatchIcon(p: P) {
  return <Frame {...p}><Parts color={p.color ?? 'currentColor'} parts={[{ d: RING, duo: true }, { d: RING }, { d: 'M8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5' }]} /></Frame>;
}
export function JamIcon(p: P) {
  return <Frame {...p}><Parts color={p.color ?? 'currentColor'} parts={[{ d: RING, duo: true }, { d: RING }, { d: 'M8 8l8 8M16 8l-8 8' }]} /></Frame>;
}
export function CrewIcon(p: P) {
  return <Frame {...p}><circle cx={12} cy={7.5} r={3.2} /><path d="M5.5 20c.6-3.8 3.2-6 6.5-6s5.9 2.2 6.5 6" /></Frame>;
}
export function CheckGlyph(p: P) {
  return <Frame {...p}><Parts color={p.color ?? 'currentColor'} draw={p.draw} parts={[{ d: 'm5 12.5 4.2 4.2L19 7' }]} /></Frame>;
}

/** Rule badge: the rule's own glyph pencilled in the status colour. */
export function RuleBadge({ cat, level, size = 30 }: { cat: Category; level: 'fail' | 'warn' | 'pass'; size?: number }) {
  const G = CATEGORY_GLYPH[cat];
  const color = level === 'fail' ? 'var(--fail)' : level === 'warn' ? 'var(--warn)' : 'var(--pass)';
  return (
    <span className={`rule-badge ${level}`} style={{ width: size, height: size, ['--c' as string]: color }}>
      <G size={Math.round(size * 0.66)} color={color} />
    </span>
  );
}
