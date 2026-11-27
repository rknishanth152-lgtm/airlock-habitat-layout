import { ChevronRight, Wand2 } from 'lucide-react';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckGlyph, RuleBadge } from './icons';
import { Vignette } from './vignettes';
import { CATEGORIES, evaluate, score } from './model';
import { useStore } from './store';

export function scoreColor(v: number) { return v >= 80 ? 'var(--pass)' : v >= 55 ? 'var(--warn)' : 'var(--fail)'; }
function grade(v: number): [string, string] {
  if (v >= 90) return ['Mission ready', 'Meets every rule for this crew and duration.'];
  if (v >= 75) return ['Minor issues', 'Usable layout with a few items to tidy up.'];
  if (v >= 55) return ['Needs work', 'Crew health or safety rules are not met.'];
  return ['Not flight-worthy', 'Critical failures in safety or habitability.'];
}

const EASE = [0.16, 1, 0.3, 1] as const;

/** Score dial: an arc that sweeps to the value while the number counts. */
function ScoreDial({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => String(Math.round(v)));
  const prev = useRef(value);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    const c = animate(mv, value, { duration: reduce ? 0 : 0.9, ease: EASE });
    if (value > prev.current) setBump((b) => b + 1);
    prev.current = value;
    return () => c.stop();
  }, [value, mv, reduce]);
  const R = 34, C = 2 * Math.PI * R;
  const col = scoreColor(value);
  return (
    <div className="dial">
      <svg width={84} height={84} viewBox="0 0 84 84" aria-hidden>
        <circle cx={42} cy={42} r={R} fill="none" stroke="var(--line)" strokeWidth={5} />
        <motion.circle cx={42} cy={42} r={R} fill="none" stroke={col} strokeWidth={5} strokeLinecap="round"
          strokeDasharray={C} transform="rotate(-90 42 42)"
          initial={false} animate={{ strokeDashoffset: C * (1 - value / 100), stroke: col }} transition={{ duration: reduce ? 0 : 0.9, ease: EASE }} />
        {bump > 0 && !reduce && (
          <motion.circle key={bump} cx={42} cy={42} r={R} fill="none" stroke={col} strokeWidth={2}
            initial={{ opacity: 0.7, scale: 1 }} animate={{ opacity: 0, scale: 1.22 }} transition={{ duration: 0.8, ease: EASE }} style={{ transformOrigin: '42px 42px' }} />
        )}
      </svg>
      <motion.span className="dial-num num" style={{ color: col }}>{text}</motion.span>
    </div>
  );
}

export default function Rail() {
  const { mission, zones } = useStore();
  const fix = useStore((s) => s.fix);
  const select = useStore((s) => s.select);
  const optimiseAll = useStore((s) => s.optimiseAll);
  const reduce = useReducedMotion();
  const checks = useMemo(() => evaluate(mission, zones), [mission, zones]);
  const sc = useMemo(() => score(checks, zones), [checks, zones]);
  const issues = checks.filter((c) => c.level !== 'pass').sort((a, b) => (a.level === b.level ? 0 : a.level === 'fail' ? -1 : 1));
  const passed = checks.filter((c) => c.level === 'pass');
  const [g, gd] = grade(sc.total);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <aside className="rail">
      <section className="sec">
        <div className="score-head">
          <ScoreDial value={sc.total} />
          <div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={g} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
                <div className="grade" style={{ color: scoreColor(sc.total) }}>{g}</div>
                <p>{gd}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        <div className="bars">
          {CATEGORIES.map((c) => (
            <div className="bar" key={c.id}>
              <span>{c.label}</span>
              <div className="track"><div className="fill" style={{ width: `${sc.cats[c.id]}%`, background: scoreColor(sc.cats[c.id]) }} /></div>
              <span className="v num">{sc.cats[c.id]}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="sec">
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>{issues.length ? `${issues.length} issue${issues.length > 1 ? 's' : ''} to fix` : 'No open issues'}</h2>
          <span className="spacer" />
          {issues.length > 0 && <button className="btn sm" onClick={optimiseAll}><Wand2 size={13} />Auto-fix all</button>}
        </div>
        <motion.div className="issues" layout={!reduce}>
          <AnimatePresence initial={false} mode="popLayout">
            {issues.map((c, i) => (
              <motion.div key={c.id} layout={!reduce} className={`issue ${c.level}`} onClick={() => c.zoneIds?.[0] && select(c.zoneIds[0])}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.28, delay: Math.min(i, 6) * 0.03, ease: EASE } }}
                exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}>
                <Vignette check={c} zones={zones} />
                <div>
                  <h4>{c.title}</h4>
                  <p>{c.detail}</p>
                  <AnimatePresence>
                    {open === c.id && c.source && (
                      <motion.div className="src" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
                        Basis: {c.source}
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <div className="acts">
                    {c.fix && <button className="btn sm" onClick={(e) => { e.stopPropagation(); fix(c.fix!); }}>{c.fix.label}</button>}
                    {c.source && <button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); setOpen(open === c.id ? null : c.id); }}>{open === c.id ? 'Hide basis' : 'Why this rule'}</button>}
                    <span className="spacer" />
                    <span className="cat-tag">{CATEGORIES.find((k) => k.id === c.cat)?.label}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {issues.length === 0 && zones.length > 0 && (
            <motion.div className="all-clear" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: EASE }}>
              <span className="rule-badge pass" style={{ width: 34, height: 34, ['--c' as string]: 'var(--pass)' }}><CheckGlyph size={20} color="var(--pass)" draw /></span>
              <div><b>Every rule passes.</b><p>Now run a stress test below to see how the layout holds up when a zone catches fire or a hatch jams.</p></div>
            </motion.div>
          )}
        </motion.div>
      </section>

      {passed.length > 0 && (
        <section className="sec">
          <details className="passed">
            <summary><ChevronRight size={14} />{passed.length} checks passed</summary>
            <ul>{passed.map((c) => <li key={c.id}><RuleBadge cat={c.cat} level="pass" size={20} /><span>{c.title}</span></li>)}</ul>
          </details>
        </section>
      )}

      <section className="sec rules-note">
        <b>Rules for {mission.crew} crew · {mission.days} days.</b> Volume uses the NASA HRP 25 m³/person minimum for exploration missions, scaled down for shorter stays. Medical becomes mandatory past 30 days and exercise past 14. Noise is checked against an approximation of NC-30 for sleep. Crews above 4 work staggered shifts.
      </section>
    </aside>
  );
}
