import { Plus, RotateCw, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef } from 'react';
import { ZONE_ICON } from './icons';
import { area, CELL_M, HULLS, hullArea, nhvTarget, requirements, ZONE_ORDER, ZONES, type ShapeId } from './model';
import { useStore } from './store';

const EASE = [0.16, 1, 0.3, 1] as const;

// ---------- crew seats ----------
function Seat({ on, i, onPick }: { on: boolean; i: number; onPick: () => void }) {
  return (
    <button className={`seat ${on ? 'on' : ''}`} onClick={onPick} aria-label={`${i + 1} crew`} title={`${i + 1} crew`}>
      <svg viewBox="0 0 24 28" width={22} height={26} aria-hidden>
        <circle cx={12} cy={8} r={6.2} className="helm" />
        <path d="M8.2 7.2a4 4 0 0 1 7.6 0" className="visor" />
        <path d="M3.5 27c.6-6.6 3.8-10 8.5-10s7.9 3.4 8.5 10z" className="suit" />
        <rect x={9.5} y={19.5} width={5} height={3} rx={0.8} className="pack" />
      </svg>
    </button>
  );
}

// ---------- mission timeline ----------
const STOPS = [
  { d: 14, label: '14', name: 'Sortie' },
  { d: 30, label: '30', name: 'Short stay' },
  { d: 180, label: '180', name: 'Long stay' },
  { d: 900, label: '900', name: 'Mars class' },
];
const MIN = 1, MAX = 1200;
const toPos = (d: number) => Math.log(d / MIN) / Math.log(MAX / MIN);
const toDays = (p: number) => Math.round(MIN * Math.pow(MAX / MIN, Math.min(1, Math.max(0, p))));

function Timeline({ days, onChange }: { days: number; onChange: (d: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const set = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    let d = toDays((clientX - r.left) / r.width);
    const snap = STOPS.find((s) => Math.abs(toPos(s.d) - toPos(d)) < 0.025);
    if (snap) d = snap.d;
    onChange(d);
  };
  const pos = toPos(days) * 100;
  return (
    <div className="timeline-ctl">
      <div className="tl-track" ref={ref}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); set(e.clientX); }}
        onPointerMove={(e) => { if (e.buttons) set(e.clientX); }}
        role="slider" aria-label="Mission length in days" aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={days} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') onChange(Math.min(MAX, days + (days < 60 ? 1 : 10))); if (e.key === 'ArrowLeft') onChange(Math.max(MIN, days - (days <= 60 ? 1 : 10))); }}>
        <div className="tl-rail"><i style={{ width: `${pos}%` }} /></div>
        {STOPS.map((s) => (
          <button key={s.d} className={`tl-stop ${days >= s.d ? 'past' : ''}`} style={{ left: `${toPos(s.d) * 100}%` }} onPointerDown={(e) => { e.stopPropagation(); onChange(s.d); }}>
            <span className="dot" /><span className="lbl num">{s.label}</span>
          </button>
        ))}
        <motion.div className="tl-thumb" animate={{ left: `${pos}%` }} transition={{ type: 'spring', stiffness: 500, damping: 40 }}>
          <svg viewBox="0 0 30 16" width={30} height={16} aria-hidden><rect x={1} y={2} width={22} height={12} rx={6} /><path d="M23 5l6 3-6 3z" /></svg>
        </motion.div>
      </div>
    </div>
  );
}

// ---------- vessels ----------
function VesselArt({ id }: { id: ShapeId }) {
  return (
    <svg viewBox="0 0 64 40" width={64} height={40} className="vessel-art" aria-hidden>
      {id === 'cylinder' && <>
        <rect x={6} y={9} width={52} height={22} rx={11} className="hullp" />
        <line x1={6} y1={20} x2={58} y2={20} className="deck" />
        <rect x={2.5} y={15.5} width={3.5} height={9} rx={1} className="hatchp" /><rect x={58} y={15.5} width={3.5} height={9} rx={1} className="hatchp" />
        <path d="M6 36h52M6 34v4M58 34v4" className="dim" />
      </>}
      {id === 'dome' && <>
        <path d="M10 31a22 22 0 0 1 44 0z" className="hullp" />
        <line x1={4} y1={31} x2={60} y2={31} className="ground" />
        <line x1={14} y1={24} x2={50} y2={24} className="deck" />
        <rect x={6.5} y={24} width={3.5} height={7} rx={1} className="hatchp" /><rect x={54} y={24} width={3.5} height={7} rx={1} className="hatchp" />
        <path d="M10 36h44M10 34v4M54 34v4" className="dim" />
      </>}
      {id === 'mars' && <>
        <rect x={12} y={10} width={40} height={21} rx={2} className="hullp" />
        <path d="M4 31h56" className="ground" />
        <path d="M12 20h40" className="deck" />
        <rect x={8.5} y={14} width={3.5} height={8} rx={1} className="hatchp" /><rect x={52} y={22} width={3.5} height={8} rx={1} className="hatchp" />
        <path d="M12 36h40M12 34v4M52 34v4" className="dim" />
      </>}
    </svg>
  );
}

// ---------- manifest ----------
/** Pick a module up from the manifest; drop it on the deck to dock it. */
function startCarry(e: React.PointerEvent, type: (typeof ZONE_ORDER)[number]) {
  if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
  const sx = e.clientX, sy = e.clientY;
  let active = false;
  const st = useStore.getState();
  const move = (ev: PointerEvent) => {
    if (!active && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
    active = true;
    document.body.classList.add('carrying');
    st.setCarry({ type, x: ev.clientX, y: ev.clientY });
  };
  const up = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    document.body.classList.remove('carrying');
    useStore.getState().setCarry(null);
    if (!active) return;
    const svg = document.querySelector('svg.plan') as SVGSVGElement | null;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const c = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    useStore.getState().addZone(type, { x: Math.floor(c.x), y: Math.floor(c.y) });
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
}

function ManifestRow({ t }: { t: (typeof ZONE_ORDER)[number] }) {
  const { mission, zones } = useStore();
  const addZone = useStore((s) => s.addZone);
  const req = requirements(mission).find((r) => r.type === t)!;
  const placed = zones.filter((z) => z.type === t).reduce((s, z) => s + area(z), 0);
  const Icon = ZONE_ICON[t];
  const color = ZONES[t].color;
  const status = placed === 0 ? (req.required ? 'missing' : 'optional') : placed + 1e-6 < req.minArea ? 'short' : 'loaded';
  const label = status === 'missing' ? 'Missing' : status === 'optional' ? 'Optional' : status === 'short' ? `−${(req.minArea - placed).toFixed(1)} m²` : 'Loaded';
  const fill = req.minArea ? Math.min(1, placed / (req.minArea * 1.5)) : 0;
  const tick = 1 / 1.5;
  return (
    <div className={`mrow ${status}`} data-zone={t} onPointerDown={(e) => startCarry(e, t)} title={`${ZONES[t].label}: ${req.why}`} style={{ ['--z' as string]: color }}>
      <span className="mtile"><Icon size={20} color={color} /></span>
      <span className="mbody">
        <b className="mname">{ZONES[t].label}</b>
        <span className="mbar"><motion.i initial={false} animate={{ width: `${fill * 100}%` }} transition={{ duration: 0.5, ease: EASE }} /><em style={{ left: `${tick * 100}%` }} /></span>
        <span className="mfoot"><span className="mnums num">{placed.toFixed(1)} / {req.minArea.toFixed(1)} m²</span><span className={`mstat ${status}`}>{label}</span></span>
      </span>
      <button className="madd" aria-label={`Add ${ZONES[t].label}`} onClick={() => addZone(t)}><Plus size={16} /></button>
    </div>
  );
}

export default function Sidebar() {
  const { mission, zones, selected } = useStore();
  const setMission = useStore((s) => s.setMission);
  const removeZone = useStore((s) => s.removeZone);
  const rotate = useStore((s) => s.rotate);
  const sel = zones.find((z) => z.id === selected);
  const reqs = requirements(mission);
  const stop = [...STOPS].reverse().find((s) => mission.days >= s.d) ?? { name: 'Sortie' };
  const unlocked = reqs.filter((r) => r.required && (r.type === 'exercise' || r.type === 'medical'));
  const loaded = ZONE_ORDER.filter((t) => { const r = reqs.find((q) => q.type === t)!; const a = zones.filter((z) => z.type === t).reduce((s, z) => s + area(z), 0); return r.required ? a + 1e-6 >= r.minArea : true; }).length;
  const tgt = nhvTarget(mission.days);

  return (
    <aside className="side">
      <section className="sec">
        <h2>Mission brief</h2>

        <div className="field">
          <div className="flabel"><span>Crew</span><b className="num">{mission.crew} aboard</b></div>
          <div className="seats">{Array.from({ length: 8 }, (_, i) => <Seat key={i} i={i} on={i < mission.crew} onPick={() => setMission({ crew: i + 1 })} />)}</div>
        </div>

        <div className="field">
          <div className="flabel"><span>Duration</span><b className="num">{mission.days} days</b></div>
          <Timeline days={mission.days} onChange={(d) => setMission({ days: d })} />
          <div className="unlock">
            <span className="stage-name">{stop.name}</span>
            <span className="hint">needs {tgt.perCrew} m³ per crew</span>
            <AnimatePresence initial={false}>
              {unlocked.map((r) => {
                const I = ZONE_ICON[r.type];
                return (
                  <motion.span key={r.type} className="rule-chip" style={{ ['--z' as string]: ZONES[r.type].color }} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.25, ease: EASE }}>
                    <I size={13} color={ZONES[r.type].color} />{ZONES[r.type].short} required
                  </motion.span>
                );
              })}
            </AnimatePresence>
          </div>
        </div>

        <div className="field">
          <div className="flabel"><span>Vessel</span></div>
          <div className="vessels">
            {(Object.keys(HULLS) as ShapeId[]).map((id) => {
              const h = HULLS[id];
              const vol = hullArea(h) * h.height;
              const per = vol / mission.crew;
              return (
                <button key={id} className={`vessel ${mission.shape === id ? 'on' : ''}`}
                  onClick={() => { if (id !== mission.shape && (zones.length === 0 || window.confirm('Switching vessel clears the deck. Undo with Ctrl+Z.'))) setMission({ shape: id }); }}>
                  <VesselArt id={id} />
                  <span className="vtext">
                    <b>{h.name}</b>
                    <small>{h.short}</small>
                    <span className="vstat num"><span className={per >= tgt.perCrew ? 'ok' : 'low'}>{per.toFixed(0)} m³</span> per crew</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="flabel big"><h2 style={{ margin: 0 }}>Cargo manifest</h2><b className="num">{loaded}/7 loaded</b></div>
        <div className="manifest">{ZONE_ORDER.map((t) => <ManifestRow key={t} t={t} />)}</div>
        <p className="hint" style={{ margin: '10px 0 0' }}>Drag a module onto the deck, or press + to let Airlock find it a berth.</p>
      </section>

      {sel && (
        <section className="sec">
          <h2>{ZONES[sel.type].label}</h2>
          <div className="insp-grid">
            <div>Size<b className="num">{(sel.w * CELL_M).toFixed(1)} × {(sel.h * CELL_M).toFixed(1)} m</b></div>
            <div>Floor area<b className="num">{area(sel).toFixed(1)} m²</b></div>
            <div>Volume<b className="num">{(area(sel) * HULLS[mission.shape].height).toFixed(1)} m³</b></div>
            <div>Emits<b className="num">{ZONES[sel.type].noise} dBA</b></div>
          </div>
          <div className="row">
            <button className="btn sm" onClick={() => rotate(sel.id)}><RotateCw size={13} />Rotate <span className="hint">R</span></button>
            <button className="btn sm danger" onClick={() => removeZone(sel.id)}><Trash2 size={13} />Delete</button>
          </div>
        </section>
      )}
    </aside>
  );
}
