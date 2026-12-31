const ZIINA_API = 'https://api-v2.ziina.com/api';
const ZIINA_IPS = new Set(['3.29.184.186', '3.29.190.95', '20.233.47.127', '13.202.161.181']);
const EMIRATES = new Set(['أبوظبي', 'دبي', 'الشارقة', 'عجمان', 'أم القيوين', 'رأس الخيمة', 'الفجيرة']);
const SHIPPING = 25;

export async function ensureZiinaTable(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ziina_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_ref TEXT NOT NULL UNIQUE,
    intent_id TEXT UNIQUE,
    status TEXT NOT NULL,
    fulfillment TEXT NOT NULL DEFAULT 'unfulfilled',
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    emirate TEXT NOT NULL,
    address TEXT NOT NULL,
    note TEXT,
    items_json TEXT NOT NULL,
    subtotal REAL NOT NULL,
    shipping REAL NOT NULL,
    total REAL NOT NULL,
    amount_fils INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'AED',
    test INTEGER NOT NULL DEFAULT 1,
    redirect_url TEXT,
    loyalty_awarded INTEGER NOT NULL DEFAULT 0,
    notify_channel TEXT,
    notify_detail TEXT,
    created_at TEXT NOT NULL,
    paid_at TEXT,
    shipped_at TEXT,
    updated_at TEXT NOT NULL
  )`).run();
}

function clean(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n); }
function ziinaReady(env) { return !!env.ZIINA_API_TOKEN; }
function testMode(env) { return env.ZIINA_LIVE !== '1'; }

function siteOrigin(req, env, allowedOrigin) {
  const origin = allowedOrigin(req.headers.get('Origin') || '');
  if (origin) return origin.replace(/\/$/, '');
  return String(env.ZIINA_SITE_ORIGIN || 'https://blog.alcode.ae').replace(/\/$/, '');
}

async function hmacHex(secret, raw) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function sameHex(a, b) {
  const left = String(a || '').toLowerCase();
  const right = String(b || '').toLowerCase();
  if (left.length !== right.length || left.length !== 64) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

function priceCart(booksByHandle, items) {
  if (!Array.isArray(items) || !items.length || items.length > 26) return { error: 'invalid' };
  const lines = [];
  let subtotal = 0;
  for (const item of items) {
    const handle = clean(item?.handle, 180);
    const qty = Number(item?.qty);
    const book = booksByHandle.get(handle);
    if (!book || !book.available || !Number.isInteger(qty) || qty < 1 || qty > 20) return { error: 'invalid' };
    const price = Number(book.price);
    if (!(price > 0)) return { error: 'invalid' };
    lines.push({ handle, title: book.title, qty, price });
    subtotal += price * qty;
  }
  const shipping = SHIPPING;
  const total = subtotal + shipping;
  return { lines, subtotal, shipping, total, amountFils: Math.round(total * 100) };
}

function publicOrder(row) {
  return {
    order_ref: row.order_ref,
    status: row.status,
    fulfillment: row.fulfillment,
    subtotal: row.subtotal,
    shipping: row.shipping,
    total: row.total,
    test: !!row.test,
    items: JSON.parse(row.items_json || '[]').map(item => ({ title: item.title, qty: item.qty })),
  };
}

async function ziinaFetch(env, path, init = {}) {
  const res = await fetch(ZIINA_API + path, {
    ...init,
    headers: { Authorization: `Bearer ${env.ZIINA_API_TOKEN}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function awardLoyalty(env, row, helpers) {
  if (row.loyalty_awarded) return;
  const email = String(row.email || '').toLowerCase();
  const subtotal = Number(row.subtotal) || 0;
  const orderId = 'ziina:' + row.order_ref;
  const member = email ? await env.DB.prepare('SELECT * FROM loyalty_members WHERE email = ?').bind(email).first() : null;
  const inserted = await env.DB.prepare('INSERT OR IGNORE INTO loyalty_orders (order_id, member_id, email, subtotal, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, member?.id || null, email, subtotal, 'paid', new Date().toISOString()).run();
  if (inserted.meta?.changes && member) {
    const s = await helpers.loyaltySettings(env);
    const tier = helpers.tierOf(member.year_spend + subtotal, s);
    const pts = Math.floor(subtotal * s.earn_rate * tier.mult);
    await helpers.addPoints(env, member.id, 'order', pts, 'posted', orderId, 'طلب مدفوع عبر Ziina');
    await env.DB.prepare('UPDATE loyalty_members SET year_spend = year_spend + ? WHERE id = ?').bind(subtotal, member.id).run();
    if (member.referred_by) {
      const prior = await env.DB.prepare("SELECT COUNT(*) AS n FROM loyalty_orders WHERE member_id = ? AND status = 'paid'").bind(member.id).first();
      if ((prior?.n || 0) <= 1) await helpers.addPoints(env, member.referred_by, 'referral', s.referral_bonus, 'posted', orderId, 'أول طلب لصديق');
    }
  }
  await env.DB.prepare('UPDATE ziina_orders SET loyalty_awarded = 1 WHERE id = ? AND loyalty_awarded = 0').bind(row.id).run();
}

async function notifyOwner(env, row) {
  if (row.notify_channel) return row;
  const items = JSON.parse(row.items_json || '[]').map(item => `${item.title} × ${item.qty}`).join('، ');
  const text = `طلب مدفوع ${row.order_ref}\n${row.customer_name}\n${row.phone}\n${row.email}\n${row.emirate} — ${row.address}\n${items}\nالكتب ${row.subtotal} د.إ. + شحن ${row.shipping} د.إ. = ${row.total} د.إ.`;
  const wa = `https://wa.me/971563244942?text=${encodeURIComponent(text)}`;
  let channel = 'dashboard';
  let detail = wa;
  if (env.RESEND_API_KEY) {
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'متجر الكود <info@alcode.ae>', to: ['info@alcode.ae'], subject: `طلب مدفوع ${row.order_ref}`, text }),
    });
    if (sent.ok) { channel = 'email'; detail = 'أُرسل إلى info@alcode.ae'; }
  }
  await env.DB.prepare('UPDATE ziina_orders SET notify_channel = ?, notify_detail = ?, updated_at = ? WHERE id = ? AND notify_channel IS NULL').bind(channel, detail, new Date().toISOString(), row.id).run();
  return { ...row, notify_channel: channel, notify_detail: detail };
}

async function applyZiinaStatus(env, row, intent, helpers) {
  const status = String(intent?.status || '');
  if (Number(intent?.amount) !== Number(row.amount_fils) || String(intent?.currency_code || '') !== 'AED') return row;
  const now = new Date().toISOString();
  if (status === 'completed') {
    if (row.status !== 'paid' && row.status !== 'shipped') {
      await env.DB.prepare("UPDATE ziina_orders SET status = 'paid', paid_at = ?, updated_at = ? WHERE id = ? AND status NOT IN ('paid', 'shipped')").bind(now, now, row.id).run();
    }
    const fresh = await env.DB.prepare('SELECT * FROM ziina_orders WHERE id = ?').bind(row.id).first();
    await awardLoyalty(env, fresh, helpers);
    return await notifyOwner(env, await env.DB.prepare('SELECT * FROM ziina_orders WHERE id = ?').bind(row.id).first());
  }
  if ((status === 'failed' || status === 'canceled') && row.status === 'pending') {
    await env.DB.prepare('UPDATE ziina_orders SET status = ?, updated_at = ? WHERE id = ? AND status = ?').bind(status === 'canceled' ? 'canceled' : 'failed', now, row.id, 'pending').run();
  }
  return await env.DB.prepare('SELECT * FROM ziina_orders WHERE id = ?').bind(row.id).first();
}

async function refreshFromZiina(env, row, helpers) {
  if (!ziinaReady(env) || !row?.intent_id) return row;
  const got = await ziinaFetch(env, '/payment_intent/' + encodeURIComponent(row.intent_id));
  if (!got.ok || !got.data?.id) return row;
  return await applyZiinaStatus(env, row, got.data, helpers);
}

export async function handleZiina(req, env, url, helpers) {
  const { json, readBody, allowedOrigin, limited } = helpers;
  if (url.pathname === '/pay/ziina/config' && req.method === 'GET') {
    return json(req, { configured: ziinaReady(env), test: testMode(env) });
  }

  if (url.pathname === '/pay/ziina' && req.method === 'POST') {
    if (await limited(env, req, 'pay')) return json(req, { error: 'rate' }, 429);
    if (!ziinaReady(env)) return json(req, { error: 'not-configured', message: 'الدفع المباشر عبر Ziina غير مفعّل بعد.' }, 503);
    await ensureZiinaTable(env);
    const body = await readBody(req);
    const priced = priceCart(helpers.books, body?.items);
    if (priced.error) return json(req, { error: 'invalid', message: 'تعذّر احتساب السلة من أسعار المتجر.' }, 400);
    const name = clean(body?.name, 80);
    const phone = clean(body?.phone, 24);
    const email = clean(body?.email, 120).toLowerCase();
    const emirate = clean(body?.emirate, 40);
    const address = clean(body?.address, 240);
    const note = clean(body?.note, 500);
    if (name.length < 2 || phone.length < 8 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !EMIRATES.has(emirate) || address.length < 6) {
      return json(req, { error: 'invalid', message: 'أكمل الاسم والهاتف والبريد والإمارة والعنوان.' }, 400);
    }
    const orderRef = 'AC-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + [...crypto.getRandomValues(new Uint8Array(3))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const origin = siteOrigin(req, env, allowedOrigin);
    const intentBody = {
      amount: priced.amountFils,
      currency_code: 'AED',
      message: `طلب ${orderRef} من متجر الكود`,
      success_url: `${origin}/pay/success/?intent={PAYMENT_INTENT_ID}`,
      cancel_url: `${origin}/pay/cancel/?intent={PAYMENT_INTENT_ID}`,
      failure_url: `${origin}/pay/failed/?intent={PAYMENT_INTENT_ID}`,
      test: testMode(env),
      allow_tips: false,
    };
    const created = await ziinaFetch(env, '/payment_intent', { method: 'POST', body: JSON.stringify(intentBody) });
    if (!created.ok || !created.data?.id || !created.data?.redirect_url) {
      return json(req, { error: 'ziina', message: 'تعذّر بدء الدفع عبر Ziina.' }, 502);
    }
    const now = new Date().toISOString();
    await env.DB.prepare(`INSERT INTO ziina_orders (order_ref, intent_id, status, customer_name, phone, email, emirate, address, note, items_json, subtotal, shipping, total, amount_fils, currency, test, redirect_url, created_at, updated_at)
      VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AED', ?, ?, ?, ?)`).bind(
      orderRef, created.data.id, name, phone, email, emirate, address, note || null, JSON.stringify(priced.lines),
      priced.subtotal, priced.shipping, priced.total, priced.amountFils, testMode(env) ? 1 : 0, created.data.redirect_url, now, now,
    ).run();
    return json(req, { order_ref: orderRef, redirect_url: created.data.redirect_url, total: priced.total, shipping: priced.shipping, subtotal: priced.subtotal, test: testMode(env) });
  }

  if (url.pathname === '/pay/ziina/confirm' && req.method === 'POST') {
    if (!ziinaReady(env)) return json(req, { error: 'not-configured', message: 'الدفع المباشر عبر Ziina غير مفعّل بعد.' }, 503);
    await ensureZiinaTable(env);
    const body = await readBody(req);
    const intentId = clean(body?.intent_id, 80);
    if (!intentId) return json(req, { error: 'invalid' }, 400);
    const row = await env.DB.prepare('SELECT * FROM ziina_orders WHERE intent_id = ?').bind(intentId).first();
    if (!row) return json(req, { error: 'missing' }, 404);
    const fresh = await refreshFromZiina(env, row, helpers);
    return json(req, publicOrder(fresh));
  }

  if (url.pathname === '/pay/ziina/webhook' && req.method === 'POST') {
    const raw = await req.text();
    if (!env.ZIINA_WEBHOOK_SECRET) return json(req, { error: 'not-configured' }, 503);
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    const ip = req.headers.get('CF-Connecting-IP') || '';
    if (!local && !ZIINA_IPS.has(ip)) return json(req, { error: 'ip' }, 401);
    const expected = await hmacHex(env.ZIINA_WEBHOOK_SECRET, raw);
    if (!sameHex(expected, req.headers.get('X-Hmac-Signature') || '')) return json(req, { error: 'hmac' }, 401);
    let event;
    try { event = JSON.parse(raw); } catch { return json(req, { error: 'invalid' }, 400); }
    if (event?.event !== 'payment_intent.status.updated' || !event?.data?.id) return json(req, { ok: true });
    if (!ziinaReady(env)) return json(req, { error: 'not-configured' }, 503);
    await ensureZiinaTable(env);
    const row = await env.DB.prepare('SELECT * FROM ziina_orders WHERE intent_id = ?').bind(String(event.data.id)).first();
    if (!row) return json(req, { ok: true });
    const fresh = await refreshFromZiina(env, row, helpers);
    return json(req, { ok: true, status: fresh.status });
  }

  return null;
}

export async function handleZiinaAdmin(req, env, url, helpers) {
  const { json, readBody } = helpers;
  if (url.pathname === '/mod/orders' && req.method === 'GET') {
    await ensureZiinaTable(env);
    const rows = await env.DB.prepare('SELECT * FROM ziina_orders ORDER BY id DESC LIMIT 100').all();
    return json(req, { orders: (rows.results || []).map(row => ({ ...row, items: JSON.parse(row.items_json || '[]'), test: !!row.test })) });
  }
  if (url.pathname === '/mod/orders/ship' && req.method === 'POST') {
    await ensureZiinaTable(env);
    const body = await readBody(req);
    const id = Number(body?.id);
    if (!id) return json(req, { error: 'invalid' }, 400);
    const row = await env.DB.prepare('SELECT * FROM ziina_orders WHERE id = ?').bind(id).first();
    if (!row || (row.status !== 'paid' && row.status !== 'shipped')) return json(req, { error: 'invalid' }, 400);
    const now = new Date().toISOString();
    await env.DB.prepare("UPDATE ziina_orders SET status = 'shipped', fulfillment = 'shipped', shipped_at = ?, updated_at = ? WHERE id = ?").bind(now, now, id).run();
    return json(req, { ok: true });
  }
  if (url.pathname === '/mod/orders.csv' && req.method === 'GET') {
    await ensureZiinaTable(env);
    const rows = await env.DB.prepare('SELECT * FROM ziina_orders ORDER BY id DESC LIMIT 500').all();
    const esc = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = ['order_ref', 'status', 'fulfillment', 'customer_name', 'phone', 'email', 'emirate', 'address', 'items', 'subtotal', 'shipping', 'total', 'created_at', 'paid_at', 'shipped_at'];
    const lines = [header.join(',')];
    for (const row of rows.results || []) {
      const items = JSON.parse(row.items_json || '[]').map(item => `${item.title} x ${item.qty}`).join(' | ');
      lines.push([row.order_ref, row.status, row.fulfillment, row.customer_name, row.phone, row.email, row.emirate, row.address, items, row.subtotal, row.shipping, row.total, row.created_at, row.paid_at, row.shipped_at].map(esc).join(','));
    }
    return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="ziina-orders.csv"', ...helpers.corsHeaders(req) } });
  }
  return null;
}
