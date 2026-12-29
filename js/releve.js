// Relevé d'heures de la semaine : un texte ou une image signée à envoyer à l'agence.
import * as C from './core.js';
import * as M from './pay.js';
import { h, icon, sheet, field, toast } from './ui.js';
const cap = s => s[0].toUpperCase() + s.slice(1);

export function build(S, mon, mid, planned, now) {
  const m = S.missions.find(x => x.id === mid), l = S.slots.filter(x => x.d >= mon && x.d < C.addDays(mon, 7) && (x.m || '') === mid).sort(C.byTime), use = l.filter(x => planned || C.isDone(x, now));
  const days = C.weekDays(mon).map(d => { const a = use.filter(x => x.d === d), p = a.reduce((n, x) => n + (x.p || 0), 0); return { d, min: a.reduce((n, x) => n + C.net(x), 0), pause: p, times: a.map(x => `${C.clock(x.s)}–${C.clock(x.e)}${C.isDone(x, now) ? '' : ' (prévu)'}`).join(', ') }; });
  return { m, mon, days, total: days.reduce((n, x) => n + x.min, 0), left: l.length - use.length, count: use.length, title: `Semaine ${C.weekNo(mon)}, du ${C.shortDay(mon)} au ${C.shortDay(C.addDays(mon, 6))} ${C.addDays(mon, 6).slice(0, 4)}` };
}
export const asText = (r, name) => [`Bonjour, voici mes heures${r.m ? ` chez ${r.m.name}` : ''}.`, r.title, '', ...r.days.filter(x => x.min).map(x => `${cap(C.longDay(x.d))} : ${x.times}${x.pause ? ` (pause ${C.dur(x.pause)})` : ''} = ${C.dur(x.min)}`), '', `Total : ${C.dur(r.total)} (${M.dec(r.total)} en centièmes)`, ...(name ? ['', name] : [])].join('\n').replace(/\u00a0/g, ' ');

function picture(r, name, sign) {
  const W = 1080, row = 84, H = 1190 + (r.m?.agency ? 44 : 0), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), F = 'system-ui, -apple-system, sans-serif', t = (s, x, y, f, col = '#0D2B2C', al = 'left', max) => { g.font = `${f} ${F}`; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y, max); };
  g.fillStyle = '#FFF'; g.fillRect(0, 0, W, H); t('Relevé d’heures', 60, 104, '800 56px'); t(r.title, 60, 154, '400 30px', '#4C6263');
  let y = 214; t(name || 'Nom :', 60, y, '600 32px', undefined, 'left', 460); t(r.m ? `Entreprise : ${r.m.name}` : '', W - 60, y, '600 32px', undefined, 'right', 480);
  if (r.m?.agency) { y += 44; t(`Agence : ${r.m.agency}`, W - 60, y, '400 28px', '#4C6263', 'right', 480); }
  y += 34; const line = (a, b = 1) => { g.fillStyle = '#C5D0CF'; g.fillRect(60, a, W - 120, b); }; line(y, 3);
  for (const x of r.days) { t(cap(C.longDay(x.d)), 60, y + 53, '600 29px', x.min ? undefined : '#8A9C9B', 'left', 300); t(x.times || '–', 375, y + (x.pause ? 40 : 53), '400 29px', x.min ? undefined : '#8A9C9B', 'left', 480); if (x.pause) t(`pause ${C.dur(x.pause)}`, 375, y + 69, '400 22px', '#4C6263'); t(x.min ? C.dur(x.min) : '', W - 60, y + 53, '700 31px', undefined, 'right'); y += row; line(y); }
  t('Total', 60, y + 66, '700 36px'); t(`${C.dur(r.total)}  (${M.dec(r.total)})`, W - 60, y + 66, '800 42px', undefined, 'right'); y += 112;
  t('Signature du responsable', 60, y, '400 26px', '#4C6263'); g.strokeStyle = '#C5D0CF'; g.lineWidth = 2; g.strokeRect(60, y + 16, W - 120, 170); if (sign) g.drawImage(sign, 60, y + 16, W - 120, 170);
  // Conversion immédiate : iPhone refuse le partage si on attend trop après l'appui.
  return new Blob([Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), x => x.charCodeAt(0))], { type: 'image/png' });
}

function signPad() { // on signe au doigt ; rien n'est gardé après l'envoi
  const c = h('canvas', { class: 'sign', width: 960, height: 170, role: 'img', 'aria-label': 'Zone de signature' }), g = c.getContext('2d'); let on = false, used = false;
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 960, (e.clientY - r.top) / r.height * 170]; };
  c.addEventListener('pointerdown', e => { on = used = true; c.setPointerCapture(e.pointerId); g.strokeStyle = '#0D2B2C'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...pos(e)); g.lineTo(...pos(e)); g.stroke(); });
  c.addEventListener('pointermove', e => { if (on) { g.lineTo(...pos(e)); g.stroke(); } }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { on = false; });
  return { el: c, get: () => used ? c : null, clear: () => { used = false; g.clearRect(0, 0, 960, 170); } };
}

export function releve(app, mon) {
  const inWeek = app.S.slots.filter(x => x.d >= mon && x.d < C.addDays(mon, 7)), ids = [...new Set(inWeek.map(x => x.m || ''))];
  if (!ids.length) return toast('Aucune heure cette semaine.');
  let mid = ids[0], planned = !inWeek.some(x => C.isDone(x)); const pad = signPad();
  const name = h('input', { type: 'text', maxlength: 60, value: app.S.cfg.name, autocomplete: 'name', placeholder: 'Prénom Nom', onchange: () => app.quiet(S => { S.cfg.name = name.value.trim(); }) });
  const view = h('div', { class: 'slip' }), plan = h('button', { type: 'button', class: 'chip', onclick: () => { planned = !planned; paint(); } }, 'Compter les heures prévues');
  const tabs = ids.map(i => h('button', { type: 'button', class: 'chip', onclick: () => { mid = i; pad.clear(); paint(); } }, app.S.missions.find(m => m.id === i)?.name || 'Sans mission'));
  const send = h('button', { type: 'button', class: 'btn main', onclick: async () => { const text = asText(r, name.value.trim()); if (navigator.share) try { await navigator.share({ text }); return sent(); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(text); toast('Texte copié, colle-le dans ton message'); sent(true); } catch { toast('Copie impossible, essaie l’image.'); } } }, icon('send'), 'Envoyer en texte');
  const img = h('button', { type: 'button', class: 'btn', onclick: async () => { if (await app.out(`releve-semaine-${C.weekNo(mon)}.png`, 'image/png', await picture(r, name.value.trim(), pad.get()))) sent(true); } }, 'Envoyer en image');
  const sent = hush => { app.quiet(S => { S.sent[mon] = Date.now(); S.cfg.name = name.value.trim(); }); if (!hush) toast('C’est noté : relevé envoyé'); };
  let r;
  function paint() {
    r = build(app.S, mon, mid, planned); tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(ids[i] === mid)));
    const hasPlan = planned || r.left > 0; plan.hidden = !hasPlan; plan.setAttribute('aria-pressed', String(planned)); send.disabled = img.disabled = !r.count;
    view.replaceChildren(h('b', {}, r.title), ...r.days.filter(x => x.min).map(x => h('p', {}, h('span', {}, C.DAYS[C.weekday(x.d)].slice(0, 3) + ' ' + +x.d.slice(8)), h('span', {}, x.times), h('b', {}, C.dur(x.min)))), h('p', { class: 'sum' }, h('span', {}, 'Total'), h('span', {}, `${M.dec(r.total)} en centièmes`), h('b', {}, C.dur(r.total))));
  }
  paint();
  sheet('Relevé d’heures', [tabs.length > 1 && h('div', { class: 'chips' }, tabs), view, plan, field('Ton nom', name),
    h('details', {}, h('summary', {}, 'Faire signer le responsable'), pad.el, h('button', { type: 'button', class: 'link', onclick: pad.clear }, 'Effacer la signature'), h('p', { class: 'hint' }, 'La signature apparaît seulement sur l’image et n’est pas gardée. Demande à ton agence si elle l’accepte.')),
    h('div', { class: 'stack' }, send, img)].filter(Boolean), { kind: 'form' });
}
