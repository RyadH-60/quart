// Missions : entreprise, agence, taux, dates, et ce qu'elles rapportent.
import * as C from './core.js';
import * as M from './pay.js';
import { h, icon, sheet, field, toast } from './ui.js';
const fr = n => n ? String(Math.round(n * 100) / 100).replace('.', ',') : '';

export function missionEditor(app, m) {
  const isNew = !m, v = { id: C.uid(), name: '', agency: '', rate: 0, start: '', end: '', nightP: 0, sunP: 0, meal: 0, trip: 0, prime: true, ...m };
  const txt = (k, ph, max = 40) => h('input', { type: 'text', maxlength: max, value: v[k], placeholder: ph, autocomplete: 'off', oninput: e => { v[k] = e.target.value; } });
  const bad = new Set(), err = h('p', { class: 'alert hot', role: 'status', hidden: true });
  const num = (k, ph, max) => { const i = h('input', { type: 'text', inputmode: 'decimal', maxlength: 7, value: fr(v[k]), placeholder: ph, autocomplete: 'off', oninput: () => { const t = i.value.trim().replace(',', '.'), n = t === '' ? 0 : Number(t); if (n >= 0 && n <= max) { v[k] = n; bad.delete(k); i.removeAttribute('aria-invalid'); } else { bad.add(k); i.setAttribute('aria-invalid', 'true'); } } }); return i; };
  const date = k => h('input', { type: 'date', value: v[k], onchange: e => { v[k] = e.target.value; } });
  const prime = h('input', { type: 'checkbox', class: 'check', onchange: () => { v.prime = prime.checked; } }); prime.checked = v.prime;
  const more = v.nightP || v.sunP || v.meal || v.trip;
  const form = h('form', { class: 'form', novalidate: true, onsubmit: e => {
    e.preventDefault(); const msg = bad.size ? 'Un des nombres n’est pas valable.' : v.start && v.end && v.end < v.start ? 'La fin est avant le début.' : null;
    err.hidden = !msg; err.textContent = msg || ''; if (msg) return;
    v.name = v.name.trim() || 'Mission'; v.agency = v.agency.trim(); box.close();
    const free = isNew ? app.S.slots.filter(x => !x.m && M.isOn(v, x.d)).length : 0;
    app.change(S => { const i = S.missions.findIndex(x => x.id === v.id); i < 0 ? S.missions.push(v) : S.missions[i] = v; S.cfg.tip = false; if (isNew) S.slots.forEach(x => { if (!x.m && M.isOn(v, x.d)) x.m = v.id; }); }, isNew ? `Mission ajoutée${free ? `, ${free} créneau${free > 1 ? 'x rattachés' : ' rattaché'}` : ''}` : 'Mission enregistrée');
  } },
    field('Entreprise', txt('name', 'Où tu travailles')), field('Agence d’intérim', txt('agency', 'Facultatif')),
    field('Taux horaire brut (€)', num('rate', 'Ex. 12,50', 500), 'Il est écrit sur ton contrat de mission.'),
    h('div', { class: 'two' }, field('Début', date('start')), field('Fin prévue', date('end'))),
    h('details', { open: more ? true : null }, h('summary', {}, 'Paniers, trajets et majorations'), h('div', { class: 'two pad' },
      field('Panier par jour (€)', num('meal', '0', 200)), field('Trajet par jour (€)', num('trip', '0', 200)),
      field('Majoration de nuit (%)', num('nightP', '0', 200)), field('Majoration dimanche (%)', num('sunP', '0', 200)))),
    h('label', { class: 'tick-row' }, prime, h('span', {}, h('b', {}, 'Compter la fin de mission et les congés'), h('small', {}, '10 % + 10 %. À décocher en CDI intérimaire.'))),
    !isNew && h('button', { type: 'button', class: 'link bad', onclick: () => { box.close(); app.change(S => { S.missions = S.missions.filter(x => x.id !== v.id); S.slots.forEach(x => { if (x.m === v.id) x.m = ''; }); }, 'Mission supprimée, tes heures sont gardées'); } }, icon('trash'), 'Supprimer la mission'),
    h('div', { class: 'foot' }, err, h('button', { type: 'submit', class: 'btn main' }, isNew ? 'Ajouter la mission' : 'Enregistrer')));
  const box = sheet(isNew ? 'Nouvelle mission' : 'Mission', form, { kind: 'edit' });
}

export function missionsScreen(app) {
  const S = app.S, now = C.today(), all = M.lines(S);
  const over = S.missions.filter(m => m.end && m.end < now).sort((a, b) => b.end.localeCompare(a.end)), on = S.missions.filter(m => !over.includes(m));
  const when = m => { if (m.start > now) return `commence le ${C.shortDay(m.start)}`; if (!m.end) return 'en cours'; const n = M.daysTo(now, m.end); return n < 0 ? `finie le ${C.shortDay(m.end)}` : !n ? 'dernier jour aujourd’hui' : n === 1 ? 'se termine demain' : `se termine dans ${n} jours`; };
  const card = m => { const it = all.filter(i => i.x.m === m.id && i.done), p = M.money(S, it), span = m.start && m.end && m.start <= now && now <= m.end ? Math.min(100, (M.daysTo(m.start, now) + 1) / (M.daysTo(m.start, m.end) + 1) * 100) : null;
    return h('li', {}, h('button', { type: 'button', class: 'card mis', onclick: () => missionEditor(app, m) },
      h('span', { class: 'l1' }, h('b', {}, m.name), h('b', {}, C.dur(p.min))), h('span', { class: 'l2' }, [m.agency, when(m)].filter(Boolean).join(' · ')),
      span != null && h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { vars: { width: span + '%' } })),
      m.rate > 0 ? h('span', { class: 'purse' }, h('span', {}, 'Gagné', h('b', {}, M.eur(p.total))), m.prime && h('span', {}, 'dont fin de mission et congés', h('b', {}, M.eur(p.ifm + p.cp)))) : h('span', { class: 'l2' }, 'Ajoute ton taux horaire pour voir ta paie'))); };
  const r = M.rights(S.slots), goal = (t, sub, n, max) => h('div', { class: 'goal' }, h('p', {}, h('b', {}, t), h('span', {}, `${C.dur(n)} / ${max} h`)), h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { vars: { width: Math.min(100, n / max / .6) + '%' } })), h('small', {}, n >= max * 60 ? 'Seuil atteint. ' : `Encore ${C.dur(max * 60 - n)}. `, sub));
  return [h('h1', { class: 'title' }, 'Missions'),
    on.length ? h('ul', { class: 'cards' }, on.map(card)) : h('p', { class: 'card' }, 'Ajoute ta mission avec son taux horaire : l’appli calcule ta paie, tes heures sup et ta prime de fin de mission.'),
    h('button', { type: 'button', class: `btn ${S.missions.length ? '' : 'main'}`, onclick: () => missionEditor(app) }, icon('plus'), 'Ajouter une mission'),
    over.length > 0 && h('section', {}, h('h2', { class: 'sec' }, 'Terminées'), h('ul', { class: 'cards' }, over.map(card))),
    h('section', {}, h('h2', { class: 'sec' }, 'Tes seuils'), h('div', { class: 'card goals' },
      goal('Mutuelle intérim', 'Sur 12 mois, toutes agences. Elle devient automatique.', r.sante, 414),
      goal('Chômage', 'Sur 24 mois, ou 130 jours. 758 h suffisent pour une première demande.', r.chomage, 910)),
      h('p', { class: 'hint' }, 'Calculé avec les heures notées ici. Règles de décembre 2026 pour les moins de 55 ans : seuls ta mutuelle et France Travail peuvent confirmer.'))];
}
