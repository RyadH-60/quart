// Fabrique un QR code sur place (octets, correction M, versions 1 à 6 : jusqu'à 106 caractères). Aucun service externe.
const TOTAL = [26, 44, 70, 100, 134, 172], ECC = [10, 16, 26, 18, 24, 16], BLOCKS = [1, 1, 1, 2, 2, 4];
const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >> 7) * 0x11d); r ^= ((b >> i) & 1) * a; } return r; };
function remainder(data, n) {
  const gen = Array(n).fill(0); gen[n - 1] = 1; let root = 1;
  for (let i = 0; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) { gen[j] = mul(gen[j], root); if (j + 1 < n) gen[j] ^= gen[j + 1]; }
  const r = Array(n).fill(0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); gen.forEach((g, i) => { r[i] ^= mul(g, f); }); }
  return r;
}
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2,
  (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const v = TOTAL.findIndex((t, i) => t - ECC[i] * BLOCKS[i] >= bytes.length + 2); if (v < 0) return null;
  const cap = TOTAL[v] - ECC[v] * BLOCKS[v], n = 21 + v * 4;
  // Données : mode octet, longueur, contenu, remplissage
  let bits = '0100' + [bytes.length, ...bytes].map(b => b.toString(2).padStart(8, '0')).join('') + '0000';
  const data = bits.match(/.{8}/g).map(b => parseInt(b, 2)); for (let p = 0xec; data.length < cap; p ^= 0xec ^ 0x11) data.push(p);
  // Blocs entrelacés
  const size = cap / BLOCKS[v], parts = Array.from({ length: BLOCKS[v] }, (_, i) => data.slice(i * size, (i + 1) * size)), ecc = parts.map(p => remainder(p, ECC[v]));
  const out = []; for (let i = 0; i < size; i++) parts.forEach(p => out.push(p[i])); for (let i = 0; i < ECC[v]; i++) ecc.forEach(p => out.push(p[i]));
  // Motifs fixes
  const m = Array.from({ length: n }, () => Array(n).fill(false)), fixed = m.map(r => r.slice());
  const set = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!d; fixed[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  if (v) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const format = k => {
    let r = k; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = (k << 10 | r) ^ 0x5412, b = i => (f >> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, b(i)); set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, b(i)); set(8, n - 8, 1);
  };
  format(0);
  let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5;
    for (let s = 0; s < n; s++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - s : s; if (!fixed[y][x] && i < out.length * 8) { m[y][x] = !!((out[i >> 3] >> (7 - (i & 7))) & 1); i++; } } }
  // Masque le plus lisible
  const flip = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && !MASKS[k](x, y)) m[y][x] = !m[y][x]; };
  const score = () => { let p = 0, dark = 0;
    for (let a = 0; a < n; a++) for (const at of [b => m[a][b], b => m[b][a]]) { let run = 1; for (let b = 1; b <= n; b++) if (b < n && at(b) === at(b - 1)) run++; else { if (run > 4) p += run - 2; run = 1; } }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += m[y][x]; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3; }
    return p + Math.floor(Math.abs(dark / n / n * 20 - 10)) * 10; };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { flip(k); format(k); const p = score(); if (p < low) { low = p; best = k; } flip(k); }
  flip(best); format(best); return m;
}
const NS = 'http://www.w3.org/2000/svg';
export function qrImage(text) {
  const m = qr(text); if (!m) return null;
  const n = m.length + 8, s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', `0 0 ${n} ${n}`); s.setAttribute('class', 'qr'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `QR code du lien ${text}`); s.setAttribute('shape-rendering', 'crispEdges');
  p.setAttribute('d', m.flatMap((r, y) => r.map((d, x) => d ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')); s.append(p); return s;
}
