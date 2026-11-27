import { Undo2, Wand2 } from 'lucide-react';
import { DockIcon, StampIcon, UndockIcon } from './icons';
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import Compare from './Compare';
import Landing from './Landing';
import { IrisOverlay, MissionPatch, Wordmark } from './brand';
import MissionLog from './MissionLog';
import MissionPicker from './MissionPicker';
import CarryGhost from './CarryGhost';
import { HULLS } from './model';
import Plan from './Plan';
import Rail from './Rail';
import Sidebar from './Sidebar';
import Stress from './Stress';
import { useStore, type Overlay } from './store';


export default function App() {
  const { view, name, overlay, mission, zones, selected, past, saved, entered, callsign, role, irising } = useStore();
  const s = useStore.getState;
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const st = s();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); st.undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); st.save(); }
      else if (st.selected && (e.key === 'Delete' || e.key === 'Backspace')) st.removeZone(st.selected);
      else if (st.selected && e.key.toLowerCase() === 'r') st.rotate(st.selected);
      else if (e.key === 'Escape') { st.select(null); st.stopDrill(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s]);

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify({ name, mission, zones }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(name || 'layout').replace(/\s+/g, '-').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importJSON = async (f: File) => {
    try { if (!s().importJSON(JSON.parse(await f.text()))) s().toast('That file is not a layout export'); }
    catch { s().toast('Could not read that file'); }
  };

  const overlays: { id: Overlay; label: string }[] = [{ id: 'none', label: 'Plan' }, { id: 'noise', label: 'Noise map' }, { id: 'egress', label: 'Escape routes' }];

  return (
    <>
    <CarryGhost />
    {irising && <IrisOverlay onClosed={() => s().enter(irising.callsign, irising.role, irising.preset)} onDone={() => s().finishIris()} />}
    {!entered ? (
      <div key="landing" style={{ height: '100%' }}><Landing /></div>
    ) : (
    <motion.div key="app" className="app" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
      <header className="top">
        <div className="brand"><Wordmark /></div>
        <nav className="views" aria-label="View">
          <button className={view === 'editor' ? 'on' : ''} onClick={() => s().setView('editor')}>Deck plan</button>
          <button className={view === 'compare' ? 'on' : ''} onClick={() => s().setView('compare')}>Compare{saved.length ? <span className="count num">{saved.length}</span> : null}</button>
        </nav>
        <label className="doc-name">
          <span>Layout</span>
          <input className="name-input" value={name} onChange={(e) => s().setName(e.target.value)} aria-label="Layout name" />
        </label>
        <span className="spacer" />
        <MissionPicker />
        <span className="hdiv" />
        <button className="btn ghost" onClick={() => fileRef.current?.click()} title="Import layout JSON"><DockIcon size={18} />Import</button>
        <button className="btn ghost" onClick={exportJSON} title="Export layout JSON"><UndockIcon size={18} />Export</button>
        <button className="btn primary" onClick={() => s().save()}><StampIcon size={17} />Save revision</button>
        <button className="crew-chip" onClick={() => s().leave()} title="Back to the entrance">
          <MissionPatch callsign={callsign} role={role || 'Habitat architect'} shape={mission.shape} crew={mission.crew} days={mission.days} size={30} />
          <span className="cc-text"><b>{callsign || 'Guest'}</b><small>{((role || 'Habitat architect').split(' ').pop() ?? '').replace(/^./, (c) => c.toUpperCase())}</small></span>
        </button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importJSON(f); e.target.value = ''; }} />
      </header>

      <div className="body">
        {view === 'editor' ? (
          <>
            <Sidebar />
            <main className="stage">
              <div className="toolbar">
                <div className="seg" role="tablist" aria-label="Overlay">
                  {overlays.map((o) => <button key={o.id} className={overlay === o.id ? 'on' : ''} onClick={() => { s().setOverlay(o.id); s().setHour(null); }}>{o.label}</button>)}
                </div>
                <span className="tb-meta">{HULLS[mission.shape].name} · {zones.length} zones{selected ? ' · R rotate · Del remove' : ''}</span>
                <span className="spacer" />
                <button className="btn sm ghost" onClick={() => s().undo()} disabled={!past.length}><Undo2 size={13} />Undo</button>
                <button className="btn sm" onClick={() => s().optimiseAll()} disabled={!zones.length}><Wand2 size={13} />Optimise layout</button>
              </div>
              <MissionLog />
              <Plan />
              <Stress />
            </main>
            <Rail />
          </>
        ) : <Compare />}
      </div>
    </motion.div>
    )}
    </>
  );
}

