import { useEffect, useState, type ReactNode } from 'react';
import { DndContext, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Link } from './router';
import { asset, byHandle, newest, variantOf, type Book } from './data';
import { useCart } from './store';
import { reducedMotion } from './motion';
import { Marquee } from '../vendor/magicui/marquee';
import { ScrollVelocity } from '../vendor/react-bits/ScrollVelocity';
import { Gauge, GaugeArc, GaugeText, GaugeTrack } from '../components/gauge';

export function DragProvider({ children, onReorder }: { children: ReactNode; onReorder?: (list: string, from: string, to: string) => void }) {
  const cart = useCart();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }));
  const end = (e: DragEndEvent) => {
    const data = e.active.data.current as { handle?: string; list?: string } | undefined;
    if (e.over?.id === 'cart-drop' && data?.handle) {
      const b = byHandle(data.handle);
      if (b?.available) cart.add(variantOf(b).id, b.handle);
      return;
    }
    if (data?.list && e.over && e.active.id !== e.over.id) onReorder?.(data.list, String(e.active.id), String(e.over.id));
  };
  return <DndContext sensors={sensors} onDragEnd={end}>{children}</DndContext>;
}

export function CartDrop({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'cart-drop' });
  return <span ref={setNodeRef} className={`${className} ${isOver ? 'cart-drop-on' : ''}`.trim()}>{children}</span>;
}

export function DragBook({ handle, children }: { handle: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `drag-${handle}`, data: { handle } });
  return <span ref={setNodeRef} className={`drag-book ${isDragging ? 'is-dragging' : ''}`} style={{ transform: CSS.Translate.toString(transform) }} {...listeners} {...attributes}>{children}</span>;
}

export function SortRow({ id, list, children }: { id: string; list: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id, data: { handle: id, list } });
  return <li ref={setNodeRef} className="sort-row" style={{ transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners}>{children}</li>;
}

export function SortList({ ids, list, axis = 'y', children }: { ids: string[]; list: string; axis?: 'x' | 'y'; children: ReactNode }) {
  return <SortableContext items={ids} strategy={axis === 'x' ? horizontalListSortingStrategy : verticalListSortingStrategy}>{children}</SortableContext>;
}

export const reorderIds = (ids: string[], from: string, to: string) => {
  const a = ids.indexOf(from), b = ids.indexOf(to);
  return a < 0 || b < 0 ? ids : arrayMove(ids, a, b);
};

export function AffectPress({ label, onClick, className = '', testId }: { label: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; className?: string; testId?: string }) {
  const [AffectButton, setBtn] = useState<null | ((props: { label: string; rounded?: boolean; backgroundColor?: string; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void }) => ReactNode)>(null);
  useEffect(() => { import('affectui').then(m => setBtn(() => m.Button)).catch(() => {}); }, []);
  return <span className={`affect-press ${className}`.trim()} data-testid={testId}>{AffectButton ? <AffectButton label={label} rounded backgroundColor="var(--accent)" onClick={onClick} /> : <button type="button" className="ink-btn" onClick={onClick}>{label}</button>}</span>;
}

export function CoverMarquee() {
  const items = newest().slice(0, 10);
  return <section className="cover-marquee" aria-label="أغلفة وصلت حديثًا">
    <Marquee pauseOnHover repeat={2}>
      {items.map(b => <Link key={b.handle} to={`book/${b.handle}/`} className="cover-marquee-item">
        <img src={asset(b.images[0]?.sm)} alt={b.title} width={92} height={128} loading="lazy" />
      </Link>)}
    </Marquee>
  </section>;
}

export function VelocityStrip() {
  const items = newest().slice(0, 8);
  return <ScrollVelocity velocity={36}>
    {items.map(b => <Link key={b.handle} to={`book/${b.handle}/`}><img src={asset(b.images[0]?.sm)} alt={b.title} width={110} height={150} loading="lazy" /></Link>)}
  </ScrollVelocity>;
}

const TIERS = [{ id: 'bronze', name: 'برونزي' }, { id: 'silver', name: 'فضي' }, { id: 'gold', name: 'ذهبي' }] as const;

export function TierGauge({ value, max, label, tier = 'bronze' }: { value: number; max: number; label: string; tier?: string }) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.round(Math.min(100, Math.max(0, (value / safeMax) * 100)));
  const motion = reducedMotion() ? undefined : { type: 'tween' as const, duration: 0.7, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] };
  return <figure className="tier-gauge" aria-label={label}>
    <Gauge value={Math.min(value, safeMax)} min={0} max={safeMax} startAngle={135} endAngle={405} radius={46} transition={motion} style={{ width: 176, height: 176 }}>
      <GaugeTrack width={14} color="color-mix(in srgb, var(--hero-gold) 28%, var(--border))" opacity={1} />
      <GaugeArc width={14} color="var(--accent)" />
      <GaugeText fontSize={28} weight="bold" color="var(--text-primary)" className="tier-gauge-value tabular-nums">{pct}%</GaugeText>
    </Gauge>
    <ol className="tier-steps" aria-label="مستويات النادي">
      {TIERS.map(item => <li key={item.id} className={item.id === tier ? 'is-on' : undefined} aria-current={item.id === tier ? 'step' : undefined}>{item.name}</li>)}
    </ol>
    <figcaption>{label}</figcaption>
  </figure>;
}

export function useCoverReveal() {
  useEffect(() => {
    if (reducedMotion()) return;
    document.querySelectorAll<HTMLElement>('.house-lead-cover').forEach(el => el.classList.add('cover-reveal'));
  }, []);
}
