import { useEffect, useState } from 'react';
import { Link } from './router';
import { api, API } from './api';
import { fmtPrice } from './data';
import { Price } from './price';
import { TierGauge } from './design';
import { NumberTicker } from '../vendor/magicui/number-ticker';
import { ClubGlass } from './glass';

const token = () => localStorage.getItem('alcode-club') || '';
const latn = (n: number) => Number(n || 0).toLocaleString('en-US');
async function club(path: string, body?: unknown) {
  const res = await fetch(API + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(token() ? { Authorization: `Bearer ${token()}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(String(res.status)), { data });
  return data;
}

export function pointsFor(price: number, rate = 1) { return Math.floor(price * rate); }

export function PointsHint({ price }: { price: number }) {
  return <p className="mt-2 text-sm font-semibold" data-testid="points-hint">تكسب {pointsFor(price)} نقطة في نادي قرّاء الكود على سعر الكتاب، دون احتساب الشحن.</p>;
}

export function CartPoints({ total }: { total: number }) {
  return <p className="mt-2 text-sm" data-testid="cart-points">تكسب نحو {pointsFor(total)} نقطة على مجموع الكتب. الشحن 25 د.إ. لا يدخل في النقاط.</p>;
}

export function ClubPage() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [month, setMonth] = useState('');
  const [msg, setMsg] = useState('');
  const [me, setMe] = useState<any>(null);
  const ref = new URLSearchParams(location.search).get('ref') || '';
  const load = () => club('/loyalty/me').then(setMe).catch(() => setMe(null));
  useEffect(() => { if (token()) load(); }, []);
  const share = me ? `${location.origin}/club/?ref=${me.referral}` : '';
  return <main id="main" className="mx-auto max-w-[920px] px-4 py-8 pb-28" data-testid="club">
    <h1 className="display">نادي قرّاء الكود</h1>
    <p className="mt-2 leading-8">نقاط على سعر الكتب المدفوعة فقط. الشحن ثابت 25 د.إ. ولا تُستبدل النقاط به.</p>
    {!me && <form className="pick-block mt-4 grid gap-3" onSubmit={async e => {
      e.preventDefault();
      try {
        if (!code) {
          const d = await club('/loyalty/otp', { email });
          setMsg(d.sent ? 'أرسلنا رمز الدخول إلى بريدك.' : 'تعذّر إرسال رمز التحقق لأن خدمة البريد غير مربوطة بعد. لم يُنشأ دخول.');
        } else {
          const d = await club('/loyalty/verify', { email, code, phone, birthday_month: Number(month) || null, ref });
          localStorage.setItem('alcode-club', d.token); setCode(''); await load(); setMsg('');
        }
      } catch { setMsg('تعذّر إكمال الدخول.'); }
    }}>
      <label>البريد<input className="field-input" name="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>الهاتف<input className="field-input" name="phone" value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <label>شهر الميلاد<input className="field-input" name="birthday" type="number" min={1} max={12} value={month} onChange={e => setMonth(e.target.value)} /></label>
      <label>رمز التحقق<input className="field-input" name="code" value={code} onChange={e => setCode(e.target.value)} /></label>
      <button className="ink-btn" type="submit">{code ? 'تأكيد الرمز' : 'أرسل رمز الدخول'}</button>
    </form>}
    {msg && <p className="mt-3">{msg}</p>}
    {me && <div className="mt-5 grid gap-4">
      <ClubGlass className={`tier-${me.tier?.id || 'bronze'}`}>
        <p className="tier-kicker">نادي قرّاء الكود</p>
        <h2 className="display text-3xl">المستوى {me.tier?.name}</h2>
        <TierGauge value={me.year_spend} max={me.tier?.next || me.year_spend || 1} label={me.tier?.next ? `باقي ${fmtPrice(Math.max(0, me.tier.next - me.year_spend))} للمستوى ${me.tier.id === 'bronze' ? 'الفضي' : 'الذهبي'}` : 'أعلى مستوى'} />
        <p className="mt-3 text-sm">الرصيد</p>
        <p className="text-5xl font-bold"><NumberTicker value={Number(me.points) || 0} /></p>
        <p className="mt-2">معلّق: {latn(me.pending)} نقطة</p>
        <div className="ship-bar mt-3" role="progressbar" aria-valuemin={0} aria-valuemax={me.tier?.next || me.year_spend || 1} aria-valuenow={me.year_spend} aria-label="التقدم للمستوى التالي"><span style={{ width: `${Math.min(100, (me.year_spend / (me.tier?.next || me.year_spend || 1)) * 100)}%` }} /></div>
        <p className="mt-2">{me.tier?.next ? <>باقي <Price value={Math.max(0, me.tier.next - me.year_spend)} /> للمستوى {me.tier.id === 'bronze' ? 'الفضي' : 'الذهبي'}</> : 'أنت في أعلى مستوى.'}</p>
        <p className="mt-1 text-sm">إنفاق السنة: <Price value={me.year_spend} /></p>
        <button type="button" className="ghost-btn mt-3" onClick={async () => { try { await club('/loyalty/birthday', {}); await load(); setMsg('أُضيفت مكافأة شهر الميلاد.'); } catch { setMsg('مكافأة الميلاد متاحة في شهر ميلادك مرة واحدة في السنة.'); } }}>مكافأة شهر الميلاد</button>
      </ClubGlass>
      <section className="ai-block">
        <h2 className="sec text-xl">المكافآت</h2>
        <p className="mt-2">كل 100 نقطة = خصم 10 د.إ. على الكتب فقط، برمز حقيقي يُنشأ في Shopify. لا يظهر رمز قبل إنشائه.</p>
        <button type="button" className="ink-btn mt-3" onClick={async () => { try { const d = await club('/loyalty/redeem', { points: 100 }); setMsg(`رمز الخصم: ${d.code}`); await load(); } catch (err: any) { setMsg(err?.data?.message || 'تعذّر إصدار رمز خصم الآن. لم تُخصم النقاط.'); } }}>استبدل 100 نقطة</button>
        <ul className="mt-3">{(me.rewards || []).map((r: any, i: number) => <li key={i}>{r.code ? <a href={`https://8sq2wc-ye.myshopify.com/discount/${r.code}`}>{r.code}</a> : 'بانتظار الرمز'} · {fmtPrice(r.amount)}</li>)}</ul>
      </section>
      <section className="ai-block">
        <h2 className="sec text-xl">رابط الإحالة</h2>
        <p className="mt-2 break-all">{share}</p>
        <button type="button" className="ghost-btn mt-2" onClick={() => navigator.clipboard?.writeText(share)}>انسخ الرابط</button>
        <a className="ghost-btn mt-2" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent('انضم إلى نادي قرّاء الكود: ' + share)}`}>شارك</a>
      </section>
      <section className="ai-block">
        <h2 className="sec text-xl">السجل</h2>
        <ul className="mt-2 grid gap-2">{(me.ledger || []).map((r: any, i: number) => <li key={i}>{r.reason || r.kind} · {latn(r.points)} · {r.status}</li>)}</ul>
      </section>
      <p><Link to="club/terms/" className="font-semibold text-[var(--accent)] underline">كيف يعمل النادي والشروط</Link></p>
    </div>}
  </main>;
}

export function ClubTerms() {
  return <main id="main" className="mx-auto max-w-[860px] px-4 py-8" data-testid="club-terms">
    <h1 className="display">شروط نادي قرّاء الكود</h1>
    <ul className="mt-4 grid gap-3 leading-8">
      <li>النقاط تُحسب على سعر الكتب في الطلب المدفوع فقط، ولا تشمل الشحن الثابت 25 د.إ.</li>
      <li>النقاط تبقى معلّقة حتى يصبح الطلب مدفوعًا، وتُعكس إذا أُعيد المبلغ.</li>
      <li>المستويات برونزي وفضي وذهبي حسب إنفاق السنة، مع مضاعف نقاط وإشعار أبكر بالإصدارات الجديدة.</li>
      <li>الاستبدال يصدر رمز خصم حقيقيًا لمرة واحدة من Shopify. لا تُعرض رموز غير صادرة.</li>
      <li>مكافأة الانضمام والمراجعة المعتمدة والإحالة وشهر الميلاد لها سقف يومي.</li>
    </ul>
  </main>;
}

export function ClubAdmin({ token: mod }: { token: string }) {
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const load = () => fetch(API + '/mod/loyalty', { headers: { Authorization: `Bearer ${mod}` } }).then(r => r.ok ? r.json() : null).then(setData);
  useEffect(() => { load(); }, [mod]);
  if (!data) return null;
  return <section className="review-block mt-6" data-testid="club-admin">
    <h2 className="sec text-xl">أعضاء النادي</h2>
    <form className="mt-3 grid gap-2" onSubmit={async e => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const res = await fetch(API + '/mod/loyalty/settings', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${mod}` }, body: JSON.stringify({ earn_rate: fd.get('earn_rate'), silver_spend: fd.get('silver_spend'), gold_spend: fd.get('gold_spend'), daily_cap: fd.get('daily_cap') }) });
      setMsg(res.ok ? 'حُفظت إعدادات النادي.' : 'تعذّر الحفظ.'); load();
    }}>
      <label>نقاط لكل درهم<input className="field-input" name="earn_rate" defaultValue={data.settings?.earn_rate} /></label>
      <label>حد الفضي<input className="field-input" name="silver_spend" defaultValue={data.settings?.silver_spend} /></label>
      <label>حد الذهبي<input className="field-input" name="gold_spend" defaultValue={data.settings?.gold_spend} /></label>
      <label>السقف اليومي<input className="field-input" name="daily_cap" defaultValue={data.settings?.daily_cap} /></label>
      <button className="ink-btn" type="submit">حفظ الإعدادات</button>
    </form>
    <ul className="mt-4 grid gap-3">{(data.members || []).map((m: any) => <li key={m.id} className="ai-block">
      <b>{m.email}</b> · {m.points} نقطة · إنفاق {m.year_spend}
      <form className="mt-2 flex flex-wrap gap-2" onSubmit={async e => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        await fetch(API + '/mod/loyalty/adjust', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${mod}` }, body: JSON.stringify({ id: m.id, points: Number(fd.get('points')), reason: fd.get('reason') }) });
        load();
      }}>
        <input className="field-input" name="points" type="number" placeholder="تعديل النقاط" required />
        <input className="field-input" name="reason" placeholder="السبب" required minLength={3} />
        <button className="ghost-btn" type="submit">تعديل</button>
      </form>
    </li>)}</ul>
    {msg && <p className="mt-2">{msg}</p>}
  </section>;
}
