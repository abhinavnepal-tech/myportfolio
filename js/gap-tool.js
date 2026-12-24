// Content gap: sends two sites to /api/gap and draws what comes back.
import { el, post, askMe } from './post.js';
import { EXAMPLE } from './gap-example.js';

const n = (x) => x.toLocaleString('en-US');

function draw(out, r, note) {
  const most = Math.max(...r.topics.map((t) => t.count), 1), all = r.shared + r.gaps;
  const link = (p) => { const a = el('a', '', p.title); a.href = p.url; a.rel = 'nofollow noopener'; return a; };
  const nodes = [];
  if (note) nodes.push(el('p', 'eg', note));
  nodes.push(el('p', 'score', el('b', '', n(r.gaps)), el('span', '', r.gaps
    ? `of ${n(all)} pages on ${r.theirs.host} have no close match on ${r.mine.host}.`
    : `Nothing on ${r.theirs.host} is missing from ${r.mine.host}. You already cover it all.`)));
  if (all) {
    const shared = el('i'), gap = el('i', 'gap');
    shared.style.flex = `${r.shared} 1 0`; gap.style.flex = `${r.gaps} 1 0`;
    nodes.push(el('div', 'split', shared, gap), el('p', 'key', el('span', '', `${n(r.shared)} covered by both`), el('span', 'gap', `${n(r.gaps)} only theirs`)));
  }
  nodes.push(el('ul', 'topics', ...r.topics.map((t) => {
    const bar = el('i'); bar.style.width = `${Math.max(3, (t.count / most) * 100)}%`;
    const pages = el('p');
    t.pages.forEach((p, i) => pages.append(i ? ', ' : '', note ? p.title : link(p)));
    return el('li', '', el('h4', '', t.topic, el('span', '', t.count === 1 ? '1 page' : `${n(t.count)} pages`)), bar, pages);
  })));
  const after = el('p', 'after');
  if (!note && r.gaps) after.append(askMe('Ask me to plan these', `I compared ${r.mine.host} with ${r.theirs.host}. I'd like to cover: ${r.topics.slice(0, 5).map((t) => t.topic).join(', ')}.`));
  const how = [r.mine, r.theirs].filter((s) => s.source !== 'sitemap').map((s) => `${s.host} has no sitemap I could read, so I used its ${s.source}`);
  const cut = [r.mine, r.theirs].filter((s) => s.capped).map((s) => `only the first ${n(s.pages)} pages of ${s.host} were read`);
  after.append(el('span', '', ['It compares page addresses, not full text, so check a gap before you write for it', ...how, ...cut].join('. ') + '.'));
  nodes.push(after);
  out.replaceChildren(...nodes);
}

export function gapTool({ form, mine, theirs, out }) {
  const button = form.querySelector('button');
  draw(out, EXAMPLE.result, EXAMPLE.note);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const empty = [mine, theirs].find((i) => !i.value.trim());
    if (empty) { empty.focus(); return; }
    button.disabled = true; button.textContent = 'Reading';
    out.replaceChildren(el('p', 'eg busy', 'Reading both sitemaps. Big sites take up to half a minute'));
    try { draw(out, await post('/api/gap', { step: 'gap', mine: mine.value, theirs: theirs.value })); }
    catch (err) { out.replaceChildren(el('p', 'oops', err.message)); }
    button.disabled = false; button.textContent = 'Find the gaps';
  });
}

// two tools, one panel
export function tabs(list) {
  const all = [...list.querySelectorAll('[role=tab]')];
  const open = (tab) => all.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  });
  all.forEach((t, i) => {
    t.addEventListener('click', () => open(t));
    t.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) { const next = all[(i + step + all.length) % all.length]; open(next); next.focus(); }
    });
  });
}
