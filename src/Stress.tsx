import { Play, Square } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { FlameIcon, JamIcon, ZONE_ICON } from './icons';
import { HULLS, ZONES } from './model';
import { schedule } from './sim';
import { useStore } from './store';

const EASE = [0.16, 1, 0.3, 1] as const;

function Suit({ trapped }: { trapped: boolean }) {
  return (
    <svg width={18} height={20} viewBox="0 0 24 28" aria-hidden className={`suit-ic ${trapped ? 't' : ''}`}>
      <circle cx={12} cy={8} r={6.2} className="helm" /><path d="M8.2 7.2a4 4 0 0 1 7.6 0" className="visor" />
      <path d="M3.5 27c.6-6.6 3.8-10 8.5-10s7.9 3.4 8.5 10z" className="body" />
    </svg>
  );
}

export default function Stress() {
  const { mission, zones, drill, hour } = useStore();
  const startDrill = useStore((s) => s.startDrill);
  const stopDrill = useStore((s) => s.stopDrill);
  const setHour = useStore((s) => s.setHour);
  const [tab, setTab] = useState<'drill' | 'noise'>('drill');
  const hull = HULLS[mission.shape];
  const rooms = zones.filter((z) => z.type !== 'storage');
  const [kind, setKind] = useState<'fire' | 'hatch'>('fire');
  const [target, setTarget] = useState<string>('');
  const fireTarget = rooms.find((z) => z.id === target) ?? rooms.find((z) => z.type === 'food') ?? rooms[0];
  const hatchTarget = Number.isInteger(Number(target)) && target !== '' && Number(target) < hull.hatches.length ? Number(target) : 0;

  const run = () => {
    if (kind === 'hatch') startDrill({ kind: 'hatch', hatch: hatchTarget });
    else if (fireTarget) startDrill({ kind: 'fire', zoneId: fireTarget.id });
  };

  const sched = useMemo(() => (tab === 'noise' ? schedule(mission, zones) : []), [tab, mission, zones]);
  const disrupted = sched.filter((s) => s.disrupted).length;
  const sleepHours = sched.filter((s) => s.sleeping).length;
  const peak = sched.reduce((m, s) => Math.max(m, s.level), 0);
  const maxT = drill ? Math.max(1, ...drill.agents.map((a) => a.time)) : 1;

  return (
    <section className="stress">
      <div className="stress-head">
        <h3>Stress test</h3>
        <button className={`tab ${tab === 'drill' ? 'on' : ''}`} onClick={() => { setTab('drill'); setHour(null); }}>Emergency drill</button>
        <button className={`tab ${tab === 'noise' ? 'on' : ''}`} onClick={() => { setTab('noise'); stopDrill(); }}>24-hour noise</button>
      </div>

      {tab === 'drill' && (
        <div className="drill">
          <div className="incident">
            <div className="inc-kinds" role="radiogroup" aria-label="Incident">
              <button role="radio" aria-checked={kind === 'fire'} className={`inc ${kind === 'fire' ? 'on' : ''}`} onClick={() => { setKind('fire'); setTarget(''); stopDrill(); }}>
                <span className="inc-ic fire"><FlameIcon size={20} /></span>
                <span><b>Fire</b><small>Heat and smoke seal 1.5 m around a room</small></span>
              </button>
              <button role="radio" aria-checked={kind === 'hatch'} className={`inc ${kind === 'hatch' ? 'on' : ''}`} onClick={() => { setKind('hatch'); setTarget(''); stopDrill(); }}>
                <span className="inc-ic jam"><JamIcon size={20} /></span>
                <span><b>Jammed hatch</b><small>One exit is lost; crew use the other</small></span>
              </button>
            </div>
            <div className="inc-where">
              <span className="inc-label">{kind === 'fire' ? 'Where does it start?' : 'Which hatch jams?'}</span>
              <div className="targets">
                {kind === 'fire'
                  ? rooms.map((z) => {
                    const I = ZONE_ICON[z.type];
                    const on = fireTarget?.id === z.id;
                    return <button key={z.id} className={`tgt ${on ? 'on' : ''}`} style={{ ['--z' as string]: ZONES[z.type].color }} onClick={() => { setTarget(z.id); stopDrill(); }}><I size={15} color={ZONES[z.type].color} />{ZONES[z.type].short}</button>;
                  })
                  : hull.hatches.map((h, i) => <button key={i} className={`tgt ${hatchTarget === i ? 'on' : ''}`} onClick={() => { setTarget(String(i)); stopDrill(); }}><JamIcon size={15} />{h.label}</button>)}
                {kind === 'fire' && rooms.length === 0 && <span className="hint">Place a room first.</span>}
              </div>
            </div>
            <div className="inc-go">
              {drill
                ? <button className="btn" onClick={stopDrill}><Square size={13} />Stop drill</button>
                : <button className="btn primary" onClick={run} disabled={kind === 'fire' && !fireTarget}><Play size={13} />Sound the alarm</button>}
            </div>
          </div>

          <div className="board">
            {drill ? (
              <motion.div key={drill.label} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="board-in">
                <div className={`verdict ${drill.trapped ? 'bad' : 'ok'}`}>
                  <b className="num">{drill.agents.length - drill.trapped}/{drill.agents.length}</b>
                  <span>{drill.trapped ? `out · ${drill.trapped} trapped` : `out in ${drill.evacTime.toFixed(1)} s`}</span>
                </div>
                <ol className="roster">
                  {drill.agents.map((a, i) => (
                    <motion.li key={a.id} className={a.trapped ? 't' : ''} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.06, ease: EASE }}>
                      <Suit trapped={a.trapped} />
                      <span className="num r-name">{a.name}</span>
                      <span className="r-route">{ZONES[a.zone.type].short} → {a.trapped ? 'trapped' : (a.hatch ?? '').replace(' airlock', '').replace('Airlock ', '')}</span>
                      <span className="r-bar"><motion.i initial={{ width: 0 }} animate={{ width: a.trapped ? '100%' : `${(a.time / maxT) * 100}%` }} transition={{ duration: 0.8, delay: 0.2 + i * 0.06, ease: EASE }} /></span>
                      <span className="num r-t">{a.trapped ? 'SOS' : `${a.time.toFixed(1)} s`}</span>
                    </motion.li>
                  ))}
                </ol>
              </motion.div>
            ) : (
              <p className="board-empty">A checklist says whether a layout fits. A drill shows whether the crew gets out. Pick an incident and sound the alarm; the crew leave their posts and run for the nearest usable hatch.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'noise' && (
        <div className="stress-body">
          <div className="timeline">
            <div className="tl-sum">
              <span><b className="num">{disrupted} h</b> of {sleepHours} h sleep above {ZONES.sleep.tolerance} dBA</span>
              <span>Peak in quarters <b className="num">{peak.toFixed(0)} dBA</b></span>
              <span>{mission.crew > 4 ? 'Two shifts, 6 h apart' : 'Single shift'}</span>
              <span className="spacer" />
              <span className="key"><i style={{ background: '#2b2a40' }} />asleep</span>
              <span className="key"><i style={{ background: '#3a1d1f' }} />disturbed</span>
              <span className="key"><i style={{ background: ZONES.exercise.color, height: 3 }} />exercise</span>
            </div>
            <div className="hours">
              {sched.map((s) => (
                <button key={s.hour} className={`hr ${s.disrupted ? 'bad' : s.sleeping ? 'sl' : ''} ${hour === s.hour ? 'on' : ''}`}
                  title={`${String(s.hour).padStart(2, '0')}:00 · ${[...s.active].filter((a) => a !== 'storage').map((a) => ZONES[a].short).join(', ') || 'quiet'}${s.sleeping ? ` · quarters ${s.level.toFixed(0)} dBA` : ''}`}
                  onClick={() => setHour(hour === s.hour ? null : s.hour)}>
                  {s.active.has('exercise') && <i />}
                </button>
              ))}
            </div>
            <div className="hours-axis num">{sched.map((s) => <span key={s.hour}>{s.hour % 3 === 0 ? String(s.hour).padStart(2, '0') : ''}</span>)}</div>
          </div>
        </div>
      )}
    </section>
  );
}
