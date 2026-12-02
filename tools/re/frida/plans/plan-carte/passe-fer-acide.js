// Passe du fer de l'acide nitrique a positions et flux fixes (utilisateur, 22/11/2026 : « comment ca se fait que le plan ne
// donne pas de source ? », « le module acide doit utiliser le minerai de fer en intrant ») : le plan juge-<nom> ne donnait
// pas de fer a l'acide nitrique fait dans les modules de carburant pour fusees (35 d'acide par module de 500, modelise par son
// seul azote), et ses modules d'acide prenaient des plaques. Comme la passe de l'eau : rien ne bouge, on choisit seulement
// d'ou vient ce minerai, sur la capacite que le plan laisse libre aux gisements de fer.
//   - demandes : modules de carburant pour fusees (acide = azote x 35 / 215, plan up-ns1) et modules d'acide (leurs plaques,
//     faites sur place desormais : minerai = plaques x FER_PAR_PLAQUE) ; minerai par acide = FER_PAR_PLAQUE / 3 ;
//   - offres : gisements de fer du plan, moins ce que le plan en tire deja (convoyeurs directs et chargements de train) ;
//   - affectation : par demande, du plus gros au plus petit, au gisement libre le plus proche (plusieurs s'il le faut).
// Les plaques que les modules d'acide prenaient aux modules de plaques deviennent un surplus (rapporte, non retire).
//   node passe-fer-acide.js <nom>     (lit juge-<nom>-carte.json, ecrit passe-fer-acide-<nom>.json)
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const { FER_PAR_PLAQUE } = require(S + 'haut-modules.js');
const NOM = process.argv[2];
if (!NOM) { console.error('usage : node passe-fer-acide.js <nom>'); process.exit(1); }
const C = JSON.parse(fs.readFileSync(S + 'juge-' + NOM + '-carte.json', 'utf8'));
const ACIDE_RF = 35 / 215;                     // acide par azote d'un module de carburant pour fusees (75 + 4 x 35 = 215)
const FER_ACIDE = FER_PAR_PLAQUE / 3;
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });

// offres : capacite libre des gisements de fer
const pris = new Map();
for (const d of C.directs) pris.set(d.s, (pris.get(d.s) || 0) + d.q);
for (const c of C.chargements || []) pris.set(c.s, (pris.get(c.s) || 0) + c.q);
const off = C.sources.map((s, i) => ({ i, x: s.x, y: s.y, q: s.q, libre: s.q - (pris.get(i) || 0) }))
  .filter((s, k) => C.sources[s.i].i === 'Iron' && C.sources[s.i].quoi === 'gisement' && s.libre > 0.5);
// demandes
const dem = [];
for (const m of C.intrants) {
  if (m.quoi === 'carburant pour fusees' && m.i === 'Nitrogen') dem.push({ x: m.x, y: m.y, quoi: m.quoi, acide: m.q * ACIDE_RF, q: m.q * ACIDE_RF * FER_ACIDE });
  if (m.quoi === 'acide nitrique' && m.i === 'pla') dem.push({ x: m.x, y: m.y, quoi: m.quoi, plaques: m.q, acide: 3 * m.q, q: m.q * FER_PAR_PLAQUE });
}
dem.sort((a, b) => b.q - a.q);
const liens = [];
for (const d of dem) {
  let reste = d.q;
  for (const o of [...off].sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y))) {
    if (reste < 1e-6) break;
    if (o.libre < 1e-6) continue;
    const q = Math.min(reste, o.libre);
    o.libre -= q; reste -= q;
    liens.push({ de: { x: o.x, y: o.y, source: o.i }, vers: { x: d.x, y: d.y, quoi: d.quoi }, q: +q.toFixed(2), m: Math.round(Math.hypot(o.x - d.x, o.y - d.y) / 100) });
  }
  d.manque = reste;
}
const tot = dem.reduce((a, d) => a + d.q, 0), manque = dem.reduce((a, d) => a + d.manque, 0);
const surplus = dem.filter((d) => d.plaques).reduce((a, d) => a + d.plaques, 0);
fs.writeFileSync(S + 'passe-fer-acide-' + NOM + '.json', JSON.stringify({ plan: NOM, date: new Date().toISOString(), ferParAcide: FER_ACIDE, ferParPlaque: FER_PAR_PLAQUE, total: tot, manque, surplusPlaques: surplus, demandes: dem, liens }, null, 1) + '\n');
console.log('== PASSE DU FER DE L\'ACIDE, plan ' + NOM + ' : ' + fr(tot) + ' minerai/min pour ' + dem.length + ' modules (' + fr(dem.reduce((a, d) => a + d.acide, 0)) + ' d\'acide) | manque ' + fr(manque, 1));
console.log('   plaques que les modules d\'acide ne prennent plus aux modules de plaques : ' + fr(surplus, 1) + '/min (surplus des modules de plaques)');
for (const d of dem) {
  const l = liens.filter((k) => k.vers.x === d.x && k.vers.y === d.y && k.vers.quoi === d.quoi);
  console.log('   ' + card(d.x, d.y).padEnd(12) + d.quoi.padEnd(24) + fr(d.q, 1).padStart(6) + ' <- ' + l.map((k) => card(k.de.x, k.de.y) + ' ' + fr(k.q, 1) + ' a ' + k.m + ' m').join(' ; ') + (d.manque > 0.05 ? ' | MANQUE ' + fr(d.manque, 1) : ''));
}
