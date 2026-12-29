// Paie estimée d'un intérimaire. Règles générales du Code du travail, vérifiées en décembre 2026 :
// heures sup +25 % de la 36e à la 43e heure de la semaine, +50 % ensuite ; prime de fin de mission 10 % du brut ;
// congés payés 10 % du brut prime comprise. Un accord d'entreprise peut prévoir autre chose : c'est une estimation.
import * as C from './core.js';
const lap = (a, b, x, y) => Math.max(0, Math.min(b, y) - Math.max(a, x));
export const OT1 = 2100, OT2 = 2580;

export function lines(S, now = Date.now()) { // chaque créneau, coupé par mois, avec ses heures sup, de nuit et du dimanche
  const groups = new Map(), out = [];
  for (const x of S.slots) { const k = C.monday(x.d) + '|' + (x.m || ''); groups.has(k) ? groups.get(k).push(x) : groups.set(k, [x]); }
  for (const l of groups.values()) {
    let run = 0;
    for (const x of l.sort(C.byTime)) {
      const ps = C.pieces(x), done = C.isDone(x, now);
      ps.forEach((p, i) => { if (!p.min) return;
        out.push({ x, d: p.d, min: p.min, done, first: !i, ot1: lap(run, run + p.min, OT1, OT2), ot2: lap(run, run + p.min, OT2, 1e9), night: C.nightOf(x, p, ps), sun: C.weekday(x.d) === 6 ? p.min : 0 }); run += p.min; });
    }
  }
  return out;
}
export function money(S, items) {
  const t = { min: 0, ot: 0, base: 0, maj: 0, ifm: 0, cp: 0, extra: 0, brut: 0, total: 0, known: 0 }, days = new Set();
  const by = new Map(S.missions.map(m => [m.id, m]));
  for (const i of items) {
    const m = by.get(i.x.m); t.min += i.min; t.ot += i.ot1 + i.ot2; if (!m) continue;
    if (i.first && !days.has(m.id + i.x.d)) { days.add(m.id + i.x.d); t.extra += (m.meal || 0) + (m.trip || 0); }
    if (!m.rate) continue;
    const r = m.rate / 60, base = i.min * r, maj = (i.ot1 * .25 + i.ot2 * .5 + i.night * (m.nightP || 0) / 100 + i.sun * (m.sunP || 0) / 100) * r;
    const ifm = m.prime ? (base + maj) * .1 : 0, cp = m.prime ? (base + maj + ifm) * .1 : 0;
    t.known += i.min; t.base += base; t.maj += maj; t.ifm += ifm; t.cp += cp;
  }
  t.brut = t.base + t.maj; t.total = t.brut + t.ifm + t.cp; return t;
}
export const eur = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n >= 1000 ? 0 : 2, minimumFractionDigits: n >= 1000 ? 0 : 2 });

// --- Missions
export const isOn = (m, d) => (!m.start || m.start <= d) && (!m.end || d <= m.end);
export function guess(S, d) { // la mission du dernier créneau si elle court encore, sinon celle dont les dates collent
  const last = S.slots.filter(x => x.m && x.d <= d).sort(C.byTime).pop(), a = last && S.missions.find(m => m.id === last.m);
  return a && isOn(a, d) ? a.id : S.missions.filter(m => isOn(m, d)).pop()?.id || '';
}
export const daysTo = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);

// --- Repères légaux : de simples alertes, il existe des dérogations
export function alerts(slots, mon) {
  const end = C.addDays(mon, 7), out = [], l = slots.filter(x => x.d >= C.addDays(mon, -1) && x.d < end).sort(C.byTime), tot = C.sumWeek(slots, mon).total;
  if (tot > 2880) out.push(`${C.dur(tot)} cette semaine : le maximum légal est de 48 h.`);
  for (const d of C.weekDays(mon)) { const n = C.sumDay(slots, d).total; if (n > 600) out.push(`${C.dur(n)} ${C.longDay(d)} : le maximum est en principe de 10 h par jour.`); }
  let prev = null;
  for (const x of l) { if (prev && prev.d !== x.d && x.d >= mon) { const gap = Math.round((C.startMs(x) - C.endMs(prev)) / 6e4); if (gap >= 0 && gap < 660) out.push(`${C.dur(gap)} de repos avant ${C.longDay(x.d)} : il en faut en principe 11 h.`); } if (!prev || C.endMs(x) > C.endMs(prev)) prev = x; }
  return out;
}

// --- Compteurs de droits (heures notées et terminées)
export function rights(slots, now = Date.now()) {
  const t = C.iso(new Date(now)), back = n => { const x = C.addMonths(t.slice(0, 7), -n), j = Math.min(+t.slice(8), C.daysIn(x)); return `${x}-${String(j).padStart(2, '0')}`; };
  const sum = from => slots.filter(x => x.d > from && C.isDone(x, now)).reduce((a, x) => a + C.net(x), 0);
  return { sante: sum(back(12)), chomage: sum(back(24)) };
}

// --- Jours fériés (métropole)
const cache = {};
export function holiday(d) {
  const y = +d.slice(0, 4);
  if (!cache[y]) {
    const a = y % 19, b = y / 100 | 0, c = y % 100, e = ((19 * a + b - (b / 4 | 0) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30), f = (32 + 2 * (b % 4) + 2 * (c / 4 | 0) - e - (c % 4)) % 7, g = (a + 11 * e + 22 * f) / 451 | 0, n = e + f - 7 * g + 114;
    const p = `${y}-${String(n / 31 | 0).padStart(2, '0')}-${String(n % 31 + 1).padStart(2, '0')}`, k = x => `${y}-${x}`;
    cache[y] = { [k('01-01')]: 'Jour de l’an', [C.addDays(p, 1)]: 'Lundi de Pâques', [k('05-01')]: 'Fête du travail', [k('05-08')]: 'Victoire 1945', [k('07-14')]: 'Fête nationale', [k('08-15')]: 'Assomption', [k('11-01')]: 'Toussaint', [k('11-11')]: 'Armistice', [k('12-25')]: 'Noël' };
    for (const [i, t] of [[39, 'Ascension'], [50, 'Lundi de Pentecôte']]) { const q = C.addDays(p, i); cache[y][q] = cache[y][q] ? cache[y][q] + ', ' + t : t; }
  }
  return cache[y][d] || '';
}

// --- Heures d'une fiche de paie : « 151,67 » (centièmes) ou « 151h40 »
export function parseHours(s) {
  s = String(s).trim().toLowerCase().replace(/\s/g, ''); if (!s) return null;
  let m = /^(\d{1,3})(?:h|:)(\d{1,2})?$/.exec(s); if (m && +(m[2] || 0) < 60) return +m[1] * 60 + +(m[2] || 0);
  m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(s); return m ? Math.round(+`${m[1]}.${m[2] || 0}` * 60) : NaN;
}
export const dec = min => (min / 60).toFixed(2).replace('.', ',');
