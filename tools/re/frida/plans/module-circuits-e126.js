// Atelier de circuits imprimes sur la bande est de N266 E126 (utilisateur, 16/11/2026 : « montre moi comment tu comptes
// placer les raffineries », « pourquoi tu laisses autant d'espace avec les stators ? », « pose une rangee, je voudrais voir
// ce que ca donne », puis « passe a 2 bandes de 4 etages »). Montage du bloc cuivre 1 (module-cuivre.js, valide le
// 25/10/2026) : memes recettes du solveur, en raffinerie, lingot de cuivre pur (L : 15 minerai + 10 eau -> 37,5 lingots)
// et tole de cuivre a la vapeur (T : 22,5 lingots + 22,5 eau -> 22,5 toles) ; L face au sud (cap 0 : minerai et eau au
// sud, lingots au nord), T face au nord (cap 180 : lingots et eau au nord, toles au sud) ; pas de 12 m.
// Toles seulement : 16 places par etage, 6 L et 10 T (6 x 37,5 = 10 x 22,5 = 225 lingots, sans surplus), dans un ordre ou
// chaque T a un L en amont sur la ligne des lingots (d'est en ouest) : T T L T T L T L T T L T T L T L (ouest -> est).
// 2 bandes de 4 etages (0, +32, +64, +96 m), de x 1 226 a x 1 406 : bande 1 a y -2 727, bande 2 a y -2 775 (axe de la
// rangee 2 de l'usine de stators). Une bande = 64 raffineries, 360 minerai -> 900 toles/min ; l'atelier : 1 800 toles/min.
// Les bandes 3 et 4 (2 etages, y -2 823 et -2 871) ont ete remplacees par les etages 3 et 4 (phase demonte34).
// Raccords de chaque etage : eau a +5 m (L au sud, T au nord) ; lingots au nord a +1 m d'est en ouest ; toles au sud a
// +1 m vers l'ouest (sortie au bout ouest, libre : piles d'assembleuses) ; minerai a +11 m au sud, en lacets : etage 1
// d'ouest en est, montee au bout est, etage 2 d'est en ouest, montee au bout ouest, etage 3 d'ouest en est, montee au
// bout est, etage 4 d'est en ouest.
// Eau (essai-4-etages.js, 16/11/2026) : 10 extracteurs par bande cote a cote au pas de 20 m sous l'axe ; 2 par etage
// pour les T (nord), 1 pour deux etages pour les L (sud). Chaque colonne : extracteur -> relais A vertical (-7 m, 18 m
// devant l'axe, l'eau entre par le cote) -> colonne droite (relais verticaux en ligne la ou un tuyau depasserait 50 m,
// et a chaque etage desservi en passant, dont le cote alimente la ligne) -> coude dans le cote exterieur de la jonction
// de la ligne du dernier etage. Pompes au minimum : la premiere au plus haut du tuyau extracteur -> relais A, sous la
// poussee de l'extracteur (Mk1 pour l'etage 1, Mk2 sinon, jusqu'a +41 m), puis une Mk2 vers +25 m (jusqu'a +75 m) et une
// vers +55 m (jusqu'a +105 m) selon la hauteur.
// Minerai : tampon du quai q2 de h0 (cuivre 2 400/min) ; sortie basse -> tete de la bande 1 ; sortie haute -> couloir de
// x 1 217 a 11 m (phase tronc) -> repartiteur de derivation de la bande 2 (sortie nord libre).
// Courant : poteaux Mk3 en l'air au nord de chaque etage (3 groupes de raffineries, 10 cables au plus par poteau) ;
// eau : 3 poteaux a 0 m et 2 a +40 m, 18 m au nord de l'axe ; arrivee par 3 poteaux dans le couloir de x 1 217, depuis
// la grande ligne au sud (poteau Mk1 de x 1 203).
// Bande 3 (utilisateur, 17/11/2026 : « ok, ajoute une bande caterium au module cuivre », « on exportera les lingots de
// cuivre et cat et on ira faire ca ailleurs ») : lingots pour l'export, a y -2 807 (40 m au nord de la bande 2), memes
// x et etages. Par etage 10 L (lingot de cuivre pur, face au sud) et 6 C (lingot de caterium pur : 24 minerai + 24 eau ->
// 12 lingots, face au nord comme les T) : L L C L L C L C L L C L L C L C, les C a la place des L des bandes 1 et 2.
// Chaque cote ne porte qu'un minerai : cuivre au sud (devant les L, comme les bandes 1 et 2), caterium au nord (devant
// les C, en miroir), chacun en lacets d'etage en etage ; lingots de cuivre au nord a +1 m, de caterium au sud a +1 m
// (a la place des toles), sorties au bout ouest, libres (export). Eau : 9 extracteurs sous l'axe ; au sud, une colonne
// par etage pour les L (100 m3/min par etage) ; au nord, une par etage et une pour les 4 etages pour les C (144 m3/min) ;
// colonnes aux seuls x libres des repartiteurs, fusionneurs et jonctions de leur cote. Minerai d'E102 h0 q2 (cuivre 600,
// caterium 576 sur 600/min) : arrivees par le couloir, a poser avec lui (tetes : premier L et premier C de l'etage du bas,
// entree ouest libre). Courant : 4e poteau du couloir (D).
// usage : node module-circuits-e126.js <phase> [--bande 1|2|3] [--dry]
//   phases : demonte34 | demonteEau | raffineries | recettes | extracteurs | eau | colonnes | pompes | minerai |
//            lingots | toles | tronc | derivations | courant | demonteLigne | verifie
// Etat : module-circuits-e126-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes, ordreDemontage } = require('./client');

const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const WATER_VOLUME = PREFIX + 'FGWaterVolume_7'; // mer du nord, couvre x -1 100 .. +1 430 m, y -3 635 .. -2 067 m
const AIR = { ignore: ['FGCDInvalidFloor'] };
const VERT = Object.assign({ pitch: 90 }, AIR); // jonction verticale : Connection1 en haut, 0 en bas, 2 / 3 au sud / nord
const REC = {
  refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C',
  junction: 'Recipe_PipelineJunction_Cross_C', pipe: 'Recipe_PipelineMK2_C',
  pump1: 'Recipe_PipelinePump_C', pump2: 'Recipe_PipelinePumpMk2_C',
  splitter: 'Recipe_ConveyorAttachmentSplitter_C', merger: 'Recipe_ConveyorAttachmentMerger_C',
  belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', pole: 'Recipe_PowerPoleMk3_C',
  L: 'Recipe_Alternate_PureCopperIngot_C', T: 'Recipe_Alternate_SteamedCopperSheet_C',
  C: 'Recipe_Alternate_PureCateriumIngot_C',
};

// --- Geometrie --------------------------------------------------------------------------------------------
const XW = 122600;
const X = (k) => XW + 1200 * k;               // k = 0 a l'ouest
const K = [...Array(16).keys()];
const SUITES = { 1: 'TTLTTLTLTTLTTLTL', 2: 'TTLTTLTLTTLTTLTL', 3: 'LLCLLCLCLLCLLCLC' };   // ouest -> est
const NORD = { 1: 'T', 2: 'T', 3: 'C' };      // type tourne au nord (cap 180) de chaque bande
const TYPE = (k, b) => SUITES[b][k];
const YAW = { L: 0, T: 180, C: 180 };
// bande 2 a 40 m de la bande 1 (utilisateur, 16/11/2026 : « je pense que tu as moyen de resserrer les rangs ») : au
// nord de la bande 1, colonnes et poteaux a 18 m (relais jusqu'a 19 m) ; au sud de la bande 2, colonnes des L a 18 m
// (19 m) et minerai a 16 m (repartiteurs jusqu'a 18 m) ; 2 m entre les deux. Bande 3 a 40 m de la bande 2.
const BANDES = { 1: -272700, 2: -276700, 3: -280700 };
const ETAGES = { bas: 0, haut: 3200, e3: 6400, e4: 9600 };
const NIVEAUX = Object.keys(ETAGES);
const SENS = { bas: 'E', haut: 'O', e3: 'E', e4: 'O' }; // minerai d'ouest en est (E) ou d'est en ouest (O)
const BS = opt('bande') ? [Number(opt('bande'))] : Object.keys(BANDES).map(Number);   // --bande : une seule bande
const ROWS = [];
for (const b of BS) for (const e of NIVEAUX) ROWS.push({ id: 'b' + b + ' ' + e, b, e, Y: BANDES[b], Z: ETAGES[e] });
const ZB = 100, ZF = 500, ZM = 1100;            // convoyeurs, fluides, minerai (au-dessus de la base de l'etage)
const SIDE = 1400;                               // lignes 5 m devant les connecteurs (+-9 m)
const SIDE_M = 1600;                             // minerai : 3 m au-dela de la colonne des ascenseurs (entree a 9 m + bras de 3 m)
const SIDE_C = 1800;                             // colonnes d'eau, 4 m devant les lignes
// Colonnes d'eau : x, cote, etages desservis. Les jonctions de colonne restent a 4 m au moins de celles des raffineries
// (T a x + 2, L a x - 2) ; L : une colonne pour deux etages
const COLS = [
  [123200, 'nord', ['bas']], [133200, 'nord', ['bas']], [125200, 'nord', ['haut']], [135200, 'nord', ['haut']],
  [129200, 'nord', ['e3']], [139200, 'nord', ['e3']], [131200, 'nord', ['e4']], [141200, 'nord', ['e4']],
  [127200, 'sud', ['bas', 'haut']], [137200, 'sud', ['e3', 'e4']],
].map(([x, c, etages]) => ({ x, c, etages, s: c === 'sud' ? 1 : -1 }));
// Bande 3 : au sud (L, jonctions a x - 2, repartiteurs de cuivre a x + 2, fusionneurs du caterium a x - 2 des C), x libres
// 1 232, 1 252, 1 292, 1 312, 1 352, 1 412 ; au nord (C, jonctions a x + 2, repartiteurs de caterium a x - 2, fusionneurs
// du cuivre a x + 2 des L) : 1 232, 1 272, 1 292, 1 332, 1 352, 1 392, 1 412 ; 9 places sur les 10 sous l'axe (1 372 :
// aucune)
const COLS3 = [
  [125200, 'sud', ['bas']], [131200, 'sud', ['haut']], [135200, 'sud', ['e3']], [141200, 'sud', ['e4']],
  [123200, 'nord', ['bas']], [127200, 'nord', ['haut']], [133200, 'nord', ['e3']], [139200, 'nord', ['e4']],
  [129200, 'nord', ['bas', 'haut', 'e3', 'e4']],
].map(([x, c, etages]) => ({ x, c, etages, s: c === 'sud' ? 1 : -1 }));
const COLS_DE = (b) => (b === 3 ? COLS3 : COLS);
// Relais d'une colonne : A, chaque etage desservi en passant, et un relais a +37 / +69 m la ou un tuyau depasserait 50 m
function relaisDe(col) {
  const top = ETAGES[col.etages[col.etages.length - 1]] + ZF;
  const taps = col.etages.slice(0, -1).map((e) => ETAGES[e] + ZF);
  const cand = [500, 3700, 6900].filter((z) => z < top), kept = [-700];
  cand.forEach((z, i) => {
    const next = cand[i + 1] !== undefined ? cand[i + 1] : top;
    if (taps.includes(z) || next - kept[kept.length - 1] > 5000) kept.push(z);
  });
  return { kept, top, taps };
}
// Minerai : tampon du quai q2 de h0 (cuivre), tronc a 11 m, tete de la bande 2
const TAMPON_CU = PREFIX + 'Build_StorageContainerMk2_C_2145816273'; // (1 234,6 ; -2 681,6 ; 3,5 m), sorties au nord
const XT = 121700;                               // axe du couloir, entre les piles des stators (x 1 212) et les rangees
const MINERAI_DIRECT = { 1: 'Output1' };         // bande 1 : sortie basse du tampon, directement
// Courant
// poteaux des etages a 18 m au nord, sur la ligne des colonnes d'eau, 10 m au moins de chaque colonne
const GROUPES_P = [[0, 4, 124200], [5, 10, 134200], [11, 15, 138200]];
const Y_POTEAUX = 1800;
// Arrivee du courant (utilisateur, 16/11/2026 : « rapproche cette ligne elect du complexe de cuivre qu'elle alimente »,
// « fous-la dans le couloir qui longe le complexe de cuivre ») : de la grande ligne au sud (poteau Mk1 de x 1 203, a la
// surface), 3 poteaux dans le couloir de x 1 217 a 0 m, sous le tronc (A au sud des tampons du quai, B et C au droit
// des poteaux des bandes), puis un cable droit vers le poteau P0 de l'etage du bas de chaque bande. Les deux bandes
// restent aussi reliees par leur etage du haut. Avant : detour par les poteaux de l'usine de stators (x 1 100 puis
// 1 184 ; -2 805), demontes.
const RESEAU = PREFIX + 'Build_PowerPoleMk1_C_2145135066';     // (1 203 ; -2 626 ; -17 m), grande ligne est-ouest
// A : a y -2 702 et non -2 690 depuis le 16/11/2026, hors du passage des lignes de fer du tampon q3 (module-fer-e126.js,
// pile basse), sous la colonne de y -2 700 de la pile du cuivre (pied a 8 m)
// Hors de l'axe des piles depuis le 17/11/2026 (utilisateur : « il faudrait aussi que les power pole mk3 ne soient pas sur
// le meme y que le couloir ») : 3 m a l'est (cote cuivre), entre les bandes ; D 5 m plus au nord, hors de l'ascenseur du
// caterium de la bande 3 (couloir-eo.js, y -2 823). Deplaces par la phase deplacePoteauxCouloir.
const XC_P = XT + 300;
const COULOIR_P = { A: -270200, B: BANDES[1] - Y_POTEAUX, C: BANDES[2] - Y_POTEAUX, D: BANDES[3] - Y_POTEAUX - 500 };   // y des poteaux du couloir
const ARRIVEE = { 1: 'B', 2: 'C', 3: 'D' };
const ANCIENNE_LIGNE = ['Build_PowerPoleMk3_C_2144566662', 'Build_PowerPoleMk3_C_2144566750', 'Build_PowerPoleMk3_C_2144477852',
  'Build_PowerPoleMk3_C_2144477881'].map((n) => PREFIX + n);   // x 1 100 (y -2 682, -2 745, -2 805) et (1 184 ; -2 805)
// Poteaux de l'eau, 18 m au nord de l'axe entre les colonnes : W a 0 m (extracteurs et premieres pompes, par x), M a
// +40 m (pompes de +25 et +55 m)
const POTEAUX_EAU = { W0: [127200, 0], W1: [132200, 0], W2: [137200, 0], M0: [130200, 4000], M1: [140200, 4000] };
const poteauEau = (x, z) => (z > 1000 ? (x <= 131200 ? 'M0' : 'M1') : x <= 129200 ? 'W0' : x <= 135200 ? 'W1' : 'W2');
// bande 3 : entre ses colonnes du nord (1 232, 1 272, 1 292, 1 332, 1 392), M1 hors des repartiteurs de caterium (1 404)
const POTEAUX_EAU3 = { W0: [125200, 0], W1: [131200, 0], W2: [136200, 0], M0: [130200, 4000], M1: [141200, 4000] };
const poteauEau3 = (x, z) => (z > 1000 ? (x <= 135100 ? 'M0' : 'M1') : x <= 128200 ? 'W0' : x <= 133700 ? 'W1' : 'W2');
const POTEAUX_EAU_DE = (b) => (b === 3 ? POTEAUX_EAU3 : POTEAUX_EAU);
const poteauEauDe = (b, x, z) => (b === 3 ? poteauEau3(x, z) : poteauEau(x, z));

// --- Etat -------------------------------------------------------------------------------------------------
const FILE = path.join(__dirname, 'module-circuits-e126-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(34), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || {}));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
// Connecteur libre d'une piece tourne vers un point cardinal (E = +X, N = -Y), vers le haut (H) ou le bas (B)
const CARD = { N: { x: 0, y: -1, z: 0 }, S: { x: 0, y: 1, z: 0 }, E: { x: 1, y: 0, z: 0 }, O: { x: -1, y: 0, z: 0 }, H: { x: 0, y: 0, z: 1 }, B: { x: 0, y: 0, z: -1 } };
async function libre(actor, d, direction) {
  const v = CARD[d], list = (await call('connections', actor)).filter((c) => !c.connected && c.normal && (!direction || c.direction === direction));
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y + (c.normal.z || 0) * v.z;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + (direction || '') + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function link(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { if (!DRY) console.log(key.padEnd(34), 'saute (bout absent)'); return null; }
  const fn = CARD[fromName] ? await libre(from, fromName) : fromName, tn = CARD[toName] ? await libre(to, toName) : toName;
  let r = await call('belt', recipe, from, fn, { path: to, name: tn }, Object.assign({ dryRun: DRY }, opts || {}));
  // degagement souple seul : accepte apres verification a blanc qu'aucun autre refus ne s'y ajoute
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === 'FGCDEncroachingSoftClearance') {
    const o = Object.assign({}, opts || {}, { ignore: ['FGCDEncroachingSoftClearance'] });
    const t = await call('belt', recipe, from, fn, { path: to, name: tn }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(34), 'degagement souple seul en cause, accepte'); r = DRY ? t : await call('belt', recipe, from, fn, { path: to, name: tn }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
async function pipePoints(pipe) {
  const pose = await call('pose', pipe);
  const pts = (await call('dump', pipe, 3, 30, ['mSplineData'])).mSplineData;
  const yaw = pose.rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = pose.location;
  return pts.map((p) => ({ x: o.x + p.Location.X * c - p.Location.Y * s, y: o.y + p.Location.X * s + p.Location.Y * c, z: o.z + p.Location.Z }));
}
// Pompe sur un tuyau : premier point accepte a blanc entre zmin et zmax ; haut = le plus haut (bout de la poussee)
async function pompe(key, recipe, pipe, zmin, zmax, haut) {
  if (st.actors[key]) return;
  if (!pipe) { console.log(key.padEnd(34), 'saute (tuyau absent)'); return; }
  const w = await pipePoints(pipe), cand = [];
  for (let i = 0; i < w.length - 1; i++) for (let t = 0.05; t < 1; t += 0.05) cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t });
  if (haut) cand.sort((a, b) => b.z - a.z);
  let r = null;
  for (const p of cand.filter((q) => q.z >= zmin && q.z <= zmax)) {
    const aim = [{ x: p.x, y: p.y + 300, z: p.z + 300 }, p];
    const t = await call('buildAim', recipe, aim[0], aim[1], { dryRun: true, onActor: pipe });
    if (t.blocking && t.blocking.length) continue;
    r = DRY ? t : await call('buildAim', recipe, aim[0], aim[1], { onActor: pipe });
    console.log(key.padEnd(34), 'a', (p.z / 100).toFixed(1), 'm');
    break;
  }
  if (!r) throw new Error(key + ' : aucun point accepte entre ' + zmin / 100 + ' et ' + zmax / 100 + ' m');
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
}
// Ligne de jonctions d'est en ouest (Connection0 -> Connection1 de voisine en voisine)
async function junctionLine(prefix, xs, y, z) {
  const sorted = [...new Set(xs)].sort((a, b) => b - a);
  for (const x of sorted) await build(prefix + ' ' + x, REC.junction, { x, y, z }, 0, AIR);
  for (let i = 1; i < sorted.length; i++) await link(prefix + ' ' + sorted[i - 1] + ' > ' + sorted[i], REC.pipe, st.actors[prefix + ' ' + sorted[i - 1]], 'Connection0', st.actors[prefix + ' ' + sorted[i]], 'Connection1');
  return (x) => st.actors[prefix + ' ' + x];
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ref = (row, k) => st.actors[row.id + ' raffinerie ' + k + ' ' + TYPE(k, row.b)];
const OF = (t, b) => K.filter((k) => TYPE(k, b) === t);
const colKey = (b, col) => 'b' + b + ' colonne ' + col.x / 100;
const pathOf = (to) => to.split('.').slice(0, -1).join('.');

// Demontage d'un lot de cles de l'etat : acteurs, liaisons, et les troncons de tuyau nes d'une pompe posee sur un tuyau de
// l'etat (le jeu remplace le tuyau par deux troncons absents de l'etat) ; ascenseurs d'abord (client.js)
async function demonte(actorKeys, linkKeys, wireTest, extra) {
  const paths = new Set([...actorKeys.map((k) => st.actors[k]), ...linkKeys.map((k) => st.links[k]), ...(extra || [])].filter(Boolean));
  for (const k of actorKeys.filter((k) => /pompe/.test(k))) {
    const conns = await call('connections', st.actors[k]).catch(() => []);
    for (const c of conns) if (c.connected && /Pipeline/.test(c.to)) paths.add(pathOf(c.to));
  }
  console.log(paths.size, 'pieces a demonter (' + actorKeys.length + ' acteurs, ' + linkKeys.length + ' liaisons de l\'etat)');
  if (DRY) return;
  // tout le reseau d'abord, sur le lot entier avant de le decouper (un lot trie seul laissait des ascenseurs apres leurs
  // machines, demontees dans un lot precedent : reinscrits orphelins le 16/11/2026)
  const list = ordreDemontage([...paths]);
  for (let i = 0; i < list.length; i += 60) {
    const r = await call('dismantleMany', list.slice(i, i + 60), true);
    console.log('  lot', i / 60 + 1, JSON.stringify(r));
  }
  for (const k of actorKeys) delete st.actors[k];
  for (const k of linkKeys) delete st.links[k];
  for (const k of Object.keys(st.wires)) if (wireTest(k)) delete st.wires[k];
  save();
}

const PHASES = {
  // Bandes 3 et 4 (remplacees par les etages 3 et 4 des bandes 1 et 2) et leurs derivations sur le tronc de cuivre ;
  // la sortie nord de la derivation de la bande 2 redevient libre
  async demonte34() {
    const A = Object.keys(st.actors).filter((k) => /^b[34] |^poteau b[34] |^derivation b[34]$/.test(k));
    const L = Object.keys(st.links).filter((k) => /^b[34] |^derivation b[34] |^derivation b2 > b3$/.test(k));
    await demonte(A, L, (w) => /^b[34] /.test(w));
  },

  // Eau des bandes 1 et 2 en 2 etages (extracteurs au pas de 36 m, relais A / B horizontaux, poteaux Q), refaite pour 4
  // etages : lignes, colonnes, pompes, extracteurs, poteaux Q et leurs cables
  async demonteEau() {
    // les cles des lignes refaites ont la meme forme que les anciennes : une seule passe
    if (st.eauDemontee) throw new Error('eau des 2 etages deja demontee (st.eauDemontee) : relancer detruirait la nouvelle');
    const A = Object.keys(st.actors).filter((k) => /^b[12] (bas|haut) eau |^b[12] extracteur \d+$|^b[12] relais [AB] |^b[12] pompe (basse )?\d+$|^poteau b[12] Q/.test(k));
    const L = Object.keys(st.links).filter((k) => /^b[12] (bas|haut) eau |^b[12] colonne (haute )?\d+$|^b[12] extracteur \d+ > A$|^b[12] B \d+ > ligne$/.test(k));
    const q = Object.keys(st.actors).filter((k) => /^poteau b[12] Q/.test(k)).map((k) => short(st.actors[k]));
    await demonte(A, L, (w) => /^b[12] Q/.test(w) || q.some((s) => w.endsWith(' > ' + s)));
    if (!DRY) { st.eauDemontee = true; save(); }
  },

  // Bande 2 resserree (y -2 775 -> -2 767) : la bande entiere et son repartiteur de derivation ; le dernier troncon du
  // couloir (jusqu'a sa colonne de y -2 752, au nord du nouveau repartiteur a -2 750) et cette colonne : le couloir
  // s'arrete a sa colonne de -2 728, d'ou part le convoyeur du repartiteur (phase derivations). Poteaux du nord de la
  // bande 1 (24 et 21 m) : demontes, reposes a 18 m par la phase courant. Une seule passe (st.resserre).
  async resserre() {
    if (st.resserre) throw new Error('bande 2 deja resserree (st.resserre)');
    const A = Object.keys(st.actors).filter((k) => /^b2 |^poteau b[12] |^derivation b2$/.test(k));
    const L = Object.keys(st.links).filter((k) => /^b2 |^derivation b2 |^couloir > derivation b2$/.test(k));
    const dernier = pathOf(st.couloirFin.amont);
    const avant = (await call('connections', dernier)).find((c) => c.name === 'ConveyorAny0');
    if (!avant || !avant.to) throw new Error('troncon du couloir avant ' + short(dernier) + ' introuvable');
    const colonne = (await call('scan', 'Build_ConveyorPoleStackable_C', { x: XT, y: -275200, z: 800 }, 400, 20, {})).items
      .filter((i) => Math.abs(i.location.x - XT) < 100 && Math.abs(i.location.y + 275200) < 100).map((i) => i.path);
    console.log('couloir : troncon', short(dernier), '+', colonne.length, 'poteau(x) de la colonne de -2 752 ; le couloir finira a', avant.to.split('.').slice(-2).join('.'));
    await demonte(A, L, (w) => /^b[12] /.test(w), [dernier, ...colonne]);
    if (DRY) return;
    st.couloirFin = { sortie: st.couloirFin.sortie, amont: avant.to };
    st.resserre = true; save();
  },

  async raffineries() {
    etiquettes('circuit:circuits-e126', 'role:raffinerie');
    for (const row of ROWS) for (const k of K) await build(row.id + ' raffinerie ' + k + ' ' + TYPE(k, row.b), REC.refinery, { x: X(k), y: row.Y, z: row.Z }, YAW[TYPE(k, row.b)], AIR);
  },

  async recettes() {
    for (const row of ROWS) for (const k of K) {
      const t = TYPE(k, row.b), key = row.id + ' raffinerie ' + k + ' ' + t, a = st.actors[key];
      if (!a || DRY) { console.log(key.padEnd(34), DRY ? REC[t] : 'absente'); continue; }
      // deja reglee : on n'y touche pas (changer la recette vide les reserves de la machine)
      const m = await call('machine', a);
      if (m && String(m.recipe).includes(REC[t])) continue;
      const r = await call('setRecipe', a, REC[t]);
      console.log(key.padEnd(34), r.recipe);
    }
  },

  // poses par un point touche fabrique sur le volume d'eau (module-cuivre.js), 3 m vers leur cote, sortie vers ce cote
  async extracteurs() {
    etiquettes('circuit:circuits-e126', 'role:extracteur');
    for (const b of BS) for (const col of COLS_DE(b)) {
      const key = colKey(b, col) + ' extracteur';
      if (st.actors[key]) continue;
      const y = BANDES[b] + 300 * col.s;
      const r = await call('buildAim', REC.extractor, { x: col.x, y, z: 1000 }, { x: col.x, y, z: -1815 }, { dryRun: DRY, onActor: WATER_VOLUME, scrollRotation: col.s > 0 ? 180 : 0 });
      report(key, r);
      if (r.built) { st.actors[key] = r.actor; save(); }
    }
  },

  // Lignes d'eau a +5 m : des L au sud (jonction a x-2, branche Connection3), des T (bande 3 : C) au nord (x+2, branche
  // Connection2) ; jonctions des colonnes de l'etage
  async eau() {
    etiquettes('circuit:circuits-e126', 'role:eau');
    for (const row of ROWS) {
      for (const [cote, t, dx, branch] of [['sud', 'L', -200, 'Connection3'], ['nord', NORD[row.b], 200, 'Connection2']]) {
        const xs = COLS_DE(row.b).filter((c) => c.c === cote && c.etages.includes(row.e)).map((c) => c.x), y = row.Y + (cote === 'sud' ? SIDE : -SIDE);
        const J = await junctionLine(row.id + ' eau ' + cote, OF(t, row.b).map((k) => X(k) + dx).concat(xs), y, row.Z + ZF);
        for (const k of OF(t, row.b)) await link(row.id + ' eau > raffinerie ' + k, REC.pipe, J(X(k) + dx), branch, ref(row, k), 'PipeInputFactory');
      }
    }
  },

  // Colonnes : extracteur -> cote du relais A -> relais verticaux en ligne (bas -> haut) -> coude dans le cote exterieur
  // de la jonction du dernier etage ; un relais d'etage desservi en passant alimente sa ligne par son cote (2 m de tuyau)
  async colonnes() {
    etiquettes('circuit:circuits-e126', 'role:eau');
    for (const b of BS) for (const col of COLS_DE(b)) {
      const Y = BANDES[b], ck = colKey(b, col), { kept, top, taps } = relaisDe(col);
      const vers = col.s > 0 ? 'N' : 'S', dehors = col.s > 0 ? 'S' : 'N'; // cote tourne vers l'axe / vers l'exterieur
      const J = (z) => st.actors['b' + b + ' ' + NIVEAUX.find((e) => ETAGES[e] + ZF === z) + ' eau ' + col.c + ' ' + col.x];
      const R = [];
      for (const z of kept) R.push(await build(ck + ' relais ' + z / 100, REC.junction, { x: col.x, y: Y + SIDE_C * col.s, z }, 0, VERT));
      await link(ck + ' extracteur > A', REC.pipe, st.actors[ck + ' extracteur'], 'FGPipeConnectionFactory', R[0], vers);
      for (let i = 1; i < kept.length; i++) await link(ck + ' ' + kept[i - 1] / 100 + ' > ' + kept[i] / 100, REC.pipe, R[i - 1], 'H', R[i], 'B');
      for (let i = 0; i < kept.length; i++) if (taps.includes(kept[i])) await link(ck + ' > ligne ' + kept[i] / 100, REC.pipe, R[i], vers, J(kept[i]), dehors);
      await link(ck + ' > ligne ' + top / 100, REC.pipe, R[R.length - 1], 'H', J(top), dehors);
    }
  },

  // Une pompe pousse l'eau a sa hauteur de refoulement au-dessus d'elle-meme (extracteur 10 m, Mk1 20 m, Mk2 50 m), sans
  // cumul : chaque pompe a portee de la precedente. Premiere au plus haut du tuyau extracteur -> relais A sous -6 m (Mk1
  // pour l'etage 1 seul, Mk2 sinon : -8,8 m mesure, jusqu'a +41 m) ; Mk2 sur le tuyau -7 > 37 entre +25 et +32 m si la
  // colonne monte au-dessus de +41 m (jusqu'a +75 m) ; Mk2 sur le tuyau 37 > 69 entre +55 et +65 m au-dessus de +75 m
  // (le tuyau de la colonne qui couvre ces hauteurs : 5 > 37 pour une colonne qui dessert aussi l'etage du bas)
  async pompes() {
    etiquettes('circuit:circuits-e126', 'role:pompe');
    for (const b of BS) for (const col of COLS_DE(b)) {
      const ck = colKey(b, col), { kept, top } = relaisDe(col);
      const entre = (z0, z1) => { for (let i = 1; i < kept.length; i++) if (kept[i - 1] <= z0 && kept[i] >= z1) return st.links[ck + ' ' + kept[i - 1] / 100 + ' > ' + kept[i] / 100]; return null; };
      await pompe('b' + b + ' pompe ' + col.x / 100 + ' bas', top <= 500 ? REC.pump1 : REC.pump2, st.links[ck + ' extracteur > A'], -900, -600, true);
      if (top > 4100) await pompe('b' + b + ' pompe ' + col.x / 100 + ' milieu', REC.pump2, entre(2500, 3200), 2500, 3200);
      if (top > 7500) await pompe('b' + b + ' pompe ' + col.x / 100 + ' haut', REC.pump2, entre(5500, 6500), 5500, 6500);
    }
  },

  // Minerai a +11 m au sud, 16 m devant l'axe : repartiteurs devant les L (x+2) ; d'ouest en est cap 0, branche Output3 au
  // nord ; d'est en ouest cap 180, branche Output2 au nord. Ascenseur de chaque L pose depuis son entree (sud, a 9 m de
  // l'axe) vers un point a 11 m, bras du haut retourne (endScroll 180) : colonne 3 m devant l'entree, bras du haut vers le
  // sud, que le jeu accroche a la sortie nord du repartiteur 3 m plus loin ; les deux raccords sont face a face et
  // l'ascenseur vertical (garde de client.js, references/convoyeurs.md).
  // Montees : etage 1 -> 2 au bout est par deux fusionneurs (bouts) ; 2 -> 3 au bout ouest et 3 -> 4 au bout est,
  // directement entre le dernier repartiteur d'un etage et le premier du suivant, 32 m au-dessus, tournes du meme cote.
  // Bande 3 : en plus, caterium au nord devant les C, en miroir (repartiteurs a x - 2, branche vers le sud, ascenseurs
  // depuis l'entree nord des C) ; memes lacets et memes montees.
  async minerai() {
    etiquettes('circuit:circuits-e126', 'role:minerai');
    for (const b of BS) for (const { t, s, nom } of [{ t: 'L', s: 1, nom: 'minerai' }].concat(b === 3 ? [{ t: 'C', s: -1, nom: 'minerai-cat' }] : [])) {
      const Y = BANDES[b], y = Y + SIDE_M * s, ls = OF(t, b), first = ls[0], last = ls[ls.length - 1];
      const S = (e, k) => st.actors['b' + b + ' ' + e + ' ' + nom + ' ' + k];
      for (const e of NIVEAUX) {
        const row = ROWS.find((r) => r.b === b && r.e === e), est = SENS[e] === 'E';
        for (const k of ls) await build(row.id + ' ' + nom + ' ' + k, REC.splitter, { x: X(k) + 200 * s, y, z: row.Z + ZM }, est ? 0 : 180, AIR);
        const chain = est ? ls : [...ls].reverse();
        for (let i = 1; i < chain.length; i++) await link(row.id + ' ' + nom + ' ' + chain[i - 1] + ' > ' + chain[i], REC.belt, S(e, chain[i - 1]), 'Output1', S(e, chain[i]), 'Input1');
        for (const k of ls) {
          const key = row.id + ' ' + nom + ' > raffinerie ' + k;
          if (st.links[key] || DRY) { if (DRY) console.log(key.padEnd(34), 'apres les repartiteurs'); continue; }
          const pt = { x: X(k) + 200 * s, y: Y + (SIDE_M - 100) * s, z: row.Z + ZM };
          const r = await call('belt', REC.lift, ref(row, k), 'Input0', pt, { endZ: pt.z, snapTolerance: 400, endScroll: 180 });
          report(key, r);
          // branche tournee vers la raffinerie : au nord de la chaine du sud, au sud de celle du nord
          const branche = (est ? s > 0 : s < 0) ? 'Output3' : 'Output2';
          const ok = r.built && (await call('connections', S(e, k))).some((c) => c.name === branche && c.connected);
          if (!ok) throw new Error(key + ' : ascenseur pose mais pas accroche au repartiteur (' + branche + ') ' + JSON.stringify(r.snapped));
          st.links[key] = r.actor; save();
        }
      }
      const xb = X(last) + 200 * s + 1200;
      const U = await build('b' + b + ' ' + nom + ' bout bas', REC.merger, { x: xb, y, z: ETAGES.bas + ZM }, 0, AIR);
      const V = await build('b' + b + ' ' + nom + ' bout haut', REC.merger, { x: xb, y, z: ETAGES.haut + ZM }, 180, AIR);
      await link('b' + b + ' ' + nom + ' bas > bout', REC.belt, S('bas', last), 'Output1', U, 'Input1');
      await link('b' + b + ' ' + nom + ' montee', REC.lift, U, 'Output1', V, 'Input1', { snapTolerance: 400 });
      await link('b' + b + ' ' + nom + ' bout > haut', REC.belt, V, 'Output1', S('haut', last), 'Input1');
      await link('b' + b + ' ' + nom + ' montee ouest', REC.lift, S('haut', first), 'Output1', S('e3', first), 'Input1', { snapTolerance: 400 });
      await link('b' + b + ' ' + nom + ' montee est', REC.lift, S('e3', last), 'Output1', S('e4', last), 'Input1', { snapTolerance: 400 });
      if (MINERAI_DIRECT[b] && t === 'L') await link('b' + b + ' minerai tete', REC.belt, TAMPON_CU, MINERAI_DIRECT[b], S('bas', first), 'Input1');
    }
  },

  // Lingots, au nord a +1 m, d'est en ouest : fusionneurs devant les L (x+2, Input3), repartiteurs devant les T (x-2,
  // Output3) ; sortie du bout ouest (Output1 du repartiteur de T 0) libre (sans surplus : 6 L pour 10 T). Bande 3 : pas
  // de T, la ligne ne passe que par les L (lingots de cuivre pour l'export), sortie du bout ouest (L 0) libre.
  async lingots() {
    etiquettes('circuit:circuits-e126', 'role:lingots');
    for (const row of ROWS) {
      const y = row.Y - SIDE, z = row.Z + ZB, A = (k) => st.actors[row.id + ' lingots ' + k];
      const membres = NORD[row.b] === 'T' ? K : OF('L', row.b);
      for (const k of membres) await build(row.id + ' lingots ' + k, TYPE(k, row.b) === 'L' ? REC.merger : REC.splitter, { x: X(k) + (TYPE(k, row.b) === 'L' ? 200 : -200), y, z }, 180, AIR);
      for (const k of OF('L', row.b)) await link(row.id + ' raffinerie ' + k + ' > lingots', REC.belt, ref(row, k), 'Output1', A(k), 'Input3');
      for (const k of OF('T', row.b)) await link(row.id + ' lingots > raffinerie ' + k, REC.belt, A(k), 'Output3', ref(row, k), 'Input0');
      for (let i = membres.length - 1; i > 0; i--) await link(row.id + ' lingots ' + membres[i] + ' > ' + membres[i - 1], REC.belt, A(membres[i]), 'Output1', A(membres[i - 1]), 'Input1');
    }
  },

  // Toles, au sud a +1 m, vers l'ouest : fusionneurs devant les T (x-2, Input2 au nord) ; sortie au bout ouest, libre.
  // Bande 3 : lingots de caterium des C, au meme endroit (export).
  async toles() {
    for (const row of ROWS) {
      const nom = NORD[row.b] === 'T' ? 'toles' : 'lingots-cat';
      etiquettes('circuit:circuits-e126', NORD[row.b] === 'T' ? 'role:toles' : 'role:lingots-caterium');
      const y = row.Y + SIDE, z = row.Z + ZB, ts = OF(NORD[row.b], row.b), M = (k) => st.actors[row.id + ' ' + nom + ' ' + k];
      for (const k of ts) await build(row.id + ' ' + nom + ' ' + k, REC.merger, { x: X(k) - 200, y, z }, 180, AIR);
      for (const k of ts) await link(row.id + ' raffinerie ' + k + ' > ' + nom, REC.belt, ref(row, k), 'Output1', M(k), 'Input2');
      const chain = [...ts].reverse(); // d'est en ouest
      for (let i = 1; i < chain.length; i++) await link(row.id + ' ' + nom + ' ' + chain[i - 1] + ' > ' + chain[i], REC.belt, M(chain[i - 1]), 'Output1', M(chain[i]), 'Input1');
    }
  },

  // Couloir entre l'usine de stators et le module (utilisateur, 16/11/2026 : « t'auras assez de place pour placer un couloir
  // entre les stators et ce module ? », « l'espace est juste aussi a l'est si on prolonge » : la mer s'arrete vers x 1 430,
  // la rangee ne peut pas reculer) : une pile de convoyeurs le long de x 1 217 (7-8 m libres entre l'axe x 1 212 et les
  // raffineries a x 1 221), poteaux en l'air, pied a 8 m, etage 1 a 11 m. Etage 1 : minerai de cuivre de la bande 2, de la
  // sortie haute du tampon q2 de h0 au repartiteur de tete de sa rangee du bas ; etages suivants : silice, toles.
  // La phase ecrit le plan (layouts/pile-e126-circuits.json) ; pose : node pile-convoyeurs.js layouts/pile-e126-circuits.json
  // axe | colonnes | convoyeurs | verifie
  async tronc() {
    const tete = st.actors['b2 bas minerai ' + OF('L', 2)[0]];
    if (!tete) throw new Error('phase minerai d\'abord (repartiteur de tete de la bande 2)');
    const plan = {
      nom: 'e126-circuits',
      note: 'Couloir entre l\'usine de stators et le module de circuits de N266 E126 (module-circuits-e126.js, phase tronc) : x 1 217, poteaux en l\'air (pied a 8 m), etage 1 a 11 m.',
      // la colonne de y -2 752 a ete retiree au resserrement de la bande 2 (repartiteur de derivation a -2 750) : le
      // couloir s'arrete a celle de -2 728, et un convoyeur va de la au repartiteur (phase derivations)
      colonnes: [-270000, -272800].map((y) => ({ x: XT, y, base: 800 })),
      lignes: [{ id: 'cu-b2', etage: 1, de: short(TAMPON_CU) + '.Output2', entree: 0, sortie: 2, a: short(tete) + '.Input1' }],
    };
    const f = path.join(__dirname, 'layouts', 'pile-e126-circuits.json');
    if (!DRY) fs.writeFileSync(f, JSON.stringify(plan, null, 1) + '\n');
    console.log(DRY ? 'plan (essai) :' : 'plan ecrit : ' + f, JSON.stringify(plan.lignes));
  },

  // Derivation du tronc de cuivre devant la bande 2, 1 m au nord de son repartiteur de tete : sortie est -> tete de la
  // bande, sortie nord libre (une bande de plus). Le convoyeur de sortie du couloir vers la tete de la bande 2 est
  // remplace (releve, puis demonte).
  async derivations() {
    etiquettes('circuit:circuits-e126', 'role:minerai');
    const T = st.actors['derivation b2'] || await build('derivation b2', REC.splitter, { x: XT, y: BANDES[2] + SIDE_M + 100, z: ETAGES.bas + ZM }, -90, AIR);
    const tete = st.actors['b2 bas minerai ' + OF('L', 2)[0]];
    if (!st.couloirFin) {
      const c = (await call('connections', tete)).find((x) => x.name === 'Input1');
      if (!c || !c.to) throw new Error('tete de la bande 2 non raccordee');
      const sortie = pathOf(c.to);
      const amont = (await call('connections', sortie)).find((x) => x.name === 'ConveyorAny0');
      if (!amont || !amont.to) throw new Error('amont de la sortie du couloir introuvable');
      st.couloirFin = { sortie, amont: amont.to }; save();
    }
    if (!st.couloirDemonte && !DRY) { await call('dismantle', st.couloirFin.sortie, true); st.couloirDemonte = true; save(); await sleep(1500); }
    if (DRY) return;
    const am = st.couloirFin.amont;
    await link('couloir > derivation b2', REC.belt, pathOf(am), am.split('.').pop(), T, 'Input1');
    await link('derivation b2 > tete', REC.belt, T, await libre(T, 'E', 'output'), tete, 'Input1');
  },

  async courant() {
    etiquettes('circuit:circuits-e126', 'role:courant');
    const p = (n) => st.actors['poteau ' + n];
    const plan = [];
    for (const row of ROWS) for (let i = 0; i < GROUPES_P.length; i++) await build('poteau ' + row.id + ' P' + i, REC.pole, { x: GROUPES_P[i][2], y: row.Y - Y_POTEAUX, z: row.Z }, 0, AIR);
    for (const b of BS) for (const [n, [x, z]] of Object.entries(POTEAUX_EAU_DE(b))) await build('poteau b' + b + ' ' + n, REC.pole, { x, y: BANDES[b] - Y_POTEAUX, z }, 0, AIR);
    for (const [n, y] of Object.entries(COULOIR_P)) await build('poteau couloir ' + n, REC.pole, { x: XC_P, y, z: ETAGES.bas }, 0, AIR);
    plan.push(['couloir A', RESEAU], ['couloir A', p('couloir B')], ['couloir B', p('couloir C')], ['couloir C', p('couloir D')], ['b1 haut P0', p('b2 haut P0')]);
    for (const b of BS) {
      const r = (e) => 'b' + b + ' ' + e, q = (n) => 'b' + b + ' ' + n;
      plan.push(['couloir ' + ARRIVEE[b], p(r('bas') + ' P0')]);
      for (let i = 1; i < NIVEAUX.length; i++) plan.push([r(NIVEAUX[i - 1]) + ' P0', p(r(NIVEAUX[i]) + ' P0')]);
      for (const e of NIVEAUX) for (let i = 1; i < GROUPES_P.length; i++) plan.push([r(e) + ' P' + (i - 1), p(r(e) + ' P' + i)]);
      for (const row of ROWS.filter((x) => x.b === b)) GROUPES_P.forEach(([k0, k1], i) => { for (let k = k0; k <= k1; k++) plan.push([row.id + ' P' + i, ref(row, k)]); });
      plan.push([r('bas') + ' P0', p(q('W0'))], [q('W0'), p(q('W1'))], [q('W1'), p(q('W2'))], [q('W1'), p(q('M0'))], [q('W2'), p(q('M1'))]);
      for (const col of COLS_DE(b)) {
        plan.push([q(poteauEauDe(b, col.x, 0)), st.actors[colKey(b, col) + ' extracteur']]);
        for (const [n, z] of [['bas', 0], ['milieu', 2800], ['haut', 6000]]) {
          const a = st.actors['b' + b + ' pompe ' + col.x / 100 + ' ' + n];
          if (a) plan.push([q(poteauEauDe(b, col.x, z)), a]);
        }
      }
    }
    for (const [a, b] of plan) {
      const key = a + ' > ' + (b ? short(b) : '?');
      if (st.wires[key]) continue;
      if (!p(a) || !b) { if (!DRY) console.log(('cable ' + key).padEnd(34), 'saute (bout absent)'); continue; }
      const r = await call('wire', p(a), b, { dryRun: DRY });
      report('cable ' + key, r);
      if (r.built) { st.wires[key] = r.actor || true; save(); }
    }
  },

  // Poteaux du couloir sortis de l'axe des piles (voir COULOIR_P) : pour chacun, poteau neuf a sa place, cables vers les
  // memes voisins que l'ancien (lus dans la base ; avant le demontage quand le voisin a une place libre, juste apres
  // sinon : coupure de quelques secondes), ancien demonte, etat mis a jour (cles de cables de ce plan et de
  // module-fer-e126.js, dont l'arrivee du courant des rangs 1 et 2 du fer). Reprend ou il s'est arrete.
  async deplacePoteauxCouloir() {
    etiquettes('circuit:circuits-e126', 'role:courant');
    const db = new (require('node:sqlite').DatabaseSync)(path.join(__dirname, 'cache', 'usine.sqlite'), { readOnly: true });
    const ownerOf = (c) => c.slice(0, c.lastIndexOf('.'));
    const FER = path.join(__dirname, 'module-fer-e126-state.json'), fer = JSON.parse(fs.readFileSync(FER, 'utf8'));
    const remplaces = {};                                        // ancien -> neuf, pour les voisins deja deplaces
    for (const [n, y] of Object.entries(COULOIR_P)) {
      const key = 'poteau couloir ' + n, old = st.actors[key];
      if (!old) continue;
      const at = (await call('pose', old)).location;
      if (Math.abs(at.x - XC_P) < 50 && Math.abs(at.y - y) < 50) { console.log(key.padEnd(34), 'deja en place'); continue; }
      const voisins = [...new Set(db.prepare('select de, vers from cable where de like ? or vers like ?').all(old + '.%', old + '.%')
        .map((c) => ownerOf(ownerOf(c.de) === old ? c.vers : c.de)).map((v) => remplaces[v] || v))];
      console.log(key.padEnd(34), short(old), '->', XC_P / 100, y / 100, '| voisins :', voisins.map(short).join(', '));
      if (DRY) { report(key + ' (neuf)', await call('build', REC.pole, { x: XC_P, y, z: ETAGES.bas }, 0, Object.assign({ dryRun: true }, AIR))); continue; }
      const r = await call('build', REC.pole, { x: XC_P, y, z: ETAGES.bas }, 0, AIR);
      report(key + ' (neuf)', r);
      const neuf = r.actor, apres = [];
      for (const v of voisins) {
        const pw = await call('power', v);
        if (pw.wires < pw.maxWires) report('cable ' + n + ' > ' + short(v), await call('wire', neuf, v, {})); else apres.push(v);
      }
      await call('dismantle', old, true);
      await sleep(1500);
      for (const v of apres) report('cable ' + n + ' > ' + short(v) + ' (apres le demontage)', await call('wire', neuf, v, {}));
      remplaces[old] = neuf;
      st.actors[key] = neuf;
      const o = short(old), nn = short(neuf);
      for (const W of [st.wires, fer.wires]) for (const k of Object.keys(W)) if (k.includes(o)) { W[k.replace(o, nn)] = W[k]; delete W[k]; }
      save();
      if (!DRY) fs.writeFileSync(FER, JSON.stringify(fer, null, 1) + '\n');
    }
  },

  // Ancienne arrivee par l'usine de stators : demontee une fois les deux bandes raccordees par le couloir
  async demonteLigne() {
    const manque = ['couloir A > ' + short(RESEAU), ...BS.map((b) => 'couloir ' + ARRIVEE[b] + ' > ' + short(st.actors['poteau b' + b + ' bas P0']))]
      .filter((k) => !st.wires[k]);
    if (manque.length) throw new Error('arrivee par le couloir incomplete (phase courant) : ' + manque.join(' ; '));
    await demonte([], [], (w) => ANCIENNE_LIGNE.some((a) => w.endsWith(' > ' + short(a))), ANCIENNE_LIGNE);
  },

  async verifie() {
    for (const [key, a] of Object.entries(st.actors)) {
      const conns = await call('connections', a).catch(() => []);
      const free = conns.filter((c) => !c.connected).map((c) => c.name);
      if (free.length) console.log(key.padEnd(34), 'libres :', free.join(' '));
    }
    let n = 0;
    for (const [k, a] of Object.entries(st.actors)) {
      const m = await call('machine', a).catch(() => null);
      if (/raffinerie/.test(k)) console.log(k.padEnd(34), short(a).padEnd(32), m ? String(m.recipe).split('.').pop() : '?');
      n++;
    }
    console.log(n, 'pieces posees');
  },
};

(async () => {
  const ph = PHASES[process.argv[2]];
  if (!ph) throw new Error('phases : ' + Object.keys(PHASES).join(' | '));
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; }).finally(() => etiquettes());
