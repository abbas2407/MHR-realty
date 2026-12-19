// Builds dist/ for Vercel. index.html is the single source; every indexable page is
// a copy of it with its own <head> SEO block. No dependencies.
//   node build.mjs          build dist/
//   node build.mjs --sync   also refresh the home page SEO block in index.html
//
// Adding a page: add it to the "page-meta" JSON in index.html. It then gets its own
// file, head tags and sitemap entry. Titles and descriptions are edited there too.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const src = fs.readFileSync(root + 'index.html', 'utf8');
const meta = JSON.parse(src.match(/<script type="application\/json" id="page-meta">([\s\S]*?)<\/script>/)[1]);
const { site, verification, ...pages } = meta;
const BLOCK = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/;
if (!BLOCK.test(src)) throw new Error('SEO markers missing in index.html');

const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Business facts. Keep identical to the site copy and to every directory listing.
const org = {
  '@type': 'RealEstateAgent',
  '@id': site + '/#organization',
  name: 'MHR Realty',
  url: site + '/',
  logo: site + '/assets/mhr-realty-logo.png',
  image: site + '/assets/mhr-realty-share.jpg',
  telephone: '+919347223101',
  email: 'mhrrealtyy@gmail.com',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Shop No. 9 & 11, 5th Floor, Mawin Zam Zam Plaza, Humayun Nagar',
    addressLocality: 'Hyderabad',
    addressRegion: 'Telangana',
    postalCode: '500006',
    addressCountry: 'IN'
  },
  areaServed: ['Hyderabad', 'Vikarabad', 'Zaheerabad', 'Sadashivpet', 'Kodangal'],
  founder: { '@type': 'Person', name: 'Syed Maher' },
  sameAs: ['https://www.instagram.com/mhr.realty/']
};

function graph(key) {
  const p = pages[key], url = site + p.path;
  const web = {
    '@type': 'WebPage', '@id': url + '#webpage', url, name: p.title, description: p.description,
    inLanguage: 'en-IN', isPartOf: { '@id': site + '/#website' }, about: { '@id': org['@id'] }
  };
  const nodes = [org, { '@type': 'WebSite', '@id': site + '/#website', url: site + '/', name: 'MHR Realty', publisher: { '@id': org['@id'] } }, web];
  if (key === 'project') {
    web.breadcrumb = { '@id': url + '#breadcrumb' };
    web.mainEntity = { '@id': url + '#place' };
    nodes.push({
      '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: site + '/' },
        { '@type': 'ListItem', position: 2, name: 'Platinum Orchid’s', item: url }
      ]
    }, {
      '@type': 'Place', '@id': url + '#place', name: 'Platinum Orchid’s', url, image: site + p.image,
      address: { '@type': 'PostalAddress', streetAddress: 'Manneguda Village, Pudur Mandal', addressLocality: 'Vikarabad District', addressRegion: 'Telangana', addressCountry: 'IN' }
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
}

function head(key) {
  const p = pages[key], url = site + p.path, img = site + p.image;
  const t = attr(p.title), d = attr(p.description), a = attr(p.imageAlt);
  return [
    '<!-- seo:start -->',
    `<title>${t}</title>`,
    `<meta name="description" content="${d}">`,
    '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<link rel="canonical" href="${url}">`,
    `<meta name="google-site-verification" content="${verification}" />`,
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="MHR Realty">',
    '<meta property="og:locale" content="en_IN">',
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${img}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${a}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${t}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<meta name="twitter:image" content="${img}">`,
    `<meta name="twitter:image:alt" content="${a}">`,
    `<script type="application/ld+json">${graph(key)}</script>`,
    '<!-- seo:end -->'
  ].join('');
}

const page = key => src.replace(BLOCK, () => head(key));
if (process.argv.includes('--sync')) fs.writeFileSync(root + 'index.html', page('home'));

const out = root + 'dist/';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
fs.cpSync(root + 'public', out, { recursive: true });
fs.cpSync(root + 'assets', out + 'assets', { recursive: true });
for (const [key, p] of Object.entries(pages))
  fs.writeFileSync(out + (p.path === '/' ? 'index' : p.path.slice(1)) + '.html', page(key));

fs.writeFileSync(out + 'sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...Object.values(pages).map(p => `  <url><loc>${site + p.path}</loc></url>`),
  '</urlset>', ''
].join('\n'));
console.log('built', Object.values(pages).map(p => p.path).join(' '));
