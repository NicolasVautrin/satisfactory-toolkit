// Plan d'implantation du site S101 E83 (plan s-site1-cop-rf : systemes de refroidissement x6 (167,3 /min), lingots de
// caterium x3 (1 483,9) ; 9 modules, eau 2 968 m3/min) sur le trajet du couloir sud (utilisateur, 29/11/2026 : « passe
// par l'est »), pose en hologramme « s101 » (implantation-lib.js).
// Modules :
//  - systemes de refroidissement (30 /min, ici a 93 %) : 6 melangeurs (Cooling Device : 2 dissipateurs, 0,5 moteur,
//    12 m3 d'azote par systeme ; sans eau) -> 36 melangeurs ;
//  - lingots de caterium (600 /min, 50 raffineries) : caterium pur, dimensionne au besoin comme a S165 (1 483,9 / 12) ->
//    124 raffineries.
// Terrain (base geo, 29/11) : plateau de 90 a 128 m ; rochers de 123 a 295 m au nord, affleurement de 186-210 m
// (u -60..30, v -210..-120), rocher de 138-157 m a l'est (u 240-300, v -120..-60), creux de 64-90 m au sud. Au point du plan
// : le champ de 10 puits d'azote (S102 E83...), deja exploite par la tour de carburant de 8 (concasseur, extracteurs,
// tuyaux jusqu'a 200 m) ; puits d'eau du plan au sud-est (S82 E98..., u 127-190, v -196..-149, 1 800 m3/min), lac du plan
// a 97,6 m a l'ouest (S106 E55, 1 168). Ligne electrique Mk1 au sud (v 230).
// Montage : bandes nord-sud a deux etages, sans pile (toutes les machines ont un fluide) ; melangeurs a l'ouest du champ
// d'azote (u -66, -110 ; pas de 20 m), raffineries de caterium a l'est (u 100 a 232, pres du puits d'eau) ; champ d'azote et
// puits d'eau laisses libres a 20 m. Etages en l'air : 125 m et 157 m (plateau jusqu'a 121 m sous les bandes).
// Repere : centre au point du plan, u vers l'est, v vers le sud (m).
// Usage : TRACER_AGENT=geo node s101-plan.js [--pose] [--force]   ecrit s101-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');

const S = I.site('s101', { x: 83289, y: 101126, z: 0, axis: 0 });
const Z = [125, 157];
// caterium : 124 raffineries en 4 bandes de 31 (16 en bas, 15 en haut)
const CAT = { n: 16, recette: (e, k) => (e === 'haut' && k === 15 ? null : 'caterium pur') };
// refroidissement : 36 melangeurs en 2 bandes de 18 (9 par etage)
const COOL = { n: 9, cls: 'Build_Blender_C', pas: 20, recette: () => 'systemes de refroidissement' };
const BANDES = [
  ['refroidissement 0', -110, COOL], ['refroidissement 1', -66, COOL],
  ['caterium 0', 100, CAT], ['caterium 1', 144, CAT], ['caterium 2', 188, CAT], ['caterium 3', 232, CAT],
];
for (const [g, u, m] of BANDES) S.bande(g, Object.assign({ u, v0: -30, sens: 1, z: Z }, m));
S.acces('acces nord-est (S71 E119 : couloir sud)', 260, -45, 110, 100);
S.acces('acces ouest (S92 E38 : couloir sud ; eau du lac)', -150, -45, 110, 100);
S.acces('acces sud-est (eau du puits S82 E98)', 160, -100, 100, 100);

I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') })
  .then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
