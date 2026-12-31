// Build-time notes derived only from catalog description, collection, and sibling titles.
const clean = s => String(s || '').replace(/[\u200b\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();
const label = /^(وصف الكتاب|لماذا تقتني هذا الكتاب)\s*:?\s*$/;
const skip = p => !p || label.test(p) || /^الطبعة /.test(p) || /^صادر عن /.test(p);

function kindOf(text) {
  if (/ديوان|قصائد/.test(text)) return 'ديوان شعري';
  if (/بحور الشعر|قصيدة/.test(text)) return 'دراسة أو شرح شعري';
  if (/رحلة|رحلات/.test(text)) return 'نص رحلة';
  if (/تقارير/.test(text)) return 'تقارير';
  if (/مقالات/.test(text)) return 'مقالات';
  if (/لوحات/.test(text)) return 'لوحات ونص توضيحي';
  if (/تحقيق|حققه|حققهما|دراسة وتحقيق|بعناية/.test(text)) return 'نص محقَّق';
  return '';
}
function scopeOf(text) {
  const years = text.match(/\d{3,4}\s*[-–]\s*\d{3,4}|\d{4}/g) || [];
  const places = ['أبوظبي', 'الظفرة', 'الخليج', 'الكويت', 'الزبارة', 'البصرة', 'بغداد', 'مسقط', 'مكة', 'البحرين', 'أصفهان', 'فارس', 'ليوا', 'البريمي', 'صحار'].filter(p => text.includes(p));
  return { years: [...new Set(years)].slice(0, 3), places: [...new Set(places)].slice(0, 4) };
}

export function notesFor(book, books, collections) {
  const parts = (book.description || []).map(clean).filter(p => !skip(p));
  const desc = parts.join(' ');
  const colTitles = (book.collections || []).map(h => collections.find(c => c.handle === h)?.title).filter(Boolean);
  const siblings = books.filter(b => b.handle !== book.handle && (b.collections || []).some(c => (book.collections || []).includes(c))).slice(0, 3);
  const kind = kindOf(`${book.title} ${desc}`);
  const scope = scopeOf(`${book.title} ${desc}`);
  const short = desc.length < 140;
  const bits = [];
  if (colTitles.length) bits.push(`هذا الكتاب لمن يتابع ${colTitles.join(' و')} في إصدارات مؤسسة الكود.`);
  if (scope.places.length || scope.years.length) bits.push(`يذكر الوصف ${[scope.places.join(' و'), scope.years.length ? `الفترة ${scope.years.join('، ')}` : ''].filter(Boolean).join('، ')}.`);
  if (kind) bits.push(`والمادة المذكورة فيه: ${kind}.`);
  if (desc) bits.push(desc);
  if (!short && siblings.length) bits.push(`ويتصل بكتب أخرى في التصنيف نفسه، منها ${siblings.map(b => `«${b.title}»`).join('، ')}.`);
  const faqs = [];
  if (scope.places.length || scope.years.length) faqs.push({ q: 'ما الفترة أو الأماكن التي يذكرها الوصف؟', a: [scope.places.join('، '), scope.years.join('، ')].filter(Boolean).join(' — ') + '.' });
  if (kind) faqs.push({ q: 'ما نوع المادة في هذا الكتاب؟', a: `${kind}. ${parts[0]}` });
  if (colTitles.length) faqs.push({ q: 'في أي تصنيف يظهر؟', a: `ضمن ${colTitles.join(' و')} في متجر الكود.` });
  if (!short && siblings.length >= 2) faqs.push({ q: 'ما كتب أخرى في التصنيف نفسه؟', a: siblings.map(b => `«${b.title}»`).join('، ') + '.' });
  return { why: bits.join(' '), faqs: faqs.slice(0, short ? 2 : 4), source: 'وصف الناشر وتصنيف المتجر' };
}

export function buildNotes(books, collections = []) {
  return Object.fromEntries(books.map(b => [b.handle, notesFor(b, books, collections)]));
}
