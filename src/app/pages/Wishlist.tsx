import { Illo } from '../extras5';
import { Link } from '../router';
import { byHandle, type Book } from '../data';
import { useWishlist } from '../store';
import { PageHead, BookCard } from '../ui';
import { Price } from '../price';
import { SortList, SortRow } from '../design';
export default function Wishlist() {
  const { list } = useWishlist(); const items = list.map(byHandle).filter(Boolean) as Book[];
  return <main id="main"><PageHead kicker="المتجر" title="قائمة الأمنيات" desc="تُحفظ هذه القائمة في متصفحك فقط. اسحب لإعادة الترتيب، أو أفلت الغلاف على السلة." />
    <div className="mx-auto max-w-[1320px] px-4 pt-8 sm:px-6">{items.length ? <SortList ids={items.map(b => b.handle)} list="wishlist"><ul className="grid gap-4">{items.map(b => <SortRow key={b.handle} id={b.handle} list="wishlist"><BookCard b={b} list /><p className="sr-only"><Price value={b.price} /></p></SortRow>)}</ul></SortList> : <div className="empty-panel rounded-3xl border border-[var(--border)] bg-[var(--card)] p-8"><Illo name="reading" /><p className="mt-4 text-lg">لم تضف كتبًا بعد.</p><Link to="books/" className="ink-btn mt-5">تصفّح الكتب</Link></div>}</div>
  </main>;
}
