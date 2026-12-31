// Grounded one-minute summaries from catalog description, collection, and sibling titles only.
const clean = s => String(s || '').replace(/[\u200b\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();
const PLACES = ['أبوظبي', 'الظفرة', 'الخليج', 'الكويت', 'الزبارة', 'البصرة', 'بغداد', 'مسقط', 'مكة', 'البحرين', 'أصفهان', 'فارس', 'ليوا', 'البريمي', 'صحار', 'جزيرة أبوظبي'];

export function summaryFor(book, books, collections) {
  const desc = (book.description || []).map(clean).filter(p => p && !/^الطبعة /.test(p) && !/^صادر عن /.test(p) && !/^(وصف الكتاب|لماذا تقتني)/.test(p)).join(' ');
  const cols = (book.collections || []).map(h => collections.find(c => c.handle === h)?.title).filter(Boolean);
  const places = PLACES.filter(p => `${book.title} ${desc}`.includes(p));
  const people = [...new Set([book.author, ...((desc.match(/[\u0600-\u06FF]{3,}(?:\s+[\u0600-\u06FF]{2,}){1,3}/g) || []).filter(x => /ثيسيجر|ماليسون|ريندل|بارجر|لوريمر|ديكسون|مايلز|الجلاهمة/.test(x)))])].slice(0, 4);
  const topics = [...new Set([...(book.tags || []), ...cols])].slice(0, 6);
  const related = books.filter(b => b.handle !== book.handle && (b.collections || []).some(c => (book.collections || []).includes(c))).slice(0, 2).map(b => b.title);
  const words = desc.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 140) || 1);
  const quote = (desc.split(/(?<=[.؟!])\s+/).find(s => s.length > 40 && s.length < 180) || desc).slice(0, 180);
  const summary = [desc, cols.length ? `التصنيف: ${cols.join('، ')}.` : '', related.length ? `كتب قريبة في التصنيف: ${related.join('، ')}.` : ''].filter(Boolean).join(' ');
  return { summary, topics, places, people, minutes, level: words > 80 ? 'وصف متوسط' : 'وصف موجز', quote, source: 'وصف الناشر وبيانات المتجر', generated: true };
}

export function buildSummaries(books, collections) {
  return Object.fromEntries(books.map(b => [b.handle, summaryFor(b, books, collections)]));
}
