import { ZONE_ICON } from './icons';
import { ZONES } from './model';
import { useStore } from './store';

/** The module tile that follows the pointer while it is carried from the manifest to the deck. */
export default function CarryGhost() {
  const carry = useStore((s) => s.carry);
  if (!carry) return null;
  const I = ZONE_ICON[carry.type];
  const c = ZONES[carry.type].color;
  return (
    <div className="carry-ghost" style={{ left: carry.x, top: carry.y, ['--z' as string]: c }} aria-hidden>
      <span className="cg-tile"><I size={18} color={c} /></span>
      <span className="cg-name">{ZONES[carry.type].label}</span>
    </div>
  );
}
