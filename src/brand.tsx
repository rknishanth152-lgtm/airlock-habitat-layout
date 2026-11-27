// Airlock brand: the hatch mark, the personal mission patch, and the iris transition.
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { useRef } from 'react';
import type { ShapeId } from './model';

gsap.registerPlugin(useGSAP, DrawSVGPlugin);

const BLADES = 6;

/** Hatch mark: a round pressure door whose iris blades open to reveal the crew inside. */
export function AirlockMark({ size = 24, open = false, spin = true }: { size?: number; open?: boolean; spin?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const { contextSafe } = useGSAP({ scope: ref });
  const setOpen = contextSafe((o: boolean) => {
    gsap.to(ref.current!.querySelectorAll('.blade'), { attr: { transform: `rotate(${o ? 38 : 0})` }, duration: 0.55, ease: 'power3.inOut', stagger: 0.015 });
    gsap.to(ref.current!.querySelector('.core'), { scale: o ? 1 : 0.4, opacity: o ? 1 : 0, transformOrigin: '50% 50%', duration: 0.45, ease: 'back.out(2)' });
    if (spin) gsap.to(ref.current!.querySelector('.bolts'), { rotation: o ? 22.5 : 0, svgOrigin: '0 0', duration: 0.6, ease: 'power3.inOut' });
  });
  return (
    <svg ref={ref} width={size} height={size} viewBox="-12 -12 24 24" aria-hidden className="airlock-mark"
      onPointerEnter={() => !open && setOpen(true)} onPointerLeave={() => !open && setOpen(false)}>
      <defs><clipPath id={`am-clip-${size}`}><circle r={7.6} /></clipPath></defs>
      <circle r={10.6} fill="none" stroke="currentColor" strokeWidth={1.3} />
      <g className="bolts">{Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <circle key={i} cx={Math.cos(a) * 9.1} cy={Math.sin(a) * 9.1} r={0.7} fill="currentColor" />; })}</g>
      <circle r={7.6} fill="none" stroke="currentColor" strokeWidth={1} opacity={0.6} />
      <circle className="core" r={2.2} fill="#46a758" opacity={open ? 1 : 0} />
      <g clipPath={`url(#am-clip-${size})`}>
        {Array.from({ length: BLADES }, (_, i) => (
          <g key={i} transform={`rotate(${(i * 360) / BLADES})`}>
            <path className="blade" d="M0 0 L8 -1.2 L5.2 -8.4 Z" fill="currentColor" fillOpacity={0.16} stroke="currentColor" strokeWidth={0.7} strokeLinejoin="round" transform={open ? 'rotate(38)' : 'rotate(0)'} />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark"><AirlockMark size={26} /><span>Airlock</span></span>
  );
}

/** Personal mission patch, generated from the callsign, hull and crew. */
export function MissionPatch({ callsign, role, shape, crew, days, size = 148 }: { callsign: string; role: string; shape: ShapeId; crew: number; days: number; size?: number }) {
  const name = (callsign || 'Guest').toUpperCase().slice(0, 16);
  const id = `patch-${size}`;
  const crewDots = Array.from({ length: Math.min(crew, 8) }, (_, i) => {
    const span = Math.min(crew, 8) - 1;
    return -((span * 7) / 2) + i * 7;
  });
  return (
    <svg width={size} height={size} viewBox="-60 -60 120 120" className="patch" role="img" aria-label={`Mission patch for ${name}`}>
      <defs>
        <path id={`${id}-top`} d="M-42 0 A42 42 0 0 1 42 0" />
        <path id={`${id}-bot`} d="M-44 0 A44 44 0 0 0 44 0" />
        <clipPath id={`${id}-in`}><circle r={33} /></clipPath>
        <radialGradient id={`${id}-sky`} cx="50%" cy="30%"><stop offset="0" stopColor="#1b1b1e" /><stop offset="1" stopColor="#0c0c0d" /></radialGradient>
      </defs>
      <circle r={58} fill="#141415" />
      <circle r={56} fill="none" stroke="#ededea" strokeWidth={1.2} strokeDasharray="2.2 1.6" opacity={0.55} />
      <circle r={50} fill="none" stroke="#38383c" strokeWidth={12} />
      <circle r={33} fill={`url(#${id}-sky)`} stroke="#ededea" strokeWidth={1.4} />
      <text className="patch-txt" fontSize={9.5} letterSpacing={2.2} fill="#ededea"><textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">{name}</textPath></text>
      <text className="patch-txt" fontSize={7} letterSpacing={1.6} fill="#a9a9ae"><textPath href={`#${id}-bot`} startOffset="50%" textAnchor="middle" dominantBaseline="hanging">{`${role.split(' ').pop()?.toUpperCase()} · ${days} DAYS`}</textPath></text>
      <circle cx={-50} cy={0} r={1.6} fill="#e9a23b" /><circle cx={50} cy={0} r={1.6} fill="#e9a23b" />
      <g clipPath={`url(#${id}-in)`}>
        {[[-20, -18], [14, -22], [22, -6], [-8, -26], [-24, 2]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={0.7} fill="#cfcfd3" opacity={0.7} />)}
        <ellipse cx={0} cy={40} rx={46} ry={18} fill="#1e1e20" />
        <g transform="translate(0 10)" stroke="#ededea" strokeWidth={1.4} fill="#18181a">
          {shape === 'dome' && <path d="M-15 6 A15 15 0 0 1 15 6 Z" />}
          {shape === 'cylinder' && <rect x={-18} y={-6} width={36} height={12} rx={6} />}
          {shape === 'mars' && <rect x={-14} y={-10} width={28} height={16} rx={2} />}
        </g>
        <g transform="translate(0 -6)">{crewDots.map((x, i) => <circle key={i} cx={x} cy={0} r={2.1} fill="#46a758" />)}</g>
      </g>
    </svg>
  );
}

/** Airlock cycle: the hatch seals, the wheel turns while pressure equalises, then the door opens onto the deck. */
export function IrisOverlay({ onClosed, onDone }: { onClosed: () => void; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const root = ref.current!;
    const kpa = root.querySelector('.ac-kpa')!;
    const p = { v: 0 };
    const mm = gsap.matchMedia();
    mm.add({ ok: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
      const quick = !!ctx.conditions?.reduce;
      const tl = gsap.timeline({ onComplete: onDone, defaults: { ease: 'power3.inOut' } });
      tl.fromTo(root, { opacity: 0 }, { opacity: 1, duration: quick ? 0.01 : 0.3, ease: 'none' })
        .fromTo('.ac-ring', { drawSVG: '0%' }, { drawSVG: '100%', duration: quick ? 0.01 : 0.6, stagger: 0.08 }, '<0.1')
        .fromTo('.ac-bolt', { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: quick ? 0.01 : 0.3, stagger: 0.03, ease: 'back.out(3)' }, '-=0.3')
        .to('.ac-step-1', { opacity: 1, duration: 0.2 }, '<')
        .to('.ac-wheel', { rotation: 180, svgOrigin: '0 0', duration: quick ? 0.01 : 1.1 })
        .fromTo('.ac-gauge', { drawSVG: '0%' }, { drawSVG: '100%', duration: quick ? 0.01 : 1.1, ease: 'power2.inOut' }, '<')
        .to(p, { v: 101.3, duration: quick ? 0.01 : 1.1, ease: 'power2.inOut', onUpdate: () => { kpa.textContent = p.v.toFixed(1); } }, '<')
        .to('.ac-step-1', { opacity: 0, y: -8, duration: 0.25 })
        .fromTo('.ac-step-2', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3 }, '<0.12')
        .fromTo('.ac-tick', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.3 }, '<')
        .call(onClosed)
        .to('.ac-door', { scale: 5, opacity: 0, transformOrigin: '50% 50%', duration: quick ? 0.01 : 0.7, ease: 'power3.in' }, '+=0.25')
        .to('.ac-text', { opacity: 0, y: 10, duration: 0.25 }, '<')
        .to(root, { opacity: 0, duration: quick ? 0.01 : 0.35, ease: 'none' }, '-=0.3');
    });
  }, { scope: ref });

  const bolts = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  return (
    <div ref={ref} className="ac" aria-hidden>
      <svg className="ac-door" viewBox="-120 -120 240 240" width={300} height={300}>
        <circle r={104} className="ac-ring ac-outer" />
        <path className="ac-gauge" d="M-104 0A104 104 0 1 1 104 0A104 104 0 1 1-104 0" transform="rotate(90)" />
        <circle r={86} className="ac-ring" />
        <circle r={86} className="ac-face" />
        {bolts.map((a, i) => <circle key={i} className="ac-bolt" cx={Math.cos(a) * 95} cy={Math.sin(a) * 95} r={3} />)}
        <g className="ac-wheel">
          <circle r={34} className="ac-ring" />
          <circle r={8} className="ac-hub" />
          {[0, 60, 120].map((r) => <path key={r} transform={`rotate(${r})`} d="M-34 0H34" className="ac-spoke" />)}
          {[0, 60, 120, 180, 240, 300].map((r) => <circle key={r} transform={`rotate(${r}) translate(34 0)`} r={4.5} className="ac-knob" />)}
        </g>
        <text y={64} textAnchor="middle" className="ac-kpa-l"><tspan className="ac-kpa">0.0</tspan> kPa</text>
      </svg>
      <div className="ac-text">
        <span className="ac-step ac-step-1">Sealing outer hatch, equalising pressure</span>
        <span className="ac-step ac-step-2">
          <svg width={16} height={16} viewBox="0 0 24 24"><path className="ac-tick" d="m5 12.5 4.2 4.2L19 7" /></svg>
          Pressure matched. Opening inner hatch
        </span>
      </div>
    </div>
  );
}
