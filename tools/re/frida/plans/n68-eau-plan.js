// N68 E62 : eau du site (~15 800 m3/min), hologramme « n68-eau » a cote de l'hologramme « n68 » (n68-plan.js) ; utilisateur,
// 02/12/2026 : « go pour placer l'eau ». Besoins (100 %) : bande de rotors 535 m3/min (7 fer pur x 20, 8 cuivre pur x 10,
// 14 toles vapeur x 22,5), plaques 600 (30 x 20), poudre 130 ; bloc quantique 7 000 (70 raffineries de beton humide x 100).
// Emplacements acceptes a blanc (n68-lacs-state.json, essai du 02/12 : grille de 22 m, quatre molettes, deux visees) :
// lacs du creux a 58 m (15 / 14 / 16 / 13 / 12_2) sous les bandes sud et au sud-est, lac 17_9 (93 m) sous les bandes nord,
// lacs 22_2 (122 m) et 133 (112 m) pres du bloc quantique, grands lacs 8 / 9 (131 m) au sud-ouest.
// Repartition : chaque groupe prend les emplacements libres les plus proches de son centre, 24 m au moins entre deux
// extracteurs (extracteurs a 250 % : 300 m3/min) ; colonnes verticales sous les etages servis (regle : extracteurs sous
// les rangees, l'eau monte a la verticale).
// Usage : node n68-eau-plan.js [--pose]
'use strict';
const fs = require('fs');
const path = require('path');
const I = require('./implantation-lib');

const FRAME = { x: 62231, y: -68236, z: 0, axis: 0 };
const SPOTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'n68-lacs-state.json'), 'utf8'));
const plan = JSON.parse(fs.readFileSync(path.join(__dirname, 'n68-plan-state.json'), 'utf8'));
// centres des groupes de consommateurs, lus dans l'hologramme du site
const centre = (re) => { const b = plan.blocs.filter((x) => re.test(x.nom)); return { u: b.reduce((s, x) => s + x.u, 0) / b.length, v: b.reduce((s, x) => s + x.v, 0) / b.length, zmin: Math.min(...b.map((x) => x.z - x.lz)) }; };
const nordSud = (sens) => { const b = plan.blocs.filter((x) => /^(rotors|plaques|poudre)/.test(x.nom) && Math.sign(x.v) === sens && /raffinerie|fer pur|cuivre pur|toles/.test(x.nom)); return { u: b.reduce((s, x) => s + x.u, 0) / b.length, v: b.reduce((s, x) => s + x.v, 0) / b.length, zmin: Math.min(...b.map((x) => x.z - x.lz)) }; };
const GROUPES = [
  { nom: 'bandes sud', besoin: 7 * 535 + 130, c: nordSud(1) },
  { nom: 'bandes nord', besoin: 7 * 535 + 2 * 600, c: nordSud(-1) },
  { nom: 'bloc quantique', besoin: 7000, c: centre(/^quantique/) },
];
const pris = [];
const S = { blocs: [] };
for (const g of GROUPES) {
  const n = Math.ceil(g.besoin / 300);
  const cand = SPOTS.filter((s) => !pris.includes(s)).map((s) => Object.assign({ d: Math.hypot(s.u - g.c.u, s.v - g.c.v) }, s)).sort((a, b) => a.d - b.d);
  const choix = [];
  for (const s of cand) {
    if (choix.length >= n) break;
    if ([...pris, ...choix].some((p) => Math.hypot(p.u - s.u, p.v - s.v) < 24)) continue;
    choix.push(s);
  }
  pris.push(...choix);
  const lacs = {};
  for (const s of choix) lacs[s.lac] = (lacs[s.lac] || 0) + 1;
  console.log(g.nom.padEnd(16), Math.round(g.besoin), 'm3/min ->', choix.length, 'extracteurs (' + choix.length * 300 + ')', JSON.stringify(lacs), '| distance max', Math.round(Math.max(...choix.map((s) => s.d))), 'm');
  for (const [i, s] of choix.entries()) {
    S.blocs.push(I.machine(FRAME, 'Build_WaterPump_C', s.u, s.v, s.z - 4, 0, 0, 'eau ' + g.nom + ' extracteur ' + i));
    // colonne d'eau (indicative) de la surface jusqu'au bas de l'etage servi
    const h = g.c.zmin - s.z;
    S.blocs.push({ nom: 'eau ' + g.nom + ' colonne ' + i, u: s.u + 12, v: s.v, z: s.z + h / 2, lu: 0.6, lv: 0.6, lz: h / 2, yaw: 0 });
  }
}
console.log('n68-eau :', pris.length, 'extracteurs,', S.blocs.length, 'blocs');
if (process.argv.includes('--pose')) {
  const { call } = require('./client');
  (async () => {
    try { await call('ghostRemove', 'n68-eau'); } catch (e) { /* pas encore pose */ }
    const r = await call('ghost', S.blocs.map(({ nom, ...p }) => p), { name: 'n68-eau', center: [0, 0], frame: FRAME });
    console.log('hologramme n68-eau :', r.blocks, 'blocs, fige');
  })().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
}
