// Eau disponible par region : cases d'eau reelle (eau-masque.json) a moins de 1 km d'un gisement, chacune comptee pour
// la region de son gisement le plus proche. Extracteurs possibles = surface / 400 m2 (un extracteur ≈ 20 x 20 m),
// 120 m3/min chacun a 100 % ; ordre de grandeur, la profondeur et la forme du plan d'eau ne sont pas verifiees.
// Complete carte-regions.json (eauDispo, extracteursPossibles, parSorte).
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const M = JSON.parse(fs.readFileSync(S + 'eau-masque.json', 'utf8'));
const { sites } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const regions = JSON.parse(fs.readFileSync(S + 'carte-regions.json', 'utf8'));
const noeuds = sites.flatMap((s) => s.noeuds);
const regDe = noeuds.map((n) => { let b = 0, bd = 1e18; regions.forEach((r, i) => { const d = Math.hypot(r.x - n.x, r.y - n.y); if (d < bd) { bd = d; b = i; } }); return b; });
// grille des gisements (cases de 1 km) pour la recherche
const G = new Map(); noeuds.forEach((n, k) => { const key = Math.floor(n.x / 100000) + ',' + Math.floor(n.y / 100000); if (!G.has(key)) G.set(key, []); G.get(key).push(k); });
const cnt = regions.map(() => ({ 1: 0, 2: 0, 3: 0 }));
for (let k = 0; k < M.cases.length; k++) {
  const g = M.cases[k], i = g % M.W, j = Math.floor(g / M.W), x = M.X0 + (i + 0.5) * M.SC, y = M.Y0 + (j + 0.5) * M.SC;
  const gx = Math.floor(x / 100000), gy = Math.floor(y / 100000); let b = -1, bd = 100000;
  for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const q of G.get((gx + a) + ',' + (gy + c)) || []) { const d = Math.hypot(noeuds[q].x - x, noeuds[q].y - y); if (d < bd) { bd = d; b = q; } }
  if (b >= 0) cnt[regDe[b]][M.sortes[k]]++;
}
const m2 = (M.SC / 100) ** 2;
regions.forEach((r, i) => {
  const c = cnt[i], tot = c[1] + c[2] + c[3];
  r.parSorte = { lac: Math.round(c[1] * m2), mer: Math.round(c[2] * m2), riviere: Math.round(c[3] * m2) };
  r.extracteursPossibles = Math.floor(tot * m2 / 400);
  r.eauDispo = r.extracteursPossibles * 120;
  console.log(r.id.padEnd(4), 'besoin', String(r.besoinEau).padStart(6), 'm3/min =', String(Math.ceil(r.besoinEau / 120)).padStart(4), 'extracteurs | eau a <1 km : lacs', String(Math.round(r.parSorte.lac / 1e4)).padStart(4), 'ha, mer', String(Math.round(r.parSorte.mer / 1e4)).padStart(4), 'ha, rivieres', String(Math.round(r.parSorte.riviere / 1e4)).padStart(3), 'ha ->', String(r.extracteursPossibles).padStart(5), 'extracteurs possibles', r.extracteursPossibles >= Math.ceil(r.besoinEau / 120) ? '' : '  <-- MANQUE');
});
fs.writeFileSync(S + 'carte-regions.json', JSON.stringify(regions));
