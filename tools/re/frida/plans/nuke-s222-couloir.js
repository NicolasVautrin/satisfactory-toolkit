// Couloir du second site nucleaire S222 O139 (utilisateur, 30/11/2026 : « go » sur « le couloir de la plaine vers le bloc,
// sur le modele de nuke-s165-couloir.js, pour amener les barres EM et les poutres aux barres de plutonium »).
// Repere du bloc de S222 (nuke-s165.js --site=s222 : centre (-168 989 ; 244 393), axe 0, origine (-86 200 ; -254 500),
// dz 1 700 ; x vers l'est, y vers le sud). La plaine (nuke-s165-plaine.js --site=s222) est tournee de 90 deg : un point
// (lx, ly) de son repere est ici en (-347 500 - ly, lx - 170 300) ; ses sens E / S / O / N deviennent S / O / N / E.
// Pile de la plaine : celle de S165 (nuke-s165-couloir.js PILES.plaine, le long des bouts des bandes ou arrivent les
// minerais) transposee : au sud des bandes (y -243 695, 2 m au nord de sa place transposee, sur l'axe des tetes des barres
// de plutonium PuB), de B4 (x -43 500) a l'ouest de B1 (x -74 100), plus une colonne a x -77 000 devant les tetes de PuB
// (entrees cote est, face a la plaine) ; pied en l'air a 30 m, etages de 2 m. Lignes :
//  - barres EM (e18, +67 m) : sortie du collecteur des barres EM (B2) -> relais em (celui de S165, transpose) -> c6 -> c9
//    -> repartiteur em SP devant les tetes : PuB arrivee 1 (+71 m, par l'est) et U1b arrivee 0 par le chemin de S165 a
//    +67 m (y -244 500 au-dessus de PuB, x -89 300, relais sous la tete et ascenseur) ;
//  - poutres moulees (e22, +75 m) : sortie du collecteur des poutres (B4, vers le nord) -> quart de tour vers l'ouest ->
//    sud le long de x -46 100 en montant de +65 a +75 m -> relais poutres -> c1 -> c9 -> PuB arrivee 0 (+75 m, par l'est,
//    4 m au-dessus de la tete de l'arrivee 1).
// Les etages des autres lignes de la pile de S165 (minerais vers les bandes, limiteurs, quickwire vers Q1 / Q2) restent
// libres : leurs sources arrivent par le couloir sud et la pile s181-s227, couloir du site a dessiner.
// Phases : relais | plan | raccords [plaine,bloc] [--dry] ; puis node pile-convoyeurs.js layouts/pile-s222-plaine.json
//   axe|colonnes|convoyeurs|verifie. Etat : nuke-s222-couloir-state.json (non versionne). Etiquettes : module:nuke-s222,
//   circuit:nuke-s222-couloir.
'use strict';

const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');
const KN = require('./knowledge');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: -168989, y: 244393 }, axe: 0, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 'nuke-s222-couloir-state.json'), dry: DRY, nom: 'couloir S222', appel: call });
const TAG = 'module:nuke-s222', CIRC = 'circuit:nuke-s222-couloir';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const CAP = { E: 0, S: 90, O: 180, N: -90 };

// --- piles (repere du bloc ; z : monde - 17 m ; etage e : base + 300 + 200 (e - 1), pied a 30 m pour toutes) -----------
// Couloir du site (s222-couloir-plan.js, hologramme accepte le 30/11/2026 : « ok ») : tronc (partie ouest = tronc de S165
// a l'identique, partie est en biais depuis le transfert A sous le bout de s181-s227), entree du bloc (celle de S165),
// branche est (x -1 215 du monde) vers la pile de la plaine. Etages du tronc et de l'entree : ceux de S165.
const BASE = 1300;
const zEt = (e) => BASE + 300 + 200 * (e - 1);
const W = (x, y) => ({ x: x + 82789, y: y - 498893 }); // monde (uu) -> repere du bloc
const PILES = {
  plaine: { nom: 's222-plaine', cols: [-43500, -47500, -51500, -55500, -59500, -63200, -67000, -70700, -74100, -77000].map((x) => ({ x, y: -243695 })) },
  // t0 .. t2 (biais, monde (-1 478 ; 2 208) .. (-1 533 ; 2 249)), puis c7 .. c17 du tronc de S165 (indices 3 .. 13)
  tronc: { nom: 's222-tronc', cols: [W(-147800, 220800), W(-150500, 222800), W(-153300, 224900)].concat([-73200, -76400, -79600, -82600, -84300, -86950, -89600, -92300, -94650, -97000, -99600].map((x) => ({ x, y: -272000 }))) },
  entree: { nom: 's222-entree', cols: [[-86950, -270600], [-86950, -267000], [-86950, -263400], [-88350, -259800], [-88350, -254800], [-88350, -251000], [-88350, -249000], [-88350, -245200]].map(([x, y]) => ({ x, y })) },
  // branche est : x -1 215 du monde, du nord (e0, 11 m au sud de la pile 7) au sud des bandes (axe de la pile de la plaine)
  est: { nom: 's222-est', cols: [230000, 233800, 237600, 241400, 245200, 249000, 252100, 255198].map((y) => W(-121500, y)) },
  // soufre : couloir du soufre de S166, ajoute plus bas (PILES.soufre)
};
// pile 7 du couloir sud (monde, pied 88 m) : etage e en hauteur du repere du bloc ; lignes de S222 des colonnes 29 a 36
const zP7 = (e) => 8800 - 1700 + 300 + 200 * (e - 1);
// pile s181-s227 (monde, pied 64 m) : etage e en hauteur du repere du bloc
const zS227 = (e) => 6400 - 1700 + 300 + 200 * (e - 1);
const PILE7 = 'layouts/pile-couloir-sud-7.json', LIA ='Build_ConveyorAttachmentMerger_C_2145986017';
// limiteurs = la ligne lia du plan : son etage reserve de la pile 7 (5, 99 m ; etages impairs reserves aux lignes du plan
// du couloir sud), caterium juste au-dessus (6, 101 m). Les deux lignes quittent la pile 7 a la colonne 34 : le crochet
// par c35 / c36 n'aligne que le charbon compacte sur sa tete (utilisateur, 30/11/2026 : « pourquoi le decrochage sur ces
// lignes », « cette ligne fait un zig zag pourquoi ? », puis « go » sur la reprise).
const P7 = { limiteurs: 5, lca: 6, sortie: 34 };
// transfert A : ascenseur pose seul au milieu de la colonne 34 de la pile 7 et de t0 du tronc (38 m de chaque) : entree en
// haut (bras vers c34), sortie en bas (bras vers t0), du 6e etage de la pile 7 (101 m) au 20e du tronc (71 m)
const LIFT_A = { at: W(-145046, 223500), haut: 44.4, bas: -135.6 };
// limiteurs : les tetes du bout de s181-s227 recoivent chacune leur ligne dans un couloir parallele (cap -112, ~3 m
// d'ecart, 4 m de hauteur entre lignes : or 75, lia 79, caoutchouc 83, calcaire 87, charbon compacte 91) ; la ligne
// directe vers la tete lia traversait le calcaire de S153 (relais P, 87 m). Ascenseur pose seul dans le couloir de la lia,
// 52 m avant sa tete : entree en haut (99 m, depuis la colonne 34), sortie en bas (79 m), convoyeur droit dans la tete.
const LIFT_AL = { at: W(-141652, 223220), haut: 68, bas: -112, zBas: 7900 - 1700 };
// --- arrivees exterieures ---------------------------------------------------------------------------------------------
// or de S227 (Gold:S227O132>S222O139, 580 ; utilisateur, 30/11/2026 : « on passe aux arrivees exterieures », « go » sur
// l'or) : la foreuse de S227 (Mk3 a 250 %, 47 % : bridee par S165) a de quoi servir les deux sites. Repartiteur sur le
// convoyeur de la ligne d'or de S165 a 75 m (entre l'ascenseur de la foreuse et son premier relais), sortie sud -> colonne
// d'ascenseurs jusqu'a l'etage 2 de la pile 7 -> colonnes 31 -> 29 a contre-sens -> ascenseur pose seul au nord de e0
// (93 -> 49 m) -> branche est (e9) jusqu'a e3 -> repartiteur « relais or B4 » : sortie ouest -> tete du caterium de B4
// haut (entree est, la seule libre : le segment du calcaire est devant son entree sud) par un relais au-dessus et un
// ascenseur ; sortie sud -> ligne or-bas (e7) de e4 a e7, pile de la plaine c0 -> relais au-dessus de la tete de B4 bas
// -> ascenseur (montage de S165).
const GOLD = 'Gold:S227O132>S222O139';
const OR = {
  belt: 'Build_ConveyorBeltMk6_C_2145949360', // ligne d'or de S165 : ascenseur de la foreuse (75 m) -> premier relais
  pique: { x: -50736, y: -272465, z: 5797 }, // 15 m apres l'ascenseur
  sud: { x: 0.34, y: 0.94 }, // sortie laterale vers la pile 7
  versC31: { x: 0.254, y: 0.967 }, // bras du haut de la colonne vers la colonne 31
};
const LIFT_BOR = { at: W(-121500, 229400), haut: 180, bas: 90 };
// fer de S182 (Iron:S182O163>S222O139, 1 014 ; « go », 30/11/2026) : gisement pur BP_ResourceNode82 au bord sud de S181
// (S181 au nord, tout libre au sud a toutes les hauteurs). Foreuse Mk3 250 % sortie au sud -> colonne d'ascenseurs jusqu'a
// 95 m -> relais en ligne droite vers la colonne 2 de s181-s227 -> etage 15 de s181-s227 (c2 -> c10) -> relais au 8e rang
// des tetes du bout de s181-s227 (apres le charbon compacte, 95 m, au-dessus des autres) -> pile 7 etage 8 (105 m : passe
// au-dessus de l'ascenseur de l'or) de c36 a c29 a contre-sens -> ascenseur pose seul a l'est de celui de l'or (105 -> 59 m)
// -> branche est (e14) jusqu'a e1 -> repartiteur : ouest -> tete « minerai » de l'acier par le nord (4 m sous celle du
// charbon compacte) ; sud -> fer-bas (e8, e2 -> e7, pile de la plaine c0 -> c7) -> repartiteur de B1 (montage de S165) ->
// relais au-dessus de chaque tete, ascenseur.
const IRON = 'Iron:S182O163>S222O139';
const WL = (x, y, z) => ({ x: Math.round(x * 100 + 82789), y: Math.round(y * 100 - 498893), z: Math.round(z * 100 - 1700) }); // monde (m) -> bloc
const FER = {
  noeud: 'BP_ResourceNode82', at: { x: -162724, y: 182453, z: 713 }, // monde (uu)
  molette: 0, // sortie au sud (cap = molette + 90)
  // bras d'ascenseur sur les axes seulement (le 2e ascenseur refusait le biais, 30/11/2026) : R1 plein ouest de la colonne
  // (monde (-1 627,2 ; 1 835,7)), puis R1 -> colonne 2 de s181-s227 (51 m)
  versR1: { x: -1, y: 0 },
};
const LIFT_BFER = { at: W(-120500, 229400), haut: 180, bas: 90 };
// charbon compacte pour l'acier (cc:S207E187>S222O139, 43,2 ; ligne saturee, surplus au broyeur : rien n'est pris a S181) :
// repartiteur sur la ligne de la pile 6 a 6 m avant la colonne 39 (seule ligne a cet endroit, 121 m), droit au nord des tetes
// de l'acier -> ascenseur pose seul (121 -> 75 m) -> relais sous la pile 7 -> relais au nord de la tete du charbon
// compacte (70 m) -> tete, par le nord, 4 m au-dessus de l'arrivee du fer.
const CC = 'cc:S207E187>S222O139';
const LIFT_CC = { at: WL(-1240, 2249, 0), haut: -90, bas: 90 };
// cuivre de S166 (Copper:S166O94>S222O139, 459,2 ; « go », 30/11/2026) : gisement normal BP_ResourceNode127 a -37 m, juste
// sous la colonne 22 de la pile 6. Foreuse Mk3 250 % sortie a l'ouest, courant par un poteau Mk3 pose entre elle et le Mk1
// 2147070198 (113 m) ; colonne d'ascenseurs jusqu'a l'etage 5 de la pile 6 (129 m, impair : ligne du plan du troncon
// S166-S222) -> pile 6 c23 -> c40 -> droit au sud vers la colonne 28 de la pile 7 (etage 11) -> ascenseur pose seul au
// sud-ouest de c28 (111 -> 65 m) -> branche est (e17) -> pile de la plaine (e5, comme S165) jusqu'a c2 -> repartiteur de B3
// (montage de S165) -> relais au-dessus de chaque tete, ascenseur.
const COPPER = 'Copper:S166O94>S222O139';
const CU = { at: { x: -94265, y: 165842, z: -3735 }, molette: 90, versC23: { x: 0, y: 1 }, mk1: 'Build_PowerPoleMk1_C_2147070198', poteau: WL(-955, 1610, 0) };
const LIFT_BCU = { at: WL(-1195, 2297, 0), haut: -90, bas: 180 };
// calcaire de S250 pour le beton humide de B4 haut (Stone:S250O111>S222O139, 135,2 ; « go », 30/11/2026) : gisement impur
// BP_ResourceNode556 a -54 m, 140 m a l'est de la tete du calcaire de B4 haut (33 m, entree est, face a la branche est).
// Foreuse Mk3 250 % sortie au nord, colonne d'ascenseurs jusqu'a 33 m, relais, ligne droite d'est en ouest le long de
// y 2 466 (la tete), qui coupe la branche est a angle droit entre e4 et e5 sous ses etages, droit dans l'entree est de la
// tete (par la branche est : montee a la pile 7 et retour, ~400 m de detour). Courant : deux poteaux relais vers le poteau
// de B4 bas le plus proche (134 m).
const STONE = 'Stone:S250O111>S222O139';
const CA = {
  at: { x: -110522, y: 249722, z: -5380 }, molette: 180, versN: { x: 0, y: -1 },
  poteau: 'Build_PowerPoleMk3_C_2146037827', relais: [WL(-1150, 2497, -40), WL(-1195, 2497, -20)],
};
// Arrivees du nord par s181-s227, sorties a la colonne 9 (la colonne 10 est prise par les tetes du bout, et t0 y est a
// angle droit de la pile) vers t0 du tronc (« go », 30/11/2026, sur « le calcaire de S202, puis le cuivre de S186 »).
// Pieces de la sortie sur l'axe c9 -> t0 (monde : c9 (-1 498 ; 2 148,4), t0 (-1 478 ; 2 208), cap 71,5), 16 m apres c9 :
// calcaire au-dessus (77 m), cuivre a l'ouest de l'axe (69 -> 34 m), ascenseur du calcaire a l'est.
// calcaire de S202 (Stone:S202O157>S222O139, 1 200) : gisement pur BP_ResourceNode84, 50 m a l'est de la colonne 6 de
// s181-s227. Foreuse Mk3 250 % sortie au sud, colonne d'ascenseurs jusqu'a l'etage 6 de s181-s227 (77 m, libre), relais au
// sud (la colonne 7 est a 67 m de la colonne d'ascenseurs, trop loin pour un convoyeur) -> c7 -> c9 -> repartiteur
// « relais calcaire SP » : devant -> tronc etage 23 (silice-calcaire, 77 m, a plat) ; cote est -> ascenseur A calcaire
// (77 -> 39 m) -> tronc etage 4 (calcaire). Puis relais et raccords de S165 (bande commune bas calcaire ; silice 1).
const STONE202 = 'Stone:S202O157>S222O139';
const CA2 = { at: { x: -156729, y: 202160, z: 961 }, molette: 0 };
const LIFT_ACA = { at: WL(-1487.2, 2161.6, 0), haut: 161.5, bas: 71.5 };
// cuivre de S186 (Copper:S186O172>S222O139, 288,8) : sortie libre (Output2, vers l'est-nord-est, 13 m) du repartiteur de la
// ligne de cuivre de S165 juste apres sa foreuse (67 %). Colonne d'ascenseurs depuis cette sortie jusqu'a l'etage 2 de
// s181-s227 (69 m), bras du haut au sud-sud-est (axes de la colonne : ceux de la sortie) -> c2 -> c9 -> ascenseur A cuivre
// (69 -> 34 m) -> repartiteur « relais cuivre SP » : devant -> tronc etage 1 (cuivre-ouest), cote est -> etage 2
// (cuivre-est) ; puis relais et raccords de S165 (bande commune haut et bas minerai de cuivre).
const COPPER186 = 'Copper:S186O172>S222O139';
const CU2 = { sp: 'Build_ConveyorAttachmentSplitter_C_2146211669', sortie: 'Output2', versC2: { x: 0.37, y: 0.93 } };
const LIFT_ACU = { at: WL(-1498.6, 2165.4, 0), haut: -88, bas: 92 };
// soufre de S166 (Sulfur:S166O145>S222O139, 384, saut du plan ; « go » sur l'hologramme s222-soufre, 30/11/2026) : pile
// s222-soufre (s222-soufre-plan.js) a plat a 130 m depuis la sortie libre (Output3, cap 68) du repartiteur de la ligne de
// soufre de S165 juste apres sa foreuse ; descente au nord de s181-s227 (ascenseur pose seul 130 -> 93,5 m, puis colonne
// jusqu'a 57 m, bras au sud) ; ligne a 57 m sous s181-s227 -> repartiteur « relais soufre SP » : devant -> tronc etage 13
// (soufre-cellules -> entree -> U1c 2) ; cote est -> ascenseur B soufre (57 -> 37 m) -> tronc etage 3 (soufre-bande ->
// haut soufre de la bande commune). Relais et raccords de S165 aux tetes.
const SULFUR = 'Sulfur:S166O145>S222O139';
const SO = require('./s222-soufre-plan');
const SO_SP = 'Build_ConveyorAttachmentSplitter_C_2146199698';
const zSo = (e) => SO.BASE * 100 - 1700 + 300 + 200 * (e - 1);
const LIFT_ASO = { at: WL(SO.DESCENTE.x, SO.DESCENTE.y, 0), haut: -88, bas: 92 };
// cote est du repartiteur : a l'ouest, l'ascenseur etait sur le passage de la ligne du calcaire (etage 4, 40 m), qui entre
// dans t0 par le nord-est
const LIFT_BSO = { at: WL(-1467.15, 2185.2, 0), haut: 194, bas: 104 };
// couloir du soufre (s222-soufre-plan.js) : pied en l'air a 127 m (monde)
PILES.soufre = { nom: 's222-soufre', base: zSo(1) - 300, cols: SO.COLS.map((p) => WL(p.x, p.y, 0)) };
// rotors et dissipateurs de S181 (rot:S181O168>S222O139, 48 ; ds:S181O168>S222O139, 36 ; « go » sur l'hologramme
// s222-s181, 30/11/2026) : pile s181-sud (s222-s181-plan.js) le long de u 70 du repere de S181, pied en l'air a 78 m ;
// departs sans relais : cote ouest (Output3) du repartiteur SR des rotors -> c3 (etage 1, 81 m) ; sortie du collecteur des
// dissipateurs -> c0 (etage 3, 85 m) ; enchainees sur s181-s227 c2 (etages 8 et 10) jusqu'a c9 ; ascenseurs poses seuls
// a 33 m au sud de c9 (rotors 81 -> 59 m, dissipateurs 85 -> 49 m) ; tronc par t1 (etages 14 et 9 de S165) -> entree ->
// relais et raccords de S165 (U1b arrivee 2, PuB arrivee 2). Rotors : partage egal du repartiteur SR (48 / 48 au plan).
const ROT = 'rot:S181O168>S222O139', DS = 'ds:S181O168>S222O139';
const S181P = require('./s222-s181-plan');
const ROT_SR = 'Build_ConveyorAttachmentSplitter_C_2146272752', DS_COL = 'Build_ConveyorAttachmentMerger_C_2146308848';
// pied a 72 m : le repartiteur SR est enferme a 80 m par les deux lignes de rotors qui le nourrissent (u 88) ; sa sortie
// ouest descend par une colonne d'ascenseurs a 75 m (etage 1), sous la ligne des rotors A ; dissipateurs a l'etage 6 (85 m)
PILES.s181sud = { nom: 's181-sud', base: 7200 - 1700, cols: S181P.SUD.map((p) => WL(p.x, p.y, 0)) };
const ROT_BAS = { z: WL(0, 0, 75).z, sortie: { x: 0.37, y: 0.93 } }; // -u du repere de S181 (vers la pile)
const LIFT_AROT = { at: WL(S181P.A_ROT.x, S181P.A_ROT.y, 0), haut: -92, bas: 88 };
const LIFT_ADS = { at: WL(S181P.A_DS.x, S181P.A_DS.y, 0), haut: -82, bas: 98 };
// soufre de S284 (Sulfur:S284E35>S222O139, 300, chemin du plan par S264 / S270 / S257 / S227 ; « go » sur l'hologramme
// s222-s284, 01/12/2026) : foreuse Mk3 250 % sur le gisement impur BP_ResourceNode177 (zone chargee par une source de
// streaming, le gisement est a 1,6 km du joueur ; retiree apres la pose), sortie a l'ouest, colonne d'ascenseurs jusqu'a
// 95 m ; pile s284-soufre (s222-s284-plan.js) a plat a 95 m, pied en l'air a 92 m, enchainee sur l'etage 3 de la pile 7 a
// sa colonne 2 ; sortie de la pile 7 a c34 -> ascenseur pose seul 95 -> 57 m -> relais -> fusionneur prioritaire pose sur
// la ligne basse du soufre de S166 avant son repartiteur de partage (S284 prioritaire, trop-plein de S166 en appoint).
// Courant : 11 poteaux Mk3 en l'air a 60 m, 8 m au sud de la pile, depuis le Mk3 2147262342 du couloir sud (pres de la
// colonne 2 de la pile 7), le dernier a 32 m pres de la foreuse.
const S284 = 'Sulfur:S284E35>S222O139';
const SP4 = require('./s222-s284-plan');
const S284_NOEUD = { x: 34655, y: 284303, z: 905 }, S284_POLE0 = 'Build_PowerPoleMk3_C_2147262342';
PILES.s284 = { nom: 's284-soufre', base: 9200 - 1700, cols: SP4.COLS.map((p) => WL(p.x, p.y, 0)) };
// au nord-ouest de c34 (la pile y arrive vers le nord ; plein ouest, le convoyeur revenait en arriere, -0,43)
const LIFT_A284 = { at: WL(SP4.A284.x, SP4.A284.y, 0), haut: 52, bas: -128 };
const S284_POTEAUX = (() => {
  const a = SP4.P7C0, b = SP4.COLS[0], pts = [];
  for (let k = 0; k <= 10; k++) pts.push(WL(a.x + ((b.x - a.x) * k) / 10, a.y + ((b.y - a.y) * k) / 10 + 8, 60));
  return pts.concat([WL(334, 2858, 32)]);
})();
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
// bouts de s181-s227 cote S222 (relais poses par s181-couloirs, cap 68) : departs des lignes du tronc
const BOUT = { osc: 'Build_ConveyorAttachmentMerger_C_2145986141', quartz: 'Build_ConveyorAttachmentMerger_C_2145986101' };
// lignes par pile : id, etage, colonne d'entree, de sortie, depart, arrivee, lignes du plan portees
//   depart / arrivee : 'relais <cle>' (relais de ce script : sortie Output1 / entree tournee vers la colonne), 'tete <pile>
//   <f>' (entree libre Input1 d'une tete d'arrivee), 'pile:<nom>' (ligne chainee a la meme ligne de l'autre pile),
//   'acteur:<acteur>.<connecteur>'
const LIGNES = {
  // limiteurs (surplus des barres EM -> lia vers S90) et caterium (surplus du quickwire B -> Q2 puis Q1) : a contre-sens,
  // vers la branche est
  plaine: [
    ['em', 18, 6, 9, 'relais em', 'relais em SP', []],
    ['poutres', 22, 1, 9, 'relais poutres', 'tete PuB 0', []],
    ['limiteurs', 12, 3, 0, 'relais limiteurs', 'pile:s222-est', ['lia:S222O139>S90O198']],
    ['lca', 20, 1, 0, 'relais lca', 'pile:s222-est', []],
    ['or-bas', 7, 0, 0, 'pile:s222-est', 'relais or bas', [GOLD]],
    // sortie a c6 : le repartiteur de B1 est 2 m a l'est de c7, une sortie a c7 revenait en arriere (garde de forme)
    ['fer-bas', 8, 0, 6, 'pile:s222-est', 'relais fer B1', [IRON]],
    // etage 9 (49 m) : depuis l'etage 17 de la branche est (65 m), la descente vers l'etage 5 etait trop raide (0,71)
    ['cuivre', 9, 0, 2, 'pile:s222-est', 'relais cuivre B3', [COPPER]],
  ],
  // sortie a la colonne 1 (y 2 338) : entre e1 et e0, place pour deux colonnes d'ascenseurs l'une au nord de l'autre ;
  // la colonne e0 reste pour les minerais qui descendront de la pile 7
  est: [
    ['limiteurs', 12, 7, 1, 'pile:s222-plaine', 'relais B limiteurs', ['lia:S222O139>S90O198']],
    ['lca', 20, 7, 1, 'pile:s222-plaine', 'relais B lca', []],
    ['or', 9, 0, 3, 'sortie:B or', 'relais or B4', [GOLD]],
    ['or-bas', 7, 4, 7, 'relais or B4', 'pile:s222-plaine', [GOLD]],
    ['fer', 14, 0, 1, 'sortie:B fer', 'relais fer acier', [IRON]],
    ['fer-bas', 8, 2, 7, 'relais fer acier', 'pile:s222-plaine', [IRON]],
    ['cuivre', 17, 0, 7, 'sortie:B cuivre', 'pile:s222-plaine', [COPPER]],
  ],
  // indices du tronc : t0 = 0 ; c10 de S165 = 6, c11 = 7 (entree), c14 = 10 (Q2), c16 = 12 (quartz)
  tronc: [
    ['osc-transit', 17, 0, 7, 'acteur:' + BOUT.osc + '.Output1', 'pile:s222-entree', ['osc:S90O198>S222O139']],
    ['quartz-transit', 22, 0, 12, 'acteur:' + BOUT.quartz + '.Output1', 'relais quartz', ['RawQuartz:N144O172>S222O139']],
    ['lca', 20, 0, 10, 'sortie:A lca', 'relais lca Q2', []],
    // lignes de S165 (memes etages, memes sorties : c17 de S165 = 13, c16 = 12, c7 = 3) ; 'relais <cle>#<connecteur>' :
    // sortie nommee d'un repartiteur qui porte deux lignes
    ['cuivre-ouest', 1, 0, 13, 'relais cuivre SP#Output1', 'relais cuivre ouest', [COPPER186]],
    ['cuivre-est', 2, 0, 3, 'relais cuivre SP#Output3', 'relais cuivre est', [COPPER186]],
    ['calcaire', 4, 0, 13, 'sortie:A calcaire', 'relais calcaire', [STONE202]],
    ['silice-calcaire', 23, 0, 12, 'relais calcaire SP#Output1', 'relais silice calcaire', [STONE202]],
    ['soufre-bande', 3, 0, 3, 'sortie:B soufre', 'relais soufre bande', [SULFUR]],
    ['soufre-cellules', 13, 0, 7, 'relais soufre SP#Output1', 'pile:s222-entree', [SULFUR]],
    // rotors et dissipateurs de S181 : entree par t1 (colonne 1), depuis les ascenseurs de la sortie c9 de s181-s227
    ['rotors', 14, 1, 7, 'sortie:A rotors', 'pile:s222-entree', ['rot:S181O168>S222O139']],
    ['ds', 9, 1, 7, 'sortie:A ds', 'pile:s222-entree', ['ds:S181O168>S222O139']],
  ],
  entree: [
    ['osc-transit', 17, 0, 4, 'pile:s222-tronc', 'relais osc U1b', ['osc:S90O198>S222O139']],
    ['soufre-cellules', 13, 0, 3, 'pile:s222-tronc', 'relais soufre U1c', [SULFUR]],
    ['rotors', 14, 0, 4, 'pile:s222-tronc', 'relais rotors U1b', ['rot:S181O168>S222O139']],
    ['ds', 9, 0, 7, 'pile:s222-tronc', 'relais ds PuB', ['ds:S181O168>S222O139']],
  ],
  // couloir du soufre de S284 : bras du haut de la colonne d'ascenseurs de la foreuse -> etage 3 de la pile 7 (colonne 2)
  s284: [
    ['soufre-s284', 1, 0, 14, 'sortie:soufre S284 colonne haut', 'pile:couloir-sud-7', ['Sulfur:S284E35>S222O139']],
  ],
  // s181-sud (au sud de S181) : departs sans relais, enchainees sur s181-s227 (colonne 2)
  s181sud: [
    ['rotors-s222', 1, 3, 3, 'sortie:rotors S222 colonne bas', 'pile:s181-s227', ['rot:S181O168>S222O139']],
    ['ds-s222', 6, 0, 3, 'acteur:Build_ConveyorAttachmentMerger_C_2146308848.Output1', 'pile:s181-s227', ['ds:S181O168>S222O139']],
  ],
  // 'entree:<cle>' : entree libre d'une piece posee par une phase de ce script
  // depart : sortie de debordement du repartiteur intelligent qui remplace celui de S165 (raccord soufreDebordement)
  soufre: [
    ['soufre', 1, 0, 9, 'sortie:soufre SP0 intelligent', 'entree:A soufre', [SULFUR]],
  ],
};
const RELAIS = {
  // relais em de S165 (plaine (-74 400 ; -283 400), sortie vers la pile) ; relais poutres au meme modele, avant c1
  'relais em': { at: { x: -64100, y: -244700, z: zEt(18) }, cap: CAP.S },
  'relais poutres': { at: { x: -46100, y: -244700, z: zEt(22) }, cap: CAP.S },
  // devant les tetes de PuB, a l'etage des barres EM : sortie ouest -> PuB 1 (13 m, +4 m), cote nord -> U1b
  'relais em SP': { at: { x: -77800, y: -243695, z: zEt(18) }, cap: CAP.O, spl: true },
  // fabriques communes et bloc : relais de S165 a l'identique (nuke-s165-couloir.js RELAIS)
  'relais quartz': { at: { x: -98000, y: -269600, z: 4900 }, cap: CAP.E },
  'relais osc U1b': { at: { x: -89300, y: -251800, z: 4000 }, cap: CAP.O },
  'relais lca Q2': { at: { x: -93300, y: -269600, z: 5300 }, cap: CAP.E },
  // plaine : relais de S165 transposes (relais lca 1, relais limiteurs), sortie vers la pile
  'relais lca': { at: { x: -49900, y: -244700, z: zEt(20) }, cap: CAP.S },
  'relais limiteurs': { at: { x: -57900, y: -245900, z: zEt(12) }, cap: CAP.S },
  // transfert B : au nord de e1 (monde y 2 338), entree par le sud, sortie a l'ouest ; caterium 6 m au nord de e1, limiteurs
  // 12 m (sous le relais du caterium) : les deux colonnes d'ascenseurs l'une au nord de l'autre, aucune ligne ne passe
  // au-dessus de l'autre colonne
  'relais B limiteurs': { at: Object.assign(W(-121500, 232600), { z: zEt(12) }), cap: CAP.O },
  'relais B lca': { at: Object.assign(W(-121500, 233200), { z: zEt(20) }), cap: CAP.O },
  // or : repartiteur 4 m a l'ouest de la branche est, 12 m apres e3 (sortie sud = or-bas vers e4, ouest = B4 haut) ;
  // relais au-dessus de la tete de B4 bas (entree sud de la tete, ascenseur), entre par l'est
  'relais or B4': { at: { x: -39111, y: -256300, z: zEt(9) }, cap: CAP.S, spl: true },
  'relais or bas': { at: { x: -44900, y: -245900, z: zEt(7) }, cap: CAP.S },
  // fer : R1 entre la colonne de la foreuse et c2 de s181-s227 (95 m) ; relais au 8e rang des tetes de s181-s227
  'relais fer R1': { at: WL(-1665, 1835.7, 95), cap: 110 },
  'relais fer s227': { at: WL(-1418.5, 2194.5, 95), cap: 53 },
  // branche est : repartiteur 4 m a l'ouest, 7 m apres e1 ; relais au nord des tetes de l'acier (entree par l'est)
  'relais fer acier': { at: Object.assign(W(-121900, 234500), { z: zEt(14) }), cap: CAP.S, spl: true },
  'relais fer acier tete': { at: { x: -41200, y: -263900, z: 4900 }, cap: CAP.S },
  // B1 : repartiteur de S165 (plaine (-76 800 ; -277 000)) ; relais au-dessus des tetes bas et haut (entrees sud)
  'relais fer B1': { at: { x: -70500, y: -247100, z: zEt(8) }, cap: CAP.N, spl: true },
  'relais fer B1 bas': { at: { x: -71900, y: -248300, z: zEt(8) }, cap: CAP.S },
  'relais fer B1 haut': { at: { x: -69100, y: -249900, z: zEt(8) }, cap: CAP.S },
  // charbon compacte : le long de x -1 240 du monde, sous la pile 7 puis au nord de la tete
  'relais cc mid': { at: WL(-1240, 2297, 73), cap: CAP.S },
  'relais cc tete': { at: WL(-1240, 2344, 70), cap: CAP.S },
  // cuivre : repartiteur de S165 (plaine (-74 400 ; -295 000)) ; relais au-dessus des tetes bas et haut de B3
  'relais cuivre B3': { at: { x: -52500, y: -244700, z: zEt(9) }, cap: CAP.N, spl: true },
  'relais cuivre B3 bas': { at: { x: -53900, y: -245900, z: zEt(5) }, cap: CAP.S },
  'relais cuivre B3 haut': { at: { x: -51100, y: -246300, z: zEt(5) }, cap: CAP.S },
  // cuivre : c40 de la pile 6 -> ascenseur B cuivre faisait 56,6 m (56 au plus) : relais a mi-chemin, au sud de c40
  'relais cuivre p6': { at: WL(-1191, 2270, 120), cap: CAP.S },
  // calcaire de S250 : relais au nord de la colonne de la foreuse, sur l'axe de la tete (y 2 466), tourne a l'ouest
  'relais calcaire R1': { at: WL(-1108, 2466, 33), cap: CAP.O },
  // calcaire de S202 : relais au sud de la colonne d'ascenseurs, tourne vers c7 ; repartiteur de la sortie c9 -> t0
  'relais calcaire S202': { at: WL(-1567.3, 2062, 77), cap: 108 },
  'relais calcaire SP': { at: WL(-1492.9, 2163.5, 77), cap: 71.5, spl: true },
  // cuivre de S186 : repartiteur au pied de l'ascenseur A cuivre (bras au sud, 35 m : a 34 m, le convoyeur de 4 m etait
  // trop raide), a l'etage 2 du tronc
  'relais cuivre SP': { at: WL(-1498.6, 2170.5, 35), cap: 92, spl: true },
  // bande commune et silice : relais de S165 a l'identique (nuke-s165-couloir.js RELAIS)
  'relais cuivre ouest': { at: { x: -100600, y: -268400, z: 1600 }, cap: CAP.E },
  'relais cuivre est': { at: { x: -74000, y: -270400, z: 1800 }, cap: CAP.S },
  'relais calcaire': { at: { x: -101000, y: -270000, z: 2200 }, cap: CAP.S },
  'relais silice calcaire': { at: { x: -98400, y: -269600, z: 5300 }, cap: CAP.E },
  // soufre de S166 : repartiteur du partage (devant -> t0 etage 13, ouest -> ascenseur B soufre) ; relais de S165
  'relais soufre SP': { at: WL(SO.PARTAGE.x, SO.PARTAGE.y, SO.PARTAGE.z), cap: 104, spl: true },
  'relais soufre bande': { at: { x: -75000, y: -270400, z: 2000 }, cap: CAP.S },
  'relais soufre U1c': { at: { x: -89300, y: -257005, z: 4000 }, cap: CAP.O },
  // rotors et dissipateurs de S181 : relais de S165 a l'identique (bout de l'entree -> U1b 2, PuB 2)
  'relais rotors U1b': { at: { x: -89300, y: -253305, z: 4200 }, cap: CAP.O },
  'relais ds PuB': { at: { x: -86400, y: -242995, z: 3200 }, cap: CAP.E },
};

const lireEtat = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const pileState = (nom) => lireEtat('nuke-s222-' + nom + '-pile-state.json');
// tete d'une arrivee : premiere pile (entree libre), ou derniere (der : sortie libre, bout de l'arrivee)
const tete = (nom, f, der) => { const s = pileState(nom), n = Object.keys(s.parts).filter((k) => k.startsWith('arrivee ' + f + ' pile ')).length; return s.parts['arrivee ' + f + ' pile ' + (der ? n - 1 : 0)]; };
const SOFT = 'FGCDEncroachingSoftClearance';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dirv = (y) => ({ x: Math.cos((y * Math.PI) / 180), y: Math.sin((y * Math.PI) / 180) });
async function sortiePile(nom) {
  const s = pileState(nom);
  for (const k of Object.keys(s.parts).filter((x) => x.startsWith('collecteur'))) if ((await call('connections', s.parts[k])).some((c) => c.direction === 'output' && !c.connected)) return s.parts[k];
  throw new Error(nom + ' : aucune sortie libre au collecteur');
}

// --- raccords ----------------------------------------------------------------------------------------------------------
function raccords(T) {
  const { trajet, lien } = T, Rl = (k) => P.A(k);
  return {
    // plaine -> relais d'entree de la pile (chemins de S165 transposes ; poutres : nouvelle ligne)
    async plaine() {
      await trajet('em plaine', await sortiePile('barres-em'), 'S', [{ x: -64100, y: -252100, z: 4800 }, { x: -64100, y: -248300, z: 4900 }], Rl('relais em'), 'N', { dir0: 'O' });
      await trajet('poutres plaine', await sortiePile('poutres'), 'N', [{ x: -44900, y: -255800, z: 4800 }, { x: -46100, y: -255800, z: 4800 }, { x: -46100, y: -249000, z: zEt(22) }], Rl('relais poutres'), 'N');
    },
    // repartiteur des barres EM -> PuB arrivee 1 (par l'est) et U1b arrivee 0 (chemin de S165 « em PuB » parcouru a
    // l'envers, relais sous la tete, ascenseur)
    async bloc() {
      await lien('em SP > PuB 1', Rl('relais em SP'), 'O', tete('PuB', 1), 'E');
      await trajet('em U1b', Rl('relais em SP'), 'N', [
        { x: -77800, y: -244500, z: 5000 }, { x: -89300, y: -244500, z: 5000 }, { x: -89300, y: -252605, z: 5000 }, { x: -90400, y: -252605, z: 5000 },
      ], tete('U1b', 0), 'O', { finLift: true });
      // oscillateurs : raccord « osc U1b » de S165 (relais au bout de l'entree -> sous la tete -> ascenseur)
      await trajet('osc U1b', Rl('relais osc U1b'), 'O', [{ x: -91600, y: -251800, z: 4000 }, { x: -91600, y: -252605, z: 4000 }], tete('U1b', 1), 'O', { finLift: true });
    },
    // fabriques communes : raccords de S165 (relais au bout du tronc -> tete de la pile) ; caterium : une seule ligne,
    // vers Q2, le surplus du bout de l'arrivee de Q2 chaine vers Q1 (comme quickwire A -> B dans la plaine)
    async communes() {
      await lien('quartz > silice', Rl('relais quartz'), 'E', tete('silice', 0), 'O');
      await lien('lca Q2 > tete', Rl('relais lca Q2'), 'E', tete('quickwire-Q2', 1), 'O');
      // sortie est de la tete de Q2 -> entree ouest de la tete de Q1, 105 m sur y -269 600 a +70 m (un relais au milieu)
      await trajet('chaine lca Q2 > Q1', tete('quickwire-Q2', 1, true), 'E', [{ x: -85850, y: -269600, z: 5300 }], tete('quickwire-Q1', 1), 'O');
    },
    // plaine : surplus des barres EM (limiteurs) et du quickwire B (caterium) -> relais d'entree de la pile (chemins de
    // S165 « limiteurs plaine » et « lca 1 » transposes, sans repartiteur : une seule ligne de caterium)
    async sorties() {
      await trajet('lca plaine', tete('quickwire-B', 1, true), 'S', [{ x: -49900, y: -250050, z: 5300 }], Rl('relais lca'), 'N');
      await trajet('limiteurs plaine', tete('barres-em', 1, true), 'S', [{ x: -57900, y: -252900, z: 5300 }, { x: -57900, y: -245900, z: 5300 }], Rl('relais limiteurs'), 'E', { dir0: 'E', finLift: true });
    },
    // transfert B : colonne d'ascenseurs bras contre bras accrochee a la sortie du relais, jusqu'a l'etage de la ligne dans
    // la pile 7, bras du haut vers l'ouest (colonne 29) ; le bras libre est le depart de la ligne de la pile 7
    async transfertB() {
      for (const [k, sens] of [['limiteurs', 'O'], ['lca', 'O']]) {
        const cle = 'B ' + k + ' haut';
        if (P.st.actors[cle]) { console.log(cle.padEnd(44), 'deja pose', short(P.st.actors[cle])); continue; }
        if (P.DRY) { console.log(('B ' + k).padEnd(44), 'colonne de', zEt(k === 'lca' ? 20 : 12) / 100 + 17, 'a', zP7(P7[k]) / 100 + 17, 'm (posee en jeu, pas d\'essai a blanc)'); continue; }
        const r = Rl('relais B ' + k), o = (await call('connections', r)).filter((c) => c.direction === 'output');
        const v = dirv(CAP[sens]), out = o.sort((a, b) => (b.normal.x * v.x + b.normal.y * v.y) - (a.normal.x * v.x + a.normal.y * v.y))[0];
        P.st.actors[cle] = await T.colonne('B ' + k, r, sens, out.location.z, zP7(P7[k]), 'O');
        P.save();
      }
    },
    // transfert A : ascenseurs poses seuls (entree en haut, bras vers la colonne 36 de la pile 7) : caterium (bas vers t0
    // du tronc) et limiteurs (bas droit dans la tete lia)
    async transfertA() {
      await descente('A lca', LIFT_A, zEt(20), zP7(P7.lca));
      await descente('A limiteurs', LIFT_AL, LIFT_AL.zBas, zP7(P7.limiteurs));
    },
    // or : repartiteur pose sur le convoyeur de la ligne d'or de S165 (buildAim sur le convoyeur : le jeu le coupe et le
    // raccorde), colonne d'ascenseurs de sa sortie sud jusqu'a l'etage 2 de la pile 7 (bras vers la colonne 31)
    async orDepart() {
      if (!P.st.actors['or SP0']) {
        const at = OR.pique, vise = { x: at.x, y: at.y, z: at.z + 300 };
        const pre = await call('buildAim', REC.splitter, vise, at, { onActor: PRE + OR.belt, dryRun: true });
        console.log('or SP0'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '');
        if (P.DRY) return;
        const r = await call('buildAim', REC.splitter, vise, at, { onActor: PRE + OR.belt });
        if (!r.built) throw new Error('or SP0 non construit ' + JSON.stringify(r).slice(0, 200));
        P.st.actors['or SP0'] = r.actor; P.save();
        console.log('or SP0'.padEnd(44), 'construit', short(r.actor));
      }
      if (P.st.actors['or colonne haut']) { console.log('or colonne'.padEnd(44), 'deja posee'); return; }
      const sp = P.st.actors['or SP0'], sc = (c) => c.normal.x * OR.sud.x + c.normal.y * OR.sud.y;
      const o = (await call('connections', sp)).filter((c) => c.direction === 'output' && !c.connected).sort((a, b) => sc(b) - sc(a))[0];
      if (!o || sc(o) < 0.8) throw new Error('or SP0 : pas de sortie libre vers la pile 7');
      P.st.actors['or colonne haut'] = await T.colonne('or colonne', sp, o.name, o.location.z, zP7(2), OR.versC31);
      P.save();
    },
    async orB() { await descente('B or', LIFT_BOR, zEt(9), zP7(2)); },
    // tetes de B4 : haut par son entree est (relais au-dessus, ascenseur), bas par son entree sud (relais au-dessus, ascenseur)
    async orB4() {
      const pl = lireEtat('nuke-s222-plaine-state.json').actors;
      await trajet('or B4 haut', Rl('relais or B4'), 'O', [{ x: -42100, y: -255500, z: zEt(9) }], pl['B4 haut minerai caterium tete'], 'E', { finLift: true, dir0: 'S' });
      await lien('or B4 bas', Rl('relais or bas'), 'S', pl['B4 bas minerai caterium tete'], 'S', true);
    },
    // fer : foreuse (3 eclats, 250 %), cable au poteau bas le plus proche, colonne d'ascenseurs de sa sortie jusqu'a 95 m,
    // convoyeur droit jusqu'a R1
    async ferForeuse() {
      if (!P.st.actors['fer foreuse']) {
        const N = R.local(FER.at), aim = [{ x: N.x, y: N.y, z: N.z + 1000 }, { x: N.x, y: N.y, z: N.z - 1000 }];
        const pre = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { dryRun: true, scrollRotation: FER.molette });
        console.log('fer foreuse'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '');
        if (P.DRY || (pre.blocking || []).length) return;
        const r = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { scrollRotation: FER.molette });
        if (!r.built) throw new Error('fer foreuse non construite ' + JSON.stringify(r.blocking || r).slice(0, 200));
        P.st.actors['fer foreuse'] = r.actor; P.save();
        await call('addShards', r.actor, 3);
        const s = await call('setClock', r.actor, 2.5);
        console.log('fer foreuse'.padEnd(44), 'construite', short(r.actor), 'cadence', s.pendingPotential);
      }
      const F = P.st.actors['fer foreuse'];
      if (!P.st.actors['fer cable']) {
        const db = require('./usine-db').open(), A = FER.at;
        const poles = db.prepare("select path, x, y, z from piece where retire_t is null and classe like 'Build_PowerPole%' and x between ? and ? and y between ? and ? and z < ?").all(A.x - 6000, A.x + 6000, A.y - 6000, A.y + 6000, A.z + 4000)
          .sort((a, b) => Math.hypot(a.x - A.x, a.y - A.y, a.z - A.z) - Math.hypot(b.x - A.x, b.y - A.y, b.z - A.z));
        for (const p of poles) {
          const w = await call('wire', p.path, F, {});
          if (w.built) { P.st.actors['fer cable'] = w.actor || p.path; P.save(); console.log('fer cable'.padEnd(44), 'pose vers', short(p.path), Math.round(Math.hypot(p.x - A.x, p.y - A.y, p.z - A.z) / 100) + ' m'); break; }
          console.log('fer cable'.padEnd(44), short(p.path), 'refuse', JSON.stringify(w.blocking || w).slice(0, 100));
        }
        if (!P.st.actors['fer cable']) throw new Error('fer : aucun poteau ne prend le cable');
      }
      const m = await call('machine', F);
      console.log('fer foreuse'.padEnd(44), 'courant', m.power && m.power.hasPower ? 'oui' : 'NON', '| cadence', m.currentPotential);
      if (!P.st.actors['fer colonne haut']) {
        const o = (await call('connections', F)).find((c) => c.direction === 'output');
        console.log('fer foreuse sortie'.padEnd(44), o.name, 'n(' + o.normal.x.toFixed(2) + ',' + o.normal.y.toFixed(2) + ')', (o.location.z / 100 + 17).toFixed(1), 'm');
        P.st.actors['fer colonne haut'] = await T.colonne('fer colonne', F, o.name, o.location.z, RELAIS['relais fer R1'].at.z, FER.versR1);
        P.save();
      }
      const top = P.st.actors['fer colonne haut'];
      const out = (await call('connections', top)).find((c) => c.direction === 'output' && !c.connected);
      if (out) await lien('fer colonne > R1', top, out.name, Rl('relais fer R1'), 'E');
    },
    async ferB() { await descente('B fer', LIFT_BFER, zEt(14), zP7(8)); },
    // tete « minerai » de l'acier (entree nord) : repartiteur de la branche -> relais au nord de la tete -> tete
    async ferAcier() {
      await lien('fer acier > relais', Rl('relais fer acier'), 'O', Rl('relais fer acier tete'), 'E');
      await lien('fer acier > tete', Rl('relais fer acier tete'), 'S', tete('acier', 0), 'N');
    },
    // B1 : repartiteur -> relais au-dessus des tetes bas (ouest) et haut (est) -> ascenseur dans l'entree sud de chaque tete
    async ferB1() {
      const pl = lireEtat('nuke-s222-plaine-state.json').actors;
      await lien('fer B1 > relais bas', Rl('relais fer B1'), 'O', Rl('relais fer B1 bas'), 'E');
      await lien('fer B1 bas', Rl('relais fer B1 bas'), 'S', pl['B1 bas minerai fer tete'], 'S', true);
      await lien('fer B1 > relais haut', Rl('relais fer B1'), 'E', Rl('relais fer B1 haut'), 'O');
      await lien('fer B1 haut', Rl('relais fer B1 haut'), 'S', pl['B1 haut minerai fer tete'], 'S', true);
    },
    // charbon compacte : repartiteur pose sur la ligne de la pile 6 (troncon c38 > c39, 6 m avant c39), ascenseur pose seul
    // de sa sortie sud, puis relais -> tete du charbon compacte de l'acier (entree nord)
    async cc() {
      const lay6 = JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-couloir-sud-6.json'), 'utf8'));
      const s6 = JSON.parse(fs.readFileSync(path.join(__dirname, 'pile-couloir-sud-6-state.json'), 'utf8'));
      const a = lay6.colonnes[38], b = lay6.colonnes[39], L = Math.hypot(b.x - a.x, b.y - a.y), t = (L - 600) / L;
      const zE1 = (lay6.colonnes[39].base || 11800) + 300 - 1700;
      const at = R.local({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: zE1 + 1700 });
      if (!P.st.actors['cc SP']) {
        const belt = s6.lignes.cc[39], vise = { x: at.x, y: at.y, z: at.z + 300 };
        const pre = await call('buildAim', REC.splitter, vise, at, { onActor: PRE + short(belt), dryRun: true });
        console.log('cc SP'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '', short(belt));
        if (P.DRY) return;
        const r = await call('buildAim', REC.splitter, vise, at, { onActor: PRE + short(belt) });
        if (!r.built) throw new Error('cc SP non construit ' + JSON.stringify(r).slice(0, 200));
        P.st.actors['cc SP'] = r.actor; P.save();
        console.log('cc SP'.padEnd(44), 'construit', short(r.actor));
      }
      const sp = P.st.actors['cc SP'];
      const o = (await call('connections', sp)).filter((c) => c.direction === 'output' && !c.connected).sort((p, q) => q.normal.y - p.normal.y)[0];
      if (!o || o.normal.y < 0.8) throw new Error('cc SP : pas de sortie libre vers le sud');
      const L2 = Object.assign({}, LIFT_CC, { at: { x: Math.round(o.location.x), y: Math.round(o.location.y + 500), z: 0 } });
      await descente('cc descente', L2, WL(0, 0, 75).z, o.location.z);
      await lien('cc SP > descente', sp, o.name, Rl('cc descente'), 'N');
      await lien('cc descente > mid', Rl('cc descente'), 'S', Rl('relais cc mid'), 'N');
      await lien('cc mid > tete', Rl('relais cc mid'), 'S', Rl('relais cc tete'), 'N');
      await lien('cc tete > acier', Rl('relais cc tete'), 'S', tete('acier', 1), 'N');
    },
    // cuivre : foreuse (3 eclats, 250 %), poteau Mk3 relais vers le Mk1 du reseau, colonne jusqu'a l'etage 5 de la pile 6
    async cuivreForeuse() {
      if (!P.st.actors['cuivre foreuse']) {
        const N = R.local(CU.at), aim = [{ x: N.x, y: N.y, z: N.z + 1000 }, { x: N.x, y: N.y, z: N.z - 1000 }];
        const pre = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { dryRun: true, scrollRotation: CU.molette });
        console.log('cuivre foreuse'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '');
        if (!P.DRY && !(pre.blocking || []).length) {
          const r = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { scrollRotation: CU.molette });
          if (!r.built) throw new Error('cuivre foreuse non construite ' + JSON.stringify(r.blocking || r).slice(0, 200));
          P.st.actors['cuivre foreuse'] = r.actor; P.save();
          await call('addShards', r.actor, 3);
          const s = await call('setClock', r.actor, 2.5);
          console.log('cuivre foreuse'.padEnd(44), 'construite', short(r.actor), 'cadence', s.pendingPotential);
        }
      }
      const pot = await P.build('cuivre poteau', REC.pole, CU.poteau, 0, AIR);
      if (P.DRY) return;
      const F = P.st.actors['cuivre foreuse'];
      if (!P.st.actors['cuivre cables']) {
        for (const [a, b] of [[PRE + CU.mk1, pot], [pot, F]]) {
          const w = await call('wire', a, b, {});
          if (!w.built) throw new Error('cable ' + short(a) + ' > ' + short(b) + ' refuse ' + JSON.stringify(w.blocking || w).slice(0, 120));
          console.log('cuivre cable'.padEnd(44), short(a), '>', short(b));
        }
        P.st.actors['cuivre cables'] = 'ok'; P.save();
      }
      const m = await call('machine', F);
      console.log('cuivre foreuse'.padEnd(44), 'courant', m.power && m.power.hasPower ? 'oui' : 'NON', '| cadence', m.currentPotential);
      if (!P.st.actors['cuivre colonne haut']) {
        const o = (await call('connections', F)).find((c) => c.direction === 'output');
        console.log('cuivre foreuse sortie'.padEnd(44), o.name, 'n(' + o.normal.x.toFixed(2) + ',' + o.normal.y.toFixed(2) + ')', (o.location.z / 100 + 17).toFixed(1), 'm');
        P.st.actors['cuivre colonne haut'] = await T.colonne('cuivre colonne', F, o.name, o.location.z, 11800 - 1700 + 300 + 200 * 4, CU.versC23);
        P.save();
      }
    },
    async cuivreB() {
      await descente('B cuivre', LIFT_BCU, zEt(17), zP7(11));
      await lien('cuivre p6 > B', Rl('relais cuivre p6'), 'S', Rl('B cuivre'), 'N');
    },
    async cuivreB3() {
      const pl = lireEtat('nuke-s222-plaine-state.json').actors;
      await lien('cuivre B3 > relais bas', Rl('relais cuivre B3'), 'O', Rl('relais cuivre B3 bas'), 'E');
      await lien('cuivre B3 bas', Rl('relais cuivre B3 bas'), 'S', pl['B3 bas minerai cuivre tete'], 'S', true);
      await lien('cuivre B3 > relais haut', Rl('relais cuivre B3'), 'E', Rl('relais cuivre B3 haut'), 'O');
      await lien('cuivre B3 haut', Rl('relais cuivre B3 haut'), 'S', pl['B3 haut minerai cuivre tete'], 'S', true);
    },
    // calcaire de S250 : foreuse (3 eclats, 250 %), deux poteaux relais vers B4 bas, colonne jusqu'a 33 m (bras au nord)
    async calcaireForeuse() {
      if (!P.st.actors['calcaire foreuse']) {
        const N = R.local(CA.at), aim = [{ x: N.x, y: N.y, z: N.z + 1000 }, { x: N.x, y: N.y, z: N.z - 1000 }];
        const pre = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { dryRun: true, scrollRotation: CA.molette });
        console.log('calcaire foreuse'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '');
        if (!P.DRY && !(pre.blocking || []).length) {
          const r = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { scrollRotation: CA.molette });
          if (!r.built) throw new Error('calcaire foreuse non construite ' + JSON.stringify(r.blocking || r).slice(0, 200));
          P.st.actors['calcaire foreuse'] = r.actor; P.save();
          await call('addShards', r.actor, 3);
          const s = await call('setClock', r.actor, 2.5);
          console.log('calcaire foreuse'.padEnd(44), 'construite', short(r.actor), 'cadence', s.pendingPotential);
        }
      }
      const pots = [];
      for (const [i, at] of CA.relais.entries()) pots.push(await P.build('calcaire poteau ' + (i + 1), REC.pole, at, 0, AIR));
      if (P.DRY) return;
      const F = P.st.actors['calcaire foreuse'];
      if (!P.st.actors['calcaire cables']) {
        for (const [a, b] of [[PRE + CA.poteau, pots[1]], [pots[1], pots[0]], [pots[0], F]]) {
          const w = await call('wire', a, b, {});
          if (!w.built) throw new Error('cable ' + short(a) + ' > ' + short(b) + ' refuse ' + JSON.stringify(w.blocking || w).slice(0, 120));
          console.log('calcaire cable'.padEnd(44), short(a), '>', short(b));
        }
        P.st.actors['calcaire cables'] = 'ok'; P.save();
      }
      const m = await call('machine', F);
      console.log('calcaire foreuse'.padEnd(44), 'courant', m.power && m.power.hasPower ? 'oui' : 'NON');
      if (!P.st.actors['calcaire colonne haut']) {
        const o = (await call('connections', F)).find((c) => c.direction === 'output');
        console.log('calcaire foreuse sortie'.padEnd(44), o.name, 'n(' + o.normal.x.toFixed(2) + ',' + o.normal.y.toFixed(2) + ')', (o.location.z / 100 + 17).toFixed(1), 'm');
        P.st.actors['calcaire colonne haut'] = await T.colonne('calcaire colonne', F, o.name, o.location.z, RELAIS['relais calcaire R1'].at.z, CA.versN);
        P.save();
      }
    },
    // colonne -> relais R1 (sur l'axe de la tete) -> ouest le long de y 2 466 -> entree est de la tete du calcaire de B4 haut
    async calcaireB4() {
      const pl = lireEtat('nuke-s222-plaine-state.json').actors;
      const top = P.A('calcaire colonne haut');
      if (top && !P.DRY) {
        const out = (await call('connections', top)).find((c) => c.direction === 'output' && !c.connected);
        if (out) await lien('calcaire colonne > R1', top, out.name, Rl('relais calcaire R1'), 'S');
      }
      await trajet('calcaire B4', Rl('relais calcaire R1'), 'O', [WL(-1154, 2466, 33), WL(-1200, 2466, 33)], pl['B4 haut calcaire tete'], 'E');
    },
    async lia() {
      const a = Rl('A limiteurs');
      const b = (await call('connections', a)).find((c) => c.direction === 'output');
      await lien('A limiteurs > lia', a, b.name, PRE + LIA, 'Input1');
    },
    // calcaire de S202 : foreuse, cable, colonne d'ascenseurs de sa sortie sud jusqu'a l'etage 6 de s181-s227 (bras au
    // sud) -> relais au sud, tourne vers c7
    async calcaireS202Foreuse() {
      const F = await foreuse('calcaire S202', CA2);
      if (!F) return;
      if (!P.st.actors['calcaire S202 colonne haut']) {
        const o = (await call('connections', F)).find((c) => c.direction === 'output');
        console.log('calcaire S202 foreuse sortie'.padEnd(44), o.name, 'n(' + o.normal.x.toFixed(2) + ',' + o.normal.y.toFixed(2) + ')', (o.location.z / 100 + 17).toFixed(1), 'm');
        P.st.actors['calcaire S202 colonne haut'] = await T.colonne('calcaire S202 colonne', F, o.name, o.location.z, RELAIS['relais calcaire S202'].at.z, 'S');
        P.save();
      }
      const top = P.st.actors['calcaire S202 colonne haut'];
      const out = (await call('connections', top)).find((c) => c.direction === 'output' && !c.connected);
      if (out) await lien('calcaire S202 colonne > relais', top, out.name, Rl('relais calcaire S202'), 'N');
    },
    // sortie c9 : repartiteur -> cote est -> ascenseur A calcaire (77 -> 39 m), bras du bas vers t0 (etage 4 du tronc)
    async calcaireS202A() {
      await descente('A calcaire', LIFT_ACA, zEt(4), zEt(23));
      if (P.DRY) return;
      const sp = Rl('relais calcaire SP'), A = Rl('A calcaire');
      await lien('calcaire SP > A', sp, await ioVers(sp, 'output', LIFT_ACA.haut + 180), A, await ioVers(A, 'input', LIFT_ACA.haut));
    },
    // cuivre de S186 : colonne d'ascenseurs accrochee a la sortie libre du repartiteur de S165, jusqu'a l'etage 2 de
    // s181-s227 (69 m), bras du haut vers c2
    async cuivreS186Colonne() {
      if (P.st.actors['cuivre S186 colonne haut']) { console.log('cuivre S186 colonne'.padEnd(44), 'deja posee', short(P.st.actors['cuivre S186 colonne haut'])); return; }
      const sp = P.st.actors['cuivre SP0 intelligent'] || PRE + CU2.sp, o = (await call('connections', sp)).find((c) => c.name === CU2.sortie);
      if (!o || o.connected) throw new Error('cuivre S186 : sortie ' + CU2.sortie + ' du repartiteur de S165 absente ou prise');
      console.log('cuivre S186 colonne'.padEnd(44), 'depuis', CU2.sortie, 'n(' + o.normal.x.toFixed(2) + ',' + o.normal.y.toFixed(2) + ')', (o.location.z / 100 + 17).toFixed(1), '->', zS227(2) / 100 + 17, 'm', P.DRY ? '(posee en jeu, pas d\'essai a blanc)' : '');
      if (P.DRY) return;
      P.st.actors['cuivre S186 colonne haut'] = await T.colonne('cuivre S186 colonne', sp, CU2.sortie, o.location.z, zS227(2), CU2.versC2);
      P.save();
    },
    // sortie c9 : ascenseur A cuivre (69 -> 34 m, bras du bas au sud) -> repartiteur (entree nord)
    async cuivreS186A() {
      await descente('A cuivre', LIFT_ACU, WL(0, 0, 34).z, zS227(2));
      if (P.DRY) return;
      const a = Rl('A cuivre'), b = (await call('connections', a)).find((c) => c.direction === 'output' && !c.connected);
      if (b) await lien('A cuivre > SP', a, b.name, Rl('relais cuivre SP'), 'N');
    },
    // bande commune et silice : raccords de S165 (relais au bout du tronc -> tete)
    async communesNord() {
      const c = lireEtat('nuke-s222-communes-state.json').actors;
      await lien('cuivre ouest > tete', Rl('relais cuivre ouest'), 'E', c['haut minerai cuivre tete'], 'O');
      await trajet('communes cuivre est', Rl('relais cuivre est'), 'S', [{ x: -74000, y: -265600, z: 1800 }, { x: -74000, y: -265600, z: -1600 }], c['bas minerai cuivre tete'], 'E');
      await trajet('communes calcaire', Rl('relais calcaire'), 'S', [{ x: -101000, y: -265600, z: 2200 }, { x: -101000, y: -265600, z: -1600 }], c['bas calcaire tete'], 'O');
      await lien('silice calcaire > silice', Rl('relais silice calcaire'), 'E', tete('silice', 1), 'O');
    },
    // soufre de S166 : ascenseur pose seul au bout du couloir (130 -> 93,5 m, entree vers c9), colonne de son bras du bas
    // jusqu'a 57 m (bras au sud) -> repartiteur du partage (entree nord)
    async soufreDescente() {
      await descente('A soufre', LIFT_ASO, WL(0, 0, 93.5).z, zSo(1));
      if (P.DRY) return;
      if (!P.st.actors['soufre descente bas']) {
        const a = Rl('A soufre'), o = (await call('connections', a)).find((c) => c.direction === 'output' && !c.connected);
        if (!o) throw new Error('A soufre : aucune sortie libre');
        P.st.actors['soufre descente bas'] = await T.colonne('soufre descente', a, o.name, o.location.z, WL(0, 0, 57).z, 'S');
        P.save();
      }
      const b = P.st.actors['soufre descente bas'], out = (await call('connections', b)).find((c) => c.direction === 'output' && !c.connected);
      if (out) await lien('soufre descente > SP', b, out.name, Rl('relais soufre SP'), 'N');
    },
    // partage : cote ouest -> ascenseur B soufre (57 -> 37 m), bras du bas vers t0 (etage 3 du tronc)
    async soufreB() {
      await descente('B soufre', LIFT_BSO, zEt(3), zEt(13));
      if (P.DRY) return;
      const sp = Rl('relais soufre SP'), B = Rl('B soufre');
      await lien('soufre SP > B', sp, await ioVers(sp, 'output', LIFT_BSO.haut + 180), B, await ioVers(B, 'input', LIFT_BSO.haut));
    },
    // seul le trop-plein de la foreuse de S166 va a S222 (utilisateur, 30/11/2026 : « seul l'overflow de s166 doit etre
    // redirige sur s22[2] ») : le repartiteur ordinaire de S165 (deux sorties vers S165, la troisieme vers le couloir du
    // soufre) est remplace par un repartiteur intelligent au meme point et au meme cap (montage de cuivre-filactif.js
    // debordement : on ne raccorde jamais apres coup un convoyeur deja construit) : repartiteur et ses quatre convoyeurs
    // demontes, convoyeurs neufs vers les memes connecteurs, regles Output1 / Output2 = tout (S165), Output3 = debordement
    // (S222). Etats tenus a jour : gisements-s165-state.json, pile-s222-soufre-state.json, plan de la pile.
    async soufreDebordement() {
      const c = P.st.debordement = P.st.debordement || {};
      const S0 = PRE + SO_SP;
      const vers = async (cn) => { const [a, n] = [cn.slice(0, cn.lastIndexOf('.')), cn.slice(cn.lastIndexOf('.') + 1)]; const x = (await call('connections', a)).find((k) => k.name === n); return x && x.connected ? x.to : null; };
      const acteur = (cn) => cn.slice(0, cn.lastIndexOf('.'));
      if (!c.sorties) {
        const cs = await call('connections', S0);
        const bIn = acteur(cs.find((k) => k.name === 'Input1').to);
        const sorties = [];
        for (const o of cs.filter((k) => /^Output/.test(k.name) && k.connected)) { const b = acteur(o.to); sorties.push({ sortie: o.name, belt: b, dest: await vers(b + '.ConveyorAny1') }); }
        const pose = await call('pose', S0);
        Object.assign(c, { repartiteur: S0, at: pose.location, cap: Math.round(pose.rotation.yaw), convoyeurEntree: bIn, amont: await vers(bIn + '.ConveyorAny0'), sorties });
        P.save();
      }
      console.log('soufre SP0'.padEnd(44), short(c.repartiteur), 'cap', c.cap, '| amont', short(c.amont));
      for (const s of c.sorties) console.log('   ' + s.sortie.padEnd(8), short(s.belt), '->', short(s.dest));
      if (c.sorties.length !== 3 || !c.sorties.some((s) => s.sortie === 'Output3' && /PoleStackable|ConveyorBelt/.test(s.dest || ''))) throw new Error('soufre SP0 : montage inattendu');
      if (P.DRY) return;
      for (const [flag, a] of [['demonte', c.repartiteur], ['entreeDemontee', c.convoyeurEntree], ...c.sorties.map((s) => ['demonte ' + s.sortie, s.belt])]) {
        if (c[flag]) continue;
        const r = await call('dismantle', a, true);
        if (!r.dismantled) throw new Error('demontage ' + short(a) + ' : ' + JSON.stringify(r).slice(0, 120));
        c[flag] = true; P.save(); console.log('soufre SP0'.padEnd(44), 'demonte', short(a));
        await sleep(300);
      }
      if (!P.st.actors['soufre SP0 intelligent']) {
        const at = { x: Math.round(c.at.x), y: Math.round(c.at.y), z: Math.round(c.at.z) }, OK = [SOFT, 'FGCDInvalidFloor'];
        const pre = await call('build', REC.smart, at, c.cap, { dryRun: true });
        const autres = (pre.blocking || []).filter((b) => !OK.includes(b));
        if (autres.length) throw new Error('repartiteur intelligent refuse ' + JSON.stringify(pre.blocking));
        etiquettes('module:nuke-s165', 'circuit:gisements-s165', 'role:ligne');
        const r = await call('build', REC.smart, at, c.cap, { ignore: OK });
        if (!r.built) throw new Error('repartiteur intelligent non construit ' + JSON.stringify(r).slice(0, 200));
        P.st.actors['soufre SP0 intelligent'] = r.actor; P.save();
        console.log('soufre SP0 intelligent'.padEnd(44), 'construit', short(r.actor), 'cap', c.cap);
      }
      const SI = P.st.actors['soufre SP0 intelligent'], nom = (cn) => cn.slice(cn.lastIndexOf('.') + 1);
      const BELT = (await require('./knowledge').belts()).slice(-1)[0].belt;
      const neuf = {};
      const pose1 = async (flag, from, fromName, to, toName) => {
        if (!c[flag]) {
          const r = await call('belt', BELT, from, fromName, { path: to, name: toName }, {});
          if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error('convoyeur ' + flag + ' non pose ' + JSON.stringify(r).slice(0, 200));
          c[flag] = r.actor; P.save(); console.log(('soufre SP0 ' + flag).padEnd(44), 'construit', short(r.actor));
        }
        return c[flag];
      };
      neuf[c.convoyeurEntree] = await pose1('lien entree', acteur(c.amont), nom(c.amont), SI, 'Input1');
      // Output3 -> colonne 0 de la pile du soufre : troncon de la pile (le lien direct vers le convoyeur de la colonne est
      // refuse, « raccord pas face a face ») : retire de l'etat de la pile, repose par pile-convoyeurs.js convoyeurs
      for (const s of c.sorties.filter((x) => x.sortie !== 'Output3')) neuf[s.belt] = await pose1('lien ' + s.sortie, SI, s.sortie, acteur(s.dest), nom(s.dest));
      const s3 = c.sorties.find((x) => x.sortie === 'Output3'), fe = path.join(__dirname, 'pile-s222-soufre-state.json'), ep = JSON.parse(fs.readFileSync(fe, 'utf8'));
      const i3 = (ep.lignes.soufre || []).findIndex((b) => b && b.includes(short(s3.belt)));
      if (i3 >= 0) { ep.lignes.soufre.splice(i3, 1); fs.writeFileSync(fe, JSON.stringify(ep, null, 1)); console.log('pile-s222-soufre-state.json'.padEnd(44), 'troncon', i3, 'retire (repose par pile-convoyeurs.js)'); }
      neuf[s3.belt] = null;
      if (!c.regles) {
        const r = await call('smartRules', SI, [{ item: 'any', output: 0 }, { item: 'any', output: 1 }, { item: 'overflow', output: 2 }]);
        c.regles = 'Output1, Output2 = tout (S165) ; Output3 = debordement (S222)'; P.save();
        console.log('soufre SP0 intelligent'.padEnd(44), 'regles', c.regles, JSON.stringify(r.rules || r).replace(/\/Game\/FactoryGame\/[^"]*\./g, '').slice(0, 160));
      }
      // etats et plan de pile : anciens numeros -> nouveaux
      const rempl = Object.assign({ [short(c.repartiteur)]: short(SI) }, Object.fromEntries(Object.entries(neuf).filter(([, b]) => b).map(([a, b]) => [short(a), short(b)])));
      for (const f of ['gisements-s165-state.json', 'pile-s222-soufre-state.json', 'layouts/pile-s222-soufre.json']) {
        const p = path.join(__dirname, f);
        if (!fs.existsSync(p)) continue;
        let t = fs.readFileSync(p, 'utf8'), n = 0;
        for (const [a, b] of Object.entries(rempl)) { const k = t.split(a).length - 1; if (k) { t = t.split(a).join(b); n += k; } }
        if (n) { fs.writeFileSync(p, t); console.log('etat'.padEnd(44), f, ':', n, 'numero(s) remplace(s)'); }
      }
      const cs = await call('connections', SI);
      console.log('soufre SP0 intelligent'.padEnd(44), 'controle', cs.map((k) => k.name + (k.connected ? '+' : '-')).join(' '));
    },
    // cuivre de S186 : meme regle que le soufre (« go », 30/11/2026 : seul le trop-plein de la foreuse de S165 va a S222).
    // Le repartiteur ordinaire de S165 porte la colonne d'ascenseurs de S222 sur sa sortie 2 (bras contre bras) : avant ce
    // raccord, la ligne cuivre-s222 de s181-s227 est retiree (pile-convoyeurs.js retire --ligne cuivre-s222) ; ici, les deux
    // ascenseurs de la colonne, le repartiteur et ses convoyeurs sont demontes, le repartiteur intelligent pose au meme
    // point (Output1 / Output3 = tout vers S165, Output2 = debordement), la colonne reposee depuis Output2 ; puis phase s227
    // et pile-convoyeurs.js convoyeurs --ligne cuivre-s222.
    async cuivreDebordement() {
      const c = P.st.debordementCuivre = P.st.debordementCuivre || {};
      const S0 = PRE + CU2.sp;
      if (!c.sorties) {
        const etat = JSON.parse(fs.readFileSync(path.join(__dirname, 'pile-s181-s227-state.json'), 'utf8'));
        if ((etat.lignes['cuivre-s222'] || []).length) throw new Error('ligne cuivre-s222 encore posee sur s181-s227 : pile-convoyeurs.js retire --ligne cuivre-s222 d\'abord');
      }
      const SI = await remplaceIntelligent(c, S0, CU2.sortie, ['cuivre S186 colonne ascenseur 2/2', 'cuivre S186 colonne ascenseur 1/2'].map((k) => P.st.links[k]).filter(Boolean));
      if (!SI) return;
      for (const k of ['cuivre S186 colonne ascenseur 1/2', 'cuivre S186 colonne ascenseur 2/2']) delete P.st.links[k];
      delete P.st.actors['cuivre S186 colonne haut'];
      P.st.actors['cuivre SP0 intelligent'] = SI; P.save();
      await this.cuivreS186Colonne();
    },
    // rotors et dissipateurs de S181 : ascenseurs poses seuls a 33 m au sud de c9 de s181-s227 (entree vers c9, bras du
    // bas vers t1 du tronc)
    async s181Descentes() {
      await descente('A rotors', LIFT_AROT, zEt(14), zS227(8));
      await descente('A ds', LIFT_ADS, zEt(9), zS227(10));
    },
    // rotors : colonne d'ascenseurs accrochee au cote ouest du repartiteur SR, de 80 a 75 m, bras du bas vers la pile
    async s181Rotors() {
      if (P.st.actors['rotors S222 colonne bas']) { console.log('rotors S222 colonne'.padEnd(44), 'deja posee'); return; }
      const sp = PRE + ROT_SR, o = (await call('connections', sp)).find((c) => c.name === 'Output3');
      if (!o || o.connected) throw new Error('rotors SR : sortie Output3 absente ou prise');
      console.log('rotors S222 colonne'.padEnd(44), 'Output3 n(' + o.normal.x.toFixed(2) + ',' + o.normal.y.toFixed(2) + ')', (o.location.z / 100 + 17).toFixed(1), '->', ROT_BAS.z / 100 + 17, 'm', P.DRY ? '(posee en jeu, pas d\'essai a blanc)' : '');
      if (P.DRY) return;
      P.st.actors['rotors S222 colonne bas'] = await T.colonne('rotors S222 colonne', sp, 'Output3', o.location.z, ROT_BAS.z, ROT_BAS.sortie);
      P.save();
    },
    // soufre de S284 : foreuse (zone chargee le temps de la pose), poteaux et cables, colonne jusqu'a 95 m (bras a l'ouest)
    async s284Foreuse() {
      const raw = require('./client').call;
      if (!P.st.actors['soufre S284 foreuse']) {
        const src = await raw('streamingSourceAdd', [{ x: S284_NOEUD.x, y: S284_NOEUD.y, z: 15000 }]);
        try {
          const t0 = Date.now();
          for (;;) {
            const s = (await raw('streamingSources')).filter((x) => src.includes(x.path));
            if (s.length && s.every((x) => x.completed)) break;
            if (Date.now() - t0 > 600000) throw new Error('zone de S284 pas chargee apres 10 min');
            await sleep(1000);
          }
          await sleep(3000);
          console.log('soufre S284 zone'.padEnd(44), 'chargee en', Math.round((Date.now() - t0) / 1000), 's');
          const N = R.local(S284_NOEUD), aim = [{ x: N.x, y: N.y, z: N.z + 1000 }, { x: N.x, y: N.y, z: N.z - 1000 }];
          const pre = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { dryRun: true, scrollRotation: 90 });
          console.log('soufre S284 foreuse'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '');
          if (!P.DRY && !(pre.blocking || []).length) {
            const r = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { scrollRotation: 90 });
            if (!r.built) throw new Error('foreuse de S284 non construite ' + JSON.stringify(r.blocking || r).slice(0, 200));
            P.st.actors['soufre S284 foreuse'] = r.actor; P.save();
            await call('addShards', r.actor, 3);
            const s = await call('setClock', r.actor, 2.5);
            console.log('soufre S284 foreuse'.padEnd(44), 'construite', short(r.actor), 'cadence', s.pendingPotential);
          }
        } finally { await raw('streamingSourceRemove', src); }
      }
      const pots = [];
      for (const [i, at] of S284_POTEAUX.entries()) pots.push(await P.build('soufre S284 poteau ' + (i + 1), REC.pole, at, 0, AIR));
      if (P.DRY) return;
      const F = P.st.actors['soufre S284 foreuse'];
      if (!F) throw new Error('foreuse de S284 absente');
      const chaine = [PRE + S284_POLE0, ...pots, F];
      for (let i = 0; i + 1 < chaine.length; i++) {
        const k = 'soufre S284 cable ' + (i + 1);
        if (P.st.actors[k]) continue;
        const w = await call('wire', chaine[i], chaine[i + 1], {});
        if (!w.built) throw new Error(k + ' ' + short(chaine[i]) + ' > ' + short(chaine[i + 1]) + ' refuse ' + JSON.stringify(w.blocking || w).slice(0, 120));
        P.st.actors[k] = w.actor || 'ok'; P.save();
      }
      const m = await call('machine', F);
      console.log('soufre S284 foreuse'.padEnd(44), 'courant', m.power && m.power.hasPower ? 'oui' : 'NON', '| cadence', m.currentPotential);
      if (!P.st.actors['soufre S284 colonne haut']) {
        const o = (await call('connections', F)).find((c) => c.direction === 'output');
        console.log('soufre S284 foreuse sortie'.padEnd(44), o.name, 'n(' + o.normal.x.toFixed(2) + ',' + o.normal.y.toFixed(2) + ')', (o.location.z / 100 + 17).toFixed(1), 'm');
        P.st.actors['soufre S284 colonne haut'] = await T.colonne('soufre S284 colonne', F, o.name, o.location.z, PILES.s284.base + 300, 'O');
        P.save();
      }
    },
    // arrivee a S222 : ascenseur pose seul a l'ouest de c34 de la pile 7 (95 -> 57 m), fusionneur prioritaire pose sur la
    // ligne basse du soufre de S166, ligne a 57 m par un relais dans son entree est ; priorite a S284
    async s284Arrivee() {
      await descente('A soufre284', LIFT_A284, WL(0, 0, 57).z, zP7(3));
      const at = WL(SP4.FUSION.x, SP4.FUSION.y, 57), vise = { x: at.x, y: at.y, z: at.z + 300 };
      if (!P.st.actors['soufre fusion']) {
        const belt = P.st.links['soufre descente > SP'];
        const pre = await call('buildAim', 'Recipe_ConveyorAttachmentMergerPriority_C', vise, at, { onActor: belt, dryRun: true });
        console.log('soufre fusion'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '', short(belt));
        if (P.DRY) return;
        etiquettes(TAG, CIRC, 'role:raccord');
        const r = await call('buildAim', 'Recipe_ConveyorAttachmentMergerPriority_C', vise, at, { onActor: belt });
        if (!r.built) throw new Error('fusionneur prioritaire non construit ' + JSON.stringify(r).slice(0, 200));
        P.st.actors['soufre fusion'] = r.actor; P.save();
        console.log('soufre fusion'.padEnd(44), 'construit', short(r.actor));
      }
      const FU = P.st.actors['soufre fusion'];
      await trajet('soufre S284 bas', Rl('A soufre284'), 'N', [WL(SP4.RELAIS.x, SP4.RELAIS.y, 57)], FU, 'E');
      if (P.DRY) return;
      if (!P.st.actors['soufre fusion priorites']) {
        const cs = (await call('connections', FU)).filter((c) => c.direction === 'input');
        const dernier = short(P.st.links['soufre S284 bas > fin'] || '');
        const e284 = cs.find((c) => c.connected && dernier && c.to.includes(dernier));
        if (!e284) throw new Error('soufre fusion : entree de S284 introuvable');
        const prios = Object.fromEntries(cs.map((c) => [c.name, c === e284 ? 1 : 0]));
        const r = await require('./client').call('mergerPriorities', FU, prios); // sans coordonnees : hors du repere
        P.st.actors['soufre fusion priorites'] = JSON.stringify(prios); P.save();
        console.log('soufre fusion'.padEnd(44), 'priorites', JSON.stringify(r.priorities || r));
      }
    },
    // bloc : raccords de S165 (relais au bout de l'entree -> sous la tete -> ascenseur)
    async s181Bloc() {
      await trajet('rotors U1b', Rl('relais rotors U1b'), 'O', [{ x: -90800, y: -253305, z: 4200 }], tete('U1b', 2), 'O', { finLift: true });
      await trajet('ds PuB', Rl('relais ds PuB'), 'E', [{ x: -82600, y: -242995, z: 3200 }, { x: -79600, y: -242995, z: 3200 }], tete('PuB', 2), 'E', { finLift: true });
    },
    // tetes : raccords de S165 (bande commune haut soufre ; U1c arrivee 2 par un ascenseur sous la tete)
    async soufreTetes() {
      const c = lireEtat('nuke-s222-communes-state.json').actors;
      await trajet('soufre bande', Rl('relais soufre bande'), 'S', [{ x: -75000, y: -268400, z: 2000 }], c['haut soufre tete'], 'E');
      await trajet('soufre U1c', Rl('relais soufre U1c'), 'O', [{ x: -91400, y: -257005, z: 4000 }], tete('U1c', 2), 'O', { finLift: true });
    },
  };
  // Repartiteur ordinaire d'une ligne de S165 remplace par un repartiteur intelligent au meme point et au meme cap
  // (montage debordement de cuivre-filactif.js) : sorties deja raccordees (hors sortieDeb) = tout, sortieDeb = debordement.
  // Demonte le repartiteur, son convoyeur d'entree, les convoyeurs des autres sorties et les pieces `aussi` (ce qui pend a
  // sortieDeb : la branche de S222 se repose ensuite depuis la nouvelle sortie) ; convoyeurs neufs vers les memes
  // connecteurs ; numeros remplaces dans gisements-s165-state.json. Renvoie le repartiteur intelligent (null a blanc).
  async function remplaceIntelligent(c, S0, sortieDeb, aussi) {
    const vers = async (cn) => { const [a, n] = [cn.slice(0, cn.lastIndexOf('.')), cn.slice(cn.lastIndexOf('.') + 1)]; const x = (await call('connections', a)).find((k) => k.name === n); return x && x.connected ? x.to : null; };
    const acteur = (cn) => cn.slice(0, cn.lastIndexOf('.')), nom = (cn) => cn.slice(cn.lastIndexOf('.') + 1);
    if (!c.sorties) {
      const cs = await call('connections', S0);
      const bIn = acteur(cs.find((k) => k.name === 'Input1').to);
      const sorties = [];
      for (const o of cs.filter((k) => /^Output/.test(k.name) && k.connected && k.name !== sortieDeb)) { const b = acteur(o.to); sorties.push({ sortie: o.name, belt: b, dest: await vers(b + '.ConveyorAny1') }); }
      const pose = await call('pose', S0);
      Object.assign(c, { repartiteur: S0, at: pose.location, cap: Math.round(pose.rotation.yaw), convoyeurEntree: bIn, amont: await vers(bIn + '.ConveyorAny0'), sorties, aussi });
      P.save();
    }
    console.log('repartiteur'.padEnd(44), short(c.repartiteur), 'cap', c.cap, '| amont', short(c.amont), '| debordement', sortieDeb);
    for (const s of c.sorties) console.log('   ' + s.sortie.padEnd(8), short(s.belt), '->', short(s.dest));
    for (const a of c.aussi) console.log('   demonte aussi', short(a));
    if (P.DRY) return null;
    for (const [flag, a] of [...c.aussi.map((x, i) => ['demonte aussi ' + i, x]), ['demonte', c.repartiteur], ['entreeDemontee', c.convoyeurEntree], ...c.sorties.map((s) => ['demonte ' + s.sortie, s.belt])]) {
      if (c[flag]) continue;
      const r = await call('dismantle', a, true);
      if (!r.dismantled) throw new Error('demontage ' + short(a) + ' : ' + JSON.stringify(r).slice(0, 120));
      c[flag] = true; P.save(); console.log('repartiteur'.padEnd(44), 'demonte', short(a));
      await sleep(400);
    }
    if (!c.intelligent) {
      const at = { x: Math.round(c.at.x), y: Math.round(c.at.y), z: Math.round(c.at.z) }, OK = [SOFT, 'FGCDInvalidFloor'];
      const pre = await call('build', REC.smart, at, c.cap, { dryRun: true });
      const autres = (pre.blocking || []).filter((b) => !OK.includes(b));
      if (autres.length) throw new Error('repartiteur intelligent refuse ' + JSON.stringify(pre.blocking));
      etiquettes('module:nuke-s165', 'circuit:gisements-s165', 'role:ligne');
      const r = await call('build', REC.smart, at, c.cap, { ignore: OK });
      if (!r.built) throw new Error('repartiteur intelligent non construit ' + JSON.stringify(r).slice(0, 200));
      c.intelligent = r.actor; P.save();
      console.log('repartiteur intelligent'.padEnd(44), 'construit', short(r.actor), 'cap', c.cap);
    }
    const SI = c.intelligent, BELT = (await KN.belts()).slice(-1)[0].belt, neuf = {};
    const pose1 = async (flag, from, fromName, to, toName) => {
      if (!c[flag]) {
        const r = await call('belt', BELT, from, fromName, { path: to, name: toName }, {});
        if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error('convoyeur ' + flag + ' non pose ' + JSON.stringify(r).slice(0, 200));
        c[flag] = r.actor; P.save(); console.log(('repartiteur ' + flag).padEnd(44), 'construit', short(r.actor));
      }
      return c[flag];
    };
    neuf[c.convoyeurEntree] = await pose1('lien entree', acteur(c.amont), nom(c.amont), SI, 'Input1');
    for (const s of c.sorties) neuf[s.belt] = await pose1('lien ' + s.sortie, SI, s.sortie, acteur(s.dest), nom(s.dest));
    if (!c.regles) {
      const idx = (n) => ({ Output1: 0, Output2: 1, Output3: 2 })[n];
      const r = await call('smartRules', SI, c.sorties.map((s) => ({ item: 'any', output: idx(s.sortie) })).concat([{ item: 'overflow', output: idx(sortieDeb) }]));
      c.regles = c.sorties.map((s) => s.sortie).join(', ') + ' = tout (S165) ; ' + sortieDeb + ' = debordement (S222)'; P.save();
      console.log('repartiteur intelligent'.padEnd(44), 'regles', c.regles, JSON.stringify(r.rules || r).replace(/\/Game\/FactoryGame\/[^"]*\./g, '').slice(0, 160));
    }
    const rempl = Object.assign({ [short(c.repartiteur)]: short(SI) }, Object.fromEntries(Object.entries(neuf).map(([a, b]) => [short(a), short(b)])));
    const p = path.join(__dirname, 'gisements-s165-state.json');
    let t = fs.readFileSync(p, 'utf8'), n = 0;
    for (const [a, b] of Object.entries(rempl)) { const k = t.split(a).length - 1; if (k) { t = t.split(a).join(b); n += k; } }
    if (n) { fs.writeFileSync(p, t); console.log('etat'.padEnd(44), 'gisements-s165-state.json :', n, 'numero(s) remplace(s)'); }
    return SI;
  }
  // connecteur libre (entree / sortie) dont la normale regarde le cap donne
  async function ioVers(a, io, cap) {
    const v = dirv(cap), cs = (await call('connections', a)).filter((c) => c.direction === io && !c.connected);
    cs.sort((p, q) => (q.normal.x * v.x + q.normal.y * v.y) - (p.normal.x * v.x + p.normal.y * v.y));
    if (!cs.length) throw new Error(short(a) + ' : aucun connecteur ' + io + ' libre');
    return cs[0].name;
  }
  // foreuse Mk3 (3 eclats, 250 %) sur un gisement, cablee au poteau le plus proche qui prend le cable (100 m au plus)
  async function foreuse(cle, cfg) {
    if (!P.st.actors[cle + ' foreuse']) {
      const N = R.local(cfg.at), aim = [{ x: N.x, y: N.y, z: N.z + 1000 }, { x: N.x, y: N.y, z: N.z - 1000 }];
      const pre = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { dryRun: true, scrollRotation: cfg.molette });
      console.log((cle + ' foreuse').padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '');
      if (P.DRY || (pre.blocking || []).length) return null;
      const r = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { scrollRotation: cfg.molette });
      if (!r.built) throw new Error(cle + ' foreuse non construite ' + JSON.stringify(r.blocking || r).slice(0, 200));
      P.st.actors[cle + ' foreuse'] = r.actor; P.save();
      await call('addShards', r.actor, 3);
      const s = await call('setClock', r.actor, 2.5);
      console.log((cle + ' foreuse').padEnd(44), 'construite', short(r.actor), 'cadence', s.pendingPotential);
    }
    const F = P.st.actors[cle + ' foreuse'];
    if (!P.st.actors[cle + ' cable']) {
      const db = require('./usine-db').open(), A = cfg.at;
      const poles = db.prepare("select path, x, y, z from piece where retire_t is null and classe like 'Build_PowerPole%' and x between ? and ? and y between ? and ?").all(A.x - 10000, A.x + 10000, A.y - 10000, A.y + 10000)
        .map((p) => ({ ...p, d: Math.hypot(p.x - A.x, p.y - A.y, p.z - A.z) })).filter((p) => p.d <= 10000).sort((a, b) => a.d - b.d);
      for (const p of poles) {
        const w = await call('wire', p.path, F, {});
        if (w.built) { P.st.actors[cle + ' cable'] = w.actor || p.path; P.save(); console.log((cle + ' cable').padEnd(44), 'pose vers', short(p.path), Math.round(p.d / 100) + ' m'); break; }
        console.log((cle + ' cable').padEnd(44), short(p.path), 'refuse', JSON.stringify(w.blocking || w).slice(0, 100));
      }
      if (!P.st.actors[cle + ' cable']) throw new Error(cle + ' : aucun poteau a moins de 100 m ne prend le cable');
    }
    const m = await call('machine', F);
    console.log((cle + ' foreuse').padEnd(44), 'courant', m.power && m.power.hasPower ? 'oui' : 'NON', '| cadence', m.currentPotential);
    return F;
  }
  async function descente(cle, L, zb, zt) {
    {
      if (P.st.actors[cle]) { console.log(cle.padEnd(44), 'deja pose', short(P.st.actors[cle])); return; }
      const LIFT_A = L;
      const ok = (c, y) => c.normal.x * dirv(y).x + c.normal.y * dirv(y).y > 0.9, why = [];
      for (const es of [0, 180, 90, 270]) {
        const opts = { topZ: zt, down: true, startScroll: LIFT_A.bas, endScroll: es, ignore: ['FGCDInvalidFloor'] };
        const pied = { x: LIFT_A.at.x, y: LIFT_A.at.y, z: zb };
        const pre = await call('liftFree', REC.lift, pied, Object.assign({ dryRun: true }, opts));
        const autres = (pre.blocking || []).filter((d) => d !== SOFT);
        if (autres.length) { why.push(es + ' : ' + JSON.stringify(autres)); continue; }
        if (P.DRY) { console.log(cle.padEnd(44), 'valide (essai)', JSON.stringify(pre.blocking || [])); return; }
        const r = await call('liftFree', REC.lift, pied, Object.assign({}, opts, { ignore: ['FGCDInvalidFloor', SOFT] }));
        if (!r.built) { why.push(es + ' : non construit ' + JSON.stringify(r.blocking || r).slice(0, 120)); continue; }
        const cs = await call('connections', r.actor), hz = Math.max(...cs.map((c) => c.location.z));
        const h = cs.find((c) => c.location.z === hz), b = cs.find((c) => c !== h);
        if (ok(h, LIFT_A.haut) && ok(b, LIFT_A.bas) && h.direction === 'input') {
          P.st.actors[cle] = r.actor; P.save();
          console.log(cle.padEnd(44), 'construit', short(r.actor), 'haut', h.name, (h.location.z / 100 + 17).toFixed(1), 'm, bas', b.name, (b.location.z / 100 + 17).toFixed(1), 'm');
          return;
        }
        why.push(es + ' : bras haut ' + h.direction + ' (' + h.normal.x.toFixed(1) + ',' + h.normal.y.toFixed(1) + '), bas (' + b.normal.x.toFixed(1) + ',' + b.normal.y.toFixed(1) + ')');
        await call('dismantle', r.actor, true);
        await sleep(1500);
      }
      throw new Error(cle + ' non pose (' + why.join(' ; ') + ')');
    }
  }
}

if (require.main === module) {
  const ph = process.argv[2];
  const PH = {
    async relais() {
      etiquettes(TAG, CIRC, 'role:relais');
      for (const [k, r] of Object.entries(RELAIS)) await P.build(k, r.spl ? REC.splitter : REC.merger, r.at, r.cap, AIR);
    },
    // plan de pile-convoyeurs (monde) : depart = sortie du relais ; arrivee = entree du relais (arriere, tournee vers la
    // colonne) ou entree libre de la tete
    async plan() {
      const relais = (k) => { const a = st().actors[k]; if (!a) throw new Error(k + ' : pas encore pose (phase relais)'); return a; };
      // entree libre du relais la plus tournee vers la colonne de sortie (meme regle que nuke-s165-couloir.js)
      const entreeVers = async (k, col) => {
        const a = relais(k), r = RELAIS[k].at, d = { x: col.x - r.x, y: col.y - r.y }, n = Math.hypot(d.x, d.y) || 1;
        const cs = (await call('connections', a)).filter((c) => c.direction === 'input' && !c.connected);
        cs.sort((p, q) => (q.normal.x * d.x + q.normal.y * d.y) - (p.normal.x * d.x + p.normal.y * d.y));
        if (!cs.length || (cs[0].normal.x * d.x + cs[0].normal.y * d.y) / n < 0.15) throw new Error(k + ' : aucune entree libre tournee vers la colonne');
        return short(a) + '.' + cs[0].name;
      };
      const ref = async (k, sens, col, pileNom) => {
        if (k.startsWith('pile:')) return 'pile:pile-' + k.slice(5) + '.json';
        if (k.startsWith('acteur:')) return k.slice(7);
        // sortie nommee d'un repartiteur de ce script (deux lignes partent du meme)
        if (k.includes('#')) { const [kk, c] = k.split('#'); return short(relais(kk)) + '.' + c; }
        // entree libre d'une piece posee par une phase de ce script (ou reprise du plan ecrit une fois raccordee)
        if (k.startsWith('entree:')) {
          const a = st().actors[k.slice(7)]; if (!a) throw new Error(k.slice(7) + ' : pas encore pose');
          const anc = ancienPlan(pileNom).find((l) => typeof l.a === 'string' && l.a.startsWith(short(a) + '.'));
          if (anc) return anc.a;
          const c = (await call('connections', a)).find((x) => x.direction === 'input' && !x.connected);
          if (!c) throw new Error(k + ' : aucune entree libre');
          return short(a) + '.' + c.name;
        }
        // piece posee par une phase de ce script (ascenseur des transferts) : son connecteur libre (ou repris du plan ecrit)
        if (k.startsWith('sortie:')) {
          const a = st().actors[k.slice(7)]; if (!a) throw new Error(k.slice(7) + ' : pas encore pose');
          const anc = ancienPlan(pileNom).find((l) => typeof l.de === 'string' && l.de.startsWith(short(a) + '.'));
          if (anc) return anc.de;
          const c = (await call('connections', a)).find((x) => x.direction === 'output' && !x.connected);
          if (!c) throw new Error(k + ' : aucune sortie libre');
          return short(a) + '.' + c.name;
        }
        if (k.startsWith('tete ')) { const [, nom, f] = k.split(' '); return short(tete(nom, f)) + '.Input1'; }
        // lignes deja posees : connecteur d'arrivee repris du plan ecrit (son entree n'est plus libre)
        const ancien = ancienPlan(pileNom).find((l) => l.de && l.a && (sens === 'de' ? l.de : l.a).startsWith(short(relais(k)) + '.'));
        if (ancien) return sens === 'de' ? ancien.de : ancien.a;
        return sens === 'de' ? short(relais(k)) + '.Output1' : await entreeVers(k, col);
      };
      const ancienPlan = (nom) => { const f = path.join(__dirname, 'layouts', 'pile-' + nom + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).lignes : []; };
      for (const [cle, Pi] of Object.entries(PILES)) {
        const cols = Pi.cols.map((c) => { const w = R.monde({ x: c.x, y: c.y, z: Pi.base == null ? BASE : Pi.base }); return { x: Math.round(w.x), y: Math.round(w.y), base: Math.round(w.z) }; });
        const lignes = [];
        for (const [id, etage, entree, sortie, de, a, plan] of LIGNES[cle] || []) {
          // ligne dont un bout n'est pas encore pose (transfert a venir) : laissee hors du plan ecrit pour l'instant
          try {
            lignes.push({ id, etage, entree, sortie, de: await ref(de, 'de', Pi.cols[entree], Pi.nom), a: await ref(a, 'a', Pi.cols[sortie], Pi.nom), plan });
          } catch (e) { console.log('   ' + Pi.nom + ' ' + id + ' : en attente (' + e.message + ')'); }
        }
        const f = path.join(__dirname, 'layouts', 'pile-' + Pi.nom + '.json');
        if (!DRY) fs.writeFileSync(f, JSON.stringify({ nom: Pi.nom, colonnes: cols, lignes }, null, 1) + '\n');
        console.log(path.basename(f), ':', cols.length, 'colonnes,', lignes.length, 'lignes', DRY ? '(essai, non ecrit)' : '');
        if (DRY) for (const l of lignes) console.log('   ', l.id, 'e' + l.etage, 'c' + l.entree + '->c' + l.sortie, l.de, '->', l.a);
      }
    },
    // lignes de S222 ajoutees au plan de la pile 7 du couloir sud (comme le calcaire de S153 a la pile 6), des colonnes 29 a
    // 36 : limiteurs (bras du transfert B -> tete libre lia, bout de s181-s227) et caterium (bras du transfert B -> haut de
    // l'ascenseur du transfert A) ; puis node pile-convoyeurs.js layouts/pile-couloir-sud-7.json colonnes|convoyeurs
    async pile7() { await lignesCouloirSud(7); },
    // cuivre de S166 ajoute au plan de la pile 6 (colonne de la foreuse -> c23 -> c40 -> pile 7 c28)
    async pile6() { await lignesCouloirSud(6); },
  };
  async function lignesCouloirSud(n) {
    {
      const f = path.join(__dirname, 'layouts', 'pile-couloir-sud-' + n + '.json'), lay = JSON.parse(fs.readFileSync(f, 'utf8'));
      const need = (k) => { const a = P.st.actors[k]; if (!a) throw new Error(k + ' : pas encore pose'); return a; };
      const libre = async (a, io) => { const c = (await call('connections', a)).find((x) => x.direction === io && !x.connected); if (!c) throw new Error(short(a) + ' : aucun connecteur ' + io + ' libre'); return short(a) + '.' + c.name; };
      // cuivre : de c40 droit dans l'entree nord de l'ascenseur B cuivre (54 m, 129 -> 111 m, 7 m a l'ouest de la colonne
      // 28 de la pile 7) ; le passage par la colonne 28 de la pile 7 revenait en arriere (30/11/2026)
      const L = n === 6 ? [
        ['cuivre-s222', 5, () => libre(need('cuivre colonne haut'), 'output'), () => libre(need('relais cuivre p6'), 'input'), [COPPER], 23, 40],
      ] : [
        ['limiteurs-s222', P7.limiteurs, () => libre(need('B limiteurs haut'), 'output'), () => libre(need('A limiteurs'), 'input'), ['lia:S222O139>S90O198'], 29, P7.sortie],
        ['lca-s222', P7.lca, () => libre(need('B lca haut'), 'output'), () => libre(need('A lca'), 'input'), [], 29, P7.sortie],
        // or : colonne de la foreuse de S227 -> c31 -> c29 a contre-sens -> ascenseur B or
        ['or-s222', 2, () => libre(need('or colonne haut'), 'output'), () => libre(need('B or'), 'input'), [GOLD], 31, 29],
        // fer : relais du bout de s181-s227 -> c36 -> c29 a contre-sens -> ascenseur B fer
        ['fer-s222', 8, async () => short(need('relais fer s227')) + '.Output1', () => libre(need('B fer'), 'input'), [IRON], 36, 29],
        // soufre de S284 : enchaine depuis la pile s284-soufre a la colonne 2, etage 3 (impair : ligne du plan), sortie c34
        // dans l'ascenseur pose seul a l'ouest de c34
        ['soufre-s284', 3, async () => 'pile:pile-s284-soufre.json', () => libre(need('A soufre284'), 'input'), [S284], 2, P7.sortie],
      ];
      const fe = path.join(__dirname, 'pile-couloir-sud-' + n + '-state.json'), etat = fs.existsSync(fe) ? JSON.parse(fs.readFileSync(fe, 'utf8')) : { lignes: {} };
      for (const [id, etage, de, a, plan, entree, sortie] of L) {
        // ligne deja posee (troncons dans l'etat de la pile) : gardee ; sinon (re)ecrite avec ses bouts du moment
        if ((etat.lignes[id] || []).length) { console.log(id, ': deja posee sur la pile', n); continue; }
        let l;
        try { l = { id, etage, de: await de(), entree, sortie, a: await a(), plan }; } catch (e) { console.log(id, ': en attente (' + e.message + ')'); continue; }
        lay.lignes = lay.lignes.filter((x) => x.id !== id);
        lay.lignes.push(l);
        console.log('pile ' + n + ' +', id, 'e' + etage, l.de, '->', l.a);
      }
      if (!DRY) fs.writeFileSync(f, JSON.stringify(lay, null, 1) + '\n');
    }
  }
  Object.assign(PH, {
    // lignes ajoutees au plan de la pile s181-s227 (entree libre du bout tournee vers la colonne de sortie) ; puis node
    // pile-convoyeurs.js layouts/pile-s181-s227.json colonnes|convoyeurs --ligne <id>
    //  - fer (etage 15, c2 -> c10) : relais R1 -> relais du bout ;
    //  - calcaire de S202 (etage 6, c7 -> c9) : relais au sud de la colonne de la foreuse -> repartiteur de la sortie c9 ;
    //  - cuivre de S186 (etage 2, c2 -> c9) : bras du haut de la colonne -> ascenseur A cuivre.
    async s227() {
      const f = path.join(__dirname, 'layouts', 'pile-s181-s227.json'), lay = JSON.parse(fs.readFileSync(f, 'utf8'));
      const fe = path.join(__dirname, 'pile-s181-s227-state.json'), etat = fs.existsSync(fe) ? JSON.parse(fs.readFileSync(fe, 'utf8')) : { lignes: {} };
      const need = (k) => { const a = st().actors[k]; if (!a) throw new Error(k + ' : pas encore pose'); return a; };
      const libre = async (a, io) => { const c = (await call('connections', a)).find((x) => x.direction === io && !x.connected); if (!c) throw new Error(short(a) + ' : aucun connecteur ' + io + ' libre'); return short(a) + '.' + c.name; };
      // entree libre d'un relais la plus tournee vers la colonne c
      const entreeVers = async (k, c) => {
        const a = need(k), col = R.local(lay.colonnes[c]), at = RELAIS[k].at, d = { x: col.x - at.x, y: col.y - at.y };
        const ins = (await call('connections', a)).filter((x) => x.direction === 'input' && !x.connected).sort((p, q) => (q.normal.x * d.x + q.normal.y * d.y) - (p.normal.x * d.x + p.normal.y * d.y));
        if (!ins.length) throw new Error(k + ' : aucune entree libre');
        return short(a) + '.' + ins[0].name;
      };
      const L = [
        ['fer-s222', 15, 2, 10, async () => short(need('relais fer R1')) + '.Output1', () => entreeVers('relais fer s227', 10), [IRON]],
        ['calcaire-s222', 6, 7, 9, async () => short(need('relais calcaire S202')) + '.Output1', () => entreeVers('relais calcaire SP', 9), [STONE202]],
        ['cuivre-s222', 2, 2, 9, () => libre(need('cuivre S186 colonne haut'), 'output'), () => libre(need('A cuivre'), 'input'), [COPPER186]],
        // rotors et dissipateurs de S181 : enchaines depuis la pile s181-sud, sortie c9 dans les ascenseurs de la sortie
        ['rotors-s222', 8, 2, 9, async () => 'pile:pile-s181-sud.json', () => libre(need('A rotors'), 'input'), [ROT]],
        ['ds-s222', 10, 2, 9, async () => 'pile:pile-s181-sud.json', () => libre(need('A ds'), 'input'), [DS]],
      ];
      for (const [id, etage, entree, sortie, de, a, plan] of L) {
        if ((etat.lignes[id] || []).length) { console.log(id, ': deja posee sur s181-s227'); continue; }
        let l;
        try { l = { id, etage, de: await de(), entree, sortie, a: await a(), plan }; } catch (e) { console.log(id, ': en attente (' + e.message + ')'); continue; }
        lay.lignes = lay.lignes.filter((x) => x.id !== id).concat([l]);
        console.log('s181-s227 +', JSON.stringify(l));
      }
      if (!DRY) fs.writeFileSync(f, JSON.stringify(lay, null, 1) + '\n');
    },
    async raccords() {
      const T = require('./trajet-lib')({ P, call, REC });
      const RC = raccords(T);
      const noms = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : Object.keys(RC);
      etiquettes(TAG, CIRC, 'role:raccord');
      for (const n of noms) { if (!RC[n]) throw new Error('raccord inconnu : ' + n); console.log('--- ' + n); await RC[n](); }
    },
  });
  const st = () => P.st;
  // plusieurs phases a la suite (relais,raccords --dry : essai a blanc d'un tenant, relais planifies compris)
  const phs = String(ph || '').split(',');
  if (!phs.every((p) => PH[p])) { console.error('usage : node nuke-s222-couloir.js <' + Object.keys(PH).join('|') + '>[,...] [--dry]'); process.exit(2); }
  (async () => { for (const p of phs) await PH[p](); })().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
}

module.exports = { PILES, LIGNES, RELAIS, zEt };
