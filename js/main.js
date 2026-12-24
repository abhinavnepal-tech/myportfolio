import { agentDemo } from './agent-demo.js';
import { ownAudit } from './own-audit.js';
import { TodoApp } from './todo.js';
import { googlebotView } from './googlebot.js';

const $ = (id) => document.getElementById(id);
const todo = new TodoApp($('todo-app'));
const demo = agentDemo($('log'), $('rerun'));
ownAudit({ form: $('own'), input: $('own-site'), log: $('log'), title: $('log-title'), again: $('rerun'), stopDemo: demo.stop });

// ---- the clay guy -------------------------------------------------------------
const stage = $('stage'), stage2 = $('stage2'), button = $('break'), hint = $('hint');
const heroText = document.querySelector('.hero-text');
let clay = null, bot = false;

function onState(state, script) {
  if (state === 'broken') {
    button.textContent = 'Rebuild me';
    hint.textContent = 'Nice. Push the pieces around with your cursor.';
    todo.did('break');
  } else if (state === 'rebuild') {
    button.textContent = 'Rebuilding';
  } else {
    button.textContent = 'Break me';
    if (script === 'nepali') hint.textContent = 'अभिनव is Abhinav in Nepali. It means new.';
    else hint.textContent = 'Or click him. Go on, he can take it.';
  }
}
import('./clay.js').then(({ createClay }) => {
  clay = createClay({ onState });
  clay.canvas.setAttribute('role', 'img');
  clay.canvas.setAttribute('aria-label', document.querySelector('.poster').alt);
  const heroFloor = () => heroText.offsetTop - 18;
  clay.mount(stage, 'hero', heroFloor);
  clay.dropIn();
  clay.start();
  window.clay = clay;
  // one canvas: it stands in the hero, then moves to the contact section when you get there
  const seen = new Map();
  const watch = new IntersectionObserver((list) => {
    list.forEach((e) => seen.set(e.target, e.isIntersecting));
    if (seen.get(stage)) clay.mount(stage, 'hero', heroFloor);
    else if (seen.get(stage2)) clay.mount(stage2, 'contact');
    clay.setVisible(!bot && (seen.get(stage) || seen.get(stage2)));
  });
  watch.observe(stage); watch.observe(stage2);
}).catch((err) => {
  console.warn('3D is not available here, showing the picture instead.', err);
  document.documentElement.classList.add('no3d');
  button.hidden = true; hint.hidden = true;
});
button.addEventListener('click', () => clay?.toggle());

googlebotView({ onChange(on) { bot = on; clay?.setVisible(!on); if (on) todo.did('bot'); } });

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
  for (const a of [wa, mail]) a.addEventListener('click', () => todo.did('message'));
  const clock = () => { $('ktm').textContent = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kathmandu', hour: 'numeric', minute: '2-digit' }).format(new Date()); };
  clock(); setInterval(clock, 20000);
}

console.log('Reading the source? Good. Type clay.smash() here. clay.rebuild() if you feel bad about it.');
