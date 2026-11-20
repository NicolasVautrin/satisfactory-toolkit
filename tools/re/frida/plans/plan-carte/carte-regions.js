// Regions de la carte : sites de gisements (carte-sites.json) regroupes par lien simple a moins de SEUIL m ; par region,
// minerai a 250 %, eau qu'il faudrait pour le transformer sur place avec les recettes du plan, eau la plus proche
// (distance a plat, denivele), puits voisins. Ecrit carte-regions.json.
// Eau par unite de minerai, moyenne du plan (eau des recettes / minerai extrait) :
//   fer 0,571 (Pure Iron Ingot) ; cuivre 1,40 (Pure Copper Ingot 0,667 + toles a la vapeur 29 % des lingots) ;
//   calcaire 0,324 (beton humide sur 39 % du calcaire) ; caterium 0,53 ; quartz 0,275 ; bauxite 1,0 ; charbon, soufre,
//   SAM, uranium, petrole : 0 ici (petrole et nucleaire comptes a part, complexes existants)
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const SEUIL = Number(process.argv[2] || 700) * 100;
const { sites, eau, puits } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const EAU = { Iron: 0.571, Copper: 1.40, Stone: 0.324, Gold: 0.53, RawQuartz: 0.275, Bauxite: 1.0 };
// k-moyennes sur les sites (poids = debit), depart par le point le plus eloigne ; argv[2] = nombre de regions
const K = Number(process.argv[2] || 14);
const poids = (t) => Object.values(t.tot).reduce((a, b) => a + b, 0);
const cent = [sites[0]].map((t) => ({ x: t.x, y: t.y }));
while (cent.length < K) { let b = null, bd = -1; for (const t of sites) { const d = Math.min(...cent.map((c) => Math.hypot(c.x - t.x, c.y - t.y))); if (d > bd) { bd = d; b = t; } } cent.push({ x: b.x, y: b.y }); }
let aff = [];
for (let it = 0; it < 60; it++) {
  aff = sites.map((t) => { let bi = 0, bd = 1e18; cent.forEach((c, i) => { const d = Math.hypot(c.x - t.x, c.y - t.y); if (d < bd) { bd = d; bi = i; } }); return bi; });
  cent.forEach((c, i) => { const g = sites.filter((_, j) => aff[j] === i); const W = g.reduce((a, t) => a + poids(t), 0) || 1; if (g.length) { c.x = g.reduce((a, t) => a + t.x * poids(t), 0) / W; c.y = g.reduce((a, t) => a + t.y * poids(t), 0) / W; } });
}
const regions = [];
for (let i = 0; i < K; i++) {
  const g = sites.filter((_, j) => aff[j] === i);
  if (!g.length) continue;
  const tot = {}; for (const t of g) for (const [r, d] of Object.entries(t.tot)) tot[r] = (tot[r] || 0) + d;
  const noeuds = g.flatMap((t) => t.noeuds);
  const w = noeuds.reduce((a, n) => a + n.debitPoids || 0, 0);
  const cx = noeuds.reduce((a, n) => a + n.x, 0) / noeuds.length, cy = noeuds.reduce((a, n) => a + n.y, 0) / noeuds.length, cz = noeuds.reduce((a, n) => a + n.z, 0) / noeuds.length;
  const besoin = Object.entries(tot).reduce((a, [r, d]) => a + d * (EAU[r] || 0), 0);
  const xs = noeuds.map((n) => n.x), ys = noeuds.map((n) => n.y);
  const p = puits.filter((q) => q.res === 'Water' && Math.hypot(q.x - cx, q.y - cy) < 80000);
  regions.push({ x: Math.round(cx), y: Math.round(cy), z: Math.round(cz), emprise: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => Math.round(v)), sites: g.length, gisements: noeuds.length, tot, besoinEau: Math.round(besoin), eauSites: g.map((t) => t.eau), puitsEau: p.length });
}
regions.sort((a, b) => b.besoinEau - a.besoinEau);
regions.forEach((r, i) => { r.id = 'R' + (i + 1); });
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
console.log('regions (lien simple a', SEUIL / 100, 'm) :', regions.length);
let totBesoin = 0;
for (const r of regions) {
  totBesoin += r.besoinEau;
  const prochesEau = r.eauSites.filter((e) => e.d <= 100).length;
  const dz = r.eauSites.map((e) => e.dz).sort((a, b) => a - b);
  console.log(r.id.padEnd(4), card(r.x, r.y).padEnd(12), ('z ' + Math.round(r.z / 100)).padEnd(7), String(r.gisements).padStart(3), 'gis.', Object.entries(r.tot).sort((a, b) => b[1] - a[1]).map(([k, d]) => k + ' ' + d).join(', ').padEnd(72), '| eau a prevoir', String(r.besoinEau).padStart(6), 'm3/min =', String(Math.ceil(r.besoinEau / 600)).padStart(3), 'tuyaux Mk2 | sites a <100 m de l\'eau', prochesEau + '/' + r.sites, '| denivele median', dz[dz.length >> 1], 'm | puits d\'eau', r.puitsEau);
}
console.log('eau a prevoir, total :', totBesoin, 'm3/min');
fs.writeFileSync(S + 'carte-regions.json', JSON.stringify(regions));
