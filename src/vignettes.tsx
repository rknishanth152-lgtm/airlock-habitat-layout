// Story vignettes: each failing rule is shown as a tiny scene of what goes wrong for the crew.
import { ZONE_PATHS } from './icons';
import { ZONES, type Check, type Zone, type ZoneType } from './model';

const W = 76, H = 48;

function Z({ type, x, y, s = 18, color }: { type: ZoneType; x: number; y: number; s?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s / 24})`} color={color ?? ZONES[type].color} fill="none" stroke={color ?? ZONES[type].color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      {ZONE_PATHS[type].map((p, i) => <path key={i} d={p.d} fill={p.duo ? 'currentColor' : 'none'} fillOpacity={p.duo ? 0.2 : 1} stroke={p.duo ? 'none' : 'currentColor'} />)}
    </g>
  );
}
function Crew({ x, y, c = '#ededea', cls }: { x: number; y: number; c?: string; cls?: string }) {
  return <g className={cls} transform={`translate(${x} ${y})`}><circle cy={-5} r={2.6} fill={c} /><path d="M-4 3.5c.5-3 2-4.6 4-4.6s3.5 1.6 4 4.6" fill={c} /></g>;
}
function Room({ x, y, w, h, color, dashed }: { x: number; y: number; w: number; h: number; color: string; dashed?: boolean }) {
  return <rect x={x} y={y} width={w} height={h} rx={3} fill={color} fillOpacity={0.12} stroke={color} strokeOpacity={0.7} strokeDasharray={dashed ? '3 2' : undefined} />;
}

function scene(check: Check, zones: Zone[], col: string) {
  const id = check.id;
  const types = (check.zoneIds ?? []).map((zid) => zones.find((z) => z.id === zid)?.type).filter(Boolean) as ZoneType[];

  if (id.startsWith('adj-') && types.length === 2) {
    const [a, b] = types;
    const noisy = a === 'exercise' || b === 'exercise';
    const dirty = a === 'hygiene' || b === 'hygiene';
    const src = noisy ? 'exercise' : dirty ? 'hygiene' : a;
    const dst = src === a ? b : a;
    return (
      <>
        <Room x={3} y={8} w={32} h={32} color={ZONES[src].color} />
        <Room x={41} y={8} w={32} h={32} color={ZONES[dst].color} />
        <Z type={src} x={10} y={15} />
        <Z type={dst} x={48} y={15} />
        {noisy && [0, 1, 2].map((k) => <path key={k} className="v-wave" style={{ animationDelay: `${k * 0.25}s` }} d={`M${34 + k * 3} ${16 + k * 2}q4 8 0 16`} fill="none" stroke={col} strokeWidth={1.4} strokeLinecap="round" />)}
        {dirty && !noisy && [0, 1, 2].map((k) => <circle key={k} className="v-drift" style={{ animationDelay: `${k * 0.5}s` }} cx={30} cy={20 + k * 6} r={1.6} fill="#5fb8b6" />)}
        {noisy && dst === 'sleep' && <text className="v-z" x={62} y={14} fontSize={8} fill={col} fontWeight={600}>z</text>}
      </>
    );
  }
  if (id.startsWith('noise-')) {
    return (
      <>
        <Room x={40} y={8} w={33} h={32} color={ZONES.sleep.color} />
        <Z type="sleep" x={47} y={15} />
        {[0, 1, 2, 3].map((k) => <path key={k} className="v-wave" style={{ animationDelay: `${k * 0.2}s` }} d={`M${8 + k * 7} ${14}q5 10 0 20`} fill="none" stroke={col} strokeWidth={1.4} strokeLinecap="round" />)}
        <g transform="translate(4 42)"><rect width={30} height={3} rx={1.5} fill="#2a2a2d" /><rect className="v-meter" width={30} height={3} rx={1.5} fill={col} /><line x1={20} x2={20} y1={-2} y2={5} stroke="#ededea" strokeWidth={1} /></g>
      </>
    );
  }
  if (id.startsWith('hatch-')) {
    return (
      <>
        <circle cx={60} cy={24} r={13} fill="none" stroke="#46a758" strokeWidth={2} />
        <circle cx={60} cy={24} r={8} fill="none" stroke="#46a758" strokeOpacity={0.4} />
        <rect x={38} y={12} width={20} height={24} rx={2} fill="#9a978d" fillOpacity={0.25} stroke="#9a978d" />
        <line x1={38} y1={20} x2={58} y2={20} stroke="#9a978d" />
        <Crew cls="v-bump" x={18} y={28} />
        <path d="M27 18l4 4m0-4l-4 4" stroke={col} strokeWidth={1.6} strokeLinecap="round" />
      </>
    );
  }
  if (id === 'single-route' || id.startsWith('one-')) {
    return (
      <>
        <Crew x={12} y={27} />
        <path d="M18 22 C30 10 46 10 60 12" fill="none" stroke="#46a758" strokeWidth={1.6} strokeDasharray="3 3" className="v-flow" />
        <path d="M18 30 C30 40 44 40 60 38" fill="none" stroke={col} strokeWidth={1.6} strokeDasharray="3 3" opacity={0.6} />
        <circle cx={64} cy={12} r={5} fill="none" stroke="#46a758" strokeWidth={1.6} />
        <circle cx={64} cy={38} r={5} fill="none" stroke={col} strokeWidth={1.6} />
        <path d="M61 35l6 6m0-6l-6 6" stroke={col} strokeWidth={1.6} strokeLinecap="round" />
      </>
    );
  }
  if (id.startsWith('trap-')) {
    return (
      <>
        <rect x={20} y={6} width={36} height={36} rx={3} fill="none" stroke={col} strokeWidth={1.6} />
        <Crew x={38} y={28} />
        <circle className="v-sos" cx={38} cy={24} r={10} fill="none" stroke={col} strokeWidth={1.2} />
      </>
    );
  }
  if (id.startsWith('far-')) {
    return (
      <>
        <Crew x={8} y={30} />
        <path d="M14 30 H44 V14 H64" fill="none" stroke={col} strokeWidth={1.6} strokeDasharray="3 3" className="v-flow" />
        <circle cx={68} cy={14} r={5} fill="none" stroke="#46a758" strokeWidth={1.6} />
      </>
    );
  }
  if (id === 'nhv') {
    return (
      <>
        <rect className="v-squeeze" x={18} y={6} width={40} height={36} rx={3} fill="none" stroke={col} strokeWidth={1.6} />
        <Crew x={32} y={30} /><Crew x={44} y={30} c="#a9a9ae" />
      </>
    );
  }
  if (id.startsWith('miss-')) {
    const t = id.slice(5) as ZoneType;
    return (
      <>
        <rect x={20} y={6} width={36} height={36} rx={4} fill="none" stroke={ZONES[t].color} strokeWidth={1.4} strokeDasharray="3 3" className="v-flow" />
        <g opacity={0.45}><Z type={t} x={26} y={12} s={24} /></g>
        <circle cx={56} cy={8} r={6} fill="#141415" stroke={col} strokeWidth={1.4} />
        <path d="M56 5v6M53 8h6" stroke={col} strokeWidth={1.4} strokeLinecap="round" />
      </>
    );
  }
  if (id.startsWith('small-')) {
    const t = id.slice(6) as ZoneType;
    return (
      <>
        <rect x={22} y={10} width={26} height={26} rx={3} fill={ZONES[t].color} fillOpacity={0.15} stroke={ZONES[t].color} />
        <rect className="v-grow" x={18} y={6} width={34} height={34} rx={3} fill="none" stroke={col} strokeDasharray="3 2" />
        <Z type={t} x={27} y={15} s={16} />
        <path d="M56 40l8 6M64 40v6h-6" stroke={col} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      </>
    );
  }
  if (id.startsWith('out-')) {
    return (
      <>
        <path d="M6 42 V18 a12 12 0 0 1 12 -12 H46" fill="none" stroke="#7d7d83" strokeWidth={1.6} />
        <rect className="v-bump" x={36} y={2} width={24} height={16} rx={2} fill={col} fillOpacity={0.15} stroke={col} />
      </>
    );
  }
  if (id.startsWith('ov-')) {
    return (
      <>
        {types[0] && <Room x={10} y={8} w={34} h={28} color={ZONES[types[0]].color} />}
        {types[1] && <Room x={32} y={14} w={34} h={28} color={ZONES[types[1]].color} />}
        <rect className="v-seam" x={32} y={14} width={12} height={22} fill={col} fillOpacity={0.35} />
      </>
    );
  }
  return <Crew x={38} y={30} />;
}

export function Vignette({ check, zones }: { check: Check; zones: Zone[] }) {
  const col = check.level === 'fail' ? 'var(--fail)' : 'var(--warn)';
  return (
    <svg className="vignette" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ ['--c' as string]: col }}>
      {scene(check, zones, col)}
    </svg>
  );
}
