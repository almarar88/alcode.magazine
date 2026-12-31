import catalog from '../catalog.json';
import summaries from '../summaries.json';
import { handleZiina, handleZiinaAdmin } from './ziina.js';

const ORIGINS = new Set([
  'https://blog.alcode.ae',
  'https://alcode.ae',
  'https://www.alcode.ae',
]);
const BOOKS = catalog.books;
const BY = new Map(BOOKS.map(b => [b.handle, b]));
const CONTACT = 'إن لم تجد الجواب هنا، راسل المتجر على واتساب ‎+971563244942 أو البريد info@alcode.ae.';
const LIMITS = {
  chat: [30, 600],
  search: [30, 600],
  pick: [8, 600],
  reviews: [3, 3600],
  newsletter: [3, 3600],
  mod: [20, 600],
  alert: [4, 3600],
  insight: [40, 600],
  similar: [20, 600],
  pay: [8, 600],
};

function allowedOrigin(origin) {
  if (!origin) return '';
  if (ORIGINS.has(origin)) return origin;
  try {
    const u = new URL(origin);
    if ((u.hostname === 'localhost' || u.hostname === '127.0.0.1') && (u.protocol === 'http:' || u.protocol === 'https:')) return origin;
  } catch {}
  return '';
}
function corsHeaders(req) {
  const origin = allowedOrigin(req.headers.get('Origin') || '');
  const h = { 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
  if (origin) h['Access-Control-Allow-Origin'] = origin;
  return h;
}
function json(req, data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(req) } });
}
function clientIp(req) {
  return req.headers.get('CF-Connecting-IP') || '0.0.0.0';
}
async function limited(env, req, bucket) {
  const [max, windowSec] = LIMITS[bucket];
  const ip = clientIp(req);
  const windowStart = Math.floor(Date.now() / 1000 / windowSec) * windowSec;
  const row = await env.DB.prepare('SELECT count FROM rate_limits WHERE ip = ? AND bucket = ? AND window_start = ?').bind(ip, bucket, windowStart).first();
  const count = row?.count || 0;
  if (count >= max) return true;
  await env.DB.prepare('INSERT INTO rate_limits (ip, bucket, window_start, count) VALUES (?, ?, ?, 1) ON CONFLICT(ip, bucket, window_start) DO UPDATE SET count = count + 1').bind(ip, bucket, windowStart).run();
  return false;
}
function publicBook(b) {
  return { handle: b.handle, title: b.title, author: b.author, price: b.price, available: b.available, cover: b.cover, variantId: b.variantId };
}
function bookText(b) {
  return `${b.title}\n${b.author}\n${(b.tags || []).join('، ')}\n${(b.description || []).join('\n')}`.slice(0, 1800);
}
async function embed(env, texts) {
  const out = await env.AI.run('@cf/baai/bge-m3', { text: texts });
  return out.data || out;
}
async function semantic(env, q, n = 6) {
  const [vec] = await embed(env, [q]);
  const found = await env.BOOKS.query(vec, { topK: n, returnMetadata: 'all' });
  return (found.matches || []).map(m => {
    const idx = /^b(\d+)$/.test(m.id) ? Number(m.id.slice(1)) : -1;
    const handle = m.metadata?.handle || BOOKS[idx]?.handle || m.id;
    return { handle, score: m.score, book: BY.get(handle) };
  }).filter(x => x.book);
}
const STOP = new Set(['في', 'من', 'على', 'عن', 'الى', 'او', 'ما', 'هل', 'كم', 'هذا', 'هذه', 'التي', 'الذي', 'كتب', 'كتاب', 'مع']);
function normAr(s) {
  return String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}
function keywordScore(q, b) {
  const hay = normAr(`${b.title} ${b.author} ${(b.tags || []).join(' ')} ${(b.description || []).join(' ')}`);
  const title = normAr(b.title);
  const toks = normAr(q).split(' ').filter(t => t.length > 2 && !STOP.has(t));
  let score = 0;
  for (const raw of toks) {
    const t = raw.endsWith('ون') && raw.length >= 4 ? raw.slice(0, -2) + 'ن' : raw;
    if (title.includes(t) || title.includes(raw)) score += 6;
    else if (hay.includes(t) || hay.includes(raw)) score += 2;
  }
  if ((normAr(q).includes('حصن') || normAr(q).includes('حصون')) && (hay.includes('حصن') || hay.includes('حصون'))) score += 8;
  return score;
}
function keywordHits(q) {
  return BOOKS.map(b => [keywordScore(q, b), b]).filter(x => x[0] > 0).sort((a, c) => c[0] - a[0]).map(x => x[1]).slice(0, 6);
}
async function blended(env, q, n = 8) {
  const sem = await semantic(env, q, n);
  const keys = keywordHits(q);
  const seen = new Set();
  const out = [];
  for (const b of keys) { seen.add(b.handle); out.push({ book: b, score: 1 }); }
  for (const x of sem) if (!seen.has(x.handle) && (x.score || 0) >= 0.4) { seen.add(x.handle); out.push(x); }
  return out.slice(0, n);
}
function contextFor(list) {
  return list.map(b => `- ${b.title} | المؤلف: ${b.author} | السعر: ${b.price} د.إ. | التوفر: ${b.available ? 'متوفر' : 'غير متوفر'} | الرابط: /book/${b.handle}/\n${(b.description || []).join(' ')}`).join('\n\n');
}
function systemPrompt(scope) {
  return `أنت مساعد متجر الكود، مكتبة مؤسسة الكود لنشر الكتب. أجب بالعربية الواضحة، أو بالإنجليزية إذا كتب الزائر بالإنجليزية. اعتمد فقط على بيانات الكتب التالية. لا تخترع كتبًا أو أسعارًا أو عدد صفحات أو وقائع غير موجودة في النص. إذا لم يكن الكتاب أو المعلومة في البيانات فقل ذلك صراحة، واقترح واتساب +971563244942 أو البريد info@alcode.ae. الشحن ثابت 25 درهمًا لكل طلب، بلا ضريبة. الدفع يتم في صفحة الدفع بمتجر الكود الرسمي على Shopify، ووسائل الدفع تظهر هناك عند إتمام الطلب. إذا رشّحت كتابًا فاذكر عنوانه كما في القائمة. لا تذكر حسابات شخصية.
${scope ? 'أجب فقط عن الكتاب المحدد ما لم يسأل الزائر عن الشحن أو الطلب.' : ''}
الكتب المتاحة للإجابة:
${scope ? contextFor([scope]) : contextFor(BOOKS)}`;
}
function serviceAnswer(q) {
  const n = q.toLowerCase();
  if (/استرجاع|إرجاع|ارجاع|\breturn/.test(n)) return 'شروط البيع والاسترجاع هي المنشورة في متجر الكود الرسمي على Shopify. هذا الموقع واجهة للتصفّح، والدفع يتم هناك. لأي استفسار عن طلب قائم راسلنا على واتساب +971563244942 أو البريد info@alcode.ae.';
  if ((/شحن|shipping/.test(n)) && !/سعر/.test(n)) return 'رسوم الشحن ثابتة: 25 درهمًا لكل طلب مهما كان عدد الكتب. لا يوجد شحن مجاني، ولا تُضاف ضريبة. المبلغ هو مجموع أسعار الكتب مضافًا إليه 25 درهمًا. عند إتمام الشراء تنتقل إلى متجر الكود الرسمي على Shopify لإدخال عنوان الشحن وإكمال الدفع.';
  if (/كيف أدفع|كيف ادفع|طريقة الدفع|وسائل الدفع|ثمن الكتب|payment|checkout|أدفع|ادفع/.test(n)) return 'عند الضغط على «إتمام الشراء» أو «اشترِ الآن» تنتقل سلتك إلى صفحة الدفع في متجر الكود الرسمي على Shopify. هناك تُدخل عنوان الشحن، وتظهر وسائل الدفع المتاحة عند إتمام الطلب. الشحن ثابت 25 درهمًا لكل طلب، بلا ضريبة. السعر والتوفّر النهائيان هما ما يظهر في صفحة الدفع.';
  if ((/تواصل|واتساب|البريد|contact|info@alcode/.test(n)) && !/كتاب|سعر/.test(n)) return 'يمكن التواصل مع متجر الكود عبر واتساب +971563244942 أو البريد info@alcode.ae.';
  return '';
}
async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function passwordOk(env, password) {
  const row = await env.DB.prepare('SELECT password_hash, salt FROM mod_auth WHERE id = 1').first();
  if (row?.password_hash) return (await hashPassword(password, row.salt)) === row.password_hash;
  return !!env.MOD_PASSWORD && password === env.MOD_PASSWORD;
}
async function sessionOk(env, req) {
  const auth = req.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return false;
  const row = await env.DB.prepare('SELECT expires_at FROM mod_sessions WHERE token_hash = ?').bind(await sha256(token)).first();
  return !!row && row.expires_at > Math.floor(Date.now() / 1000);
}
async function loyaltySettings(env) {
  return await env.DB.prepare('SELECT * FROM loyalty_settings WHERE id = 1').first() || { earn_rate: 1, signup_bonus: 50, review_bonus: 20, referral_bonus: 40, birthday_bonus: 30, daily_cap: 400, silver_spend: 500, gold_spend: 1500, silver_mult: 1.25, gold_mult: 1.5 };
}
function tierOf(spend, s) {
  if (spend >= s.gold_spend) return { id: 'gold', name: 'ذهبي', mult: s.gold_mult, next: null };
  if (spend >= s.silver_spend) return { id: 'silver', name: 'فضي', mult: s.silver_mult, next: s.gold_spend };
  return { id: 'bronze', name: 'برونزي', mult: 1, next: s.silver_spend };
}
async function loyaltyMember(env, req) {
  const auth = req.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  const row = await env.DB.prepare('SELECT member_id, expires_at FROM loyalty_sessions WHERE token_hash = ?').bind(await sha256(token)).first();
  if (!row || row.expires_at < Math.floor(Date.now() / 1000)) return null;
  return await env.DB.prepare('SELECT * FROM loyalty_members WHERE id = ?').bind(row.member_id).first();
}
async function addPoints(env, memberId, kind, points, status, ref, reason) {
  const s = await loyaltySettings(env);
  const day = new Date().toISOString().slice(0, 10);
  const used = await env.DB.prepare("SELECT COALESCE(SUM(points),0) AS n FROM loyalty_ledger WHERE member_id = ? AND created_at LIKE ? AND points > 0 AND status != 'reversed'").bind(memberId, day + '%').first();
  let give = points;
  if (give > 0) give = Math.max(0, Math.min(give, s.daily_cap - (used?.n || 0)));
  if (!give) return 0;
  await env.DB.prepare('INSERT INTO loyalty_ledger (member_id, kind, points, status, ref, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(memberId, kind, give, status, ref || null, reason || null, new Date().toISOString()).run();
  if (status === 'posted') await env.DB.prepare('UPDATE loyalty_members SET points = points + ? WHERE id = ?').bind(give, memberId).run();
  if (status === 'pending') await env.DB.prepare('UPDATE loyalty_members SET pending = pending + ? WHERE id = ?').bind(give, memberId).run();
  return give;
}
async function shopifyHmac(secret, raw, header) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw));
  const b64 = btoa(String.fromCharCode(...new Uint8Array(sig)));
  return b64 === header;
}
async function createShopifyDiscount(env, code, amount) {
  if (!env.SHOPIFY_ADMIN_TOKEN || !env.SHOPIFY_SHOP) return null;
  const res = await fetch(`https://${env.SHOPIFY_SHOP}/admin/api/2024-10/price_rules.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': env.SHOPIFY_ADMIN_TOKEN },
    body: JSON.stringify({ price_rule: { title: code, target_type: 'line_item', target_selection: 'all', allocation_method: 'across', value_type: 'fixed_amount', value: String(-Math.abs(amount)), customer_selection: 'all', usage_limit: 1, starts_at: new Date().toISOString() } }),
  });
  if (!res.ok) return null;
  const rule = await res.json();
  const id = rule?.price_rule?.id;
  if (!id) return null;
  const codeRes = await fetch(`https://${env.SHOPIFY_SHOP}/admin/api/2024-10/price_rules/${id}/discount_codes.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': env.SHOPIFY_ADMIN_TOKEN },
    body: JSON.stringify({ discount_code: { code } }),
  });
  if (!codeRes.ok) return null;
  return code;
}
async function readBody(req) {
  try { return await req.json(); } catch { return null; }
}
function clean(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().slice(0, n); }

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) });
    const origin = req.headers.get('Origin');
    if (origin && !allowedOrigin(origin)) return json(req, { error: 'origin' }, 403);

    try {
      if (url.pathname === '/health') return json(req, { ok: true, books: BOOKS.length });

      if (url.pathname.startsWith('/pay/ziina')) {
        const paid = await handleZiina(req, env, url, { json, readBody, allowedOrigin, limited, books: BY, loyaltySettings, tierOf, addPoints });
        if (paid) return paid;
      }

      if (url.pathname === '/internal/reindex' && req.method === 'POST') {
        const auth = req.headers.get('Authorization') || '';
        if (!env.MOD_PASSWORD || auth !== `Bearer ${env.MOD_PASSWORD}`) return json(req, { error: 'auth' }, 401);
        const vectors = [];
        for (let i = 0; i < BOOKS.length; i++) {
          const [values] = await embed(env, [bookText(BOOKS[i])]);
          vectors.push({ id: `b${String(i).padStart(2, '0')}`, values, metadata: { handle: BOOKS[i].handle } });
        }
        await env.BOOKS.upsert(vectors);
        return json(req, { ok: true, count: vectors.length });
      }

      if (url.pathname === '/search' && req.method === 'POST') {
        if (await limited(env, req, 'search')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const q = clean(body?.q, 180);
        if (q.length < 2) return json(req, { results: [] });
        const sem = await blended(env, q, 8);
        await env.DB.prepare('INSERT INTO insights (kind, text, created_at) VALUES (?, ?, ?)').bind('search', q, new Date().toISOString()).run();
        return json(req, { results: sem.map(x => ({ ...publicBook(x.book), score: x.score })) });
      }

      if (url.pathname === '/chat' && req.method === 'POST') {
        if (await limited(env, req, 'chat')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const messages = Array.isArray(body?.messages) ? body.messages.slice(-8) : [];
        const last = clean(messages.at(-1)?.content, 500);
        if (!last) return json(req, { error: 'empty' }, 400);
        await env.DB.prepare('INSERT INTO insights (kind, text, created_at) VALUES (?, ?, ?)').bind('ask', last.slice(0, 180), new Date().toISOString()).run();
        const canned = serviceAnswer(last);
        if (canned) {
          const headers = { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(req) };
          return new Response(`data: ${JSON.stringify({ books: [] })}\n\ndata: ${JSON.stringify({ text: canned })}\n\ndata: [DONE]\n\n`, { headers });
        }
        const scope = body?.handle ? BY.get(body.handle) : null;
        let picks = scope ? [scope] : (await blended(env, last, 5)).map(x => x.book);
        if (!scope) {
          const keys = keywordHits(last);
          for (const b of keys) if (!picks.some(x => x.handle === b.handle)) picks.unshift(b);
          picks = picks.slice(0, 5);
        }
        const askedUnknown = !scope && /كتاب|book/i.test(last) && !BOOKS.some(b => last.includes(b.title) || b.title.includes(last.replace(/[؟?]/g, '').trim()));
        const sys = systemPrompt(scope) + (askedUnknown && !picks.some(b => last.includes(b.title.slice(0, 12))) ? '\nإذا كان الزائر يسأل عن عنوان غير موجود في القائمة فقل إن هذا الكتاب غير موجود في المتجر ولا تقترح عنوانًا مخترعًا.' : '');
        const chatMessages = [{ role: 'system', content: sys }, ...messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: clean(m.content, 500) }))];
        let stream;
        try { stream = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', { stream: true, messages: chatMessages }); }
        catch { stream = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', { stream: true, messages: chatMessages }); }
        const headers = { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(req) };
        const encoder = new TextEncoder();
        const readable = new ReadableStream({
          async start(controller) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ books: picks.map(publicBook) })}\n\n`));
            const reader = stream.getReader();
            const dec = new TextDecoder();
            let buf = '';
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buf += dec.decode(value, { stream: true });
              const parts = buf.split('\n');
              buf = parts.pop() || '';
              for (const line of parts) {
                const t = line.replace(/^data:\s*/, '').trim();
                if (!t || t === '[DONE]') continue;
                try {
                  const piece = JSON.parse(t);
                  const text = piece.response || piece.choices?.[0]?.delta?.content || '';
                  if (text) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
                } catch {}
              }
            }
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
          },
        });
        return new Response(readable, { headers });
      }

      if (url.pathname === '/pick' && req.method === 'POST') {
        if (await limited(env, req, 'pick')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const interest = clean(body?.interest, 80);
        const purpose = clean(body?.purpose, 40);
        const budget = Number(body?.budget) || 0;
        const pool = BOOKS.filter(b => !budget || b.price <= budget);
        const q = `${interest} ${purpose === 'gift' ? 'هدية' : 'قراءة شخصية'}`;
        const ranked = (await blended(env, q, 10)).map(x => x.book).filter(b => pool.some(p => p.handle === b.handle)).slice(0, 4);
        const picks = (ranked.length ? ranked : pool.slice(0, 4)).map(publicBook);
        return json(req, { picks, note: picks.length ? 'اختيارات من كتب المتجر الحالية فقط.' : 'لا يوجد كتاب ضمن هذا السعر في المتجر.' });
      }

      if (url.pathname === '/reviews' && req.method === 'GET') {
        const handle = url.searchParams.get('handle') || '';
        if (!BY.has(handle)) return json(req, { reviews: [] });
        const rows = await env.DB.prepare('SELECT name, rating, body, created_at FROM reviews WHERE handle = ? AND status = ? ORDER BY id DESC LIMIT 30').bind(handle, 'approved').all();
        return json(req, { reviews: rows.results || [] });
      }

      if (url.pathname === '/reviews' && req.method === 'POST') {
        if (await limited(env, req, 'reviews')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        if (clean(body?.website, 80)) return json(req, { ok: true, pending: true });
        const handle = clean(body?.handle, 180);
        const name = clean(body?.name, 40);
        const text = clean(body?.body, 600);
        const rating = Number(body?.rating);
        if (!BY.has(handle) || name.length < 2 || text.length < 8 || !(rating >= 1 && rating <= 5)) return json(req, { error: 'invalid' }, 400);
        await env.DB.prepare('INSERT INTO reviews (handle, name, rating, body, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(handle, name, rating, text, 'pending', new Date().toISOString()).run();
        return json(req, { ok: true, pending: true });
      }

      if (url.pathname === '/summary' && req.method === 'GET') {
        const handle = url.searchParams.get('handle') || '';
        const book = BY.get(handle);
        if (!book) return json(req, { error: 'missing' }, 404);
        const cached = await env.DB.prepare('SELECT payload FROM summaries WHERE handle = ?').bind(handle).first();
        if (cached?.payload) return json(req, JSON.parse(cached.payload));
        const payload = summaries[handle] || { summary: (book.description || []).join(' '), topics: book.tags || [], places: [], people: [book.author], minutes: 1, level: 'وصف موجز', quote: (book.description || [])[0] || book.title, source: 'وصف الناشر وبيانات المتجر', generated: true };
        await env.DB.prepare('INSERT OR REPLACE INTO summaries (handle, payload, updated_at) VALUES (?, ?, ?)').bind(handle, JSON.stringify(payload), new Date().toISOString()).run();
        return json(req, payload);
      }

      if (url.pathname === '/similar' && req.method === 'POST') {
        if (await limited(env, req, 'similar')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const handle = clean(body?.handle, 180);
        const book = BY.get(handle);
        if (!book) return json(req, { books: [] });
        const found = await blended(env, `${book.title} ${(book.tags || []).join(' ')}`, 6);
        return json(req, { books: found.map(x => x.book).filter(b => b.handle !== handle).slice(0, 4).map(publicBook) });
      }

      if (url.pathname === '/gift' && req.method === 'POST') {
        if (await limited(env, req, 'pick')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const occasion = clean(body?.occasion, 60);
        const recipient = clean(body?.recipient, 60);
        const budget = Number(body?.budget) || 0;
        const pool = BOOKS.filter(b => b.available && (!budget || b.price <= budget));
        const ranked = (await blended(env, `${occasion} ${recipient}`, 8)).map(x => x.book).filter(b => pool.some(p => p.handle === b.handle)).slice(0, 3);
        const picks = (ranked.length ? ranked : pool.slice(0, 3));
        const total = picks.reduce((s, b) => s + Number(b.price), 0);
        const message = picks.length ? `هدية بمناسبة ${occasion || 'مناسبة خاصة'} إلى ${recipient || 'من تحب'}: ${picks.map(b => `«${b.title}»`).join('، ')}. من إصدارات مؤسسة الكود.` : 'لا يوجد كتاب ضمن هذا السعر.';
        return json(req, { picks: picks.map(publicBook), total, shipping: 25, message });
      }

      if (url.pathname === '/compare' && req.method === 'POST') {
        if (await limited(env, req, 'chat')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const handles = Array.isArray(body?.handles) ? body.handles.slice(0, 3) : [];
        const list = handles.map(h => BY.get(h)).filter(Boolean);
        if (list.length < 2) return json(req, { error: 'invalid' }, 400);
        const prompt = `قارن هذه الكتب لزائر المتجر اعتمادًا على البيانات فقط. لا تخترع وقائع. اختم بجملة: الأنسب يعتمد على اهتمام القارئ.\n${contextFor(list)}`;
        let verdict = '';
        try {
          const out = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', { messages: [{ role: 'user', content: prompt }] });
          verdict = clean(out.response || '', 700);
        } catch { verdict = ''; }
        if (!verdict) verdict = list.map(b => `«${b.title}»: ${(b.description || [])[0] || ''} السعر ${b.price} د.إ.`).join(' ');
        return json(req, { books: list.map(publicBook), verdict });
      }

      if (url.pathname === '/alert' && req.method === 'POST') {
        if (await limited(env, req, 'alert')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        if (clean(body?.website, 40)) return json(req, { ok: true });
        const handle = clean(body?.handle, 180);
        const email = clean(body?.email, 120).toLowerCase();
        const book = BY.get(handle);
        if (!book || book.available || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(req, { error: 'invalid' }, 400);
        await env.DB.prepare('INSERT OR IGNORE INTO stock_alerts (handle, email, created_at) VALUES (?, ?, ?)').bind(handle, email, new Date().toISOString()).run();
        return json(req, { ok: true });
      }

      if (url.pathname === '/speak' && req.method === 'POST') {
        return json(req, { fallback: true, reason: 'arabic-browser' });
      }

      if (url.pathname === '/loyalty/otp' && req.method === 'POST') {
        if (await limited(env, req, 'alert')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const email = clean(body?.email, 120).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(req, { error: 'invalid' }, 400);
        const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
        await env.DB.prepare('INSERT INTO loyalty_otp (email, code_hash, expires_at, attempts) VALUES (?, ?, ?, 0) ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0').bind(email, await sha256(code), Math.floor(Date.now() / 1000) + 600).run();
        if (env.RESEND_API_KEY) {
          await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'متجر الكود <info@alcode.ae>', to: [email], subject: 'رمز دخول نادي قرّاء الكود', text: `رمز الدخول: ${code}` }) });
          return json(req, { sent: true });
        }
        return json(req, { sent: false, reason: 'email-unconfigured' });
      }

      if (url.pathname === '/loyalty/verify' && req.method === 'POST') {
        if (await limited(env, req, 'alert')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const email = clean(body?.email, 120).toLowerCase();
        const code = clean(body?.code, 8);
        const row = await env.DB.prepare('SELECT * FROM loyalty_otp WHERE email = ?').bind(email).first();
        if (!row || row.expires_at < Math.floor(Date.now() / 1000) || row.attempts >= 5 || row.code_hash !== await sha256(code)) {
          if (row) await env.DB.prepare('UPDATE loyalty_otp SET attempts = attempts + 1 WHERE email = ?').bind(email).run();
          return json(req, { error: 'auth' }, 401);
        }
        let member = await env.DB.prepare('SELECT * FROM loyalty_members WHERE email = ?').bind(email).first();
        if (!member) {
          const ref = clean(body?.ref, 20).toUpperCase();
          const referrer = ref ? await env.DB.prepare('SELECT id FROM loyalty_members WHERE referral_code = ?').bind(ref).first() : null;
          const referral = [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
          await env.DB.prepare('INSERT INTO loyalty_members (email, phone, birthday_month, referral_code, referred_by, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(email, clean(body?.phone, 20) || null, Number(body?.birthday_month) || null, referral, referrer?.id || null, new Date().toISOString(), new Date().toISOString()).run();
          member = await env.DB.prepare('SELECT * FROM loyalty_members WHERE email = ?').bind(email).first();
          const s = await loyaltySettings(env);
          await addPoints(env, member.id, 'signup', s.signup_bonus, 'posted', null, 'مكافأة الانضمام');
        } else if (!member.verified_at) {
          await env.DB.prepare('UPDATE loyalty_members SET verified_at = ? WHERE id = ?').bind(new Date().toISOString(), member.id).run();
        }
        const token = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
        await env.DB.prepare('INSERT INTO loyalty_sessions (token_hash, member_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), member.id, Math.floor(Date.now() / 1000) + 30 * 86400).run();
        await env.DB.prepare('DELETE FROM loyalty_otp WHERE email = ?').bind(email).run();
        return json(req, { token });
      }

      if (url.pathname === '/loyalty/me' && req.method === 'GET') {
        const member = await loyaltyMember(env, req);
        if (!member) return json(req, { error: 'auth' }, 401);
        const s = await loyaltySettings(env);
        const tier = tierOf(member.year_spend, s);
        const ledger = await env.DB.prepare('SELECT kind, points, status, reason, created_at FROM loyalty_ledger WHERE member_id = ? ORDER BY id DESC LIMIT 30').bind(member.id).all();
        const rewards = await env.DB.prepare('SELECT amount, code, status, created_at FROM loyalty_rewards WHERE member_id = ? ORDER BY id DESC LIMIT 10').bind(member.id).all();
        return json(req, { email: member.email, points: member.points, pending: member.pending, year_spend: member.year_spend, tier, referral: member.referral_code, ledger: ledger.results || [], rewards: rewards.results || [], settings: { earn_rate: s.earn_rate, silver_spend: s.silver_spend, gold_spend: s.gold_spend } });
      }

      if (url.pathname === '/loyalty/redeem' && req.method === 'POST') {
        const member = await loyaltyMember(env, req);
        if (!member) return json(req, { error: 'auth' }, 401);
        const body = await readBody(req);
        const points = Number(body?.points) || 0;
        if (points < 100 || points > member.points || points % 100) return json(req, { error: 'invalid' }, 400);
        const amount = points / 10;
        const code = 'ALK' + [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
        const created = await createShopifyDiscount(env, code, amount);
        if (!created) return json(req, { error: 'shopify-unconfigured', message: 'لا يُصدر رمز خصم قبل ربط Shopify Admin API. لم تُخصم النقاط.' }, 503);
        await env.DB.prepare('UPDATE loyalty_members SET points = points - ? WHERE id = ?').bind(points, member.id).run();
        await env.DB.prepare('INSERT INTO loyalty_ledger (member_id, kind, points, status, ref, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(member.id, 'redeem', -points, 'posted', created, 'استبدال نقاط', new Date().toISOString()).run();
        await env.DB.prepare('INSERT INTO loyalty_rewards (member_id, points, amount, code, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(member.id, points, amount, created, 'issued', new Date().toISOString()).run();
        return json(req, { code: created, amount, checkout: `https://8sq2wc-ye.myshopify.com/discount/${created}` });
      }

      if (url.pathname === '/loyalty/birthday' && req.method === 'POST') {
        const member = await loyaltyMember(env, req);
        if (!member) return json(req, { error: 'auth' }, 401);
        const month = new Date().getUTCMonth() + 1;
        const year = new Date().getUTCFullYear();
        if (member.birthday_month !== month) return json(req, { error: 'month' }, 400);
        if (member.birthday_year === year) return json(req, { error: 'claimed' }, 409);
        const s = await loyaltySettings(env);
        await addPoints(env, member.id, 'birthday', s.birthday_bonus, 'posted', String(year), 'مكافأة شهر الميلاد');
        await env.DB.prepare('UPDATE loyalty_members SET birthday_year = ? WHERE id = ?').bind(year, member.id).run();
        return json(req, { ok: true });
      }

      if ((url.pathname === '/shopify/orders-paid' || url.pathname === '/shopify/refunds') && req.method === 'POST') {
        const raw = await req.text();
        if (!env.SHOPIFY_WEBHOOK_SECRET || !(await shopifyHmac(env.SHOPIFY_WEBHOOK_SECRET, raw, req.headers.get('X-Shopify-Hmac-Sha256') || ''))) return json(req, { error: 'hmac' }, 401);
        const order = JSON.parse(raw);
        const orderId = String(order.id || order.order_id || '');
        const email = String(order.email || order.contact_email || '').toLowerCase();
        const subtotal = Number(order.subtotal_price || 0);
        if (!orderId) return json(req, { error: 'invalid' }, 400);
        if (url.pathname === '/shopify/refunds') {
          const prev = await env.DB.prepare('SELECT * FROM loyalty_orders WHERE order_id = ?').bind(orderId).first();
          if (prev?.member_id && prev.status === 'paid') {
            const rows = await env.DB.prepare("SELECT id, points, status FROM loyalty_ledger WHERE member_id = ? AND ref = ? AND kind = 'order'").bind(prev.member_id, orderId).all();
            for (const row of rows.results || []) {
              if (row.status === 'posted') await env.DB.prepare('UPDATE loyalty_members SET points = MAX(0, points - ?) WHERE id = ?').bind(row.points, prev.member_id).run();
              if (row.status === 'pending') await env.DB.prepare('UPDATE loyalty_members SET pending = MAX(0, pending - ?) WHERE id = ?').bind(row.points, prev.member_id).run();
              await env.DB.prepare("UPDATE loyalty_ledger SET status = 'reversed' WHERE id = ?").bind(row.id).run();
            }
            await env.DB.prepare("UPDATE loyalty_orders SET status = 'refunded' WHERE order_id = ?").bind(orderId).run();
          }
          return json(req, { ok: true });
        }
        const member = email ? await env.DB.prepare('SELECT * FROM loyalty_members WHERE email = ?').bind(email).first() : null;
        await env.DB.prepare('INSERT OR IGNORE INTO loyalty_orders (order_id, member_id, email, subtotal, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, member?.id || null, email, subtotal, 'paid', new Date().toISOString()).run();
        if (member) {
          const s = await loyaltySettings(env);
          const tier = tierOf(member.year_spend + subtotal, s);
          const pts = Math.floor(subtotal * s.earn_rate * tier.mult);
          await addPoints(env, member.id, 'order', pts, 'posted', orderId, 'طلب مدفوع');
          await env.DB.prepare('UPDATE loyalty_members SET year_spend = year_spend + ? WHERE id = ?').bind(subtotal, member.id).run();
          if (member.referred_by) {
            const prior = await env.DB.prepare("SELECT COUNT(*) AS n FROM loyalty_orders WHERE member_id = ? AND status = 'paid'").bind(member.id).first();
            if ((prior?.n || 0) <= 1) await addPoints(env, member.referred_by, 'referral', s.referral_bonus, 'posted', orderId, 'أول طلب لصديق');
          }
        }
        return json(req, { ok: true });
      }

      if (url.pathname === '/newsletter' && req.method === 'POST') {
        if (await limited(env, req, 'newsletter')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        if (clean(body?.website, 80)) return json(req, { ok: true });
        const email = clean(body?.email, 120).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(req, { error: 'invalid' }, 400);
        await env.DB.prepare('INSERT OR IGNORE INTO newsletter (email, created_at) VALUES (?, ?)').bind(email, new Date().toISOString()).run();
        return json(req, { ok: true });
      }

      if (url.pathname === '/mod/login' && req.method === 'POST') {
        if (await limited(env, req, 'mod')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const password = String(body?.password || '');
        if (!password || !(await passwordOk(env, password))) return json(req, { error: 'auth' }, 401);
        const token = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
        await env.DB.prepare('INSERT INTO mod_sessions (token_hash, expires_at) VALUES (?, ?)').bind(await sha256(token), Math.floor(Date.now() / 1000) + 8 * 3600).run();
        return json(req, { token });
      }

      if (url.pathname.startsWith('/mod/')) {
        if (await limited(env, req, 'mod')) return json(req, { error: 'rate' }, 429);
        if (!(await sessionOk(env, req))) return json(req, { error: 'auth' }, 401);
        if (url.pathname.startsWith('/mod/orders')) {
          const admin = await handleZiinaAdmin(req, env, url, { json, readBody, corsHeaders });
          if (admin) return admin;
        }
        if (url.pathname === '/mod/password' && req.method === 'POST') {
          const body = await readBody(req);
          const current = String(body?.current || '');
          const next = String(body?.next || '');
          if (next.length < 12 || !(await passwordOk(env, current))) return json(req, { error: 'invalid' }, 400);
          const salt = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
          const password_hash = await hashPassword(next, salt);
          await env.DB.prepare('INSERT INTO mod_auth (id, password_hash, salt, updated_at) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET password_hash = excluded.password_hash, salt = excluded.salt, updated_at = excluded.updated_at').bind(password_hash, salt, new Date().toISOString()).run();
          await env.DB.prepare('DELETE FROM mod_sessions').run();
          return json(req, { ok: true });
        }
        if (url.pathname === '/mod/loyalty' && req.method === 'GET') {
          const members = await env.DB.prepare('SELECT id, email, points, pending, year_spend, referral_code, created_at FROM loyalty_members ORDER BY id DESC LIMIT 50').all();
          const settings = await loyaltySettings(env);
          return json(req, { members: members.results || [], settings });
        }
        if (url.pathname === '/mod/loyalty/adjust' && req.method === 'POST') {
          const body = await readBody(req);
          const id = Number(body?.id);
          const points = Number(body?.points);
          const reason = clean(body?.reason, 160);
          if (!id || !points || reason.length < 3) return json(req, { error: 'invalid' }, 400);
          await env.DB.prepare('UPDATE loyalty_members SET points = MAX(0, points + ?) WHERE id = ?').bind(points, id).run();
          await env.DB.prepare('INSERT INTO loyalty_ledger (member_id, kind, points, status, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, 'adjust', points, 'posted', reason, new Date().toISOString()).run();
          return json(req, { ok: true });
        }
        if (url.pathname === '/mod/loyalty/settings' && req.method === 'POST') {
          const body = await readBody(req);
          await env.DB.prepare('UPDATE loyalty_settings SET earn_rate = ?, silver_spend = ?, gold_spend = ?, daily_cap = ? WHERE id = 1').bind(Number(body?.earn_rate) || 1, Number(body?.silver_spend) || 500, Number(body?.gold_spend) || 1500, Number(body?.daily_cap) || 400).run();
          return json(req, { ok: true });
        }
        if (url.pathname === '/mod/loyalty/mock-order' && req.method === 'POST') {
          const body = await readBody(req);
          const email = clean(body?.email, 120).toLowerCase();
          const subtotal = Number(body?.subtotal) || 0;
          let member = await env.DB.prepare('SELECT * FROM loyalty_members WHERE email = ?').bind(email).first();
          if (!member || subtotal <= 0) return json(req, { error: 'invalid' }, 400);
          const orderId = 'mock-' + Date.now();
          const s = await loyaltySettings(env);
          const tier = tierOf(member.year_spend + subtotal, s);
          const pts = Math.floor(subtotal * s.earn_rate * tier.mult);
          await env.DB.prepare('INSERT INTO loyalty_orders (order_id, member_id, email, subtotal, status, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(orderId, member.id, email, subtotal, 'paid', new Date().toISOString()).run();
          await addPoints(env, member.id, 'order', pts, 'posted', orderId, 'طلب تجريبي مدفوع');
          await env.DB.prepare('UPDATE loyalty_members SET year_spend = year_spend + ? WHERE id = ?').bind(subtotal, member.id).run();
          return json(req, { ok: true, points: pts, orderId });
        }
        if (url.pathname === '/mod/loyalty/session' && req.method === 'POST') {
          const body = await readBody(req);
          const email = clean(body?.email, 120).toLowerCase();
          let member = await env.DB.prepare('SELECT * FROM loyalty_members WHERE email = ?').bind(email).first();
          if (!member) {
            const referral = [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
            await env.DB.prepare('INSERT INTO loyalty_members (email, phone, birthday_month, referral_code, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(email, clean(body?.phone, 20) || null, Number(body?.birthday_month) || null, referral, new Date().toISOString(), new Date().toISOString()).run();
            member = await env.DB.prepare('SELECT * FROM loyalty_members WHERE email = ?').bind(email).first();
            const s = await loyaltySettings(env);
            await addPoints(env, member.id, 'signup', s.signup_bonus, 'posted', null, 'مكافأة الانضمام');
          }
          const token = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
          await env.DB.prepare('INSERT INTO loyalty_sessions (token_hash, member_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), member.id, Math.floor(Date.now() / 1000) + 86400).run();
          return json(req, { token });
        }
        if (url.pathname === '/mod/insights' && req.method === 'GET') {
          const searches = await env.DB.prepare('SELECT text, COUNT(*) AS n FROM insights WHERE kind = ? GROUP BY text ORDER BY n DESC LIMIT 12').bind('search').all();
          const asks = await env.DB.prepare('SELECT text, COUNT(*) AS n FROM insights WHERE kind = ? GROUP BY text ORDER BY n DESC LIMIT 12').bind('ask').all();
          return json(req, { searches: searches.results || [], asks: asks.results || [] });
        }
        if (url.pathname === '/mod/reviews' && req.method === 'GET') {
          const rows = await env.DB.prepare('SELECT id, handle, name, rating, body, status, created_at FROM reviews WHERE status = ? ORDER BY id DESC LIMIT 50').bind('pending').all();
          return json(req, { reviews: rows.results || [] });
        }
        if (url.pathname === '/mod/reviews' && req.method === 'POST') {
          const body = await readBody(req);
          const id = Number(body?.id);
          const status = body?.status === 'approved' ? 'approved' : body?.status === 'rejected' ? 'rejected' : '';
          if (!id || !status) return json(req, { error: 'invalid' }, 400);
          await env.DB.prepare('UPDATE reviews SET status = ? WHERE id = ?').bind(status, id).run();
          return json(req, { ok: true });
        }
      }

      return json(req, { error: 'not found' }, 404);
    } catch (err) {
      return json(req, { error: 'unavailable', detail: String(err?.message || err).slice(0, 180) }, 503);
    }
  },
};
