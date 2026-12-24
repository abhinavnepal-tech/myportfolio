// Googlebot view: turns the design off and shows what a crawler reads.
import { readPage } from './page-audit.js';

const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };

function panel() {
  const p = readPage(), d = p.description.length, t = p.title.length;
  const icon = el('img'); icon.src = 'img/icon.png'; icon.alt = '';
  const checks = [
    [t >= 30 && t <= 60, 'Title', `${t} characters. Google cuts titles off at around 60.`],
    [d >= 150 && d <= 160, 'Meta description', `${d} characters, aiming for 150 to 160.`],
    [p.h1.length === 1, 'One H1', p.h1.length === 1 ? `"${p.h1[0]}"` : `${p.h1.length} found.`],
    [p.skips === 0, 'Heading order', p.skips ? `${p.skips} levels skipped.` : `${p.headings} headings, no levels skipped.`],
    [p.noAlt === 0, 'Image alt text', p.noAlt ? `${p.noAlt} of ${p.images} images are missing it.` : `All ${p.images} images are described.`],
    [p.vague === 0, 'Link text', p.vague ? `${p.vague} links say nothing about where they go.` : `${p.links} links, none that just say "click here".`],
    [p.types.length > 0, 'Structured data', p.types.length ? `JSON-LD: ${p.types.join(' and ')}.` : 'None found.'],
    [!!p.canonical, 'Canonical URL', p.canonical || 'Not set.'],
    [p.words >= 300, 'Readable text', `${p.words} words Google can read without running the 3D.`],
  ];
  const passed = checks.filter((c) => c[0]).length;
  const view = el('div', 'view',
    el('h2', '', 'This page, as Google reads it'),
    el('p', '', 'No colours, no clay. Only words, headings, links and structured data. The checks run live on this page.'),
    el('h3', '', 'How it can look in search'),
    el('div', 'serp',
      el('div', 'site', icon, el('span', '', 'Abhinav Nepal', el('span', '', p.canonical))),
      el('div', 't', p.title), el('p', 'd', p.description)),
    el('h3', '', `${passed} of ${checks.length} checks pass`),
    el('ul', 'checks', ...checks.map(([ok, name, note]) => el('li', ok ? '' : 'fix', el('b', '', ok ? 'Pass' : 'Fix'), el('span', '', name, el('span', '', note))))),
    el('h3', '', 'Structured data'),
    el('pre', '', document.getElementById('schema').textContent.trim()),
    el('h3', '', 'And the page itself'));
  return view;
}

export function googlebotView({ onChange = () => {} } = {}) {
  const human = document.getElementById('human-css'), bot = document.getElementById('bot-css'), box = document.getElementById('bot');
  const asHuman = document.getElementById('as-human'), asBot = document.getElementById('as-bot');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let on = false, y = 0;

  function apply() {
    if (on) { y = scrollY; box.replaceChildren(panel()); } else box.replaceChildren();
    box.hidden = !on;
    human.media = on ? 'not all' : 'all'; bot.media = on ? 'all' : 'not all';
    document.querySelectorAll('.alt').forEach((n) => n.remove());
    if (on) document.querySelectorAll('main img').forEach((i) => (i.closest('picture') ?? i).after(el('span', 'alt', i.alt)));
    asHuman.hidden = !on;
    scrollTo({ top: on ? 0 : y, behavior: 'instant' });
    (on ? asHuman : asBot).focus({ preventScroll: true });
    onChange(on);
  }
  function set(v) {
    if (v === on) return;
    on = v;
    if (!document.startViewTransition || calm.matches) { apply(); return; }
    const root = document.documentElement.classList;
    root.add('sweep');
    document.startViewTransition(apply).finished.finally(() => root.remove('sweep'));
  }
  asHuman.addEventListener('click', () => set(false));
  asBot.addEventListener('click', () => set(true));
}
