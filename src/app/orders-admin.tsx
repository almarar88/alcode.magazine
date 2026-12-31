import { useEffect, useState } from 'react';
import { API } from './api';

export function OrdersAdmin({ token }: { token: string }) {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [msg, setMsg] = useState('');
  const load = () => fetch(API + '/mod/orders', { headers: { Authorization: `Bearer ${token}` } }).then(r => r.ok ? r.json() : null).then(d => setOrders(d?.orders || [])).catch(() => setOrders([]));
  useEffect(() => { load(); }, [token]);
  if (!orders) return null;
  return <section className="review-block mt-6" data-testid="orders-admin">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="sec text-xl">طلبات Ziina</h2>
      <button type="button" className="ghost-btn" onClick={async () => {
        const res = await fetch(API + '/mod/orders.csv', { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) { setMsg('تعذّر تصدير الملف.'); return; }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'ziina-orders.csv'; a.click();
        URL.revokeObjectURL(url);
      }}>تصدير CSV</button>
    </div>
    {orders.length === 0 && <p className="mt-3">لا توجد طلبات Ziina بعد.</p>}
    <ul className="mt-3 grid gap-3">{orders.map(order => <li key={order.id} className="ai-block">
      <b>{order.order_ref}</b> · {order.status === 'paid' ? 'مدفوع' : order.status === 'shipped' ? 'مشحون' : order.status === 'pending' ? 'بانتظار الدفع' : order.status === 'canceled' ? 'ملغى' : order.status === 'failed' ? 'فشل الدفع' : order.status} · {order.fulfillment === 'shipped' ? 'تم الشحن' : 'لم يُشحن'}
      <p className="mt-1">{order.customer_name} · {order.phone} · {order.email}</p>
      <p>{order.emirate} — {order.address}</p>
      <ul className="mt-1">{(order.items || []).map((item: any, i: number) => <li key={i}>{item.title} × {item.qty}</li>)}</ul>
      <p className="mt-1">الكتب <span className="whitespace-nowrap">{order.subtotal} د.إ.</span> · الشحن <span className="whitespace-nowrap">{order.shipping} د.إ.</span> · المجموع <span className="whitespace-nowrap">{order.total} د.إ.</span></p>
      {order.notify_channel && <p className="mt-1 text-sm">إشعار المالك: {order.notify_channel === 'email' ? 'بريد إلى info@alcode.ae' : 'ظاهر في لوحة الطلبات'}{order.notify_detail?.startsWith('https://wa.me/') ? <> · <a href={order.notify_detail} target="_blank" rel="noopener">فتح واتساب</a></> : null}</p>}
      {order.status === 'paid' && <button type="button" className="ink-btn mt-2" onClick={async () => {
        const res = await fetch(API + '/mod/orders/ship', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: order.id }) });
        setMsg(res.ok ? 'عُلّم الطلب مشحونًا.' : 'تعذّر تحديث الشحن.');
        if (res.ok) load();
      }}>تعليم كمشحون</button>}
    </li>)}</ul>
    {msg && <p className="mt-2">{msg}</p>}
  </section>;
}
