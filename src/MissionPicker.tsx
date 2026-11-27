import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { evaluate, HULLS } from './model';
import { MiniPlan } from './Plan';
import { PRESETS, useStore } from './store';

const STORY: Record<string, string> = {
  lunar: 'Draft from the surface team. Something is wrong with it.',
  gateway: 'A tidy short-stay module. Passes every check, but run a fire drill.',
  mars: 'Empty hull, six crew, two and a half years. Build from scratch.',
};

export default function MissionPicker() {
  const [open, setOpen] = useState(false);
  const load = useStore((s) => s.loadPreset);
  const say = useStore((s) => s.say);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', close); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', esc); };
  }, []);

  return (
    <div className="mpick" ref={ref}>
      <button className="btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>Missions <ChevronDown size={14} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} /></button>
      <AnimatePresence>
        {open && (
          <motion.div className="mpick-pop" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
            {PRESETS.map((p, i) => {
              const issues = evaluate(p.mission, p.zones).filter((c) => c.level !== 'pass').length;
              return (
                <motion.button key={p.id} className="mcard" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                  onClick={() => { load(p.id); setOpen(false); say(`Mission loaded: ${p.name.split(' · ')[0]}. ${p.mission.crew} crew, ${p.mission.days} days.${issues ? ` ${issues} open issues.` : ''}`, issues ? 'fail' : 'neutral'); }}>
                  <span className="mcard-art"><MiniPlan mission={p.mission} zones={p.zones} /></span>
                  <span className="mcard-text">
                    <b>{p.name.split(' · ')[0]}</b>
                    <span className="num mcard-meta">{p.mission.crew} crew · {p.mission.days} days · {HULLS[p.mission.shape].name.split(" ")[0]}</span>
                    <small>{STORY[p.id]}</small>
                  </span>
                  <span className={`mcard-flag ${issues ? 'bad' : p.zones.length ? 'ok' : ''}`}>{p.zones.length === 0 ? 'Empty' : issues ? `${issues} issues` : 'Clean'}</span>
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
