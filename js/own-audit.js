// Page check: ten on-page checks on any homepage, through /api/audit.
import { el, post, askMe } from './post.js';

// Shown until somebody runs their own: the real result for this site.
const EXAMPLE = {
  domain: 'www.abhinavnepal.com.np',
  title: 'Abhinav Nepal | Full-stack developer and SEO, Kathmandu',
  description: 'Abhinav Nepal is a full-stack developer in Kathmandu who builds websites, online stores and AI tools, then gets them found on Google. See his work and say hi.',
  checks: [
    ['Google can list it', 'Nothing blocks it from search.'], ['Secure address', 'Visitors land on https.'],
    ['Title', '55 characters. A good length.'], ['Meta description', '158 characters. A good length.'],
    ['One main heading', 'One H1.'], ['Image descriptions', 'Every image has alt text.'],
    ['Works on phones', 'Has a mobile viewport.'], ['Preferred address', 'Has a canonical link.'],
    ['Structured data', 'JSON-LD found.'], ['Readable text', '634 words in the HTML.'],
  ].map(([name, note]) => ({ name, note, ok: true })),
};

// how a failed check reads in the message to me
const SHORT = {
  'Google can list it': 'blocked from Google', 'Secure address': 'https', 'One main heading': 'main heading',
  'Image descriptions': 'image alt text', 'Works on phones': 'mobile layout', 'Preferred address': 'canonical link', 'Readable text': 'text Google can read',
};

function show(out, page, example) {
  const failed = page.checks.filter((c) => !c.ok), total = page.checks.length;
  const say = example ? `checks pass on my own site, ${page.domain}. Now try yours.` : failed.length ? `checks pass on ${page.domain}.` : `Every check passes on ${page.domain}. Nice work.`;
  const after = el('div', 'after');
  out.replaceChildren(el('div', 'found',
    el('div', '',
      el('p', 'score', el('b', '', `${total - failed.length}/${total}`), el('span', '', say)),
      el('div', 'serp', el('p', 'u', page.domain), el('p', 't', page.title || 'No title found'), el('p', 'd', page.description || 'No description, so Google picks its own text from the page.')),
      el('p', 'cap', 'Roughly how it looks in search results.'), after),
    el('ul', 'checks', ...[...failed, ...page.checks.filter((c) => c.ok)].map((c) =>
      el('li', c.ok ? '' : 'fix', el('b', '', c.ok ? 'Pass' : 'Fix'), el('div', '', el('strong', '', c.name), el('span', '', c.note)))))));
  return { failed, after };
}

export function ownAudit({ form, input, out }) {
  const button = form.querySelector('button');
  show(out, EXAMPLE, true);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input.value.trim()) { input.focus(); return; }
    button.disabled = true; button.textContent = 'Checking';
    out.replaceChildren(el('p', 'busy', 'Reading the homepage'));
    try {
      const page = await post('/api/audit', { domain: input.value, step: 'page' });
      const { failed, after } = show(out, page);
      after.append(el('p', 'busy', 'Asking Google for the mobile speed score'));

      const [speed, tips] = await Promise.all([
        post('/api/audit', { domain: page.domain, step: 'speed' }).catch(() => ({})),
        failed.length ? post('/api/audit', { domain: page.domain, step: 'advice' }).catch(() => ({})) : {},
      ]);
      const todo = [...failed.map((c) => SHORT[c.name] ?? c.name.toLowerCase()), ...(speed.score < 50 ? ['mobile speed'] : [])];
      after.replaceChildren();
      if (speed.score != null) after.append(el('p', '', `Mobile speed: ${speed.score} out of 100${speed.lcp ? `, main content in ${speed.lcp}` : ''}.`));
      tips.advice?.forEach((t) => after.append(el('p', '', t)));
      if (todo.length) after.append(el('p', '', askMe('Ask me to fix these', `I ran your page check on ${page.domain}. To fix: ${todo.join(', ')}.`)));
    } catch (err) {
      out.replaceChildren(el('p', 'oops', err.message));
    }
    button.disabled = false; button.textContent = 'Check it';
  });
}
