import gsap from 'gsap';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ZONE_PATHS } from './icons';
import { CELL_M, egress, evaluate, HULLS, inside, noiseField, requirements, sizeFor, ZONES, type Hull, type Mission, type Zone, type ZoneType } from './model';
import { agentAt, schedule, WALK_SPEED, type Drill } from './sim';
import { useStore } from './store';

type DragState = { id: string; mode: 'move' | 'resize'; ox: number; oy: number; start: Zone; moved: boolean } | null;
const SPRING = { type: 'spring', stiffness: 420, damping: 36, mass: 0.8 } as const;

export function noiseColor(db: number): string {
  if (db < 38) return 'rgba(90,130,220,0.10)';
  if (db < 45) return 'rgba(90,130,220,0.24)';
  if (db < 52) return 'rgba(231,164,60,0.30)';
  if (db < 60) return 'rgba(231,120,60,0.42)';
  return 'rgba(229,72,77,0.5)';
}

export function HullShape({ hull, ...rest }: { hull: Hull } & React.SVGProps<SVGRectElement & SVGCircleElement>) {
  return hull.kind === 'rect'
    ? <rect x={0} y={0} width={hull.cols} height={hull.rows} rx={hull.id === 'cylinder' ? 0.6 : 0.2} {...rest} />
    : <circle cx={hull.cols / 2} cy={hull.rows / 2} r={hull.cols / 2} {...rest} />;
}

export function hatchGeom(h: Hull, c: number, r: number) {
  const left = c === 0;
  let ex = left ? 0 : h.cols;
  if (h.kind === 'circle') {
    const R = h.cols / 2, dy = r + 0.5 - R;
    const dx = Math.sqrt(Math.max(0, R * R - dy * dy));
    ex = left ? R - dx : R + dx;
  }
  return { x: ex, y1: r - 1, y2: r + 2, left };
}

/** Trace the shortest route from a zone edge to the nearest hatch along the BFS gradient. */
function routeFor(z: Zone, dist: number[][]): [number, number][] {
  let best: [number, number] | null = null, bd = Infinity;
  for (let r = z.y - 1; r <= z.y + z.h; r++) for (let c = z.x - 1; c <= z.x + z.w; c++) {
    const edge = (r === z.y - 1 || r === z.y + z.h) !== (c === z.x - 1 || c === z.x + z.w);
    if (!edge) continue;
    const d = dist[r]?.[c];
    if (d !== undefined && d < bd) { bd = d; best = [c, r]; }
  }
  if (!best || bd === Infinity) return [];
  const path: [number, number][] = [best];
  let [c, r] = best;
  while (dist[r][c] > 0) {
    const n = ([[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]] as [number, number][]).find(([nc, nr]) => dist[nr]?.[nc] === dist[r][c] - 1);
    if (!n) break;
    [c, r] = n; path.push(n);
  }
  return path;
}

/** Zone icon drawn in plan units. */
export function ZoneGlyph({ type, x, y, s, color }: { type: ZoneType; x: number; y: number; s: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s / 24})`} color={color} fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }}>
      {ZONE_PATHS[type].map((p, i) => <path key={i} d={p.d} fill={p.duo ? 'currentColor' : 'none'} fillOpacity={p.duo ? 0.2 : 1} stroke={p.duo ? 'none' : 'currentColor'} />)}
    </g>
  );
}


type Seam = { x1: number; y1: number; x2: number; y2: number; vertical: boolean };
/** The wall two neighbouring zones share (or the gap between them). */
function sharedWall(a: Zone, b: Zone): Seam {
  const [l, r] = a.x <= b.x ? [a, b] : [b, a];
  const [t, d] = a.y <= b.y ? [a, b] : [b, a];
  const oy0 = Math.max(a.y, b.y), oy1 = Math.min(a.y + a.h, b.y + b.h);
  const ox0 = Math.max(a.x, b.x), ox1 = Math.min(a.x + a.w, b.x + b.w);
  if (oy1 > oy0 && r.x >= l.x + l.w - 0.01) { const x = (l.x + l.w + r.x) / 2; return { x1: x, y1: oy0 + 0.2, x2: x, y2: oy1 - 0.2, vertical: true }; }
  if (ox1 > ox0) { const y = (t.y + t.h + d.y) / 2; return { x1: ox0 + 0.2, y1: y, x2: ox1 - 0.2, y2: y, vertical: false }; }
  const x = (l.x + l.w + r.x) / 2, y = (t.y + t.h + d.y) / 2;
  return { x1: x, y1: y - 0.6, x2: x, y2: y + 0.6, vertical: true };
}
function zigzag(s: Seam): string {
  const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
  const n = Math.max(2, Math.round(len / 0.32));
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, o = i === 0 || i === n ? 0 : (i % 2 ? 0.16 : -0.16);
    const x = s.x1 + (s.x2 - s.x1) * t + (s.vertical ? o : 0);
    const y = s.y1 + (s.y2 - s.y1) * t + (s.vertical ? 0 : o);
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return pts.join(' ');
}
function conflictCause(a: ZoneType, b: ZoneType): string {
  const has = (t: ZoneType) => a === t || b === t;
  if (has('exercise') && has('sleep')) return 'NOISE';
  if (has('hygiene') && has('food')) return 'CONTAMINATION';
  if (has('exercise') && has('food')) return 'SWEAT';
  if (has('exercise') && has('medical')) return 'VIBRATION';
  return 'CONFLICT';
}

export default function Plan() {
  const { mission, zones, selected, overlay, hour, drill } = useStore();
  const setZones = useStore((s) => s.setZones);
  const select = useStore((s) => s.select);
  const commit = useStore((s) => s.commit);
  const reduce = useReducedMotion();
  const hull = HULLS[mission.shape];
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragState>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [dropHint, setDropHint] = useState<{ x: number; y: number; type: ZoneType } | null>(null);

  const checks = useMemo(() => evaluate(mission, zones), [mission, zones]);
  const flagged = useMemo(() => {
    const m = new Map<string, 'fail' | 'warn'>();
    for (const c of checks) if (c.level !== 'pass') for (const id of c.zoneIds ?? []) if (m.get(id) !== 'fail') m.set(id, c.level as 'fail' | 'warn');
    return m;
  }, [checks]);
  const conflicts = useMemo(() => checks.filter((c) => c.cat === 'adjacency' && c.level !== 'pass' && c.zoneIds?.length === 2), [checks]);

  const sched = useMemo(() => (hour !== null ? schedule(mission, zones) : null), [hour, mission, zones]);
  const field = useMemo(() => {
    if (overlay !== 'noise' && hour === null) return null;
    return noiseField(hull, zones, sched && hour !== null ? sched[hour].active : undefined);
  }, [overlay, hour, hull, zones, sched]);
  const eg = useMemo(() => (overlay === 'egress' ? egress(hull, zones) : null), [overlay, hull, zones]);

  const toCell = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };

  const onDown = (e: React.PointerEvent, z: Zone, mode: 'move' | 'resize') => {
    if (drill) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const p = toCell(e);
    select(z.id);
    setDrag({ id: z.id, mode, ox: p.x, oy: p.y, start: z, moved: false });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = toCell(e);
    const dx = Math.round(p.x - drag.ox), dy = Math.round(p.y - drag.oy);
    const s = drag.start;
    let nz: Zone;
    if (drag.mode === 'move') nz = { ...s, x: Math.max(0, Math.min(hull.cols - s.w, s.x + dx)), y: Math.max(0, Math.min(hull.rows - s.h, s.y + dy)) };
    else nz = { ...s, w: Math.max(2, Math.min(hull.cols - s.x, s.w + dx)), h: Math.max(2, Math.min(hull.rows - s.y, s.h + dy)) };
    const cur = zones.find((q) => q.id === drag.id);
    if (cur && (cur.x !== nz.x || cur.y !== nz.y || cur.w !== nz.w || cur.h !== nz.h)) {
      if (!drag.moved) { commit(); setDrag({ ...drag, moved: true }); }
      setZones(zones.map((q) => (q.id === drag.id ? nz : q)));
    }
  };
  const onUp = () => setDrag(null);

  // Pointer-based drag from the cargo manifest (works with mouse, touchpad, pen and touch).
  const carry = useStore((s) => s.carry);
  useEffect(() => {
    if (!carry) { setDropHint(null); return; }
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    if (carry.x < r.left || carry.x > r.right || carry.y < r.top || carry.y > r.bottom) { setDropHint(null); return; }
    const c = toCell({ clientX: carry.x, clientY: carry.y });
    setDropHint({ x: Math.floor(c.x), y: Math.floor(c.y), type: carry.type });
  }, [carry]);

  // drill clock
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!drill) { setT(0); return; }
    let raf = 0; const t0 = performance.now();
    const end = Math.max(drill.evacTime, 4) + 1.5;
    const tick = (now: number) => {
      const tt = Math.max(0, ((now - t0) / 1000) * 3);
      setT(Math.min(tt, end));
      if (tt < end) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [drill]);

  const pad = drill && drill.trapped ? 7.2 : 2.6;
  const vb = `${-pad} ${-pad} ${hull.cols + pad * 2} ${hull.rows + pad * 2}`;
  const clipId = `hull-${hull.id}`;
  const fireC = drill?.fireZone ? [drill.fireZone.x + drill.fireZone.w / 2, drill.fireZone.y + drill.fireZone.h / 2] : null;

  return (
    <div className="canvas-wrap">
      <svg ref={svgRef} className={`plan ${drill ? 'drilling' : ''}`} viewBox={vb} onPointerMove={onMove} onPointerUp={onUp} onPointerDown={() => select(null)} aria-label="Habitat floor plan">
        <defs>
          <clipPath id={clipId}><HullShape hull={hull} /></clipPath>
          <pattern id="minor" width={1} height={1} patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#1c1c1f" strokeWidth={0.03} /></pattern>
          <pattern id="major" width={2} height={2} patternUnits="userSpaceOnUse"><path d="M2 0H0V2" fill="none" stroke="#28282c" strokeWidth={0.045} /></pattern>
          <pattern id="hatchfill" width={0.5} height={0.5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1={0} y1={0} x2={0} y2={0.5} stroke="rgba(229,72,77,0.6)" strokeWidth={0.12} /></pattern>
          <filter id="pfire" x="-60%" y="-60%" width="220%" height="220%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9 0.45" numOctaves={2} seed={4} result="n">
              <animate attributeName="seed" values="1;2;3;4;5;6;7;8" dur="0.7s" repeatCount="indefinite" calcMode="discrete" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="n" scale={0.9} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="psmoke" x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves={3} seed={7} result="n">
              <animate attributeName="baseFrequency" values="0.3;0.34;0.3" dur="6s" repeatCount="indefinite" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="n" scale={2.2} xChannelSelector="R" yChannelSelector="G" result="d" />
            <feGaussianBlur in="d" stdDeviation={0.55} />
          </filter>
          <filter id="psoft"><feGaussianBlur stdDeviation={0.7} /></filter>
          <linearGradient id="pflame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff5a36" /><stop offset="0.6" stopColor="#ff9a3c" /><stop offset="1" stopColor="#ffd36b" /></linearGradient>
          <linearGradient id="comet" gradientUnits="objectBoundingBox"><stop offset="0" stopColor="#ededea" stopOpacity={0} /><stop offset="1" stopColor="#ededea" stopOpacity={0.8} /></linearGradient>
          <radialGradient id="fireglow"><stop offset="0" stopColor="#ff8a4c" stopOpacity={0.55} /><stop offset="1" stopColor="#ff8a4c" stopOpacity={0} /></radialGradient>
        </defs>

        <motion.g key={hull.id} initial={reduce ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} style={{ transformOrigin: `${hull.cols / 2}px ${hull.rows / 2}px` }}>
          <HullShape hull={hull} fill="#121213" />
          <g clipPath={`url(#${clipId})`}>
            <rect x={0} y={0} width={hull.cols} height={hull.rows} fill="url(#minor)" />
            <rect x={0} y={0} width={hull.cols} height={hull.rows} fill="url(#major)" />
            <AnimatePresence>
              {field && (
                <motion.g key={`noise-${hour ?? 'all'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                  <g filter="url(#psoft)">{field.map((row, r) => row.map((db, c) => inside(hull, c, r) ? <rect key={`${c}-${r}`} x={c - 0.05} y={r - 0.05} width={1.1} height={1.1} fill={noiseColor(db)} /> : null))}</g>
                  {!reduce && zones.filter((z) => ZONES[z.type].noise >= 55 && (hour === null || (sched?.[hour].active.has(z.type) ?? true))).map((z) => (
                    <g key={`rip-${z.id}`} transform={`translate(${z.x + z.w / 2} ${z.y + z.h / 2})`}>
                      {[0, 1, 2].map((k) => <circle key={k} className="ripple" r={Math.max(z.w, z.h) * 0.5} style={{ animationDelay: `${k * 0.8}s` }} fill="none" stroke={ZONES[z.type].noise >= 65 ? 'var(--fail)' : 'var(--warn)'} strokeWidth={0.08} />)}
                    </g>
                  ))}
                </motion.g>
              )}
              {eg && (
                <motion.g key="corr" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                  {eg.corridor.map((row, r) => row.map((ok, c) => ok ? <rect key={`e${c}-${r}`} x={c} y={r} width={1} height={1} fill="rgba(70,167,88,0.10)" /> : null))}
                </motion.g>
              )}
            </AnimatePresence>
            {drill && fireC && (
              <g filter="url(#psmoke)">
                {[...drill.heat].filter((_, i) => i % 2 === 0).map((k) => {
                  const [c, r] = k.split(',').map(Number);
                  const d = Math.hypot(c + 0.5 - fireC[0], r + 0.5 - fireC[1]);
                  return <circle key={k} className="smoke" cx={c + 0.5} cy={r + 0.5} r={1.1} style={{ animationDelay: `${d * 90}ms` }} />;
                })}
              </g>
            )}
          </g>
          <HullShape hull={hull} fill="none" stroke="#8a8a90" strokeWidth={0.12} />
        </motion.g>

        {/* hatches */}
        {hull.hatches.map((ht, i) => {
          const g = hatchGeom(hull, ht.c, ht.r);
          const lost = drill?.blockedHatch === i;
          const used = drill && !lost && drill.agents.some((a) => a.hatch === ht.label && t >= a.time);
          return (
            <g key={`${hull.id}-${i}`}>
              {used && !reduce && <circle className="hatch-ping" cx={g.x} cy={ht.r + 0.5} r={1.2} />}
              <line x1={g.x} x2={g.x} y1={g.y1} y2={g.y2} stroke={lost ? 'var(--fail)' : '#46a758'} strokeWidth={0.36} strokeLinecap="round" className={lost ? 'blink' : ''} />
              {lost && <path d={`M${g.x - 0.6} ${ht.r - 0.1}l1.2 1.2m0 -1.2l-1.2 1.2`} stroke="var(--fail)" strokeWidth={0.18} strokeLinecap="round" />}
              <text x={g.left ? g.x - 0.55 : g.x + 0.55} y={ht.r + 0.68} fontSize={0.52} fill={lost ? 'var(--fail)' : '#46a758'} textAnchor={g.left ? 'end' : 'start'} style={{ fontFamily: 'Archivo Variable' }}>{ht.label}</text>
            </g>
          );
        })}

        {/* egress routes */}
        {eg && zones.map((z, i) => {
          if (z.type === 'storage') return null;
          const rt = eg.zoneRoutes[i];
          const paths = rt.reach.map((hi) => routeFor(z, eg.hatchDist[hi]));
          const bestK = paths.reduce((bi, p, k) => (p.length < paths[bi].length ? k : bi), 0);
          return paths.map((p, k) => p.length > 1 && (
            <polyline key={`${z.id}-${k}`} className="route" points={p.map(([c, r]) => `${c + 0.5},${r + 0.5}`).join(' ')} fill="none"
              stroke={rt.reach.length < hull.hatches.length ? 'var(--warn)' : '#46a758'} strokeOpacity={k === bestK ? 0.95 : 0.4}
              strokeWidth={0.1} strokeDasharray="0.3 0.25" />
          ));
        })}

        {/* drop preview */}
        {dropHint && (() => {
          const req = requirements(mission).find((r) => r.type === dropHint.type)!;
          const sizes = sizeFor(Math.max(req.minArea, 2));
          const [w, h] = sizes[Math.floor(sizes.length / 2)] ?? [4, 4];
          const x = Math.max(0, dropHint.x - Math.floor(w / 2)), y = Math.max(0, dropHint.y - Math.floor(h / 2));
          const col = ZONES[dropHint.type].color;
          return (
            <g style={{ pointerEvents: 'none' }}>
              <rect x={x + 0.06} y={y + 0.06} width={w - 0.12} height={h - 0.12} rx={0.18} fill={col} fillOpacity={0.14} stroke={col} strokeWidth={0.08} strokeDasharray="0.35 0.2" className="march" />
              <ZoneGlyph type={dropHint.type} x={x + 0.35} y={y + 0.32} s={0.85} color={col} />
              <text x={x + w / 2} y={y + h + 0.7} fontSize={0.42} textAnchor="middle" fill={col} style={{ fontFamily: 'Martian Mono Variable' }}>{`${(w * CELL_M).toFixed(1)} × ${(h * CELL_M).toFixed(1)} m`}</text>
            </g>
          );
        })()}

        {/* zones */}
        <AnimatePresence>
          {zones.map((z) => {
            const d = ZONES[z.type];
            const sel = z.id === selected;
            const flag = flagged.get(z.id);
            const burning = drill?.fireZone?.id === z.id;
            const a = z.w * z.h * CELL_M * CELL_M;
            const live = drag?.id === z.id;
            const tr = live || reduce ? { duration: 0 } : SPRING;
            const small = z.w < 4 || z.h < 3;
            return (
              <motion.g key={z.id} initial={reduce ? false : { opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1, x: z.x, y: z.y }} exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.15 } }}
                transition={{ ...tr, opacity: { duration: 0.2 } }} style={{ transformBox: 'fill-box', transformOrigin: 'center', cursor: drill ? 'default' : drag ? 'grabbing' : 'grab' }}
                onPointerDown={(e) => onDown(e, z, 'move')} onPointerEnter={() => setHover(z.id)} onPointerLeave={() => setHover(null)}>
                <motion.rect x={0.06} y={0.06} rx={0.18} initial={false} animate={{ width: z.w - 0.12, height: z.h - 0.12, fillOpacity: hover === z.id || sel ? 0.32 : 0.2 }} transition={tr}
                  fill={d.color} stroke={sel ? '#d9b45a' : d.color} strokeOpacity={sel ? 1 : 0.85} strokeWidth={sel ? 0.1 : 0.07} />
                {burning && <rect x={0.06} y={0.06} width={z.w - 0.12} height={z.h - 0.12} rx={0.18} fill="url(#hatchfill)" className="burn" />}
                {flag && !sel && !drill && <motion.rect x={-0.1} y={-0.1} rx={0.28} initial={false} animate={{ width: z.w + 0.2, height: z.h + 0.2 }} transition={tr} fill="none"
                  stroke={flag === 'fail' ? 'var(--fail)' : 'var(--warn)'} strokeWidth={0.07} strokeDasharray="0.35 0.2" className="march" />}
                <ZoneGlyph type={z.type} x={0.35} y={0.32} s={small ? 0.7 : 0.85} color={d.color} />
                {!small && <text x={1.4} y={0.97} fontSize={0.56} fill="#ededea" fontWeight={500} style={{ fontFamily: 'Archivo Variable', pointerEvents: 'none' }}>{d.short}</text>}
                {z.h >= 3 && z.w >= 3 && <text x={0.4} y={1.85} fontSize={0.44} fill="#cfcfd3" style={{ fontFamily: 'Martian Mono Variable', pointerEvents: 'none' }}>{a.toFixed(1)} m²</text>}
                {sel && !drill && (
                  <rect x={z.w - 0.55} y={z.h - 0.55} width={0.7} height={0.7} rx={0.12} fill="#d9b45a" stroke="#141415" strokeWidth={0.06}
                    style={{ cursor: 'nwse-resize' }} onPointerDown={(e) => onDown(e, z, 'resize')} />
                )}
              </motion.g>
            );
          })}
        </AnimatePresence>

        {/* adjacency conflicts: a vibrating seam along the shared wall, with its cause */}
        <AnimatePresence>
          {!drill && conflicts.map((c) => {
            const [a, b] = c.zoneIds!.map((id) => zones.find((q) => q.id === id)!);
            if (!a || !b) return null;
            const col = c.level === 'fail' ? 'var(--fail)' : 'var(--warn)';
            const seam = sharedWall(a, b);
            const cause = conflictCause(a.type, b.type);
            const pts = zigzag(seam);
            const tw = cause.length * 0.29 + 0.9;
            const lx = seam.vertical ? seam.x1 : seam.x1 - tw / 2 - 0.3;
            const ly = seam.vertical ? seam.y1 - 0.6 : seam.y1;
            return (
              <motion.g key={c.id} style={{ pointerEvents: 'none' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                <line x1={seam.x1} y1={seam.y1} x2={seam.x2} y2={seam.y2} stroke={col} strokeOpacity={0.22} strokeWidth={0.55} strokeLinecap="round" />
                <motion.polyline points={pts} fill="none" stroke={col} strokeWidth={0.09} strokeLinejoin="round" className={reduce ? '' : 'seam'}
                  initial={reduce ? false : ({ pathLength: 0 } as never)} animate={({ pathLength: 1 } as never)} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />
                <g transform={`translate(${lx} ${ly})`}>
                  <rect x={-tw / 2} y={-0.3} width={tw} height={0.6} rx={0.3} fill="#0c0c0d" stroke={col} strokeWidth={0.05} />
                  <text x={0} y={0} fontSize={0.36} fill={col} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: 'Martian Mono Variable' }}>{cause}</text>
                </g>
              </motion.g>
            );
          })}
        </AnimatePresence>

        {/* drill */}
        {drill && <DrillLayer drill={drill} t={t} reduce={!!reduce} />}

        {/* scale bar */}
        <g transform={`translate(0 ${hull.rows + 1.4})`} style={{ pointerEvents: 'none' }}>
          <line x1={0} x2={2} y1={0} y2={0} stroke="#7d7d83" strokeWidth={0.06} />
          <line x1={0} x2={0} y1={-0.18} y2={0.18} stroke="#7d7d83" strokeWidth={0.06} />
          <line x1={2} x2={2} y1={-0.18} y2={0.18} stroke="#7d7d83" strokeWidth={0.06} />
          <text x={2.4} y={0.17} fontSize={0.46} fill="#7d7d83" style={{ fontFamily: 'Martian Mono Variable' }}>1 m</text>
          <text x={hull.cols} y={0.17} fontSize={0.46} fill="#7d7d83" textAnchor="end" style={{ fontFamily: 'Martian Mono Variable' }}>{(hull.cols * CELL_M).toFixed(0)} × {(hull.rows * CELL_M).toFixed(1)} m · ceiling {hull.height} m</text>
        </g>
      </svg>

      {zones.length === 0 && <div className="empty-note"><EmptyDeck /></div>}
      <AnimatePresence mode="wait">
        {overlay === 'noise' && !drill && (
          <motion.div key="nl" className="legend" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><span>Noise, worst case</span>
            {[35, 42, 48, 56, 64].map((d) => <span key={d} className="key"><i style={{ background: noiseColor(d).replace(/[\d.]+\)$/, '0.9)') }} />{d === 35 ? '<38' : d === 64 ? '60+' : d} dBA</span>)}
          </motion.div>
        )}
        {overlay === 'egress' && !drill && (
          <motion.div key="el" className="legend" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <span className="key"><i style={{ background: 'rgba(70,167,88,0.45)' }} />≥1 m clear path</span>
            <span className="key"><i style={{ background: '#46a758', height: 2 }} />route to hatch</span>
            <span className="key"><i style={{ background: 'var(--warn)', height: 2 }} />single route only</span>
          </motion.div>
        )}
        {drill && (
          <motion.div key="dl" className="legend" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <span className="num" style={{ color: 'var(--text)', minWidth: 62 }}>T+{t.toFixed(1)} s</span><span>{drill.label} · playback 3×</span>
          </motion.div>
        )}
      </AnimatePresence>
      {drill && <Annunciator drill={drill} t={t} />}
      <Flash />
    </div>
  );
}

function DrillLayer({ drill, t, reduce }: { drill: Drill; t: number; reduce: boolean }) {
  const fz = drill.fireZone;
  const hull = HULLS[useStore.getState().mission.shape];
  const out = (label: string) => drill.agents.filter((a) => !a.trapped && a.hatch === label && t >= a.time).length;
  const bound = (label: string) => drill.agents.filter((a) => !a.trapped && a.hatch === label).length;
  return (
    <g style={{ pointerEvents: 'none' }}>
      {fz && (
        <g>
          <clipPath id="fireclip"><rect x={fz.x} y={fz.y} width={fz.w} height={fz.h} rx={0.18} /></clipPath>
          <rect x={fz.x + 0.06} y={fz.y + 0.06} width={fz.w - 0.12} height={fz.h - 0.12} rx={0.18} fill="#1a0f0d" fillOpacity={0.65} className="char" />
          <g transform={`translate(${fz.x + fz.w / 2} ${fz.y + fz.h / 2})`}>
            <circle r={Math.max(fz.w, fz.h) * 0.85} fill="url(#fireglow)" className={reduce ? '' : 'glow'} />
          </g>
          <g clipPath="url(#fireclip)" filter="url(#pfire)">
            {Array.from({ length: Math.max(2, Math.round(fz.w / 2)) }, (_, i) => {
              const nF = Math.max(2, Math.round(fz.w / 2));
              const cx = fz.x + ((i + 0.5) / nF) * fz.w;
              const s = Math.min(fz.h * 0.9, 2.6) / 6;
              return (
                <g key={i} transform={`translate(${cx} ${fz.y + fz.h}) scale(${s * (i % 2 ? 0.8 : 1)})`} className={reduce ? '' : 'lick'} style={{ animationDelay: `${i * 0.13}s` }}>
                  <path d="M0 0c-2.6 0-4.2-1.8-4.2-4 0-2.5 1.8-3.7 2.4-6.2 1.3.9 1.9 2.2 1.9 3.4.6-.5 1-1.4 1-2.3 1.8 1.4 3.3 3.1 3.3 5.1C4.4-1.8 2.6 0 0 0z" fill="url(#pflame)" />
                  <path d="M0 0c-1 0-1.7-.7-1.7-1.6 0-1 .8-1.6 1.7-2.6.9 1 1.7 1.6 1.7 2.6C1.7-.7 1-.0 0 0z" fill="#fff1c2" />
                </g>
              );
            })}
          </g>
          {!reduce && Array.from({ length: 6 }, (_, i) => (
            <circle key={`e${i}`} className="ember" cx={fz.x + ((i * 37) % 100) / 100 * fz.w} cy={fz.y + fz.h * 0.6} r={0.07} fill="#ffb15c" style={{ animationDelay: `${i * 0.3}s` }} />
          ))}
        </g>
      )}
      {drill.agents.map((a) => {
        // Faint planned route + a short comet trail behind each runner. Nothing stays painted after arrival.
        if (a.path.length < 2 || a.trapped) return null;
        const done = t >= a.time;
        const pts = a.path.map(([c, r]) => `${c + 0.5},${r + 0.5}`).join(' ');
        const idx = Math.min(a.path.length - 1, Math.floor((t * WALK_SPEED) / CELL_M));
        const [hx, hy] = agentAt(a, t);
        const tail: [number, number][] = a.path.slice(Math.max(0, idx - 6), idx + 1).map(([c, r]) => [c + 0.5, r + 0.5] as [number, number]).concat([[hx, hy]]);
        return (
          <g key={`p${a.id}`} style={{ transition: 'opacity 400ms ease' }} opacity={done ? 0 : 1}>
            <polyline points={pts} fill="none" stroke="#ededea" strokeOpacity={0.14} strokeWidth={0.07} strokeDasharray="0.12 0.28" strokeLinecap="round" strokeLinejoin="round" />
            {!done && tail.slice(1).map(([x2, y2], k) => <line key={k} x1={tail[k][0]} y1={tail[k][1]} x2={x2} y2={y2} stroke="#ededea" strokeOpacity={((k + 1) / tail.length) * 0.75} strokeWidth={0.06 + ((k + 1) / tail.length) * 0.14} strokeLinecap="round" />)}
          </g>
        );
      })}
      {drill.agents.filter((a) => !a.trapped).map((a) => {
        const [x, y] = agentAt(a, t);
        const [nx, ny] = agentAt(a, t + 0.4);
        const heading = Math.abs(nx - x) + Math.abs(ny - y) > 0.001 ? (Math.atan2(ny - y, nx - x) * 180) / Math.PI : 0;
        const done = t >= a.time;
        const col = done ? '#46a758' : '#ededea';
        const fade = done ? Math.max(0, 1 - (t - a.time) / 0.5) : 1;
        if (fade <= 0) return null;
        return (
          <g key={a.id} transform={`translate(${x} ${y}) scale(${0.6 + 0.4 * fade})`} opacity={fade}>
            <g transform={`rotate(${heading})`}>
              <ellipse cx={-0.12} cy={0} rx={0.46} ry={0.36} fill={col} />
              <rect x={-0.64} y={-0.27} width={0.26} height={0.54} rx={0.08} fill="#707076" />
              <circle cx={0.34} cy={0} r={0.3} fill={col} stroke="#0c0c0d" strokeWidth={0.05} />
              <path d="M0.42 -0.17 A0.2 0.2 0 0 1 0.42 0.17" fill="none" stroke="#d9b45a" strokeWidth={0.13} strokeLinecap="round" />
            </g>
            <g transform="translate(0 -0.95)">
              <rect x={-0.62} y={-0.27} width={1.24} height={0.54} rx={0.27} fill="#0c0c0d" fillOpacity={0.85} stroke={col} strokeWidth={0.03} />
              <text y={0} fontSize={0.36} textAnchor="middle" dominantBaseline="central" fill={col} style={{ fontFamily: 'Martian Mono Variable' }}>{a.name}</text>
            </g>
          </g>
        );
      })}
      {(() => {
        // Location callouts in the side margins (same language as the story film): what, where, who.
        const groups = Object.values(drill.agents.filter((a) => a.trapped).reduce<Record<string, typeof drill.agents>>((m, a) => { (m[a.zone.id] ??= []).push(a); return m; }, {}));
        const h = 1.7, gapY = 0.45;
        const placed: { left: boolean; y: number }[] = [];
        const items = groups.map((group) => {
          const z = group[0].zone;
          const left = z.x + z.w / 2 < hull.cols / 2;
          return { group, z, left, ay: z.y + z.h / 2, ax: left ? z.x : z.x + z.w };
        }).sort((p, q) => p.ay - q.ay);
        return items.map(({ group, z, left, ay, ax }, gi) => {
          const names = group.map((q) => q.name).join(' · ');
          const label = `TRAPPED · ${ZONES[z.type].short.toUpperCase()}`;
          const w = Math.max(label.length * 0.25, names.length * 0.27) + h + 0.45;
          const prev = placed.filter((p) => p.left === left).pop();
          const y = Math.max(ay - h / 2, prev ? prev.y + h + gapY : -2);
          placed.push({ left, y });
          const cx = left ? -0.9 - w : hull.cols + 0.9;
          const ex = left ? cx + w : cx;
          return (
            <g key={`sos-${z.id}`} className="trap" style={{ animationDelay: `${0.3 + gi * 0.18}s` }}>
              <rect x={z.x - 0.12} y={z.y - 0.12} width={z.w + 0.24} height={z.h + 0.24} rx={0.3} fill="none" stroke="var(--fail)" strokeWidth={0.1} className="seal" />
              {!reduce && [0, 1].map((k) => <circle key={k} cx={ax} cy={ay} r={0.5} className="sonar" style={{ animationDelay: `${0.4 + gi * 0.18 + k * 0.6}s` }} />)}
              <circle cx={ax} cy={ay} r={0.17} fill="var(--fail)" />
              <polyline points={`${ax},${ay} ${(ax + ex) / 2},${ay} ${(ax + ex) / 2},${y + h / 2} ${ex},${y + h / 2}`} fill="none" stroke="var(--fail)" strokeWidth={0.06} strokeOpacity={0.8} />
              <g transform={`translate(${cx} ${y})`}><g className="pin-card">
                <rect width={w} height={h} rx={0.28} fill="#1a0e10" stroke="var(--fail)" strokeWidth={0.06} />
                <rect x={0.25} y={0.25} width={h - 0.5} height={h - 0.5} rx={0.18} fill="var(--fail)" />
                <text x={0.25 + (h - 0.5) / 2} y={h / 2} fontSize={0.62} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#1a0e10" style={{ fontFamily: 'Martian Mono Variable' }}>{group.length}</text>
                <text x={h} y={h / 2 - 0.26} fontSize={0.35} fill="var(--fail)" fontWeight={700} dominantBaseline="central" style={{ fontFamily: 'Archivo Variable', letterSpacing: '0.08em' }}>{label}</text>
                <text x={h} y={h / 2 + 0.28} fontSize={0.36} fill="#f2d4d5" dominantBaseline="central" style={{ fontFamily: 'Martian Mono Variable' }}>{names}</text>
              </g></g>
            </g>
          );
        });
      })()}
      {hull.hatches.map((ht, i) => {
        const n = bound(ht.label);
        if (!n || drill.blockedHatch === i) return null;
        const g = hatchGeom(hull, ht.c, ht.r);
        const k = out(ht.label);
        return (
          <g key={`dock${i}`} transform={`translate(${g.left ? g.x - 0.5 : g.x + 0.5} ${ht.r + 1.9})`}>
            <rect x={g.left ? -3.4 : 0} y={-0.5} width={3.4} height={1} rx={0.25} fill="#142218" stroke={k === n ? '#46a758' : '#2d5a3a'} strokeWidth={0.05} />
            <text x={g.left ? -1.7 : 1.7} y={0.17} fontSize={0.48} textAnchor="middle" fill={k === n ? '#46a758' : '#a9a9ae'} style={{ fontFamily: 'Martian Mono Variable' }}>{k}/{n} out</text>
          </g>
        );
      })}
    </g>
  );
}


function Annunciator({ drill, t }: { drill: Drill; t: number }) {
  const total = drill.agents.length;
  const out = drill.agents.filter((a) => !a.trapped && t >= a.time).length;
  const done = t >= drill.evacTime + 0.3;
  const kind = drill.kind === 'fire' ? 'FIRE' : 'HATCH FAILURE';
  const where = drill.fireZone ? ZONES[drill.fireZone.type].label : drill.label.replace(' lost', '');
  const tone = !done ? 'alarm' : drill.trapped ? 'bad' : 'ok';
  return (
    <>
      <div key={`frame-${drill.label}`} className="alarm-frame" aria-hidden />
      <div className={`annun ${tone}`} role="alert">
        <span className="an-tag">{done ? (drill.trapped ? 'EMERGENCY' : 'ALL CLEAR') : 'EMERGENCY'}</span>
        <span className="an-main"><b>{kind}</b><span>{where}</span></span>
        <span className="an-sep" />
        <span className="an-count num">{done ? (drill.trapped ? `${drill.trapped} trapped` : `${total}/${total} safe · ${drill.evacTime.toFixed(1)} s`) : `${out}/${total - drill.trapped} out`}</span>
      </div>
    </>
  );
}

const BERTHS: { type: ZoneType; x: number }[] = [{ type: 'sleep', x: 64 }, { type: 'food', x: 108 }, { type: 'hygiene', x: 152 }];

function EmptyDeck() {
  const ref = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce || !ref.current) return;
    const q = (s: string) => ref.current!.querySelectorAll(s);
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.8, defaults: { ease: 'power3.inOut' } });
      tl.set(q('.ed-tile'), { x: -150, y: 34, rotation: -6, opacity: 0, transformOrigin: '50% 50%' })
        .set(q('.ed-slot'), { attr: { 'stroke-dasharray': '3 3' }, stroke: '#4a4a4f' })
        .set(q('.ed-check'), { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' })
        .set(q('.ed-cursor'), { x: -140, y: 50, opacity: 0 })
        .set(q('.ed-count'), { textContent: '0 / 3 docked' });
      BERTHS.forEach((bth, i) => {
        const tile = q('.ed-tile')[i], slot = q('.ed-slot')[i], check = q('.ed-check')[i];
        tl.set(q('.ed-cursor'), { x: bth.x - 138, y: 76 }, i === 0 ? '+=0.2' : '+=0.1')
          .to(q('.ed-cursor'), { opacity: 1, duration: 0.2 })
          .to(tile, { opacity: 1, duration: 0.15 }, '<')
          .to([tile], { x: 0, y: 0, rotation: 0, duration: 0.9 })
          .to(q('.ed-cursor'), { x: bth.x + 12, y: 42, duration: 0.9 }, '<')
          .to(tile, { scale: 0.92, duration: 0.08, ease: 'power2.in' })
          .to(tile, { scale: 1, duration: 0.25, ease: 'back.out(3)' })
          .to(slot, { attr: { 'stroke-dasharray': '0 0' }, stroke: ZONES[bth.type].color, duration: 0.2 }, '<')
          .to(check, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(3)' }, '<')
          .set(q('.ed-count'), { textContent: `${i + 1} / 3 docked` }, '<')
          .to(q('.ed-cursor'), { x: bth.x - 20, y: 80, opacity: 0, duration: 0.45, ease: 'power2.in' }, '+=0.15');
      });
      tl.to(q('.ed-tile, .ed-check'), { opacity: 0, duration: 0.4 }, '+=1.4');
    }, ref);
    return () => ctx.revert();
  }, [reduce]);

  return (
    <div className="empty-deck">
      <svg ref={ref} width={312} height={143} viewBox="-1 0 240 110" fill="none" aria-hidden style={{ overflow: "visible" }}>
        <rect x={44} y={10} width={150} height={72} rx={36} stroke="#38383c" strokeWidth={1.4} />
        <line x1={38} y1={46} x2={46} y2={46} stroke="#46a758" strokeWidth={3} strokeLinecap="round" />
        <line x1={192} y1={46} x2={200} y2={46} stroke="#46a758" strokeWidth={3} strokeLinecap="round" />
        {BERTHS.map((b) => (
          <g key={b.type} transform={`translate(${b.x - 4} 30)`}>
            <rect className="ed-slot" width={36} height={30} rx={6} strokeWidth={1.2} stroke="#4a4a4f" strokeDasharray="3 3" />
          </g>
        ))}
        {BERTHS.map((b) => (
          <g key={b.type} transform={`translate(${b.x - 2} 32)`}>
            <g className="ed-tile" opacity={reduce ? 1 : 0}>
              <rect width={32} height={26} rx={5} fill={ZONES[b.type].color} fillOpacity={0.18} stroke={ZONES[b.type].color} strokeWidth={1.3} />
              <ZoneGlyph type={b.type} x={8} y={5} s={16} color={ZONES[b.type].color} />
            </g>
            <g className="ed-check" transform="translate(26 -6)" opacity={reduce ? 1 : 0}>
              <circle r={6} fill="#46a758" />
              <path d="m-2.6 0 1.8 1.9 3.4-3.6" stroke="#0c0c0d" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>
        ))}
        <g className="ed-cursor" opacity={0}>
          <path d="M0 0v15l4-3.6 2.6 6 2.6-1.1-2.6-5.9h5.4z" fill="#ededea" stroke="#0c0c0d" strokeWidth={1} strokeLinejoin="round" />
        </g>
        <text className="ed-count" x={119} y={102} textAnchor="middle">{reduce ? '3 / 3 docked' : '0 / 3 docked'}</text>
      </svg>
      <span>Drag a module from the <b>cargo manifest</b> onto the deck,<br />or press <kbd>+</kbd> and Airlock finds it a berth.</span>
    </div>
  );
}

function Flash() {
  const flash = useStore((s) => s.flash);
  return (
    <AnimatePresence>
      {flash && (
        <motion.div key={flash} className="flash" role="status" initial={{ opacity: 0, y: -10, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: -6, x: '-50%' }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>
          {flash}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function MiniPlan({ mission, zones }: { mission: Mission; zones: Zone[] }) {
  const hull = HULLS[mission.shape];
  const pad = 0.6;
  return (
    <svg className="mini" viewBox={`${-pad} ${-pad} ${hull.cols + pad * 2} ${hull.rows + pad * 2}`}>
      <HullShape hull={hull} fill="#121213" stroke="#8a8a90" strokeWidth={0.14} />
      {zones.map((z) => (
        <g key={z.id}>
          <rect x={z.x + 0.08} y={z.y + 0.08} width={z.w - 0.16} height={z.h - 0.16} rx={0.2} fill={ZONES[z.type].color} fillOpacity={0.25} stroke={ZONES[z.type].color} strokeWidth={0.08} />
          <ZoneGlyph type={z.type} x={z.x + 0.4} y={z.y + 0.4} s={1} color={ZONES[z.type].color} />
        </g>
      ))}
      {hull.hatches.map((ht, i) => { const g = hatchGeom(hull, ht.c, ht.r); return <line key={i} x1={g.x} x2={g.x} y1={g.y1} y2={g.y2} stroke="#46a758" strokeWidth={0.4} />; })}
    </svg>
  );
}
