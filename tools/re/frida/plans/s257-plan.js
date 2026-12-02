// Plan d'implantation du site S257 O72 (plan s-site1-cop-rf : limiteurs IA x15 (674,8 /min), tuyaux en fer x7 (2 090,6) ;
// 22 modules, 906 machines, eau 8 347 m3/min) avant le couloir sud S207 -> S181 (utilisateur, 29/11/2026 : « finalement
// modelise les sites complet », « tu peux modeliser s257 o72 »), pose en hologramme « s257 » (implantation-lib.js).
// Terrain (base geo, 29/11) : cuvette SECHE (v1 d'emprise.js la disait en mer) ; plaine a -38 / -39 m a l'est et au centre,
// -22 / -28 m au nord-ouest, gouffres au sud-ouest (-167 a -273 m) ; aucun emplacement d'extracteur dans l'emprise. Eau du
// plan par tuyaux : lacs a -54,7 m (807 m au nord, 4 747 m3/min) et -26,3 m (255 m au nord, 1 800), lac a -6,7 m (678 m a
// l'est-nord-est, 1 800).
// Modules (passes 2 et 3 du plan) :
//  - limiteurs IA (45 /min) : 16 raffineries de lingots de cuivre purs + 10 de toles de cuivre a la vapeur, 10 assembleuses
//    de fil rapide fondu (caterium + cuivre), 9 assembleuses de limiteurs ;
//  - tuyaux en fer (325 /min) : 20 raffineries de lingots de fer purs, 13 constructeurs de tuyaux (recette fer).
// Montage : une bande par module (montage de S181 / N108 : raffineries au pas de 12 m sur deux etages, piles au-dessus),
// bandes nord-sud au pas de 44 m (N266 E126) de part et d'autre d'une epine est-ouest de 34 m (couloir sud : S222 / S227 a
// l'ouest, S264 / S270 a l'est), couloir nord-sud de 66 m a u 44 (S216 au nord, S297 au sud : charbon de passage, fer et
// cuivre du sud). Tuyaux a l'ouest (fer de l'ouest et du sud), limiteurs a l'est (cuivre et caterium de S216, cuivre de l'est).
// Etages : -8 m (au moins 5 m au-dessus du sol le plus haut sous les bandes, -14 m), +24 m, piles a +56 m.
// Repere : centre au point du plan, u vers l'est, v vers le sud (m).
// Usage : TRACER_AGENT=geo node s257-plan.js [--pose] [--force]   ecrit s257-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');

const S = I.site('s257', { x: -71548, y: 256759, z: 0, axis: 0 });
const Z = [-8, 24], ZPILES = 56;
const LIA = { n: 13, recette: (e, k) => (e === 'bas' || k < 3 ? 'cuivre pur' : 'toles vapeur'),
  piles: [['fil rapide', -18, 1, 10, 'Build_AssemblerMk1_C', 16, 10], ['limiteurs IA', 18, 1, 9, 'Build_AssemblerMk1_C', 16, 10]] };
const TUY = { n: 10, recette: () => 'fer pur', piles: [['tuyaux', 0, 1, 13, 'Build_ConstructorMk1_C', 12, 10]] };
// gisements du site laisses libres a 20 m (foreuse, sortie, ligne ; controle d'implantation-lib) :
//  - fer de l'ouest (8 gisements impurs du plan, sauts vers S257) : S253 O91 (-197 ; -37) et S254 O93 (-217 ; -26) dans
//    l'epine, S263 O95 .. S268 O100 entre u -280 et -208, v 59 a 114 -> bandes de l'ouest a u >= -166 sauf deux bandes nord
//    en retrait de 40 m (v0 -62) a u -254 et -210 ;
//  - cuivre S274 O84 (-124 ; 168) et S276 O83 (-116 ; 190) : bande de tuyaux (plus courte) a u -122 au sud ;
//  - calcaire S265 O53 (190 ; 79) et S272 O56 (156 ; 148) : pas de bande sud a u 142 ni 186 ; S240 O43 (282 ; -172) :
//    pas de bande nord a u 274 ; fer S244 O36 (350 ; -129) et S246 O35 (365 ; -110) : pas de bande nord au-dela de u 318
//    (la derniere bande est au sud, u 362 ; SAM de S270 O24 a u 475).
// Couloir nord-sud entre u 21 et 87 (axe u 54).
const NORD = [[-254, TUY, -62], [-210, TUY, -62], [-166, TUY], [-122, LIA], [-78, LIA], [-34, LIA], [10, LIA], [98, LIA], [142, LIA], [186, LIA], [230, LIA], [318, LIA]];
const SUD = [[-166, TUY], [-122, TUY], [-78, TUY], [-34, TUY], [10, LIA], [98, LIA], [230, LIA], [274, LIA], [318, LIA], [362, LIA]];
let nl = 0, nt = 0;
for (const [cote, sens, B] of [['nord', -1, NORD], ['sud', 1, SUD]]) for (const [u, m, v0] of B) {
  const g = (m === TUY ? 'tuyaux ' + nt++ : 'limiteurs ' + nl++) + ' ' + cote;
  S.bande(g, Object.assign({ u, v0: v0 || 22 * sens, sens, z: Z, zPiles: ZPILES }, m));
}
if (nl !== 15 || nt !== 7) throw new Error('modules : ' + nl + ' limiteurs, ' + nt + ' tuyaux (plan : 15 et 7)');
S.acces('acces ouest (S222 O139, S227 O132 : couloir sud ; fer de l\'ouest)', -300, 0, -38, 100);
S.acces('acces est (S264 O7, S270 O24 : couloir sud)', 406, 0, -38, 100);
S.acces('acces nord (S216 O53 : tuyaux, limiteurs ; caterium, cuivre ; charbon de S297)', 54, -205, -38, 100);
S.acces('acces sud (S297 O66 : charbon ; fer et cuivre du sud)', 54, 205, -38, 100);

I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') })
  .then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
