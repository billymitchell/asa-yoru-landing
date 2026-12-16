// Runs after `vite build`: snapshots the app into dist/index.html so crawlers, link
// previewers and no-JS visitors get real content, and adds JSON-LD built from the same hours data.
import {readFile, writeFile} from 'node:fs/promises';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {createServer, loadEnv} from 'vite';

const env = loadEnv('production', process.cwd(), 'VITE_');
const site = new URL(env.VITE_SITE_URL || 'https://asa-yoru.com/').toString();
const preview = env.VITE_PREVIEW_DEPLOY === 'true' || process.env.VERCEL_ENV === 'preview';
const vite = await createServer({logLevel: 'error', appType: 'custom', server: {middlewareMode: true}});
try {
  const {App, hours} = await vite.ssrLoadModule('/app.jsx');
  // Snapshot at 10 AM so the static copy shows the café (day) theme.
  const markup = renderToString(React.createElement(App, {initialMinute: 600}));

  const time = minute => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  const weekend = (opens, closes) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Friday', 'Saturday', 'Sunday'].map(day => `https://schema.org/${day}`),
    opens: time(opens),
    closes: time(closes),
  });
  const address = {'@type': 'PostalAddress', streetAddress: '838 E Fort Ave', addressLocality: 'Baltimore', postalCode: '21230', addressRegion: 'MD', addressCountry: 'US'};
  // Search engines show these as current hours, so they stay out until opening hours are confirmed.
  const publishHours = !preview && env.VITE_PUBLISH_HOURS === 'true';
  const openingHours = (opens, closes) => publishHours ? {openingHoursSpecification: [weekend(opens, closes)]} : {};
  const sameAs = [env.VITE_INSTAGRAM_URL, env.VITE_FACEBOOK_URL].filter(Boolean);
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {'@type': 'WebSite', '@id': `${site}#website`, url: site, name: 'Asa Yoru', inLanguage: 'en-US'},
      {
        '@type': 'Restaurant',
        '@id': `${site}#restaurant`,
        name: 'Asa Yoru',
        alternateName: 'Asa Yoru Café & Izakaya',
        description: 'A café by day and a Japanese izakaya by night, coming soon to Baltimore.',
        url: site,
        image: `${site}og-image.jpg`,
        logo: `${site}icon-512.png`,
        servesCuisine: ['Japanese', 'Coffee'],
        address,
        ...openingHours(hours.asa.start, hours.yoru.end),
        department: [
          {'@type': 'CafeOrCoffeeShop', name: hours.asa.venue, address, servesCuisine: 'Coffee', ...openingHours(hours.asa.start, hours.asa.end)},
          {'@type': 'Restaurant', name: hours.yoru.venue, address, servesCuisine: 'Japanese', ...openingHours(hours.yoru.start, hours.yoru.end)},
        ],
        ...(sameAs.length && {sameAs}),
      },
    ],
  };
  const jsonLd = `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

  const file = 'dist/index.html';
  const html = await readFile(file, 'utf8');
  if (!html.includes('<div id="root"></div>') || !html.includes('<!--structured-data-->')) throw new Error('prerender: placeholders not found in dist/index.html');
  let output = html
    .replaceAll('https://asa-yoru.com/', site)
    .replace('<div id="root"></div>', `<div id="root" data-prerendered>${markup}</div>`)
    .replace('<!--structured-data-->', jsonLd);
  if (preview) output = output.replace('content="index, follow, max-image-preview:large"', 'content="noindex, nofollow"');
  await writeFile(file, output);
  if (preview) {
    await writeFile('dist/robots.txt', 'User-agent: *\nDisallow: /\n');
  }
  console.log('prerender: wrote snapshot and structured data to dist/index.html');
} finally {
  await vite.close();
}
