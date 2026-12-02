// Sorties de N146 E267 vers le nucleaire nord-est (N254 E135) : rotors (rot:N146E267>N254E135, 48) et poutres moulees
// (pmo:N146E267>N254E135, 64,8), montrees en hologramme « n146-sorties » avant la pose (regle : hologramme avant tout
// couloir neuf). Repere de N146 : centre (266 869,8 ; -146 178,8), u vers l'est, v vers le sud (m).
// Les deux collecteurs sortent au nord en haut des piles (rotors (-27 ; -111 ; 129 m), poutres (-146 ; -57 ; 125 m)) ;
// au sol, le nord du site est pris (foreuse et lignes de cuivre de N196 a 60 m, calcaire a 65 m le long de v -157, poteaux
// du canyon a 36 m) et les bandes futures du plan de N146 vont jusqu'a v -151 (piles de 124 a 240 m). D'ou :
//  - pile haute n146-sorties a plat, pied en l'air a 122 m, le long de v -158 (7 m au nord des bandes futures), de u -55 a
//    u -220 (3 portees de 55 m) : poutres etage 1 (125 m) depuis c2, rotors etage 3 (129 m) depuis c0 ;
//  - departs : rotors du collecteur droit a c0 (55 m) ; poutres par un relais a (-146 ; -112) (55 m), puis c2 (50 m) ;
//  - descente : sortie a c3, relais au sud-ouest (rotors (-248 ; -146), poutres (-240 ; -142)), colonne de deux
//    ascenseurs 3 m a l'ouest de chacun jusqu'a l'etage du canyon (K39, pied 35 m : rotors e7 50 m, poutres e5 46 m),
//    bras du bas au nord, convoyeur de 12 / 17 m dans K39 ;
//  - ensuite piles deja posees : canyon K39 -> K0, tronc c6 (etages 14 / 11 de S165), entree c0 -> c4 / c7, relais et
//    raccords de S165 (U1b arrivee 2, PuB arrivee 0).
// Usage : TRACER_AGENT=geo node n146-sorties-plan.js [--pose]   ecrit n146-sorties-plan-state.json (non versionne)
'use strict';
const { couloirs } = require('./couloir-lib');

const G = { x: 266869.8, y: -146178.8 };
const W = (u, v) => ({ x: Math.round(G.x + 100 * u), y: Math.round(G.y + 100 * v) });
const pt = (nom, p, t, extra) => Object.assign({ nom, x: p.x, y: p.y, t }, extra || {});
const BASE = 122, K39 = { x: 242000, y: -162000 };
const COLS = [-55, -110, -165, -220].map((u) => W(u, -158));
const R1 = W(-146, -112), RR = W(-248, -146), RP = W(-240, -142);
const DESC = W(-246, -144);

const chemins = [
  { nom: 'pile haute', W: [pt('c0 (entree des rotors)', COLS[0], 'a', { base: BASE }), pt('c3 (sortie)', COLS[3], 'a', { base: BASE }), pt('descente (relais et ascenseurs)', DESC, 'b', { base: 35 }), pt('canyon K39', K39)], LIGNES: { a: 2, b: 2 } },
  { nom: 'depart des rotors', W: [pt('collecteur des rotors', W(-27, -111), 'a', { base: 126 }), pt('c0', COLS[0], 'a', { base: 126 })], LIGNES: { a: 1 } },
  { nom: 'depart des poutres', W: [pt('collecteur des poutres', W(-146, -57), 'a', { base: BASE }), pt('relais', R1, 'a', { base: BASE }), pt('c2', COLS[2])], LIGNES: { a: 1 } },
];

module.exports = { G, W, BASE, COLS, K39, R1, RR, RP };
if (require.main === module) {
  couloirs({ nom: 'n146-sorties', chemins, pose: process.argv.includes('--pose') })
    .then(() => process.exit(0), (e) => { console.error('ECHEC', e.stack); process.exit(1); });
}
