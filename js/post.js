// Shared by the two SEO tools: make elements, call the server, and hand results to the contact form.
// Everything from the server is shown as text, never as HTML.
export const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };

export async function post(url, body) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error('The tool could not be reached. Check your connection and try again.'); }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? 'The tool is not available right now.');
  return data;
}

// a link that opens the contact form with the message already written
export function askMe(text, message) {
  const a = el('a', 'btn hot', text); a.href = '#contact';
  a.addEventListener('click', () => {
    document.getElementById('w3').checked = true;
    const box = document.getElementById('details');
    box.value = message;
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return a;
}
