// Couloir interne du site nucleaire nord-est N192 (hologramme « n192-site » accepte le 01/12/2026 : « go ») : lignes de la
// plaine vers le bloc qui ont deja leur source. Modele : nuke-s222-couloir.js (relais, plan des piles, pile-convoyeurs.js,
// raccords). Repere du bloc (nuke-s165.js --site=n192 : centre (134 991 ; -254 223), axe 90, origine (-86 200 ; -254 500),
// dz 1 700) pour le bloc, le tronc et l'entree (montage de S165) ; repere du monde pour la plaine (sorties des piles de la
// plaine et de B5 relevees en jeu le 01/12).
// Piles (pied en l'air ; etage e a pied + 3 + 2 (e - 1) m) :
//  - n192-plaine : x 1 180 m du monde, de y -2 699 m (nord) a -2 415 m (sud), pied 64 m : barres EM e1 (relais au nord de
//    c0 <- sortie ouest du collecteur des barres EM de B2, par le nord des piles de B2), limiteurs e3 (relais entre c1 et
//    c2 <- bout ouest de l'arrivee 1 des barres EM, par le couloir libre entre B2 et B3 ; sortie c6 -> tete de l'arrivee 2
//    des faconneuses de B5), caterium e5 (relais entre c3 et c4 <- bout ouest de l'arrivee 1 du quickwire B, par le sud
//    des piles de B3) ;
//  - n192-sud : y -2 415 m du monde, de x 1 215 m au tronc, pied 64 m : barres EM e1 (sortie c1, au droit du relais em SP
//    de S165 devant les tetes de PuB), oscillateurs e3 (relais a l'ouest de c0 <- collecteur des faconneuses de B5),
//    caterium e5 ; oscillateurs et caterium enchaines sur le tronc ;
//  - n192-tronc : tronc de S165 de c7 (x -73 200 du bloc, ou arrive la pile sud) a c17, pied 30 m : oscillateurs e17
//    (-> entree a c11), caterium e20 (sortie c14 -> relais lca Q2) ;
//  - n192-entree : entree de S165, pied 30 m : oscillateurs e17 (sortie c4 -> relais osc U1b).
// Raccords du bloc : ceux de S222 (bloc identique) : relais em SP -> PuB arrivee 1 et U1b arrivee 0 ; relais osc U1b ->
// U1b arrivee 1 ; relais lca Q2 -> Q2 arrivee 1, surplus de Q2 -> Q1.
// Arrivees exterieures (« go pour les arrivees exterieures », 01/12/2026) : pile du canyon (chemin « canyon » de
// l'hologramme n192-couloirs), lignes du tronc et de l'entree, relais et raccords de S165 ; soufre de N247 E188 d'abord.
// Phases : relais | plan | raccords [plaine,bloc,soufre] | soufre | soufreSP | courantSoufre [--dry] ; puis
//   node pile-convoyeurs.js layouts/pile-n192-<pile>.json axe|colonnes|convoyeurs|verifie. Etats :
//   nuke-n192-couloir-state.json (bloc), nuke-n192-couloir-plaine-state.json (monde). Etiquettes : module:nuke-n192,
//   circuit:nuke-n192-couloir (arrivees : circuit:nuke-n192-<objet>).
'use strict';

const fs = require('fs');
const path = require('path');
const client = require('./client');
const { short, etiquettes } = client;
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: 134991, y: -254223 }, axe: 90, origine: { x: -86200, y: -254500 }, dz: 1700 });
const PB = poseur({ fichier: path.join(__dirname, 'nuke-n192-couloir-state.json'), dry: DRY, nom: 'couloir N192 (bloc)', appel: R.call });
const PM = poseur({ fichier: path.join(__dirname, 'nuke-n192-couloir-plaine-state.json'), dry: DRY, nom: 'couloir N192 (plaine)', appel: client.call });
const TAG = 'module:nuke-n192', CIRC = 'circuit:nuke-n192-couloir';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const CAPB = { E: 0, S: 90, O: 180, N: -90 };             // caps du repere du bloc
const CAPM = { E: 0, S: 90, O: 180, N: -90 };             // caps du monde

// --- piles ---------------------------------------------------------------------------------------------------------
const zM = (base, e) => base + 300 + 200 * (e - 1);       // etage e (uu, meme repere que base)
// pile de la plaine a 74 m : au-dessus des chaines internes de B2 / B3 (collecteurs et tetes des piles, 65-70 m, d'est en
// ouest entre les piles d'une bande ; controle d'axe du 01/12/2026) ; pile sud a 64 m (raccord au tronc, etages 17 / 20)
const BASE_P = 7400, BASE_S = 6400, BASE_T = 1300;         // monde ; tronc / entree : 13 m du bloc (30 m)
const XP = 118000, YS = -241500;
const YP = [-269900, -265843, -261786, -257729, -253671, -249614, -245557, -241500];
const XS = [121500, 124186, 128686, 133186, 137686, 142186, 146686, 150186];
const PILES = {
  plaine: { nom: 'n192-plaine', monde: true, base: BASE_P, cols: YP.map((y) => ({ x: XP, y })) },
  sud: { nom: 'n192-sud', monde: true, base: BASE_S, cols: XS.map((x) => ({ x, y: YS })) },
  tronc: { nom: 'n192-tronc', base: BASE_T, cols: [-73200, -76400, -79600, -82600, -84300, -86950, -89600, -92300, -94650, -97000, -99600].map((x) => ({ x, y: -272000 })) },
  entree: { nom: 'n192-entree', base: BASE_T, cols: [[-86950, -270600], [-86950, -267000], [-86950, -263400], [-88350, -259800], [-88350, -254800], [-88350, -251000], [-88350, -249000], [-88350, -245200]].map(([x, y]) => ({ x, y })) },
  // --- arrivees exterieures (utilisateur, 01/12/2026 : « go pour les arrivees exterieures ») ---------------------------
  // pile du canyon (hologramme n192-couloirs, chemin « canyon », rampe de 12 % au plus), du tronc vers l'est : K0 6 m au
  // nord de l'axe, 33 m a l'est du tronc (lignes vers le sud par c6 du tronc, vers le nord par c9 : ~45 deg), puis
  // colonnes a la portee (43-50 m) sur les points du chemin ; pied de chaque colonne (m) = palier le plus haut des
  // troncons de l'hologramme qui la touchent ; prolongee vers l'est avec les arrivees suivantes
  // (prolongee le 01/12 jusqu'a la vallee sud pour les calcaires : troncons de 50 m de l'hologramme refaits comme
  // couloir-lib, colonnes a leurs bouts ; colonne 31 (242 857 ; -198 286) a 50 m au lieu de 44 : troncon plat sous le
  // fusionneur du calcaire de N201 E226)
  canyon: { nom: 'n192-canyon', monde: true, cols: [[155800, -260800, 38], [159900, -259400, 45], [164000, -258000, 52], [169000, -258000, 58], [174000, -258000, 64], [179000, -258000, 70], [183500, -260000, 76],
    [188000, -262000, 81], [192333, -262000, 87], [196667, -262000, 92], [201000, -262000, 97], [205000, -260333, 102], [209000, -258667, 107], [213000, -257000, 114], [216000, -256000, 114],
    [219000, -255000, 120], [222750, -254000, 120], [226500, -253000, 120], [230000, -249000, 114], [233000, -245400, 108], [236000, -241800, 103], [239000, -238200, 97], [242000, -234600, 92],
    [245000, -231000, 86], [247000, -226000, 80], [249000, -221000, 73], [249000, -218000, 67], [249000, -215000, 67], [247000, -211000, 60], [245000, -207000, 55], [243000, -203000, 50],
    [242857, -198286, 50], [242714, -193571, 50], [242571, -188857, 50], [242429, -184143, 44], [242286, -179429, 39], [242143, -174714, 33], [242000, -170000, 31], [242000, -166000, 31],
    [242000, -162000, 35]].map(([x, y, b]) => ({ x, y, base: b * 100 })) },
  // sud-ouest (hologramme refait en rampe le 01/12/2026, « ok go pour le sud-ouest ») : trois piles a 30 m, au plancher
  // au-dessus de l'eau ; sud-ouest-b : du quartz N137 E62 (bout ouest) a 40 m au sud de la branche du cuivre ; sud-ouest :
  // de la branche du cuivre au corridor ouest (derniere colonne 45 m avant lui, ~42 deg) ; ouest : corridor ouest
  // (pieds de la rampe de l'hologramme, 31 -> 42 -> 35 m) puis virage en deux fois 45 deg vers le tronc (colonnes sur
  // l'axe du tronc a 34 m, au nord de TO), chaine dans c0 du tronc tout droit
  sudouestb: { nom: 'n192-sud-ouest-b', monde: true, cols: [[62000, -142000], [67000, -141833], [72000, -141667], [77000, -141500], [82000, -141333], [87000, -141167], [92000, -141000],
    [95000, -142500], [98000, -144000], [99500, -146500], [101000, -149000], [101000, -153333], [101000, -157667], [101000, -162000]].map(([x, y]) => ({ x, y, base: 3000 })) },
  sudouest: { nom: 'n192-sud-ouest', monde: true, cols: [[101000, -166000], [103000, -169500], [105000, -173000], [105200, -178000], [105400, -183000], [105600, -188000], [105800, -193000],
    [106000, -198000], [108400, -202400], [110800, -206800], [113200, -211200], [115600, -215600], [118000, -220000], [120895, -222653], [123789, -225305], [126684, -227958]].map(([x, y]) => ({ x, y, base: 3000 })) },
  ouest: { nom: 'n192-ouest', monde: true, cols: [[130000, -231000, 31], [134500, -231000, 37], [139000, -231000, 42], [143500, -231000, 42], [148000, -231000, 42], [150500, -231000, 35],
    // colonnes du virage a 40 m : a 34 m, la chaine du quartz vers l'etage 13 du tronc montait trop raide (0,60)
    [152491, -233000, 40], [152491, -237100, 40]].map(([x, y, b]) => ({ x, y, base: b * 100 })) },
};
// --- plaine (« ok go pour la plaine », 01/12/2026) : caterium N129 E224 -> B4, cuivre N116 E168 -> B3 ---------------------
// cote sud (hologramme, rampe 30 -> 75 -> 49 m) du caterium (est) a 24 m de la colonne 10 de sud-ouest-b ; plaine ouest :
// de la colonne 7 du sud-ouest droit au nord par la mer, puis le long de x 1 008 m devant les tetes de B4 / B3 (pied 30 m)
PILES.cotesud = { nom: 'n192-cote-sud', monde: true, cols: [[226500, -122000, 49], [224333, -118000, 55], [222167, -114000, 60], [220000, -110000, 66], [215000, -112000, 72], [209833, -111667, 75],
  [204667, -111333, 75], [199500, -111000, 75], [194333, -110667, 75], [189167, -110333, 75], [184000, -110000, 75], [181000, -111500, 68], [178000, -113000, 68], [173333, -113000, 61],
  [168667, -113000, 56], [164000, -113000, 50], [159333, -113000, 44], [154667, -113000, 39], [150000, -113000, 33], [145333, -113000, 30], [140667, -113000, 30], [136000, -113000, 30],
  [133000, -114500, 30], [130000, -116000, 30], [127667, -120667, 30], [125333, -125333, 30], [123000, -130000, 30], [119250, -132500, 30], [115500, -135000, 30], [111750, -137500, 30],
  [108000, -140000, 30], [105000, -143857, 30], [102500, -147071, 30]].map(([x, y, b]) => ({ x, y, base: b * 100 })) };
// colonnes devant les tetes : sortie du caterium a c11 (relais sur l'axe 11 m au nord, au droit de la tete de B4 bas),
// repartiteur de B4 haut 24 m apres c10 ; cuivre jusqu'a c13 (relais au droit de B3 bas), repartiteur de B3 haut 18 m
// apres c12
PILES.plaineouest = { nom: 'n192-plaine-ouest', monde: true, cols: [[106000, -203000], [106000, -208000], [106000, -213000], [106000, -217000], [106000, -221000], [104267, -224333],
  [102533, -227667], [100800, -231000], [100800, -235900], [100800, -240800], [100800, -245650], [100800, -250500], [100800, -255000], [100800, -259500]].map(([x, y]) => ({ x, y, base: 3000 })) };
// quartz N296 E309 -> B5 : branche du nord-est (hologramme, rampe de 36 a 120 m) de la foreuse au canyon (chainee a c17),
// canyon etage 7, tronc etage 19 (c6 -> c0), pile sud etage 1 (c7 -> c2), puis raccord de l'hologramme jaune n192-quartz-b5
// (63 m le long de y -2 445 m, abaisse de 4 m par l'utilisateur, colonne a x 1 120 m, entree ouest de la tete a 1 m)
// (c0 / c1 a 43 m : rebord de 38-41 m juste a l'ouest, sous l'etage 1 a 39 m ; c19-c21 relevees a 123 / 126 m : chaine
// vers l'etage 9 du canyon a +10 m au lieu de +16)
PILES.quartzne = { nom: 'n192-quartz-ne', monde: true, cols: [[311000, -292000, 43], [311000, -287000, 43], [311000, -282000, 35], [309000, -278000, 41], [307000, -274000, 47], [303000, -270500, 53],
  [299000, -267000, 60], [295000, -263500, 60], [291000, -260000, 54], [286800, -258200, 60], [282600, -256400, 65], [278400, -254600, 71], [274200, -252800, 77], [270000, -251000, 83],
  [264667, -251000, 90], [259333, -251000, 96], [254000, -251000, 102], [248667, -251000, 109], [243333, -251000, 116], [238000, -251000, 123], [234500, -251250, 126], [231000, -251500, 126]]
  .map(([x, y, b]) => ({ x, y, base: b * 100 })) };
const QUARTZ296 = 'RawQuartz:N296E309>N254E135', G_Q296 = '232'; // BP_ResourceNode232 (quartz normal, 13 m)
// uranium de N189 E180 (« ok go pour N189, S51 plus tard », 02/12/2026 ; foreuse posee ETEINTE, bouton marche / arret) :
// pile n192-uranium le long de x 1 600 m (hologramme : rampe 88 -> 91 -> 71 -> 78 m, sol sous 88 m), du pied du plateau
// a 47 m au sud-est de c0 du tronc (chaine a ~39 deg) ; tronc etage 25 (c0 -> c4), entree etage 25 (c0 -> c2), relais a
// l'aplomb de la racine de l'arbre de l'uranium du bloc (montage de S165 / S222)
PILES.uranium = { nom: 'n192-uranium', monde: true, cols: [[160000, -192000, 88], [160000, -197000, 88], [160000, -202000, 88], [160000, -207000, 91], [160000, -212000, 91],
  [160000, -217000, 91], [160000, -222000, 90], [160000, -227000, 84], [160000, -232000, 77], [160000, -236000, 76], [155500, -237500, 78]].map(([x, y, b]) => ({ x, y, base: b * 100 })) };
const URANIUM189 = 'Uranium:N189E180>N254E135', G_U189 = '484_UAID_40B076DF2F79E0DF01_2091429101'; // impur, plateau a 235 m
const GOLD = 'Gold:N129E224>N254E135', COPPER116 = 'Copper:N116E168>N254E135';
const G_PL = { caterium: '142', cuivre: '38_902' }; // BP_ResourceNode142 (caterium normal, plateau a 72 m), 38_902 (cuivre normal, 24 m)
const COPPER = 'Copper:N168E95>N254E135', QUARTZ = 'RawQuartz:N137E62>N254E135';
// BP_ResourceNode_C_UAID_... (cuivre impur, butte a 133 m), BP_ResourceNode57_UAID_... (quartz impur, terrasse a 83 m)
const G_SO = { cuivre: '_C_UAID_40B076DF2F794FE201_2126930721', quartz: '57_UAID_40B076DF2F7991DF01_1459615180' };
const zK = (k, e) => zM(PILES.canyon.cols[k].base, e); // etage e a la colonne k du canyon (monde, uu)
const SULFUR = 'Sulfur:N247E188>N254E135';
const G_SOUFRE = '71_UAID_40B076DF2F7912DC01_2042985647'; // BP_ResourceNode71, pur, plateau a 233 m (N247 E188)
// calcaires de la vallee -> fabriques communes (calcaire + silice, 1 027 au plan) : une ligne depuis N165 E237, rejointe
// par N191 E245 et N201 E226 (fusionneurs prioritaires poses sur la pile, entree de la foreuse prioritaire)
const STONE = ['Stone:N201E226>N254E135', 'Stone:N191E245>N254E135', 'Stone:N165E237>N254E135'];
const G_CALC = { N201: '77', N191: '182', N165: '181' }; // BP_ResourceNode77 (normal, 11 m), 182 (impur, 18 m), 181 (impur, 26 m)
const lireEtat = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const pileState = (nom) => lireEtat('nuke-n192-' + nom + '-pile-state.json');
const tete = (nom, f, der) => { const s = pileState(nom), n = Object.keys(s.parts).filter((k) => k.startsWith('arrivee ' + f + ' pile ')).length; return s.parts['arrivee ' + f + ' pile ' + (der ? n - 1 : 0)]; };
// lignes : id, etage, colonne d'entree, de sortie, depart, arrivee, lignes du plan portees ([] : interne)
//   'relais <cle>' (relais de ce script), 'pile:<plan.json>', 'tete <pile> <f>' (entree libre de la tete)
const LIGNES = {
  plaine: [
    ['em', 1, 0, 7, 'relais em plaine', 'pile:pile-n192-sud.json', []],
    // faconneuses de B5 : arrivees de la pile 1 vers la pile 0 (tete = pile 1, entree libre relevee le 01/12)
    ['limiteurs', 3, 2, 6, 'relais limiteurs', 'relais limiteurs B5', []],
    ['lca', 5, 4, 7, 'relais lca plaine', 'pile:pile-n192-sud.json', []],
  ],
  sud: [
    ['em', 1, 0, 1, 'pile:pile-n192-plaine.json', 'relais em SP', []],
    ['osc', 3, 0, 7, 'relais osc plaine', 'pile:pile-n192-tronc.json', []],
    ['lca', 5, 0, 7, 'pile:pile-n192-plaine.json', 'pile:pile-n192-tronc.json', []],
    // quartz de N296 vers B5 : etage 4 (73 m), entre les oscillateurs (3) et le caterium (5) : son raccord depuis c1 du
    // tronc (etage 18, 67 m) reste entre les leurs (65 -> 71 m et 71 -> 75 m) sans les croiser
    ['quartz-b5', 4, 7, 2, 'pile:pile-n192-tronc.json', 'relais quartz B5', [QUARTZ296]],
  ],
  quartzne: [
    ['quartz-b5', 1, 0, 21, 'sortie:quartz-b5 colonne', 'pile:pile-n192-canyon.json', [QUARTZ296]],
  ],
  // uranium de N189 : depuis le bras du bas de la colonne de la foreuse (pied du plateau) jusqu'a c0 du tronc
  uranium: [
    ['uranium', 1, 0, 10, 'sortie:uranium colonne', 'pile:pile-n192-tronc.json', [URANIUM189]],
  ],
  // entree a c1 : vers c0, le convoyeur de la pile sud arrivait d'equerre sur l'accroche (tournee vers le nord) et
  // reculait (garde de forme, -0,06) ; vers c1 il arrive a ~40 deg
  tronc: [
    ['osc', 17, 1, 4, 'pile:pile-n192-sud.json', 'pile:pile-n192-entree.json', []],
    ['lca', 20, 1, 7, 'pile:pile-n192-sud.json', 'relais lca Q2', []],
    // soufre de N247 E188 : ligne du canyon chainee a c6 (etage 3 de S165, soufre-bande) -> relais soufre bande de S165 ;
    // les cellules (U1c 2) prennent leur part par un repartiteur pose sur le troncon c6 > c5 (phase soufreSP)
    ['soufre-bande', 3, 6, 1, 'pile:pile-n192-canyon.json', 'relais soufre bande', [SULFUR]],
    // calcaires de la vallee : ligne du canyon chainee a c9 (etage 4 de S165) -> relais calcaire de S165 ; la silice prend
    // sa part par un repartiteur pose sur le troncon c9 > c10 (phase calcaireSP)
    ['calcaire', 4, 9, 10, 'pile:pile-n192-canyon.json', 'relais calcaire', STONE],
    // sud-ouest : cuivre (etage 1 de S165, cuivre-ouest) -> relais cuivre ouest ; la part du relais cuivre est par un
    // repartiteur pose sur le troncon c0 > c1 (phase cuivreSP) ; quartz a l'etage 13 (libre ; l'etage 22 de S165 etait trop
    // haut pour la chaine depuis l'ouest) -> relais quartz -> silice 0
    ['cuivre', 1, 0, 10, 'pile:pile-n192-ouest.json', 'relais cuivre ouest', [COPPER]],
    ['quartz', 13, 0, 9, 'pile:pile-n192-ouest.json', 'relais quartz', [QUARTZ]],
    // quartz de N296 vers B5 : du canyon (c6, comme le soufre) au bout sud c0, chaine sur la pile sud (c7, etage 1, 67 m) ;
    // etage 18 : a l'etage 19, le raccord du canyon passait a 2 m sous le caterium (etage 20) qui part de c6 vers le nord
    // sortie a c1 : a c0, la ligne arrivee vers le sud repartait a angle droit vers la pile sud (« retour en arriere », 0,06
    // refuse) ; de c1, ~38 deg, comme les oscillateurs et le caterium dans l'autre sens
    ['quartz-b5', 18, 6, 1, 'pile:pile-n192-canyon.json', 'pile:pile-n192-sud.json', [QUARTZ296]],
    // uranium de N189 : etage 25 de S165, de c0 (chaine de la pile uranium, par le sud-est) a c4 -> entree
    ['uranium', 25, 0, 4, 'pile:pile-n192-uranium.json', 'pile:pile-n192-entree.json', [URANIUM189]],
  ],
  sudouestb: [
    ['quartz', 1, 0, 13, 'sortie:quartz colonne', 'pile:pile-n192-sud-ouest.json', [QUARTZ]],
    // plaine : depuis la cote sud (entree a c10), vers le sud-ouest
    ['caterium', 3, 10, 13, 'pile:pile-n192-cote-sud.json', 'pile:pile-n192-sud-ouest.json', [GOLD]],
    ['cuivre-b3', 5, 10, 13, 'pile:pile-n192-cote-sud.json', 'pile:pile-n192-sud-ouest.json', [COPPER116]],
  ],
  // cuivre : bras du bas de la colonne de la foreuse (au nord-est de la butte) -> colonne 2
  sudouest: [
    ['quartz', 3, 0, 15, 'pile:pile-n192-sud-ouest-b.json', 'pile:pile-n192-ouest.json', [QUARTZ]],
    ['cuivre', 1, 2, 15, 'sortie:cuivre colonne', 'pile:pile-n192-ouest.json', [COPPER]],
    // plaine : sortie a c7, droit au nord vers la plaine ouest
    ['caterium', 5, 0, 7, 'pile:pile-n192-sud-ouest-b.json', 'pile:pile-n192-plaine-ouest.json', [GOLD]],
    ['cuivre-b3', 7, 0, 7, 'pile:pile-n192-sud-ouest-b.json', 'pile:pile-n192-plaine-ouest.json', [COPPER116]],
  ],
  // cote sud : caterium depuis le bras du bas de la colonne de sa foreuse (c0, bout est) ; cuivre de N116 depuis le bras du
  // haut de l'ascenseur de sa foreuse (c15)
  cotesud: [
    ['caterium', 1, 0, 32, 'sortie:caterium colonne', 'pile:pile-n192-sud-ouest-b.json', [GOLD]],
    ['cuivre-b3', 3, 15, 32, 'sortie:cuivre-b3 colonne', 'pile:pile-n192-sud-ouest-b.json', [COPPER116]],
  ],
  plaineouest: [
    ['caterium', 1, 0, 11, 'pile:pile-n192-sud-ouest.json', 'relais caterium B4 bas', [GOLD]],
    ['cuivre-b3', 3, 0, 13, 'pile:pile-n192-sud-ouest.json', 'relais cuivre B3 bas', [COPPER116]],
  ],
  ouest: [
    ['quartz', 3, 0, 7, 'pile:pile-n192-sud-ouest.json', 'pile:pile-n192-tronc.json', [QUARTZ]],
    ['cuivre', 1, 0, 7, 'pile:pile-n192-sud-ouest.json', 'pile:pile-n192-tronc.json', [COPPER]],
  ],
  entree: [
    ['osc', 17, 0, 4, 'pile:pile-n192-tronc.json', 'relais osc U1b', []],
    // depart : bras du haut de l'ascenseur pose sur la sortie du repartiteur du soufre (etage 13 de S165)
    ['soufre-cellules', 13, 0, 3, 'sortie:soufre SP haut', 'relais soufre U1c', [SULFUR]],
    // uranium : etage 25 de c0 a c2 -> relais a l'aplomb de la racine (montage de S165)
    ['uranium', 25, 0, 2, 'pile:pile-n192-tronc.json', 'relais uranium', [URANIUM189]],
  ],
  // soufre : une ligne depuis le bras du bas de la colonne de la foreuse (etage 1, 79 m a K6), jusqu'a K0
  canyon: [
    ['soufre-bande', 1, 6, 0, 'sortie:soufre colonne', 'pile:pile-n192-tronc.json', [SULFUR]],
    // calcaires : depuis le relais B de la foreuse de N165 E237 (colonne 39, au sud de la vallee) jusqu'a K0
    ['calcaire', 3, 39, 0, 'sortie:calcaire N165', 'pile:pile-n192-tronc.json', STONE],
    // quartz de N296 vers B5 : depuis la branche du nord-est (chainee a c17), etage 9 (a l'etage 7, le raccord a l'etage
    // 19 du tronc montait de 16 m sur 49 m : 0,59)
    ['quartz-b5', 9, 17, 0, 'pile:pile-n192-quartz-ne.json', 'pile:pile-n192-tronc.json', [QUARTZ296]],
  ],
};
// relais : bloc (repere du bloc, ceux de S222 / S165) ; plaine (monde), sortie le long de la pile
const RELAIS_B = {
  'relais em SP': { at: { x: -77800, y: -243695, z: zM(BASE_T, 18) }, cap: CAPB.O, spl: true },
  'relais osc U1b': { at: { x: -89300, y: -251800, z: 4000 }, cap: CAPB.O },
  'relais lca Q2': { at: { x: -93300, y: -269600, z: 5300 }, cap: CAPB.E },
  // soufre : relais de S165 a l'identique (nuke-s165-couloir.js RELAIS)
  'relais soufre bande': { at: { x: -75000, y: -270400, z: 2000 }, cap: CAPB.S },
  'relais soufre U1c': { at: { x: -89300, y: -257005, z: 4000 }, cap: CAPB.O },
  // calcaire et silice : relais de S165 a l'identique
  'relais calcaire': { at: { x: -101000, y: -270000, z: 2200 }, cap: CAPB.S },
  'relais silice calcaire': { at: { x: -98400, y: -269600, z: 5300 }, cap: CAPB.E },
  // cuivre et quartz : relais de S165 a l'identique
  'relais cuivre ouest': { at: { x: -100600, y: -268400, z: 1600 }, cap: CAPB.E },
  'relais cuivre est': { at: { x: -74000, y: -270400, z: 1800 }, cap: CAPB.S },
  'relais quartz': { at: { x: -98000, y: -269600, z: 4900 }, cap: CAPB.E },
  // uranium : relais a l'aplomb de l'entree arriere de la racine de l'arbre (nuke-s165-couloir.js RELAIS)
  'relais uranium': { at: { x: -86300, y: -261100, z: 6400 }, cap: CAPB.N },
};
const RELAIS_M = {
  'relais em plaine': { at: { x: XP, y: -273900, z: zM(BASE_P, 1) }, cap: CAPM.S },
  'relais limiteurs': { at: { x: XP, y: -263800, z: zM(BASE_P, 3) }, cap: CAPM.S },
  'relais lca plaine': { at: { x: XP, y: -255700, z: zM(BASE_P, 5) }, cap: CAPM.S },
  // sortie des limiteurs : relais sur l'axe entre c6 et c7 (3 m entre les etages 1 et 5), sortie a l'est -> colonne
  // d'ascenseurs -> tete de l'arrivee 2 des faconneuses de B5 (58 m, entree est)
  'relais limiteurs B5': { at: { x: XP, y: -243900, z: zM(BASE_P, 3) }, cap: CAPM.E },
  'relais osc plaine': { at: { x: 119700, y: YS, z: zM(BASE_S, 3) }, cap: CAPM.E },
  // tetes basses de B4 / B3 : relais sur l'axe de la plaine ouest au droit de la tete (entree sud tournee vers la colonne),
  // sortie a l'est -> colonne d'ascenseurs jusqu'a la tete (entree ouest)
  // quartz de B5 : relais 32 m au nord-ouest de c2 de la pile sud, a 63 m (hologramme jaune n192-quartz-b5), sortie ouest
  'relais quartz B5': { at: { x: 127500, y: -244500, z: 6300 }, cap: CAPM.O },
  'relais caterium B4 bas': { at: { x: 100800, y: -251623, z: zM(3000, 1) }, cap: CAPM.E },
  'relais cuivre B3 bas': { at: { x: 100800, y: -260623, z: zM(3000, 3) }, cap: CAPM.E },
};
const acteurRelais = (k) => (RELAIS_B[k] ? PB.st.actors[k] : PM.st.actors[k]);
const relaisDe = (k) => RELAIS_B[k] || RELAIS_M[k];
const monde = (k) => { const r = relaisDe(k); return RELAIS_B[k] ? R.monde(r.at) : r.at; };

// --- sorties de la plaine (relevees le 01/12/2026, monde) ------------------------------------------------------------
async function sortieLibre(nom, prefixe) {
  const s = pileState(nom);
  for (const k of Object.keys(s.parts).filter((x) => x.startsWith(prefixe))) if ((await client.call('connections', s.parts[k])).some((c) => c.direction === 'output' && !c.connected && c.name === 'Output1')) return s.parts[k];
  throw new Error(nom + ' : aucune sortie Output1 libre (' + prefixe + ')');
}

const PH = {
  async relais() {
    etiquettes(TAG, CIRC, 'role:relais');
    for (const [k, r] of Object.entries(RELAIS_B)) await PB.build(k, r.spl ? REC.splitter : REC.merger, r.at, r.cap, AIR);
    for (const [k, r] of Object.entries(RELAIS_M)) await PM.build(k, r.spl ? REC.splitter : REC.merger, r.at, r.cap, AIR);
  },
  // plans de pile-convoyeurs (monde) : depart = sortie Output1 du relais ; arrivee = entree du relais la plus tournee vers la
  // colonne, ou entree libre de la tete
  async plan() {
    const entreeVers = async (k, col) => {
      const a = acteurRelais(k); if (!a) throw new Error(k + ' : pas encore pose (phase relais)');
      const r = monde(k), d = { x: col.x - r.x, y: col.y - r.y }, n = Math.hypot(d.x, d.y) || 1;
      const cs = (await client.call('connections', a)).filter((c) => c.direction === 'input' && !c.connected);
      cs.sort((p, q) => (q.normal.x * d.x + q.normal.y * d.y) - (p.normal.x * d.x + p.normal.y * d.y));
      if (!cs.length || (cs[0].normal.x * d.x + cs[0].normal.y * d.y) / n < 0.15) throw new Error(k + ' : aucune entree libre tournee vers la colonne');
      return short(a) + '.' + cs[0].name;
    };
    const ancienPlan = (nom) => { const f = path.join(__dirname, 'layouts', 'pile-' + nom + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).lignes : []; };
    const ref = async (k, sens, col, pileNom) => {
      if (k.startsWith('pile:')) return k;
      if (k.startsWith('acteur:')) return k.slice(7);
      // 'sortie:<cle>' : sortie libre d'une piece posee par une phase de ce script (etat monde), ou celle du plan precedent
      if (k.startsWith('sortie:')) {
        const a = PM.st.actors[k.slice(7)]; if (!a) throw new Error(k + ' : pas encore pose');
        const anc = ancienPlan(pileNom).find((l) => typeof l.de === 'string' && l.de.startsWith(short(a) + '.'));
        if (anc) return anc.de;
        const o = (await client.call('connections', a)).find((c) => c.direction === 'output' && !c.connected);
        if (!o) throw new Error(k + ' : aucune sortie libre');
        return short(a) + '.' + o.name;
      }
      if (k.startsWith('tete ')) { const [, nom, f, d] = k.split(' '); return short(tete(nom, f, d === 'der')) + '.Input1'; }
      const a = acteurRelais(k); if (!a) throw new Error(k + ' : pas encore pose (phase relais)');
      const anc = ancienPlan(pileNom).find((l) => typeof (sens === 'de' ? l.de : l.a) === 'string' && (sens === 'de' ? l.de : l.a).startsWith(short(a) + '.'));
      if (anc) return sens === 'de' ? anc.de : anc.a;
      return sens === 'de' ? short(a) + '.Output1' : await entreeVers(k, col);
    };
    for (const [cle, Pi] of Object.entries(PILES)) {
      const cols = Pi.cols.map((c) => { const b = c.base != null ? c.base : Pi.base, w = Pi.monde ? { x: c.x, y: c.y, z: b } : R.monde({ x: c.x, y: c.y, z: b }); return { x: Math.round(w.x), y: Math.round(w.y), base: Math.round(w.z) }; });
      const lignes = [];
      for (const [id, etage, entree, sortie, de, a, plan] of LIGNES[cle] || []) {
        try { lignes.push({ id, etage, entree, sortie, de: await ref(de, 'de', cols[entree], Pi.nom), a: await ref(a, 'a', cols[sortie], Pi.nom), plan }); }
        catch (e) { console.log('   ' + Pi.nom + ' ' + id + ' : en attente (' + e.message + ')'); }
      }
      const f = path.join(__dirname, 'layouts', 'pile-' + Pi.nom + '.json');
      if (!DRY) fs.writeFileSync(f, JSON.stringify({ nom: Pi.nom, colonnes: cols, lignes }, null, 1) + '\n');
      console.log(path.basename(f), ':', cols.length, 'colonnes,', lignes.length, 'lignes', DRY ? '(essai, non ecrit)' : '');
      if (DRY) for (const l of lignes) console.log('   ', l.id, 'e' + l.etage, 'c' + l.entree + '->c' + l.sortie, l.de, '->', l.a);
    }
  },
  async raccords() {
    const noms = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : ['plaine', 'bloc'];
    etiquettes(TAG, CIRC, 'role:raccord');
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    const TB = require('./trajet-lib')({ P: PB, call: R.call, REC });
    const fait = (k) => !!PM.st.links[k + ' > fin'];
    if (noms.includes('plaine')) {
      // barres EM : sortie ouest du collecteur (110 391 ; -269 923 ; 65 m) -> 12 m a l'ouest -> nord (y -273 900) -> est
      // jusqu'au relais au nord de c0 (entree ouest)
      if (!fait('em plaine')) await TM.trajet('em plaine', await sortieLibre('barres-em', 'collecteur'), 'O', [{ x: 109191, y: -269923, z: 6500 }, { x: 109191, y: -273900, z: 6500 }, { x: 116800, y: -273900, z: zM(BASE_P, 1) }], PM.A('relais em plaine'), 'O');
      // limiteurs : bout ouest de l'arrivee 1 des barres EM (110 591 ; -265 623 ; 70 m) -> 12 m a l'ouest -> sud jusqu'au
      // couloir libre entre B2 et B3 (y -263 800) -> est jusqu'au relais (entree ouest)
      if (!fait('limiteurs plaine')) await TM.trajet('limiteurs plaine', await sortieLibre('barres-em', 'arrivee 1'), 'O', [{ x: 109391, y: -265623, z: 7000 }, { x: 109391, y: -263800, z: 7000 }, { x: 116800, y: -263800, z: zM(BASE_P, 3) }], PM.A('relais limiteurs'), 'O');
      // caterium : bout ouest de l'arrivee 1 du quickwire B (112 591 ; -256 623 ; 70 m) -> 12 m a l'ouest -> sud (y -255 700,
      // au sud des piles de B3) -> est jusqu'au relais (entree ouest)
      if (!fait('lca plaine')) await TM.trajet('lca plaine', await sortieLibre('quickwire-B', 'arrivee 1'), 'O', [{ x: 111391, y: -256623, z: 7000 }, { x: 111391, y: -255700, z: 7000 }, { x: 116800, y: -255700, z: zM(BASE_P, 5) }], PM.A('relais lca plaine'), 'O');
      // oscillateurs : collecteur des faconneuses (116 491 ; -239 223 ; 65 m, sortie est) -> est (x 119 700) -> ascenseur
      // jusqu'a 71 m -> nord jusqu'au relais (entree sud)
      const osc = lireEtat('nuke-n192-oscillateurs-pile-state.json').parts['collecteur pile 1'];
      await TM.trajet('osc plaine', osc, 'E', [{ x: 119700, y: -239223, z: 6500 }, { x: 119700, y: -239223, z: zM(BASE_S, 3) }], PM.A('relais osc plaine'), 'S');
      // limiteurs -> faconneuses : relais de sortie (81 m) -> est (7 m) -> sud a 81 m jusqu'au droit de la tete -> colonne
      // jusqu'a 58 m, bras du bas vers l'ouest -> convoyeur sous la pile -> tete (entree est). 01/12 : a l'ouest de la pile,
      // le relais a 81 m touchait les faconneuses (degagement souple), et une colonne au nord de la tete tournait son bras a
      // l'oppose du relais suivant
      await TM.trajet('limiteurs B5', PM.A('relais limiteurs B5'), 'E', [{ x: 118700, y: -243900, z: zM(BASE_P, 3) }, { x: 118700, y: -243228, z: zM(BASE_P, 3) }, { x: 118700, y: -243228, z: 5800 }], tete('oscillateurs', 2, true), 'E');
    }
    // cuivre et quartz : raccords de S165 (relais cuivre ouest -> haut minerai cuivre ; relais cuivre est -> bas minerai
    // cuivre, ascenseur ; relais quartz -> silice arrivee 0)
    if (noms.includes('cuivre')) {
      const Rl = (k) => PB.A(k), com = lireEtat('nuke-n192-communes-state.json').actors;
      await TB.lien('cuivre ouest > tete', Rl('relais cuivre ouest'), 'E', com['haut minerai cuivre tete'], 'O');
      await TB.trajet('cuivre est', Rl('relais cuivre est'), 'S', [{ x: -74000, y: -265600, z: 1800 }, { x: -74000, y: -265600, z: -1600 }], com['bas minerai cuivre tete'], 'E');
    }
    if (noms.includes('quartz')) await TB.lien('quartz > silice', PB.A('relais quartz'), 'E', tete('silice', 0), 'O');
    // uranium : relais -> ascenseur de 36 m dans l'entree arriere de la racine (uranium-s222.js racine)
    if (noms.includes('uranium')) await TB.lien('uranium racine', PB.A('relais uranium'), 'N', lireEtat('nuke-n192-state.json').actors['uranium racine'], 'N', true);
    // calcaire : raccords de S165 (relais calcaire -> bas calcaire des fabriques communes, ascenseur ; relais silice
    // calcaire -> silice arrivee 1)
    if (noms.includes('calcaire')) {
      const Rl = (k) => PB.A(k), com = lireEtat('nuke-n192-communes-state.json').actors;
      await TB.trajet('calcaire', Rl('relais calcaire'), 'S', [{ x: -101000, y: -265600, z: 2200 }, { x: -101000, y: -265600, z: -1600 }], com['bas calcaire tete'], 'O');
      await TB.lien('silice calcaire > silice', Rl('relais silice calcaire'), 'E', tete('silice', 1), 'O');
    }
    // soufre : raccords de S165 (relais soufre bande -> haut soufre des fabriques communes ; relais soufre U1c -> U1c 2)
    if (noms.includes('soufre')) {
      const Rl = (k) => PB.A(k), com = lireEtat('nuke-n192-communes-state.json').actors;
      await TB.trajet('soufre bande', Rl('relais soufre bande'), 'S', [{ x: -75000, y: -268400, z: 2000 }], com['haut soufre tete'], 'E');
      await TB.trajet('soufre U1c', Rl('relais soufre U1c'), 'O', [{ x: -91400, y: -257005, z: 4000 }], tete('U1c', 2), 'O', { finLift: true });
    }
    if (noms.includes('bloc')) {
      const Rl = (k) => PB.A(k);
      // raccords de S222 (repere du bloc identique)
      await TB.lien('em SP > PuB 1', Rl('relais em SP'), 'O', tete('PuB', 1), 'E');
      await TB.trajet('em U1b', Rl('relais em SP'), 'N', [
        { x: -77800, y: -244500, z: 5000 }, { x: -89300, y: -244500, z: 5000 }, { x: -89300, y: -252605, z: 5000 }, { x: -90400, y: -252605, z: 5000 },
      ], tete('U1b', 0), 'O', { finLift: true });
      await TB.trajet('osc U1b', Rl('relais osc U1b'), 'O', [{ x: -91600, y: -251800, z: 4000 }, { x: -91600, y: -252605, z: 4000 }], tete('U1b', 1), 'O', { finLift: true });
      await TB.lien('lca Q2 > tete', Rl('relais lca Q2'), 'E', tete('quickwire-Q2', 1), 'O');
      await TB.trajet('chaine lca Q2 > Q1', tete('quickwire-Q2', 1, true), 'E', [{ x: -85850, y: -269600, z: 5300 }], tete('quickwire-Q1', 1), 'O');
    }
  },
  // --- soufre de N247 E188 (Sulfur:N247E188>N254E135, 816) --------------------------------------------------------------
  // foreuse Mk3 a 250 % : node foreuses.js 71_UAID_40B076DF2F7912DC01_2042985647@-90 --nom arrivees-n192 ; sortie (188 183 ;
  // -248 268 ; 234,3 m) au nord ; ligne a 237 m (plateau a 231-234 m jusqu'a son bord, y -2 495 m ; terrasses de 153 et
  // 124 m ensuite) ; colonne au-dessus de l'eau du canyon (y -2 590 m, la falaise de 118 m est a y -2 575 m) jusqu'a l'etage
  // 1 de K6 (79 m), bras du bas a l'ouest : depart de la ligne du canyon (convoyeur de 48 m jusqu'a K6, ~36 deg)
  async soufre() {
    etiquettes(TAG, 'circuit:nuke-n192-soufre', 'role:arrivee', 'ligne:' + SULFUR);
    const fF = path.join(__dirname, 'foreuses-arrivees-n192-state.json');
    const F = fs.existsSync(fF) ? (lireEtat('foreuses-arrivees-n192-state.json')[G_SOUFRE] || {}).foreuse : null;
    if (!F && !DRY) throw new Error('foreuse ' + G_SOUFRE + ' non posee (node foreuses.js ' + G_SOUFRE + '@-90 --nom arrivees-n192)');
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    await TM.trajet('soufre', F, 'N', [{ x: 188183, y: -253700, z: 23700 }, { x: 188183, y: -259000, z: 23700 }, { col: true, z: zK(6, 1) }], null, 'E');
    if (DRY) return;
    const k = Object.keys(PM.st.links).filter((x) => x.startsWith('soufre 2 ascenseur ')).sort().pop();
    if (!k) throw new Error('colonne du soufre absente');
    PM.st.actors['soufre colonne'] = PM.st.links[k]; PM.save();
    console.log('soufre colonne'.padEnd(44), short(PM.st.actors['soufre colonne']));
  },
  // partage pour les cellules : repartiteur pose sur le troncon c6 > c5 de soufre-bande (etage 3, 37 m), 10 m avant c5 ;
  // ascenseur sur sa sortie ouest (cote de l'entree) jusqu'a l'etage 13 (57 m), bras du haut a l'ouest : depart de
  // soufre-cellules, qui rejoint c0 de l'entree (14 m, ~42 deg)
  async soufreSP() {
    etiquettes(TAG, 'circuit:nuke-n192-soufre', 'role:arrivee', 'ligne:' + SULFUR);
    const lay = JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-n192-tronc.json'), 'utf8'));
    const c6 = lay.colonnes[6], c5 = lay.colonnes[5], z3 = zM(c5.base, 3);
    if (!PM.st.actors['soufre SP']) {
      // troncon c6 > c5 : celui dont l'entree (ConveyorAny0) est a c6 (le raccord K0 > c6 appartient a la pile du canyon)
      let belt = null;
      for (const b of lireEtat('pile-n192-tronc-state.json').lignes['soufre-bande'] || []) {
        const i0 = (await client.call('connections', b)).find((c) => c.name === 'ConveyorAny0');
        if (i0 && Math.hypot(i0.location.x - c6.x, i0.location.y - c6.y) < 300) { belt = b; break; }
      }
      if (!belt) throw new Error('soufre-bande du tronc : troncon c6 > c5 absent (pile pas encore posee ?)');
      const d = { x: c5.x - c6.x, y: c5.y - c6.y }, L = Math.hypot(d.x, d.y), t = (L - 1000) / L;
      const at = { x: Math.round(c6.x + d.x * t), y: Math.round(c6.y + d.y * t), z: z3 }, vise = { x: at.x, y: at.y, z: at.z + 300 };
      const pre = await client.call('buildAim', REC.splitter, vise, at, { onActor: belt, dryRun: true });
      console.log('soufre SP'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '', short(belt));
      if (DRY) return;
      const r = await client.call('buildAim', REC.splitter, vise, at, { onActor: belt });
      if (!r.built) throw new Error('soufre SP non construit ' + JSON.stringify(r).slice(0, 200));
      PM.st.actors['soufre SP'] = r.actor; PM.save();
      console.log('soufre SP'.padEnd(44), 'construit', short(r.actor));
    }
    if (!PM.st.actors['soufre SP haut']) {
      const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
      const sp = PM.st.actors['soufre SP'], o = (await client.call('connections', sp)).find((c) => c.direction === 'output' && !c.connected && c.normal.x < -0.8);
      if (!o) throw new Error('soufre SP : pas de sortie libre a l\'ouest');
      PM.st.actors['soufre SP haut'] = await TM.colonne('soufre SP', sp, 'O', o.location.z, zM(c5.base, 13), 'O'); PM.save();
      console.log('soufre SP haut'.padEnd(44), short(PM.st.actors['soufre SP haut']));
    }
  },
  // courant de la foreuse du soufre : poteaux Mk3 a 10 m a l'est de la ligne (plateau, puis en l'air au-dessus des
  // terrasses), puis vers le poteau du canyon (circuit principal) le plus proche, portees de 65 m au plus
  async courantSoufre() {
    etiquettes(TAG, 'circuit:nuke-n192-soufre', 'role:courant');
    const F = (lireEtat('foreuses-arrivees-n192-state.json')[G_SOUFRE] || {}).foreuse;
    const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
    const principal = (await client.call('power', PRINCIPAL)).circuitId;
    const items = (await client.call('scan', 'FGBuildablePowerPole', { x: 186000, y: -260500, z: 8000 }, 8000, 40, {})).items;
    let Q = null;
    for (const it of items) { const pw = await client.call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { Q = it; break; } }
    if (!Q) throw new Error('aucun poteau du circuit principal (' + principal + ') a moins de 80 m du pied du soufre');
    const q = Q.location || Q.position || Q;
    console.log('poteau du canyon'.padEnd(44), short(Q.path), JSON.stringify({ x: Math.round(q.x), y: Math.round(q.y), z: Math.round(q.z) }));
    const W = [{ x: 189500, y: -247468, z: 23400 }, { x: 189200, y: -256000, z: 23800 }, { x: q.x, y: q.y, z: q.z }], pts = [W[0]];
    for (let i = 1; i < W.length; i++) {
      const a = W[i - 1], b = W[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 6500);
      for (let j = 1; j <= n; j++) if (i < W.length - 1 || j < n) pts.push({ x: Math.round(a.x + ((b.x - a.x) * j) / n), y: Math.round(a.y + ((b.y - a.y) * j) / n), z: Math.round(a.z + ((b.z - a.z) * j) / n) });
    }
    const cles = pts.map((_, i) => 'courant soufre ' + i);
    for (const [i, p] of pts.entries()) await PM.build(cles[i], REC.pole, p, 0, AIR);
    await PM.cables([[F, PM.A(cles[0])], ...cles.slice(1).map((c, i) => [PM.A(cles[i]), PM.A(c)]), [PM.A(cles[cles.length - 1]), Q.path]], (a) => (a === F ? 'foreuse soufre' : Object.keys(PM.st.actors).find((k) => PM.st.actors[k] === a) || short(a)));
  },
  // --- calcaires de la vallee (N165 E237, N191 E245, N201 E226 -> calcaire + silice des communes, 1 027) ----------------
  // foreuses Mk3 a 250 % : node foreuses.js 181@90 182@180 77@0 --nom arrivees-n192 ; puis calcaireN165, pile du canyon
  // (colonnes, convoyeurs), pile du tronc, calcairePiquages, calcaireSP, raccords calcaire, courant (n192-couloirs.js
  // courant canyon --suite, puis courantCalcaires)
  // N165 E237 (impur, 26 m ; 46 m a l'ouest de l'axe) : sortie au sud (237 355 ; -164 136 ; 27 m) -> relais A au sud
  // (y -1 595 m) -> relais B a l'est (240 000), tourne au nord : depart de la ligne, convoyeur de 32 m jusqu'a la
  // colonne 39 (242 000 ; -162 000), ~39 deg avant de repartir au nord le long de la vallee
  async calcaireN165() {
    etiquettes(TAG, 'circuit:nuke-n192-calcaire', 'role:arrivee', ...STONE.map((k) => 'ligne:' + k));
    // foreuse absente (refusee le 01/12 a tous les caps : obstacle a miner a la main) : relais poses quand meme, la ligne
    // part du relais B ; le convoyeur foreuse > A se pose a la reprise
    const F = foreuse(G_CALC.N165);
    if (!F) console.log('calcaire N165'.padEnd(44), 'foreuse ' + G_CALC.N165 + ' absente : relais seuls');
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    await TM.trajet('calcaire N165', F, 'S', [{ x: 237355, y: -159500, z: 3800 }, { x: 240000, y: -159500, z: 3800 }], null, 'S');
    if (DRY) return;
    PM.st.actors['calcaire N165'] = PM.A('calcaire N165 1'); PM.save();
    console.log('calcaire N165'.padEnd(44), short(PM.st.actors['calcaire N165']));
  },
  // N191 E245 et N201 E226 : fusionneur prioritaire pose sur la ligne du calcaire de la pile (entree de la foreuse
  // prioritaire), au droit de la foreuse ; N191 (29 m a l'est de l'axe) : sortie a l'ouest, ascenseur accroche a la sortie
  // jusqu'a la hauteur du fusionneur (57 m), un convoyeur jusqu'a lui ; N201 (167 m a l'ouest) : sortie a l'est, colonne
  // accrochee a la sortie jusqu'a 54 m, ligne droite le long de y -2 007 m (relais tous les 38 m), fusionneur par l'ouest
  async calcairePiquages() {
    etiquettes(TAG, 'circuit:nuke-n192-calcaire', 'role:arrivee', ...STONE.map((k) => 'ligne:' + k));
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    // N191 : troncon c33 > c32, au droit de la foreuse (y -190 903)
    const J191 = await fusionPile('calcaire N191 jonction', 'calcaire', 33, -190903, { x: 1, y: 0 });
    const F191 = foreuse(G_CALC.N191);
    if (J191 && F191 && !PM.st.links['calcaire N191 > jonction']) {
      const e = (await client.call('connections', J191)).find((c) => c.direction === 'input' && !c.connected && c.normal.x > 0.7);
      if (!e) throw new Error('calcaire N191 jonction : entree est prise ou absente');
      const z0 = (await client.call('connections', F191)).find((c) => c.direction === 'output').location.z;
      const L = await TM.colonne('calcaire N191', F191, 'O', z0, e.location.z, 'O');
      await TM.lien('calcaire N191 > jonction', L, 'O', J191, 'E');
    }
    // N201 : troncon c31 > c30, au droit de la ligne (y -200 702)
    const J201 = await fusionPile('calcaire N201 jonction', 'calcaire', 31, -200702, { x: -1, y: 0 });
    const F201 = foreuse(G_CALC.N201);
    if (J201 && F201) {
      const e = (await client.call('connections', J201)).find((c) => c.direction === 'input' && c.normal.x < -0.7);
      await TM.trajet('calcaire N201', F201, 'E', [{ col: true, x: 227500, y: -200702, z: Math.round(e.location.z) }, { x: 239000, y: -200702, z: Math.round(e.location.z) }], J201, 'O');
    }
  },
  // silice : repartiteur pose sur le troncon c9 > c10 du calcaire (etage 4, 39 m), au droit du relais silice calcaire de
  // S165 (14 m apres c9) ; ascenseur sur sa sortie ouest jusqu'a 70 m, bras du haut a l'ouest, convoyeur de 20 m jusqu'au
  // relais (entree est)
  async calcaireSP() {
    etiquettes(TAG, 'circuit:nuke-n192-calcaire', 'role:arrivee', ...STONE.map((k) => 'ligne:' + k));
    const lay = JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-n192-tronc.json'), 'utf8'));
    const c9 = lay.colonnes[9], rs = monde('relais silice calcaire');
    if (!PM.st.actors['calcaire SP']) {
      const belt = await convoyeurDe('pile-n192-tronc-state.json', 'calcaire', c9);
      if (!belt) throw new Error('calcaire du tronc : troncon c9 > c10 absent');
      const at = { x: c9.x, y: Math.round(rs.y), z: zM(c9.base, 4) };
      const r = await poseSurConvoyeur('calcaire SP', REC.splitter, belt, at);
      if (!r) return;
      await majCoupe('pile-n192-tronc-state.json', 'calcaire', belt, r);
    }
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    if (!PM.st.actors['calcaire SP haut']) {
      const sp = PM.st.actors['calcaire SP'], o = (await client.call('connections', sp)).find((c) => c.direction === 'output' && !c.connected && c.normal.x < -0.8);
      if (!o) throw new Error('calcaire SP : pas de sortie libre a l\'ouest');
      PM.st.actors['calcaire SP haut'] = await TM.colonne('calcaire SP', sp, 'O', o.location.z, Math.round(rs.z), 'O'); PM.save();
    }
    await TM.lien('calcaire SP > silice', PM.st.actors['calcaire SP haut'], 'O', PB.A('relais silice calcaire'), 'E');
  },
  // --- sud-ouest : cuivre N168 E95 (215,2) et quartz N137 E62 (279,9) -> fabriques communes ----------------------------
  // foreuses Mk3 a 250 % : node foreuses.js _C_UAID_40B076DF2F794FE201_2126930721@0 57_UAID_40B076DF2F7991DF01_1459615180@-90
  // --nom arrivees-n192 ; puis cuivreN168, quartzN137, relais, plan, piles (sud-ouest-b, sud-ouest, ouest, tronc), cuivreSP,
  // raccords cuivre,quartz, courantSudOuest
  // cuivre : butte a 130-134 m, sol bas (20 m) a l'est de x 1 010 m ; sortie est (134 m) -> relais A (x 990) et B (x 1 017)
  // a 137 m le long de y -1 684 m -> colonne jusqu'a l'etage 1 du sud-ouest (33 m), bras du bas au nord -> colonne 2 de la
  // pile (105 000 ; -173 000), 55 m, ~33 deg
  async cuivreN168() {
    etiquettes(TAG, 'circuit:nuke-n192-cuivre', 'role:arrivee', 'ligne:' + COPPER);
    const F = foreuse(G_SO.cuivre);
    if (!F && !DRY) throw new Error('foreuse du cuivre non posee (node foreuses.js ' + G_SO.cuivre + '@0 --nom arrivees-n192)');
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    await TM.trajet('cuivre N168', F, 'E', [{ x: 99000, y: -168442, z: 13700 }, { x: 101700, y: -168442, z: 13700 }, { col: true, x: 102000, y: -168442, z: 3300 }], null, 'S');
    if (DRY) return;
    const k = Object.keys(PM.st.links).filter((x) => x.startsWith('cuivre N168 2 ascenseur ')).sort().pop();
    if (!k) throw new Error('colonne du cuivre absente');
    PM.st.actors['cuivre colonne'] = PM.st.links[k]; PM.save();
    console.log('cuivre colonne'.padEnd(44), short(PM.st.actors['cuivre colonne']));
  },
  // quartz : terrasse a 74-84 m, mer des y -1 410 m ; sortie nord (85 m) -> relais R1 (y -1 410) puis R2 a l'ouest
  // (x 608) a 88 m, au-dessus de l'eau -> colonne jusqu'a l'etage 1 de sud-ouest-b (33 m), bras du bas a l'est -> colonne 0
  // (62 000 ; -142 000), ~34 deg
  async quartzN137() {
    etiquettes(TAG, 'circuit:nuke-n192-quartz', 'role:arrivee', 'ligne:' + QUARTZ);
    const F = foreuse(G_SO.quartz);
    if (!F && !DRY) throw new Error('foreuse du quartz non posee (node foreuses.js ' + G_SO.quartz + '@-90 --nom arrivees-n192)');
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    await TM.trajet('quartz N137', F, 'N', [{ x: 62290, y: -141000, z: 8800 }, { x: 60800, y: -141000, z: 8800 }, { col: true, x: 60500, y: -141000, z: 3300 }], null, 'O');
    if (DRY) return;
    const k = Object.keys(PM.st.links).filter((x) => x.startsWith('quartz N137 2 ascenseur ')).sort().pop();
    if (!k) throw new Error('colonne du quartz absente');
    PM.st.actors['quartz colonne'] = PM.st.links[k]; PM.save();
    console.log('quartz colonne'.padEnd(44), short(PM.st.actors['quartz colonne']));
  },
  // relais cuivre est : repartiteur pose sur le troncon c0 > c1 du cuivre (etage 1, 33 m), au droit du relais (8 m apres
  // c0), sortie ouest -> relais (14 m, 2 m plus haut, entree arriere)
  async cuivreSP() {
    etiquettes(TAG, 'circuit:nuke-n192-cuivre', 'role:arrivee', 'ligne:' + COPPER);
    const lay = JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-n192-tronc.json'), 'utf8'));
    const c0 = lay.colonnes[0], re = monde('relais cuivre est');
    if (!PM.st.actors['cuivre SP']) {
      const belt = await convoyeurDe('pile-n192-tronc-state.json', 'cuivre', c0);
      if (!belt) throw new Error('cuivre du tronc : troncon c0 > c1 absent');
      const r = await poseSurConvoyeur('cuivre SP', REC.splitter, belt, { x: c0.x, y: Math.round(re.y), z: zM(c0.base, 1) });
      if (!r) return;
      await majCoupe('pile-n192-tronc-state.json', 'cuivre', belt, r);
    }
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    await TM.lien('cuivre SP > relais est', PM.st.actors['cuivre SP'], 'O', PB.A('relais cuivre est'), 'E');
  },
  // --- plaine : caterium N129 E224 (580 -> B4), cuivre N116 E168 (459,2 -> B3) ------------------------------------------
  // foreuses : node foreuses.js 142@0 38_902@90 --nom arrivees-n192 ; puis caterium, cuivreB3, plan, piles (cote-sud,
  // sud-ouest-b, sud-ouest, plaine-ouest : colonnes puis convoyeurs), plaineTetes, courant (n192-couloirs.js courant
  // « cote sud », puis courantPlaine)
  // caterium : plateau a 72-74 m, sol bas (15-25 m) a l'est de x 2 270 m ; sortie est (73 m) -> relais A (x 2 275) a 77 m ->
  // relais B au sud (y -1 242) -> colonne jusqu'a l'etage 1 de c0 de la cote sud (52 m), bras du bas au sud -> c0
  // (22 m, dans l'axe de la pile vers le sud-sud-ouest)
  async caterium() {
    etiquettes(TAG, 'circuit:nuke-n192-caterium', 'role:arrivee', 'ligne:' + GOLD);
    const F = foreuse(G_PL.caterium);
    if (!F && !DRY) throw new Error('foreuse du caterium non posee (node foreuses.js ' + G_PL.caterium + '@0 --nom arrivees-n192)');
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    await TM.trajet('caterium N129', F, 'E', [{ x: 227500, y: -128742, z: 7700 }, { x: 227500, y: -124200, z: 7700 }, { col: true, x: 227500, y: -123900, z: zM(4900, 1) }], null, 'N');
    if (DRY) return;
    const k = Object.keys(PM.st.links).filter((x) => x.startsWith('caterium N129 2 ascenseur ')).sort().pop();
    if (!k) throw new Error('colonne du caterium absente');
    PM.st.actors['caterium colonne'] = PM.st.links[k]; PM.save();
    console.log('caterium colonne'.padEnd(44), short(PM.st.actors['caterium colonne']));
  },
  // cuivre de N116 : la cote sud passe 34 m au sud du gisement ; sortie sud (25 m), ascenseur accroche a la sortie jusqu'a
  // l'etage 3 de c15 (57 m), bras du haut a l'ouest -> c15 (45 m, ~30 deg)
  async cuivreB3() {
    etiquettes(TAG, 'circuit:nuke-n192-cuivre-b3', 'role:arrivee', 'ligne:' + COPPER116);
    const F = foreuse(G_PL.cuivre);
    if (!F && !DRY) throw new Error('foreuse du cuivre de N116 non posee (node foreuses.js ' + G_PL.cuivre + '@90 --nom arrivees-n192)');
    if (DRY || PM.st.actors['cuivre-b3 colonne']) return;
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    const z0 = (await client.call('connections', F)).find((c) => c.direction === 'output').location.z;
    PM.st.actors['cuivre-b3 colonne'] = await TM.colonne('cuivre-b3', F, 'S', z0, zM(5000, 3), 'O'); PM.save();
    console.log('cuivre-b3 colonne'.padEnd(44), short(PM.st.actors['cuivre-b3 colonne']));
  },
  // tetes de B4 / B3 : hautes (33 m) par un repartiteur pose sur la ligne de la plaine ouest au droit de la tete, sortie est
  // -> tete (entree ouest) ; basses (1 m) par le relais sur l'axe -> colonne d'ascenseurs accrochee a sa sortie est -> tete
  async plaineTetes() {
    const pl = lireEtat('nuke-n192-plaine-state.json').actors;
    const lay = JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-n192-plaine-ouest.json'), 'utf8'));
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    const zIn = async (a, nom) => (await client.call('connections', a)).find((c) => c.name === nom).location.z;
    // B4 haut : repartiteur sur le troncon c10 > c11 du caterium, a y -248 823
    etiquettes(TAG, 'circuit:nuke-n192-caterium', 'role:arrivee', 'ligne:' + GOLD);
    if (!PM.st.actors['caterium SP B4 haut']) {
      const belt = await convoyeurDe('pile-n192-plaine-ouest-state.json', 'caterium', lay.colonnes[10]);
      if (!belt) throw new Error('caterium de la plaine ouest : troncon c10 > c11 absent');
      const r = await poseSurConvoyeur('caterium SP B4 haut', REC.splitter, belt, { x: 100800, y: -248823, z: zM(3000, 1) });
      if (!r) return;
      await majCoupe('pile-n192-plaine-ouest-state.json', 'caterium', belt, r);
    }
    await TM.trajet('caterium B4 haut', PM.st.actors['caterium SP B4 haut'], 'E', [{ x: 104500, y: -248823, z: zM(3000, 1) }, { x: 108200, y: -248823, z: zM(3000, 1) }], pl['B4 haut minerai caterium tete'], 'O');
    await TM.trajet('caterium B4 bas', PM.A('relais caterium B4 bas'), 'E', [{ col: true, x: 101100, y: -251623, z: Math.round(await zIn(pl['B4 bas minerai caterium tete'], 'Input1')) }], pl['B4 bas minerai caterium tete'], 'O');
    // B3 haut : repartiteur sur le troncon c12 > c13 du cuivre, a y -257 823
    etiquettes(TAG, 'circuit:nuke-n192-cuivre-b3', 'role:arrivee', 'ligne:' + COPPER116);
    if (!PM.st.actors['cuivre SP B3 haut']) {
      const belt = await convoyeurDe('pile-n192-plaine-ouest-state.json', 'cuivre-b3', lay.colonnes[12]);
      if (!belt) throw new Error('cuivre de la plaine ouest : troncon c12 > c13 absent');
      const r = await poseSurConvoyeur('cuivre SP B3 haut', REC.splitter, belt, { x: 100800, y: -257823, z: zM(3000, 3) });
      if (!r) return;
      await majCoupe('pile-n192-plaine-ouest-state.json', 'cuivre-b3', belt, r);
    }
    await TM.lien('cuivre B3 haut', PM.st.actors['cuivre SP B3 haut'], 'E', pl['B3 haut minerai cuivre tete'], 'O');
    await TM.trajet('cuivre B3 bas', PM.A('relais cuivre B3 bas'), 'E', [{ col: true, x: 101100, y: -260623, z: Math.round(await zIn(pl['B3 bas minerai cuivre tete'], 'Input1')) }], pl['B3 bas minerai cuivre tete'], 'O');
  },
  // --- quartz N296 E309 -> B5 (213,6) ------------------------------------------------------------------------------
  // foreuse : node foreuses.js 232@90 --nom arrivees-n192 ; puis quartzN296, relais, plan, piles (quartz-ne, canyon,
  // tronc, sud), quartzB5, courant (n192-couloirs.js courant « quartz N296 E309 » + raccord, puis courantQuartzN296)
  // depart : sortie sud (14 m), ascenseur accroche a la sortie jusqu'a l'etage 1 de c0 de la branche (39 m), bras du haut
  // au sud -> c0 (311 000 ; -292 000), ~39 deg avant le sud de la pile
  async quartzN296() {
    etiquettes(TAG, 'circuit:nuke-n192-quartz-b5', 'role:arrivee', 'ligne:' + QUARTZ296);
    const F = foreuse(G_Q296);
    if (!F && !DRY) throw new Error('foreuse du quartz de N296 non posee (node foreuses.js ' + G_Q296 + '@90 --nom arrivees-n192)');
    if (DRY || PM.st.actors['quartz-b5 colonne']) return;
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    const z0 = (await client.call('connections', F)).find((c) => c.direction === 'output').location.z;
    PM.st.actors['quartz-b5 colonne'] = await TM.colonne('quartz-b5', F, 'S', z0, zM(PILES.quartzne.cols[0].base, 1), 'S'); PM.save();
    console.log('quartz-b5 colonne'.padEnd(44), short(PM.st.actors['quartz-b5 colonne']));
  },
  // raccord de B5 (hologramme jaune) : relais quartz B5 (63 m) -> relais tous les 38 m le long de y -2 445 m -> colonne
  // d'ascenseurs a x 1 120 m jusqu'a l'entree ouest de la tete « bas quartz » (1 m), bras du bas a l'est
  async quartzB5() {
    etiquettes(TAG, 'circuit:nuke-n192-quartz-b5', 'role:arrivee', 'ligne:' + QUARTZ296);
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    const h = lireEtat('n192-b5-state.json').actors['bas quartz tete'];
    const zIn = (await client.call('connections', h)).find((c) => c.name === 'Input1').location.z;
    await TM.trajet('quartz B5', PM.A('relais quartz B5'), 'O', [{ x: 123600, y: -244500, z: 6300 }, { x: 119700, y: -244500, z: 6300 }, { x: 115900, y: -244500, z: 6300 }, { x: 112300, y: -244500, z: 6300 },
      { col: true, x: 112000, y: -244500, z: Math.round(zIn) }], h, 'O');
  },
  // courant de la foreuse du quartz de N296 : poteau intermediaire, poteau du circuit principal le plus proche (chaine de
  // la branche du nord-est)
  async courantQuartzN296() {
    etiquettes(TAG, 'circuit:nuke-n192-quartz-b5', 'role:courant');
    const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
    const principal = (await client.call('power', PRINCIPAL)).circuitId;
    const F = foreuse(G_Q296); if (!F) throw new Error('foreuse absente');
    const p = { cle: 'courant quartz-b5 0', at: { x: 310500, y: -294500, z: 2500 } };
    await PM.build(p.cle, REC.pole, p.at, 0, AIR);
    if (DRY) return;
    const items = (await client.call('scan', 'FGBuildablePowerPole', p.at, 9000, 40, {})).items;
    let Q = null;
    for (const it of items) { if (Object.values(PM.st.actors).includes(it.path)) continue; const pw = await client.call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { Q = it; break; } }
    if (!Q) throw new Error('aucun poteau du circuit principal a moins de 90 m');
    await PM.cables([[F, PM.A(p.cle)], [PM.A(p.cle), Q.path]], (a) => (a === F ? 'foreuse quartz-b5' : p.cle));
    const pw = await client.call('power', F);
    console.log('courant quartz-b5'.padEnd(44), 'circuit', pw.circuitId, pw.hasPower ? 'alimentee' : 'SANS COURANT');
  },
  // --- uranium de N189 E180 (300) : foreuse ETEINTE ------------------------------------------------------------------
  // foreuse : node foreuses.js 484_UAID_40B076DF2F79E0DF01_2091429101@180 --nom arrivees-n192 ; puis uraniumN189 (arret de
  // la foreuse, depart), relais, plan, piles (uranium, tronc, entree), raccords uranium, courant (n192-couloirs.js courant
  // uranium + raccord, puis courantUranium)
  // depart : sortie ouest (236 m), ligne a 242 m le long de y -1 892 m (plateau a 230-239 m) jusqu'au pied du plateau,
  // colonne de 4 ascenseurs jusqu'a l'etage 1 de c0 de la pile (91 m), bras du bas au nord -> c0 (28 m, dans l'axe)
  async uraniumN189() {
    etiquettes(TAG, 'circuit:nuke-n192-uranium', 'role:arrivee', 'ligne:' + URANIUM189);
    const F = foreuse(G_U189);
    if (!F && !DRY) throw new Error('foreuse de l\'uranium non posee (node foreuses.js ' + G_U189 + '@180 --nom arrivees-n192)');
    // foreuse a l'arret (bouton marche / arret) : l'uranium ne part qu'au dernier moment ([[feedback-foreuses-uranium-dernier-moment]])
    if (F && !DRY) console.log('foreuse uranium'.padEnd(44), 'arret', JSON.stringify(await client.call('pause', F, true)).slice(0, 120));
    const TM = require('./trajet-lib')({ P: PM, call: client.call, REC });
    await TM.trajet('uranium N189', F, 'O', [{ x: 175000, y: -189199, z: 24200 }, { x: 160300, y: -189199, z: 24200 }, { col: true, x: 160000, y: -189199, z: zM(PILES.uranium.cols[0].base, 1) }], null, 'S');
    if (DRY) return;
    const k = Object.keys(PM.st.links).filter((x) => x.startsWith('uranium N189 2 ascenseur ')).sort().pop();
    if (!k) throw new Error('colonne de l\'uranium absente');
    PM.st.actors['uranium colonne'] = PM.st.links[k]; PM.save();
    console.log('uranium colonne'.padEnd(44), short(PM.st.actors['uranium colonne']));
  },
  // courant de la foreuse de l'uranium : du premier poteau de la chaine de la pile (pied du plateau) en montant le long de
  // la colonne, puis le long de la ligne a 245 m
  async courantUranium() {
    etiquettes(TAG, 'circuit:nuke-n192-uranium', 'role:courant');
    const F = foreuse(G_U189); if (!F) throw new Error('foreuse absente');
    const C0 = require('./n192-couloirs-state.json').actors['courant uranium 0'];
    if (!C0) throw new Error('chaine de courant de la pile uranium absente (n192-couloirs.js courant uranium)');
    const via = [{ x: 160600, y: -188500, z: 14500 }, { x: 160600, y: -188500, z: 20500 }, { x: 165500, y: -188500, z: 24600 }, { x: 171500, y: -188500, z: 24600 }, { x: 177000, y: -188500, z: 24400 }];
    const cles = via.map((_, i) => 'courant uranium ' + i);
    for (const [i, p] of via.entries()) await PM.build(cles[i], REC.pole, p, 0, AIR);
    if (DRY) return;
    const chaine = [C0, ...cles.map((c) => PM.A(c)), F];
    await PM.cables(chaine.slice(1).map((b, i) => [chaine[i], b]), (a) => (a === C0 ? 'courant uranium chaine' : Object.keys(PM.st.actors).find((k) => PM.st.actors[k] === a) || short(a)));
    const pw = await client.call('power', F), m = await client.call('machine', F);
    console.log('foreuse uranium'.padEnd(44), 'circuit', pw.circuitId, pw.hasPower ? 'alimentee' : 'SANS COURANT', '| arret :', m.paused);
  },
  // courant des foreuses de la plaine : poteau intermediaire, puis le poteau du circuit principal le plus proche (chaine
  // de la cote sud)
  async courantPlaine() {
    etiquettes(TAG, 'circuit:nuke-n192-plaine-arrivees', 'role:courant');
    const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
    const principal = (await client.call('power', PRINCIPAL)).circuitId;
    const poteau = async (at) => {
      const items = (await client.call('scan', 'FGBuildablePowerPole', at, 9000, 40, {})).items;
      for (const it of items) { if (Object.values(PM.st.actors).includes(it.path)) continue; const pw = await client.call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) return it; }
      return null;
    };
    for (const [g, via] of [['caterium', [{ x: 226800, y: -126500, z: 7400 }]], ['cuivre', [{ x: 166500, y: -115000, z: 3000 }]]]) {
      const F = foreuse(G_PL[g]); if (!F) { console.log(('courant ' + g).padEnd(44), 'saute (foreuse absente)'); continue; }
      const pts = via.map((p, i) => ({ cle: 'courant plaine ' + g + ' ' + i, at: p }));
      for (const p of pts) await PM.build(p.cle, REC.pole, p.at, 0, AIR);
      if (DRY) continue;
      const Q = await poteau(pts[pts.length - 1].at);
      if (!Q) { console.log(('courant ' + g).padEnd(44), 'aucun poteau du circuit principal a moins de 90 m'); continue; }
      const chaine = [F, ...pts.map((p) => PM.A(p.cle)), Q.path];
      await PM.cables(chaine.slice(1).map((b, i) => [chaine[i], b]), (a) => (a === F ? 'foreuse plaine ' + g : Object.keys(PM.st.actors).find((k) => PM.st.actors[k] === a) || short(a)));
      const pw = await client.call('power', F);
      console.log(('courant ' + g).padEnd(44), 'circuit', pw.circuitId, pw.hasPower ? 'alimentee' : 'SANS COURANT');
    }
  },
  // courant des foreuses du sud-ouest : chaine de poteaux Mk3 le long du couloir (n192-couloirs.js courant sud-ouest),
  // puis la foreuse sur le poteau le plus proche par un poteau intermediaire (butte du cuivre, terrasse du quartz)
  async courantSudOuest() {
    etiquettes(TAG, 'circuit:nuke-n192-sud-ouest', 'role:courant');
    const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
    const principal = (await client.call('power', PRINCIPAL)).circuitId;
    const poteau = async (at) => {
      const items = (await client.call('scan', 'FGBuildablePowerPole', at, 9000, 40, {})).items;
      for (const it of items) { const pw = await client.call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) return it; }
      return null;
    };
    // poteaux intermediaires : cuivre au bout est de la butte (relais B, 137 m) ; quartz au-dessus de R2 (88 m)
    for (const [g, via] of [['cuivre', [{ x: 101700, y: -167400, z: 13400 }]], ['quartz', [{ x: 61500, y: -140300, z: 8500 }]]]) {
      const F = foreuse(G_SO[g]); if (!F) { console.log(('courant ' + g).padEnd(44), 'saute (foreuse absente)'); continue; }
      const pts = via.map((p, i) => ({ cle: 'courant ' + g + ' ' + i, at: p }));
      for (const p of pts) await PM.build(p.cle, REC.pole, p.at, 0, AIR);
      if (DRY) continue;
      const Q = await poteau(pts[pts.length - 1].at);
      if (!Q) { console.log(('courant ' + g).padEnd(44), 'aucun poteau du circuit principal a moins de 90 m'); continue; }
      const chaine = [F, ...pts.map((p) => PM.A(p.cle)), Q.path];
      await PM.cables(chaine.slice(1).map((b, i) => [chaine[i], b]), (a) => (a === F ? 'foreuse ' + g : Object.keys(PM.st.actors).find((k) => PM.st.actors[k] === a) || short(a)));
      const pw = await client.call('power', F);
      console.log(('courant ' + g).padEnd(44), 'circuit', pw.circuitId, pw.hasPower ? 'alimentee' : 'SANS COURANT');
    }
  },
  // courant des foreuses de calcaire : poteau du circuit principal le plus proche de chacune (chaine du canyon prolongee),
  // un poteau intermediaire tous les 65 m au plus le long de la ligne de N201
  async courantCalcaires() {
    etiquettes(TAG, 'circuit:nuke-n192-calcaire', 'role:courant');
    const PRINCIPAL = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk1_C_2145135876';
    const principal = (await client.call('power', PRINCIPAL)).circuitId;
    const poteau = async (at) => {
      const items = (await client.call('scan', 'FGBuildablePowerPole', at, 9000, 40, {})).items;
      for (const it of items) { const pw = await client.call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) return it; }
      return null;
    };
    for (const [g, via] of [['N165', []], ['N191', []], ['N201', [{ x: 231333, y: -201400 }, { x: 235167, y: -201400 }, { x: 239000, y: -201400 }]]]) {
      const F = foreuse(G_CALC[g]); if (!F) { console.log(('courant ' + g).padEnd(44), 'saute (foreuse absente)'); continue; }
      const fz = (await client.call('pose', F)).location.z;
      const pts = via.map((p, i) => ({ cle: 'courant calcaire ' + g + ' ' + i, at: { x: p.x, y: p.y, z: Math.round(fz + 4000) } }));
      for (const p of pts) await PM.build(p.cle, REC.pole, p.at, 0, AIR);
      const bout = pts.length ? pts[pts.length - 1].at : (await client.call('pose', F)).location;
      const Q = await poteau(bout);
      if (!Q) { console.log(('courant ' + g).padEnd(44), 'aucun poteau du circuit principal a moins de 90 m'); continue; }
      const chaine = [F, ...pts.map((p) => PM.A(p.cle)), Q.path];
      await PM.cables(chaine.slice(1).map((b, i) => [chaine[i], b]), (a) => (a === F ? 'foreuse calcaire ' + g : Object.keys(PM.st.actors).find((k) => PM.st.actors[k] === a) || short(a)));
      const pw = await client.call('power', F);
      console.log(('courant ' + g).padEnd(44), 'circuit', pw.circuitId, pw.hasPower ? 'alimentee' : 'SANS COURANT');
    }
  },
};
// --- outils des arrivees ---------------------------------------------------------------------------------------------
const foreuse = (g) => { const f = path.join(__dirname, 'foreuses-arrivees-n192-state.json'); return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8'))[g] || {}).foreuse || null : null; };
// convoyeur d'une ligne de pile dont l'entree (ConveyorAny0) est a la colonne c
async function convoyeurDe(fichierEtat, ligne, c) {
  if (!fs.existsSync(path.join(__dirname, fichierEtat))) return null;
  for (const b of lireEtat(fichierEtat).lignes[ligne] || []) {
    const i0 = (await client.call('connections', b)).find((x) => x.name === 'ConveyorAny0');
    if (i0 && Math.hypot(i0.location.x - c.x, i0.location.y - c.y) < 300) return b;
  }
  return null;
}
// piece (repartiteur, fusionneur) posee sur un convoyeur ; le jeu le coupe en deux et raccorde les moities
async function poseSurConvoyeur(cle, recette, belt, at) {
  if (PM.st.actors[cle]) return PM.st.actors[cle];
  const vise = { x: at.x, y: at.y, z: at.z + 300 };
  const pre = await client.call('buildAim', recette, vise, at, { onActor: belt, dryRun: true });
  console.log(cle.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), pre.hologram ? 'cap ' + Math.round(pre.hologram.rotation.yaw) : '', short(belt));
  if (DRY) return null;
  const r = await client.call('buildAim', recette, vise, at, { onActor: belt });
  if (!r.built) throw new Error(cle + ' non construit ' + JSON.stringify(r).slice(0, 200));
  PM.st.actors[cle] = r.actor; PM.save();
  console.log(cle.padEnd(44), 'construit', short(r.actor));
  return r.actor;
}
// etat de pile : le convoyeur coupe par une piece remplace par ses deux moities (entree raccordee, sortie Output1)
async function majCoupe(fichierEtat, ligne, vieux, piece) {
  const f = path.join(__dirname, fichierEtat), st = JSON.parse(fs.readFileSync(f, 'utf8')), L = st.lignes[ligne], i = L.indexOf(vieux);
  if (i < 0) return;
  const cs = await client.call('connections', piece), PRE = vieux.slice(0, vieux.lastIndexOf('.') + 1);
  const id = (t) => PRE + /Build_\w+?_C_\d+/.exec(String(t))[0];
  const a = cs.find((c) => c.direction === 'input' && c.connected), b = cs.find((c) => c.name === 'Output1' && c.connected);
  if (!a || !b) { console.log('   etat de ' + fichierEtat + ' non mis a jour (moities introuvables)'); return; }
  L.splice(i, 1, id(a.to), id(b.to));
  fs.writeFileSync(f, JSON.stringify(st, null, 1));
}
// fusionneur prioritaire pose sur la ligne `ligne` de la pile du canyon, troncon partant de la colonne `de`, au point de
// l'axe d'ordonnee y ; priorite 1 a l'entree tournee vers `cote` (la foreuse)
async function fusionPile(cle, ligne, de, y, cote) {
  if (PM.st.actors[cle]) return PM.st.actors[cle];
  const lay = JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-n192-canyon.json'), 'utf8'));
  const a = lay.colonnes[de], b = lay.colonnes[de - 1], f = (y - a.y) / (b.y - a.y);
  const zA = zM(a.base, 3), zB = zM(b.base, 3);
  if (zA !== zB) throw new Error(cle + ' : troncon en pente (' + zA + ' -> ' + zB + ')');
  const belt = await convoyeurDe('pile-n192-canyon-state.json', ligne, a);
  if (!belt) { console.log(cle.padEnd(44), 'saute (troncon c' + de + ' de la pile pas encore pose)'); return null; }
  const at = { x: Math.round(a.x + (b.x - a.x) * f), y, z: zA };
  const r = await poseSurConvoyeur(cle, 'Recipe_ConveyorAttachmentMergerPriority_C', belt, at);
  if (!r) return null;
  await majCoupe('pile-n192-canyon-state.json', ligne, belt, r);
  const ins = (await client.call('connections', r)).filter((c) => c.direction === 'input');
  const prios = Object.fromEntries(ins.map((c) => [c.name, c.normal && c.normal.x * cote.x + c.normal.y * cote.y > 0.7 ? 1 : 0]));
  console.log(cle.padEnd(44), 'priorites', JSON.stringify((await client.call('mergerPriorities', r, prios)).priorities));
  return r;
}

const ph = process.argv[2];
if (!PH[ph]) { console.error('usage : node nuke-n192-couloir.js <' + Object.keys(PH).join('|') + '> [--dry]'); process.exit(2); }
PH[ph]().then(async () => { if (DRY) { await PB.controle(); await PM.controle(); } process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
