// Lista suspensa com busca (sem acento, sem caixa) e ícone por item.
// createCombobox({ items:[{value,label,icon}], value, placeholder, onChange }) -> { el, setValue }
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function createCombobox({ items, value, placeholder = 'Buscar…', onChange }) {
  const el = document.createElement('div');
  el.className = 'combo';
  el.innerHTML = `
    <button type="button" class="combo-btn" aria-haspopup="listbox" aria-expanded="false">
      <span class="combo-icon"></span><span class="combo-label"></span>
      <svg class="combo-caret" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7l5 6 5-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>
    </button>
    <div class="combo-pop" hidden>
      <input class="combo-search" type="search" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off" />
      <ul class="combo-list" role="listbox"></ul>
    </div>`;
  const btn = el.querySelector('.combo-btn');
  const pop = el.querySelector('.combo-pop');
  const search = el.querySelector('.combo-search');
  const list = el.querySelector('.combo-list');
  let current = value, filtered = items, active = 0;

  const iconHTML = (it) => (it?.icon ? `<img src="${it.icon}" alt="" />` : '');

  function paintButton() {
    const it = items.find((i) => i.value === current);
    el.querySelector('.combo-icon').innerHTML = iconHTML(it);
    el.querySelector('.combo-label').textContent = it ? it.label : 'Escolha…';
  }

  function paintList() {
    const q = norm(search.value.trim());
    filtered = q ? items.filter((i) => norm(i.label).includes(q)) : items;
    if (active >= filtered.length) active = 0;
    list.innerHTML = filtered.length
      ? filtered.map((it, i) => `<li role="option" data-i="${i}" class="${i === active ? 'active' : ''} ${it.value === current ? 'sel' : ''}" aria-selected="${it.value === current}">
          <span class="combo-icon">${iconHTML(it)}</span><span>${it.label}</span></li>`).join('')
      : '<li class="vazio">Nenhuma modalidade encontrada</li>';
  }

  function open() {
    pop.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    search.value = '';
    active = Math.max(0, items.findIndex((i) => i.value === current));
    paintList();
    search.focus();
    list.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }
  function close() {
    pop.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }
  function pick(it) {
    if (!it) return;
    current = it.value;
    paintButton();
    close();
    btn.focus();
    onChange?.(it.value);
  }

  btn.addEventListener('click', () => (pop.hidden ? open() : close()));
  search.addEventListener('input', () => { active = 0; paintList(); });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { active = Math.min(filtered.length - 1, active + 1); paintList(); list.querySelector('.active')?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); paintList(); list.querySelector('.active')?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
    else if (e.key === 'Enter') { pick(filtered[active]); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); btn.focus(); }
  });
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) { e.preventDefault(); pick(filtered[+li.dataset.i]); }
  });
  document.addEventListener('mousedown', (e) => { if (!el.contains(e.target)) close(); });

  paintButton();
  return { el, setValue: (v) => { current = v; paintButton(); } };
}
