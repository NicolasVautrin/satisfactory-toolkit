// Couloirs du site nucleaire nord-est (hologramme n192, noeud s112 / N254 E135 du plan s-site1-cop-rf-n192f), montres en
// hologramme « n192-couloirs » avant de poser les blocs (utilisateur, 01/12/2026 : « je voudrais avoir un apercu des couloirs
// avant de poser les blocs, ca remettra peut-etre en cause leur placement », « je veux surtout les hologrammes des
// couloirs ») ; regle : couloirs prolonges jusqu'aux sites voisins du plan. Carte : plan-carte/apercu-couloirs.js.
// Chemins (moteur couloir-lib.js : paliers sur le relief de la base geo, 30 m au moins au-dessus de la mer a -17 m pour
// laisser le niveau des extracteurs, gisements a 20 m franchis 31 m au-dessus, volume 10 m x lignes aux etages impairs) :
//  - tronc du site et entree du bloc : ceux du montage de S165 (nuke-s165-couloir.js, s222-couloir-plan.js), dans le repere
//    du bloc (centre (134 991 ; -254 223), axe 90) : tronc le long du bord est des fabriques communes, du nord du bloc au
//    plateau cotier (v 400 du montage) ; entree entre les accelerateurs, pied 30 m ;
//  - est : tronc -> soufre N247 E188 -> calcaire N237 E225 -> calcaire N201 E226 -> stators N196 E257 (site voisin) ;
//    branches N247 E188 -> charbon N255 E219 (soufre de passage) et -> acide nitrique N309 E222 (site voisin) ;
//  - sud-est : bout sud du tronc -> uranium N189 E180 -> calcaire N165 E237 -> N146 E267 (site voisin, hologramme n146) ;
//  - sud-ouest : corridor ouest (x 1 300 m) -> mer -> cuivre N168 E95 -> basses terres -> quartz N137 E62, en rampe
//    (refait le 01/12/2026, voir le chemin) ;
//  - sud : bout sud du tronc -> petrole N194 E148 -> coke N192 E149 (site voisin) ;
//  - ouest : tronc a y -229 000 (au sud du bloc et de la plaine) -> petrole N229 E44 -> N177 O8 (site voisin : soufre de
//    passage) ; descente vers les tetes de la plaine (bout ouest des bandes) a x 100 800.
// Lignes par troncon : celles du plan (plan.js site N254E135, troncons du plan), fluides compris.
// Usage : TRACER_AGENT=geo node n192-couloirs-plan.js [--pose]   ecrit n192-couloirs-plan-state.json (non versionne)
'use strict';
const { repere } = require('./repere');
const { couloirs } = require('./couloir-lib');

const RB = repere({ centre: { x: 134991, y: -254223 }, axe: 90, origine: { x: -86200, y: -254500 } });
const B = (x, y) => { const w = RB.monde({ x, y }); return { x: Math.round(w.x), y: Math.round(w.y) }; };
const pt = (nom, p, t, extra) => Object.assign({ nom, x: p.x, y: p.y, t }, extra || {});
const N = { N247E188: { x: 188183, y: -247468 }, N237E225: { x: 225406, y: -237057 }, N201E226: { x: 226320, y: -200702 }, N196E257: { x: 256762, y: -196055 },
  N255E219: { x: 218926, y: -255339 }, N309E222: { x: 222462, y: -309121 }, N189E180: { x: 180194, y: -189199 }, N165E237: { x: 237355, y: -164936 },
  N146E267: { x: 266870, y: -146179 }, N168E95: { x: 95346, y: -168442 }, N137E62: { x: 62290, y: -137424 }, N194E148: { x: 148478, y: -193869 },
  N192E149: { x: 148959, y: -191928 }, N229E44: { x: 44496, y: -228950 }, N177O8: { x: -7836, y: -177462 },
  N116E168: { x: 167904, y: -116373 }, N129E224: { x: 224308, y: -128742 }, N296E309: { x: 308598, y: -296079 } };
const TN = B(-99600, -272000), TS = B(-46200, -272000), XT = TS.x; // tronc : bouts nord et sud (x 152 491)
// TO / PL a y -2 310 m (01/12/2026) : a y -2 290 m, TO etait au bord du plateau cotier (42 m, plateau a 45-51 m des y
// -2 280 m) ; a -2 310 m, mer de x 1 480 a 1 560 m
const TE = { x: XT, y: N.N247E188.y }, TO = { x: XT, y: -231000 }, PL = { x: 100800, y: -231000 };
const ENTREE = [[-86950, -272000], [-86950, -270600], [-86950, -267000], [-86950, -263400], [-88350, -259800], [-88350, -254800], [-88350, -251000], [-88350, -249000], [-88350, -245200]].map(([x, y]) => B(x, y));
const HAUT_ENTREE = [13, 13, 13, 9, 9, 5, 5, 5]; // lignes aux etages impairs : e25, e17, e9 du montage de S165

const chemins = [
  // tronc : pied de 30 m pose (pile n192-tronc, nuke-n192-couloir.js) jusqu'au corridor ouest ; au-dela, plateau cotier
  // (lignes du sud et de l'uranium, qui partent du bout sud)
  { nom: 'tronc', W: [pt('tronc bout nord', TN, 'tronc', { base: 30 }), pt('tronc (ouest)', TO, 'sud'), pt('tronc bout sud (plateau cotier)', TS)], LIGNES: { tronc: 13, sud: 4 } },
  { nom: 'entree du bloc', W: ENTREE.map((p, i) => pt('entree ' + i, p, 'e' + i, { base: 30 })), LIGNES: Object.fromEntries(HAUT_ENTREE.map((n, i) => ['e' + i, n])) },
  // est par le canyon (utilisateur, 01/12/2026 : « plutot que de descendre par les falaises t'as moyen de descendre en pente
  // douce par le canyon a l'est ? ») : entaille d'eau au nord-est du bloc (y -2 610 m, mer jusqu'a x 1 920 m, ilot, lac),
  // debouche au niveau de la mer au charbon N255 E219, col a ~60 m (x 2 240 m), puis vallee des basses terres de l'est
  // (0-40 m, le long de x 2 260 m) jusqu'aux calcaires, aux stators N196 E257 et a N146 E267 : les lignes du sud-est y
  // passent aussi au lieu de franchir le plateau (230-280 m). Releve : base geo (cartes des fonds, scratchpad du 01/12).
  // trace par les fonds (fond-chemin sur la base geo) ; au debouche, une arche a 330 m (sol dessous a 11-65 m : releve sous
  // 200 m) puis un bloc de roche a 113 m, large d'une trentaine de metres, franchi a l'echancrure de 63 m ; rampe a 12 %
  // au plus (pas de paliers ni de colonnes) ; gisements laisses a 25 m, rattaches par des branches
  { nom: 'canyon', pente: 0.12, plafond: 200, W: [pt('tronc (canyon)', { x: XT, y: -261000 }, 'a'), pt('canyon', { x: 164000, y: -258000 }, 'a'), pt('canyon', { x: 179000, y: -258000 }, 'a'),
    pt('canyon : pied du soufre N247 E188', { x: 188000, y: -262000 }, 'b'), pt('canyon : lac', { x: 201000, y: -262000 }, 'b'), pt('canyon', { x: 213000, y: -257000 }, 'b'),
    pt('sous l\'arche (charbon N255 E219)', { x: 219000, y: -255000 }, 'c'), pt('echancrure du bloc de 113 m', { x: 226500, y: -253000 }, 'c'), pt('basses terres', { x: 230000, y: -249000 }, 'd'),
    pt('vallee', { x: 245000, y: -231000 }, 'd'), pt('vallee', { x: 249000, y: -221000 }, 'd'), pt('vallee', { x: 249000, y: -215000 }, 'd'), pt('vallee : branches N201 E226 et stators', { x: 243000, y: -203000 }, 'e'),
    pt('vallee sud', { x: 242000, y: -170000 }, 'f'), pt('vallee sud (calcaire N165 E237)', { x: 242000, y: -162000 }, 'f'), pt('vallee sud', { x: 248000, y: -156000 }, 'f'), pt('N146 E267', N.N146E267)],
    LIGNES: { a: 16, b: 15, c: 13, d: 13, e: 9, f: 7 } },
  { nom: 'soufre N247 E188', W: [pt('canyon : pied du soufre N247 E188', { x: 188000, y: -262000 }, 'a'), pt('soufre N247 E188', N.N247E188)], LIGNES: { a: 1 } },
  { nom: 'calcaire N237 E225', W: [pt('basses terres', { x: 230000, y: -249000 }, 'a'), pt('calcaire N237 E225', N.N237E225)], LIGNES: { a: 1 } },
  { nom: 'calcaire N201 E226', W: [pt('vallee : branches N201 E226 et stators', { x: 243000, y: -203000 }, 'a'), pt('calcaire N201 E226', N.N201E226)], LIGNES: { a: 1 } },
  { nom: 'stators N196 E257', W: [pt('vallee : branches N201 E226 et stators', { x: 243000, y: -203000 }, 'a'), pt('stators N196 E257', N.N196E257)], LIGNES: { a: 3 } },
  // acide nitrique et soufre de passage (N277 E247) par les basses terres du nord-est (fond-chemin, point haut 96 m)
  // arche a 424 m en (2 300 ; -2 870), sol dessous a 20-56 m : releve sous 200 m
  { nom: 'acide N309 E222', plafond: 200, W: [pt('basses terres', { x: 230000, y: -249000 }, 'a'), pt('nord-est', { x: 238000, y: -248000 }, 'a'), pt('nord-est', { x: 254000, y: -256000 }, 'a'), pt('nord-est', { x: 256000, y: -262000 }, 'a'),
    pt('nord', { x: 242000, y: -278000 }, 'a'), pt('nord', { x: 232000, y: -282000 }, 'a'), pt('nord', { x: 228000, y: -294000 }, 'a'), pt('nord', { x: 232000, y: -294000 }, 'a'), pt('nord', { x: 234000, y: -300000 }, 'a'), pt('acide nitrique N309 E222', N.N309E222)], LIGNES: { a: 2 } },
  // uranium de N189 E180 (refait le 02/12/2026, « pose les lignes d'uranium avec foreuses eteintes ») : le chemin droit
  // depuis le bout sud du tronc montait en escaliers de 89 a 267 m ; ligne a 240 m du gisement vers l'ouest jusqu'au pied
  // du plateau (sol a 70 m en x 1 600 m), colonne, puis nord le long de x 1 600 m (sol sous 89 m ; a x 1 620 m, eperon de 200-210 m vers y -2 060 m) en rampe, et c0 du tronc
  // par le sud-est (etage 25, montage de S165 / S222 : tronc, entree, relais a l'aplomb de la racine)
  { nom: 'uranium N189 E180', W: [pt('pied du plateau', { x: 160000, y: -189199 }, 'a'), pt('uranium N189 E180', N.N189E180)], LIGNES: { a: 1 } },
  { nom: 'uranium', pente: 0.12, W: [pt('pied du plateau', { x: 160000, y: -189199 }, 'a'), pt('x 1 600 m', { x: 160000, y: -236000 }, 'a'), pt('tronc c0 (par le sud-est)', { x: 155500, y: -237500 }, 'a', { z: 8100 })], LIGNES: { a: 1 } },
  // sud-ouest (refait le 01/12/2026, utilisateur : « tu peux pas faire une pente plutot que des escaliers ? ») : le premier
  // trace partait du bout sud du tronc (plateau cotier a 87 m : mer franchie a 101 m) et passait la crete de 284 m entre le
  // cuivre et le quartz. Trace par les fonds (fond-chemin sur la base geo, so-relief.json) : branche du corridor ouest a
  // x 1 300 m (lignes jusqu'au tronc par le corridor ouest, a 30 m au droit du tronc), mer au sud-ouest jusqu'a l'est du
  // cuivre, basses terres a l'est puis au sud de la crete, couloir arrete a cote des gisements (pas de pied a 31 m
  // au-dessus d'eux) ; rampe de 12 % au plus ; branches courtes vers les foreuses (butte du cuivre a 133 m, quartz a 83 m)
  { nom: 'sud-ouest', pente: 0.12, W: [pt('corridor ouest (branche du sud-ouest)', { x: 130000, y: -231000 }, 'a'), pt('mer', { x: 118000, y: -220000 }, 'a'), pt('mer', { x: 106000, y: -198000 }, 'a'),
    pt('mer a l\'est du cuivre', { x: 105000, y: -173000 }, 'a'), pt('branche du cuivre', { x: 101000, y: -166000 }, 'b'), pt('basses terres a l\'est de la crete', { x: 101000, y: -149000 }, 'b'),
    pt('basses terres', { x: 98000, y: -144000 }, 'b'), pt('basses terres au sud de la crete', { x: 92000, y: -141000 }, 'b'), pt('branche du quartz N137 E62', { x: 62000, y: -142000 })], LIGNES: { a: 4, b: 3 } },
  { nom: 'cuivre N168 E95', W: [pt('branche du cuivre', { x: 101000, y: -166000 }, 'a'), pt('cuivre (est)', { x: 98000, y: -165000 }, 'a'), pt('cuivre N168 E95', N.N168E95)], LIGNES: { a: 1 } },
  { nom: 'quartz N137 E62', W: [pt('branche du quartz N137 E62', { x: 62000, y: -142000 }, 'a'), pt('quartz N137 E62', N.N137E62)], LIGNES: { a: 1 } },
  { nom: 'sud', W: [pt('tronc bout sud', TS, 'a'), pt('petrole N194 E148', N.N194E148, 'b'), pt('coke N192 E149', N.N192E149)], LIGNES: { a: 2, b: 1 } },
  // corridor ouest en rampe (12 % au plus) au lieu de paliers et de colonnes (01/12/2026, meme demande)
  // partie lointaine (au-dela de la plaine, montee a 88 m) a part : sa rampe ne souleve plus le troncon du site
  { nom: 'ouest', pente: 0.12, W: [pt('tronc (ouest)', TO, 'a'), pt('corridor ouest (branche du sud-ouest)', { x: 130000, y: -231000 }, 'a2'), pt('descente de la plaine', PL)], LIGNES: { a: 10, a2: 6 } },
  { nom: 'ouest lointain', pente: 0.12, W: [pt('descente de la plaine', PL, 'b'), pt('petrole N229 E44', N.N229E44, 'c'), pt('N177 O8', N.N177O8)], LIGNES: { b: 2, c: 2 } },
  // arrivees de la plaine (01/12/2026, « go » apres le sud-ouest), tracees par les fonds (fond-chemin, sud-relief.json,
  // ne-relief.json, so-relief.json), au plancher de 30 m, en rampe :
  //  - cote sud : caterium N129 E224 (-> B4) et cuivre N116 E168 (-> B3) le long de la cote sud jusqu'a la colonne 10 de
  //    sud-ouest-b ; couloir arrete a cote des gisements, branches courtes ;
  //  - plaine sud : du sud-ouest (colonne 7) droit au nord par la mer jusqu'a la descente de la plaine (tetes de B3 / B4) ;
  //  - quartz N296 E309 (-> B5 par le canyon, le tronc et la pile sud) : basses terres du nord-est, rampe jusqu'au canyon
  //    rejoint a sa hauteur (120 m) a l'est de sa colonne 17, dans l'axe
  { nom: 'cote sud', pente: 0.12, W: [pt('sud-ouest-b (colonne 10)', { x: 101000, y: -149000 }, 'a'), pt('cote sud', { x: 108000, y: -140000 }, 'a'), pt('cote sud', { x: 123000, y: -130000 }, 'a'),
    pt('cote sud', { x: 130000, y: -116000 }, 'a'), pt('cote sud', { x: 136000, y: -113000 }, 'a'), pt('branche du cuivre N116 E168', { x: 164000, y: -113000 }, 'b'), pt('cote sud', { x: 178000, y: -113000 }, 'b'),
    pt('cote sud', { x: 184000, y: -110000 }, 'b'), pt('cote sud', { x: 215000, y: -112000 }, 'b'), pt('cote sud', { x: 220000, y: -110000 }, 'b'), pt('branche du caterium N129 E224', { x: 226500, y: -122000 })], LIGNES: { a: 2, b: 1 } },
  { nom: 'cuivre N116 E168', W: [pt('branche du cuivre N116 E168', { x: 164000, y: -113000 }, 'a'), pt('cuivre N116 E168', N.N116E168)], LIGNES: { a: 1 } },
  { nom: 'caterium N129 E224', W: [pt('branche du caterium N129 E224', { x: 226500, y: -122000 }, 'a'), pt('caterium N129 E224', N.N129E224)], LIGNES: { a: 1 } },
  { nom: 'plaine sud', pente: 0.12, W: [pt('sud-ouest (colonne 7)', { x: 106000, y: -198000 }, 'a'), pt('mer', { x: 106000, y: -221000 }, 'a'), pt('descente de la plaine', PL)], LIGNES: { a: 2 } },
  { nom: 'quartz N296 E309', pente: 0.12, W: [pt('canyon (a l\'est de la colonne 17)', { x: 231000, y: -251500 }, 'a', { z: 12300 }), pt('basses terres du nord-est', { x: 238000, y: -251000 }, 'a'),
    pt('basses terres du nord-est', { x: 270000, y: -251000 }, 'a'), pt('basses terres du nord-est', { x: 291000, y: -260000 }, 'a'), pt('basses terres du nord-est', { x: 307000, y: -274000 }, 'a'),
    pt('basses terres du nord-est', { x: 311000, y: -282000 }, 'a'), pt('branche du quartz N296 E309', { x: 311000, y: -292000 })], LIGNES: { a: 1 } },
  { nom: 'quartz N296 E309 (foreuse)', W: [pt('branche du quartz N296 E309', { x: 311000, y: -292000 }, 'a'), pt('quartz N296 E309', N.N296E309)], LIGNES: { a: 1 } },
  { nom: 'tetes de la plaine', W: [pt('descente de la plaine', PL, 'a'), pt('tete de B2 (nord)', { x: PL.x, y: -270000 })], LIGNES: { a: 4 } },
];

couloirs({ nom: 'n192-couloirs', chemins, zMin: 30, pose: process.argv.includes('--pose') })
  .then(() => process.exit(0), (e) => { console.error('ECHEC', e.stack); process.exit(1); });
