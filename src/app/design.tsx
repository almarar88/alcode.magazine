import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DndContext, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Link } from './router';
import { asset, byHandle, newest, variantOf, type Book } from './data';
import { useCart } from './store';
import { reducedMotion } from './motion';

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

export function AffectPress({ label, onClick, className = '' }: { label: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; className?: string }) {
  const [AffectButton, setBtn] = useState<null | ((props: { label: string; rounded?: boolean; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void }) => ReactNode)>(null);
  useEffect(() => { import('affectui').then(m => setBtn(() => m.Button)).catch(() => {}); }, []);
  return <span className={`affect-press ${className}`}>{AffectButton ? <AffectButton label={label} rounded onClick={onClick} /> : <button type="button" className="ink-btn" onClick={onClick}>{label}</button>}</span>;
}

export function CoverMarquee() {
  const items = newest().slice(0, 10);
  const loop = [...items, ...items];
  return <section className="cover-marquee" aria-label="أغلفة وصلت حديثًا">
    <div className="cover-marquee-track">
      {loop.map((b, i) => <Link key={`${b.handle}-${i}`} to={`book/${b.handle}/`} className="cover-marquee-item" aria-hidden={i >= items.length} tabIndex={i >= items.length ? -1 : 0}>
        <img src={asset(b.images[0]?.sm)} alt={i >= items.length ? '' : b.title} width={92} height={128} loading="lazy" />
      </Link>)}
    </div>
  </section>;
}

export function VelocityStrip() {
  const ref = useRef<HTMLDivElement>(null);
  const items = newest().slice(0, 8);
  useEffect(() => {
    const el = ref.current; if (!el || reducedMotion()) return;
    let last = scrollY, raf = 0, x = 0;
    const tick = () => {
      const dy = scrollY - last; last = scrollY;
      x = Math.max(-48, Math.min(48, x + dy * 0.18));
      x *= 0.92;
      el.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <section className="velocity-strip" aria-label="رف الأغلفة">
    <div ref={ref} className="velocity-track">{items.map(b => <Link key={b.handle} to={`book/${b.handle}/`}><img src={asset(b.images[0]?.sm)} alt={b.title} width={110} height={150} loading="lazy" /></Link>)}</div>
  </section>;
}

export function TierGauge({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = Math.max(0, Math.min(1, value / (max || 1)));
  const r = 42, c = 2 * Math.PI * r, dash = c * 0.75;
  return <figure className="tier-gauge" aria-label={label}>
    <svg viewBox="0 0 120 120" width="132" height="132" aria-hidden="true">
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--border)" strokeWidth="8" strokeDasharray={`${dash} ${c}`} strokeLinecap="round" transform="rotate(135 60 60)" />
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--accent)" strokeWidth="8" strokeDasharray={`${dash * pct} ${c}`} strokeLinecap="round" transform="rotate(135 60 60)" />
    </svg>
    <figcaption>{label}</figcaption>
  </figure>;
}

export function useCoverReveal() {
  useEffect(() => {
    if (reducedMotion()) return;
    document.querySelectorAll<HTMLElement>('.house-lead-cover').forEach(el => el.classList.add('cover-reveal'));
  }, []);
}
