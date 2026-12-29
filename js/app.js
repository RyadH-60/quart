import * as C from './core.js';
import { h, svg, icon, sheet, ask, toast, field, calm } from './ui.js';
import { bands } from './band.js';
import { editor } from './editor.js';
import { load, save } from './store.js';
import { qrImage } from './qr.js';
import * as M from './pay.js';
import { missionsScreen, missionEditor } from './missions.js';
import { typeManager } from './types.js';
import { releve } from './releve.js';

const root = document.getElementById('app'), cap = s => s[0].toUpperCase() + s.slice(1);
let S = C.blank(), broken = false;
const V = { tab: 'week', mon: C.monday(C.today()), month: null, year: null, per: 'week', at: C.today(), pick: null };
let known = new Set(), shown = null, dir = 0;
const subs = new Set(), app = { get S() { return S; }, change, quiet: fn => { fn(S); store(); if (!screen.contains(document.activeElement)) render(); }, out: (...a) => out(...a), watch: f => { subs.add(f); return () => subs.delete(f); } };

// --- Modifier puis enregistrer, avec retour en arrière possible
let queue = Promise.resolve();
const store = () => { const c = structuredClone(S); return queue = queue.then(() => save(c)).catch(() => toast('Enregistrement impossible : le stockage du téléphone est plein ou bloqué.')); };
function change(fn, msg) {
  const before = structuredClone(S); fn(S); store(); refresh();
  if (msg) toast(msg, { label: 'Annuler', run: () => { S = before; store(); refresh(); } });
}

const refresh = () => { render(); subs.forEach(f => f()); };

// --- Morceaux partagés
const seg = (a, b, night, plan, extra = '') => h('i', { class: `${night ? 'nuit' : 'jour'}${plan ? ' plan' : ''} ${extra}`, vars: { left: a / 14.4 + '%', width: (b - a) / 14.4 + '%' } });
function strip(d) {
  const out = [];
  for (const x of S.slots) {
    const off = x.d === d ? 0 : C.overnight(x) && C.addDays(x.d, 1) === d ? C.DAY : null; if (off == null) continue;
    for (const b of bands(x.s, C.endOf(x))) { const a = Math.max(b.a, off) - off, z = Math.min(b.b, off + C.DAY) - off; if (z > a) out.push(seg(a, z, b.night, !C.isDone(x), known.has(x.id) ? '' : 'new')); }
  }
  return out;
}
const legend = () => h('p', { class: 'legend' }, h('span', {}, h('i', { class: 'jour' }), 'jour'), h('span', {}, h('i', { class: 'nuit' }), 'nuit (21 h – 6 h)'), h('span', {}, h('i', { class: 'jour plan' }), 'prévu'));
const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
const planned = min => `${C.dur(min)} prévue${min >= 120 ? 's' : ''}`;

function dial() { // cadran de 24 h : les créneaux d'aujourd'hui et l'heure qu'il est
  const d = C.today(), arcs = [], R = 38, ring = (cls, a, b) => svg('circle', { cx: 50, cy: 50, r: R, class: cls, pathLength: 1440, 'stroke-dasharray': `${b - a} ${1440 - b + a}`, 'stroke-dashoffset': -a, transform: 'rotate(-90 50 50)' });
  for (const x of S.slots) {
    const off = x.d === d ? 0 : C.overnight(x) && C.addDays(x.d, 1) === d ? C.DAY : null; if (off == null) continue;
    for (const b of bands(x.s, C.endOf(x))) { const a = Math.max(b.a, off) - off, z = Math.min(b.b, off + C.DAY) - off; if (z > a) arcs.push(ring((b.night ? 'a-nuit' : 'a-jour') + (C.isDone(x) ? '' : ' a-plan'), a, z)); }
  }
  const t = C.sumDay(S.slots, d).total;
  return svg('svg', { viewBox: '0 0 100 100', class: 'dial', role: 'img', 'aria-label': `Aujourd’hui : ${C.dur(t)}` },
    svg('circle', { cx: 50, cy: 50, r: R, class: 'a-bg' }), arcs,
    [0, 6, 12, 18].map(k => svg('path', { d: 'M50 23v4', class: 'tick', transform: `rotate(${k * 15} 50 50)` })),
    svg('g', { class: 'hand', transform: `rotate(${nowMin() / 4} 50 50)` }, svg('path', { d: 'M50 50V6' }), svg('circle', { cx: 50, cy: 50, r: 3.5 })));
}

// --- Écran Semaine
function week() {
  const now0 = C.today();
  const m = C.today().slice(0, 7), t = C.month(S.slots, m), w = C.sumWeek(S.slots, V.mon), hits = C.clashSet(S.slots), now = C.today(), isNow = V.mon === C.monday(now);
  const big = h('p', { class: 'big' }, C.dur(t.done)); if (shown != null && shown !== t.done) roll(big, shown, t.done); shown = t.done;
  const items = M.lines(S), pm = M.money(S, items.filter(i => i.done && i.d.startsWith(m))), pw = M.money(S, items.filter(i => i.x.d >= V.mon && i.x.d < C.addDays(V.mon, 7)));
  const extra = [pm.total ? `≈ ${M.eur(pm.total)} brut` : null, t.plan ? '+ ' + planned(t.plan) : null].filter(Boolean).join(' · ');
  const warn = M.alerts(S.slots, V.mon), last = C.addDays(C.monday(now0), -7), late = Object.keys(S.sent).length > 0 && !S.sent[last] && C.sumWeek(S.slots, last).done > 0;
  const goal = S.cfg.week, gap = goal ? w.total - goal : 0;
  const sun = C.addDays(V.mon, 6), multi = new Set(S.slots.filter(x => x.d >= V.mon && x.d <= sun).map(x => x.m)).size > 1;
  const grid = h('ol', { class: `plan-week ${dir > 0 ? 'in-r' : dir < 0 ? 'in-l' : ''}` }, C.weekDays(V.mon).map((d, i) => {
    const l = S.slots.filter(x => x.d === d).sort(C.byTime), tot = C.sumDay(S.slots, d).total;
    return h('li', { class: d === now ? 'day now' : 'day' },
      h('button', { type: 'button', class: 'add', 'aria-label': `Ajouter un créneau ${C.longDay(d)}${tot ? ', déjà ' + C.dur(tot) : ''}`, onclick: () => editor(app, { day: d }) },
        h('span', { class: 'dname' }, h('span', {}, C.DAYS[i].slice(0, 3)), h('b', {}, +d.slice(8))),
        h('span', { class: 'strip' }, strip(d), d === now && h('em', { vars: { left: nowMin() / 14.4 + '%' } })),
        h('span', { class: 'tot' }, tot ? C.dur(tot) : icon('plus'))),
      M.holiday(d) && h('p', { class: 'ferie' }, 'Férié : ' + M.holiday(d)),
      l.map(x => h('button', { type: 'button', class: 'slot', onclick: () => editor(app, { slot: x }) },
        hits.has(x.id) && h('span', { class: 'hit' }, icon('warn'), h('span', { class: 'sr' }, 'Chevauchement. ')),
        h('b', {}, `${C.clock(x.s)} – ${C.clock(x.e)}`), h('span', { class: 'more' }, [multi && mname(x.m), C.overnight(x) && 'finit le lendemain', x.p && `pause ${C.dur(x.p)}`, x.n].filter(Boolean).join(' · ')))));
  }));
  dir = 0;
  let sx = null, sy;
  grid.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
  grid.addEventListener('touchend', e => { if (sx == null) return; const x = e.changedTouches[0].clientX - sx, y = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) goWeek(x < 0 ? 1 : -1); }, { passive: true });
  return [
    install(),
    h('section', { class: 'hero', 'aria-label': 'Ce mois-ci' }, h('div', {}, h('h1', {}, cap(C.monthName(m))), big, h('p', { class: 'sub' }, extra || (t.done ? 'faites ce mois-ci' : 'Touche un jour pour ajouter tes horaires.'))), dial()),
    punch(),
    late && h('button', { type: 'button', class: 'card nudge', onclick: () => releve(app, last) }, h('span', {}, h('b', {}, 'Semaine dernière : relevé pas envoyé'), h('small', {}, `${C.dur(C.sumWeek(S.slots, last).done)} à transmettre à ton agence`)), icon('send')),
    S.cfg.tip && !S.missions.length && S.slots.length > 0 && h('div', { class: 'card nudge' }, h('button', { type: 'button', class: 'nudge-main', onclick: () => missionEditor(app) }, h('b', {}, 'Ajoute ta mission'), h('small', {}, 'Avec ton taux horaire, tu verras ta paie estimée')), h('button', { type: 'button', class: 'round', 'aria-label': 'Masquer ce conseil', onclick: () => change(S => { S.cfg.tip = false; }) }, icon('close'))),
    h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'round', 'aria-label': 'Semaine précédente', onclick: () => goWeek(-1) }, icon('left')),
      h('button', { type: 'button', class: 'bar-mid', disabled: isNow, 'aria-label': isNow ? null : 'Revenir à cette semaine', onclick: () => { dir = V.mon < C.monday(now) ? 1 : -1; V.mon = C.monday(now); render(); } },
        h('b', {}, isNow ? 'Cette semaine' : `Semaine ${C.weekNo(V.mon)}`), h('span', {}, `${C.shortDay(V.mon)} – ${C.shortDay(sun)}`)),
      h('button', { type: 'button', class: 'round', 'aria-label': 'Semaine suivante', onclick: () => goWeek(1) }, icon('right'))),
    h('section', { class: 'card flush' }, h('div', { class: 'scale', 'aria-hidden': 'true' }, h('span', {}, ['0', '6', '12', '18', '24'].map((x, i) => h('i', { vars: { left: i * 25 + '%' } }, x)))), grid,
      h('div', { class: 'week-tot' }, h('span', {}, 'Total de la semaine', w.plan && w.done ? h('small', {}, `${C.dur(w.done)} faites, ${planned(w.plan)}`) : w.plan ? h('small', {}, 'heures prévues') : null, goal && w.total ? h('small', {}, gap === 0 ? `pile tes ${C.dur(goal)}` : `${C.dur(Math.abs(gap))} ${gap > 0 ? 'de plus' : 'de moins'} que tes ${C.dur(goal)}`) : null, (pw.total > 0 || pw.ot > 0) && h('small', {}, [pw.total > 0 && `≈ ${M.eur(pw.total)} brut`, pw.ot > 0 && `dont ${C.dur(pw.ot)} sup`].filter(Boolean).join(', '))), h('b', {}, C.dur(w.total)))),
    warn.length > 0 && h('ul', { class: 'warns' }, warn.map(x => h('li', {}, icon('warn'), h('span', {}, x)))),
    legend(),
    w.total > 0 && h('button', { type: 'button', class: 'btn main', onclick: () => releve(app, V.mon) }, icon(S.sent[V.mon] ? 'check' : 'send'), S.sent[V.mon] ? 'Relevé envoyé, le renvoyer' : 'Envoyer mes heures à l’agence'),
    h('button', { type: 'button', class: 'btn', onclick: copyPrev }, icon('copy'), 'Copier la semaine précédente')];
}
const mname = id => S.missions.find(m => m.id === id)?.name || '';
const goWeek = n => { dir = n; V.mon = C.addDays(V.mon, 7 * n); render(); };
function copyPrev() {
  const { added, skipped } = C.copyWeek(S.slots, V.mon), n = added.length;
  if (!n) return toast(skipped ? 'Déjà fait : ces horaires sont déjà pris cette semaine.' : 'La semaine précédente est vide.');
  change(S => S.slots.push(...added), `${n} créneau${n > 1 ? 'x copiés' : ' copié'}${skipped ? `, ${skipped} ignoré${skipped > 1 ? 's' : ''} (déjà pris)` : ''}`);
}
function roll(el, a, b) {
  if (calm()) return; const t0 = performance.now();
  const f = t => { const k = Math.min(1, (t - t0) / 500), z = 1 - (1 - k) ** 3; el.textContent = C.dur(a + (b - a) * z); if (k < 1 && el.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f);
}

// --- Pointage en direct
function punch() {
  if (!S.clock) return h('button', { type: 'button', class: 'btn punch', onclick: () => change(S => { S.clock = Math.floor(Date.now() / 6e4) * 6e4; }, 'C’est parti, bon courage !') }, h('i', { class: 'dot' }), 'Je commence maintenant');
  const a = new Date(S.clock);
  return h('div', { class: 'live' }, h('p', {}, h('i', { class: 'dot on' }), h('span', {}, h('b', { id: 'live' }, C.dur((Date.now() - S.clock) / 6e4)), ` depuis ${C.clock(a.getHours() * 60 + a.getMinutes())}`)),
    h('button', { type: 'button', class: 'link', onclick: () => change(S => { S.clock = null; }, 'Pointage abandonné') }, 'Abandonner'),
    h('button', { type: 'button', class: 'btn main', onclick: stop }, 'J’ai fini'));
}
function stop() {
  const a = new Date(S.clock), b = new Date(), min = (Date.now() - S.clock) / 6e4, m = x => x.getHours() * 60 + x.getMinutes();
  const x = { id: C.uid(), d: C.iso(a), s: m(a), e: m(b), p: 0, n: '', m: M.guess(S, C.iso(a)) };
  if (min < 1) return change(S => { S.clock = null; }, 'Moins d’une minute : rien n’est compté.');
  if (min >= 1380 || C.problem(x)) { toast('Pointage trop long : corrige l’heure de fin.'); S.clock = null; store(); render(); return editor(app, { day: x.d, first: { s: x.s } }); }
  const hit = C.clash(x, S.slots).length;
  change(S => { S.clock = null; S.slots.push(x); }); V.mon = C.monday(x.d); render();
  toast(hit ? 'Enregistré, mais ça chevauche un autre créneau.' : `${C.dur(C.net(x))} enregistrées`, { label: 'Ajuster', run: () => editor(app, { slot: x }) });
}

// --- Écran Mois
const stack = (t, max) => h('span', { class: 'hbar', 'aria-hidden': 'true' }, t.done > 0 && h('i', { class: 'fait', vars: { width: t.done / max * 100 + '%' } }), t.plan > 0 && h('i', { class: 'fait plan', vars: { width: t.plan / max * 100 + '%' } }));
function months() {
  if (V.month) return monthDetail(V.month);
  const it = M.lines(S).filter(i => i.done), gain = k => { const n = M.money(S, it.filter(i => i.d.startsWith(k))).total; return n ? ` · ≈ ${M.eur(n)} brut` : ''; };
  const l = C.monthsWith(S.slots).map(m => C.month(S.slots, m)); if (!l.length) return [h('h1', { class: 'title' }, 'Mois'), empty('Tes mois s’empileront ici dès le premier créneau.')];
  const years = [...new Set(l.map(t => t.m.slice(0, 4)))], max = Math.max(...l.map(t => t.total));
  return [h('h1', { class: 'title' }, 'Mois'), years.map(y => { const a = l.filter(t => t.m.startsWith(y)), n = a.reduce((s, t) => s + t.done, 0);
    return h('section', {}, h('div', { class: 'year' }, h('h2', {}, y), h('span', {}, `${C.dur(n)} faites`)), h('ul', { class: 'card flush' }, a.map(t => h('li', {}, h('button', { type: 'button', class: 'mrow', onclick: () => { V.month = t.m; render(true); } },
      h('span', { class: 'l1' }, h('b', {}, cap(C.monthName(t.m, false))), h('b', {}, C.dur(t.done || t.total))), stack(t, max),
      h('span', { class: 'l2' }, t.days ? `${t.days} jour${t.days > 1 ? 's' : ''}${gain(t.m)}` : 'rien de fait pour l’instant', t.plan > 0 && t.done > 0 && ` · + ${planned(t.plan)}`))))));
  })];
}
const stat = (l, v) => h('div', {}, h('dt', {}, l), h('dd', {}, v));
function monthDetail(m) {
  const p = M.money(S, M.lines(S).filter(i => i.done && i.d.startsWith(m)));
  const t = C.month(S.slots, m), lead = C.weekday(m + '-01');
  return [h('div', { class: 'bar' }, h('button', { type: 'button', class: 'round', 'aria-label': 'Retour à tous les mois', onclick: () => { V.month = null; render(true); } }, icon('left')), h('h1', { class: 'mid' }, cap(C.monthName(m))), h('span', { class: 'round' })),
    h('p', { class: 'big' }, C.dur(t.done)), h('p', { class: 'sub' }, t.plan ? `faites, + ${planned(t.plan)}` : 'faites'),
    h('dl', { class: 'stats' }, stat('Jours travaillés', t.days), stat('Par semaine', C.dur(t.avg)), stat('Heures de nuit', C.dur(t.night)), stat('Heures sup', C.dur(p.ot)), stat('En centièmes', M.dec(t.done))),
    slip(p), t.done > 0 && checkPay(m, t, p),
    h('div', { class: 'card cal' }, C.DAYS.map(d => h('span', { class: 'cal-h', 'aria-hidden': 'true' }, d[0].toUpperCase())), Array.from({ length: lead }, () => h('span')),
      Array.from({ length: C.daysIn(m) }, (_, i) => { const d = `${m}-${String(i + 1).padStart(2, '0')}`, p = t.perDay[d];
        return h('button', { type: 'button', class: `cell ${p ? (p.done ? 'fait' : 'plan') : ''}`, 'aria-label': `${C.longDay(d)}${p ? ' : ' + C.dur(p.total) : ''}, voir la semaine`, onclick: () => { V.mon = C.monday(d); V.tab = 'week'; render(true); } }, h('span', {}, i + 1), p && h('b', {}, `${Math.floor(p.total / 60)}h${p.total % 60 ? String(p.total % 60).padStart(2, '0') : ''}`)); })),
    h('button', { type: 'button', class: 'btn', onclick: () => out(`horaires-${m}.csv`, 'text/csv', C.csv(S.slots, m, undefined, mname)) }, icon('save'), 'Exporter ce mois (CSV)')];
}

// --- Paie estimée et contrôle de la fiche de paie
function slip(p) {
  if (!p.total && !p.extra) return null; const r = (a, b, c = '') => h('p', { class: c }, h('span', {}, a), h('b', {}, M.eur(b)));
  return h('section', { class: 'card pay' }, h('h2', {}, 'Paie estimée'), r('Heures normales', p.base), p.maj > 0 && r('Majorations (sup, nuit, dimanche)', p.maj), p.ifm > 0 && r('Prime de fin de mission', p.ifm), p.cp > 0 && r('Congés payés', p.cp), r('Total brut', p.total, 'sum'), p.extra > 0 && r('Paniers et trajets, en plus', p.extra),
    h('p', { class: 'hint' }, p.known < p.min ? `${C.dur(p.min - p.known)} sans taux horaire ne sont pas comptées. ` : '', 'Avant cotisations et impôt. La prime et les congés peuvent n’être versés qu’en fin de mission.'));
}
function checkPay(m, t, p) {
  const paid = S.paid[m], gap = paid == null ? null : t.done - paid, box = h('p', { class: 'verdict', role: 'status' });
  const i = h('input', { type: 'text', inputmode: 'text', maxlength: 8, value: paid == null ? '' : M.dec(paid), placeholder: 'Ex. 151,67', autocomplete: 'off', 'aria-label': 'Heures payées sur ta fiche de paie', onchange: () => { const n = M.parseHours(i.value); if (Number.isNaN(n)) { i.value = paid == null ? '' : M.dec(paid); return toast('Écris par exemple 151,67 ou 151h40.'); } change(S => { if (n == null) delete S.paid[m]; else S.paid[m] = n; }); } });
  if (gap != null) { const ok = Math.abs(gap) <= 2; box.classList.add(ok ? 'yes' : gap > 0 ? 'no' : 'so'); box.append(icon(ok ? 'check' : 'warn'), h('span', {}, ok ? 'Le compte est bon.' : gap > 0 ? `Il manque ${C.dur(gap)} sur ta fiche${p.known ? `, soit environ ${M.eur(gap * p.total / p.known)} brut` : ''}. Montre ton relevé à l’agence.` : `Ta fiche compte ${C.dur(-gap)} de plus que tes notes.`)); }
  return h('section', { class: 'card pay' }, h('h2', {}, 'Vérifier ma fiche de paie'), h('label', { class: 'payrow' }, h('span', {}, 'Heures payées', h('small', {}, `Toi, tu as noté ${M.dec(t.done)}`)), i), gap != null && box);
}

// --- Écran Graphiques
function charts() {
  const per = V.per, now = C.today(); let cols, title, step, ref = null, unit;
  if (per === 'week') { const mon = C.monday(V.at), sun = C.addDays(mon, 6); title = `${C.shortDay(mon)} – ${C.shortDay(sun)} ${sun.slice(0, 4)}`; unit = 'par jour'; step = n => C.addDays(mon, 7 * n);
    cols = C.weekDays(mon).map((d, i) => ({ lab: C.DAYS[i].slice(0, 3), name: cap(C.longDay(d)), ...C.sumDay(S.slots, d), cur: d === now })); }
  else if (per === 'month') { const m = V.at.slice(0, 7), t = C.month(S.slots, m); title = cap(C.monthName(m)); unit = 'par semaine'; step = n => C.addMonths(m, n) + '-01'; ref = S.cfg.week;
    cols = C.weeksOf(m).map(w => { const a = w < m + '-01' ? m + '-01' : w, z = C.addDays(w, 6), b = z.slice(0, 7) > m ? `${m}-${C.daysIn(m)}` : z; return { lab: `${+a.slice(8)}–${+b.slice(8)}`, name: a === b ? cap(C.longDay(a)) : `Du ${+a.slice(8)} au ${C.shortDay(b)}`, ...(t.perWeek[w] || { done: 0, plan: 0, total: 0 }), cur: w === C.monday(now) }; }); }
  else { const y = V.at.slice(0, 4); title = y; unit = 'par mois'; step = n => `${+y + n}-01-01`;
    cols = C.MONTHS.map((n, i) => { const m = `${y}-${String(i + 1).padStart(2, '0')}`; return { lab: n[0].toUpperCase(), name: cap(C.monthName(m)), ...C.month(S.slots, m), cur: m === now.slice(0, 7) }; }); }
  const sum = k => cols.reduce((a, c) => a + c[k], 0), T = { done: sum('done'), plan: sum('plan'), total: sum('total') };
  const p = V.pick != null ? cols[V.pick] : null, r = p || T, top = Math.max(60, ref || 0, ...cols.map(c => c.total));
  const st = [60, 120, 180, 240, 300, 600, 1200, 1800, 2400, 3000, 6000, 12000].find(s => top / s <= 4) || Math.ceil(top / 24000) * 6000, max = Math.ceil(top / st) * st, ticks = []; for (let k = 0; k <= max; k += st) ticks.push(k);
  const go = n => { V.at = step(n); V.pick = null; render(); };
  return [h('h1', { class: 'title' }, 'Graphiques'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Période', vars: { '--i': ['week', 'month', 'year'].indexOf(per) } }, [['week', 'Semaine'], ['month', 'Mois'], ['year', 'An']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(per === k), onclick: () => { V.per = k; V.pick = null; render(); } }, n))),
    h('div', { class: 'bar' }, h('button', { type: 'button', class: 'round', 'aria-label': 'Période précédente', onclick: () => go(-1) }, icon('left')), h('h2', { class: 'mid' }, title), h('button', { type: 'button', class: 'round', 'aria-label': 'Période suivante', onclick: () => go(1) }, icon('right'))),
    h('section', { class: 'card' },
      h('div', { class: 'read', 'aria-live': 'polite' }, h('span', {}, p ? p.name : `Total, ${unit}`), h('b', {}, C.dur(r.total)), h('small', {}, !r.total ? 'aucune heure' : !r.plan ? 'toutes faites' : !r.done ? 'toutes prévues' : `${C.dur(r.done)} faites, ${planned(r.plan)}`)),
      h('div', { class: 'plot' }, h('div', { class: 'grid', 'aria-hidden': 'true' }, ticks.map(k => h('span', { vars: { bottom: k / max * 100 + '%' } }, h('i', {}, `${k / 60} h`)))),
        ref && h('div', { class: 'ref', vars: { bottom: ref / max * 100 + '%' } }, h('span', {}, `contrat ${C.dur(ref)}`)),
        h('div', { class: 'cols' }, cols.map((c, i) => h('button', { type: 'button', class: 'col', 'aria-pressed': String(V.pick === i), 'aria-label': `${c.name} : ${C.dur(c.total)}`, onclick: () => { V.pick = V.pick === i ? null : i; render(); } },
          h('span', { class: 'cbar', vars: { height: c.total / max * 100 + '%' } }, c.plan > 0 && h('i', { class: 'fait plan', vars: { 'flex-grow': c.plan } }), c.done > 0 && h('i', { class: 'fait', vars: { 'flex-grow': c.done } })))))),
      h('div', { class: 'xlab', 'aria-hidden': 'true' }, cols.map(c => h('span', { class: c.cur ? 'cur' : '' }, c.lab))),
      h('p', { class: 'legend' }, h('span', {}, h('i', { class: 'fait' }), 'fait'), h('span', {}, h('i', { class: 'fait plan' }), 'prévu'))),
    h('details', { class: 'card' }, h('summary', {}, 'Voir le tableau'), h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Période'), h('th', { scope: 'col' }, 'Fait'), h('th', { scope: 'col' }, 'Prévu'))), h('tbody', {}, cols.map(c => h('tr', {}, h('th', { scope: 'row' }, c.name), h('td', {}, C.dur(c.done)), h('td', {}, C.dur(c.plan)))))))];
}
const empty = t => h('div', { class: 'card empty' }, h('p', {}, t), h('button', { type: 'button', class: 'btn main', onclick: () => { V.tab = 'week'; render(true); } }, 'Aller au planning'));

// --- Écran Réglages
const row = (t, sub, run, cls = '') => h('li', {}, h('button', { type: 'button', class: `srow ${cls}`, onclick: run }, h('span', {}, h('b', {}, t), sub && h('small', {}, sub)), icon('right')));
const num = (v, unit, set, label) => { const i = h('input', { type: 'text', inputmode: 'decimal', class: 'mini wide', value: v, placeholder: '–', 'aria-label': `${label} en ${unit}`, autocomplete: 'off', onchange: () => { const t = i.value.trim().replace(',', '.'), n = t === '' ? null : Number(t); if (n !== null && !(n > 0 && n <= 100)) { i.value = v; return toast('Entre un nombre entre 0 et 100.'); } set(n); } }); return h('span', { class: 'other' }, i, unit); };
const fr = n => n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
function settings() {
  const c = S.cfg;
  return [h('h1', { class: 'title' }, 'Réglages'),
    h('section', {}, h('h2', { class: 'sec' }, 'Planning'), h('ul', { class: 'card flush' }, row('Horaires préenregistrés', S.types.length ? S.types.map(t => t.name).join(', ') : 'Aucun pour l’instant', () => typeManager(app)),
      h('li', { class: 'srow' }, h('span', {}, h('b', {}, 'Heures par semaine'), h('small', {}, 'Celles de ton contrat, pour voir l’écart')), num(fr(c.week && c.week / 60), 'h', n => { S.cfg.week = n && Math.round(n * 60) || null; store(); toast('Enregistré'); }, 'Heures par semaine')))),
    h('section', {}, h('h2', { class: 'sec' }, 'Tes données'), h('ul', { class: 'card flush' },
      row('Créer une sauvegarde', c.saved ? `Dernière : ${new Date(c.saved).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Aucune pour l’instant', makeBackup),
      row('Restaurer une sauvegarde', 'Remplace ce qui est sur ce téléphone', () => file.click()),
      row('Tout effacer', null, wipe, 'bad')), h('p', { class: 'hint' }, 'Tout reste sur ce téléphone. Fais une sauvegarde avant de supprimer l’icône : elle peut emporter tes heures.')),
    h('section', {}, h('h2', { class: 'sec' }, 'L’appli'), h('ul', { class: 'card flush' }, row('Partager l’appli', 'L’autre personne reçoit une appli vide', share)))];
}
const file = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
  const f = file.files[0]; file.value = ''; if (!f) return;
  const N = f.size < 2e7 ? C.restore(await f.text()) : null; if (!N) return toast('Ce fichier n’est pas une sauvegarde de l’appli.');
  const n = N.slots.length; if (await ask('Restaurer cette sauvegarde ?', `Elle contient ${n} créneau${n > 1 ? 'x' : ''}. Elle remplacera les ${S.slots.length} créneaux de ce téléphone.`, 'Restaurer')) change(() => { S = N; }, 'Sauvegarde restaurée');
} });
async function makeBackup() { const now = Date.now(); if (await out(`horaires-sauvegarde-${C.today()}.json`, 'application/json', C.backup({ ...S, cfg: { ...S.cfg, saved: now } }))) change(S => { S.cfg.saved = now; }); }
async function wipe() { if (await ask('Tout effacer ?', `Tes ${S.slots.length} créneaux et tes missions seront supprimés de ce téléphone.`, 'Tout effacer', true)) change(() => { S = C.blank(); }, 'Tout est effacé'); }
async function out(name, type, txt) { // feuille de partage sur iPhone, téléchargement ailleurs
  const f = new File([txt], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  const u = URL.createObjectURL(f), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
  toast(`${name} téléchargé`); return true;
}
const link = () => location.origin + location.pathname.replace(/index\.html$/, '');
function share() {
  sheet('Partager l’appli', [h('div', { class: 'qr-card' }, qrImage(link())), h('p', { class: 'say' }, 'À scanner avec l’appareil photo. L’autre personne ne voit pas tes heures.'), h('button', { type: 'button', class: 'btn main', onclick: async () => {
    if (navigator.share) try { return await navigator.share({ title: 'Horaires', url: link() }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(link()); toast('Lien copié'); } catch { toast(link()); } } }, 'Envoyer le lien')]);
}

// --- Installation
const alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let hideInstall = alone || !ios;
const install = () => !hideInstall && h('aside', { class: 'install' }, h('div', {}, h('b', {}, 'Installe l’appli avant de commencer'), h('p', {}, 'Dans Safari : Partager, puis « Sur l’écran d’accueil ». Les heures notées ici ne suivent pas dans l’appli installée.')), h('button', { type: 'button', class: 'round', 'aria-label': 'Masquer', onclick: () => { hideInstall = true; render(); } }, icon('close')));

// --- Affichage
const TABS = [['week', 'Semaine', 'week', week], ['month', 'Mois', 'month', months], ['mis', 'Missions', 'bag', () => missionsScreen(app)], ['chart', 'Graphiques', 'chart', charts], ['set', 'Réglages', 'gear', settings]];
const screen = h('main', { id: 'screen', tabindex: -1 }), nav = h('nav', { 'aria-label': 'Écrans' });
function render(top) {
  const act = document.activeElement, idx = act && screen.contains(act) ? [...screen.querySelectorAll('button,input,summary')].indexOf(act) : -1, y = screen.scrollTop, open = !!screen.querySelector('details[open]');
  const t = TABS.find(t => t[0] === V.tab);
  screen.replaceChildren(...[t[3]()].flat(9).filter(Boolean)); screen.dataset.tab = V.tab; known = new Set(S.slots.map(x => x.id));
  nav.replaceChildren(...TABS.map(([k, n, i]) => h('button', { type: 'button', 'aria-current': k === V.tab ? 'page' : null, onclick: () => { V.month = null; V.pick = null; if (k === 'week' && V.tab === 'week') V.mon = C.monday(C.today()); V.tab = k; render(true); nav.querySelector('[aria-current]').focus({ preventScroll: true }); } }, icon(i), h('span', {}, n))));
  if (top) screen.scrollTop = 0; else { if (open) screen.querySelector('details')?.setAttribute('open', ''); screen.scrollTop = y; if (idx >= 0) screen.querySelectorAll('button,input,summary')[idx]?.focus({ preventScroll: true }); }
}
let day = C.today();
function tick() { // l'heure avance : le cadran, le trait « maintenant » et le prévu qui devient fait
  if (document.hidden || document.querySelector('dialog') || document.activeElement?.matches('input')) return;
  if (day !== C.today()) { if (V.mon === C.monday(day)) V.mon = C.monday(C.today()); day = C.today(); }
  if (V.tab === 'week') render();
}
(async () => {
  try { S = await load(); } catch { broken = true; }
  root.append(screen, nav);
  const q = qrImage(link()); if (q && !ios) root.after(h('aside', { class: 'desk' }, h('div', { class: 'qr-card' }, q), h('b', {}, 'Sur ton téléphone'), h('p', {}, 'Scanne ce code avec l’appareil photo de l’iPhone, puis Partager > « Sur l’écran d’accueil ».')));
  known = new Set(S.slots.map(x => x.id)); render(true);
  if (broken) toast('Stockage indisponible : tes heures ne seront pas gardées. Quitte la navigation privée.');
  setInterval(tick, 3e4);
  document.addEventListener('visibilitychange', async () => { if (document.hidden || document.querySelector('dialog') || broken) return; await queue; try { S = await load(); } catch {} tick(); });
  navigator.storage?.persist?.().catch(() => {});
  // Nouvelle version installée : on la charge tout de suite, sauf si une feuille est ouverte.
  if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!document.querySelector('dialog')) location.reload(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
