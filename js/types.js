// Gérer les horaires préenregistrés : modifier, supprimer, en ajouter autant qu'on veut.
import * as C from './core.js';
import { h, icon, sheet } from './ui.js';
import { editor } from './editor.js';
export function typeManager(app) {
  const list = h('ul', { class: 'rows' });
  const paint = () => list.replaceChildren(...app.S.types.map(t => h('li', {},
    h('button', { type: 'button', class: 'srow', 'aria-label': `Modifier ${t.name}`, onclick: () => editor(app, { type: t }) }, h('span', {}, h('b', {}, t.name), h('small', {}, `${C.clock(t.s)} – ${C.clock(t.e)}${t.p ? ` · pause ${C.dur(t.p)}` : ''} · ${C.dur(C.net({ ...t, d: '2026-01-15' }))}`)), icon('pen')),
    h('button', { type: 'button', class: 'round bad', 'aria-label': `Supprimer ${t.name}`, onclick: () => app.change(S => { S.types = S.types.filter(x => x.id !== t.id); }, `« ${t.name} » supprimé`) }, icon('trash')))),
    app.S.types.length ? '' : h('li', { class: 'hint' }, 'Aucun horaire préenregistré.'));
  const off = app.watch(paint); paint();
  sheet('Horaires préenregistrés', [h('p', { class: 'say hint' }, 'Touche un horaire pour le modifier. Ils apparaissent en haut quand tu ajoutes un jour.'), list, h('div', { class: 'stack' },
    h('button', { type: 'button', class: 'btn main', onclick: () => editor(app, { type: {} }) }, icon('plus'), 'Préenregistrer un horaire'),
    h('button', { type: 'button', class: 'link mid-link', onclick: () => app.change(S => { const has = new Set(S.types.map(t => t.name)); S.types.push(...C.starter().filter(t => !has.has(t.name))); }, 'Horaires de base remis') }, 'Remettre les horaires de base'))], { onclose: off });
}
