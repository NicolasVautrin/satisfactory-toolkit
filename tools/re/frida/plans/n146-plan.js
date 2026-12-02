// Plan d'implantation du site N146 E267 (plan s-site1-cop-rf : cablage automatise x73 (1 084 /min, vers N21 E210), cables
// x81 (21 680 /min, consommes sur place par le cablage), rotors x5 (48) et poutres moulees x1 (64,8) pour N192 E195 ; 160
// modules, 3 584 machines, eau 8 398 m3/min) ; utilisateur, 01/12/2026 : « il va falloir modeliser n146 pour se rendre
// compte de la taille du site ». Pose en hologramme « n146 » (implantation-lib.js).
// Modules (passes 2 a 4 du plan) :
//  - cables (270 /min) : 5 raffineries de lingots de fer purs, 24 constructeurs de fil, 9 de cables ;
//  - cablage automatise (15 /min) : 6 assembleuses (1 stator de N181 E333 + 20 cables) ;
//  - rotors (11,25 /min) : 1 raffinerie de lingots de fer purs, 1 de lingots de cuivre purs, 1 de toles a la vapeur,
//    4 constructeurs de vis, 1 assembleuse ;
//  - poutres moulees (90 /min) : 2 raffineries de beton humide, 24 fonderies d'acier compacte, 2 de poutres.
// Montage (S257 O72) : une bande nord-sud par groupe de modules, raffineries au pas de 12 m sur deux etages, piles des
// machines sans fluide au-dessus ; bandes au pas de 44 m de part et d'autre d'une epine est-ouest de 44 m au point du plan.
//  - cables par 4 modules : 20 raffineries (2 x 10), piles de fil 8 x 12 et de cables 3 x 12 ; une bande d'un module ;
//  - cablage : bandes de piles seules (8 piles d'assembleuses de 11 etages, 88 machines) ;
//  - une bande de rotors, une de poutres moulees.
// Terrain (base geo, 01/12) : plateau sec de 28 a 58 m (41 m au point), cuvette a 8-18 m a l'ouest. Gisements : 14 de fer
// a moins de 500 m, presque tous pour N146 (sauts du plan), et du cuivre / calcaire pour N196 E257 et N192 E195 : chaque
// bande prend la colonne libre la plus proche du centre a 20 m au moins de tout gisement (foreuse, sortie, ligne).
// Etages : 60 / 92 m, piles a 124 m. Repere : centre au point du plan, u vers l'est, v vers le sud (m).
// Usage : TRACER_AGENT=geo node n146-plan.js [--pose] [--force]   ecrit n146-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');

const FRAME = { x: 266869.8, y: -146178.8, z: 0, axis: 0 };
const S = I.site('n146', FRAME);
const Z = [60, 92], ZPILES = 124, PAS_BANDES = 44, EPINE = 22, MARGE_GISEMENT = 20;
const CON = 'Build_ConstructorMk1_C', ASM = 'Build_AssemblerMk1_C', FON = 'Build_FoundryMk1_C';

// groupes de modules -> bandes
const BANDES = [];
for (let i = 0; i < 20; i++) BANDES.push({ g: 'cables ' + i + ' (4 modules)', n: 10, recette: () => 'fer pur', piles: [['fil', -18, 8, 12, CON, 12, 10], ['cables', 48, 3, 12, CON, 12, 10]] });
BANDES.push({ g: 'cables 20 (1 module)', n: 3, recette: (e, k) => (e === 'haut' && k === 2 ? null : 'fer pur'), piles: [['fil', -6, 2, 12, CON, 12, 10], ['cables', 12, 1, 9, CON, 12, 10]] });
for (let i = 0; i < 4; i++) BANDES.push({ g: 'cablage ' + i + ' (14,7 modules)', n: 10, recette: () => null, piles: [['cablage', 0, 8, 11, ASM, 16, 10]] });
BANDES.push({ g: 'cablage 4 (14,3 modules)', n: 10, recette: () => null, piles: [['cablage', -8, 7, 11, ASM, 16, 10], ['cablage b', 56, 1, 9, ASM, 16, 10]] });
BANDES.push({ g: 'rotors (5 modules)', n: 8, recette: (e, k) => (e === 'bas' ? (k < 5 ? 'fer pur' : 'cuivre pur') : k < 2 ? 'cuivre pur' : k < 7 ? 'toles vapeur' : null),
  piles: [['vis', -18, 2, 10, CON, 12, 10], ['rotors', 18, 1, 5, ASM, 16, 10]] });
BANDES.push({ g: 'poutres moulees (1 module)', n: 1, recette: () => 'beton humide', piles: [['acier compacte', -10, 2, 12, FON, 16, 10], ['poutres', 22, 1, 2, FON, 16, 10]] });
const machines = BANDES.reduce((s, b) => { let m = 0; for (const e of ['bas', 'haut']) for (let k = 0; k < b.n; k++) if (b.recette(e, k)) m++; for (const p of b.piles) m += p[2] * p[3]; return s + m; }, 0);

// gisements du plateau (data/mapObjects.json), dans le repere du site
const data = require('../../../../data/mapObjects.json');
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const GIS = find(data.options.find((t) => t.tabId === 'resource_nodes')).concat(find(data.options.find((t) => t.tabId === 'resource_wells')))
  .map((n) => ({ u: (n.x - FRAME.x) / 100, v: (n.y - FRAME.y) / 100 })).filter((n) => Math.hypot(n.u, n.v) < 1500);
// emprise en plan d'une bande (raffineries 20 m de large, piles comprises)
function emprise(u, v0, sens, b) {
  const V = (k) => v0 + sens * 12 * k, vm = V((b.n - 1) / 2);
  const vs = [V(0) - 10 * sens, V(b.n - 1) + 10 * sens];
  for (const [, dv, n, , , pas] of b.piles) for (const k of [0, n - 1]) { const c = vm + sens * (dv + (k - (n - 1) / 2) * pas); vs.push(c - 10, c + 10); }
  return { u0: u - 12, u1: u + 12, v0: Math.min(...vs), v1: Math.max(...vs) };
}
const libre = (e) => GIS.every((g) => Math.hypot(Math.max(0, e.u0 - g.u, g.u - e.u1), Math.max(0, e.v0 - g.v, g.v - e.v1)) >= MARGE_GISEMENT);
// colonnes candidates des deux cotes de l'epine, de la plus proche du centre a la plus lointaine
const SLOTS = [];
for (let c = -14; c <= 14; c++) for (const sens of [-1, 1]) SLOTS.push({ u: c * PAS_BANDES, sens, v0: sens * (EPINE + 10), d: Math.abs(c) + (sens > 0 ? 0.25 : 0) });
SLOTS.sort((a, b) => a.d - b.d);
const pris = new Set(), places = [];
for (const b of BANDES) {
  const s = SLOTS.find((q) => !pris.has(q) && libre(emprise(q.u, q.v0, q.sens, b)));
  if (!s) throw new Error('aucune colonne libre pour ' + b.g);
  pris.add(s);
  places.push({ b, s });
  S.bande(b.g, { u: s.u, v0: s.v0, sens: s.sens, n: b.n, z: Z, zPiles: ZPILES, recette: b.recette, piles: b.piles });
}
S.acces('acces ouest (N21 E210 : cablage ; N192 E195 : rotors, poutres)', Math.min(...places.map((p) => p.s.u)) - 40, 0, 40, 100);
S.acces('acces est (N181 E333 : stators)', Math.max(...places.map((p) => p.s.u)) + 40, 0, 40, 100);

console.log('modules : 160 au plan ;', BANDES.length, 'bandes,', machines, 'machines (plan : 3 584)');
const us = places.map((p) => p.s.u), vs = places.map((p) => emprise(p.s.u, p.s.v0, p.s.sens, p.b)).flatMap((e) => [e.v0, e.v1]);
console.log('emprise : u', Math.min(...us) - 12, '..', Math.max(...us) + 12, 'm, v', Math.round(Math.min(...vs)), '..', Math.round(Math.max(...vs)), 'm ;',
  Math.round(Math.max(...us) - Math.min(...us) + 24), 'x', Math.round(Math.max(...vs) - Math.min(...vs)), 'm');
for (const p of places) console.log('  ', p.b.g.padEnd(30), 'u', String(p.s.u).padStart(5), p.s.sens < 0 ? 'nord' : 'sud');

I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') })
  .then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
