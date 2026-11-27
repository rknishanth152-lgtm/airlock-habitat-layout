import { Trash2 } from 'lucide-react';
import { CATEGORIES, HULLS, hullArea, type Category } from './model';
import { MiniPlan } from './Plan';
import { scoreColor } from './Rail';
import { useStore, type Saved } from './store';

const SERIES = ['#ededea', '#e08a5a', '#8ea4d8'];

function Radar({ items }: { items: Saved[] }) {
  const R = 110, cx = 150, cy = 140;
  const n = CATEGORIES.length;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * R * (v / 100), cy + Math.sin(a) * R * (v / 100)];
  };
  return (
    <svg viewBox="0 0 300 280" width="100%" style={{ maxHeight: 280 }} role="img" aria-label="Category scores compared">
      {[25, 50, 75, 100].map((v) => <polygon key={v} points={CATEGORIES.map((_, i) => pt(i, v).join(',')).join(' ')} fill="none" stroke="#2a2a2d" />)}
      {CATEGORIES.map((c, i) => {
        const [x, y] = pt(i, 100); const [lx, ly] = pt(i, 122);
        return <g key={c.id}><line x1={cx} y1={cy} x2={x} y2={y} stroke="#2a2a2d" /><text x={lx} y={ly + 4} fontSize={11.5} fill="#a9a9ae" textAnchor="middle">{c.label}</text></g>;
      })}
      {items.map((s, k) => (
        <polygon key={s.id} points={CATEGORIES.map((c, i) => pt(i, s.score.cats[c.id]).join(',')).join(' ')} fill={SERIES[k]} fillOpacity={0.08} stroke={SERIES[k]} strokeWidth={1.6} />
      ))}
    </svg>
  );
}

export default function Compare() {
  const { saved, compare } = useStore();
  const toggle = useStore((s) => s.toggleCompare);
  const del = useStore((s) => s.deleteSaved);
  const load = useStore((s) => s.loadSavedLayout);
  const items = compare.map((id) => saved.find((s) => s.id === id)).filter(Boolean) as Saved[];

  const rows: { label: string; get: (s: Saved) => number; fmt: (v: number) => string; high: boolean }[] = [
    { label: 'Overall score', get: (s) => s.score.total, fmt: (v) => String(v), high: true },
    ...CATEGORIES.map((c) => ({ label: c.label, get: (s: Saved) => s.score.cats[c.id as Category], fmt: (v: number) => String(v), high: true })),
    { label: 'Volume per crew (m³)', get: (s) => { const h = HULLS[s.mission.shape]; const st = s.zones.filter((z) => z.type === 'storage').reduce((a, z) => a + z.w * z.h * 0.25, 0); return ((hullArea(h) - st) * h.height) / s.mission.crew; }, fmt: (v) => v.toFixed(1), high: true },
    { label: 'Zones placed', get: (s) => s.zones.length, fmt: (v) => String(v), high: true },
  ];

  return (
    <div className="compare">
      <div className="saved-list">
        <div className="sec"><h2 style={{ margin: 0 }}>Saved layouts</h2><p className="hint" style={{ margin: '4px 0 0' }}>Tick up to three to compare.</p></div>
        {saved.length === 0 && <p className="hint" style={{ padding: 16 }}>Nothing saved yet. Use Save in the editor to keep a version.</p>}
        {saved.map((s) => (
          <label key={s.id} className="saved">
            <input type="checkbox" checked={compare.includes(s.id)} onChange={() => toggle(s.id)} />
            <span><b>{s.name}</b><small>{s.mission.crew} crew · {s.mission.days} d · {HULLS[s.mission.shape].name}</small></span>
            <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <span className="sc num" style={{ color: scoreColor(s.score.total) }}>{s.score.total}</span>
              <button className="btn sm ghost" aria-label="Delete saved layout" onClick={(e) => { e.preventDefault(); del(s.id); }}><Trash2 size={13} /></button>
            </span>
          </label>
        ))}
      </div>

      <div className="cmp-main">
        {items.length === 0 ? (
          <div className="empty-cmp"><h3>Pick layouts to compare</h3><p>Save two versions of a habitat, for example before and after fixing the issues, then tick them on the left.</p></div>
        ) : (
          <div className="cmp-grid">
            <div className="cmp-top">
              <div className="cmp-card">
                <h3>Category scores</h3>
                <div className="meta" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {items.map((s, k) => <span key={s.id} className="key"><i style={{ background: SERIES[k] }} />{s.name}</span>)}
                </div>
                <Radar items={items} />
              </div>
              <div className="cmp-card">
                <h3>Side by side</h3>
                <table className="cmp">
                  <thead><tr><th />{items.map((s, k) => <th key={s.id}><span className="key"><i style={{ background: SERIES[k] }} />{s.name}</span></th>)}</tr></thead>
                  <tbody>
                    {rows.map((r) => {
                      const vals = items.map(r.get);
                      const best = Math.max(...vals);
                      return <tr key={r.label}><td style={{ color: 'var(--text-2)' }}>{r.label}</td>{vals.map((v, i) => <td key={i} className={`num ${items.length > 1 && v === best ? 'best' : ''}`}>{r.fmt(v)}</td>)}</tr>;
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="cmp-cols" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
              {items.map((s) => (
                <div key={s.id} className="cmp-card">
                  <h3>{s.name}</h3>
                  <div className="meta">{s.mission.crew} crew · {s.mission.days} days · saved {new Date(s.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                  <MiniPlan mission={s.mission} zones={s.zones} />
                  <button className="btn sm" onClick={() => load(s.id)}>Open in editor</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
