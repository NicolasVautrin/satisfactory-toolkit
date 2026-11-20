// Distance de chaque gisement et de chaque site a l'eau REELLE (eau-masque.json : sol au moins 1 m sous le niveau) :
// distance a plat, denivele (gisement - niveau d'eau), sorte (lac, mer, riviere). Recrit carte-sites.json.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const M = JSON.parse(fs.readFileSync(S + 'eau-masque.json', 'utf8'));
const d = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const lvl = new Map(); M.cases.forEach((g, k) => lvl.set(g, k));
const SORTE = { 1: 'lac', 2: 'mer', 3: 'riviere' };
function proche(x, y) {
  const ci = Math.floor((x - M.X0) / M.SC), cj = Math.floor((y - M.Y0) / M.SC);
  for (let r = 0; r < 600; r++) {
    let best = null;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const ii = ci + i, jj = cj + j; if (ii < 0 || jj < 0 || ii >= M.W || jj >= M.H) continue;
      const k = lvl.get(jj * M.W + ii); if (k === undefined) continue;
      const dd = Math.hypot(i, j) * M.SC; if (!best || dd < best.d) best = { d: dd, z: M.niveaux[k], s: M.sortes[k] };
    }
    if (best) return best;
  }
  return null;
}
for (const s of d.sites) {
  for (const n of s.noeuds) { const p = proche(n.x, n.y); n.eau = p ? { d: Math.round(p.d / 100), dz: Math.round((n.z - p.z) / 100), k: SORTE[p.s] } : null; }
  s.eau = s.noeuds.map((n) => n.eau).filter(Boolean).reduce((b, e) => (!b || e.d < b.d ? e : b), null);
}
fs.writeFileSync(S + 'carte-sites.json', JSON.stringify(d));
const all = d.sites.flatMap((s) => s.noeuds);
const bins = [100, 250, 500, 1000, 2000, 1e9];
const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
const h = {}; for (const n of all) { const b = bins.find((v) => n.eau.d <= v); const r = n.res; (h[r] || (h[r] = bins.map(() => 0)))[bins.indexOf(b)] += RATE[n.purity] || 0; }
console.log('minerai /min (250 %) selon la distance a l\'eau reelle :', bins.map((b) => '<=' + (b > 1e8 ? 'plus' : b + ' m')).join(' | '));
for (const [r, v] of Object.entries(h).sort((a, b) => b[1].reduce((x, y) => x + y) - a[1].reduce((x, y) => x + y))) console.log('  ', r.padEnd(10), v.map((x) => String(x).padStart(6)).join(' | '));
