// Plan d'implantation des modules de la plaine du site nucleaire S165 O195 (plan s-site1-cop-rf, site 19 : lingots de
// caterium x1 (290 /min), barres EM x3 (69,6), dissipateurs x1 (36), stators x5 (104,4), limiteurs IA x2 (84)), pose en
// hologramme « plaine » a la taille reelle des machines (clearanceData) pour validation avant le montage (utilisateur,
// 27/11/2026 : « go pour les modules de la plaine »).
// Sur la mer au nord du couloir est (libre, sans aucune construction jusqu'a u 700 m), et non sur la plaine cotiere
// (utilisateur, 27/11/2026 : « sur la mer ») : consommateurs d'eau au niveau de l'eau, extracteurs sous les rangees,
// montage de la bande commune : 4 bandes de 2 x 16 raffineries (0 et +32 m, pas de 12 m) au pas de 90 m, piles sans
// fluide au-dessus (+64 m). Plan mis a jour sur ce qui est pose (nuke-s165-plaine.js, 27-28/11/2026) :
//  - B1 fer (u 225 m) : fer pur 27 ; piles : tuyaux en fer 1 x 7 + 1 x 6, fil de fer 2 x 9 + 2 x 10, stators 3 x 7 ;
//  - B2 toles (u 315 m) : toles a la vapeur 24 ; piles : limiteurs IA 1 x 9 + 1 x 8, barres EM 2 x 9, dissipateurs 1 x 5 ;
//  - B3 cuivre (u 405 m) : cuivre pur 33 ; piles : quickwire 1 x 10 + 1 x 9 ;
//  - B4 caterium (u 495 m) : caterium pur 25.
// Usage : node nuke-s165-plaine-plan.js [--pose]   ecrit nuke-s165-plaine-plan-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const C = require('../../../../data/clearanceData.json');

const FRAME = { x: -186319.6251195969, y: 201332.79810252093, z: 0, axis: 248 };
const O = { x: -86200, y: -254500 };
const UV = (x, y) => ({ u: -(y - O.y) / 100, v: (x - O.x) / 100 });
const boite = (cls) => {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
};
function machine(cls, x, y, z, yawAncien, haut = 0, nom) {
  const b = boite(cls), p = UV(x, y), yaw = yawAncien + 90;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, u: p.u + cx * Math.cos(a) - cy * Math.sin(a), v: p.v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2,
    lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw };
}

// bandes : axe (repere du bloc, y), raffineries par etage (nombre), extracteurs (k) ; X(k) au pas de 12 m, centre v 0
const X = (k) => -95200 + 1200 * k;
const BANDES = [
  { id: 'B1 fer', y: -277000, bas: [0, 13], haut: [0, 12], ext: { bas: [7], haut: [6] } },
  { id: 'B2 toles', y: -286000, bas: [0, 15], haut: [0, 7], ext: { bas: [4, 11], haut: [4] } },
  { id: 'B3 cuivre', y: -295000, bas: [-1, 15], haut: [0, 15], ext: { bas: [7], haut: [8] } },
  { id: 'B4 caterium', y: -304000, bas: [0, 15], haut: [0, 8], ext: { bas: [4, 11], haut: [4] } },
];
// piles : bande, nom, x du centre, piles, etages, classe, pas (m), espacement (m)
const PILES = [
  ['B1 fer', 'tuyaux A', -94600, 1, 7, 'Build_ConstructorMk1_C', 12, 10],
  ['B1 fer', 'fil B', -91200, 2, 9, 'Build_ConstructorMk1_C', 12, 10],
  ['B1 fer', 'tuyaux B', -88000, 1, 6, 'Build_ConstructorMk1_C', 12, 10],
  ['B1 fer', 'fil A', -84800, 2, 10, 'Build_ConstructorMk1_C', 12, 10],
  ['B1 fer', 'stators', -79800, 3, 7, 'Build_AssemblerMk1_C', 16, 10],
  ['B2 toles', 'limiteurs IA A', -93800, 1, 9, 'Build_AssemblerMk1_C', 16, 10],
  ['B2 toles', 'limiteurs IA B', -89000, 1, 8, 'Build_AssemblerMk1_C', 16, 10],
  ['B2 toles', 'barres EM', -83800, 2, 9, 'Build_AssemblerMk1_C', 16, 10],
  ['B2 toles', 'dissipateurs', -78400, 1, 5, 'Build_AssemblerMk1_C', 16, 10],
  ['B3 cuivre', 'quickwire A', -92000, 1, 10, 'Build_AssemblerMk1_C', 16, 10],
  ['B3 cuivre', 'quickwire B', -85000, 1, 9, 'Build_AssemblerMk1_C', 16, 10],
];
const PLAN = { plaine: [] };
for (const B of BANDES) {
  for (let k = B.bas[0]; k <= B.bas[1]; k++) PLAN.plaine.push(machine('Build_OilRefinery_C', X(k), B.y, 0, 0, 0, B.id + ' bas ' + k));
  for (let k = B.haut[0]; k <= B.haut[1]; k++) PLAN.plaine.push(machine('Build_OilRefinery_C', X(k), B.y, 32, 180, 0, B.id + ' haut ' + k));
  for (const k of B.ext.bas) PLAN.plaine.push(machine('Build_WaterPump_C', X(k) - 600, B.y + 2500, -18, 90, 0, B.id + ' extracteur bas ' + k));
  for (const k of B.ext.haut) PLAN.plaine.push(machine('Build_WaterPump_C', X(k) - 600, B.y - 3500, -18, -90, 0, B.id + ' extracteur haut ' + k));
}
for (const [b, nom, cx, n, etages, cls, pas, esp] of PILES) {
  const B = BANDES.find((x) => x.id === b);
  for (let k = 0; k < n; k++) PLAN.plaine.push(machine(cls, cx + (k - (n - 1) / 2) * pas * 100, B.y, 64, 90, (etages - 1) * esp, nom + ' pile ' + k + ' (' + etages + ' etages)'));
}

const emprise = (L) => { const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, z1: -Infinity }; for (const p of L) { const r = Math.hypot(p.lu, p.lv); e.u0 = Math.min(e.u0, p.u - r); e.u1 = Math.max(e.u1, p.u + r); e.v0 = Math.min(e.v0, p.v - r); e.v1 = Math.max(e.v1, p.v + r); e.z1 = Math.max(e.z1, p.z + p.lz); } return e; };
// bandes reprises par le second nucleaire S222 O139 (s222-plan.js, 29/11/2026 : meme montage, poutres moulees a la place
// des dissipateurs)
module.exports = { FRAME, X, BANDES, PILES, machine };
if (require.main === module) (async () => {
  fs.writeFileSync(path.join(__dirname, 'nuke-s165-plaine-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, origine: O, bandes: BANDES, piles: PILES, plan: PLAN }, null, 1));
  for (const [n, L] of Object.entries(PLAN)) { const e = emprise(L); console.log(n.padEnd(10), L.length, 'blocs | u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v', Math.round(e.v0), '..', Math.round(e.v1), 'm, sommet', Math.round(e.z1), 'm'); }
  if (process.argv.includes('--pose')) {
    for (const [n, L] of Object.entries(PLAN)) {
      const r = await call('ghost', L.map(({ nom, ...p }) => p), { name: n, center: [0, 0], frame: FRAME });
      console.log('hologramme', n, ':', r.blocks, 'blocs, fige');
    }
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
