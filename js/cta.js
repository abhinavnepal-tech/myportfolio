// The "Message me" button stays on screen, except where the page already shows a contact button.
const button = document.getElementById('ask-me'), showing = new Set();
const watch = new IntersectionObserver((list) => {
  for (const e of list) showing[e.isIntersecting ? 'add' : 'delete'](e.target);
  button.classList.toggle('on', !showing.size);
});
document.querySelectorAll(button.dataset.quiet).forEach((e) => watch.observe(e));

// Older browsers have no pop-up panel, so those buttons go to the contact form instead.
if (!('popover' in HTMLElement.prototype)) {
  document.getElementById('reach').hidden = true;
  const home = document.getElementById('contact') ? '#contact' : '../../#contact';
  document.querySelectorAll('[popovertarget]').forEach((b) => b.addEventListener('click', () => { location.href = home; }));
}
