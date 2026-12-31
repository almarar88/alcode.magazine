export const API = 'https://alcode-store-api.amlab-q7.workers.dev';

export async function api(path: string, body?: unknown, ms = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(API + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } finally { clearTimeout(t); }
}

export async function apiStream(path: string, body: unknown, onEvent: (ev: any) => void) {
  const res = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok || !res.body) throw new Error(String(res.status));
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const parts = buf.split('\n\n');
    buf = parts.pop() || '';
    for (const part of parts) {
      const line = part.replace(/^data:\s*/, '').trim();
      if (!line || line === '[DONE]') continue;
      try { onEvent(JSON.parse(line)); } catch {}
    }
  }
}

export function speechSupported() {
  return typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export function listenArabic(onText: (text: string) => void, onEnd: () => void) {
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = 'ar-AE';
  rec.interimResults = false;
  rec.onresult = (e: any) => onText(e.results?.[0]?.[0]?.transcript || '');
  rec.onend = onEnd;
  rec.onerror = onEnd;
  rec.start();
  return rec;
}
