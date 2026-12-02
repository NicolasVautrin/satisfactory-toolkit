// Couloir est du plan s-site1-cop-rf-n192f, de la tour de 8 (S207 E187) a N146 E267, pour le charbon compacte de l'acier
// des poutres moulees de N146 (cc:S207E187>N146E267, 43,2 /min ; utilisateur, 02/12/2026 : « on amene le charbon
// compacte », choix « comme le couloir sud », « tu n'inventes rien, normalement le plan doit te dire par ou arrive le
// charbon compacte »). Hologramme du couloir COMPLET (place des autres lignes du plan), seul le compacte sera pose.
// Chemin du plan (detailLignes, famille 4) : tour de 8 > tour de 7 > S134 E218 > S116 E228 > S115 E264 > S100 E272 >
// S54 E263 > S48 E261 > S13 E297 > N34 E231 > N21 E210 > N40 E176 > N65 E158 > N94 E173 > N116 E182 > N129 E224 > N146 E267.
// Points : noeuds du plan ; dans les sites modelises, leurs acces (hologrammes acceptes le 02/12/2026) :
//  - tour de 8 -> tour de 7 -> S134 E218 : troncons du couloir sud deja pose (piles 1 et 2, etages reserves) ; le compacte
//    de N146 y voyage sur la ligne de S181 et s'en separe a S134 E218 (coin c11 de la pile 2, 40 m au sud-ouest du noeud) :
//    repartiteur intelligent 8 m apres c11 sur la ligne de compacte (etage 1, 126 m), sortie laterale est-nord-est en
//    trop-plein (S181 / S222 deja servis : « tout » tout droit) ;
//  - N21 E210 : N34 E231 et N40 E176 tombent dans l'emprise : acces nord-est (tronc de N34) et nord-ouest (vers N40) de
//    n21-plan.js, le long du bord nord du site ;
//  - N94 E173 : acces sud (tronc de N65) et nord (vers N116) de n94-plan.js, par l'epine nord-sud ;
//  - N146 E267 : acces ouest de n146-plan.js (epine), puis l'epine jusqu'au droit de la tete du compacte de l'acier
//    (arrivee 1, (-109 ; -15 ; 130 m), entree au sud).
// Lignes par troncon : lignes solides du plan sur le troncon (comme couloir-sud-plan.js) ; fluides a part.
// Hauteurs : rampe de 12 % au plus (couloir-lib, option pente : canyon et sud-ouest du nucleaire nord-est, utilisateur
// 01/12/2026 : « tu peux pas faire une pente plutot que des escaliers ? »).
// Usage : TRACER_AGENT=geo node couloir-cc-n146-plan.js [--pose]   ecrit couloir-est-plan-state.json (non versionne) ;
// hologramme « couloir-est » (nom du chemin en jeu) ; pose : couloir-cc-n146.js (le couloir-est.js du depot est le couloir
// des modules de carburant du 31/10/2026, sans rapport)
'use strict';
const { couloirs } = require('./couloir-lib');

const pt = (nom, p, t, extra) => Object.assign({ nom, x: p.x, y: p.y, t }, extra || {});
const G146 = { x: 266869.8, y: -146178.8 };
const N146 = (u, v) => ({ x: Math.round(G146.x + 100 * u), y: Math.round(G146.y + 100 * v) });
const W = [
  pt('S134 E218 : repartiteur sur le compacte du couloir sud (pile 2, 8 m apres c11)', { x: 214679, y: 129267 }, 'b', { z: 12600 }),
  pt('S116 E228', { x: 228273, y: 116287 }, 'c'),
  pt('S115 E264', { x: 264231, y: 114518 }, 'd'),
  pt('S100 E272', { x: 271771, y: 100432 }, 'd'),
  pt('S54 E263', { x: 263148, y: 53611 }, 'e'),
  pt('S48 E261', { x: 261128, y: 48275 }, 'f'),
  pt('S13 E297', { x: 296500, y: 13254 }, 'g'),
  pt('N21 E210 : acces nord-est (tronc de N34 E231)', { x: 242891, y: -40829 }, 'h'),
  pt('N21 E210 : acces nord-ouest (vers N40 E176)', { x: 174791, y: -40829 }, 'i'),
  pt('N65 E158', { x: 158314, y: -65003 }, 'j'),
  // 5 m a l'ouest de l'axe de l'epine : l'observatoire n94 (provisoire) est sur l'axe, ses relais a l'est
  pt('N94 E173 : acces sud', { x: 172654, y: -67156 }, 'k'),
  pt('N94 E173 : acces nord', { x: 172654, y: -117156 }, 'l'),
  pt('N116 E182', { x: 181724, y: -116280 }, 'm'),
  pt('N129 E224', { x: 224308, y: -128742 }, 'n'),
  pt('N146 E267 : acces ouest', N146(-392, 0), 'o'),
  pt('N146 : epine au droit de l\'acier', N146(-109, 0), 'p'),
  pt('N146 : tete du compacte de l\'acier (arrivee 1)', N146(-109, -15), null, { z: 13000 }),
];
// lignes solides du plan par troncon (carte_ligne / carte_etape, 02/12/2026) ; b : S134 -> S116 (4), c : S116 -> S115 (5, or a contre-sens), d : S115 -> S54 (4), e : S54 -> S48 (5), f : S48 -> S13 (6), g : S13 ->
// N34 (7), h : N34 -> N21 (15), i : N21 -> N40 (10), j : N40 -> N65 -> N94 (13 sur N65 -> N94), k : N94 (13), l : N94 ->
// N116 (11), m : N116 -> N129 (11), n : N129 -> N146 (14), o / p : dans N146 (le compacte seul)
const LIGNES = { b: 4, c: 5, d: 4, e: 5, f: 6, g: 7, h: 15, i: 10, j: 13, k: 13, l: 11, m: 11, n: 14, o: 1, p: 1 };

const PENTE = 0.12, ZMIN = 30;
module.exports = { W, LIGNES, PENTE, ZMIN, N146 };
if (require.main === module) {
  couloirs({ nom: 'couloir-est', chemins: [{ nom: 'couloir est', W, LIGNES, pente: PENTE }], zMin: ZMIN, pose: process.argv.includes('--pose') })
    .then(() => process.exit(0), (e) => { console.error('ECHEC', e.stack); process.exit(1); });
}
