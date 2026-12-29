// Petites briques d'interface. Tout passe par textContent : aucun HTML injecté.
const NS = 'http://www.w3.org/2000/svg';
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'vars') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else if (k === 'value' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  return el;
}
export function svg(tag, props = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  el.append(...kids.flat().filter(Boolean)); return el;
}
const P = {
  bag: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 12v2.500', send: 'M4 12l16-8-6 16-3-6.500zM11 13.500L20 4', pen: 'M5 19l1-4L16 5l3 3L9 18z', check: 'M5 12.500l4.500 4.500L19 7',
  week: 'M4 6h16M4 12h16M4 18h16M7 4.500v3M15 4.500v3M11 10.500v3M18 10.500v3M8 16.500v3M14 16.500v3',
  month: 'M5 5h14a1.500 1.500 0 0 1 1.500 1.500v12A1.500 1.500 0 0 1 19 20H5a1.500 1.500 0 0 1-1.500-1.500v-12A1.500 1.500 0 0 1 5 5zM3.500 9.500h17M8 3v4M16 3v4',
  chart: 'M4 20h16M7 20v-6M12 20V5M17 20V10', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  plus: 'M12 5v14M5 12h14', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18',
  warn: 'M12 4l9 16H3zM12 10v4.500M12 17v.1', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', trash: 'M5 7h14M9.500 7V4h5v3M7 7l1 13h8l1-13', save: 'M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14'
};
export const icon = n => svg('svg', { viewBox: '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: P[n] }));

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function sheet(title, body, { kind = '', onclose } = {}) {
  let done = false;
  const x = h('button', { class: 'round', type: 'button', 'aria-label': 'Fermer', onclick: () => close() }, icon('close'));
  const d = h('dialog', { class: `sheet ${kind}`, 'aria-label': title }, h('div', { class: 'sheet-in' }, h('header', { class: 'sheet-head' }, h('h2', {}, title), x), body));
  function close(v) {
    if (done) return; done = true; d.inert = true;
    const end = () => { const t = document.getElementById('toast'); if (d.contains(t)) document.body.append(t); d.close(); d.remove(); onclose?.(v); };
    if (calm()) return end();
    d.classList.add('closing'); setTimeout(end, 180);
  }
  d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  d.addEventListener('click', e => { if (e.target === d) close(); });
  document.body.append(d); d.showModal();
  return { el: d, close };
}
export const ask = (title, text, ok, danger) => new Promise(res => {
  const s = sheet(title, [h('p', { class: 'say' }, text), h('div', { class: 'stack' },
    h('button', { class: `btn ${danger ? 'danger' : 'main'}`, type: 'button', onclick: () => s.close(true) }, ok),
    h('button', { class: 'btn', type: 'button', onclick: () => s.close(false) }, 'Annuler'))], { onclose: v => res(v === true) });
});
let tt;
export function toast(text, action) {
  const t = document.getElementById('toast'); hideToast();
  t.replaceChildren(h('span', {}, text));
  if (action) t.append(h('button', { type: 'button', onclick: () => { hideToast(); action.run(); } }, action.label));
  // Une feuille ouverte bloque tout ce qui est dehors : le message doit être dedans pour que « Annuler » marche.
  ([...document.querySelectorAll('dialog[open]:not(.closing)')].pop() || document.body).append(t);
  try { t.showPopover(); } catch {}
  tt = setTimeout(hideToast, action ? 6000 : 3500);
}
export function hideToast() { clearTimeout(tt); try { document.getElementById('toast').hidePopover(); } catch {} }
export const field = (label, input, hint) => {
  const id = 'f' + Math.random().toString(36).slice(2, 9); input.id = id;
  return h('div', { class: 'field' }, h('label', { for: id }, label), input, hint && h('p', { class: 'hint' }, hint));
};
