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

export default function Home() {
  const fe = featured.map(byHandle).filter(Boolean) as Book[];
  const nw = newest().slice(0, 12);
  const pick = fe.filter(b => !nw.includes(b)).slice(0, 10);
  return <main id="main" className="home-flow">
    <HouseHero />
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
    <PickedForYou />
    <div className="home-block mx-auto max-w-[1320px] px-4 sm:px-6"><RecentRow /></div>
    <HouseClose />
    <FollowCTA />
  </main>;
}
