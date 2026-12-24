// Replays the SEO agent's loop on this page: scrape, check speed, look up a fix, answer.
import { readPage, loadTime } from './page-audit.js';

const GUIDE = 'Ensure every page has a unique meta description tag between 150-160 characters.';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));

export function agentDemo(log, again) {
  let run = 0;
  const add = (cls, build) => { const li = document.createElement('li'); li.className = cls; build(li); log.append(li); };
  const line = (tag, s) => { const n = document.createElement(tag); n.textContent = s; return n; };

  async function play() {
    const id = ++run, p = readPage(), t = loadTime();
    log.replaceChildren();
    const steps = [
      ['you', (li) => li.append('Audit abhinavnepal.com.np')],
      ['call', (li) => li.append(line('code', 'scrape_on_page_seo("abhinavnepal.com.np")'))],
      ['got', (li) => li.append(line('code', `title: "${p.title}"`), line('code', `h1: ${p.h1.length} found`), line('code', `meta description: ${p.description.length} characters`))],
      ['call', (li) => li.append(line('code', 'check_seo_score("abhinavnepal.com.np")'))],
      ['got', (li) => li.append(line('code', t ? `page ready in ${t} s, measured in your browser` : 'load time not available in this browser'))],
      ['call', (li) => li.append(line('code', 'search_knowledge_base("meta description")'))],
      ['got', (li) => li.append(line('code', GUIDE))],
      ['reply', (li) => {
        const d = p.description.length, ok = d >= 150 && d <= 160;
        li.append(
          line('p', `The meta description is ${d} characters, ${ok ? 'inside' : 'outside'} the 150 to 160 the guide asks for.`),
          line('p', `${p.h1.length === 1 ? 'There is one H1, and it' : `There are ${p.h1.length} H1s. The first`} ${/abhinav nepal/i.test(p.h1[0] ?? '') ? 'includes the name people will search for' : 'leaves out the name people will search for'}. ${p.noAlt ? `${p.noAlt} images need alt text.` : `All ${p.images} images have alt text.`}`));
      }],
    ];
    for (const [cls, build] of steps) {
      if (id !== run) return;
      add(cls, build);
      await wait(cls === 'call' ? 750 : 420);
    }
  }
  again.addEventListener('click', () => { document.getElementById('log-title').textContent = 'Auditing this page'; play(); });
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); play(); } }, { threshold: 0.3 }).observe(log);
  return { stop() { run++; } };
}
