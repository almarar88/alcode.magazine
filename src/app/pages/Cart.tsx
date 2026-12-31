import { EmptyArt } from '../extras2';
import { Minus, Plus, Trash2, Lock } from 'lucide-react';
import { Link } from '../router';
import { byHandle, fmtPrice, permalink } from '../data';
import { useCart, MAXQ, useStored } from '../store';
import { useRecent } from '../extras';
import { EMAIL, waMe, WHATSAPP, FREE_SHIPPING_THRESHOLD } from '../config';
import { Mail, ArrowRight, Gift } from 'lucide-react';
import { TrustStrip } from '../extras3';
import { Cover, PageHead } from '../ui';
import { CartSmart, checkoutWithNote } from '../wave4';
import { CartPoints } from '../loyalty';
import { Price, QtyFlow } from '../price';
import { useZiinaReady, ZiinaPayLabel, ZIINA_PAY_LABEL } from '../checkout';
export default function Cart() {
  const { lines, setQty, remove, clear } = useCart();
  const rows = lines.map(l => { const b = byHandle(l.handle); const v = b?.variants.find(x => x.id === l.id); return b && v ? { l, b, v } : null; }).filter(Boolean) as any[];
  const total = rows.reduce((s, r) => s + Number(r.v.price) * r.l.qty, 0);
  const ok = rows.filter(r => r.v.available);
  const [note, setNote] = useStored<string>('alcode-note', ''); const rec = useRecent(); const last = rec.list.map(byHandle).find(Boolean);
  const [coupon, setCoupon] = useStored<string>('alcode-coupon', '');
  const [wrap, setWrap] = useStored<boolean>('alcode-wrap', false);
  const packed = [wrap ? 'طلب تغليف هدية' : '', note.trim()].filter(Boolean).join(' — ');
  const href = (base: string) => checkoutWithNote(base, packed, coupon);
  const SHIP = 25; const free = FREE_SHIPPING_THRESHOLD > 0 && total >= FREE_SHIPPING_THRESHOLD; const ship = rows.length && !free ? SHIP : 0;
  const ziina = useZiinaReady();
  return <main id="main">
    <PageHead kicker="المتجر" title="سلة التسوق" />
    <div className="mx-auto max-w-[1100px] px-4 pt-8 sm:px-6">
      {rows.length === 0 ? <div className="empty-panel rounded-3xl border border-[var(--border)] bg-[var(--card)] p-8"><EmptyArt kind="cart" /><p className="mt-4 text-lg">سلتك فارغة.</p><Link to="books/" className="ink-btn mt-5">تصفّح الكتب</Link><p className="mt-5 text-[var(--text-secondary)]">للاستفسار: <a href={`mailto:${EMAIL}`} dir="ltr" className="font-semibold text-[var(--accent)] underline">{EMAIL}</a> أو <a data-testid="cart-wa" href={waMe('مرحباً، أستفسر عن طلب من متجر الكود للكتب.')} target="_blank" rel="noopener" className="font-semibold text-[var(--accent)] underline">واتساب</a></p></div> :
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <ul className="ledger grid gap-3" aria-label="الكتب في السلة">{rows.map(({ l, b, v }) => <li key={l.id} className="grid grid-cols-[84px_1fr] gap-4 border border-[var(--border)] bg-[var(--card)] p-3 sm:grid-cols-[100px_1fr]">
          <Link to={`book/${b.handle}/`} aria-label={b.title}><Cover b={b} /></Link>
          <div className="flex min-w-0 flex-col gap-2">
            <h2 className="text-lg leading-snug"><Link to={`book/${b.handle}/`} className="hover:text-[var(--accent)]">{b.title}</Link></h2>
            <p className="text-sm text-[var(--text-muted)]">{fmtPrice(v.price)} للنسخة{!v.available && <span className="chip avail-no ms-2">غير متوفر حاليًا</span>}</p>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2" role="group" aria-label={`كمية «${b.title}»`}>
                <button type="button" className="qty-btn" aria-label="إنقاص الكمية" onClick={() => setQty(l.id, l.qty - 1)}><Minus size={16} /></button>
                <span className="min-w-8 text-center text-lg font-bold" aria-live="polite"><QtyFlow value={l.qty} /></span>
                <button type="button" className="qty-btn" aria-label="زيادة الكمية" disabled={l.qty >= MAXQ} onClick={() => setQty(l.id, l.qty + 1)}><Plus size={16} /></button>
              </div>
              <div className="flex items-center gap-3"><span className="font-bold"><Price value={Number(v.price) * l.qty} /></span><button type="button" className="tool-btn" aria-label={`حذف «${b.title}» من السلة`} onClick={() => remove(l.id)}><Trash2 size={18} /></button></div>
            </div>
          </div>
        </li>)}</ul>
        <aside aria-label="ملخص الطلب" className="invoice h-fit border border-[var(--border-strong)] bg-[var(--card)] p-6 lg:sticky lg:top-24">
          <h2 className="sec">ملخص الطلب</h2>
          <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-2"><dt>عدد النسخ</dt><dd>{rows.reduce((s, r) => s + r.l.qty, 0)}</dd><dt>المجموع الفرعي</dt><dd data-testid="subtotal"><Price value={total} /></dd><dt>الشحن</dt><dd data-testid="shipping"><Price value={ship} /></dd><dt className="border-t border-[var(--border)] pt-2 font-bold">المجموع</dt><dd data-testid="total" className="border-t border-[var(--border)] pt-2 text-xl font-bold"><Price value={total + ship} /></dd></dl>
          {FREE_SHIPPING_THRESHOLD > 0 ? <div data-testid="free-ship" className="mt-3 rounded-xl border border-[var(--accent)] bg-[var(--accent-subtle)] p-3 text-[.95rem] font-semibold"><p>{free ? 'طلبك مؤهل للشحن المجاني.' : `أضف ${fmtPrice(FREE_SHIPPING_THRESHOLD - total)} للحصول على شحن مجاني.`}</p><div className="ship-bar mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={FREE_SHIPPING_THRESHOLD} aria-valuenow={Math.min(total, FREE_SHIPPING_THRESHOLD)} aria-label="التقدم نحو الشحن المجاني"><span style={{ width: `${Math.min(100, total / FREE_SHIPPING_THRESHOLD * 100)}%` }} /></div></div>
            : <p className="mt-3 rounded-xl border border-[var(--accent)] bg-[var(--accent-subtle)] p-3 text-[.95rem] font-semibold text-[var(--text-primary)]">رسوم الشحن ثابتة: 25 د.إ. لكل طلب، والمبلغ النهائي الذي تدفعه هو المجموع أعلاه.</p>}
          <CartPoints total={total} /><TrustStrip col />
          <label className="mt-4 flex items-center gap-2 font-semibold"><input type="checkbox" checked={wrap} onChange={e => setWrap(e.target.checked)} /> طلب تغليف هدية</label>
          <label className="mt-3 block">رمز خصم من المتجر الرسمي<input className="field-input mt-1" data-testid="coupon" value={coupon} onChange={e => setCoupon(e.target.value)} placeholder="يُطبَّق عند الدفع إن كان الرمز صالحًا" /></label>
          <div className="mt-5"><label htmlFor="note" className="field-label flex items-center gap-2"><Gift size={18} aria-hidden="true" className="text-[var(--accent)]" />ملاحظة أو إهداء مع الطلب (اختياري)</label>
            <textarea id="note" data-testid="note" value={note} maxLength={500} onChange={e => setNote(e.target.value)} rows={3} className="field-input mt-1 resize-y" placeholder="مثال: هدية إلى … مع عبارة إهداء" />
            <p className="mt-1 text-sm text-[var(--text-muted)]">تُرسل الملاحظة مع طلبك إلى متجر الكود.</p></div>
          {ok.length > 0 && ziina && <Link to="checkout/" data-testid="pay-ziina" aria-label={ZIINA_PAY_LABEL} className="ink-btn pay-choice mt-5 w-full justify-center !py-3 text-lg"><ZiinaPayLabel /></Link>}
          {ok.length > 0 && <a data-testid="checkout" href={href(permalink(ok.map(r => ({ id: r.l.id, qty: r.l.qty }))))} className="store-btn mt-3 w-full justify-center !py-3 text-lg" rel="noopener"><Lock size={18} aria-hidden="true" />إتمام الشراء عبر Shopify</a>}
          <p className="mt-3 text-sm text-[var(--text-muted)]">Shopify يفتح سلة متجر الكود الرسمي. زر Ziina يظهر عندما يكون الدفع المباشر مفعّلًا.</p>
          <CartSmart />
          <Link to={last ? `book/${last.handle}/` : 'books/'} data-testid="continue" className="ghost-btn mt-4 w-full justify-center"><ArrowRight size={18} aria-hidden="true" />متابعة التسوق{last ? ` («${last.title.split(/[:،(]/)[0].trim()}»)` : ''}</Link>
          <button type="button" className="ghost-btn mt-3 w-full justify-center" onClick={clear}>إفراغ السلة</button>
          <div data-testid="cart-help" className="mt-5 border border-[var(--border)] bg-[var(--surface-raised)] p-4"><p className="font-bold">تحتاج مساعدة في طلبك؟</p><p className="mt-1 text-[.95rem] leading-7 text-[var(--text-secondary)]">راسلنا على <a href={`mailto:${EMAIL}`} dir="ltr" className="font-semibold text-[var(--accent)] underline underline-offset-4">{EMAIL}</a> أو واتساب <a data-testid="cart-wa" href={waMe('مرحباً، لدي استفسار عن طلب من متجر الكود للكتب.')} target="_blank" rel="noopener" dir="ltr" className="font-semibold text-[var(--accent)] underline underline-offset-4">+{WHATSAPP}</a> أو اطّلع على <Link to="help/" className="font-semibold text-[var(--accent)] underline underline-offset-4">الشحن والأسئلة الشائعة</Link>.</p>
            <div className="mt-3 flex flex-wrap gap-2"><a href={`mailto:${EMAIL}?subject=${encodeURIComponent('استفسار عن طلب من متجر الكود')}`} className="ink-btn !py-2"><Mail size={17} aria-hidden="true" />راسلنا</a><a href={waMe('مرحباً، لدي استفسار عن طلب من متجر الكود للكتب.')} target="_blank" rel="noopener" className="ghost-btn !py-2">واتساب</a></div></div>
        </aside>
      </div>}
    </div>
  </main>;
}
