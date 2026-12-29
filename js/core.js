// Tous les calculs d'heures. Aucun accès à l'écran ici, pour pouvoir les tester seuls.
// Un créneau : { id, d: 'AAAA-MM-JJ' (jour de début), s: début, e: fin (minutes depuis minuit), p: pause, n: note, m: mission }
// Si la fin est avant le début, elle tombe le lendemain.
export const DAY = 1440;
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const NB = '\u00a0', two = n => String(n).padStart(2, '0');
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// --- Dates (midi, pour ne jamais tomber dans un changement d'heure)
const at = d => { const [y, m, j] = d.split('-').map(Number); return new Date(y, m - 1, j, 12); };
export const iso = x => `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(x.getDate())}`;
export const today = () => iso(new Date());
export const addDays = (d, n) => { const x = at(d); x.setDate(x.getDate() + n); return iso(x); };
export const weekday = d => (at(d).getDay() + 6) % 7; // 0 = lundi
export const monday = d => addDays(d, -weekday(d));
export const weekDays = mon => DAYS.map((_, i) => addDays(mon, i));
export const daysIn = m => { const [y, k] = m.split('-').map(Number); return new Date(y, k, 0, 12).getDate(); };
export const addMonths = (m, n) => { const [y, k] = m.split('-').map(Number); return iso(new Date(y, k - 1 + n, 1, 12)).slice(0, 7); };
export function weekNo(d) { // numéro de semaine ISO, celui des calendriers français
  const th = addDays(monday(d), 3), jan4 = th.slice(0, 4) + '-01-04';
  return 1 + Math.round((at(th) - at(addDays(monday(jan4), 3))) / 6048e5);
}
export const monthName = (m, year = true) => MONTHS[+m.slice(5) - 1] + (year ? ' ' + m.slice(0, 4) : '');
export const dayNum = d => +d.slice(8) === 1 ? '1er' : String(+d.slice(8));
export const longDay = d => `${DAYS[weekday(d)]} ${dayNum(d)} ${MONTHS[+d.slice(5, 7) - 1]}`;
const short = m => ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][m - 1];
export const shortDay = d => `${dayNum(d)} ${short(+d.slice(5, 7))}`;
export const shortMonth = i => short(i + 1);

// --- Affichage
export function dur(min) { // 450 -> « 7 h 30 »
  const a = Math.abs(Math.round(min)), h = Math.floor(a / 60), m = a % 60, sign = min <= -0.5 ? '−' : '';
  if (!h && m) return `${sign}${m}${NB}min`;
  return `${sign}${h}${NB}h${m ? NB + two(m) : ''}`;
}
export const clock = m => { m = ((m % DAY) + DAY) % DAY; return `${Math.floor(m / 60)}:${two(m % 60)}`; };
export const hhmm = m => { m = ((m % DAY) + DAY) % DAY; return `${two(Math.floor(m / 60))}:${two(m % 60)}`; };
export const parseTime = s => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };

// --- Un créneau
export const overnight = x => x.e <= x.s;
export const endOf = x => x.e + (overnight(x) ? DAY : 0); // fin en minutes depuis minuit du jour de début
const real = (d, min) => { const [y, m, j] = d.split('-').map(Number); return new Date(y, m - 1, j, 0, min).getTime(); };
export const startMs = x => real(x.d, x.s);
export const endMs = x => real(x.d, endOf(x));
// Durée réelle : la nuit du changement d'heure compte 1 h de moins (mars) ou de plus (octobre).
export const gross = x => Math.round((endMs(x) - startMs(x)) / 6e4);
export const shiftDst = x => gross(x) - (endOf(x) - x.s);
export const net = x => Math.max(0, gross(x) - (x.p || 0));
export const isDone = (x, now = Date.now()) => endMs(x) <= now;

// Heures entre 21 h et 6 h, pause retirée en proportion.
export function night(x) {
  const s = x.s, e = endOf(x), lap = (a, b) => Math.max(0, Math.min(e, b) - Math.max(s, a));
  const wall = lap(0, 360) + lap(1260, 1800) + lap(2700, 2880);
  return Math.round((wall + (wall ? shiftDst(x) : 0)) * net(x) / (gross(x) || 1));
}

// Répartit un créneau dans les mois. Une nuit entre deux mois est coupée à minuit ;
// la pause est partagée selon la durée de chaque côté, et la somme reste exacte.
export function pieces(x) {
  const total = net(x), next = addDays(x.d, 1);
  if (endOf(x) <= DAY || next.slice(0, 7) === x.d.slice(0, 7)) return [{ d: x.d, min: total, x }];
  const first = Math.round((DAY - x.s) * total / (gross(x) || 1));
  return [{ d: x.d, min: first, x }, { d: next, min: total - first, x }];
}

export function problem(x) {
  if (x.s == null || x.e == null) return 'Indique une heure de début et une heure de fin.';
  if (x.s === x.e) return 'Le début et la fin sont identiques.';
  if ((x.p || 0) >= gross(x)) return 'La pause est plus longue que le créneau.';
  return null;
}
export const clash = (x, slots) => slots.filter(o => o.id !== x.id && startMs(o) < endMs(x) && startMs(x) < endMs(o));
export const clashSet = slots => { // un seul passage : on retient le créneau qui finit le plus tard
  const l = [...slots].sort((a, b) => startMs(a) - startMs(b)), out = new Set(); let far = null;
  for (const x of l) { if (far && startMs(x) < endMs(far)) { out.add(x.id); out.add(far.id); } if (!far || endMs(x) > endMs(far)) far = x; }
  return out;
};
export const byTime = (a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.s - b.s;

// --- Totaux
const zero = () => ({ done: 0, plan: 0, total: 0 });
const add = (t, min, ok) => { t[ok ? 'done' : 'plan'] += min; t.total += min; return t; };
export const sumDay = (slots, d, now) => slots.filter(x => x.d === d).reduce((t, x) => add(t, net(x), isDone(x, now)), zero());
export const sumWeek = (slots, mon, now) => { const end = addDays(mon, 7); return slots.filter(x => x.d >= mon && x.d < end).reduce((t, x) => add(t, net(x), isDone(x, now)), zero()); };

export function month(slots, m, now) {
  const t = { ...zero(), m, days: 0, weeks: 0, night: 0, perDay: {}, perWeek: {} }, days = new Set(), weeks = new Set();
  for (const x of slots) {
    if (x.d.slice(0, 7) !== m && addDays(x.d, 1).slice(0, 7) !== m) continue;
    const ok = isDone(x, now), ps = pieces(x);
    for (const p of ps) {
      if (p.d.slice(0, 7) !== m || !p.min) continue;
      add(t, p.min, ok); add(t.perDay[p.d] ??= zero(), p.min, ok); add(t.perWeek[monday(p.d)] ??= zero(), p.min, ok);
      if (ok) { days.add(p.d); weeks.add(monday(p.d)); t.night += nightOf(x, p, ps); }
    }
  }
  t.days = days.size; t.weeks = weeks.size; t.avg = weeks.size ? Math.round(t.done / weeks.size) : 0;
  return t;
}
export function nightOf(x, p, ps) { // part de nuit d'un créneau, même coupé à minuit
  if (ps.length < 2) return night(x);
  const total = night(x), wall = Math.max(0, DAY - Math.max(x.s, 1260)) + Math.max(0, Math.min(DAY, 360) - x.s);
  const first = Math.min(ps[0].min, total, Math.round(wall * net(x) / (gross(x) || 1)));
  return p === ps[0] ? first : total - first;
}
export const monthsWith = slots => [...new Set(slots.flatMap(x => pieces(x).filter(p => p.min).map(p => p.d.slice(0, 7))))].sort().reverse();
export const weeksOf = m => { const last = `${m}-${two(daysIn(m))}`, l = []; for (let d = monday(m + '-01'); d <= last; d = addDays(d, 7)) l.push(d); return l; };

// --- Copies
export const copyTo = (x, d) => ({ id: uid(), d, s: x.s, e: x.e, p: x.p || 0, n: x.n || '', m: x.m || '' });
export function copyWeek(slots, mon) { // semaine précédente -> cette semaine, sans jamais créer de chevauchement
  const prev = addDays(mon, -7), added = []; let skipped = 0;
  for (const x of slots.filter(x => x.d >= prev && x.d < mon).sort(byTime)) {
    const y = copyTo(x, addDays(x.d, 7));
    if (clash(y, [...slots, ...added]).length) skipped++; else added.push(y);
  }
  return { added, skipped };
}

// --- Sauvegarde et export
export const blank = () => ({ v: 2, slots: [], types: starter(), missions: [], paid: {}, sent: {}, cfg: { week: null, saved: null, name: '', seeded: true, tip: true }, clock: null });
// Horaires d'équipe courants, à modifier ou supprimer librement
export const starter = () => [['Journée', 480, 960, 60], ['Matin', 300, 780, 30], ['Après-midi', 780, 1260, 30], ['Nuit', 1260, 300, 30]].map(([name, s, e, p]) => ({ id: uid(), name, s, e, p }));
const isInt = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const okDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && iso(at(d)) === d;
const okTimes = x => x && isInt(x.s, 0, 1439) && isInt(x.e, 0, 1439) && x.s !== x.e && isInt(x.p ?? 0, 0, 1439);
const text = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';
export function clean(o) { // ne garde que ce qui est valide ; renvoie null si ce n'est pas une sauvegarde
  if (!o || typeof o !== 'object' || !Array.isArray(o.slots)) return null;
  const s = blank(), seen = new Set(), id = x => { let i = text(x.id, 40) || uid(); if (seen.has(i)) i = uid(); seen.add(i); return i; };
  s.slots = o.slots.filter(x => okTimes(x) && okDate(x.d) && !problem(x)).map(x => ({ id: id(x), d: x.d, s: x.s, e: x.e, p: x.p || 0, n: text(x.n, 120), m: text(x.m, 40) }));
  s.types = (Array.isArray(o.types) ? o.types : []).filter(okTimes).slice(0, 30).map(x => ({ id: id(x), name: text(x.name, 24) || 'Horaire', s: x.s, e: x.e, p: x.p || 0 }));
  const c = o.cfg || {};
  s.cfg.week = isInt(c.week, 1, 6000) ? c.week : null;
  if (!c.seeded && !s.types.length) s.types = starter(); // première ouverture de cette version
  const nb = (n, max) => Number.isFinite(n) && n > 0 && n <= max ? n : 0, day = d => okDate(d) ? d : '';
  s.missions = (Array.isArray(o.missions) ? o.missions : []).filter(m => m && typeof m === 'object').slice(0, 200).map(m => ({ id: id(m), name: text(m.name, 40) || 'Mission', agency: text(m.agency, 40), rate: nb(m.rate, 500), start: day(m.start), end: day(m.end), nightP: nb(m.nightP, 200), sunP: nb(m.sunP, 200), meal: nb(m.meal, 200), trip: nb(m.trip, 200), prime: m.prime !== false }));
  if (nb(c.rate, 500) && !s.missions.length) { // ancien réglage « taux horaire » -> une première mission
    s.missions = [{ id: 'mission-1', name: 'Ma mission', agency: '', rate: c.rate, start: '', end: '', nightP: 0, sunP: 0, meal: 0, trip: 0, prime: true }]; s.slots.forEach(x => { x.m ||= 'mission-1'; });
  }
  const ids = new Set(s.missions.map(m => m.id)); s.slots.forEach(x => { if (!ids.has(x.m)) x.m = ''; });
  const map = (v, key, ok) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, n]) => key.test(k) && ok(n)));
  s.paid = map(o.paid, /^\d{4}-\d{2}$/, n => isInt(n, 0, 60000)); s.sent = map(o.sent, /^\d{4}-\d{2}-\d{2}$/, Number.isFinite);
  s.cfg.name = text(c.name, 60); s.cfg.tip = c.tip !== false;
  s.cfg.saved = Number.isFinite(c.saved) ? c.saved : null;
  s.clock = Number.isFinite(o.clock) && o.clock > 0 ? o.clock : null;
  return s;
}
export const backup = S => JSON.stringify({ app: 'horaires', date: new Date().toISOString(), ...S, clock: null }, null, 1);
export function restore(txt) {
  let o; try { o = JSON.parse(txt); } catch { return null; }
  return o?.app === 'horaires' || o?.app === 'quart' ? clean(o) : null;
}
export function csv(slots, m, now, name = () => '') {
  const cell = v => { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const hm = n => `${Math.floor(n / 60)}:${two(n % 60)}`, dec = n => (n / 60).toFixed(2).replace('.', ',');
  const rows = [['Date', 'Jour', 'Début', 'Fin', 'Pause (min)', 'Durée du mois', 'Heures décimales', 'État', 'Mission', 'Note']]; let total = 0;
  for (const x of [...slots].sort(byTime)) {
    const ps = pieces(x);
    ps.forEach((p, i) => {
      if (p.d.slice(0, 7) !== m || !p.min) return;
      const cut = ps.length > 1, note = [x.n, cut && (i ? 'suite de la nuit du mois précédent' : 'nuit coupée à minuit')].filter(Boolean).join(' – ');
      const pause = cut ? '' : x.p || 0; total += p.min;
      rows.push([p.d.split('-').reverse().join('/'), DAYS[weekday(p.d)], cut && i ? '00:00' : hhmm(x.s), cut && !i ? '00:00' : hhmm(x.e), pause, hm(p.min), dec(p.min), isDone(x, now) ? 'fait' : 'prévu', name(x.m), note]);
    });
  }
  rows.push(['Total', '', '', '', '', hm(total), dec(total), '', '', '']);
  return '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
}
