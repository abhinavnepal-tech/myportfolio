// Audits a visitor's own homepage through /api/audit, then offers to send me the list.
// Everything from the server is shown as text, never as HTML.
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };

async function ask(domain, step) {
  let res;
  try {
    res = await fetch('/api/audit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ domain, step }) });
  } catch { throw new Error('The audit could not be reached. Check your connection and try again.'); }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? 'The audit is not available right now.');
  return data;
}

// how a failed check reads in the message to me
const SHORT = {
  'Google can list it': 'blocked from Google', 'Secure address': 'https', 'One main heading': 'main heading',
  'Image descriptions': 'image alt text', 'Works on phones': 'mobile layout', 'Preferred address': 'canonical link', 'Readable text': 'text Google can read',
};

export function ownAudit({ form, input, log, title, again, stopDemo }) {
  const button = form.querySelector('button');
  const add = (cls, ...kids) => { const li = el('li', cls, ...kids); log.append(li); return li; };
  const busy = (on) => { button.disabled = again.disabled = on; button.textContent = on ? 'Auditing' : 'Audit it'; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const typed = input.value.trim();
    if (!typed) { input.focus(); return; }
    stopDemo(); busy(true);
    title.textContent = 'Auditing your site';
    log.replaceChildren();
    add('you', `Audit ${typed}`);
    add('call', el('code', '', `scrape_on_page_seo("${typed}")`));
    try {
      const page = await ask(typed, 'page');
      const failed = page.checks.filter((c) => !c.ok);
      add('got', el('code', '', page.title ? `title: "${page.title}"` : 'title: none'));
      for (const c of [...failed, ...page.checks.filter((x) => x.ok)]) add(`check${c.ok ? '' : ' fix'}`, el('b', '', c.ok ? 'Pass' : 'Fix'), c.name, el('span', '', c.note));

      add('call', el('code', '', `check_seo_score("${page.domain}")`));
      const wait = add('got', el('code', '', 'Asking Google PageSpeed. This can take half a minute.'));
      const [speed, tips] = await Promise.all([ask(page.domain, 'speed').catch((err) => ({ note: err.message })), ask(page.domain, 'advice').catch(() => ({}))]);
      wait.replaceChildren(el('code', '', speed.note ?? `mobile speed: ${speed.score} out of 100${speed.lcp ? `, main content in ${speed.lcp}` : ''}`));

      const slow = speed.score < 50;
      const todo = [...failed.map((c) => SHORT[c.name] ?? c.name.toLowerCase()), ...(slow ? ['mobile speed'] : [])];
      const reply = add('reply', el('p', '', failed.length ? `${page.checks.length - failed.length} of ${page.checks.length} checks pass.` : `All ${page.checks.length} checks pass. Nice work.`));
      tips.advice?.forEach((t) => reply.append(el('p', '', t)));
      if (todo.length) {
        const link = el('a', '', 'Ask me to fix these'); link.href = '#contact';
        link.addEventListener('click', () => {
          document.getElementById('w3').checked = true;
          const box = document.getElementById('details');
          box.value = `I ran your audit on ${page.domain}. To fix: ${todo.join(', ')}.`;
          box.dispatchEvent(new Event('input', { bubbles: true }));
        });
        reply.append(el('p', '', link));
      }
    } catch (err) {
      add('oops', err.message);
    }
    busy(false);
  });
}
