import { Link, navigate } from './router';
import data from '../generated/store.json';
import { books, collections, newest, byHandle, asset, type Book } from './data';
import { Cover } from './ui';
import { Price } from './price';
import { LogoMark } from './art';
import { HeroReveal, Magnetic, useArchiveReveal } from './wave2';
import { AnimatedContent } from '../vendor/react-bits/AnimatedContent';
import { ShimmerButton } from '../vendor/magicui/shimmer-button';

type Inside = { src: string; sm: string; md?: string; w: number; h: number; caption: string; handle: string };
const inside = (data as { inside: Inside[] }).inside;
const short = (h: string) => (byHandle(h)?.title || '').split(/[:،(]/)[0].trim();

const HERO_PLATES = [
  'inside/07-qasr_alhosn.webp',
  'inside/01-zubara.webp',
  'inside/18-irtihal.webp',
];

/** Publishing-house opening: identity, newest complete cover, real pages from the books. */
export function HouseHero() {
  const lead = newest()[0];
  const plates = HERO_PLATES.map(src => inside.find(i => i.src === src)).filter(Boolean) as Inside[];
  return (
    <section className="house-hero" aria-labelledby="house-hero-h">
      <div className="house-hero-in">
        <div className="house-hero-copy">
          <p className="house-kicker"><LogoMark className="house-mark" />مؤسسة الكود لنشر الكتب</p>
          <h1 id="house-hero-h" className="house-title"><HeroReveal>ذاكرة الخليج</HeroReveal><br /><HeroReveal delay={0.08}><span>بين دفّتين</span></HeroReveal></h1>
          <p className="house-lead">{books.length} كتابًا في تاريخ الخليج العربي والظفرة وأبوظبي وأدب الرحلات والشعر. الأغلفة كما طُبعت، والأسعار من المتجر الرسمي.</p>
          <div className="house-cta">
            <Magnetic><ShimmerButton onClick={() => navigate('books/')}>تصفّح كل الكتب</ShimmerButton></Magnetic>
            <Magnetic><Link to="collections/" className="v3-btn-ghost">التصنيفات</Link></Magnetic>
            <Magnetic><Link to="shipping/" className="v3-btn-ghost">الشحن 25 د.إ.</Link></Magnetic>
          </div>
        </div>
        {lead && (
          <figure className="house-lead-book">
            <AnimatedContent className="house-lead-cover">
              <Link to={`book/${lead.handle}/`} aria-label={`${lead.title} — أحدث إصدار`}>
                <Cover b={lead} size="lg" eager morph />
              </Link>
            </AnimatedContent>
            <figcaption>
              <span className="house-flag">أحدث إصدار</span>
              <Link to={`book/${lead.handle}/`}>{lead.title}</Link>
              <span className="house-lead-meta">{lead.author} · <Price value={lead.price} /></span>
            </figcaption>
          </figure>
        )}
      </div>
      {plates.length > 0 && (
        <ul className="house-plates" aria-label="صور من داخل الكتب">
          {plates.map(im => (
            <li key={im.src}>
              <Link to={`book/${im.handle}/`}>
                <img src={asset(im.sm)} alt={`${im.caption}، من كتاب ${short(im.handle)}`} width={im.w} height={im.h} loading="eager" decoding="async" />
                <span className="house-plate-cap">{im.caption}</span>
                <span className="house-plate-src">من «{short(im.handle)}»</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Newest titles as a quiet shelf of complete covers. */
export function NewestShelf() {
  const items = newest().slice(0, 8);
  return (
    <section aria-labelledby="new-h" className="house-block mx-auto max-w-[1320px] px-4 sm:px-6">
      <div className="sec-head">
        <div>
          <h2 id="new-h" className="sec">وصل حديثًا</h2>
          <p className="sec-sub">أحدث ما أُضيف إلى المتجر</p>
        </div>
        <Link to="books/?sort=new" className="sec-more">كل الكتب</Link>
      </div>
      <ul className="house-shelf">
        {items.map((b, i) => (
          <li key={b.handle}>
            <Link to={`book/${b.handle}/`} className="house-shelf-card">
              <Cover b={b} eager={i < 4} />
              <h3>{b.title}</h3>
              <p>{b.author}</p>
              <Price value={b.price} className="text-lg font-bold" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Four real Shopify collections, each with a complete cover. */
export function CollectionIndex() {
  return (
    <section aria-labelledby="cols-h" className="house-block mx-auto max-w-[1320px] px-4 sm:px-6">
      <div className="sec-head">
        <div>
          <h2 id="cols-h" className="sec">رفوف الدار</h2>
          <p className="sec-sub">التصنيفات كما هي في متجر الكود الرسمي</p>
        </div>
        <Link to="books/" className="sec-more">كل الكتب</Link>
      </div>
      <ul className="house-cols">
        {collections.map(c => {
          const items = books.filter(b => b.collections.includes(c.handle));
          const lead = items[0];
          return (
            <li key={c.handle}>
              <Link to={`collection/${c.handle}/`} className="house-col">
                {lead && <Cover b={lead} />}
                <div>
                  <p className="house-col-n">{items.length} {items.length > 10 || items.length < 3 ? 'كتابًا' : 'كتب'}</p>
                  <h3>{c.title}</h3>
                  {c.description?.[0] && <p>{c.description[0]}</p>}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Interior photographs and documents, captioned, each linking to its book. */
export function ArchiveGrid() {
  useArchiveReveal();
  return (
    <section aria-labelledby="inside-h" className="house-archive">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="sec-head">
          <div>
            <h2 id="inside-h" className="sec">من داخل الكتب</h2>
            <p className="sec-sub">صور وخرائط ووثائق من صفحات الإصدارات. كل صورة تفتح كتابها.</p>
          </div>
        </div>
        <ul className="house-archive-grid">
          {inside.map(im => (
            <li key={im.src}>
              <Link to={`book/${im.handle}/`}>
                <img src={asset(im.sm)} alt={`${im.caption}، من كتاب ${short(im.handle)}`} width={480} height={360} loading="lazy" decoding="async" />
                <span className="house-plate-cap">{im.caption}</span>
                <span className="house-plate-src">من «{short(im.handle)}»</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HouseClose() {
  return (
    <section className="house-close" aria-labelledby="close-h">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <h2 id="close-h" className="sec">اقرأ الخليج من مصادره</h2>
        <p>إصدارات مؤسسة الكود: تاريخ، رحلات، شعر. الشحن ثابت 25 د.إ. لكل طلب، بلا ضريبة إضافية.</p>
        <div className="house-cta">
          <Link to="books/" className="v3-btn">ابدأ من الرفّ</Link>
          <Link to="help/" className="v3-btn-ghost">الشحن والأسئلة</Link>
        </div>
      </div>
    </section>
  );
}

export type { Book };
