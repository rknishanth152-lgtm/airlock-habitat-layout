import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { ArrowRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { MissionPatch, Wordmark } from './brand';
import { ZONES, type ZoneType } from './model';
import { ZoneGlyph } from './Plan';
import { PRESETS, useStore } from './store';

gsap.registerPlugin(useGSAP, DrawSVGPlugin, MotionPathPlugin);

type Box = { type: ZoneType; x: number; y: number; w: number; h: number };
const ZS: Box[] = [
  { type: 'sleep', x: 6, y: 3.5, w: 9, h: 4 },
  { type: 'hygiene', x: 2.6, y: 6.5, w: 3, h: 3 },
  { type: 'food', x: 2.2, y: 10.5, w: 4.4, h: 5 },
  { type: 'storage', x: 17, y: 4.5, w: 3, h: 6 },
  { type: 'medical', x: 14, y: 8.5, w: 3, h: 3 },
  { type: 'work', x: 14, y: 15, w: 5.5, h: 3.2 },
];
const GYM = { x: 7, y: 7.6, w: 5, h: 3 };
const GYM_FIXED = { dx: 1, dy: 9.6 };
const RUNS = [
  'M10.5 5.5 L10.5 13 L23.4 13',
  'M16.7 16.6 L16.7 13 L23.4 13',
  'M10.5 19.2 L10.5 13 L23.4 13',
  'M15.5 10 L15.5 13 L23.4 13',
];

const CHAPTERS = [
  { id: 'build', title: 'Build', line: 'A crew of four. 180 days. A 12-metre dome on the Moon.', tone: 'neutral' },
  { id: 'conflict', title: 'Conflict', line: 'The gym lands against the crew quarters. 46 dBA at the pillow, where the limit is 40.', tone: 'fail' },
  { id: 'fix', title: 'Fix', line: 'One click moves the gym 4 m away. Score climbs from 45 to 96.', tone: 'pass' },
  { id: 'fire', title: 'Fire', line: 'Fire breaks out in the galley. Smoke takes the west corridor.', tone: 'warn' },
  { id: 'escape', title: 'Escape', line: 'All four crew reach the east airlock in 10.6 s. Nobody is trapped.', tone: 'pass' },
] as const;

/** Astronaut glyph facing +x, ~1.2 units long. */
function Astronaut({ cls }: { cls: string }) {
  return (
    <g className={cls}>
      <ellipse cx={-0.15} cy={0} rx={0.55} ry={0.42} fill="#ededea" />
      <rect x={-0.75} y={-0.32} width={0.32} height={0.64} rx={0.1} fill="#a9a9ae" />
      <circle cx={0.42} cy={0} r={0.36} fill="#ededea" stroke="#0c0c0d" strokeWidth={0.06} />
      <path d="M0.5 -0.2 A0.24 0.24 0 0 1 0.5 0.2" fill="none" stroke="#e9a23b" strokeWidth={0.16} strokeLinecap="round" />
    </g>
  );
}

function Film() {
  const root = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [chapter, setChapter] = useState(0);
  const [prog, setProg] = useState(0);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add({ reduce: '(prefers-reduced-motion: reduce)', ok: '(prefers-reduced-motion: no-preference)' }, (ctx) => {
      const reduce = !!ctx.conditions?.reduce;
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.4, defaults: { ease: 'power3.out' } });
      tlRef.current = tl;
      const score = { v: 0 };
      const scoreEl = root.current!.querySelector('.f-score b')!;
      const setScore = () => { scoreEl.textContent = score.v ? String(Math.round(score.v)) : '—'; (scoreEl as HTMLElement).style.color = score.v === 0 ? '' : score.v < 55 ? 'var(--fail)' : 'var(--pass)'; };

      // reset state each loop
      tl.set('.f-zone, .f-gym', { opacity: 0, scale: 0.6, transformOrigin: '50% 50%' })
        .set('.f-gym', { x: 0, y: 0 })
        .set('.f-hull', { drawSVG: '0%' })
        .set('.f-callout, .f-waves, .f-fire, .f-smoke circle, .f-run, .f-crew, .f-out, .f-hatch-ping', { opacity: 0 })
        .set('.f-run', { drawSVG: '0%' })
        .set('.f-gym-rect', { stroke: ZONES.exercise.color, strokeDasharray: 'none' })
        .call(() => { score.v = 0; setScore(); });

      tl.addLabel('build')
        .to('.f-hull', { drawSVG: '100%', duration: 1.3, ease: 'power2.inOut' })
        .to('.f-hatch', { opacity: 1, duration: 0.3, stagger: 0.15 }, '<0.8')
        .to('.f-zone', { opacity: 1, scale: 1, duration: 0.55, stagger: 0.14, ease: 'back.out(1.6)' }, '-=0.1')
        .to({}, { duration: 0.5 });

      tl.addLabel('conflict')
        .to('.f-gym', { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' })
        .set('.f-gym-rect', { stroke: 'var(--fail)', strokeDasharray: '0.35 0.2' })
        .to(score, { v: 45, duration: 0.8, onUpdate: setScore }, '<')
        .to('.f-waves', { opacity: 1, duration: 0.2 }, '<0.2')
        .fromTo('.f-wave', { opacity: 0, y: 0.8 }, { opacity: 1, y: -0.4, duration: 0.6, stagger: { each: 0.2, repeat: 3, yoyo: true } }, '<')
        .to('.f-callout-noise', { opacity: 1, duration: 0.3 }, '<0.3')
        .fromTo('.f-callout-noise .lead', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.4 }, '<')
        .to({}, { duration: 1.2 });

      tl.addLabel('fix')
        .to('.f-waves, .f-callout-noise', { opacity: 0, duration: 0.25 })
        .set('.f-gym-rect', { stroke: ZONES.exercise.color, strokeDasharray: 'none' })
        .to('.f-gym', { x: GYM_FIXED.dx, y: GYM_FIXED.dy, duration: 1.1, ease: 'power3.inOut' })
        .to(score, { v: 96, duration: 1, onUpdate: setScore }, '<0.3')
        .to('.f-callout-fix', { opacity: 1, duration: 0.3 }, '<0.5')
        .fromTo('.f-callout-fix .lead', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.4 }, '<')
        .to({}, { duration: 1 });

      tl.addLabel('fire')
        .to('.f-callout-fix', { opacity: 0, duration: 0.2 })
        .to('.f-fire', { opacity: 1, duration: 0.4 })
        .fromTo('.f-fire', { scale: 0.3, transformOrigin: '50% 100%' }, { scale: 1, duration: 0.8, ease: 'back.out(2)' }, '<')
        .to('.f-smoke circle', { opacity: 0.75, scale: 1.2, transformOrigin: '50% 50%', duration: 1.2, stagger: 0.12, ease: 'sine.out' }, '<0.3')
        .to('.f-callout-fire', { opacity: 1, duration: 0.3 }, '<0.2')
        .fromTo('.f-callout-fire .lead', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.4 }, '<')
        .to({}, { duration: 0.6 });

      tl.addLabel('escape')
        .to('.f-callout-fire', { opacity: 0, duration: 0.2 })
        .to('.f-run', { opacity: 1, duration: 0.2 })
        .to('.f-crew', { opacity: 1, duration: 0.2 }, '<');
      RUNS.forEach((_, i) => {
        tl.to(`.f-run-${i}`, { drawSVG: '100%', duration: 2.4, ease: 'none' }, `escape+=${0.2 + i * 0.18}`)
          .to(`.f-crew-${i}`, { motionPath: { path: `.f-run-${i}`, align: `.f-run-${i}`, alignOrigin: [0.5, 0.5], autoRotate: true }, duration: 2.4, ease: 'power1.inOut' }, `escape+=${0.2 + i * 0.18}`)
          .to(`.f-crew-${i} ellipse, .f-crew-${i} circle`, { fill: '#46a758', duration: 0.2 }, '>-0.05');
      });
      tl.to('.f-hatch-ping', { opacity: 1, duration: 0.1 }, '>-0.4')
        .fromTo('.f-hatch-ping', { scale: 0.4, transformOrigin: '50% 50%' }, { scale: 2.2, opacity: 0, duration: 0.9, repeat: 1 }, '<')
        .to('.f-out', { opacity: 1, duration: 0.3 }, '<')
        .to({}, { duration: 1.6 })
        .addLabel('end');

      const labels = CHAPTERS.map((c) => tl.labels[c.id]);
      tl.eventCallback('onUpdate', () => {
        const t = tl.time();
        let idx = 0;
        labels.forEach((l, i) => { if (t >= l) idx = i; });
        const s = labels[idx], e = labels[idx + 1] ?? tl.labels.end;
        setChapter((c) => (c === idx ? c : idx));
        setProg(Math.min(1, (t - s) / (e - s)));
      });
      if (reduce) { tl.pause(); tl.seek('end'); }
      return () => tl.kill();
    });
  }, { scope: root });

  const jump = (i: number) => { const tl = tlRef.current; if (!tl) return; tl.play(CHAPTERS[i].id); };
  const ch = CHAPTERS[chapter];
  const toneColor = ch.tone === 'fail' ? 'var(--fail)' : ch.tone === 'warn' ? 'var(--warn)' : ch.tone === 'pass' ? 'var(--pass)' : 'var(--text-2)';

  return (
    <div className="film" ref={root}>
      <div className="f-score"><span>Habitat score</span><b className="num">—</b></div>
      <svg viewBox="-6 -2 36 28" className="film-svg" aria-label="Story: build a habitat, catch a noise problem, fix it, survive a fire">
        <defs>
          <clipPath id="fhull"><circle cx={12} cy={12} r={12} /></clipPath>
          <pattern id="fgrid" width={1} height={1} patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#1c1c1f" strokeWidth={0.03} /></pattern>
          <filter id="ffire" x="-60%" y="-60%" width="220%" height="220%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9 0.45" numOctaves={2} seed={4} result="n">
              <animate attributeName="seed" values="1;2;3;4;5;6;7;8" dur="0.7s" repeatCount="indefinite" calcMode="discrete" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="n" scale={0.9} xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation={0.04} />
          </filter>
          <filter id="fsmoke" x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves={3} seed={2} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={1.6} xChannelSelector="R" yChannelSelector="G" result="d" />
            <feGaussianBlur in="d" stdDeviation={0.45} />
          </filter>
          <linearGradient id="fflame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff5a36" /><stop offset="0.6" stopColor="#ff9a3c" /><stop offset="1" stopColor="#ffd36b" /></linearGradient>
          <radialGradient id="fglow2"><stop offset="0" stopColor="#ff7a45" stopOpacity={0.5} /><stop offset="1" stopColor="#ff7a45" stopOpacity={0} /></radialGradient>
        </defs>

        <circle cx={12} cy={12} r={12} fill="#121213" />
        <rect x={0} y={0} width={24} height={24} fill="url(#fgrid)" clipPath="url(#fhull)" />
        <path className="f-hull" d="M12 0 A12 12 0 1 1 11.99 0" fill="none" stroke="#7d7d83" strokeWidth={0.14} />
        <line className="f-hatch" x1={0.1} x2={0.1} y1={10} y2={13} stroke="#46a758" strokeWidth={0.42} strokeLinecap="round" opacity={0} />
        <line className="f-hatch" x1={23.9} x2={23.9} y1={11.5} y2={14.5} stroke="#46a758" strokeWidth={0.42} strokeLinecap="round" opacity={0} />
        <text x={-0.7} y={11.75} fontSize={0.6} textAnchor="end" className="f-lbl f-hl f-hatch" opacity={0}>West airlock</text>
        <text x={24.7} y={13.25} fontSize={0.6} className="f-lbl f-hl f-hatch" opacity={0}>East airlock</text>
        <circle className="f-hatch-ping" cx={23.9} cy={13} r={1.2} fill="none" stroke="#46a758" strokeWidth={0.12} />

        {/* smoke under zones */}
        <g className="f-smoke" clipPath="url(#fhull)" filter="url(#fsmoke)">
          {[[4.4, 12.6, 2.4], [3.2, 9, 2], [5.6, 16, 1.8], [1.6, 12.6, 1.6], [7.6, 13.2, 1.5], [2.6, 15.6, 1.4]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#6b6b70" />)}
        </g>

        {ZS.map((z) => (
          <g key={z.type} className="f-zone">
            <rect x={z.x + 0.06} y={z.y + 0.06} width={z.w - 0.12} height={z.h - 0.12} rx={0.2} fill={ZONES[z.type].color} fillOpacity={0.2} stroke={ZONES[z.type].color} strokeWidth={0.08} />
            <ZoneGlyph type={z.type} x={z.x + 0.35} y={z.y + 0.3} s={0.95} color={ZONES[z.type].color} />
            {z.w >= 4 && <text x={z.x + 1.5} y={z.y + 1.05} fontSize={0.62} fill="#ededea" className="f-lbl">{ZONES[z.type].short}</text>}
          </g>
        ))}
        <g className="f-gym">
          <rect className="f-gym-rect" x={GYM.x + 0.06} y={GYM.y + 0.06} width={GYM.w - 0.12} height={GYM.h - 0.12} rx={0.2} fill={ZONES.exercise.color} fillOpacity={0.22} stroke={ZONES.exercise.color} strokeWidth={0.09} />
          <ZoneGlyph type="exercise" x={GYM.x + 0.35} y={GYM.y + 0.3} s={0.95} color={ZONES.exercise.color} />
          <text x={GYM.x + 1.5} y={GYM.y + 1.05} fontSize={0.62} fill="#ededea" className="f-lbl">Gym</text>
        </g>

        <g className="f-waves">
          {[0, 1, 2].map((k) => <path key={k} className="f-wave" d={`M${8.2 - k * 0.9} ${7.4 - k * 0.55} q${1.3 + k * 0.9} ${-1.1 - k * 0.3} ${2.6 + k * 1.8} 0`} fill="none" stroke="var(--fail)" strokeWidth={0.12} strokeLinecap="round" />)}
        </g>

        {/* fire */}
        <g className="f-fire">
          <circle cx={4.4} cy={13.2} r={3} fill="url(#fglow2)" />
          <g filter="url(#ffire)">
            <path d="M4.4 15.2c-1.5 0-2.4-1-2.4-2.3 0-1.4 1-2.1 1.4-3.5.7.5 1.1 1.2 1.1 1.9.3-.3.6-.8.6-1.3 1 .8 1.9 1.8 1.9 2.9 0 1.3-1 2.3-2.6 2.3z" fill="url(#fflame)" />
            <path d="M4.4 15.2c-.6 0-1-.4-1-1 0-.6.5-.9 1-1.5.5.6 1 .9 1 1.5 0 .6-.4 1-1 1z" fill="#fff1c2" />
          </g>
        </g>

        {/* escape */}
        {RUNS.map((d, i) => <path key={i} className={`f-run f-run-${i}`} d={d} fill="none" stroke="#46a758" strokeWidth={0.13} strokeLinecap="round" strokeDasharray="0" />)}
        {RUNS.map((_, i) => (
          <g key={i} className={`f-crew f-crew-${i}`}>
            <Astronaut cls="" />
          </g>
        ))}

        {/* callouts */}
        <g className="f-callout f-callout-noise">
          <path className="lead" d="M9 5.4 L5.4 1.2 L-5.4 1.2" fill="none" stroke="var(--fail)" strokeWidth={0.07} />
          <circle cx={9} cy={5.4} r={0.22} fill="var(--fail)" />
          <text x={-5.4} y={0.75} fontSize={0.66} fill="var(--fail)" className="f-mono">46 dBA at the pillow</text>
          <text x={-5.4} y={2.05} fontSize={0.52} fill="#a9a9ae" className="f-lbl">limit 40 dBA · NC-30</text>
        </g>
        <g className="f-callout f-callout-fix">
          <path className="lead" d="M8.6 19.4 L5.4 23 L-5.4 23" fill="none" stroke="var(--pass)" strokeWidth={0.07} />
          <circle cx={8.6} cy={19.4} r={0.22} fill="var(--pass)" />
          <text x={-5.4} y={22.55} fontSize={0.66} fill="var(--pass)" className="f-mono">Moved 4 m · 38 dBA</text>
          <text x={-5.4} y={23.85} fontSize={0.52} fill="#a9a9ae" className="f-lbl">quarters back under the limit</text>
        </g>
        <g className="f-callout f-callout-fire">
          <path className="lead" d="M3.2 15.2 L0.4 18.4 L-5.4 18.4" fill="none" stroke="var(--warn)" strokeWidth={0.07} />
          <circle cx={3.2} cy={15.2} r={0.22} fill="var(--warn)" />
          <text x={-5.4} y={17.95} fontSize={0.66} fill="var(--warn)" className="f-mono">Galley fire</text>
          <text x={-5.4} y={19.25} fontSize={0.52} fill="#a9a9ae" className="f-lbl">west exit cut off</text>
        </g>
        <g className="f-out">
          <rect x={18.4} y={19.4} width={7.8} height={2.6} rx={0.4} fill="#142218" stroke="var(--pass)" strokeWidth={0.07} />
          <text x={19} y={20.5} fontSize={0.66} fill="var(--pass)" className="f-mono">4 / 4 crew out</text>
          <text x={19} y={21.55} fontSize={0.52} fill="#a9a9ae" className="f-lbl">evacuated in 10.6 s</text>
        </g>
      </svg>

      <div className="chapters" role="tablist" aria-label="Story chapters">
        {CHAPTERS.map((c, i) => (
          <button key={c.id} role="tab" aria-selected={i === chapter} className={`chap ${i === chapter ? 'on' : ''} ${i < chapter ? 'past' : ''}`} onClick={() => jump(i)}>
            <span className="bar"><i style={{ width: i < chapter ? '100%' : i === chapter ? `${prog * 100}%` : '0%' }} /></span>
            <span className="num">{String(i + 1).padStart(2, '0')}</span> {c.title}
          </button>
        ))}
      </div>
      <p className="chap-line" style={{ ['--c' as string]: toneColor }} key={chapter}>{ch.line}</p>
    </div>
  );
}

const ROLES = ['Habitat architect', 'Mission planner', 'Reviewer'];

export default function Landing() {
  const beginEnter = useStore((s) => s.beginEnter);
  const [callsign, setCallsign] = useState(() => useStore.getState().callsign);
  const [role, setRole] = useState(() => useStore.getState().role || ROLES[0]);
  const [preset, setPreset] = useState(PRESETS[0].id);
  const page = useRef<HTMLDivElement>(null);
  const p = PRESETS.find((q) => q.id === preset)!;

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.7 } })
        .from('.hero .ln > .in', { yPercent: 105, duration: 0.9, stagger: 0.1, ease: 'power4.out' })
        .fromTo('.hero .dome path', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.7, ease: 'power2.inOut' }, '-=0.4')
        .to('.hero .w-live', { fontVariationSettings: "'wdth' 125", color: '#d9b45a', duration: 1.1, ease: 'power2.inOut' }, '-=0.2')
        .to('.hero .w-out', { fontVariationSettings: "'wdth' 72", color: '#6cc785', duration: 0.9, ease: 'power3.inOut' }, '-=0.5')
        .fromTo('.hero .route', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.7, ease: 'power2.out' }, '-=0.2')
        .fromTo('.hero .hatch-in', { scale: 0.4, opacity: 0, transformOrigin: '50% 50%' }, { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(2.4)' }, '-=0.35')
        .call(() => {
          gsap.timeline({ repeat: -1, repeatDelay: 2.6 })
            .fromTo('.hero .runner', { left: '0%', opacity: 0 }, { left: '100%', opacity: 1, duration: 1.3, ease: 'power2.in' })
            .to('.hero .runner', { opacity: 0, duration: 0.15 })
            .fromTo('.hero .hatch-in .ping', { scale: 0.6, opacity: 0.9, transformOrigin: '50% 50%' }, { scale: 1.9, opacity: 0, duration: 0.8, ease: 'power2.out' }, '<')
            .fromTo('.hero .hatch-in .door', { rotation: 0, svgOrigin: '12 12' }, { rotation: 90, duration: 0.35, yoyo: true, repeat: 1, ease: 'power2.inOut' }, '<');
        })
        .from('.lead', { y: 14, opacity: 0 }, 0.5)
        .from('.problem li', { x: -14, opacity: 0, stagger: 0.08 }, '-=0.4')
        .from('.brief', { y: 18, opacity: 0 }, '-=0.4')
        .from('.l-film', { opacity: 0, scale: 0.97 }, 0.15);
    });
  }, { scope: page });

  const go = (e: React.FormEvent) => { e.preventDefault(); beginEnter(callsign.trim() || 'Guest', role, preset); };

  return (
    <div className="landing" ref={page}>
      <header className="l-top">
        <Wordmark />
        <span className="hint">StarForge 2026 · Software track · SW-4 Habitat Layout Creator</span>
      </header>

      <main className="l-main">
        <section className="l-copy">
          <h1 className="hero" aria-label="Design a habitat your crew can live in, and get out of.">
            <span className="ln" aria-hidden><span className="in">Design a <span className="w-hab">habitat<svg className="dome" viewBox="0 0 40 24" aria-hidden><path d="M3 21a17 17 0 0 1 34 0" /><path d="M1 21h38" /><path d="M10 21v-4h4v4M26 21v-4h4v4" /></svg></span></span></span>
            <span className="ln" aria-hidden><span className="in">your crew can <span className="w-live">live in,</span></span></span>
            <span className="ln" aria-hidden><span className="in">and <span className="w-out">get out of.<svg className="route-svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden><path className="route" d="M0 5H100" /></svg><span className="runner" /></span><svg className="hatch-in" viewBox="0 0 24 24" aria-hidden><circle className="ping" cx={12} cy={12} r={10} /><circle cx={12} cy={12} r={10} className="ring" /><g className="door"><circle cx={12} cy={12} r={5.5} className="inner" /><path d="M12 6.5v11M6.5 12h11" className="cross" /></g></svg></span></span>
          </h1>
          <p className="lead">Every cubic metre in orbit costs money, and a cramped, noisy layout costs crew health. Airlock checks your floor plan against NASA habitability guidance as you build, then runs the emergencies a checklist misses.</p>

          <ul className="problem">
            <li><b className="num" style={{ color: 'var(--fail)' }}>25 m³</b><span>per person is NASA's minimum habitable volume for long missions</span></li>
            <li><b className="num" style={{ color: 'var(--warn)' }}>NC-30</b><span>is the recommended noise ceiling where the crew sleeps</span></li>
            <li><b className="num" style={{ color: 'var(--pass)' }}>2 exits</b><span>should be reachable from every zone when one is lost</span></li>
          </ul>

          <form className="brief" onSubmit={go}>
            <div className="brief-grid">
              <div className="brief-fields">
                <div className="field">
                  <label htmlFor="cs">Callsign</label>
                  <input id="cs" className="text-in" placeholder="e.g. Nova" value={callsign} onChange={(e) => setCallsign(e.target.value)} maxLength={16} autoComplete="off" />
                </div>
                <div className="field">
                  <label>Role</label>
                  <div className="seg">{ROLES.map((r) => <button type="button" key={r} className={role === r ? 'on' : ''} onClick={() => setRole(r)}>{(r.split(' ').pop() ?? '').replace(/^./, (ch) => ch.toUpperCase())}</button>)}</div>
                </div>
                <div className="field">
                  <label>Mission</label>
                  <div className="starts">
                    {PRESETS.map((q) => (
                      <button type="button" key={q.id} className={`start ${preset === q.id ? 'on' : ''}`} onClick={() => setPreset(q.id)}>
                        <b>{q.name.split(' · ')[0].replace('Lunar surface dome', 'Lunar dome').replace('Cylindrical module', 'Orbital module').replace('Mars surface habitat', 'Mars base')}</b>
                        <small>{q.mission.crew} crew · {q.mission.days} d</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="patch-wrap">
                <MissionPatch callsign={callsign} role={role} shape={p.mission.shape} crew={p.mission.crew} days={p.mission.days} />
                <span className="hint">Your mission patch</span>
              </div>
            </div>
            <div className="brief-go">
              <button className="btn primary lg" type="submit">Cycle the airlock <ArrowRight size={16} /></button>
              <span className="hint">No account needed. Layouts stay in this browser.</span>
            </div>
          </form>
        </section>

        <section className="l-film"><Film /></section>
      </main>
    </div>
  );
}
