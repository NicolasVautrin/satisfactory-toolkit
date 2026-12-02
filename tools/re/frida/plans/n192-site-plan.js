// Couloir interne du site nucleaire nord-est (utilisateur, 01/12/2026 : « go pour les couloirs du site ») : liaisons
// plaine <-> bloc des lignes qui ont deja leur source, montrees en hologramme « n192-site » avant la pose (regle : couloirs
// montres avant de construire). Le tronc et l'entree du bloc (montage de S165) sont deja dans l'hologramme n192-couloirs.
// Contrainte : la plaine est collee au cote plutonium du bloc, qui deborde de 50 m a l'ouest de son emprise d'hologramme a
// 62-180 m (cellules Pu, granules, piles PuB / PuC : x 1 195-1 243 m, y -2 580..-2 468 m) ; le chemin de S165 (pile de la
// plaine le long des bouts des bandes) n'y passe pas.
//  - pile de la plaine : nord-sud a x 1 180 m (entre les piles de quickwire A et B de B3, a l'ouest du debord et a l'est
//    des faconneuses de B5), pied 64 m (toits des raffineries a 63 m), du collecteur des barres EM de B2 (y -2 699 m) a la
//    pile sud ; lignes : barres EM (B2 -> PuB 1 et U1b 0), limiteurs IA (surplus de l'arrivee 1 des barres EM -> arrivee
//    2 des faconneuses de B5), caterium (surplus de l'arrivee 1 du quickwire B de B3 -> Q2 puis Q1 des fabriques communes) ;
//  - pile sud : est-ouest a y -2 415 m (21 m au sud du bout des fabriques communes, au sud du bloc), pied 64 m, de la pile
//    de la plaine au tronc (x 1 525 m) ; les tetes de PuB regardent au sud (relais em SP de S165 en (1 241,9 ; -2 458,2)) ;
//    lignes : barres EM (-> relais em SP), oscillateurs (collecteur des faconneuses de B5 -> tronc -> entree -> U1b),
//    caterium (-> tronc -> relais lca Q2).
// Usage : TRACER_AGENT=geo node n192-site-plan.js [--pose]   ecrit n192-site-plan-state.json (non versionne)
'use strict';
const { couloirs } = require('./couloir-lib');

const pt = (nom, x, y, t, base) => ({ nom, x, y, t, base });
const XP = 118000, YS = -241500, XT = 152491;
const chemins = [
  { nom: 'pile de la plaine', W: [pt('collecteur des barres EM (B2)', XP, -269900, 'a', 64), pt('B3', XP, -259200, 'a', 64), pt('B4', XP, -250200, 'a', 64), pt('pile sud', XP, YS, null, 64)], LIGNES: { a: 3 } },
  { nom: 'pile sud', W: [pt('pile de la plaine', XP, YS, 'a', 64), pt('tetes de PuB (relais em SP)', 124186, YS, 'b', 64), pt('bout des fabriques communes', 147491, YS, 'b', 64), pt('tronc', XT, YS, null, 64)], LIGNES: { a: 3, b: 2 } },
];
couloirs({ nom: 'n192-site', chemins, pose: process.argv.includes('--pose') })
  .then(() => process.exit(0), (e) => { console.error('ECHEC', e.stack); process.exit(1); });
