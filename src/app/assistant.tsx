import { useEffect, useRef, useState } from 'react';
import { Link } from './router';
import { byHandle, asset, fmtPrice, variantOf } from './data';
import { useCart } from './store';
import { api, apiStream, listenArabic, speechSupported } from './api';
import notes from '../generated/ai-notes.json';
import { ClubAdmin } from './loyalty';
import { OrdersAdmin } from './orders-admin';
import { MessageCircle } from 'lucide-react';

type Msg = { role: 'user' | 'assistant'; content: string };
type Hit = { handle: string; title: string; price: number; cover: string; variantId: number };

const chatKey = (handle?: string) => handle ? `alcode-chat-${handle}` : 'alcode-chat';
const load = (handle?: string): Msg[] => { try { return JSON.parse(localStorage.getItem(chatKey(handle)) || '[]'); } catch { return []; } };

export function Assistant({ handle, inline = false }: { handle?: string; inline?: boolean }) {
  const [open, setOpen] = useState(inline);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [down, setDown] = useState(false);
  const [hits, setHits] = useState<Hit[]>([]);
  const cart = useCart();
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { setMsgs(load(handle)); setHits([]); }, [handle]);
  useEffect(() => { try { localStorage.setItem(chatKey(handle), JSON.stringify(msgs.slice(-16))); } catch {} log.current?.scrollTo(0, 9999); }, [msgs, handle]);

  const send = async (raw?: string) => {
    const q = (raw ?? text).trim(); if (!q || busy) return;
    const next = [...msgs, { role: 'user' as const, content: q }];
    setMsgs(next); setText(''); setBusy(true); setDown(false);
    let answer = '';
    let offered: Hit[] = [];
    setHits([]);
    setMsgs([...next, { role: 'assistant', content: '' }]);
    try {
      await apiStream('/chat', { messages: next, handle }, ev => {
        if (ev.books) offered = ev.books;
        if (ev.text) { answer += ev.text; setMsgs([...next, { role: 'assistant', content: answer }]); }
      });
      const named = offered.filter(b => answer.includes(b.title) || (b.title.length > 12 && answer.includes(b.title.slice(0, 12))));
      setHits(named);
      if (!answer) setMsgs([...next, { role: 'assistant', content: 'لم يصل رد. راسلنا على واتساب ‎+971563244942 أو info@alcode.ae.' }]);
      else if (localStorage.getItem('alcode-voice-reply') === '1' && 'speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(answer); u.lang = /[A-Za-z]/.test(answer) && !/[\u0600-\u06FF]/.test(answer) ? 'en' : 'ar-AE'; window.speechSynthesis.speak(u); }
    } catch {
      setDown(true);
      setMsgs([...next, { role: 'assistant', content: 'المساعد غير متاح الآن. يمكنك مراسلة المتجر على واتساب ‎+971563244942 أو البريد info@alcode.ae.' }]);
    } finally { setBusy(false); }
  };

  const panel = <section className="assist-panel" aria-labelledby={handle ? 'ask-book-h' : 'assist-h'} data-testid="assistant">
    <div className="flex items-center justify-between gap-3">
      <h2 id={handle ? 'ask-book-h' : 'assist-h'} className="sec text-xl">{handle ? 'اسأل عن هذا الكتاب' : 'مساعد الكود'}</h2>
      {!inline && <button type="button" className="ghost-btn" onClick={() => setOpen(false)}>إغلاق</button>}
    </div>
    <p className="mt-1 text-sm text-[var(--text-muted)]">يجيب من بيانات المتجر فقط. المحادثة تبقى على جهازك.</p>
    {down && <p className="mt-2 font-semibold">المساعد غير متاح الآن. واتساب ‎+971563244942 · info@alcode.ae</p>}
    <div ref={log} className="assist-log mt-3">{msgs.map((m, i) => <p key={i} className={`assist-msg ${m.role === 'user' ? 'me' : ''}`}>{m.content || '…'}</p>)}</div>
    {hits.length > 0 && <div className="assist-books">{hits.map(h => { const b = byHandle(h.handle); if (!b) return null; return <div key={h.handle} className="assist-book">
      <img src={asset(b.images[0]?.sm || h.cover)} alt="" width={52} height={72} />
      <div><Link to={`book/${b.handle}/`} className="font-bold">{b.title}</Link><p className="text-sm">{fmtPrice(b.price)}</p></div>
      {b.available && <button type="button" className="ink-btn !px-3 !py-2 text-sm" onClick={() => cart.add(variantOf(b).id, b.handle, 1)}>أضف للسلة</button>}
    </div>; })}</div>}
    <div className="mt-3 flex flex-wrap gap-2">{['ما سعر قصر الحصن؟', 'كم رسوم الشحن؟', 'رشّح لي كتاب رحلة'].map(chip => <button key={chip} type="button" className="cat-chip" onClick={() => send(chip)}>{chip}</button>)}</div>
    <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); send(); }}>
      <label className="sr-only" htmlFor={handle ? 'ask-book' : 'assist-q'}>سؤالك</label>
      <input id={handle ? 'ask-book' : 'assist-q'} className="field-input" value={text} onChange={e => setText(e.target.value)} placeholder="مثال: ما كتب قصر الحصن؟" />
      {speechSupported() && <button type="button" className="ghost-btn" aria-label="إدخال صوتي" onClick={() => listenArabic(t => t && send(t), () => {})}>صوت</button>}
      <button type="button" className="ghost-btn" onClick={() => localStorage.setItem('alcode-voice-reply', localStorage.getItem('alcode-voice-reply') === '1' ? '0' : '1')}>رد صوتي</button>
      <button className="ink-btn" type="submit" disabled={busy}>{busy ? '…' : 'أرسل'}</button>
    </form>
  </section>;

  if (inline) return panel;
  return <>
    <button type="button" className="assist-launch" data-testid="assist-launch" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-label="مساعد الكود">
      <span className="assist-launch-mark" aria-hidden="true"><MessageCircle size={22} strokeWidth={2.2} /></span>
      <span className="assist-launch-label">مساعد الكود</span>
    </button>
    {open && <div className="assist-dock">{panel}</div>}
  </>;
}

export function BookNotes({ handle }: { handle: string }) {
  const n = (notes as any)[handle];
  if (!n) return null;
  return <section className="ai-block mt-8" data-testid="book-ai" aria-labelledby="why-h">
    <h2 id="why-h" className="sec text-xl">لماذا تقرأ هذا الكتاب</h2>
    <p className="mt-2 leading-8">{n.why}</p>
    <p className="mt-1 text-sm text-[var(--text-muted)]">مأخوذ من {n.source}.</p>
    {n.faqs?.length > 0 && <><h3 className="mt-4 font-bold">أسئلة شائعة عن الكتاب</h3>
    <dl className="mt-2 grid gap-3">{n.faqs.map((f: any) => <div key={f.q}><dt className="font-bold">{f.q}</dt><dd className="leading-8 text-[var(--text-secondary)]">{f.a}</dd></div>)}</dl></>}
  </section>;
}

export function Reviews({ handle }: { handle: string }) {
  const [reviews, setReviews] = useState<any[]>([]);
  const [down, setDown] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { api(`/reviews?handle=${encodeURIComponent(handle)}`).then(d => setReviews(d.reviews || [])).catch(() => setDown(true)); }, [handle]);
  return <section className="review-block mt-8" data-testid="reviews" aria-labelledby="rev-h">
    <h2 id="rev-h" className="sec text-xl">آراء القرّاء</h2>
    {down ? <p className="mt-2">تعذّر تحميل الآراء الآن.</p> : reviews.length ? <ul className="mt-3 grid gap-3">{reviews.map((r, i) => <li key={i}><b>{r.name}</b> · {r.rating}/5<p>{r.body}</p></li>)}</ul> : <p className="mt-2 text-[var(--text-muted)]">لا توجد آراء منشورة بعد.</p>}
    <form className="mt-4 grid gap-2" onSubmit={async e => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        await api('/reviews', { handle, name: fd.get('name'), rating: Number(fd.get('rating')), body: fd.get('body'), website: fd.get('website') });
        setMsg('وصل رأيك، وسيظهر بعد المراجعة.');
        (e.target as HTMLFormElement).reset();
      } catch { setMsg('تعذّر إرسال الرأي الآن. حاول لاحقًا.'); }
    }}>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <label>الاسم<input className="field-input" name="name" required minLength={2} /></label>
      <label>التقييم<select className="field-input" name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
      <label>الرأي<textarea className="field-input" name="body" required minLength={8} /></label>
      <button className="ink-btn" type="submit">أرسل الرأي</button>
      {msg && <p aria-live="polite">{msg}</p>}
    </form>
  </section>;
}

export function Newsletter() {
  const [msg, setMsg] = useState('');
  return <section className="news-block mx-auto mt-8 max-w-[1320px]" data-testid="newsletter" aria-labelledby="news-h">
    <h2 id="news-h" className="sec text-xl">النشرة</h2>
    <p className="mt-1">سجّل بريدك ليصلك خبر الإصدارات. نحفظ البريد وتاريخ التسجيل فقط.</p>
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={async e => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try { await api('/newsletter', { email: fd.get('email'), website: fd.get('website') }); setMsg('تم تسجيلك في النشرة.'); }
      catch { setMsg('تعذّر التسجيل الآن. راسلنا على info@alcode.ae.'); }
    }}>
      <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <label className="sr-only" htmlFor="news-email">البريد</label>
      <input id="news-email" className="field-input" name="email" type="email" required placeholder="بريدك الإلكتروني" />
      <button className="ink-btn" type="submit">اشترك</button>
    </form>
    {msg && <p className="mt-2" aria-live="polite">{msg}</p>}
  </section>;
}

export function Picker() {
  const [interest, setInterest] = useState('تاريخ الظفرة');
  const [purpose, setPurpose] = useState('self');
  const [budget, setBudget] = useState('160');
  const [picks, setPicks] = useState<any[] | null>(null);
  const [note, setNote] = useState('');
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8">
    <h1 className="display">اختر لي كتابًا</h1>
    <form className="pick-block mt-5 grid gap-3" data-testid="picker" onSubmit={async e => {
      e.preventDefault();
      try {
        const d = await api('/pick', { interest, purpose, budget: Number(budget) });
        setPicks(d.picks || []); setNote(d.note || '');
      } catch { setPicks([]); setNote('الاختيار غير متاح الآن. تصفّح الكتب أو راسلنا على واتساب ‎+971563244942.'); }
    }}>
      <label>ما الذي يهمك؟<select className="field-input" value={interest} onChange={e => setInterest(e.target.value)}><option>تاريخ الظفرة</option><option>تاريخ أبوظبي</option><option>أدب الرحلات</option><option>الشعر</option><option>تاريخ الخليج</option></select></label>
      <label>لمن الكتاب؟<select className="field-input" value={purpose} onChange={e => setPurpose(e.target.value)}><option value="self">لي</option><option value="gift">هدية</option></select></label>
      <label>أعلى سعر<input className="field-input" type="number" min={45} max={200} value={budget} onChange={e => setBudget(e.target.value)} /></label>
      <button className="ink-btn" type="submit">اعرض الاختيارات</button>
    </form>
    {note && <p className="mt-4">{note}</p>}
    {picks && <ul className="mt-4 grid gap-3">{picks.map(p => <li key={p.handle} className="assist-book"><img src={asset(p.cover)} alt="" /><div><Link to={`book/${p.handle}/`} className="font-bold">{p.title}</Link><p>{fmtPrice(p.price)}</p></div></li>)}</ul>}
  </main>;
}

export function AskPage() {
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8"><h1 className="display">مساعد الكود</h1><Assistant inline /></main>;
}

const MOD = 'https://alcode-store-api.amlab-q7.workers.dev';
function Insights({ token }: { token: string }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => { fetch(MOD + '/mod/insights', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.ok ? r.json() : null).then(setData).catch(() => {}); }, [token]);
  if (!data) return null;
  return <section className="review-block mt-6" data-testid="insights"><h2 className="sec text-xl">ملخص الاستخدام</h2>
    <h3 className="mt-2 font-bold">أكثر عبارات البحث</h3><ul>{(data.searches || []).map((x: any) => <li key={x.text}>{x.text} · {x.n}</li>)}</ul>
    <h3 className="mt-2 font-bold">أسئلة المساعد</h3><ul>{(data.asks || []).map((x: any) => <li key={x.text}>{x.text} · {x.n}</li>)}</ul>
  </section>;
}
export function Moderate() {
  const [pass, setPass] = useState('');
  const [token, setToken] = useState('');
  const [rows, setRows] = useState<any[] | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const meta = document.querySelector('meta[name="robots"]');
    if (meta) meta.setAttribute('content', 'noindex, nofollow');
    const saved = sessionStorage.getItem('alcode-mod-session') || '';
    if (!saved) return;
    fetch(MOD + '/mod/reviews', { headers: { Authorization: `Bearer ${saved}` } }).then(async res => {
      if (!res.ok) { sessionStorage.removeItem('alcode-mod-session'); return; }
      setToken(saved); setRows((await res.json()).reviews || []);
    }).catch(() => {});
  }, []);
  const authed = !!token && rows !== null;
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8" data-testid="moderate">
    <h1 className="display">مراجعة الآراء</h1>
    {!authed && <form className="mt-4 flex gap-2" onSubmit={async e => {
      e.preventDefault();
      try {
        const res = await fetch(MOD + '/mod/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pass }) });
        if (!res.ok) throw new Error('auth');
        const data = await res.json();
        const list = await fetch(MOD + '/mod/reviews', { headers: { Authorization: `Bearer ${data.token}` } });
        if (!list.ok) throw new Error('auth');
        sessionStorage.setItem('alcode-mod-session', data.token);
        setToken(data.token); setRows((await list.json()).reviews || []); setPass(''); setMsg('');
      } catch { setRows(null); setToken(''); setMsg('تعذّر الدخول.'); }
    }}>
      <label className="sr-only" htmlFor="mod-pass">كلمة المرور</label>
      <input id="mod-pass" className="field-input" type="password" name="password" value={pass} onChange={e => setPass(e.target.value)} autoComplete="current-password" />
      <button className="ink-btn" type="submit">عرض المعلّق</button>
    </form>}
    {msg && <p className="mt-2">{msg}</p>}
    {authed && <Insights token={token} />}
    {authed && <ClubAdmin token={token} />}
    {authed && <OrdersAdmin token={token} />}
    {authed && <>
      <ul className="mt-4 grid gap-3">{rows.map(r => <li key={r.id} className="review-block"><b>{r.name}</b> · {r.handle}<p>{r.body}</p>
        <div className="mt-2 flex gap-2"><button className="ink-btn" type="button" onClick={async () => { const res = await fetch(MOD + '/mod/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: r.id, status: 'approved' }) }); if (res.ok) setRows(xs => (xs || []).filter(x => x.id !== r.id)); }}>اعتماد</button>
        <button className="ghost-btn" type="button" onClick={async () => { const res = await fetch(MOD + '/mod/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: r.id, status: 'rejected' }) }); if (res.ok) setRows(xs => (xs || []).filter(x => x.id !== r.id)); }}>رفض</button></div>
      </li>)}</ul>
      <form className="review-block mt-6 grid gap-2" data-testid="mod-password" onSubmit={async e => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const res = await fetch(MOD + '/mod/password', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ current: fd.get('current'), next: fd.get('next') }) });
        setMsg(res.ok ? 'تم تغيير كلمة المرور.' : 'تعذّر تغيير كلمة المرور.');
        if (res.ok) { sessionStorage.removeItem('alcode-mod-session'); setToken(''); setRows(null); }
      }}>
        <h2 className="sec text-xl">تغيير كلمة المرور</h2>
        <label>كلمة المرور الحالية<input className="field-input" name="current" type="password" required autoComplete="current-password" /></label>
        <label>كلمة المرور الجديدة<input className="field-input" name="next" type="password" required minLength={12} autoComplete="new-password" /></label>
        <button className="ink-btn" type="submit">تغيير كلمة المرور</button>
      </form>
    </>}
  </main>;
}
