// Reads the live page the way the SEO agent's scraper does, plus a few checks of its own.
const visible = () => {
  const c = document.querySelector('main').cloneNode(true);
  c.querySelectorAll('.log, .alt, script').forEach((n) => n.remove());
  return c;
};
export function readPage() {
  const m = visible();
  const text = (n) => n.textContent.replace(/\s+/g, ' ').trim();
  const levels = [...m.querySelectorAll('h1,h2,h3,h4')].map((h) => +h.tagName[1]);
  const imgs = [...document.querySelectorAll('main img')];
  let types = [];
  try { types = JSON.parse(document.getElementById('schema').textContent)['@graph'].map((x) => x['@type']); } catch { /* reported below */ }
  return {
    title: document.title,
    description: document.querySelector('meta[name=description]')?.content ?? '',
    canonical: document.querySelector('link[rel=canonical]')?.href ?? '',
    h1: [...m.querySelectorAll('h1')].map(text),
    headings: levels.length,
    skips: levels.filter((l, i) => i && l - levels[i - 1] > 1).length,
    images: imgs.length,
    noAlt: imgs.filter((i) => !i.alt).length,
    links: m.querySelectorAll('a[href]').length,
    vague: [...m.querySelectorAll('a[href]')].filter((a) => /^(click here|here|read more|link)$/i.test(text(a))).length,
    words: text(m).split(' ').length,
    types,
  };
}
export function loadTime() {
  const n = performance.getEntriesByType('navigation')[0];
  const ms = n ? (n.domContentLoadedEventEnd || n.domInteractive) - n.startTime : 0;
  return ms > 0 ? (ms / 1000).toFixed(2) : null;
}
