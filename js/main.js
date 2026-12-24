import { gapTool, tabs } from './gap-tool.js';
import { ownAudit } from './own-audit.js';
import { shopDemo } from './shop-demo.js';
import { googlebotView } from './googlebot.js';

const $ = (id) => document.getElementById(id);
gapTool({ form: $('gap-form'), mine: $('gap-mine'), theirs: $('gap-theirs'), out: $('gap-out') });
ownAudit({ form: $('own'), input: $('own-site'), log: $('log') });
tabs(document.querySelector('.tabs'));
shopDemo({ form: $('shop-form'), shelf: $('shelf') });

// ---- the clay guy -------------------------------------------------------------
const stage = $('stage'), stage2 = $('stage2'), button = $('break'), hint = $('hint');
const heroText = document.querySelector('.hero-text');
let clay = null, bot = false;

function onState(state, script) {
  if (state === 'broken') {
    button.textContent = 'Rebuild me';
    hint.textContent = 'Nice. Push the pieces around with your cursor.';
  } else if (state === 'rebuild') {
    button.textContent = 'Rebuilding';
  } else {
    button.textContent = 'Break me';
    if (script === 'nepali') hint.textContent = 'अभिनव is Abhinav in Nepali. It means new.';
    else hint.textContent = 'Or click him. Go on, he can take it.';
  }
}
// The page opens with a still picture, so it is fast and light. The live 3D loads when the
// visitor first moves, touches, types or scrolls, and only starts once he is on screen.
const seen = new Map();
let awake = false, started = false, breakFirst = false;

function wake() {
  if (awake) return;
  awake = true;
  WAKE.forEach((e) => removeEventListener(e, wake));
  import('./clay.js').then(start, failed);
}
const WAKE = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'scroll'];
WAKE.forEach((e) => addEventListener(e, wake, { passive: true }));

let module = null;
function start(m = module) {
  module = m;
  if (started || !module || bot || !(seen.get(stage) || seen.get(stage2))) return;
  started = true;
  try { clay = module.createClay({ onState }); } catch (err) { failed(err); return; }
  clay.canvas.setAttribute('role', 'img');
  clay.canvas.setAttribute('aria-label', $('poster').alt);
  place();
  clay.start();
  window.clay = clay;
  if (breakFirst) setTimeout(clay.smash, 250); else clay.hello();
}
// one canvas: it stands in the hero, then moves to the contact section when you get there
function place() {
  if (!clay) { start(); return; }
  if (seen.get(stage)) clay.mount(stage, 'hero', () => heroText.offsetTop - 18);
  else if (seen.get(stage2)) clay.mount(stage2, 'contact');
  document.querySelector('.hero').classList.add('live');
  clay.setVisible(!bot && (seen.get(stage) || seen.get(stage2)));
}
const watch = new IntersectionObserver((list) => { list.forEach((e) => seen.set(e.target, e.isIntersecting)); place(); });
watch.observe(stage); watch.observe(stage2);

function failed(err) {
  console.warn('3D is not available here, so the picture stays.', err);
  button.hidden = true; hint.hidden = true;
  document.documentElement.classList.add('flat');
}
function hit() {
  if (clay) { clay.toggle(); return; }
  breakFirst = true; button.textContent = 'Waking up'; wake();
}
button.addEventListener('click', hit);
$('poster').addEventListener('click', hit);

googlebotView({ onChange(on) { bot = on; place(); } });

// ---- experience bars, drawn to scale from July 2025 to today --------------------
{
  const month = (s) => { const [y, m] = s.split('-').map(Number); return y * 12 + m - 1; };
  const now = new Date(), start = month('2025-07'), end = Math.max(now.getFullYear() * 12 + now.getMonth(), month('2026-12')) + 1;
  for (const li of $('timeline').children) {
    const from = month(li.dataset.from), to = li.dataset.to ? month(li.dataset.to) + 1 : end;
    li.style.setProperty('--at', ((from - start) / (end - start)) * 100);
    li.style.setProperty('--len', ((to - from) / (end - start)) * 100);
  }
}

// ---- contact: the message writes itself -------------------------------------------
{
  const form = $('msg-form'), wa = $('send-wa'), mail = $('send-mail');
  const write = () => {
    const what = form.elements.what.value, who = form.elements.who.value, more = $('details').value.trim();
    const text = `Hi Abhinav, I need ${what} for ${who}.${more ? ` ${more}` : ''}`;
    wa.href = `https://wa.me/9779768535232?text=${encodeURIComponent(text)}`;
    mail.href = `mailto:abhinavnepal7@gmail.com?subject=${encodeURIComponent(`I need ${what}`)}&body=${encodeURIComponent(text)}`;
  };
  form.addEventListener('input', write);
  form.addEventListener('submit', (e) => e.preventDefault());
  write();
  for (const a of [wa, mail]) a.addEventListener('click', () => clay?.cheer());
  // what they type falls as clay letters
  let was = '';
  $('details').addEventListener('input', (e) => {
    const now = e.target.value;
    if (now.length > was.length) clay?.type(now.slice(was.length - now.length)); else if (now.length < was.length) clay?.untype(was.slice(now.length).replace(/\s/g, '').length);
    was = now;
  });
  for (const q of form.querySelectorAll('[type=radio]')) q.addEventListener('change', () => clay?.type(q.value.replace(/^(an?|my) /, '')));
  const clock = () => { $('ktm').textContent = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kathmandu', hour: 'numeric', minute: '2-digit' }).format(new Date()); };
  clock(); setInterval(clock, 20000);
}

console.log('Reading the source? Good. Type clay.smash() here. clay.rebuild() if you feel bad about it.');
