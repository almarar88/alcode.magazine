import { Link } from '../router';
import { featured, newest, byHandle, type Book } from '../data';
import { Carousel, RecentRow, SecHead } from '../ui';
import { AuthorTeaser } from './Author';
import { TrustStrip } from '../extras3';
import { HowToOrder } from '../extras5';
import { OtherThemes, Sadu } from '../extras6';
import { FollowCTA } from '../extras7';
import { HouseHero, NewestShelf, CollectionIndex, ArchiveGrid, HouseClose } from '../house';
import { PickedForYou } from '../wave2';
import { Newsletter } from '../assistant';
import { BecauseYouViewed, NewsBanner } from '../wave4';
import { CoverMarquee, VelocityStrip } from '../design';

export default function Home() {
  const fe = featured.map(byHandle).filter(Boolean) as Book[];
  const nw = newest().slice(0, 12);
  const pick = fe.filter(b => !nw.includes(b)).slice(0, 10);
  return <main id="main" className="home-flow">
    <HouseHero />
    <CoverMarquee />
    <VelocityStrip />
    <NewsBanner />
    <Sadu />
    <NewestShelf />
    <div className="home-block mx-auto max-w-[1320px] px-4 sm:px-6"><TrustStrip /></div>
    <CollectionIndex />
    <OtherThemes />
    <ArchiveGrid />
    <AuthorTeaser />
    <HowToOrder />
    {pick.length > 0 && <section aria-labelledby="fe" className="home-block mx-auto max-w-[1320px] px-4 sm:px-6">
      <SecHead id="fe" title="مختارات المتجر" to="books/" more="كل الكتب" />
      <div className="mt-4"><Carousel items={pick} label="مختارات المتجر" /></div>
    </section>}
    <BecauseYouViewed />
    <PickedForYou />
    <div className="home-block mx-auto max-w-[1320px] px-4 sm:px-6"><RecentRow /></div>
    <section className="home-block mx-auto flex max-w-[1320px] flex-wrap gap-2 px-4 sm:px-6" aria-label="أدوات المتجر">
      <Link to="pick/" className="ink-btn">اختر لي كتابًا</Link>
      <Link to="ask/" className="ghost-btn">اسأل مساعد الكود</Link>
      <Link to="gift/" className="ghost-btn">اختيار هدية</Link>
      <Link to="compare/" className="ghost-btn">مقارنة الكتب</Link>
      <Link to="map/" className="ghost-btn">خريطة الأماكن</Link>
      <Link to="club/" className="ghost-btn">نادي قرّاء الكود</Link>
    </section>
    <Newsletter />
    <HouseClose />
    <FollowCTA />
  </main>;
}
