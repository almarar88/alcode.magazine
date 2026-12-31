import { useEffect, useState } from 'react';
import { Link } from './router';
import { API } from './api';
import { byHandle, fmtPrice } from './data';
import { useCart, useStored } from './store';
import { Price } from './price';

const EMIRATES = ['أبوظبي', 'دبي', 'الشارقة', 'عجمان', 'أم القيوين', 'رأس الخيمة', 'الفجيرة'];
export const ZIINA_PAY_LABEL = 'ادفع مباشرة (بطاقة / Apple Pay / Google Pay) — Ziina';

export function ZiinaPayLabel() {
  return <span className="pay-choice-label">
    <span>ادفع مباشرة — <bdi>Ziina</bdi></span>
    <span className="pay-choice-sub">بطاقة / <bdi>Apple Pay</bdi> / <bdi>Google Pay</bdi></span>
  </span>;
}

export function useZiinaReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    fetch(API + '/pay/ziina/config').then(r => r.ok ? r.json() : null).then(d => setReady(!!d?.configured)).catch(() => setReady(false));
  }, []);
  return ready;
}

function intentFromUrl() {
  return new URLSearchParams(location.search).get('intent') || '';
}

export function CheckoutPage() {
  const { lines } = useCart();
  const rows = lines.map(l => { const b = byHandle(l.handle); return b?.available ? { l, b } : null; }).filter(Boolean) as { l: { qty: number }; b: { handle: string; title: string; price: number } }[];
  const subtotal = rows.reduce((s, r) => s + Number(r.b.price) * r.l.qty, 0);
  const [note] = useStored<string>('alcode-note', '');
  const [wrap] = useStored<boolean>('alcode-wrap', false);
  const ready = useZiinaReady();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  if (!rows.length) return <main id="main" className="mx-auto max-w-[720px] px-4 py-8"><h1 className="display">الدفع المباشر</h1><p className="mt-3">سلتك فارغة.</p><Link to="cart/" className="ink-btn mt-4">العودة إلى السلة</Link></main>;
  return <main id="main" className="mx-auto max-w-[720px] px-4 py-8 pb-40" data-testid="checkout-ziina">
    <h1 className="display">الدفع المباشر</h1>
    <p className="mt-2 text-[var(--text-secondary)]">بطاقة أو Apple Pay أو Google Pay عبر Ziina. الشحن ثابت 25 د.إ. بلا ضريبة. السعر يُحتسب من المتجر عند بدء الدفع.</p>
    {!ready && <p className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4">الدفع المباشر غير مفعّل الآن. يمكنك إتمام الشراء عبر متجر الكود الرسمي.</p>}
    <ul className="mt-4 grid gap-2">{rows.map(({ l, b }) => <li key={b.handle} className="flex justify-between gap-3 border-b border-[var(--border)] py-2"><span>{b.title} × {l.qty}</span><Price value={Number(b.price) * l.qty} /></li>)}</ul>
    <p className="mt-3 font-bold">المجموع مع الشحن: <Price value={subtotal + 25} /></p>
    {ready && <form className="mt-5 grid gap-3" onSubmit={async e => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      setBusy(true); setMsg('');
      try {
        const res = await fetch(API + '/pay/ziina', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          items: rows.map(({ l, b }) => ({ handle: b.handle, qty: l.qty })),
          name: fd.get('name'), phone: fd.get('phone'), email: fd.get('email'), emirate: fd.get('emirate'), address: fd.get('address'),
          note: [wrap ? 'طلب تغليف هدية' : '', note.trim()].filter(Boolean).join(' — '),
        }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.redirect_url) throw new Error(data.message || 'تعذّر بدء الدفع.');
        location.href = data.redirect_url;
      } catch (err: any) { setMsg(err.message || 'تعذّر بدء الدفع.'); setBusy(false); }
    }}>
      <label>الاسم<input className="field-input" name="name" required minLength={2} autoComplete="name" /></label>
      <label>الهاتف<input className="field-input" name="phone" required minLength={8} autoComplete="tel" dir="ltr" /></label>
      <label>البريد<input className="field-input" name="email" type="email" required autoComplete="email" dir="ltr" /></label>
      <label>الإمارة<select className="field-input" name="emirate" required defaultValue=""><option value="" disabled>اختر الإمارة</option>{EMIRATES.map(x => <option key={x}>{x}</option>)}</select></label>
      <label>العنوان<textarea className="field-input" name="address" required minLength={6} rows={3} autoComplete="street-address" /></label>
      <button className="ink-btn pay-choice justify-center" type="submit" disabled={busy} aria-label={ZIINA_PAY_LABEL}>{busy ? 'جارٍ التحويل…' : <ZiinaPayLabel />}</button>
    </form>}
    {msg && <p className="mt-3">{msg}</p>}
    <Link to="cart/" className="ghost-btn mt-4">العودة إلى السلة</Link>
  </main>;
}

function PayResult({ kind }: { kind: 'success' | 'cancel' | 'failed' }) {
  const [order, setOrder] = useState<any>(null);
  const [msg, setMsg] = useState(kind === 'success' ? 'جارٍ التحقق من الدفع…' : '');
  useEffect(() => {
    const intent = intentFromUrl();
    if (!intent) { setMsg('لا يوجد رقم دفع في الرابط.'); return; }
    fetch(API + '/pay/ziina/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ intent_id: intent }) })
      .then(async res => { const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || 'تعذّر التحقق من الدفع.'); setOrder(data); setMsg(''); })
      .catch(err => setMsg(!err?.message || err.message === 'Failed to fetch' ? 'تعذّر التحقق من الدفع.' : err.message));
  }, []);
  const paid = order?.status === 'paid' || order?.status === 'shipped';
  const title = kind === 'success' ? 'نتيجة الدفع' : kind === 'cancel' ? 'أُلغي الدفع' : 'تعذّر الدفع';
  return <main id="main" className="mx-auto max-w-[720px] px-4 py-8" data-testid={'pay-' + kind}>
    <h1 className="display">{title}</h1>
    {msg && <p className="mt-3">{msg}</p>}
    {order && paid && <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
      <p className="font-bold">رقم الطلب {order.order_ref}</p>
      <p className="mt-2">تم تأكيد الدفع. المجموع <span className="whitespace-nowrap">{fmtPrice(order.total)}</span> شامل الشحن <span className="whitespace-nowrap">{fmtPrice(order.shipping)}</span></p>
      <ul className="mt-3 grid gap-1">{(order.items || []).map((item: any, i: number) => <li key={i}>{item.title} × {item.qty}</li>)}</ul>
    </div>}
    {order && !paid && <p className="mt-3">حالة الدفع الآن: {order.status === 'pending' ? 'بانتظار التأكيد' : order.status === 'canceled' ? 'ملغى' : 'غير مكتمل'}. لم يُعلَّم الطلب مدفوعًا.</p>}
    {!paid && <div className="mt-5 flex flex-wrap gap-2"><Link to="checkout/" className="ink-btn">إعادة المحاولة</Link><Link to="cart/" className="ghost-btn">العودة إلى السلة</Link></div>}
    {paid && <Link to="books/" className="ink-btn mt-5">متابعة التصفح</Link>}
  </main>;
}

export function PaySuccess() { return <PayResult kind="success" />; }
export function PayCancel() { return <PayResult kind="cancel" />; }
export function PayFailed() { return <PayResult kind="failed" />; }
