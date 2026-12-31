import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Link } from './router';
import { books, collections, byHandle, collectionTitle, type Book } from './data';
import { Cover, Grid, PageHead, SecHead, Carousel } from './ui';
import { useWishlist } from './store';
import { useRecent } from './extras';
import { themes, themeBooks } from './extras6';
import { easeEnter } from './motion';

const EASE = [0.16, 1, 0.3, 1] as const;

/** Hero lines rise into place. Opacity stays 1 so Arabic remains fully legible. */
export function HeroReveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const rm = useReducedMotion();
  if (rm) return <>{children}</>;
  return <motion.span className="hero-reveal" initial={{ y: 14 }} animate={{ y: 0 }} transition={{ duration: 0.55, delay, ease: EASE }}>{children}</motion.span>;
}

/** Small pointer follow on primary actions. Disabled for touch and reduced motion. */
export function Magnetic({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const rm = useReducedMotion();
  useEffect(() => {
    const el = ref.current; if (!el || rm) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.12;
      const y = (e.clientY - r.top - r.height / 2) * 0.12;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    const leave = () => { el.style.transform = ''; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [rm]);
  return <span ref={ref} className={`magnetic ${className}`}>{children}</span>;
}

/** Archive photographs ease up as they enter. Text stays opaque. */
export function useArchiveReveal() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = [...document.querySelectorAll<HTMLElement>('.house-archive-grid li')];
    const io = new IntersectionObserver(es => {
      es.forEach(en => { if (en.isIntersecting) { (en.target as HTMLElement).classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => { el.classList.add('archive-pre'); io.observe(el); });
    return () => io.disconnect();
  }, []);
}

export function pickedBooks(wish: string[], recent: string[], n = 8): Book[] {
  const seeds = [...wish, ...recent].map(byHandle).filter(Boolean) as Book[];
  if (!seeds.length) return [];
  const cols = new Set(seeds.flatMap(b => b.collections));
  const seen = new Set(seeds.map(b => b.handle));
  return books.filter(b => !seen.has(b.handle) && b.collections.some(c => cols.has(c))).slice(0, n);
}

export function PickedForYou() {
  const wish = useWishlist(); const recent = useRecent();
  const items = useMemo(() => pickedBooks(wish.list, recent.list), [wish.list, recent.list]);
  if (!items.length) return null;
  return <section aria-labelledby="pick-h" className="house-block mx-auto max-w-[1320px] px-4 sm:px-6">
    <SecHead id="pick-h" title="مختارات لك" sub="من التصنيفات التي حفظتها أو شاهدتها على هذا الجهاز." to="books/" />
    <div className="mt-4"><Carousel items={items} label="مختارات لك" /></div>
  </section>;
}

export function QuickFacts({ b }: { b: Book }) {
  const ed = b.tags.find(t => t.startsWith('الطبعة'));
  const facts: [string, string][] = [
    ['المؤلف', b.author],
    ...(ed ? [['الطبعة', ed] as [string, string]] : []),
    ['التصنيف', b.collections.map(collectionTitle).join('، ') || '—'],
    ['التوفّر', b.available ? 'متوفر' : 'غير متوفر حاليًا'],
    ['الشحن', '25 د.إ. ثابتة للطلب'],
  ];
  return <dl className="quick-facts" data-testid="quick-facts">
    {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
  </dl>;
}

export function CollectionsPage() {
  return <main id="main">
    <PageHead kicker="الدار" title="التصنيفات والمجموعات" desc="رفوف المتجر كما هي في بيانات الكتب، مع مجموعات موضوعية للمشاركة." />
    <div className="mx-auto max-w-[1320px] px-4 pt-8 sm:px-6">
      <h2 className="sec">تصنيفات المتجر</h2>
      <ul className="house-cols mt-5">{collections.map(c => {
        const items = books.filter(b => b.collections.includes(c.handle));
        const lead = items[0];
        return <li key={c.handle}><Link to={`collection/${c.handle}/`} className="house-col">
          {lead && <Cover b={lead} />}
          <div><p className="house-col-n">{items.length} {items.length > 10 || items.length < 3 ? 'كتابًا' : 'كتب'}</p><h3>{c.title}</h3>{c.description?.[0] && <p>{c.description[0]}</p>}</div>
        </Link></li>;
      })}</ul>
      <h2 className="sec mt-12">مجموعات مختارة</h2>
      <ul className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">{themes.map(t => {
        const lead = themeBooks(t)[0];
        return <li key={t.slug}><Link to={`t/${t.slug}/`} className="house-col house-col-stack">
          {lead && <Cover b={lead} />}
          <div><h3>{t.title}</h3><p>{t.handles.length} كتب</p></div>
        </Link></li>;
      })}</ul>
    </div>
  </main>;
}

export function PageFade({ path, first, children }: { path: string; first: boolean; children: ReactNode }) {
  const rm = useReducedMotion();
  if (rm || first) return <div key={path}>{children}</div>;
  return <motion.div key={path} initial={{ y: 10 }} animate={{ y: 0 }} transition={{ duration: 0.32, ease: EASE }}>{children}</motion.div>;
}

export { easeEnter };
