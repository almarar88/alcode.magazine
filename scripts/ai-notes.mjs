// Build-time notes derived only from catalog title, author, price, and publisher description.
const clean = s => String(s || '').replace(/[\u200b\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();
const label = /^(وصف الكتاب|لماذا تقتني هذا الكتاب)\s*:?\s*$/;
const skip = p => !p || label.test(p) || /^الطبعة /.test(p) || /^صادر عن /.test(p);

export function notesFor(book) {
  const parts = (book.description || []).map(clean).filter(p => !skip(p));
  const why = (parts[0] || book.title).slice(0, 320);
  const extra = parts.find(p => p !== why && p.length > 40);
  const faqs = [
    { q: 'ما موضوع هذا الكتاب؟', a: why },
    ...(extra ? [{ q: 'ماذا يذكر وصف الناشر أيضًا؟', a: extra }] : []),
    { q: 'ما الاسم المسجّل في المتجر؟', a: book.author },
    { q: 'كم سعره؟', a: `${Math.round(Number(book.price))} د.إ.، ويُضاف شحن ثابت 25 د.إ. للطلب، بلا ضريبة.` },
  ];
  return { why, faqs, source: 'وصف الناشر في بيانات المتجر' };
}

export function buildNotes(books) {
  return Object.fromEntries(books.map(b => [b.handle, notesFor(b)]));
}
