// The to-do app from github.com/abhinavnepal-tech/to-do-list, fitted into this page.
const KEY = 'todoTasks';
const FIRST = [
  { id: 1, text: 'Break Abhinav', completed: false, auto: 'break' },
  { id: 2, text: 'See this page as Googlebot', completed: false, auto: 'bot' },
  { id: 3, text: 'Send him a message', completed: false, auto: 'message' },
];

export class TodoApp {
  constructor(root) {
    this.list = root.querySelector('#todo-list');
    this.input = root.querySelector('#task-input');
    this.filters = root.querySelectorAll('[data-filter]');
    this.filter = 'all';
    this.tasks = this.load();
    root.querySelector('#todo-form').addEventListener('submit', (e) => { e.preventDefault(); this.add(); });
    this.filters.forEach((b) => b.addEventListener('click', () => this.setFilter(b.dataset.filter)));
    this.render();
  }
  add() {
    const text = this.input.value.trim();
    if (!text) { this.input.focus(); return; }
    this.tasks.unshift({ id: Date.now(), text, completed: false });
    this.input.value = '';
    this.save();
  }
  remove(id) { this.tasks = this.tasks.filter((t) => t.id !== id); this.save(); }
  toggle(id) { const t = this.tasks.find((x) => x.id === id); if (t) { t.completed = !t.completed; this.save(); } }
  did(what) { const t = this.tasks.find((x) => x.auto === what && !x.completed); if (t) { t.completed = true; this.save(); } }
  setFilter(f) { this.filter = f; this.filters.forEach((b) => b.setAttribute('aria-pressed', b.dataset.filter === f)); this.render(); }
  shown() {
    if (this.filter === 'active') return this.tasks.filter((t) => !t.completed);
    if (this.filter === 'completed') return this.tasks.filter((t) => t.completed);
    return this.tasks;
  }
  render() {
    const tasks = this.shown();
    if (!tasks.length) {
      const li = document.createElement('li'); li.className = 'none';
      li.textContent = { completed: 'No completed tasks', active: 'No active tasks', all: 'No tasks yet. Add one above!' }[this.filter];
      this.list.replaceChildren(li);
      return;
    }
    this.list.replaceChildren(...tasks.map((t) => {
      const li = document.createElement('li'), label = document.createElement('label'), box = document.createElement('input'), text = document.createElement('span'), del = document.createElement('button');
      box.type = 'checkbox'; box.checked = t.completed; box.addEventListener('change', () => this.toggle(t.id));
      text.textContent = t.text;
      label.append(box, text);
      del.type = 'button'; del.textContent = '×'; del.setAttribute('aria-label', `Delete ${t.text}`); del.addEventListener('click', () => this.remove(t.id));
      li.append(label, del);
      return li;
    }));
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.tasks)); } catch { /* private mode: the list lives until refresh */ } this.render(); }
  load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s)) return s; } catch { /* fall through */ } return structuredClone(FIRST); }
}
