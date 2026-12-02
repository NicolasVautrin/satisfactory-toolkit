// Plan d'implantation du site S131 O43 (plan s-site1-cop-rf : plaques renforcees x31 (518,2 /min), poutres moulees x9
// (732,1) ; 40 modules, 686 machines, eau 3 470 m3/min) sur le trajet du couloir sud (utilisateur, 29/11/2026 : « passe par
// l'est »), pose en hologramme « s131 » (implantation-lib.js).
// Modules (passes 2 et 3 du plan) :
//  - plaques renforcees (16,875 /min) : 3 raffineries de lingots de fer purs, 3 constructeurs de plaques, 5 de fil,
//    3 assembleuses ;
//  - poutres moulees (90 /min, ici a 90 %) : 2 raffineries de beton humide, 24 fonderies d'acier compacte, 2 fonderies de
//    poutres (Molded Beam) ; charbon compacte de la tour de 8 (68,1).
// Terrain (base geo, 29/11) : le point du plan est sur un plateau de 70 a 99 m couvert de gisements (fer impur S130 O43,
// S132 O42, S126 O41, S128 O38, SAM S129 O48, calcaire S129 O55), plateau de 90 a 264 m au nord, gouffre sans fond (-255 m
// et plus) a l'est avec deux pitons de 170 a 213 m (u 300-320 / v -90..-50 et u 220-240 / v 30..70), basses terres de
// -9 a 23 m au sud et une butte de 82 m (u 240-300, v 190-290). Ligne d'uranium U1/U2 vers S236 a 255 m au-dessus du
// gouffre (a demolir). Eau du plan : lac a -54,7 m (S163 O67, 400 m au sud-ouest, 3 170 m3/min) et riviere a 234 m
// (S99 O35, 333 m au nord, 300).
// Montage (comme S257 / S216) : une bande par groupe de modules, raffineries au pas de 12 m sur deux etages, piles
// au-dessus ; en l'air dans le gouffre, entre les pitons et les rebords : rangee nord de 3 bandes de plaques renforcees
// (8 modules chacune ; 12 positions, le plateau nord borne leur longueur), rangee sud d'une bande de plaques renforcees
// (7 modules) et de 3 bandes de poutres moulees (3 modules chacune), epine est-ouest entre les rangees ; le plateau du point
// du plan reste aux foreuses de ses gisements.
// Etages : 30 m, 62 m, piles a 94 m (sommets sous 215 m, sous la ligne d'uranium).
// Repere : centre au point du plan, u vers l'est, v vers le sud (m).
// Usage : TRACER_AGENT=geo node s131-plan.js [--pose] [--force]   ecrit s131-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');

const S = I.site('s131', { x: -43409, y: 131183, z: 0, axis: 0 });
const Z = [30, 62], ZPILES = 94;
const A = 'Build_AssemblerMk1_C', C = 'Build_ConstructorMk1_C', F = 'Build_FoundryMk1_C';
// plaques renforcees : m modules -> 3 m raffineries (12 positions, deux etages), piles de plaques, de fil et d'assembleuses
const RIP = (m) => ({ n: 12, recette: (e, k) => (e === 'bas' ? (k < Math.ceil(1.5 * m) ? 'fer pur' : null) : (k < 3 * m - Math.ceil(1.5 * m) ? 'fer pur' : null)),
  piles: [['plaques', -54, 3, m, C, 12, 10], ['fil', 0, 4, Math.ceil(5 * m / 4), C, 12, 10], ['plaques renforcees', 46, 3, m, A, 16, 10]] });
// poutres moulees : 3 modules -> 6 raffineries de beton (k 3-5), 72 fonderies d'acier compacte (6 x 12), 6 de poutres
const PMO = { n: 9, recette: (e, k) => (k >= 3 && k <= 5 ? 'beton humide' : null),
  piles: [['acier compacte', -10, 6, 12, F, 16, 10], ['poutres moulees', 46, 1, 6, F, 12, 10]] };
// colonnes : u 140 au nord bute sur un rebord de 216 m (v -120..-155) -> plaques renforcees de 7 modules au sud ; u 316 au
// nord sur le piton (u 300-320) -> poutres moulees au sud seulement ; u 228 au sud sur l'autre piton
const BANDES = [
  ['plaques renforcees 0 nord', 184, -1, RIP(8)], ['plaques renforcees 1 nord', 228, -1, RIP(8)], ['plaques renforcees 2 nord', 272, -1, RIP(8)],
  ['plaques renforcees 3 sud', 140, 1, RIP(7)], ['poutres moulees 0 sud', 184, 1, PMO], ['poutres moulees 1 sud', 272, 1, PMO], ['poutres moulees 2 sud', 316, 1, PMO],
];
for (const [g, u, sens, m] of BANDES) S.bande(g, Object.assign({ u, v0: sens < 0 ? -23 : 15, sens, z: Z, zPiles: ZPILES }, m));
S.acces('acces ouest (plateau du point du plan : fer, calcaire ; S153 O89 au sud-ouest)', 105, -4, 30, 100);
S.acces('acces nord-est (S92 O5 : couloir sud)', 330, -160, 30, 100);
S.acces('acces sud (eau du lac S163 O67)', 200, 130, 30, 100);

I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') })
  .then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
