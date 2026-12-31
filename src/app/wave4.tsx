import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Link } from './router';
import { books, byHandle, asset, fmtPrice, variantOf, SHOP, permalink, type Book } from './data';
import { useCart, useWishlist } from './store';
import { useRecent } from './extras';
import { api } from './api';
import { SortList, SortRow } from './design';
import { Price } from './price';
import { waMe } from './config';
import summaries from '../generated/summaries.json';
import news from '../generated/news.json';
import 'leaflet/dist/leaflet.css';

const PLACES: { name: string; lat: number; lng: number }[] = [
  { name: 'أبوظبي', lat: 24.4539, lng: 54.3773 }, { name: 'الظفرة', lat: 23.65, lng: 53.7 }, { name: 'ليوا', lat: 23.13, lng: 53.78 },
  { name: 'الكويت', lat: 29.3759, lng: 47.9774 }, { name: 'الزبارة', lat: 25.98, lng: 51.03 }, { name: 'البصرة', lat: 30.5085, lng: 47.7804 },
  { name: 'بغداد', lat: 33.3152, lng: 44.3661 }, { name: 'مسقط', lat: 23.588, lng: 58.3829 }, { name: 'مكة', lat: 21.3891, lng: 39.8579 },
  { name: 'البحرين', lat: 26.0667, lng: 50.5577 }, { name: 'أصفهان', lat: 32.6546, lng: 51.668 }, { name: 'البريمي', lat: 24.25, lng: 55.79 },
  { name: 'صحار', lat: 24.35, lng: 56.73 },
];
const mentions = (b: Book, place: string) => `${b.title} ${(b.description || []).join(' ')}`.includes(place);

export function NewsBanner() {
  const n = news as any;
  if (!n?.banner) return null;
  return <aside className="news-banner mx-auto mt-4 max-w-[1320px] px-4 sm:px-6" data-testid="news-banner">
    <p className="font-bold">{n.banner.title}</p>
    <p>{n.banner.text}</p>
    <Link to="news/" className="font-semibold text-[var(--accent)] underline">الأخبار والإصدارات</Link>
  </aside>;
}

export function BecauseYouViewed() {
  const recent = useRecent(); const wish = useWishlist();
  const seed = recent.list[0] || wish.list[0];
  const [items, setItems] = useState<Book[]>([]);
  useEffect(() => { if (!seed) { setItems([]); return; } api('/similar', { handle: seed }).then(d => setItems((d.books || []).map((x: any) => byHandle(x.handle)).filter(Boolean))).catch(() => setItems([])); }, [seed]);
  if (!seed || !items.length) return null;
  const title = byHandle(seed)?.title || '';
  return <section className="home-block mx-auto max-w-[1320px] px-4 sm:px-6" data-testid="because-viewed" aria-labelledby="because-h">
    <h2 id="because-h" className="sec">لأنك شاهدت «{title}»</h2>
    <ul className="mt-3 grid gap-3 sm:grid-cols-2">{items.map(b => <li key={b.handle} className="assist-book"><img src={asset(b.images[0]?.sm)} alt="" /><div><Link to={`book/${b.handle}/`} className="font-bold">{b.title}</Link><p>{fmtPrice(b.price)}</p></div></li>)}</ul>
  </section>;
}

export function BookExtras({ b }: { b: Book }) {
  const local = (summaries as any)[b.handle];
  const [sum, setSum] = useState<any>(local);
  const [playing, setPlaying] = useState(false);
  const [alertMsg, setAlertMsg] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { api(`/summary?handle=${encodeURIComponent(b.handle)}`).then(setSum).catch(() => setSum(local)); }, [b.handle]);
  useEffect(() => {
    const url = `${location.origin}${location.pathname}`;
    QRCode.toCanvas(canvas.current, url, { width: 132, margin: 1, color: { dark: '#1b1712', light: '#f6efe1' } }).catch(() => {});
  }, [b.handle]);
  const speak = () => {
    const text = sum?.summary || b.description[0] || b.title;
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar-AE';
    u.onend = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(u);
  };
  const downloadCard = () => {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f6efe1'; g.fillRect(0, 0, 1080, 1080);
    g.fillStyle = '#1b1712'; g.font = '700 42px "Noto Naskh Arabic"'; g.textAlign = 'right';
    g.fillText('متجر الكود', 1000, 120);
    g.font = '400 36px "IBM Plex Sans Arabic"';
    const quote = sum?.quote || b.description[0] || b.title;
    wrap(g, quote, 1000, 280, 860, 56);
    g.font = '700 32px "Noto Naskh Arabic"';
    wrap(g, b.title, 1000, 860, 860, 48);
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'alcode-quote.png'; a.click();
  };
  return <div className="wave4-book mt-8 grid gap-4" data-testid="book-extras">
    <section className="ai-block" aria-labelledby="min-h">
      <h2 id="min-h" className="sec text-xl">ملخص في دقيقة</h2>
      <p className="mt-2 text-sm text-[var(--text-muted)]">ملخص آلي من وصف الناشر وبيانات المتجر فقط.</p>
      <p className="mt-2 leading-8">{sum?.summary}</p>
      <div className="mt-3 flex flex-wrap gap-2">{[...(sum?.topics || []), ...(sum?.places || []), ...(sum?.people || [])].map((x: string) => <span key={x} className="cat-chip !py-1 text-sm">{x}</span>)}</div>
      <p className="mt-2 text-sm">تقدير قراءة الوصف: نحو {sum?.minutes || 1} دقيقة · {sum?.level}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="ink-btn" onClick={speak}>{playing ? 'جارٍ الاستماع' : 'استمع للملخص'}</button>
        <button type="button" className="ghost-btn" onClick={() => { window.speechSynthesis?.cancel(); setPlaying(false); }}>إيقاف</button>
        <Link to={`read/${b.handle}/`} className="ghost-btn">اقرأ عينة</Link>
      </div>
    </section>
    <section className="ai-block">
      <h2 className="sec text-xl">بطاقة اقتباس</h2>
      <p className="mt-2 leading-8">{sum?.quote}</p>
      <button type="button" className="ink-btn mt-3" onClick={downloadCard}>نزّل بطاقة الاقتباس</button>
    </section>
    <section className="ai-block no-print">
      <h2 className="sec text-xl">رمز الكتاب</h2>
      <canvas ref={canvas} width={132} height={132} aria-label={`رمز صفحة ${b.title}`} />
      <button type="button" className="ghost-btn mt-3" onClick={() => window.print()}>اطبع صفحة الكتاب</button>
    </section>
    {!b.available && <form className="ai-block grid gap-2" onSubmit={async e => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try { await api('/alert', { handle: b.handle, email: fd.get('email'), website: fd.get('website') }); setAlertMsg('سنحفظ طلب التنبيه.'); }
      catch { setAlertMsg('تعذّر حفظ التنبيه الآن.'); }
    }}>
      <h2 className="sec text-xl">نبّهني عند التوفر</h2>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" />
      <label>البريد<input className="field-input" name="email" type="email" required /></label>
      <button className="ink-btn" type="submit">نبّهني</button>
      {alertMsg && <p>{alertMsg}</p>}
    </form>}
  </div>;
}
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(' '); let line = ''; let yy = y;
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (g.measureText(t).width > max) { g.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
  if (line) g.fillText(line, x, yy);
}

export function ReadSample({ handle }: { handle: string }) {
  const b = byHandle(handle); const [k, setK] = useState(0); const [zoom, setZoom] = useState(false);
  if (!b) return null;
  const pages = b.images;
  const p = pages[k] || pages[0];
  return <main id="main" className="mx-auto max-w-[900px] px-4 py-8" data-testid="read-sample">
    <h1 className="display">اقرأ عينة</h1>
    <p className="mt-2">{b.title}</p>
    <p className="text-sm text-[var(--text-muted)]">العينة من صور الكتاب الموجودة في المتجر.</p>
    <figure className="mt-4"><button type="button" className="block w-full" onClick={() => setZoom(z => !z)} aria-pressed={zoom}><img src={asset(zoom ? p.src : p.sm || p.src)} alt={p.alt || b.title} className={`mx-auto max-h-[70vh] object-contain ${zoom ? 'w-full' : ''}`} /></button>
      <figcaption className="mt-2 text-center">{k + 1} / {pages.length}</figcaption></figure>
    <div className="mt-3 flex justify-center gap-2">
      <button type="button" className="ghost-btn" onClick={() => setK(v => (v - 1 + pages.length) % pages.length)}>السابق</button>
      <button type="button" className="ghost-btn" onClick={() => setK(v => (v + 1) % pages.length)}>التالي</button>
    </div>
  </main>;
}

export function GiftPage() {
  const [occasion, setOccasion] = useState('عيد');
  const [recipient, setRecipient] = useState('قارئ تاريخ');
  const [budget, setBudget] = useState('160');
  const [data, setData] = useState<any>(null);
  const cart = useCart();
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8" data-testid="gift">
    <h1 className="display">اختيار هدية</h1>
    <form className="pick-block mt-4 grid gap-3" onSubmit={async e => { e.preventDefault(); try { setData(await api('/gift', { occasion, recipient, budget: Number(budget) })); } catch { setData({ picks: [], message: 'الاختيار غير متاح الآن.' }); } }}>
      <label>المناسبة<input className="field-input" value={occasion} onChange={e => setOccasion(e.target.value)} /></label>
      <label>المستلم<input className="field-input" value={recipient} onChange={e => setRecipient(e.target.value)} /></label>
      <label>أعلى سعر<input className="field-input" type="number" value={budget} onChange={e => setBudget(e.target.value)} /></label>
      <button className="ink-btn" type="submit">اقترح هدية</button>
    </form>
    {data && <div className="mt-4 grid gap-3">
      <p>{data.message}</p>
      {(data.picks || []).map((p: any) => <div key={p.handle} className="assist-book"><img src={asset(byHandle(p.handle)?.images[0]?.sm || p.cover)} alt="" /><div><Link to={`book/${p.handle}/`} className="font-bold">{p.title}</Link><p>{fmtPrice(p.price)}</p></div></div>)}
      {data.picks?.length > 0 && <p>مجموع الكتب {fmtPrice(data.total)} + شحن {fmtPrice(25)} = {fmtPrice(data.total + 25)}</p>}
      {data.message && <button type="button" className="ghost-btn" onClick={() => navigator.clipboard?.writeText(data.message)}>انسخ رسالة الإهداء</button>}
      {data.picks?.length > 0 && <button type="button" className="ink-btn" onClick={() => data.picks.forEach((p: any) => { const b = byHandle(p.handle); if (b) cart.add(variantOf(b).id, b.handle); })}>أضف الاقتراحات إلى السلة</button>}
    </div>}
  </main>;
}

export function ComparePage() {
  const [picked, setPicked] = useState<string[]>([]);
  const [verdict, setVerdict] = useState('');
  const chosen = picked.map(byHandle).filter(Boolean) as Book[];
  useEffect(() => { const on = (e: Event) => { const { from, to } = (e as CustomEvent).detail; setPicked(xs => { const i = xs.indexOf(from), j = xs.indexOf(to); if (i < 0 || j < 0) return xs; const n = [...xs]; n.splice(j, 0, n.splice(i, 1)[0]); return n; }); }; addEventListener('alcode-compare-reorder', on); return () => removeEventListener('alcode-compare-reorder', on); }, []);
  return <main id="main" className="mx-auto max-w-[1100px] px-4 py-8" data-testid="compare">
    <h1 className="display">مقارنة الكتب</h1>
    <p className="mt-2">اختر كتابين أو ثلاثة.</p>
    <div className="mt-3 flex flex-wrap gap-2">{books.map(b => <button key={b.handle} type="button" className="cat-chip" aria-pressed={picked.includes(b.handle)} onClick={() => setPicked(xs => xs.includes(b.handle) ? xs.filter(x => x !== b.handle) : xs.length < 3 ? [...xs, b.handle] : xs)}>{b.title}</button>)}</div>
    <SortList ids={picked} list="compare" axis="x"><ul className="mt-4 grid gap-3 md:grid-cols-3">{chosen.map(b => <SortRow key={b.handle} id={b.handle} list="compare"><article className="ai-block"><img src={asset(b.images[0]?.sm)} alt="" className="mx-auto h-40 object-contain" /><h2 className="mt-2 font-bold">{b.title}</h2><p>{b.author}</p><p><Price value={b.price} /></p><p className="mt-2 leading-7">{b.description[0]}</p><p className="mt-2 text-sm text-[var(--text-muted)]">اسحب لإعادة الترتيب</p></article></SortRow>)}</ul></SortList>
    <button type="button" className="ink-btn mt-4" disabled={chosen.length < 2} onClick={async () => { try { const d = await api('/compare', { handles: chosen.map(b => b.handle) }); setVerdict(d.verdict || ''); } catch { setVerdict('المقارنة غير متاحة الآن. راسلنا على واتساب.'); } }}>أيّها يناسبك؟</button>
    {verdict && <p className="mt-3 leading-8">{verdict}</p>}
  </main>;
}

export function MapPage() {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(PLACES[0].name);
  useEffect(() => {
    let map: any;
    import('leaflet').then(L => {
      if (!ref.current) return;
      map = L.map(ref.current).setView([24.4, 54.3], 6);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(map);
      PLACES.forEach(p => L.marker([p.lat, p.lng]).addTo(map).bindPopup(p.name).on('click', () => setPlace(p.name)));
    });
    return () => { map?.remove(); };
  }, []);
  const hits = books.filter(b => mentions(b, place));
  return <main id="main" className="mx-auto max-w-[1100px] px-4 py-8" data-testid="map-page">
    <h1 className="display">خريطة الأماكن</h1>
    <p className="mt-2">الأماكن مأخوذة مما تذكره عناوين الكتب وأوصافها.</p>
    <div ref={ref} className="map-box mt-4" />
    <h2 className="sec mt-4 text-xl">{place}</h2>
    <ul className="mt-2 grid gap-2">{hits.map(b => <li key={b.handle}><Link to={`book/${b.handle}/`} className="font-bold">{b.title}</Link></li>)}</ul>
  </main>;
}

export function LibraryPage() {
  const wish = useWishlist(); const recent = useRecent();
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8" data-testid="library">
    <h1 className="display">مكتبتي</h1>
    <p className="mt-2">لا يوجد دخول عملاء داخل هذا الموقع. الحساب والعناوين وسجل الطلبات في متجر الكود الرسمي.</p>
    <p className="mt-2"><a className="ink-btn" href={`${SHOP}/account/login`} target="_blank" rel="noopener">دخول حساب Shopify</a> <Link to="track/" className="ghost-btn">تتبّع الطلب</Link></p>
    <h2 className="sec mt-6 text-xl">قائمة الأمنيات</h2>
    <ul>{wish.list.map(h => byHandle(h)).filter(Boolean).map(b => <li key={b!.handle}><Link to={`book/${b!.handle}/`}>{b!.title}</Link></li>)}</ul>
    <h2 className="sec mt-6 text-xl">شوهد مؤخرًا</h2>
    <ul>{recent.list.map(h => byHandle(h)).filter(Boolean).map(b => <li key={b!.handle}><Link to={`book/${b!.handle}/`}>{b!.title}</Link></li>)}</ul>
  </main>;
}

export function TrackPage() {
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8" data-testid="track">
    <h1 className="display">تتبّع الطلب</h1>
    <p className="mt-3 leading-8">حالة الطلب تظهر في رابط تتبّع الطلب الذي يرسله متجر الكود الرسمي على Shopify بعد الشراء. هذا الموقع لا يحفظ أرقام الطلبات.</p>
    <a className="ink-btn mt-4" href={`${SHOP}/account`} target="_blank" rel="noopener">فتح حساب المتجر الرسمي</a>
  </main>;
}

export function NewsPage() {
  const n = news as any;
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8" data-testid="news-page">
    <h1 className="display">الأخبار والإصدارات</h1>
    <ul className="mt-4 grid gap-3">{(n.items || []).map((it: any) => <li key={it.title} className="ai-block"><p className="text-sm">{it.date}</p><h2 className="font-bold">{it.title}</h2><p className="mt-1 leading-8">{it.text}</p></li>)}</ul>
  </main>;
}

export function IndexPage() {
  const sorted = [...books].sort((a, b) => a.title.localeCompare(b.title, 'ar'));
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8" data-testid="title-index">
    <h1 className="display">فهرس العناوين</h1>
    <ol className="mt-4 grid gap-2">{sorted.map(b => <li key={b.handle}><Link to={`book/${b.handle}/`}>{b.title}</Link> · {fmtPrice(b.price)}</li>)}</ol>
  </main>;
}

function useReaderPrefs() {
  const [size, setSize] = useState(() => localStorage.getItem('alcode-read') || '100');
  const [contrast, setContrast] = useState(() => localStorage.getItem('alcode-contrast') === '1');
  useEffect(() => { document.documentElement.style.setProperty('--read-scale', String(Number(size) / 100)); localStorage.setItem('alcode-read', size); }, [size]);
  useEffect(() => { document.documentElement.dataset.contrast = contrast ? 'high' : ''; localStorage.setItem('alcode-contrast', contrast ? '1' : '0'); }, [contrast]);
  return { size, setSize, contrast, setContrast };
}

export function ReaderMenu({ inline = false }: { inline?: boolean }) {
  const { size, setSize, contrast, setContrast } = useReaderPrefs();
  const [open, setOpen] = useState(inline);
  const panel = <div className="reader-panel" data-testid="reader-tools">
    <label>حجم الخط <input className="reader-range" type="range" min={90} max={130} value={size} onChange={e => setSize(e.target.value)} /></label>
    <button type="button" className="ghost-btn" aria-pressed={contrast} onClick={() => setContrast(v => !v)}>تباين أعلى</button>
  </div>;
  if (inline) return panel;
  return <div className="reader-menu">
    <button type="button" className="tool-btn reader-aa" aria-expanded={open} aria-label="خيارات القراءة" onClick={() => setOpen(v => !v)}>آأ</button>
    {open && panel}
  </div>;
}

export function InstallPrompt() {
  const [ev, setEv] = useState<any>(null);
  const [hide, setHide] = useState(() => localStorage.getItem('alcode-install-hide') === '1');
  useEffect(() => { const on = (e: any) => { e.preventDefault(); setEv(e); }; addEventListener('beforeinstallprompt', on); return () => removeEventListener('beforeinstallprompt', on); }, []);
  if (!ev || hide) return null;
  return <div className="install-bar" data-testid="install-app">
    <span>أضف المتجر إلى الشاشة الرئيسية</span>
    <button type="button" className="ink-btn !py-1.5 text-sm" onClick={() => ev.prompt()}>أضف</button>
    <button type="button" className="ghost-btn !py-1.5 text-sm" onClick={() => { localStorage.setItem('alcode-install-hide', '1'); setHide(true); }}>إخفاء</button>
  </div>;
}

export function CartSmart() {
  const cart = useCart();
  const lines = cart.lines.map(l => byHandle(l.handle)).filter(Boolean) as Book[];
  const [more, setMore] = useState<Book[]>([]);
  const seed = lines[0]?.handle;
  useEffect(() => { if (!seed) { setMore([]); return; } api('/similar', { handle: seed }).then(d => setMore((d.books || []).map((x: any) => byHandle(x.handle)).filter(Boolean).filter((b: Book) => !lines.some(l => l.handle === b.handle)))).catch(() => setMore([])); }, [seed]);
  const text = lines.length ? `طلب من متجر الكود:\n${cart.lines.map(l => { const b = byHandle(l.handle); return b ? `${b.title} × ${l.qty}` : ''; }).filter(Boolean).join('\n')}\nالشحن 25 د.إ. بلا ضريبة.` : '';
  if (!lines.length) return null;
  return <section className="mt-6" data-testid="cart-smart">
    <h2 className="sec text-xl">يُقرأ معها غالبًا</h2>
    <div className="ship-bar mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={Math.min(3, lines.length)} aria-label="اكتمال السلة"><span style={{ width: `${Math.min(100, lines.length / 3 * 100)}%` }} /></div>
    <ul className="mt-3 grid gap-2">{more.slice(0, 3).map(b => <li key={b.handle} className="assist-book"><img src={asset(b.images[0]?.sm)} alt="" /><div><Link to={`book/${b.handle}/`}>{b.title}</Link><p>{fmtPrice(b.price)}</p></div><button type="button" className="ink-btn" onClick={() => cart.add(variantOf(b).id, b.handle)}>أضف</button></li>)}</ul>
    <a className="ghost-btn mt-3" target="_blank" rel="noopener" href={waMe(text)}>أرسل ملخص الطلب على واتساب</a>
  </section>;
}

export function checkoutWithNote(base: string, note: string, coupon: string) {
  const cart = note.trim() ? `${base}${base.includes('?') ? '&' : '?'}note=${encodeURIComponent(note.trim().slice(0, 500))}` : base;
  const code = coupon.trim();
  return code ? `${SHOP}/discount/${encodeURIComponent(code)}?redirect=${encodeURIComponent(cart.replace(SHOP, ''))}` : cart;
}
export { permalink };
