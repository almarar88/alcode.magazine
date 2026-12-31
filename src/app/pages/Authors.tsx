import { Link } from '../router';
import { books } from '../data';
import { PageHead, Grid } from '../ui';
import { AUTHOR, authorBooks, Portrait } from './Author';
import A from '../../../content/author.json';
import NotFound from './NotFound';

const slugOf = (name: string) => encodeURIComponent(name);

export function authorSlug(name: string) {
  return name === AUTHOR || name === A.name ? 'ali-alkindi' : slugOf(name);
}

export function AuthorsIndex() {
  const names = [...new Set(books.map(b => b.author).filter(Boolean))];
  return (
    <main id="main">
      <PageHead kicker="الدار" title="المؤلفون" desc="مؤلفو الإصدارات المتوفرة في المتجر، كما وردت أسماؤهم في بيانات الكتب." />
      <div className="mx-auto grid max-w-[1320px] gap-4 px-4 pt-8 sm:px-6 md:grid-cols-2">
        {names.map(name => {
          const mine = books.filter(b => b.author === name);
          const known = name === AUTHOR || name === A.name;
          return (
            <Link key={name} to={known ? 'author/' : `authors/${authorSlug(name)}/`} className="house-author-card">
              {known && <Portrait sizes="120px" className="house-author-photo" />}
              <div>
                <h2 className="sec text-[1.6rem]">{known ? A.name : name}</h2>
                {known && <p className="mt-1 font-semibold text-[var(--accent)]">{A.title.replace(/\.$/, '')}</p>}
                <p className="mt-2 text-[var(--text-secondary)]">{mine.length} {mine.length > 10 ? 'كتابًا' : 'كتب'} في المتجر</p>
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}

export function AuthorCatalog({ name }: { name: string }) {
  const decoded = decodeURIComponent(name);
  const items = books.filter(b => b.author === decoded || (decoded === 'ali-alkindi' && (b.author === AUTHOR || b.author === A.name)));
  if (!items.length) return <NotFound />;
  const label = items[0].author;
  return (
    <main id="main">
      <PageHead kicker="المؤلف" title={label} desc={`${items.length} كتابًا في متجر الكود.`}>
        {(label === AUTHOR || label === A.name) && <p className="mt-4"><Link to="author/" className="ghost-btn">سيرة المؤلف</Link></p>}
      </PageHead>
      <div className="mx-auto max-w-[1320px] px-4 pt-8 sm:px-6"><Grid items={items} eager={4} /></div>
    </main>
  );
}

export { authorBooks };
