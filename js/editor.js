// La feuille d'ajout : horaires types, heures, réglette de 36 h, pause, jours.
import * as C from './core.js';
import { h, icon, sheet, field } from './ui.js';
import { bands } from './band.js';
import { guess, isOn } from './pay.js';
import { typeManager } from './types.js';
const SPAN = 2160, STEP = 15;

export function editor(app, { slot, day, type, first }) {
  const isType = !!type, isNew = isType ? !type.id : !slot;
  const v = isType ? { s: 540, e: 1020, p: 60, name: '', ...type } : slot ? { ...slot } : { d: day, n: '', m: guess(app.S, day), ...suggest(app.S.slots, day), ...first };
  const picked = new Set(isType ? [] : [v.d]); let mon = isType ? null : C.monday(v.d);

  // --- Heures
  const inS = h('input', { type: 'time', class: 'time', 'aria-label': 'Début', required: true, onchange: () => typed('s', inS) });
  const inE = h('input', { type: 'time', class: 'time', 'aria-label': 'Fin', required: true, onchange: () => typed('e', inE) });
  const plus = h('span', { class: 'next' }, 'le lendemain');
  const typed = (k, el) => { const t = C.parseTime(el.value); if (t == null) el.value = C.hhmm(v[k]); else v[k] = t; paint(); };

  // --- Réglette
  const fill = h('div', { class: 'r-fill' });
  const knob = (k, name) => h('button', { type: 'button', class: 'knob', role: 'slider', 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': SPAN, onkeydown: e => {
    const n = { ArrowLeft: -STEP, ArrowDown: -STEP, ArrowRight: STEP, ArrowUp: STEP }[e.key]; if (n) { e.preventDefault(); move(k, n, v.s, C.endOf(v)); }
  } });
  const kS = knob('s', 'Régler le début'), kE = knob('e', 'Régler la fin');
  const rail = h('div', { class: 'rail' }, h('div', { class: 'r-night n1' }), h('div', { class: 'r-night n2' }), fill, kS, kE);
  const snap = n => Math.round(n / STEP) * STEP;
  function move(k, delta, s0, e0) {
    let s = s0, e = e0;
    if (k === 's') s = Math.max(0, Math.min(C.DAY - STEP, snap(s0 + delta), e0 - STEP));
    else if (k === 'e') e = Math.max(s0 + STEP, Math.min(SPAN, s0 + C.DAY - STEP, snap(e0 + delta)));
    else { s = Math.max(0, Math.min(C.DAY - STEP, SPAN - (e0 - s0), snap(s0 + delta))); e = s + e0 - s0; }
    if (k === 's' && e - s >= C.DAY) s = e - C.DAY + STEP;
    v.s = s; v.e = e % C.DAY; paint();
  }
  let drag = null;
  rail.addEventListener('pointerdown', e => {
    const r = rail.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * SPAN, s0 = v.s, e0 = C.endOf(v);
    const near = 30 / r.width * SPAN, ds = Math.abs(x - s0), de = Math.abs(x - e0);
    const k = Math.min(ds, de) < near || x < s0 || x > e0 ? (ds < de ? 's' : 'e') : 'all';
    drag = { k, x: e.clientX, w: r.width, s0, e0 }; rail.setPointerCapture(e.pointerId); rail.classList.add('on');
  });
  rail.addEventListener('pointermove', e => { if (drag) move(drag.k, (e.clientX - drag.x) / drag.w * SPAN, drag.s0, drag.e0); });
  for (const n of ['pointerup', 'pointercancel']) rail.addEventListener(n, () => { drag = null; rail.classList.remove('on'); });

  // --- Pause
  const pIn = h('input', { type: 'text', inputmode: 'numeric', maxlength: 3, class: 'mini', placeholder: 'Autre', 'aria-label': 'Pause en minutes', oninput: () => { v.p = Math.min(999, +pIn.value.replace(/\D/g, '') || 0); paint(true); }, onblur: () => paint() });
  const pauses = [0, 20, 30, 45, 60].map(p => h('button', { type: 'button', class: 'chip', 'aria-label': p ? `Pause de ${p} minutes` : 'Aucune pause', onclick: () => { v.p = p; paint(); } }, p ? String(p) : 'Aucune'));

  // --- Horaires types
  // Boutons créés une seule fois : les recréer pendant un appui ferait perdre cet appui.
  let typeBtns = [], sig = '';
  const makeTypes = () => { const j = JSON.stringify(app.S.types); if (j === sig) return; sig = j; typeBtns = app.S.types.map(t => h('button', { type: 'button', class: 'chip type', onclick: () => { v.s = t.s; v.e = t.e; v.p = t.p; paint(); } }, h('b', {}, t.name), h('span', {}, `${C.clock(t.s)}–${C.clock(t.e)}`))); types.replaceChildren(...typeBtns, h('button', { type: 'button', class: 'chip type manage', onclick: () => typeManager(app) }, icon('pen'), app.S.types.length ? 'Gérer' : 'Préenregistrer un horaire')); };
  const types = h('div', { class: 'chips scroll' });
  const paintTypes = () => typeBtns.forEach((b, i) => { const t = app.S.types[i]; b.setAttribute('aria-pressed', String(t.s === v.s && t.e === v.e && t.p === v.p)); });

  // --- Mission
  const near = app.S.missions.filter(m => m.id === v.m || isOn(m, v.d || C.today())), list = near.length ? near : app.S.missions;
  const misBtns = list.map(m => h('button', { type: 'button', class: 'chip', onclick: () => { v.m = v.m === m.id ? '' : m.id; paint(); } }, m.name));

  // --- Jours : le même créneau sur plusieurs jours d'un coup
  const daysBox = h('div', { class: 'days7' }), daysTitle = h('span', {});
  const paintDays = () => {
    daysTitle.textContent = `${C.shortDay(mon)} – ${C.shortDay(C.addDays(mon, 6))}`;
    daysBox.replaceChildren(...C.weekDays(mon).map((d, i) => h('button', { type: 'button', class: 'day1', 'aria-pressed': String(picked.has(d)), 'aria-label': C.longDay(d), disabled: !isNew && d === slot.d, onclick: () => { picked.has(d) ? picked.delete(d) : picked.add(d); paintDays(); paint(); } }, h('span', {}, C.DAYS[i][0].toUpperCase()), h('b', {}, +d.slice(8)))));
  };
  const go = n => { mon = C.addDays(mon, n * 7); paintDays(); };

  const note = h('input', { type: 'text', maxlength: 120, value: v.n || '', placeholder: 'Facultatif', autocomplete: 'off', oninput: () => { v.n = note.value; } });
  const name = h('input', { type: 'text', maxlength: 24, value: v.name || '', placeholder: 'Matin, Soir, Samedi…', autocomplete: 'off', oninput: () => { v.name = name.value; } });
  const alert = h('p', { class: 'alert', role: 'status', hidden: true });
  const okTxt = h('span', {}), okDur = h('b', {}), ok = h('button', { type: 'submit', class: 'btn main save' }, okTxt, okDur);

  // « d » n'existe pas pour un horaire type : on prend un jour neutre pour les calculs
  const cur = d => ({ ...v, d: d || v.d || '2026-01-15' });
  function paint(typing) {
    inS.value = C.hhmm(v.s); inE.value = C.hhmm(v.e); plus.hidden = !C.overnight(v);
    if (!typing) pIn.value = [0, 20, 30, 45, 60].includes(v.p) ? '' : v.p;
    pauses.forEach((b, i) => b.setAttribute('aria-pressed', String([0, 20, 30, 45, 60][i] === v.p)));
    const e = C.endOf(v), pc = n => n / SPAN * 100 + '%';
    fill.replaceChildren(...bands(v.s, e).map(b => h('i', { class: b.night ? 'nuit' : 'jour', vars: { left: pc(b.a), width: pc(b.b - b.a) } })));
    kS.style.left = pc(v.s); kE.style.left = pc(e);
    kS.setAttribute('aria-valuenow', v.s); kS.setAttribute('aria-valuetext', C.clock(v.s)); kE.setAttribute('aria-valuenow', e); kE.setAttribute('aria-valuetext', C.clock(v.e));
    paintTypes(); misBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(list[i].id === v.m)));
    const bad = C.problem(cur()), days = [...picked].sort();
    let msg = bad, warn = false;
    if (!bad && !isType) {
      const hit = days.flatMap(d => C.clash(cur(d), app.S.slots).map(o => ({ d, o })))[0], dst = days.find(d => C.shiftDst(cur(d))), mis = app.S.missions.find(m => m.id === v.m), out = mis && days.find(d => !isOn(mis, d));
      if (hit) { warn = true; msg = `Chevauche ${C.clock(hit.o.s)}–${C.clock(hit.o.e)} du ${C.longDay(hit.o.d)}. Ces heures seraient comptées deux fois.`; }
      else if (out) msg = `${C.longDay(out).replace(/^./, c => c.toUpperCase())} est hors des dates de la mission ${mis.name}.`;
      else if (dst) msg = `Changement d’heure cette nuit-là : ${C.shiftDst(cur(dst)) < 0 ? '1 h de moins' : '1 h de plus'}, c’est compté.`;
    }
    alert.hidden = !msg; alert.className = 'alert' + (bad || warn ? ' hot' : ''); alert.replaceChildren(...(msg ? [bad || warn ? icon('warn') : '', h('span', {}, msg)] : []));
    const n = days.length;
    ok.disabled = !!bad || (!isType && !n);
    okTxt.textContent = isType ? 'Enregistrer' : warn ? (isNew ? 'Ajouter quand même' : 'Enregistrer quand même') : isNew ? (n > 1 ? `Ajouter ${n} jours` : 'Ajouter') : n > 1 ? `Enregistrer et copier (${n - 1})` : 'Enregistrer';
    okDur.textContent = bad ? '' : C.dur(C.net(cur(days[0])) * (isType ? 1 : n || 1));
  }

  function submit(e) {
    e.preventDefault(); if (ok.disabled) return;
    if (isType) {
      const t = { id: v.id || C.uid(), name: (v.name || '').trim() || 'Horaire', s: v.s, e: v.e, p: v.p || 0 };
      box.close(); return app.change(S => { const i = S.types.findIndex(x => x.id === t.id); i < 0 ? S.types.push(t) : S.types[i] = t; }, isNew ? `Horaire « ${t.name} » enregistré` : 'Horaire modifié');
    }
    const base = { ...v, n: (v.n || '').trim() }, days = [...picked].sort();
    box.close();
    app.change(S => {
      if (!isNew) S.slots = S.slots.map(x => x.id === slot.id ? { ...base, id: slot.id, d: slot.d } : x);
      for (const d of days) if (isNew || d !== slot.d) S.slots.push(C.copyTo(base, d));
    }, isNew ? (days.length > 1 ? `${days.length} créneaux ajoutés` : `Ajouté : ${C.dur(C.net({ ...base, d: days[0] }))} ${C.longDay(days[0])}`) : 'Créneau enregistré');
  }

  const form = h('form', { class: 'form', novalidate: true, onsubmit: submit },
    isType ? field('Nom', name) : types,
    h('div', { class: 'times' }, h('label', {}, h('span', { class: 'lab' }, 'Début'), inS), h('span', { class: 'arrow', 'aria-hidden': 'true' }, icon('right')), h('label', {}, h('span', { class: 'lab' }, 'Fin ', plus), inE)),
    h('div', {}, rail, h('div', { class: 'r-scale', 'aria-hidden': 'true' }, ['0', '6', '12', '18', '24', '6', '12 h'].map((t, i) => h('span', { vars: { left: i / 6 * 100 + '%' } }, t)))),
    h('div', {}, h('p', { class: 'lab' }, 'Pause (minutes)'), h('div', { class: 'pauses' }, pauses, h('span', { class: 'other' }, pIn))),
    !isType && h('div', {}, h('div', { class: 'lab-row' }, h('p', { class: 'lab' }, isNew ? 'Jours' : 'Copier aussi sur'), h('div', { class: 'weekpick' },
      h('button', { type: 'button', class: 'round sm', 'aria-label': 'Jours de la semaine d’avant', onclick: () => go(-1) }, icon('left')), daysTitle,
      h('button', { type: 'button', class: 'round sm', 'aria-label': 'Jours de la semaine d’après', onclick: () => go(1) }, icon('right')))), daysBox),
    !isType && misBtns.length > 0 && h('div', {}, h('p', { class: 'lab' }, 'Mission'), h('div', { class: 'chips' }, misBtns)),
    !isType && field('Note', note),
    h('div', { class: 'links' },
      !isType && h('button', { type: 'button', class: 'link', onclick: () => editor(app, { type: { s: v.s, e: v.e, p: v.p } }) }, icon('save'), 'Préenregistrer cet horaire'),
      !isNew && h('button', { type: 'button', class: 'link bad', onclick: () => { box.close(); app.change(S => { if (isType) S.types = S.types.filter(x => x.id !== v.id); else S.slots = S.slots.filter(x => x.id !== slot.id); }, isType ? 'Horaire supprimé' : 'Créneau supprimé'); } }, icon('trash'), 'Supprimer')),
    h('div', { class: 'foot' }, alert, ok));
  if (!isType) { paintDays(); makeTypes(); }
  paint();
  const title = isType ? (isNew ? 'Nouvel horaire' : 'Modifier l’horaire') : C.longDay(v.d).replace(/^./, c => c.toUpperCase());
  const off = isType ? null : app.watch(() => { makeTypes(); paint(true); });
  const box = sheet(title, form, { kind: 'edit', onclose: off });
  if (!isType) (box.el.querySelector('.type') || ok).focus({ preventScroll: true });
}

// Propose les heures les plus probables : celles du dernier jour travaillé, au même rang dans la journée.
export function suggest(slots, d) {
  const same = slots.filter(x => x.d === d).sort(C.byTime), k = same.length;
  const past = [...new Set(slots.filter(x => x.d < d).map(x => x.d))].sort().reverse().slice(0, 21);
  for (const p of past) {
    const x = slots.filter(y => y.d === p).sort(C.byTime)[k];
    if (x && !C.clash({ ...x, id: '', d }, slots).length) return { s: x.s, e: x.e, p: x.p || 0 };
  }
  if (!k) return { s: 540, e: 1020, p: 60 };
  const end = C.endOf(same[k - 1]);
  return end + 300 <= C.DAY - STEP ? { s: end + 60, e: end + 300, p: 0 } : { s: Math.max(0, same[0].s - 240), e: same[0].s || 240, p: 0 };
}
