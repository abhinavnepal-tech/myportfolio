// Page check: ten on-page checks on any homepage, through /api/audit.
import { el, post, askMe } from './post.js';

// how a failed check reads in the message to me
const SHORT = {
  'Google can list it': 'blocked from Google', 'Secure address': 'https', 'One main heading': 'main heading',
  'Image descriptions': 'image alt text', 'Works on phones': 'mobile layout', 'Preferred address': 'canonical link', 'Readable text': 'text Google can read',
};

export function ownAudit({ form, input, log }) {
  const button = form.querySelector('button');
  const add = (cls, ...kids) => { const li = el('li', cls, ...kids); log.append(li); return li; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input.value.trim()) { input.focus(); return; }
    button.disabled = true; button.textContent = 'Checking';
    log.replaceChildren(el('li', 'idle busy', 'Reading the homepage'));
    try {
      const page = await post('/api/audit', { domain: input.value, step: 'page' });
      const failed = page.checks.filter((c) => !c.ok);
      log.replaceChildren();
      add('', el('p', 'score', el('b', '', `${page.checks.length - failed.length}/${page.checks.length}`), el('span', '', failed.length ? `checks pass on ${page.domain}.` : `Every check passes on ${page.domain}. Nice work.`)));
      for (const c of [...failed, ...page.checks.filter((x) => x.ok)]) add(`check${c.ok ? '' : ' fix'}`, el('b', '', c.ok ? 'Pass' : 'Fix'), c.name, el('span', '', c.note));
      const after = add('', el('p', 'after', el('span', 'busy', 'Asking Google for the mobile speed score'))).firstChild;

      const [speed, tips] = await Promise.all([
        post('/api/audit', { domain: page.domain, step: 'speed' }).catch(() => ({})),
        failed.length ? post('/api/audit', { domain: page.domain, step: 'advice' }).catch(() => ({})) : {},
      ]);
      const todo = [...failed.map((c) => SHORT[c.name] ?? c.name.toLowerCase()), ...(speed.score < 50 ? ['mobile speed'] : [])];
      after.replaceChildren();
      if (todo.length) after.append(askMe('Ask me to fix these', `I ran your page check on ${page.domain}. To fix: ${todo.join(', ')}.`));
      if (speed.score != null) after.append(el('span', '', `Mobile speed: ${speed.score} out of 100${speed.lcp ? `, main content in ${speed.lcp}` : ''}.`));
      if (!after.childNodes.length) after.remove();
      tips.advice?.forEach((t) => log.append(el('li', '', t)));
    } catch (err) {
      log.replaceChildren(el('li', 'oops', err.message));
    }
    button.disabled = false; button.textContent = 'Check the page';
  });
}
