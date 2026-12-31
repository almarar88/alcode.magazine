import { useEffect, useRef } from 'react';
import { usePath } from './router';
import { Header, Footer } from './chrome';
import { byHandle, collections } from './data';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import BookPage from './pages/Book';
import Cart from './pages/Cart';
import Wishlist from './pages/Wishlist';
import NotFound from './pages/NotFound';
import Author from './pages/Author';
import { BackToTop } from './extras2';
import { BottomNav } from './extras7';
import { ScrollFilament, useV4Reveal } from './v3';
import { ThemePage, ThemesIndex, themes } from './extras6';
import { About, Contact, Privacy, Terms, Help, Shipping, Returns } from './pages/Static';
import { AuthorsIndex, AuthorCatalog } from './pages/Authors';
import { CollectionsPage, PageFade } from './wave2';
import { AskPage, Assistant, Moderate, Picker } from './assistant';
import { ComparePage, GiftPage, IndexPage, InstallPrompt, LibraryPage, MapPage, NewsPage, ReadSample, TrackPage } from './wave4';
import { ClubPage, ClubTerms } from './loyalty';
import { CheckoutPage, PayCancel, PayFailed, PaySuccess } from './checkout';
import { DragProvider } from './design';
import { useWishlist } from './store';
import { LayoutGroup } from 'motion/react';
const SITE = 'متجر الكود للكتب';
const TITLES: Record<string, string> = { books: 'كل الكتب', author: 'عن المؤلف علي أحمد الكندي المرر', authors: 'المؤلفون', collections: 'التصنيفات والمجموعات', cart: 'سلة التسوق', wishlist: 'قائمة الأمنيات', about: 'عن الدار', contact: 'تواصل معنا', help: 'الشحن والدفع والأسئلة الشائعة', faq: 'الأسئلة الشائعة', shipping: 'الشحن', returns: 'الاسترجاع', privacy: 'سياسة الخصوصية', terms: 'شروط الاستخدام', ask: 'مساعد الكود', pick: 'اختر لي كتابًا', moderate: 'مراجعة الآراء', gift: 'اختيار هدية', compare: 'مقارنة الكتب', map: 'خريطة الأماكن', library: 'مكتبتي', track: 'تتبّع الطلب', news: 'الأخبار والإصدارات', index: 'فهرس العناوين', read: 'اقرأ عينة', club: 'نادي قرّاء الكود', checkout: 'الدفع المباشر', pay: 'نتيجة الدفع' };
function route(path: string) {
  const [a, b] = path.split('/');
  switch (a) {
    case '': return <Home />;
    case 'books': return <Catalog />;
    case 'collection': return collections.some(c => c.handle === b) ? <Catalog key={b} collection={b} /> : <NotFound />;
    case 't': return !b ? <ThemesIndex /> : themes.some(t => t.slug === b) ? <ThemePage key={b} slug={b} /> : <NotFound />;
    case 'collections': return <CollectionsPage />;
    case 'book': return <BookPage handle={b} />;
    case 'author': return <Author />;
    case 'authors': return b ? <AuthorCatalog name={b} /> : <AuthorsIndex />;
    case 'cart': return <Cart />;
    case 'checkout': return <CheckoutPage />;
    case 'pay': return b === 'success' ? <PaySuccess /> : b === 'cancel' ? <PayCancel /> : b === 'failed' ? <PayFailed /> : <NotFound />;
    case 'wishlist': return <Wishlist />;
    case 'about': return <About />;
    case 'contact': return <Contact />;
    case 'help': return <Help />;
    case 'faq': return <Help />;
    case 'shipping': return <Shipping />;
    case 'returns': return <Returns />;
    case 'privacy': return <Privacy />;
    case 'terms': return <Terms />;
    case 'ask': return <AskPage />;
    case 'pick': return <Picker />;
    case 'moderate': return <Moderate />;
    case 'gift': return <GiftPage />;
    case 'compare': return <ComparePage />;
    case 'map': return <MapPage />;
    case 'library': return <LibraryPage />;
    case 'track': return <TrackPage />;
    case 'news': return <NewsPage />;
    case 'index': return <IndexPage />;
    case 'read': return <ReadSample handle={b} />;
    case 'club': return b === 'terms' ? <ClubTerms /> : <ClubPage />;
    default: return <NotFound />;
  }
}
function titleFor(path: string) {
  const [a, b] = path.split('/');
  if (a === 'book') return byHandle(b)?.title; if (a === 't') return b ? themes.find(t => t.slug === b)?.title : 'مجموعات مختارة'; if (a === 'collection') return collections.find(c => c.handle === b)?.title; if (a === 'authors' && b) return decodeURIComponent(b) === 'ali-alkindi' ? 'علي أحمد الكندي المرر' : decodeURIComponent(b); return TITLES[a];
}
export default function App() {
  const path = usePath(); const first = useRef(true);
  useV4Reveal(path);
  useEffect(() => { if (first.current) { first.current = false; return; }
    const t = setTimeout(() => { const gc = (window as any).goatcounter; if (gc?.count) gc.count({ path: location.pathname + location.search, title: document.title }); }, 300); return () => clearTimeout(t); }, [path]);
  useEffect(() => { const t = titleFor(path); document.title = t ? `${t} — ${SITE}` : `${SITE} · Alcode Books`; }, [path]);
  const wish = useWishlist();
  return <DragProvider onReorder={(list, from, to) => { if (list === 'wishlist') wish.reorder(from, to); if (list === 'compare') dispatchEvent(new CustomEvent('alcode-compare-reorder', { detail: { from, to } })); }}>
    <a href="#main" className="skip">تخطَّ إلى المحتوى</a>
    <ScrollFilament />
    <Header path={path} />
    <InstallPrompt />
    <LayoutGroup><PageFade path={path} first={first.current}>{route(path)}</PageFade></LayoutGroup>
    <Footer />
    <BackToTop />
    <BottomNav path={path} />
    {path !== 'ask' && path !== 'moderate' && <Assistant />}
  </DragProvider>;
}
