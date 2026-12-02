// Intrants de la pile de carburant pour fusees du nord-est (fusee-ne.js), le long des couloirs du plan (plan-carte/
// couloirs-ne.js : colonne d'intrants sur la face est). Utilisateur, 22/11/2026 : « au sol sous la pile » (les 10 autres
// modules de l'amas), « go pour le soufre et le charbon ».
//  - soufre (gisement pur S153 E242, crete a 89 m, 820 pour la pile) et charbon (gisement S148 E240 sous la pile, 67 m,
//    200 pour la pile, tout pris ici : le plan en prenait 50 a S163 E210). Pas de descente pour remonter (utilisateur,
//    22/11/2026, sur la tour du lac 367) : chaque ligne monte a sa foreuse (fusionneurs empiles, ascenseurs entre
//    connecteurs empiles du meme cote) puis file en l'air, a plat :
//      soufre : a 186 m (hauteur de la tete de l'etage 1), vers l'est puis le nord, jusqu'au repartiteur de l'etage 1 ;
//      charbon : a 175 m (sous la pile, au-dessus des aiguilles), vers l'est, puis un ascenseur de 23 m jusqu'au
//      repartiteur de l'etage 1 ;
//    repartiteurs sur la face est (soufre x 246 700, charbon x 248 200) ; celui de l'etage 2 est accroche a la sortie est
//    de celui de l'etage 1 par un ascenseur de 48 m ; a chaque etage :
//      soufre : repartiteur -> « vers T » (y 143 900) -> tete des T, puis « vers N » (y 140 900) -> tete des N ;
//      charbon : repartiteur -> coin (y 141 100) -> relais (x 245 000) -> tete du N ;
//  - foreuses Mk3 a 250 % posees par foreuses.js (etat foreuses-fusee-ne), sortie imposee : soufre a l'est (@0), charbon a
//    l'ouest (@180 : 3 ascenseurs, le haut de la colonne sort a l'est) ;
//  - courant des foreuses : deux poteaux sous la pile depuis le poteau d'arrivee 1 de la pile.
// usage : node fusee-ne-intrants.js <phase> [--dry] ; phases : montees, lignes, courant, tout (soufre et charbon) ;
//   azote, azotePompes, azoteCourant ; petrolePompes, petrole, petroleRelais, petroleCourant (sud-ouest) ; eauExtraction,
//   eau, eauRelais, eauCourant (lac S109 E300 et petrole du champ nord) ; controle, verifie ; essais a blanc : azoteEssai,
//   petroleEssai, eauEssai (avec --dry).
// Etat : fusee-ne-intrants-state.json (non versionne).
'use strict';

const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC, DEBOUT, side } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'fusee-ne-intrants-state.json'), dry: DRY, nom: 'intrants NE' });
const { st, save, A } = P;
const TAG = 'module:carburant-ne';

// --- Pile (fusee-ne.js) : etages et tetes d'entree ---------------------------------------------------------------
const NIV = [0, 1].map((k) => ({ k, nom: 'e' + (k + 1), Z1: 18500 + 4900 * k }));
let PILE = null;
const pile = () => (PILE = PILE || require('./fusee-ne-state.json'));
const tete = (L, cle) => { const a = pile().actors[L.nom + ' ' + cle]; if (!a) throw new Error('pile : ' + L.nom + ' ' + cle + ' absent'); return a; };

// --- Colonnes de la face est : repartiteurs des etages (sol releve en jeu le 22/11 : 11 m en (246 700 ; 145 600), 9 m
// en (248 200 ; 143 900) ; aiguilles de 118 a 142 m a 6-15 m au sud et a l'est)
const COL = {
  soufre: { x: 246700, y: 145600, haut: (L) => L.Z1 + 100 - 100 * L.k },
  charbon: { x: 248200, y: 143900, haut: (L) => L.Z1 + 1300 - 100 * L.k, bas: 17500 },
};
const Y_VERS_T = 143900, Y_VERS_N = 140900;              // lignes des tetes de soufre des T et des N
const Y_COIN = 141100, X_RELAIS_C = 245000;              // charbon du N
// lignes en l'air : soufre a la hauteur de son repartiteur de l'etage 1, charbon a 175 m
const LIGNES = {
  soufre: { g: '71_UAID_40B076DF2F7923DB01_2085455593', z: COL.soufre.haut(NIV[0]), lifts: 2, xAngle: COL.soufre.x, yRelais: 149200 },
  charbon: { g: '573_UAID_40B076DF2F7983E001_1840982787', z: COL.charbon.bas, lifts: 3, xRelais: 242800, xAngle: 246000 },
};
const FOREUSES = path.join(__dirname, 'foreuses-fusee-ne-state.json');
// azote : pied de la colonne 13 m au sud du satellite 11 (cuvette a -2 m ; crete de 65-68 m au nord, en y 140 900),
// traverse a 175 m (jonctions de 45 a 53 m), colonne est en x 249 400, relais en x 245 500
const AZOTE = { pied: { x: 216400, y: 138200, z: 0 }, z: 17500, y: 140900, traverse: [221000, 226000, 231000, 236000, 241000, 245200], xEst: 249400, xRelais: 245500 };

// petrole des tetes est (780 m3/min, 390 par etage) : gisements purs 154 (S188 E182) et 155 (S191 E185), dans une grotte
// (sol de la grotte a -56 m, plafond de roche de -21 a 0 m : releve en jeu le 22/11/2026). Le jeu accepte jonctions et
// tuyaux dans la roche : chaque pompe monte par sa colonne droite sur l'axe du couloir so-champ (x 183 500), a travers le
// plafond. Ligne A (154 -> etage 1) a 175 m, ligne B (155 -> etage 2) 3 m au-dessus, le long des couloirs so-champ,
// so-crete, so-charbon (diagonale S2 -> S3) et so-pile (y 152 000) ; montees au coin sud-est de la pile : A en
// (242 200 ; 152 000) jusqu'a 207 m, B en (241 600 ; 152 000) jusqu'a 256 m, puis vers le nord jusqu'a la tete de
// petrole de son etage (Connection2, face sud). Plan up-ns1 : 670 d'ici, et 110 du champ nord (voir PETN) qui rejoignent
// la ligne B a sa montee.
const PET = {
  X: 183500, z: { A: 17500, B: 17800 },
  pompes: { A: { node: 'BP_ResourceNode154', cap: 270 }, B: { node: 'BP_ResourceNode155', cap: 90 } },   // sortie est / ouest
  relaisCol: [-3000, 1500, 5500, 9500, 13500],                                  // relais debout des colonnes du champ
  yChamp: [183920, 179440, 174960, 170480], yS1: 166000,                         // so-champ (x 183 500), coin S1
  xCrete: [187917, 192333, 196750, 201167, 205583], S2: { x: 210000, y: 166000 }, S3: { x: 223000, y: 152000 },
  xPile: [227800, 232600, 237400], yPile: 152000, fin: { A: 242200, B: 241600 }, yRelaisN: 148050,
  tete: { A: 0, B: 1 },                                                          // etage servi (NIV)
};

// Eau du lac S109 E300 (plan up-ns1, passe de l'eau a positions fixees passe-eau-up-ns1 : 2 059 m3/min pour l'amas,
// 4 tuyaux ; utilisateur, 22/11/2026 : « je te demande de respecter le plan »). Posees ici : la pile (600 par etage,
// entree des D « eau bas 240800 », Connection1, face est) et l'atelier d'acide (140). Extracteurs a 250 % sur les cases
// profondes du releve eau-capacite (x 303 000, y 105 000 .. 113 000 ; 115 000 refusee par le jeu, trop peu profonde),
// sortie a l'ouest (cap -90 : la
// sortie est a 4,6 m sur l'axe -Y local, relevee sur la tour du lac 367), colonne 7,8 m a l'ouest de chacun jusqu'au
// couloir ne-lac-est (axe x 299 700), puis couloirs ne-lac-milieu / ne-lac-ouest (y 117 500), tronc x 250 000 vers le sud ;
// lignes empilees : e1 175 m, e2 178 m, atelier 181 m, petrole nord 184 m. Rien d'autre au niveau des extracteurs.
//  - e1 et e2 : vers l'ouest en y 150 100 (sous le soufre, entre les lignes de petrole), montees en x 241 800 (190 m) et
//    243 000 (239 m), puis la tete ;
//  - atelier : par la colonne (x 247 500) et la traverse (y 140 900, au-dessus de l'azote) jusqu'en x 222 500 (bout libre).
const EAU = {
  W: 'FGWaterVolume54', ZW: -1667, xExt: 303000, xCol: 302220, xAxe: 299700, yL1: 117500,
  lignes: { e1: { z: 17500, ext: [107000, 109000], niv: 0 }, e2: { z: 17800, ext: [111000, 113000], niv: 1 }, atelier: { z: 18100, ext: [105000] } },
  relaisCol: [2500, 6500, 10500, 14500], relaisAxe: { e1: [113250], e2: [], atelier: [109250, 113250] },
  xCouloir: [294730, 289760, 284790, 279820, 274850, 269880, 264910, 259940, 254970], xT: 250000,
  yTronc: [122083, 126667, 131250, 135833, 140417], yTS: 145000,
  pile: { yRelais: 147550, y: 150100, xRelais: 245900, montee: { e1: 241800, e2: 243000 } },
  at: { xCS: 247500, yC0: 140900, xs: [245200, 241000, 236000, 231000, 226000], xFin: 222500 },
};
// Charbon du plan up-ns1 : 150 de S148 E240 (ligne posee, LIGNES.charbon) et 50 de S163 E210 (gisement normal : Mk3 a
// 250 %, 600, dont 550 aux cristaux temporels a venir). Foreuse sortie au sud, colonne a la foreuse (4 ascenseurs,
// 53 -> 171 m, le haut sort au sud), relais S2 du couloir, diagonale et so-pile 4 m sous la ligne de petrole A, angle en
// (249 000 ; 152 000), nord jusqu'en (249 000 ; 143 900), puis un ascenseur de 4 m (face a face) dans l'entree est (Input3) du
// fusionneur « charbon bas » (175 m) de la colonne du charbon.
const CH163 = { g: '573_UAID_40B076DF2F796FE101_1569477308', z: 17100, lifts: 4, xPile: [227800, 232600, 237400, 240500, 245000], xAngle: 249000, yRelais: 148000, yCoin: 143900 };
// Atelier d'acide nitrique (plan up-ns1c, 22/11/2026 : 140 d'acide pour les K des deux etages, 70 chacun). Intrants du plan :
// azote 560 = satellites 10 (300), 12 (185) et 6 (75, impur) du puits BP_FrackingCore2 ; eau 140 + 21,5 (lingots purs) par la
// ligne « eau atelier » (bout de la traverse) ; minerai 37,7 (plan : S146 E233 15, S147 E221 9,4, S148 E226 9,4, S140 E233
// 3,9 ; utilisateur : « pose en 1 pour l'instant, mais prevois le couloir » : une foreuse a S147 E221 pour les 37,7, relais du
// minerai dont l'entree est reste libre pour le couloir du fer des trois autres, dessine dans plan-carte/couloirs-ne.js).
// Meme montage que l'atelier de la tour du lac 367 (fusee-intrants.js), tourne de 180 deg (tetes K a l'est), raffineries de
// lingots purs (recette du plan) a la place des fonderies :
//  - 5 melangeurs a 93,3 % en colonne nord-sud (x 218 081, cap -90 : entrees a l'ouest, sortie a l'est), 189 m, y 143 500 + 1 900 j ;
//  - lignes a l'ouest (x 216 881) : plaques +1 (repartiteurs du sud au nord), azote +5, eau +9 ; acide a l'est (x 219 321, +5) ;
//  - acide : bout nord -> coin (219 321 ; 140 900) -> relais (222 900) -> tete K de l'etage 1 (194 m) ; du coin, montee en
//    (218 721 ; 140 900) jusqu'a 243 m -> relais -> tete K de l'etage 2 ;
//  - plaques : pile de 3 niveaux au sud (y 154 500 ; 189, 220, 251 m) : repartiteurs du minerai (x 221 481), raffinerie de
//    lingots purs (35,9 %), constructeur (77,8 %), fusionneurs des plaques (x 216 881, le bas sort au nord vers la ligne des
//    plaques) ; eau des raffineries par une colonne (220 781 ; 154 900) depuis le bout de la traverse (x 222 500, 181 m) ;
//  - minerai : foreuse S147 E221 (sous un surplomb : plafond de roche a 40-64 m), colonne de 4 ascenseurs jusqu'a 190 m, relais
//    (221 481 ; 151 000), pied de la colonne du minerai ;
//  - azote : extracteurs des 3 satellites, collecteur au sol en y 136 800 (au nord du puits, a l'ecart de la colonne d'azote
//    de la pile), colonne (215 300 ; 136 800) jusqu'a 194 m, vers le sud jusqu'au coin (215 300 ; 143 700), entree ouest de la
//    ligne d'azote des melangeurs.
const AT = {
  X: 218081, Y: (j) => 143500 + 1900 * j, Z: 18900, KJ: [0, 1, 2, 3, 4], XL: 216881, XA: 219321,
  coin: { x: 219321, y: 140900 }, montee: { x: 218721, y: 140900 }, relaisK: 222900,
  XR: 221481, XS: 219481, YS: 154700, XC: 217781, XM: 216881, YP: 154500,
  NIV: [0, 1, 2].map((k) => ({ k, nom: 'p' + (k + 1), z: 18900 + 3100 * k })),     // raffinerie : 30,2 m de haut (relevee en jeu)
  capR: (k) => (k % 2 === 0 ? 90 : -90), capM: (k) => (k % 2 === 0 ? -90 : 90),
  eauPile: { x: 220781, y: 154900, xMain: 222500, relais: [145567, 150233] },
  eauLigne: { riser: { x: 216881, y: 142300 }, relais: { x: 219690, y: 141600 } },
  fer: { g: '563_UAID_40B076DF2F79B8E101_1620414156', z: 19000, lifts: 4, relais: { x: 221481, y: 151000 } },
  azote: { sats: { 10: 212492, 6: 214660, 12: 218169 }, y: 136800, col: { x: 215300, y: 136800 }, coinY: 143700, relaisY: 140250 },
  clocks: { blender: 140 / 150, raffinerie: (70 / 3) / 65, constructeur: (140 / 3 / 3) / 20 },
};
// Petrole du champ nord (plan up-ns1 : 50 du satellite 47 et 60 du satellite 46 du puits BP_FrackingCore7, pour la pile) :
// pressuriseur a 250 % sur le coeur, extracteurs sur les deux satellites, collecteur au sol au pied de la colonne
// (264 910 ; 116 300 : le coeur et son pressuriseur sont sur le point PN du couloir), colonne jusqu'a 184 m, couloir ne-lac
// au-dessus de l'eau, tronc, montee en (250 000 ; 152 000) jusqu'a 217 m, puis vers l'ouest dans le relais de la montee B.
const PETN = {
  core: 'BP_FrackingCore7', sats: ['BP_FrackingSatellite47', 'BP_FrackingSatellite46'],
  col: { x: 264910, y: 116300 }, z: 18400, relaisCol: [4500, 9000, 13500], yRelais: 148500, monteeY: 152000, zHaut: 21700, xRelais: 245800,
};

// repartiteurs des etages 1 (cap -90 : entree au sud, sortie au nord) et 2 (cap 180, accroche par un ascenseur a la
// sortie est de celui de l'etage 1) ; charbon : fusionneur bas a 175 m (cap 90 : sortie au sud, sous l'entree du
// repartiteur de l'etage 1, entree laterale a l'ouest) et ascenseur jusqu'au repartiteur
async function colonne(nom, C) {
  const M1 = await P.build(nom + ' montee e1', REC.splitter, { x: C.x, y: C.y, z: C.haut(NIV[0]) }, -90);
  const M2 = await P.build(nom + ' montee e2', REC.splitter, { x: C.x, y: C.y, z: C.haut(NIV[1]) }, 180);
  await P.link(nom + ' montee e1 > e2', REC.lift, M1, 'Output' + side(-90, 'E'), M2, 'Input1', { snapTolerance: 400 });
  if (C.bas) {
    const B = await P.build(nom + ' bas', REC.merger, { x: C.x, y: C.y, z: C.bas }, 90);
    await P.link(nom + ' bas > montee e1', REC.lift, B, 'Output1', M1, 'Input1', { snapTolerance: 400 });
  }
  // sortie de chaque etage vers le nord : avant au cap -90 (etage 1), cote nord au cap 180 (etage 2)
  return { e1: [M1, 'Output1'], e2: [M2, 'Output' + side(180, 'N')] };
}
// colonne d'une foreuse : pied 3 m devant sa sortie (cap de la sortie), fusionneurs empiles a pas egaux jusqu'a z, caps
// alternes ; rend le fusionneur du haut
async function colonneForeuse(nom, foreuse, z, nLifts) {
  const o = (await call('connections', foreuse)).find((c) => /Output/.test(c.name));
  const n = { x: Math.round(o.normal.x), y: Math.round(o.normal.y) }, cap0 = Math.round((Math.atan2(n.y, n.x) * 180) / Math.PI);
  const c = { x: Math.round(o.location.x + 300 * n.x), y: Math.round(o.location.y + 300 * n.y) }, z0 = Math.round(o.location.z);
  const key = (i) => nom + ' foreuse colonne ' + i, capI = (i) => (i % 2 === 0 ? cap0 : ((cap0 + 360) % 360) - 180);
  for (let i = 0; i <= nLifts; i++) await P.build(key(i), REC.merger, { x: c.x, y: c.y, z: Math.round(z0 + (i * (z - z0)) / nLifts) }, capI(i));
  await P.link(nom + ' foreuse > colonne', REC.belt, foreuse, o.name, A(key(0)), 'Input1');
  for (let i = 1; i <= nLifts; i++) await P.link(key(i - 1) + ' > ' + i, REC.lift, A(key(i - 1)), 'Output1', A(key(i)), 'Input1', { snapTolerance: 400 });
  return { top: A(key(nLifts)), y: c.y, x: c.x, capHaut: capI(nLifts) };
}

const PHASES = {
  async montees() {
    const src = await require('./tracer').loadArea({ x0: 240000, y0: 138000, x1: 251000, y1: 150000 });
    try {
      etiquettes(TAG, 'circuit:soufre-pile-ne', 'role:montee');
      const S = await colonne('soufre', COL.soufre);
      for (const L of NIV) {
        const c = (s) => 'soufre ' + s + ' ' + L.nom, z = L.Z1 + 100;
        const VT = await P.build(c('vers T'), REC.splitter, { x: COL.soufre.x, y: Y_VERS_T, z }, -90);
        const VN = await P.build(c('vers N'), REC.splitter, { x: COL.soufre.x, y: Y_VERS_N, z }, -90);
        await P.link(c('montee > vers T'), REC.belt, S[L.nom][0], S[L.nom][1], VT, 'Input1');
        await P.link(c('vers T > tete'), REC.belt, VT, 'Output' + side(-90, 'W'), tete(L, 'soufre T 0'), 'Input1');
        await P.link(c('vers T > vers N'), REC.belt, VT, 'Output1', VN, 'Input1');
        await P.link(c('vers N > tete'), REC.belt, VN, 'Output' + side(-90, 'W'), tete(L, 'soufre N 0'), 'Input1');
      }
      etiquettes(TAG, 'circuit:charbon-pile-ne', 'role:montee');
      const C = await colonne('charbon', COL.charbon);
      for (const L of NIV) {
        const c = (s) => 'charbon ' + s + ' ' + L.nom, z = L.Z1 + 1300;
        const CO = await P.build(c('coin'), REC.merger, { x: COL.charbon.x, y: Y_COIN, z }, 180);
        const RE = await P.build(c('relais'), REC.merger, { x: X_RELAIS_C, y: Y_COIN, z }, 180);
        await P.link(c('montee > coin'), REC.belt, C[L.nom][0], C[L.nom][1], CO, 'Input' + side(180, 'S'));
        await P.link(c('coin > relais'), REC.belt, CO, 'Output1', RE, 'Input1');
        await P.link(c('relais > tete'), REC.belt, RE, 'Output1', tete(L, 'charbon N 0'), 'Input1');
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  // lignes des foreuses (posees par foreuses.js, etat foreuses-fusee-ne) : colonne a la foreuse, puis en l'air
  async lignes() {
    const F = require(FOREUSES), fo = (g) => F[g] && F[g].foreuse;
    const src = await require('./tracer').loadArea({ x0: 236000, y0: 141000, x1: 250000, y1: 156000 });
    try {
      // soufre : colonne (2 ascenseurs) -> est -> angle (cap -90, entree ouest) -> relais -> repartiteur de l'etage 1
      etiquettes(TAG, 'circuit:soufre-pile-ne', 'role:ligne');
      const LS = LIGNES.soufre;
      if (fo(LS.g)) {
        const R = await colonneForeuse('soufre', fo(LS.g), LS.z, LS.lifts);
        if (((R.capHaut % 360) + 360) % 360 !== 0) throw new Error('soufre : le haut de la colonne ne sort pas a l\'est (cap ' + R.capHaut + ')');
        const AN = await P.build('soufre angle', REC.merger, { x: LS.xAngle, y: R.y, z: LS.z }, -90);
        const RE = await P.build('soufre relais', REC.merger, { x: LS.xAngle, y: LS.yRelais, z: LS.z }, -90);
        await P.link('soufre colonne > angle', REC.belt, R.top, 'Output1', AN, 'Input' + side(-90, 'W'));
        await P.link('soufre angle > relais', REC.belt, AN, 'Output1', RE, 'Input1');
        await P.link('soufre relais > montee', REC.belt, RE, 'Output1', A('soufre montee e1'), 'Input1');
      } else console.log('soufre : foreuse absente (node foreuses.js ' + LS.g + '@0 --nom fusee-ne)');
      // charbon : colonne (3 ascenseurs) -> est -> relais -> angle (cap -90, entree ouest) -> coin bas (cap 0, entree sud)
      // -> fusionneur bas de la colonne (entree ouest)
      etiquettes(TAG, 'circuit:charbon-pile-ne', 'role:ligne');
      const LC = LIGNES.charbon;
      if (fo(LC.g)) {
        const R = await colonneForeuse('charbon', fo(LC.g), LC.z, LC.lifts);
        if (((R.capHaut % 360) + 360) % 360 !== 0) throw new Error('charbon : le haut de la colonne ne sort pas a l\'est (cap ' + R.capHaut + ')');
        const R1 = await P.build('charbon relais bas', REC.merger, { x: LC.xRelais, y: R.y, z: LC.z }, 0);
        const AN = await P.build('charbon angle', REC.merger, { x: LC.xAngle, y: R.y, z: LC.z }, -90);
        const CB = await P.build('charbon coin bas', REC.merger, { x: LC.xAngle, y: COL.charbon.y, z: LC.z }, 0);
        await P.link('charbon colonne > relais', REC.belt, R.top, 'Output1', R1, 'Input1');
        await P.link('charbon relais > angle', REC.belt, R1, 'Output1', AN, 'Input' + side(-90, 'W'));
        await P.link('charbon angle > coin bas', REC.belt, AN, 'Output1', CB, 'Input' + side(0, 'S'));
        await P.link('charbon coin bas > bas', REC.belt, CB, 'Output1', A('charbon bas'), 'Input' + side(90, 'W'));
      } else console.log('charbon : foreuse absente (node foreuses.js ' + LC.g + '@180 --nom fusee-ne)');
    } finally { await call('streamingSourceRemove', src); }
  },
  // Azote des tetes est (300 m3/min, 150 par etage) : pressuriseur a 250 % sur BP_FrackingCore2, extracteur sur le
  // satellite pur 11 (300), colonne au sud du satellite (jonctions debout, pompes Mk2) jusqu'a 175 m, traverse en l'air
  // sous la pile (y 140 900, au-dessus des aiguilles), pied a l'est (x 249 400), prises debout aux etages 1 et 2 -> relais
  // (x 245 500) -> tete d'azote des N (Connection1, x 243 400). Les satellites purs 12 et 10 restent a l'atelier d'acide.
  async azote() {
    const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
    const CORE = PRE + 'BP_FrackingCore2', SAT = PRE + 'BP_FrackingSatellite11', AZ = AZOTE;
    const src = await require('./tracer').loadArea({ x0: 213000, y0: 134000, x1: 251000, y1: 143000 });
    try {
      etiquettes(TAG, 'circuit:azote-pile-ne', 'role:pressuriseur');
      if (!st.actors['azote pressuriseur']) {
        const c = (await call('pose', CORE)).location;
        const r = await call('buildAim', 'Recipe_FrackingSmasher_C', { x: c.x, y: c.y, z: c.z + 1500 }, c, { dryRun: DRY, onActor: CORE, ignore: ['FGCDInvalidFloor'] });
        P.report('azote pressuriseur', r);
        if (DRY && r.hologram) P.PLAN['azote pressuriseur'] = { recipe: 'Recipe_FrackingSmasher_C', at: r.hologram.location, yaw: r.hologram.rotation.yaw, blocking: r.blocking || [] };
        if (r.built) { st.actors['azote pressuriseur'] = r.actor; save(); }
      }
      etiquettes(TAG, 'circuit:azote-pile-ne', 'role:extracteur');
      if (!st.actors['azote extracteur 11']) {
        const at = (await call('pose', SAT)).location, yaw = Math.round((Math.atan2(AZ.pied.y - at.y, AZ.pied.x - at.x) * 180) / Math.PI);
        const r = await call('buildAim', 'Recipe_FrackingExtractor_C', { x: at.x, y: at.y, z: at.z + 1500 }, at, { dryRun: DRY, onActor: SAT, scrollRotation: yaw });
        P.report('azote extracteur 11', r);
        if (DRY && r.hologram) P.PLAN['azote extracteur 11'] = { recipe: 'Recipe_FrackingExtractor_C', at: r.hologram.location, yaw: r.hologram.rotation.yaw, blocking: r.blocking || [] };
        if (r.built) { st.actors['azote extracteur 11'] = r.actor; save(); }
      }
      if (!DRY) { await cadence250('azote pressuriseur'); await cadence250('azote extracteur 11'); }
      etiquettes(TAG, 'circuit:azote-pile-ne', 'role:ligne');
      const PD = await P.debout('azote pied', AZ.pied, 'NS');
      const HT = await P.debout('azote haut', { x: AZ.pied.x, y: AZ.pied.y, z: AZ.z }, 'EO');
      await P.link('azote extracteur > pied', REC.pipe, A('azote extracteur 11'), 'FGPipeConnectionFactory', PD, 'Connection1');
      // relais debout tous les 45 m au plus (tuyaux de 56 m au plus)
      const nR = Math.ceil((AZ.z - AZ.pied.z) / 4500), RS = [];
      for (let i = 1; i < nR; i++) RS.push(await P.debout('azote colonne relais ' + i, { x: AZ.pied.x, y: AZ.pied.y, z: Math.round(AZ.pied.z + (i * (AZ.z - AZ.pied.z)) / nR) }, 'NS'));
      const col = [PD].concat(RS, [HT]);
      for (let i = 1; i < col.length; i++) await P.link('azote colonne ' + (i - 1) + ' > ' + i, REC.pipe, col[i - 1], 'Connection2', col[i], 'Connection3');
      const J = await P.junctionLine('azote traverse', AZ.traverse, AZ.y, AZ.z);
      await P.link('azote haut > traverse', REC.pipe, HT, 'Connection1', J(Math.min(...AZ.traverse)), 'Connection0');
      const PE = await P.debout('azote est', { x: AZ.xEst, y: AZ.y, z: AZ.z }, 'EO');
      await P.link('azote traverse > est', REC.pipe, J(Math.max(...AZ.traverse)), 'Connection1', PE, 'Connection0');
      let prev = PE;
      for (const L of NIV) {
        const PR = await P.debout('azote prise ' + L.nom, { x: AZ.xEst, y: AZ.y, z: L.Z1 + 500 }, 'EO');
        await P.link('azote colonne est > ' + L.nom, REC.pipe, prev, 'Connection2', PR, 'Connection3');
        const R = await P.build('azote relais ' + L.nom, REC.junction, { x: AZ.xRelais, y: AZ.y, z: L.Z1 + 500 }, 0);
        await P.link('azote prise > relais ' + L.nom, REC.pipe, PR, 'Connection0', R, 'Connection1');
        await P.link('azote relais > tete ' + L.nom, REC.pipe, R, 'Connection0', tete(L, 'azote N 243400'), 'Connection1');
        prev = PR;
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  async azotePompes() {
    etiquettes(TAG, 'circuit:azote-pile-ne', 'role:pompe');
    const AZ = AZOTE, z0 = (await call('pose', A('azote pied'))).location.z;
    await P.pompesColonne('azote colonne', AZ.pied, z0, z0 + 1000, AZ.z);
    await P.pompesColonne('azote colonne est', { x: AZ.xEst, y: AZ.y }, AZ.z, AZ.z + 1500, NIV[1].Z1 + 500);
  },
  // courant de l'azote : chaine de poteaux depuis le poteau L3w de l'etage 1 de la pile jusqu'au pied du puits (P1 a P4,
  // cables de 60 m au plus), pressuriseur et extracteur a P4 ; pompes au poteau le plus proche avec une place (P2..P4 a
  // l'ouest, poteaux F de la pile a l'est)
  async azoteCourant() {
    etiquettes(TAG, 'circuit:azote-pile-ne', 'role:courant');
    const POS = { 'poteau azote P1': { x: 222500, y: 140000, z: 16000 }, 'poteau azote P2': { x: 217500, y: 138800, z: 13000 },
      'poteau azote P3': { x: 217500, y: 138800, z: 7000 }, 'poteau azote P4': { x: 217500, y: 137000, z: 1500 } };
    for (const [k, at] of Object.entries(POS)) await P.build(k, REC.pole, at, 0);
    const p = (n) => A('poteau azote ' + n), PL = pile().actors;
    const plan = [[p('P1'), PL['poteau e1 L3w']], [p('P2'), p('P1')], [p('P3'), p('P2')], [p('P4'), p('P3')], [p('P4'), A('azote pressuriseur')]];   // l'extracteur est alimente par le pressuriseur
    const cand = { P2: POS['poteau azote P2'], P3: POS['poteau azote P3'], P4: POS['poteau azote P4'] };
    const count = {};
    for (const [a, b] of plan) { count[a] = (count[a] || 0) + 1; if (/PowerPole/.test(String(b))) count[b] = (count[b] || 0) + 1; }
    const nb = async (act) => (count[act] == null ? (count[act] = P.isPlan(act) ? 0 : (await call('power', act)).wires) : count[act]);
    if (!DRY) {
      const F = ['e1 F', 'e2 F'].map((k) => ({ a: PL['poteau ' + k] }));
      for (const f of F) f.at = (await call('pose', f.a)).location;
      for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^azote colonne.* pompe \d+$/.test(k))) {
        const l = (await call('pose', act)).location, cs = [];
        for (const [n, at] of Object.entries(cand)) cs.push({ a: p(n), d: Math.hypot(at.x - l.x, at.y - l.y, at.z - l.z) });
        for (const f of F) cs.push({ a: f.a, d: Math.hypot(f.at.x - l.x, f.at.y - l.y, f.at.z - l.z) });
        const ok = [];
        for (const c of cs.filter((q) => q.d < 6500).sort((u, v) => u.d - v.d)) if ((await nb(c.a)) < 10) { ok.push(c); break; }
        if (!ok.length) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
        plan.push([ok[0].a, act]); count[ok[0].a]++;
      }
    }
    await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  // courant des foreuses (posees par foreuses.js, etat foreuses-fusee-ne) : poteau F1 relie au poteau d'arrivee 1 de la
  // pile (48 m), F2 entre les deux gisements (26 et 25 m des foreuses)
  async courant() {
    etiquettes(TAG, 'role:courant');
    const POS = { 'poteau foreuses 1': { x: 237000, y: 151500, z: 9600 }, 'poteau foreuses 2': { x: 241000, y: 150500, z: 8200 } };
    for (const [k, at] of Object.entries(POS)) await P.build(k, REC.pole, at, 0);
    const F = require(FOREUSES), fo = Object.values(F).map((v) => v && v.foreuse).filter(Boolean);
    if (fo.length < 2 && !DRY) throw new Error('foreuses absentes de ' + path.basename(FOREUSES));
    const plan = [[A('poteau foreuses 1'), pile().actors['poteau arrivee 1']], [A('poteau foreuses 2'), A('poteau foreuses 1')]].concat(fo.map((f) => [A('poteau foreuses 2'), f]));
    await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  // pompes a petrole a 250 % sur les gisements 154 et 155 (sorties vers l'axe du couloir)
  async petrolePompes() {
    const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
    const src = await require('./tracer').loadArea({ x0: 180000, y0: 186000, x1: 187000, y1: 193000 });
    try {
      etiquettes(TAG, 'circuit:petrole-pile-ne', 'role:pompe-petrole');
      for (const [l, p] of Object.entries(PET.pompes)) {
        const key = 'petrole pompe ' + l;
        if (!st.actors[key]) {
          const node = PRE + p.node, at = (await call('pose', node)).location;
          const r = await call('buildAim', 'Recipe_OilPump_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { dryRun: DRY, onActor: node, scrollRotation: p.cap });
          P.report(key, r);
          if (r.built) { st.actors[key] = r.actor; save(); }
        }
        await cadence250(key);
        if (!DRY) {
          const o = (await call('connections', st.actors[key])).find((c) => /Pipe/.test(c.name));
          console.log(key.padEnd(40), 'sortie', o.name, JSON.stringify(o.location).replace(/\.\d+/g, ''), 'vers', JSON.stringify(o.normal).replace(/(\.\d\d)\d+/g, '$1'));
        }
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  // lignes A et B : colonnes du champ, couloirs, montees de la pile, tetes
  async petrole() {
    const src = await require('./tracer').loadArea({ x0: 180000, y0: 144000, x1: 245000, y1: 193000 });
    try {
      for (const l of ['A', 'B']) {
        const z = PET.z[l], L = NIV[PET.tete[l]], pre = 'petrole ' + l + ' ';
        etiquettes(TAG, 'circuit:petrole-pile-ne', 'role:colonne');
        const pompe = A('petrole pompe ' + l);
        if (!pompe) throw new Error('petrole pompe ' + l + ' absente (phase petrolePompes)');
        const o = (await call('connections', pompe)).find((c) => /Pipe/.test(c.name));
        const y = Math.round(o.location.y), z0 = Math.round(o.location.z), est = o.normal.x > 0;
        if (Math.abs(o.location.x - PET.X) < 300 || (o.location.x < PET.X) !== est) throw new Error(pre + ': sortie en ' + Math.round(o.location.x) + ', axe ' + PET.X);
        const pied = await P.debout(pre + 'pied', { x: PET.X, y, z: z0 }, 'EO');
        await P.link(pre + 'pompe > pied', REC.pipe, pompe, o.name, pied, est ? DEBOUT.EO.O : DEBOUT.EO.E);
        const col = [pied];
        for (const zr of PET.relaisCol) col.push(await P.debout(pre + 'colonne ' + zr / 100, { x: PET.X, y, z: zr }, 'EO'));
        col.push(await P.debout(pre + 'haut', { x: PET.X, y, z }, 'NS'));
        for (let i = 1; i < col.length; i++) await P.link(pre + 'colonne ' + i, REC.pipe, col[i - 1], DEBOUT.EO.H, col[i], col[i] === col[col.length - 1] ? DEBOUT.NS.B : DEBOUT.EO.B);
        // couloir : so-champ vers le nord (sud -> nord), coin S1, so-crete vers l'est, S2, diagonale, S3, so-pile vers l'est
        etiquettes(TAG, 'circuit:petrole-pile-ne', 'role:couloir');
        const ys = (l === 'B' ? [Math.round((await call('connections', A('petrole pompe A'))).find((c) => /Pipe/.test(c.name)).location.y)] : []).concat(PET.yChamp);
        let prev = [col[col.length - 1], DEBOUT.NS.N];
        for (const yy of ys) {
          const J = await P.build(pre + 'champ ' + yy, REC.junction, { x: PET.X, y: yy, z }, 0);
          await P.link(pre + 'champ > ' + yy, REC.pipe, prev[0], prev[1], J, 'Connection2');
          prev = [J, 'Connection3'];
        }
        const S1 = await P.build(pre + 'S1', REC.junction, { x: PET.X, y: PET.yS1, z }, 0);
        await P.link(pre + 'champ > S1', REC.pipe, prev[0], prev[1], S1, 'Connection2');
        prev = [S1, 'Connection1'];
        for (const xx of PET.xCrete.concat([PET.S2.x])) {
          const J = await P.build(pre + 'crete ' + xx, REC.junction, { x: xx, y: PET.yS1, z }, 0);
          await P.link(pre + 'crete > ' + xx, REC.pipe, prev[0], prev[1], J, 'Connection0');
          prev = [J, 'Connection1'];
        }
        const capD = Math.round((Math.atan2(PET.S3.y - PET.S2.y, PET.S3.x - PET.S2.x) * 180) / Math.PI);
        for (const t of [0.25, 0.5, 0.75]) {
          const J = await P.build(pre + 'diagonale ' + t, REC.junction, { x: Math.round(PET.S2.x + t * (PET.S3.x - PET.S2.x)), y: Math.round(PET.S2.y + t * (PET.S3.y - PET.S2.y)), z }, capD);
          await P.link(pre + 'diagonale > ' + t, REC.pipe, prev[0], prev[1], J, 'Connection0');
          prev = [J, 'Connection1'];
        }
        for (const xx of [PET.S3.x].concat(PET.xPile)) {
          const J = await P.build(pre + 'pile ' + xx, REC.junction, { x: xx, y: PET.yPile, z }, 0);
          await P.link(pre + 'pile > ' + xx, REC.pipe, prev[0], prev[1], J, 'Connection0');
          prev = [J, 'Connection1'];
        }
        // montee au coin sud-est de la pile, puis vers le nord jusqu'a la tete de l'etage
        etiquettes(TAG, 'circuit:petrole-pile-ne', 'role:montee');
        const xf = PET.fin[l], zt = L.Z1 + 2200;            // tetes de petrole a Z1 + 22 m (207 m, 256 m)
        const MB = await P.debout(pre + 'montee bas', { x: xf, y: PET.yPile, z }, 'EO');
        await P.link(pre + 'pile > montee', REC.pipe, prev[0], prev[1], MB, DEBOUT.EO.O);
        const MH = await P.debout(pre + 'montee haut', { x: xf, y: PET.yPile, z: zt }, xf === 242200 ? 'NS' : 'EO');
        // relais debout tous les 45 m au plus (montee B : 78 m)
        const nM = Math.ceil((zt - z) / 4500), mon = [MB];
        for (let i = 1; i < nM; i++) mon.push(await P.debout(pre + 'montee relais ' + i, { x: xf, y: PET.yPile, z: Math.round(z + (i * (zt - z)) / nM) }, 'EO'));
        mon.push(MH);
        for (let i = 1; i < mon.length; i++) await P.link(pre + 'montee' + (nM > 1 ? ' ' + i : ''), REC.pipe, mon[i - 1], DEBOUT.EO.H, mon[i], DEBOUT.EO.B);
        prev = [MH, xf === 242200 ? DEBOUT.NS.N : DEBOUT.EO.E];
        if (xf !== 242200) {
          const C = await P.build(pre + 'coin', REC.junction, { x: 242200, y: PET.yPile, z: zt }, 0);
          await P.link(pre + 'montee > coin', REC.pipe, prev[0], prev[1], C, 'Connection0');
          prev = [C, 'Connection3'];
        }
        const R = await P.build(pre + 'relais nord', REC.junction, { x: 242200, y: PET.yRelaisN, z: zt }, 0);
        await P.link(pre + '> relais nord', REC.pipe, prev[0], prev[1], R, 'Connection2');
        await P.link(pre + 'relais nord > tete', REC.pipe, R, 'Connection3', tete(L, 'petrole 242200'), 'Connection2');
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  // pompes Mk2 : colonnes du champ (A jusqu'a sa tete, 207 m ; B jusqu'a 178 m), puis montee B de la pile
  async petroleRelais() {
    etiquettes(TAG, 'circuit:petrole-pile-ne', 'role:pompe');
    const src = await require('./tracer').loadArea({ x0: 180000, y0: 186000, x1: 187000, y1: 193000 });
    try {
      for (const l of ['A', 'B']) {
        const pied = (await call('pose', A('petrole ' + l + ' pied'))).location, zt = NIV[PET.tete[l]].Z1 + 2200;
        await P.pompesColonne('petrole ' + l + ' colonne', { x: PET.X, y: pied.y }, pied.z, pied.z + 1000, l === 'A' ? zt : PET.z[l]);
      }
    } finally { await call('streamingSourceRemove', src); }
    if (DRY) return;
    const zB = Math.max(...Object.entries(st.pompesZ).filter(([k]) => /^petrole B colonne pompe/.test(k)).map(([, v]) => v));
    await P.pompesColonne('petrole B montee', { x: PET.fin.B, y: PET.yPile }, PET.z.B, zB + 5000, NIV[PET.tete.B].Z1 + 2200);
  },
  // courant : chaine de poteaux depuis le Mk1 2147403955 (101 m, reseau principal) jusque dans la grotte (Pc), a 8 m a
  // l'ouest de l'axe des colonnes ; pompes a petrole a Pc ; montee B de la pile : deux poteaux depuis « g1 G 0 0 » de la pile
  async petroleCourant() {
    etiquettes(TAG, 'circuit:petrole-pile-ne', 'role:courant');
    const MK1 = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2147403955';
    const X = 182700, Y = 189750;
    const POS = { P0: { x: 186000, y: 188000, z: 9000 }, P2: { x: X, y: Y, z: 6500 }, P1: { x: X, y: Y, z: 1000 }, Pc: { x: X, y: Y, z: -4500 },
      P3: { x: X, y: Y, z: 12000 }, P4: { x: X, y: Y, z: 17000 }, pile: { x: 241000, y: 151400, z: 25000 },
      'pile bas': { x: 241000, y: 151400, z: 19500 } };
    const src = await require('./tracer').loadArea({ x0: 180000, y0: 186000, x1: 189000, y1: 193000 });
    try {
      for (const [k, at] of Object.entries(POS)) await P.build('poteau petrole ' + k, REC.pole, at, 0);
      const p = (n) => A('poteau petrole ' + n);
      const plan = [[p('P0'), MK1], [p('P2'), p('P0')], [p('P1'), p('P2')], [p('Pc'), p('P1')], [p('P3'), p('P2')], [p('P4'), p('P3')],
        [p('Pc'), A('petrole pompe A')], [p('Pc'), A('petrole pompe B')], [p('pile'), pile().actors['poteau g1 G 0 0']], [p('pile bas'), p('pile')]];
      const count = {};
      for (const [a, b] of plan) { count[a] = (count[a] || 0) + 1; if (/PowerPole/.test(String(b))) count[b] = (count[b] || 0) + 1; }
      const nb = async (act) => (count[act] == null ? (count[act] = P.isPlan(act) ? 0 : (await call('power', act)).wires) : count[act]);
      if (!DRY) {
        const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
        for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^petrole [AB] (colonne|montee) pompe \d+$/.test(k))) {
          const l = (await call('pose', act)).location;
          const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
          const ok = [];
          for (const c of cs) if ((await nb(c.a)) < 10) { ok.push(c); break; }
          if (!ok.length) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
          plan.push([ok[0].a, act]); count[ok[0].a]++;
        }
      }
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  async petroleEssai() { await PHASES.petrole(); if (DRY) await P.controle(); },

  // --- Eau du lac S109 E300 et petrole du champ nord (plan up-ns1) --------------------------------------------------
  // extraction (250 %) : extracteurs d'eau ; pressuriseur du puits (cable direct au Mk2 2145246520, 57 m : les satellites
  // ne s'activent qu'une fois le pressuriseur alimente), puis extracteurs des satellites 47 et 46
  async eauExtraction() {
    const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
    const src = await require('./tracer').loadArea({ x0: 262000, y0: 104000, x1: 306000, y1: 118000 });
    try {
      etiquettes(TAG, 'circuit:eau-pile-ne', 'role:extracteur');
      for (const L of Object.values(EAU.lignes)) for (const y of L.ext) {
        const key = 'eau extracteur ' + y;
        if (!st.actors[key]) {
          const r = await call('buildAim', 'Recipe_WaterPump_C', { x: EAU.xExt, y, z: EAU.ZW + 1000 }, { x: EAU.xExt, y, z: EAU.ZW - 85 }, { dryRun: DRY, onActor: PRE + EAU.W, scrollRotation: 270 });
          P.report(key, r);
          if (r.built) { st.actors[key] = r.actor; save(); }
        }
        await cadence250(key);
      }
      etiquettes(TAG, 'circuit:petrole-nord-ne', 'role:pressuriseur');
      const CORE = PRE + PETN.core;
      if (!st.actors['petrole nord pressuriseur']) {
        const c = (await call('pose', CORE)).location;
        const r = await call('buildAim', 'Recipe_FrackingSmasher_C', { x: c.x, y: c.y, z: c.z + 1500 }, c, { dryRun: DRY, onActor: CORE, ignore: ['FGCDInvalidFloor'] });
        P.report('petrole nord pressuriseur', r);
        if (r.built) { st.actors['petrole nord pressuriseur'] = r.actor; save(); }
      }
      if (DRY) return;
      await cadence250('petrole nord pressuriseur');
      await P.cables([[PRE + 'Build_PowerPoleMk2_C_2145246520', st.actors['petrole nord pressuriseur']]], (x) => short(x));
      etiquettes(TAG, 'circuit:petrole-nord-ne', 'role:extracteur');
      const coll = { x: PETN.col.x - 310, y: 114000 };
      for (const s of PETN.sats) {
        const key = 'petrole nord extracteur ' + s.replace('BP_FrackingSatellite', '');
        if (!st.actors[key]) {
          const at = (await call('pose', PRE + s)).location, yaw = Math.round((Math.atan2(coll.y - at.y, coll.x - at.x) * 180) / Math.PI);
          const r = await call('buildAim', 'Recipe_FrackingExtractor_C', { x: at.x, y: at.y, z: at.z + 1500 }, at, { onActor: PRE + s, scrollRotation: yaw });
          P.report(key, r);
          if (r.built) { st.actors[key] = r.actor; save(); }
        }
        await cadence250(key);
        const o = (await call('connections', st.actors[key])).find((c) => /Pipe/.test(c.name));
        console.log(key.padEnd(40), 'sortie', JSON.stringify(o.location).replace(/\.\d+/g, ''), 'vers', JSON.stringify(o.normal).replace(/(\.\d\d)\d+/g, '$1'));
      }
    } finally { await call('streamingSourceRemove', src); }
  },
  async eau() {
    const src = await require('./tracer').loadArea({ x0: 240000, y0: 104000, x1: 306000, y1: 153000 });
    const line = async (pre, pts, z) => {       // chaine de jonctions a plat : [[cle, x, y, faceEntree, faceSortie], ...]
      let prev = null;
      for (const [k, x, y, fin, fout] of pts) {
        const J = await P.build(pre + k, REC.junction, { x, y, z }, 0);
        if (prev) await P.link(pre + '> ' + k, REC.pipe, prev[0], prev[1], J, fin);
        prev = [J, fout];
      }
      return prev;
    };
    const N = 'Connection3', S = 'Connection2', E = 'Connection1', W = 'Connection0';
    const couloir = (pre, xs) => xs.map((x) => ['couloir ' + x, x, EAU.yL1, E, W]);
    const tronc = (pre) => EAU.yTronc.map((y) => ['tronc ' + y, EAU.xT, y, N, S]);
    try {
      for (const [l, L] of Object.entries(EAU.lignes)) {
        const pre = 'eau ' + l + ' ', z = L.z;
        etiquettes(TAG, 'circuit:eau-pile-ne', 'role:colonne');
        for (const y of L.ext) {
          const ex = st.actors['eau extracteur ' + y];
          if (!ex) throw new Error('eau extracteur ' + y + ' absent (phase eauExtraction)');
          const o = (await call('connections', ex)).find((c) => /Pipe/.test(c.name));
          if (o.normal.x > -0.9) throw new Error('eau extracteur ' + y + ' : sortie vers ' + JSON.stringify(o.normal));
          const col = [await P.debout(pre + 'pied ' + y, { x: EAU.xCol, y, z: Math.round(o.location.z) }, 'EO')];
          await P.link(pre + 'extracteur > pied ' + y, REC.pipe, ex, o.name, col[0], DEBOUT.EO.E);
          for (const zr of EAU.relaisCol) col.push(await P.debout(pre + 'colonne ' + y + ' ' + zr / 100, { x: EAU.xCol, y, z: zr }, 'EO'));
          col.push(await P.debout(pre + 'haut ' + y, { x: EAU.xCol, y, z }, 'EO'));
          for (let i = 1; i < col.length; i++) await P.link(pre + 'colonne ' + y + ' ' + i, REC.pipe, col[i - 1], DEBOUT.EO.H, col[i], DEBOUT.EO.B);
        }
        etiquettes(TAG, 'circuit:eau-pile-ne', 'role:couloir');
        const pts = L.ext.map((y) => ['prise ' + y, EAU.xAxe, y, N, S]).concat(EAU.relaisAxe[l].map((y) => ['axe ' + y, EAU.xAxe, y, N, S]),
          [['L1', EAU.xAxe, EAU.yL1, N, W]], couloir(pre, EAU.xCouloir), [['T1', EAU.xT, EAU.yL1, E, S]], tronc(pre),
          l === 'atelier' ? [['TS', EAU.xT, EAU.yTS, N, W], ['CS', EAU.at.xCS, EAU.yTS, E, N], ['C0', EAU.at.xCS, EAU.at.yC0, S, W]].concat(EAU.at.xs.map((x) => ['traverse ' + x, x, EAU.at.yC0, E, W]), [['traverse fin', EAU.at.xFin, EAU.at.yC0, E, W]])
            : [['TS', EAU.xT, EAU.yTS, N, S], ['pile ' + EAU.pile.yRelais, EAU.xT, EAU.pile.yRelais, N, S], ['coin', EAU.xT, EAU.pile.y, N, W], ['pile ' + EAU.pile.xRelais, EAU.pile.xRelais, EAU.pile.y, E, W]]);
        const prev = await line(pre, pts, z);
        for (const y of L.ext) await P.link(pre + 'haut ' + y + ' > prise', REC.pipe, A(pre + 'haut ' + y), DEBOUT.EO.O, A(pre + 'prise ' + y), E);
        if (l === 'atelier') continue;
        // montee a la tete d'eau de l'etage (entree des D, face est)
        etiquettes(TAG, 'circuit:eau-pile-ne', 'role:montee');
        const xm = EAU.pile.montee[l], Lv = NIV[L.niv], zt = Lv.Z1 + 500;
        const nM = Math.ceil((zt - z) / 4500), mon = [await P.debout(pre + 'montee bas', { x: xm, y: EAU.pile.y, z }, 'EO')];
        await P.link(pre + '> montee', REC.pipe, prev[0], prev[1], mon[0], DEBOUT.EO.E);
        for (let i = 1; i < nM; i++) mon.push(await P.debout(pre + 'montee relais ' + i, { x: xm, y: EAU.pile.y, z: Math.round(z + (i * (zt - z)) / nM) }, 'EO'));
        mon.push(await P.debout(pre + 'montee haut', { x: xm, y: EAU.pile.y, z: zt }, 'EO'));
        for (let i = 1; i < mon.length; i++) await P.link(pre + 'montee ' + i, REC.pipe, mon[i - 1], DEBOUT.EO.H, mon[i], DEBOUT.EO.B);
        await P.link(pre + 'montee > tete', REC.pipe, mon[mon.length - 1], DEBOUT.EO.O, tete(Lv, 'eau bas 240800'), 'Connection1');
      }
      // petrole nord : collecteur au sol, colonne, couloir a 184 m, montee, relais de la montee B
      etiquettes(TAG, 'circuit:petrole-nord-ne', 'role:colonne');
      const pre = 'petrole nord ', ex = PETN.sats.map((s) => st.actors['petrole nord extracteur ' + s.replace('BP_FrackingSatellite', '')]);
      if (ex.some((a) => !a)) throw new Error('petrole nord : extracteurs absents (phase eauExtraction)');
      const os = [];
      for (const a of ex) os.push((await call('connections', a)).find((c) => /Pipe/.test(c.name)));
      const zc = Math.round(os.reduce((s, o) => s + o.location.z, 0) / os.length) + 200;
      const C = await P.build(pre + 'collecteur', REC.junction, { x: PETN.col.x - 310, y: 114000, z: zc }, 0);
      for (const [i, o] of os.entries()) await P.link(pre + 'extracteur > collecteur ' + i, REC.pipe, ex[i], o.name, C, o.location.y > 114000 ? S : N);
      const col = [await P.debout(pre + 'pied', { x: PETN.col.x, y: 114000, z: zc }, 'EO')];
      await P.link(pre + 'collecteur > pied', REC.pipe, C, E, col[0], DEBOUT.EO.O);
      for (const zr of PETN.relaisCol) col.push(await P.debout(pre + 'colonne ' + zr / 100, { x: PETN.col.x, y: 114000, z: zr }, 'EO'));
      col.push(await P.debout(pre + 'haut', { x: PETN.col.x, y: 114000, z: PETN.z }, 'NS'));
      for (let i = 1; i < col.length; i++) await P.link(pre + 'colonne ' + i, REC.pipe, col[i - 1], DEBOUT.EO.H, col[i], DEBOUT.EO.B);
      etiquettes(TAG, 'circuit:petrole-nord-ne', 'role:couloir');
      const pts = [['coin', PETN.col.x, EAU.yL1, N, W]].concat(couloir(pre, EAU.xCouloir.filter((x) => x < PETN.col.x)), [['T1', EAU.xT, EAU.yL1, E, S]], tronc(pre),
        [['TS', EAU.xT, EAU.yTS, N, S], ['pile ' + PETN.yRelais, EAU.xT, PETN.yRelais, N, S]]);
      const first = await P.build(pre + 'coin', REC.junction, { x: PETN.col.x, y: EAU.yL1, z: PETN.z }, 0);
      await P.link(pre + 'haut > coin', REC.pipe, col[col.length - 1], DEBOUT.NS.S, first, N);
      const prev = await line(pre, pts, PETN.z);
      etiquettes(TAG, 'circuit:petrole-nord-ne', 'role:montee');
      const MB = await P.debout(pre + 'montee bas', { x: EAU.xT, y: PETN.monteeY, z: PETN.z }, 'NS');
      await P.link(pre + '> montee', REC.pipe, prev[0], prev[1], MB, DEBOUT.NS.N);
      const MH = await P.debout(pre + 'montee haut', { x: EAU.xT, y: PETN.monteeY, z: PETN.zHaut }, 'EO');
      await P.link(pre + 'montee', REC.pipe, MB, DEBOUT.NS.H, MH, DEBOUT.EO.B);
      const R = await P.build(pre + 'relais ouest', REC.junction, { x: PETN.xRelais, y: PETN.monteeY, z: PETN.zHaut }, 0);
      await P.link(pre + 'montee > relais', REC.pipe, MH, DEBOUT.EO.O, R, E);
      await P.link(pre + 'relais > montee B', REC.pipe, R, W, A('petrole B montee relais 1'), DEBOUT.EO.E);
    } finally { await call('streamingSourceRemove', src); }
  },
  async eauEssai() { await PHASES.eau(); if (DRY) await P.controle(); },
  // charbon de S163 E210 (foreuse posee par : node foreuses.js <CH163.g>@90 --nom fusee-ne)
  async charbonS163() {
    const fo = (JSON.parse(require('fs').readFileSync(FOREUSES, 'utf8'))[CH163.g] || {}).foreuse;
    if (!fo) throw new Error('foreuse absente : node foreuses.js ' + CH163.g + '@90 --nom fusee-ne');
    const src = await require('./tracer').loadArea({ x0: 205000, y0: 140000, x1: 252000, y1: 170000 });
    try {
      etiquettes(TAG, 'circuit:charbon-s163', 'role:colonne');
      const C = await colonneForeuse('charbon S163', fo, CH163.z, CH163.lifts);
      if (C.capHaut !== 90) throw new Error('charbon S163 : haut de colonne au cap ' + C.capHaut + ', attendu 90 (sud)');
      etiquettes(TAG, 'circuit:charbon-s163', 'role:ligne');
      // entrees d'un fusionneur au cap c : Input1 a l'arriere, Input2 vers c + 90, Input3 vers c - 90
      const capD = Math.round((Math.atan2(PET.S3.y - PET.S2.y, PET.S3.x - PET.S2.x) * 180) / Math.PI);
      const pts = [['S2', PET.S2.x, PET.S2.y, capD, 'Input3']]                // arrivee du nord dans le cote nord-ouest
        .concat([0.25, 0.5, 0.75].map((t) => ['diagonale ' + t, Math.round(PET.S2.x + t * (PET.S3.x - PET.S2.x)), Math.round(PET.S2.y + t * (PET.S3.y - PET.S2.y)), capD, 'Input1']),
          [['S3', PET.S3.x, PET.S3.y, 0, 'Input1']], CH163.xPile.map((x) => ['pile ' + x, x, PET.yPile, 0, 'Input1']),
          [['angle', CH163.xAngle, PET.yPile, -90, 'Input' + side(-90, 'W')], ['nord ' + CH163.yRelais, CH163.xAngle, CH163.yRelais, -90, 'Input1'],
            ['coin', CH163.xAngle, CH163.yCoin, 180, 'Input' + side(180, 'S')]]);
      let prev = [C.top, 'Output1'];
      for (const [k, x, y, cap, entree] of pts) {
        const M = await P.build('charbon S163 ' + k, REC.merger, { x, y, z: CH163.z }, cap);
        await P.link('charbon S163 > ' + k, REC.belt, prev[0], prev[1], M, entree);
        prev = [M, 'Output1'];
      }
      // 4 m de montee sur 6 m : convoyeur trop raide (FGCDConveyorTooSteep) -> ascenseur face a face
      await P.link('charbon S163 > charbon bas', REC.lift, prev[0], prev[1], A('charbon bas'), 'Input' + side(90, 'E'), { snapTolerance: 400, endScroll: 180 });
    } finally { await call('streamingSourceRemove', src); }
  },
  async charbonS163Essai() { await PHASES.charbonS163(); if (DRY) await P.controle(); },
  // courant de la foreuse : deux poteaux depuis le Mk1 2147397443 (105 m, reseau principal)
  async charbonS163Courant() {
    etiquettes(TAG, 'circuit:charbon-s163', 'role:courant');
    const MK1 = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2147397443';
    const POS = { 'poteau charbon S163 1': { x: 214000, y: 168500, z: 8000 }, 'poteau charbon S163 2': { x: 211000, y: 165000, z: 6500 } };
    for (const [k, at] of Object.entries(POS)) await P.build(k, REC.pole, at, 0);
    const fo = (JSON.parse(require('fs').readFileSync(FOREUSES, 'utf8'))[CH163.g] || {}).foreuse;
    await P.cables([[A('poteau charbon S163 1'), MK1], [A('poteau charbon S163 2'), A('poteau charbon S163 1')], [A('poteau charbon S163 2'), fo]], (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
  },
  // pompes Mk2 : colonnes du lac (e1 jusqu'a sa tete, 190 m ; e2 et atelier jusqu'au couloir), montee e2 de la pile ;
  // colonne du petrole nord, puis sa montee (jusqu'a la pompe 2 de la montee B, 226,8 m)
  async eauRelais() {
    if (DRY) { console.log('pompes : posees sur les tuyaux construits'); return; }
    const src = await require('./tracer').loadArea({ x0: 262000, y0: 104000, x1: 306000, y1: 118000 });
    const dernier = (re) => Math.max(...Object.entries(st.pompesZ).filter(([k]) => re.test(k)).map(([, v]) => v));
    try {
      for (const [l, L] of Object.entries(EAU.lignes)) for (const y of L.ext) {
        etiquettes(TAG, 'circuit:eau-pile-ne', 'role:pompe');
        const z0 = (await call('pose', A('eau ' + l + ' pied ' + y))).location.z;
        await P.pompesColonne('eau ' + l + ' colonne ' + y, { x: EAU.xCol, y }, z0, z0 + 1000, l === 'e1' ? NIV[0].Z1 + 500 : L.z);
      }
      etiquettes(TAG, 'circuit:petrole-nord-ne', 'role:pompe');
      const z0 = (await call('pose', A('petrole nord pied'))).location.z;
      await P.pompesColonne('petrole nord colonne', { x: PETN.col.x, y: 114000 }, z0, z0 + 1000, PETN.z);
    } finally { await call('streamingSourceRemove', src); }
    etiquettes(TAG, 'circuit:eau-pile-ne', 'role:pompe');
    const zE2 = Math.min(...EAU.lignes.e2.ext.map((y) => dernier(new RegExp('^eau e2 colonne ' + y + ' pompe'))));
    await P.pompesColonne('eau e2 montee', { x: EAU.pile.montee.e2, y: EAU.pile.y }, EAU.lignes.e2.z, zE2 + 5000, NIV[1].Z1 + 500);
    etiquettes(TAG, 'circuit:petrole-nord-ne', 'role:pompe');
    await P.pompesColonne('petrole nord montee', { x: EAU.xT, y: PETN.monteeY }, PETN.z, dernier(/^petrole nord colonne pompe/) + 5000, 22700);
  },
  // courant : lac par une chaine au-dessus de l'abime (25 m) depuis le Mk1 2146260774 (rive ouest), deux colonnes de
  // poteaux a l'ouest des colonnes d'eau (x 300 800 ; y 108 000 et 114 000) ; puits du nord depuis le Mk2 2145246520 ;
  // montees de la pile depuis « poteau petrole pile bas »
  async eauCourant() {
    const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
    const MK1 = PRE + 'Build_PowerPoleMk1_C_2146260774', MK2 = PRE + 'Build_PowerPoleMk2_C_2145246520';
    const POS = {};
    for (const [i, x] of [280800, 285800, 290800, 295800].entries()) POS['eau W' + (i + 1)] = { x, y: 116700, z: 2500 };
    for (const [c, y] of [['N', 108000], ['S', 114000]]) for (const [i, z] of [2500, 8000, 13500, 18500].entries()) POS['eau lac ' + c + i] = { x: 300800, y, z };
    POS['petrole nord P0'] = { x: 269000, y: 115500, z: 500 };
    for (const [i, z] of [3000, 8000, 13000, 18000].entries()) POS['petrole nord C' + (i + 1)] = { x: 265700, y: 114800, z };
    POS['eau pile'] = { x: 246000, y: 151000, z: 20000 };
    const src = await require('./tracer').loadArea({ x0: 262000, y0: 104000, x1: 306000, y1: 118000 });
    try {
      etiquettes(TAG, 'circuit:eau-pile-ne', 'role:courant');
      for (const [k, at] of Object.entries(POS)) await P.build('poteau ' + k, REC.pole, at, 0);
      const p = (n) => A('poteau ' + n);
      const plan = [[p('eau W1'), MK1], [p('eau W2'), p('eau W1')], [p('eau W3'), p('eau W2')], [p('eau W4'), p('eau W3')], [p('eau lac S0'), p('eau W4')],
        [p('eau lac N0'), p('eau lac S0')]];
      for (const c of ['N', 'S']) for (let i = 1; i < 4; i++) plan.push([p('eau lac ' + c + i), p('eau lac ' + c + (i - 1))]);
      for (const y of [105000, 107000, 109000]) plan.push([p('eau lac N0'), A('eau extracteur ' + y)]);
      for (const y of [111000, 113000]) plan.push([p('eau lac S0'), A('eau extracteur ' + y)]);
      plan.push([p('petrole nord P0'), MK2], [p('petrole nord C1'), p('petrole nord P0')]);
      for (let i = 2; i <= 4; i++) plan.push([p('petrole nord C' + i), p('petrole nord C' + (i - 1))]);
      plan.push([p('eau pile'), st.actors['poteau petrole pile bas']]);
      const count = {};
      for (const [a, b] of plan) { count[a] = (count[a] || 0) + 1; if (/PowerPole/.test(String(b))) count[b] = (count[b] || 0) + 1; }
      const nb = async (act) => (count[act] == null ? (count[act] = P.isPlan(act) ? 0 : (await call('power', act)).wires) : count[act]);
      if (!DRY) {
        const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
        for (const k of ['poteau petrole pile', 'poteau petrole pile bas']) cand.push({ a: st.actors[k], at: (await call('pose', st.actors[k])).location });
        // pompes de la plus basse a la plus haute : les premieres pompes des colonnes (au ras de l'eau) n'ont que les poteaux
        // du bas a portee
        const pompes = [];
        for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^(eau .* pompe|petrole nord (colonne|montee) pompe) \d+$/.test(k))) pompes.push({ key, act, l: (await call('pose', act)).location });
        for (const { key, act, l } of pompes.sort((u, v) => u.l.z - v.l.z)) {
          const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
          const ok = [];
          for (const c of cs) if ((await nb(c.a)) < 10) { ok.push(c); break; }
          if (!ok.length) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
          plan.push([ok[0].a, act]); count[ok[0].a]++;
        }
      }
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  // --- Atelier d'acide nitrique (AT) ------------------------------------------------------------------------------------
  async atelier() {
    const src = await require('./tracer').loadArea({ x0: 210000, y0: 135000, x1: 228000, y1: 158000 });
    try {
      for (const ph of ['atelierMachines', 'atelierLignes', 'atelierPile', 'atelierFer', 'atelierEau', 'atelierAcide', 'atelierAzote']) { console.log('=== ' + ph); await PHASES[ph](); }
    } finally { await call('streamingSourceRemove', src); }
  },
  async atelierEssai() { await PHASES.atelier(); if (DRY) await P.controle(); },
  async atelierMachines() {
    etiquettes(TAG, 'circuit:acide-ne', 'role:machine');
    for (const j of AT.KJ) await P.build('atelier melangeur ' + j, 'Recipe_Blender_C', { x: AT.X, y: AT.Y(j), z: AT.Z }, -90);
    for (const L of AT.NIV) {
      await P.build('atelier raffinerie ' + L.nom, 'Recipe_OilRefinery_C', { x: AT.XS, y: AT.YS, z: L.z }, -90);
      await P.build('atelier constructeur ' + L.nom, 'Recipe_ConstructorMk1_C', { x: AT.XC, y: AT.YP, z: L.z }, 90);
    }
    if (DRY) return;
    for (const j of AT.KJ) await recette('atelier melangeur ' + j, 'Recipe_NitricAcid_C', AT.clocks.blender);
    for (const L of AT.NIV) {
      await recette('atelier raffinerie ' + L.nom, 'Recipe_Alternate_PureIronIngot_C', AT.clocks.raffinerie);
      await recette('atelier constructeur ' + L.nom, 'Recipe_IronPlate_C', AT.clocks.constructeur);
    }
  },
  // lignes a l'ouest des melangeurs (x 216 881) : plaques +1 (repartiteurs cap -90, du sud au nord, sortie est vers le
  // melangeur), azote +5, eau +9 (jonctions chainees du nord au sud, cote est vers le melangeur) ; acide a l'est (+5)
  async atelierLignes() {
    const a = (k) => A('atelier ' + k), m = (j) => a('melangeur ' + j);
    const ligneNS = async (prefix, ys, x, z) => {
      const sorted = [...new Set(ys)].sort((u, v) => u - v);
      for (const y of sorted) await P.build(prefix + ' ' + y, REC.junction, { x, y, z }, 0);
      for (let i = 1; i < sorted.length; i++) await P.link(prefix + ' ' + sorted[i - 1] + ' > ' + sorted[i], REC.pipe, A(prefix + ' ' + sorted[i - 1]), 'Connection2', A(prefix + ' ' + sorted[i]), 'Connection3');
      return (y) => A(prefix + ' ' + y);
    };
    etiquettes(TAG, 'circuit:acide-ne-plaques', 'role:ligne');
    for (const j of AT.KJ) await P.build('atelier plaques ' + j, REC.splitter, { x: AT.XL, y: AT.Y(j) - 200, z: AT.Z + 100 }, -90);
    for (let j = AT.KJ.length - 1; j > 0; j--) await P.link('atelier plaques ' + j + ' > ' + (j - 1), REC.belt, a('plaques ' + j), 'Output1', a('plaques ' + (j - 1)), 'Input1');
    for (const j of AT.KJ) await P.link('atelier plaques > melangeur ' + j, REC.belt, a('plaques ' + j), 'Output' + side(-90, 'E'), m(j), 'Input0');
    etiquettes(TAG, 'circuit:acide-ne-azote', 'role:ligne');
    const AZ = await ligneNS('atelier azote', AT.KJ.map((j) => AT.Y(j) + 200), AT.XL, AT.Z + 500);
    for (const j of AT.KJ) await P.link('atelier azote > melangeur ' + j, REC.pipe, AZ(AT.Y(j) + 200), 'Connection1', m(j), 'PipeInputFactory');
    etiquettes(TAG, 'circuit:acide-ne-eau', 'role:ligne');
    const EA = await ligneNS('atelier eau', AT.KJ.map((j) => AT.Y(j) + 600), AT.XL, AT.Z + 900);
    for (const j of AT.KJ) await P.link('atelier eau > melangeur ' + j, REC.pipe, EA(AT.Y(j) + 600), 'Connection1', m(j), 'PipeInputFactory1');
    etiquettes(TAG, 'circuit:acide-ne', 'role:ligne');
    const AC = await ligneNS('atelier acide', AT.KJ.map((j) => AT.Y(j) + 600), AT.XA, AT.Z + 500);
    for (const j of AT.KJ) await P.link('atelier melangeur ' + j + ' > acide', REC.pipe, m(j), 'PipeOutputFactory', AC(AT.Y(j) + 600), 'Connection0');
  },
  // pile des plaques : colonne du minerai (repartiteurs, le bas recoit le minerai du nord), raffinerie de lingots purs,
  // constructeur, colonne des plaques (fusionneurs, le bas sort au nord vers la ligne des plaques) ; caps alternes pour que
  // les ascenseurs relient des connecteurs empiles du meme cote
  async atelierPile() {
    etiquettes(TAG, 'circuit:acide-ne-plaques', 'role:pile');
    const a = (k) => A('atelier ' + k);
    for (const L of AT.NIV) {
      await P.build('atelier minerai ' + L.nom, REC.splitter, { x: AT.XR, y: AT.YP, z: L.z + 100 }, AT.capR(L.k));
      await P.build('atelier collecte ' + L.nom, REC.merger, { x: AT.XM, y: AT.YP, z: L.z + 100 }, AT.capM(L.k));
    }
    for (let k = 1; k < AT.NIV.length; k++) {
      const b = AT.NIV[k - 1].nom, h = AT.NIV[k].nom;
      await P.link('atelier minerai ' + b + ' > ' + h, REC.lift, a('minerai ' + b), 'Output1', a('minerai ' + h), 'Input1', { snapTolerance: 400 });
      await P.link('atelier collecte ' + h + ' > ' + b, REC.lift, a('collecte ' + h), 'Output1', a('collecte ' + b), 'Input1', { snapTolerance: 400 });
    }
    for (const L of AT.NIV) {
      await P.link('atelier minerai > raffinerie ' + L.nom, REC.belt, a('minerai ' + L.nom), 'Output' + side(AT.capR(L.k), 'W'), a('raffinerie ' + L.nom), 'Input0');
      await P.link('atelier raffinerie > constructeur ' + L.nom, REC.belt, a('raffinerie ' + L.nom), 'Output1', a('constructeur ' + L.nom), 'Input0');
      await P.link('atelier constructeur > collecte ' + L.nom, REC.belt, a('constructeur ' + L.nom), 'Output0', a('collecte ' + L.nom), 'Input' + side(AT.capM(L.k), 'E'));
    }
    await P.link('atelier collecte > plaques', REC.belt, a('collecte ' + AT.NIV[0].nom), 'Output1', a('plaques ' + (AT.KJ.length - 1)), 'Input1');
  },
  // minerai : foreuse S147 E221 (posee par : node foreuses.js <AT.fer.g>@90 --nom fusee-ne), colonne a la foreuse (le haut
  // sort au sud), relais dont les cotes restent libres (couloir du fer a venir), pied de la colonne du minerai
  async atelierFer() {
    const fo = (JSON.parse(require('fs').readFileSync(FOREUSES, 'utf8'))[AT.fer.g] || {}).foreuse;
    if (!fo) { if (DRY) { console.log('atelier fer : foreuse a poser (node foreuses.js ' + AT.fer.g + '@90 --nom fusee-ne)'); return; } throw new Error('foreuse absente : node foreuses.js ' + AT.fer.g + '@90 --nom fusee-ne'); }
    etiquettes(TAG, 'circuit:acide-ne-fer', 'role:colonne');
    const C = await colonneForeuse('atelier fer', fo, AT.fer.z, AT.fer.lifts);
    if (C.capHaut !== 90 || Math.abs(C.x - AT.XR) > 50) throw new Error('atelier fer : haut de colonne en x ' + C.x + ' au cap ' + C.capHaut + ' (attendu ' + AT.XR + ', 90)');
    const R = await P.build('atelier fer relais', REC.merger, { x: AT.fer.relais.x, y: AT.fer.relais.y, z: AT.fer.z }, 90);
    await P.link('atelier fer > relais', REC.belt, C.top, 'Output1', R, 'Input1');
    await P.link('atelier fer relais > minerai', REC.belt, R, 'Output1', A('atelier minerai ' + AT.NIV[0].nom), 'Input1');
  },
  // eau : bout de la traverse (eau atelier traverse fin, 181 m) -> cote ouest : relais, montee (216 881 ; 142 300) jusqu'a la
  // ligne d'eau des melangeurs (198 m) ; cote sud : vers le sud en x 222 500, puis colonne des raffineries (220 781 ; 154 900)
  async atelierEau() {
    etiquettes(TAG, 'circuit:acide-ne-eau', 'role:ligne');
    const fin = A('eau atelier traverse fin'), z0 = EAU.lignes.atelier.z, E = AT.eauLigne, EP = AT.eauPile;
    if (!fin) throw new Error('eau atelier traverse fin absente');
    const capR = Math.round((Math.atan2(E.riser.y - EAU.at.yC0, E.riser.x - EAU.at.xFin) * 180) / Math.PI);
    const R = await P.build('atelier eau relais', REC.junction, { x: E.relais.x, y: E.relais.y, z: z0 }, capR);
    await P.link('atelier eau traverse > relais', REC.pipe, fin, 'Connection0', R, 'Connection0');
    const MB = await P.debout('atelier eau montee bas', { x: E.riser.x, y: E.riser.y, z: z0 }, 'EO');
    await P.link('atelier eau relais > montee', REC.pipe, R, 'Connection1', MB, DEBOUT.EO.E);
    const MH = await P.debout('atelier eau montee haut', { x: E.riser.x, y: E.riser.y, z: AT.Z + 900 }, 'NS');
    await P.link('atelier eau montee', REC.pipe, MB, DEBOUT.EO.H, MH, DEBOUT.NS.B);
    await P.link('atelier eau montee > ligne', REC.pipe, MH, DEBOUT.NS.S, A('atelier eau ' + (AT.Y(0) + 600)), 'Connection3');
    // raffineries
    let prev = [fin, 'Connection2'];
    for (const y of EP.relais.concat([EP.y])) {
      const J = await P.build('atelier eau sud ' + y, REC.junction, { x: EP.xMain, y, z: z0 }, 0);
      await P.link('atelier eau sud > ' + y, REC.pipe, prev[0], prev[1], J, 'Connection3');
      prev = [J, y === EP.y ? 'Connection0' : 'Connection2'];
    }
    const col = [await P.debout('atelier eau pile pied', { x: EP.x, y: EP.y, z: z0 }, 'EO')];
    await P.link('atelier eau sud > pile', REC.pipe, prev[0], prev[1], col[0], DEBOUT.EO.E);
    for (const L of AT.NIV) col.push(await P.debout('atelier eau pile ' + L.nom, { x: EP.x, y: EP.y, z: L.z + 175 }, 'EO'));
    for (let i = 1; i < col.length; i++) await P.link('atelier eau pile ' + i, REC.pipe, col[i - 1], DEBOUT.EO.H, col[i], DEBOUT.EO.B);
    for (const [i, L] of AT.NIV.entries()) await P.link('atelier eau > raffinerie ' + L.nom, REC.pipe, col[i + 1], DEBOUT.EO.O, A('atelier raffinerie ' + L.nom), 'PipeInputFactory');
  },
  // acide : bout nord de la ligne -> coin -> relais -> tete K de l'etage 1 ; du coin, montee (relais debout) -> etage 2
  async atelierAcide() {
    etiquettes(TAG, 'circuit:acide-ne', 'role:montee');
    const nord = Math.min(...AT.KJ.map((j) => AT.Y(j) + 600)), z = AT.Z + 500;
    const C = await P.build('atelier acide coin', REC.junction, { x: AT.coin.x, y: AT.coin.y, z }, 0);
    await P.link('atelier acide > coin', REC.pipe, A('atelier acide ' + nord), 'Connection3', C, 'Connection2');
    const R1 = await P.build('atelier acide relais ' + NIV[0].nom, REC.junction, { x: AT.relaisK, y: AT.coin.y, z }, 0);
    await P.link('atelier acide coin > relais ' + NIV[0].nom, REC.pipe, C, 'Connection1', R1, 'Connection0');
    await P.link('atelier acide relais > tete ' + NIV[0].nom, REC.pipe, R1, 'Connection1', tete(NIV[0], 'nitrique K 227400'), 'Connection0');
    const zt = NIV[1].Z1 + 900, nM = Math.ceil((zt - z) / 4500), mon = [await P.debout('atelier acide montee bas', { x: AT.montee.x, y: AT.montee.y, z }, 'EO')];
    await P.link('atelier acide coin > montee', REC.pipe, C, 'Connection0', mon[0], DEBOUT.EO.E);
    for (let i = 1; i < nM; i++) mon.push(await P.debout('atelier acide montee relais ' + i, { x: AT.montee.x, y: AT.montee.y, z: Math.round(z + (i * (zt - z)) / nM) }, 'EO'));
    mon.push(await P.debout('atelier acide montee haut', { x: AT.montee.x, y: AT.montee.y, z: zt }, 'EO'));
    for (let i = 1; i < mon.length; i++) await P.link('atelier acide montee ' + i, REC.pipe, mon[i - 1], DEBOUT.EO.H, mon[i], DEBOUT.EO.B);
    const R2 = await P.build('atelier acide relais ' + NIV[1].nom, REC.junction, { x: AT.relaisK, y: AT.coin.y, z: zt }, 0);
    await P.link('atelier acide montee > relais ' + NIV[1].nom, REC.pipe, mon[mon.length - 1], DEBOUT.EO.E, R2, 'Connection0');
    await P.link('atelier acide relais > tete ' + NIV[1].nom, REC.pipe, R2, 'Connection1', tete(NIV[1], 'nitrique K 227400'), 'Connection0');
  },
  // azote : extracteurs des satellites 10, 6, 12 (sortie au nord), collecteur en y 136 800 (jonctions, colonne debout au
  // milieu), colonne jusqu'a 194 m, vers le sud (relais) jusqu'au coin, entree ouest de la ligne d'azote des melangeurs
  async atelierAzote() {
    const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.', Z = AT.azote;
    etiquettes(TAG, 'circuit:acide-ne-azote', 'role:extracteur');
    for (const [n, x] of Object.entries(Z.sats)) {
      const key = 'atelier azote extracteur ' + n;
      if (st.actors[key]) continue;
      const SAT = PRE + 'BP_FrackingSatellite' + n, at = (await call('pose', SAT)).location;
      const yaw = Math.round((Math.atan2(Z.y - at.y, x - at.x) * 180) / Math.PI);
      const r = await call('buildAim', 'Recipe_FrackingExtractor_C', { x: at.x, y: at.y, z: at.z + 1500 }, at, { dryRun: DRY, onActor: SAT, scrollRotation: yaw });
      P.report(key, r);
      if (DRY && r.hologram) P.PLAN[key] = { recipe: 'Recipe_FrackingExtractor_C', at: r.hologram.location, yaw: r.hologram.rotation.yaw, blocking: r.blocking || [] };
      if (r.built) { st.actors[key] = r.actor; save(); }
    }
    etiquettes(TAG, 'circuit:acide-ne-azote', 'role:collecteur');
    const sorties = {};
    for (const n of Object.keys(Z.sats)) { const e = st.actors['atelier azote extracteur ' + n]; if (e) sorties[n] = (await call('connections', e)).find((c) => /Pipe/.test(c.name)); }
    const zs = Object.values(sorties).map((o) => o.location.z), zc = zs.length ? Math.round(zs.reduce((u, v) => u + v, 0) / zs.length) + 200 : 300;
    const J = {};
    for (const [n, x] of Object.entries(Z.sats)) J[n] = await P.build('atelier azote collecteur ' + n, REC.junction, { x, y: Z.y, z: zc }, 0);
    const COL = await P.debout('atelier azote pied', { x: Z.col.x, y: Z.col.y, z: zc }, 'EO');
    for (const n of Object.keys(Z.sats)) {
      const e = st.actors['atelier azote extracteur ' + n];
      if (e) await P.link('atelier azote extracteur > collecteur ' + n, REC.pipe, e, sorties[n].name, J[n], 'Connection2');
    }
    await P.link('atelier azote collecteur 10 > 6', REC.pipe, J[10], 'Connection1', J[6], 'Connection0');
    await P.link('atelier azote collecteur 6 > pied', REC.pipe, J[6], 'Connection1', COL, DEBOUT.EO.O);
    await P.link('atelier azote collecteur 12 > pied', REC.pipe, J[12], 'Connection0', COL, DEBOUT.EO.E);
    etiquettes(TAG, 'circuit:acide-ne-azote', 'role:colonne');
    const zH = AT.Z + 500, nR = Math.ceil((zH - zc) / 4500), col = [COL];
    for (let i = 1; i < nR; i++) col.push(await P.debout('atelier azote colonne ' + i, { x: Z.col.x, y: Z.col.y, z: Math.round(zc + (i * (zH - zc)) / nR) }, 'EO'));
    col.push(await P.debout('atelier azote haut', { x: Z.col.x, y: Z.col.y, z: zH }, 'NS'));
    for (let i = 1; i < col.length; i++) await P.link('atelier azote colonne ' + i + ' >', REC.pipe, col[i - 1], DEBOUT.EO.H, col[i], DEBOUT.EO.B);
    const RS = await P.build('atelier azote relais', REC.junction, { x: Z.col.x, y: Z.relaisY, z: zH }, 0);
    await P.link('atelier azote haut > relais', REC.pipe, col[col.length - 1], DEBOUT.NS.S, RS, 'Connection3');
    const CN = await P.build('atelier azote coin', REC.junction, { x: Z.col.x, y: Z.coinY, z: zH }, 0);
    await P.link('atelier azote relais > coin', REC.pipe, RS, 'Connection2', CN, 'Connection3');
    await P.link('atelier azote coin > ligne', REC.pipe, CN, 'Connection1', A('atelier azote ' + Z.coinY), 'Connection0');
  },
  // pompes Mk2 de l'atelier : colonne d'azote (depuis le sol), colonne d'eau des raffineries (au-dela de la portee des pompes
  // du lac, 219,5 m), montee de l'acide de l'etage 2 (poussee des melangeurs, 10 m)
  async atelierRelais() {
    if (DRY) { console.log('pompes : posees sur les tuyaux construits'); return; }
    const src = await require('./tracer').loadArea({ x0: 210000, y0: 135000, x1: 228000, y1: 158000 });
    try {
      etiquettes(TAG, 'circuit:acide-ne-azote', 'role:pompe');
      const z0 = (await call('pose', A('atelier azote pied'))).location.z;
      await P.pompesColonne('atelier azote colonne', AT.azote.col, z0, z0 + 1000, AT.Z + 500);
      etiquettes(TAG, 'circuit:acide-ne-eau', 'role:pompe');
      const lac = Math.max(...Object.entries(st.pompesZ).filter(([k]) => /^eau atelier colonne .* pompe/.test(k)).map(([, v]) => v)) + 5000;   // portee de la derniere pompe du lac
      await P.pompesColonne('atelier eau pile', AT.eauPile, EAU.lignes.atelier.z, lac, AT.NIV[AT.NIV.length - 1].z + 175);
      etiquettes(TAG, 'circuit:acide-ne', 'role:pompe');
      // premiere pompe sur le tuyau horizontal qui arrive au coin (194 m, 31 m) : la poussee des melangeurs (190,75 + 10 m) ne
      // laisse pas de place sur la montee (refusee a moins de 2 m de son pied) ni sur le tuyau coin -> montee (6 m, trop court)
      if (!st.actors['atelier acide montee pompe 1']) {
        const z = await P.pompeHaut('atelier acide montee pompe 1', REC.pump2, st.links['atelier acide > coin'], AT.Z + 400, AT.Z + 600, true);
        if (z === null) throw new Error('atelier acide montee pompe 1 : aucun point accepte sur le tuyau du coin');
      }
      await P.pompesColonne('atelier acide montee', AT.montee, AT.Z + 500, AT.Z + 500 + 5000, NIV[1].Z1 + 900);
    } finally { await call('streamingSourceRemove', src); }
  },
  // courant de l'atelier : poteaux le long des melangeurs (P0..P2, depuis « poteau azote P1 »), colonne de la pile des plaques
  // (P3..P5), colonne de la foreuse (F0 sous le surplomb .. F3), poteau haut de la colonne d'azote (PA, depuis « poteau azote
  // P2 ») ; machines et pompes au poteau le plus proche avec une place
  async atelierCourant() {
    etiquettes(TAG, 'circuit:acide-ne', 'role:courant');
    const POS = { P0: { x: 220300, y: 142300, z: 19400 }, P1: { x: 220300, y: 146100, z: 18900 }, P2: { x: 220300, y: 149900, z: 18900 },
      P3: { x: 219800, y: 153300, z: 18900 }, P4: { x: 219800, y: 153300, z: 22000 }, P5: { x: 219800, y: 153300, z: 25100 },
      F0: { x: 222300, y: 146000, z: 800 }, F1: { x: 222300, y: 146000, z: 5500 }, F2: { x: 222300, y: 146000, z: 10000 }, F3: { x: 222300, y: 146000, z: 14500 },
      PA: { x: 216000, y: 137600, z: 17500 } };
    const src = await require('./tracer').loadArea({ x0: 210000, y0: 135000, x1: 228000, y1: 158000 });
    try {
      for (const [k, at] of Object.entries(POS)) await P.build('poteau atelier ' + k, REC.pole, at, 0);
      const p = (n) => A('poteau atelier ' + n);
      const plan = [[p('P0'), A('poteau azote P1')], [p('P1'), p('P0')], [p('P2'), p('P1')], [p('P3'), p('P2')], [p('P4'), p('P3')], [p('P5'), p('P4')],
        [p('F3'), p('P1')], [p('F2'), p('F3')], [p('F1'), p('F2')], [p('F0'), p('F1')], [p('PA'), A('poteau azote P2')]];
      const fo = (JSON.parse(require('fs').readFileSync(FOREUSES, 'utf8'))[AT.fer.g] || {}).foreuse;
      if (fo) plan.push([p('F0'), fo]);
      const count = {};
      for (const [a, b] of plan) { count[a] = (count[a] || 0) + 1; if (/PowerPole/.test(String(b))) count[b] = (count[b] || 0) + 1; }
      const nb = async (act) => (count[act] == null ? (count[act] = P.isPlan(act) ? 0 : (await call('power', act)).wires) : count[act]);
      if (!DRY) {
        const cand = Object.entries(POS).map(([k, at]) => ({ a: p(k), at }));
        for (const k of ['poteau azote P2', 'poteau azote P3', 'poteau azote P4']) cand.push({ a: st.actors[k], at: (await call('pose', st.actors[k])).location });
        const cibles = [];
        for (const [key, act] of Object.entries(st.actors).filter(([k]) => /^atelier (melangeur|raffinerie|constructeur) |^atelier .* pompe \d+$/.test(k))) cibles.push({ key, act, l: (await call('pose', act)).location });
        for (const { key, act, l } of cibles.sort((u, v) => u.l.z - v.l.z)) {
          const cs = cand.map((c) => ({ a: c.a, d: Math.hypot(c.at.x - l.x, c.at.y - l.y, c.at.z - l.z) })).filter((c) => c.d < 6500).sort((u, v) => u.d - v.d);
          const ok = [];
          for (const c of cs) if ((await nb(c.a)) < 10) { ok.push(c); break; }
          if (!ok.length) throw new Error(key + ' : aucun poteau a moins de 65 m avec une place');
          plan.push([ok[0].a, act]); count[ok[0].a]++;
        }
      }
      await P.cables(plan, (x) => (P.isPlan(x) ? x.slice(5) : short(x)));
    } finally { await call('streamingSourceRemove', src); }
  },
  async tout() {
    await PHASES.montees();
    await PHASES.lignes();
    if (DRY) await P.controle();
  },
  async azoteEssai() { await PHASES.azote(); if (DRY) await P.controle(); },
  async controle() { await P.controle(); },
  async verifie() {
    let libres = 0;
    for (const [key, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected && !/Power/.test(c.name)).map((c) => c.name);
      libres += free.length;
      if (free.length) console.log(key.padEnd(40), 'libres :', free.join(' '));
    }
    console.log(Object.keys(st.actors).length, 'acteurs,', Object.keys(st.links).length, 'liaisons,', libres, 'connecteurs libres');
  },
};

// recette et cadence d'une machine de production (100 % au plus, calee sur son debit)
async function recette(key, rec, clock) {
  const a = st.actors[key];
  if (!a || DRY) return;
  const r = await call('setRecipe', a, rec);
  if (clock !== 1) await call('setClock', a, clock);
  console.log(key.padEnd(44), r.recipe, 'a', Math.round(clock * 1000) / 10, '%');
}
// 3 eclats et 250 % (pressuriseurs, extracteurs : regle de l'utilisateur)
async function cadence250(key) {
  const a = st.actors[key];
  if (!a || DRY) return;
  const m = await call('machine', a);
  if (m.pendingPotential >= 2.49) return;
  if ((m.powerShards || 0) < 3) await call('addShards', a, 3 - (m.powerShards || 0));
  const s = await call('setClock', a, 2.5);
  console.log(key.padEnd(40), 'cadence', s.pendingPotential, 'eclats', s.powerShards);
}

const phase = process.argv[2];
if (!PHASES[phase]) { console.error('usage : node fusee-ne-intrants.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[phase]().then(() => save()).catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
