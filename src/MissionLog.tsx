import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { useRef } from 'react';
import { useStore } from './store';

gsap.registerPlugin(useGSAP, ScrambleTextPlugin);

/** Flight-controller narration: each event in the session is radioed in as one line. */
export default function MissionLog() {
  const log = useStore((s) => s.log);
  const last = log[log.length - 1];
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!last || !ref.current) return;
    const el = ref.current.querySelector('.log-text');
    gsap.matchMedia().add({ ok: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
      if (ctx.conditions?.reduce) { el!.textContent = last.text; return; }
      gsap.fromTo(el, { scrambleText: { text: '', chars: '' } }, { duration: Math.min(1.6, 0.4 + last.text.length * 0.012), scrambleText: { text: last.text, chars: '01·—/', revealDelay: 0.1, speed: 0.6 }, ease: 'none' });
      gsap.fromTo('.log-dot', { scale: 2.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'power3.out', transformOrigin: '50% 50%' });
    });
  }, { dependencies: [last?.id], scope: ref });

  const color = !last ? 'var(--text-3)' : last.tone === 'fail' ? 'var(--fail)' : last.tone === 'warn' ? 'var(--warn)' : last.tone === 'pass' ? 'var(--pass)' : 'var(--text-2)';
  return (
    <div className="mission-log" ref={ref} aria-live="polite">
      <span className="log-tag">CAPCOM</span>
      <span className="log-dot" style={{ background: color }} />
      <span className="log-text">{last?.text ?? 'Standing by.'}</span>
      <span className="spacer" />
      <span className="log-count num">{log.length ? `${String(log.length).padStart(2, '0')} msgs` : ''}</span>
    </div>
  );
}
