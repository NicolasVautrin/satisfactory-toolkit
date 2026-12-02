// Plan d'implantation du site S216 O53 (plan s-site1-cop-rf : cadres modulaires x20 (359 /min), cadres lourds x6 (88,9),
// poutres enrobees x13 (296,2), tuyaux en fer x6 (1 950) ; 45 modules, 470 machines, eau 5 922 m3/min), voisin du couloir
// sud (utilisateur, 29/11/2026 : « modelise s216 aussi »), pose en hologramme « s216 » (implantation-lib.js).
// Terrain (base geo, 29/11) : sec ; buttes de +10 / +21 m au nord-ouest, creux de -22 / -30 m au centre, butte basse de
// -13 / 0 m au centre-sud, cuvette de -38 m au sud (celle de S257), ravin de -40 / -50 m a l'est. Deja dans l'emprise : une
// ligne electrique (23 poteaux Mk1, sans etiquette) et l'observatoire g9. Eau du plan par tuyaux : trois lacs a -54,7 m,
// 420 a 540 m au nord.
// Modules (passes 2 a 4 du plan) :
//  - tuyaux en fer (325 /min) : 20 raffineries de lingots de fer purs, 13 constructeurs (recette fer) ;
//  - cadres modulaires (18 /min) : 6 assembleuses (recette acier : plaques renforcees de S131 + tuyaux) ;
//  - poutres enrobees (24 /min) : 6 assembleuses (recette tuyaux), 2 raffineries de beton humide ;
//  - cadres lourds (16,875 /min) : 6 faconneuses (recette enrobee), 2 raffineries de beton humide.
// Tous les tuyaux (les 1 950 du site et les 2 091 de S257) sont consommes sur place.
// Montage (comme S257) : une bande par groupe, raffineries au pas de 12 m sur deux etages, piles au-dessus ; bandes
// nord-sud au pas de 44 m de part et d'autre d'une epine est-ouest de 34 m (calcaire de l'ouest ; tronc vers S198 O29 a
// l'est), couloir nord-sud de 66 m a u -88 (S257 au sud ; fer, calcaire et eau du nord). Bandes de tuyaux : constructeurs
// et deux piles de cadres modulaires (20 modules = 120 assembleuses) ; bande de poutres : 26 raffineries de beton, 6 piles
// de 13 assembleuses ; bande de cadres lourds : 12 raffineries de beton, 3 piles de 12 faconneuses.
// Etages : +4 m (butte basse a 0 m sous les bandes est), +36 m, piles a +68 m.
// Repere : centre au point du plan, u vers l'est, v vers le sud (m).
// Usage : TRACER_AGENT=geo node s216-plan.js [--pose] [--force]   ecrit s216-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');

const S = I.site('s216', { x: -52592, y: 216035, z: 0, axis: 0 });
const Z = [4, 36], ZPILES = 68;
const A = 'Build_AssemblerMk1_C';
const TUY = { n: 10, recette: () => 'fer pur',
  piles: [['cadres modulaires A', -34, 1, 10, A, 16, 10], ['tuyaux', 0, 1, 13, 'Build_ConstructorMk1_C', 12, 10], ['cadres modulaires B', 34, 1, 10, A, 16, 10]] };
const PEN = { n: 13, recette: () => 'beton', piles: [['poutres enrobees', 0, 6, 13, A, 22, 10]] };
const HMF = { n: 6, recette: () => 'beton', piles: [['cadres lourds', 0, 3, 12, 'Build_ManufacturerMk1_C', 22, 14]] };
// colonnes a u -132 / -60 / -6 / 48 (couloir nord-sud entre u -121 et -71, axe -96) : gisements laisses libres a 20 m
// (calcaire S228 O63 (-99 ; 120), fer S229 O54 (-15 ; 134), S229 O52 (9 ; 134) et S232 O49 (35 ; 157) au sud ; la bande
// courte des cadres lourds au-dessus de S229 O52 / O54, fer S208 O44 (87 ; -80) et S207 O42 (107 ; -91) au nord-est)
const BANDES = [
  ['tuyaux 0 nord', -132, -1, TUY], ['tuyaux 1 nord', -60, -1, TUY], ['tuyaux 2 nord', -6, -1, TUY], ['poutres enrobees nord', 48, -1, PEN],
  ['tuyaux 3 sud', -132, 1, TUY], ['tuyaux 4 sud', -60, 1, TUY], ['cadres lourds sud', -6, 1, HMF], ['tuyaux 5 sud', 48, 1, TUY],
];
for (const [g, u, sens, m] of BANDES) S.bande(g, Object.assign({ u, v0: 22 * sens, sens, z: Z, zPiles: ZPILES }, m));
S.acces('acces sud (S257 O72 : tuyaux, limiteurs, caterium, cuivre, charbon)', -96, 178, -38, 100);
S.acces('acces nord (fer et calcaire du nord ; eau des lacs)', -96, -178, -25, 100);
S.acces('acces ouest (calcaire de S205 O80 et S228 O94)', -168, 0, -25, 100);
S.acces('acces est (S198 O29 : tronc du nord-est)', 96, 0, -25, 100);

I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') })
  .then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
