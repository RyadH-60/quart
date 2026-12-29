// Découpe une plage en morceaux de jour et de nuit (21 h – 6 h), pour les couleurs.
export function bands(s, e) {
  const cuts = [360, 1260, 1800, 2700].filter(c => c > s && c < e), pts = [s, ...cuts, e], out = [];
  for (let i = 0; i + 1 < pts.length; i++) { const m = ((pts[i] + pts[i + 1]) / 2) % 1440; out.push({ a: pts[i], b: pts[i + 1], night: m < 360 || m >= 1260 }); }
  return out;
}
