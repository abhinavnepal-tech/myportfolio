// A small copy of the hardware store's admin form and shelf. It runs in the browser only.
import { el } from './post.js';

const ICON = {
  power: 'M13 2 4 14h7l-1 8 9-12h-7z',
  hand: 'M14 6l4 4M3 21l9.5-9.5M10 4h6l5 5-2 2-3-1-3.5 3.5-3-3L13 7z',
  fasteners: 'M12 2 20.7 7v10L12 22 3.3 17V7zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  plumbing: 'M12 2.5S5 10 5 15a7 7 0 0 0 14 0c0-5-7-12.5-7-12.5z',
  electrical: 'M8 2v6M16 2v6M5 8h14v3a7 7 0 0 1-14 0zM12 18v4',
  paint: 'M4 3h14v6H4zM18 6h3v6h-9v4M10 16h4v6h-4z',
  safety: 'M3 17a9 9 0 0 1 18 0zM1.5 17h21v3h-21zM9.5 8.5V4.5h5v4',
  measuring: 'M16 2l6 6L8 22l-6-6zM13 5l2.5 2.5M10 8l2 2M7 11l2.5 2.5M4.5 13.5l2 2',
};
const products = [
  { sku: 'HF-1042', name: 'Cordless Drill Driver 20V', price: 9500, cat: 'power', badge: 'Best seller' },
  { sku: 'HF-2011', name: 'Claw Hammer 16oz', price: 850, cat: 'hand', badge: 'Best seller' },
  { sku: 'HF-8014', name: 'Laser Distance Measure', price: 4200, cat: 'measuring', badge: 'New' },
];

export function shopDemo({ form, shelf }) {
  const f = (id) => document.getElementById(id), name = f('p-name'), price = f('p-price'), cat = f('p-cat'), badge = f('p-badge'), photo = f('p-photo'), err = f('p-err');
  const names = Object.fromEntries([...cat.options].map((o) => [o.value, o.text]));
  let next = 8015, used = false;

  const icon = (key) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[key]); s.append(p);
    return s;
  };
  function draw(fresh) {
    shelf.replaceChildren(...(used ? [] : [el('li', 'slot', 'Yours goes here')]), ...(products.length ? products.map((p) => {
      const pic = p.photo ? Object.assign(el('img'), { src: p.photo, alt: p.name }) : icon(p.cat);
      const del = el('button', '', '×'); del.type = 'button'; del.setAttribute('aria-label', `Delete ${p.name}`);
      del.addEventListener('click', () => { if (p.photo) URL.revokeObjectURL(p.photo); products.splice(products.indexOf(p), 1); draw(); });
      return el('li', p === fresh ? 'new' : '', el('div', 'meta', p.sku, ...(p.badge ? [el('span', 'badge', p.badge)] : [])), pic, el('div', 'cat', names[p.cat]), el('div', 'name', p.name), el('div', 'price', `NPR ${p.price.toLocaleString('en-US')}`), del);
    }) : [el('li', 'none', 'The shop is empty. Add a product.')]));
  }
  photo.addEventListener('change', () => { f('p-photo-t').textContent = photo.files[0] ? 'Photo added' : 'Add a photo'; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const label = name.value.trim(), cost = Number(price.value.replace(/[,\s]/g, ''));
    if (!label) { err.textContent = 'Give the product a name.'; name.focus(); return; }
    if (!(cost > 0)) { err.textContent = 'Price must be a number, like 2499.'; price.focus(); return; }
    err.textContent = ''; used = true;
    const file = photo.files[0];
    const p = { sku: `HF-${next++}`, name: label, price: Math.round(cost), cat: cat.value, badge: badge.value, photo: file?.type.startsWith('image/') ? URL.createObjectURL(file) : null };
    products.unshift(p);
    if (products.length > 8) products.pop();
    draw(p);
    form.reset(); name.value = ''; price.value = ''; f('p-photo-t').textContent = 'Add a photo'; name.focus({ preventScroll: true });
  });
  draw();
}
