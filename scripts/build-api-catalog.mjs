import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const store = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/store.json'), 'utf8'));
const books = store.books.map(b => ({
  handle: b.handle,
  title: b.title,
  author: b.author,
  price: b.price,
  available: b.available,
  collections: b.collections,
  tags: b.tags,
  description: b.description,
  variantId: (b.variants.find(v => v.available) || b.variants[0]).id,
  cover: b.images[0]?.sm || b.images[0]?.src || '',
}));
fs.mkdirSync(path.join(root, 'worker'), { recursive: true });
fs.writeFileSync(path.join(root, 'worker/catalog.json'), JSON.stringify({ collections: store.collections.map(c => ({ handle: c.handle, title: c.title })), books }));
const summaries = JSON.parse(fs.readFileSync(path.join(root, 'src/generated/summaries.json'), 'utf8'));
fs.writeFileSync(path.join(root, 'worker/summaries.json'), JSON.stringify(summaries));
console.log('api catalog', books.length);
