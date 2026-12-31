import catalog from '../catalog.json';

const ORIGINS = new Set([
  'https://blog.alcode.ae',
  'https://alcode.ae',
  'https://www.alcode.ae',
]);
const BOOKS = catalog.books;
const BY = new Map(BOOKS.map(b => [b.handle, b]));
const CONTACT = 'إن لم تجد الجواب هنا، راسل المتجر على واتساب ‎+971563244942 أو البريد info@alcode.ae.';
const LIMITS = {
  chat: [12, 600],
  search: [30, 600],
  pick: [8, 600],
  reviews: [3, 3600],
  newsletter: [3, 3600],
  mod: [20, 600],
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
  return `أنت مساعد متجر الكود، مكتبة مؤسسة الكود لنشر الكتب. أجب بالعربية الواضحة، أو بالإنجليزية إذا كتب الزائر بالإنجليزية. اعتمد فقط على بيانات الكتب التالية. لا تخترع كتبًا أو أسعارًا أو عدد صفحات أو وقائع غير موجودة في النص. إذا لم يكن الكتاب أو المعلومة في البيانات فقل ذلك صراحة، واقترح واتساب +971563244942 أو البريد info@alcode.ae. الشحن ثابت 25 درهمًا لكل طلب، بلا ضريبة، والدفع يتم على متجر الكود الرسمي. لا تذكر حسابات شخصية.
${scope ? 'أجب فقط عن الكتاب المحدد ما لم يسأل الزائر عن الشحن أو الطلب.' : ''}
الكتب المتاحة للإجابة:
${scope ? contextFor([scope]) : contextFor(BOOKS)}`;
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
        return json(req, { results: sem.map(x => ({ ...publicBook(x.book), score: x.score })) });
      }

      if (url.pathname === '/chat' && req.method === 'POST') {
        if (await limited(env, req, 'chat')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        const messages = Array.isArray(body?.messages) ? body.messages.slice(-8) : [];
        const last = clean(messages.at(-1)?.content, 500);
        if (!last) return json(req, { error: 'empty' }, 400);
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

      if (url.pathname === '/newsletter' && req.method === 'POST') {
        if (await limited(env, req, 'newsletter')) return json(req, { error: 'rate' }, 429);
        const body = await readBody(req);
        if (clean(body?.website, 80)) return json(req, { ok: true });
        const email = clean(body?.email, 120).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(req, { error: 'invalid' }, 400);
        await env.DB.prepare('INSERT OR IGNORE INTO newsletter (email, created_at) VALUES (?, ?)').bind(email, new Date().toISOString()).run();
        return json(req, { ok: true });
      }

      if (url.pathname.startsWith('/mod/')) {
        if (await limited(env, req, 'mod')) return json(req, { error: 'rate' }, 429);
        const auth = req.headers.get('Authorization') || '';
        if (!env.MOD_PASSWORD || auth !== `Bearer ${env.MOD_PASSWORD}`) return json(req, { error: 'auth' }, 401);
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
