// Plan d'implantation du site N196 E257 (plan s-site1-cop-rf-n192f, noeud s162 : stators x5 (104,4 /min, vers le
// nucleaire nord-est N254 E135) et poudre de cuivre x5 (966 /min, vers N68 E62) ; 10 modules, 300 machines au plan),
// utilisateur, 02/12/2026 : « on passe a N196 E257 ». Pose en hologramme « n196 » (implantation-lib.js) pour juger la
// taille et la place du site avant le montage, comme N146 E267 (n146-plan.js).
// Modules (passes 2 et 3 du plan, plan-carte/passe2.js, passe3.js) :
//  - poudre de cuivre (200 /min) : 32 raffineries de lingots de cuivre purs (15 minerai + 10 eau -> 37,5), 4 constructeurs
//    (30 lingots -> 5 poudre, 50 /min) ; 966 /min : 155 raffineries, 20 constructeurs, 2 318 minerai, 1 546 m3 d'eau ;
//  - stators (25 /min) : 7 raffineries de lingots de fer purs (35 minerai + 20 eau -> 65), 9 constructeurs de fil de fer
//    (12,5 lingots -> 22,5), 3 de tuyaux en fer (100 lingots -> 25), 5 assembleuses (3 tuyaux + 8 fils -> 1) ; 104,4 /min :
//    1 723 lingots (30 raffineries a 88 %), 38 constructeurs de fil, 13 de tuyaux, 21 assembleuses, 927 minerai, 530 m3.
// Montage (N146 / S257 O72) : une bande nord-sud par groupe, raffineries au pas de 12 m sur deux etages, piles des machines
// sans fluide au-dessus ; bandes au pas de 44 m de part et d'autre d'une epine est-ouest de 44 m au point du plan.
//  - poudre : 5 bandes de 16 positions (32 raffineries ; la derniere 27), une pile de 4 constructeurs chacune ;
//  - stators : une bande de 15 positions (30 raffineries), piles de fil 4 x 10, de tuyaux 2 x 7, d'assembleuses 2 x 11.
// Terrain (base geo, 02/12) : plateau de 20 a 50 m a l'est de la vallee du canyon (10-20 m) ; eau : lacs a 7 m, 146 m a
// l'ouest-nord-ouest (FGWaterVolume138) et 247 m au nord (139) ; ~2 080 m3/min : 7 extracteurs a 250 %, 4 tuyaux Mk2.
// Gisements du plan : fer N198 E257 (normal, au point), N178 E266 (impur), N195 E277 (normal, 27,6 au plan) ; cuivre
// N184 E256 (impur), N212 E270, N162 E253, N248 E233 (normaux), N275 E288 (~850 m). Chaque bande prend la colonne libre la
// plus proche du centre a 20 m au moins de tout gisement.
// Repere : centre au point du plan, u vers l'est, v vers le sud (m). Etages (--z bas,haut,piles, m) : 50 / 82, piles 114.
// Usage : TRACER_AGENT=geo node n196-plan.js [--z 50,82,114] [--pose] [--force]   ecrit n196-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');

const FRAME = { x: 256762, y: -196055, z: 0, axis: 0 };
const S = I.site('n196', FRAME);
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const ZZ = (opt('z') || '50,82,114').split(',').map(Number);
const Z = [ZZ[0], ZZ[1]], ZPILES = ZZ[2], PAS_BANDES = 44, EPINE = 22, MARGE_GISEMENT = 20;
const CON = 'Build_ConstructorMk1_C', ASM = 'Build_AssemblerMk1_C';

// groupes -> bandes ; piles : [nom, dv depuis le milieu, piles, etages, classe, pas entre piles, hauteur d'etage]
const BANDES = [];
for (let i = 0; i < 5; i++) {
  const n = i < 4 ? 32 : 27;
  BANDES.push({ g: 'poudre ' + i, n: 16, recette: (e, k) => ((e === 'bas' ? k : 16 + k) < n ? 'cuivre pur' : null), piles: [['poudre', 0, 1, 4, CON, 12, 10]] });
}
BANDES.push({ g: 'stators', n: 15, recette: () => 'fer pur', piles: [['fil', -50, 4, 10, CON, 12, 10], ['tuyaux', 4, 2, 7, CON, 12, 10], ['stators', 44, 2, 11, ASM, 16, 10]] });
const machines = BANDES.reduce((s, b) => { let m = 0; for (const e of ['bas', 'haut']) for (let k = 0; k < b.n; k++) if (b.recette(e, k)) m++; for (const p of b.piles) m += p[2] * p[3]; return s + m; }, 0);

// gisements (data/mapObjects.json), dans le repere du site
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
// pile du canyon (n192-canyon, deja posee) : colonnes et portees echantillonnees tous les 5 m, 15 m de marge
const CAN = require('./layouts/pile-n192-canyon.json').colonnes;
const OBST = [];
for (let i = 1; i < CAN.length; i++) for (let t = 0; t <= 1; t += 0.1) OBST.push({ u: (CAN[i - 1].x + (CAN[i].x - CAN[i - 1].x) * t - FRAME.x) / 100, v: (CAN[i - 1].y + (CAN[i].y - CAN[i - 1].y) * t - FRAME.y) / 100 });
const loin = (e, L, m) => L.every((g) => Math.hypot(Math.max(0, e.u0 - g.u, g.u - e.u1), Math.max(0, e.v0 - g.v, g.v - e.v1)) >= m);
const libre = (e) => loin(e, GIS, MARGE_GISEMENT) && loin(e, OBST, 15);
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
S.acces('acces ouest (N254 E135 : stators ; N68 E62 : poudre ; vallee du canyon)', Math.min(...places.map((p) => p.s.u)) - 40, 0, 40, 100);

console.log('modules : 10 au plan ;', BANDES.length, 'bandes,', machines, 'machines (plan : 300) ; etages', Z.join(' / '), 'm, piles', ZPILES, 'm');
const us = places.map((p) => p.s.u), vs = places.map((p) => emprise(p.s.u, p.s.v0, p.s.sens, p.b)).flatMap((e) => [e.v0, e.v1]);
console.log('emprise : u', Math.min(...us) - 12, '..', Math.max(...us) + 12, 'm, v', Math.round(Math.min(...vs)), '..', Math.round(Math.max(...vs)), 'm ;',
  Math.round(Math.max(...us) - Math.min(...us) + 24), 'x', Math.round(Math.max(...vs) - Math.min(...vs)), 'm');
for (const p of places) console.log('  ', p.b.g.padEnd(30), 'u', String(p.s.u).padStart(5), p.s.sens < 0 ? 'nord' : 'sud');

I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') })
  .then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
