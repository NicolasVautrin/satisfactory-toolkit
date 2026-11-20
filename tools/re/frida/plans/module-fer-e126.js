// Deux rangs de raffineries de fer pur sur 8 etages a l'ouest de l'atelier de circuits de N266 E126 (utilisateur,
// 16/11/2026 : « on va monter le rang 1 du fer », « meme 2 rangs de fer », « cale le sur le complexe cuivre en laissant
// un couloir, mais pas trop large »). Montage de l'essai a 8 etages (essai-8-etages.js, valide le 16/11/2026), ramene a
// 6 etages le 17/11/2026 (« ok on passe a 6 etages, demonte e7 et e8 ») : a 8, une montee de 4 etages demandait
// 44 x 35 = 1 540/min a une ligne de 1 200, les quais q3 et q4 (4 800/min) ne suffisaient pas aux 6 160 des deux rangs, et
// au-dela de 6 etages les extracteurs ne tiennent plus sous le rang (densite plafonnee vers 0,7 lingot/min par m2).
//  - 11 positions au pas de 12 m, de x 1 088 a 1 208 : bord est des raffineries a x 1 213, 8 m avant celles du cuivre
//    (x 1 221), le couloir de x 1 217 entre les deux (pile de convoyeurs, poteaux du courant).
//  - Rang 1 sur l'axe du rang 1 du cuivre (y -2 727), rang 2 44 m au nord (y -2 771) : extracteurs dos a dos (corps de 1
//    a 19 m de l'axe, jusqu'a -2,3 m de haut), relais du pied des colonnes a 21,8 m, colonnes a 19 m de chaque cote ;
//    entre deux rangs, les colonnes du nord de l'un et du sud de l'autre sont a 6 m (relais du pied a 0,4 m, decales de
//    4 m).
//  - 6 etages (0, +32 ... +160 m) : impairs entrees au sud (cap 0), pairs entrees au nord (cap 180) ; lingots de l'autre
//    cote. Recette : lingot de fer pur (35 minerai + 20 eau -> 65 lingots).
//  - Eau, refaite pour 6 etages le 17/11/2026 (« je prefere refaire toute l'eau, comme ca on aura le bon script pour le
//    prochain rang » ; colonnes rapprochees des raffineries : « ramener les colonnes vers la lane ») : de chaque cote,
//    6 extracteurs au pas de 24 m sous les positions paires (k = 0 ... 10 ; 720 m3/min pour 33 raffineries a 20, 660),
//    chacun sous la jonction de la raffinerie k sur la ligne d'eau. Extracteur -> relais du pied A (vertical, -14,9 m,
//    21,8 m de l'axe : la sortie de l'extracteur est a 18,6 m, puis 2,2 m de tuyau) -> montee droite jusqu'au relais B
//    (-2 m, au-dessus du corps de l'extracteur, -2,3 m), qui porte la premiere pompe, droite comme les autres -> tuyau en
//    S jusqu'au relais de la premiere ligne (19 m de l'axe ; sans pompe) -> relais verticaux a chaque hauteur de ligne
//    (32 m entre deux), jusqu'a celle du dernier etage de son cote -> piquage horizontal de 3 m dans le cote exterieur de
//    la jonction de la raffinerie k, a chaque etage de son cote (meme montage au dernier : connecteur du haut du dernier
//    relais libre). 19 m : au plus pres des repartiteurs de minerai (16 m, gabarit jusqu'a 18 m) et des poteaux du courant
//    (18 m). Pompes Mk2 en relais, chacune sous la portee de la precedente.
//  - Courant : poteaux Mk3 18 m au nord de l'axe a chaque etage (2 par etage) ; eau : poteaux dans les plans des colonnes,
//    entre elles, a 0, +64 et +128 m. Arrivee : poteaux B et C du couloir (module-circuits-e126.js).
// usage : node module-fer-e126.js <phase> [--rang 1|2] [--cote sud|nord] [--k <position paire>] [--dry]
//   phases : raffineries | recettes | extracteurs | eau | colonnes | pompes | minerai | montees | piquages | pile |
//            moniteurs | courant | verifie   (--cote / --k : extracteurs, colonnes et pompes d'une seule colonne)
//            (demonteMontees, demonteLignesHautes, demonteMonteeSud : montages remplaces, une passe ; demonteE7E8 :
//            passage a 6 etages ; demonteEau : eau du montage a 8 etages, avant de la refaire)
// Etat : module-fer-e126-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes, ordreDemontage } = require('./client');

const LOG = { debug: (...a) => { if (process.env.DEBUG) console.log(...a); } };
const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const WATER_VOLUME = PREFIX + 'FGWaterVolume_7';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const VERT = Object.assign({ pitch: 90 }, AIR);   // jonction verticale : Connection1 en haut, 0 en bas, 2 / 3 au sud / nord
const REC = {
  refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C', junction: 'Recipe_PipelineJunction_Cross_C',
  pipe: 'Recipe_PipelineMK2_C', pump2: 'Recipe_PipelinePumpMk2_C', pole: 'Recipe_PowerPoleMk3_C',
  fer: 'Recipe_Alternate_PureIronIngot_C', splitter: 'Recipe_ConveyorAttachmentSplitter_C',
  merger: 'Recipe_ConveyorAttachmentMerger_C', belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C',
  monitor: 'Recipe_ConveyorMonitor_C',
};
const SOFT = 'FGCDEncroachingSoftClearance';

// --- Geometrie --------------------------------------------------------------------------------------------
// rang 3, 44 m au nord du rang 2 : nourri par le q3 de N266 E102 h0 (utilisateur, 17/11/2026 : « il faut exploiter ce
// quai aussi », « si il faut tu ajoutes des rangs ») ; un rang de 6 etages prend 2 310/min, un quai en donne 2 400
const RANGS = { 1: -272700, 2: -277100, 3: -281500 };
const RS = opt('rang') ? [Number(opt('rang'))] : [1, 2];
const XW = 108800;
const X = (k) => XW + 1200 * k;                   // k = 0 a l'ouest, 10 a l'est (x 1 208)
const K = [...Array(11).keys()];
const ETAGES = [0, 3200, 6400, 9600, 12800, 16000];          // 6 etages depuis le 17/11/2026 (e7 a +192, e8 a +224 m retires)
const F = ETAGES.map((_, f) => f);
const COTE = (f) => (f % 2 === 0 ? 'sud' : 'nord');            // cote des entrees de l'etage f (0 = etage 1)
const S = { sud: 1, nord: -1 };
const YAW = { sud: 0, nord: 180 };
const DXJ = { sud: -200, nord: 200 };                          // jonction de la raffinerie sur la ligne d'eau (x - 2 / x + 2)
const ZF = 500;                                                // lignes d'eau au-dessus de la base de l'etage
// ligne d'eau ; colonne (relais des lignes) ; relais A, pied de la colonne (sortie de l'extracteur a 18,6 m + 2,2 m de
// tuyau + 1 m jusqu'au centre du relais), a -14,9 m ; relais B au-dessus de A, depart du tuyau en S
const Y_LIGNE = 1400, Y_COL = 1900, Y_A = 2180, Z_A = -1490, Z_B = -200;
const Y_COL_8 = 2180;                                          // colonnes du montage a 8 etages (demonteE7E8, demonteEau)
const NIVEAUX = ETAGES.map((z) => z + ZF);
const KC = [0, 2, 4, 6, 8, 10];                                // positions des colonnes (une par extracteur)
const KS = opt('k') != null ? [Number(opt('k'))] : KC;          // --k : une seule colonne
const COTES = opt('cote') ? [opt('cote')] : ['sud', 'nord'];    // --cote : un seul cote
const XC = (cote, k) => X(k) + DXJ[cote];
const etage = (f) => 'e' + (f + 1);
// relais a chaque hauteur de ligne jusqu'a celle du dernier etage du cote (top) ; piquage a chaque etage du cote
const colonne = (cote) => {
  const fs_ = F.filter((f) => COTE(f) === cote), top = ETAGES[fs_[fs_.length - 1]] + ZF;
  return { etages: fs_, top, niveaux: NIVEAUX.filter((z) => z <= top), taps: fs_.map((f) => ETAGES[f] + ZF) };
};
// Courant : 2 poteaux par etage, 18 m au nord, entre les colonnes du nord (x + 2 des positions paires)
const Y_POTEAUX = 1800;
const POTEAUX_E = [[0, 5, X(2) + 800], [6, 10, X(8) + 800]];
// poteaux de l'eau : dans chaque plan de colonnes, entre deux colonnes (10 m de chacune), a 3 hauteurs ; 6 poteaux Mk3
// (10 cables) par cote : 49 places pour 6 extracteurs et 30 pompes au plus
const Z_EAU = [0, 6400, 12800];
const X_EAU = [X(1), X(7)];

// Alimentation par le couloir (utilisateur, 16-17/11/2026 : « une stack de belt centree dans le couloir a laquelle les
// complexes peuvent brancher des lifts soit pour approvisionner soit pour decharger », « je veux les lignes d'appro du fer
// stackees en bas dans le couloir, et tu te demerdes pour faire descendre les ascenseurs qui viennent se servir sur
// elles », « quand je dis stackees c'est sur stacked pole »).
//  - Lignes : sur la pile du couloir (poteaux empilables a x 1 217, pied a 8 m, celle du minerai de cuivre a 11 m), une
//    par sortie de tampon, aux etages 2 a 5 de la pile (13, 15, 17, 19 m), une ligne de 1 200/min par montee de 3 etages
//    (33 raffineries, 1 155/min ; prolongeables vers le nord pour d'autres rangs) ; toutes entrent a la premiere colonne (y -2 700) a leur niveau.
//  - Montees : une par cote de rang, au droit des tetes servies (16 m de l'axe) : repartiteur tourne vers le nord a chaque
//    etage servi (sortie ouest -> tete de l'etage), relais (fusionneur tourne vers le sud) a l'etage de l'autre cote,
//    ascenseurs de 32 m entre connecteurs empiles du meme cote (64 m entre deux etages du meme cote ; un ascenseur ne
//    depasse pas 48 m et deux ascenseurs ne se raccordent que bras contre bras).
//  - Pied des montees : la ligne finit sur un piquage, repartiteur tourne vers le nord sur l'axe de la pile, 4 m au sud
//    de la tete de la montee ; ascenseur droit entre sa sortie ouest et l'entree du premier repartiteur, a 3 m au sud de
//    celle-ci (un ascenseur se pose a 3 m du connecteur auquel il s'accroche, dans son axe ; utilisateur, 17/11/2026 :
//    « l'accroche en bas est pas nikel, pour moi tu peux rapprocher les 2 splitter »). Nord (x 1 213) : l'ascenseur
//    s'accroche au piquage, 3 m a l'ouest, et monte de la ligne (13 ou 19 m) au premier etage du nord (43 m). Sud
//    (x 1 214) : la tete du sud est plus a l'est (entree a x 1 211) et son convoyeur de tete fait 2 m (utilisateur,
//    17/11/2026 : « essaye un truc plus propre que les rampes », « rapproche les 2 splitters pointes », « trop pres » a
//    1,05 m, essais a 1,5 m, « 2m c'est pas mal ») ; l'ascenseur, 2 m a l'ouest du piquage, descend de la ligne (15 ou
//    17 m) au premier etage (11 m), relie au piquage par un convoyeur de 2 m. Pose depuis le bas (depuis le piquage, il
//    monterait). Les ascenseurs des montees debordent de 1 m hors du couloir, au droit des tetes, la ou il n'y a pas de
//    raffinerie (0,6 m d'elles) ; un couloir de 10 m les y tiendrait.
//  - Moniteurs : sur le premier convoyeur de chaque ligne, au pied du couloir, au meme endroit (utilisateur : « des le bas
//    on a un apercu de comment se comporte tous les rangs en observant les convoyeurs »).
// Tampons des quais q3 (x 1 218,6) et q4 (x 1 202,6) de N266 E126 h0, sorties a 4,5 et 8,5 m tournees vers le nord. Les
// sorties du q3, a 14 m de la premiere colonne, montent d'abord par un ascenseur (pente) : la haute directement, la basse
// apres un convoyeur au ras de l'eau jusqu'a la bande ouest (sans quoi elle montait en diagonale a travers la pile).
// XP : axe de la pile ; XR : axe des montees (sud : tete a x 1 211 + convoyeur de 2 m + demi-repartiteur)
const XP = 121700, XR = { nord: 121300, sud: 121400 };
// ascenseur de pied accroche directement au piquage : 3 m entre son axe et la sortie ouest du piquage
const PIED_DIRECT = (cote) => XP - 100 - XR[cote] === 300;
const TAMPON = { q3: PREFIX + 'Build_StorageContainerMk2_C_2145816245', q4: PREFIX + 'Build_StorageContainerMk2_C_2145816197' };
const MONTEES = [
  { r: 1, cote: 'nord', niveau: 2, de: 'q4.Output1', entree: 0, sortie: 1 },
  { r: 1, cote: 'sud', niveau: 3, de: 'q4.Output2', entree: 0, sortie: 0 },
  { r: 2, cote: 'sud', niveau: 4, de: 'q3.Output2', ascenseur: true, entree: 0, sortie: 1 },
  { r: 2, cote: 'nord', niveau: 5, de: 'q3.Output1', bout: { x: 121500, y: -269100, yaw: 180 }, entree: 0, sortie: 2 },
  // rang 3 (utilisateur, 17/11/2026 : « passe au rang 3 du fer depuis le q3 d'E102 ») : lignes du q3 de N266 E102 h0 par le
  // couloir est-ouest et la pile basse du couloir (couloir-eo.js, etages 3 et 4 de pile-appro-cuivre.json) ; piquages a
  // l'etage de leur ligne sur cette pile, montees comme celles des rangs 1 et 2
  { r: 3, cote: 'sud', zPiquage: -200, couloirEo: true },
  { r: 3, cote: 'nord', zPiquage: 0, couloirEo: true },
];
const zPile = (n) => 1100 + 200 * (n - 1);
const zPiquage = (m) => (m.zPiquage != null ? m.zPiquage : zPile(m.niveau));
const montee = (m) => 'r' + m.r + ' montee ' + m.cote;
const yTete = (m) => RANGS[m.r] + 1600 * S[m.cote];
const DIRV = { O: { x: -1, y: 0 }, E: { x: 1, y: 0 }, N: { x: 0, y: -1 }, S: { x: 0, y: 1 } };
// --- Etat -------------------------------------------------------------------------------------------------
const FILE = path.join(__dirname, 'module-fer-e126-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(36), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  let r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || {}));
  // degagement souple seul en cause (poteau de la pile du cuivre a 0,4 m, pied de L25) : accepte, comme trieur.js
  if (!r.built && !DRY && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    console.log(key.padEnd(36), 'degagement souple seul en cause, accepte');
    r = await call('build', recipe, at, yaw, Object.assign({}, opts || {}, { ignore: ((opts && opts.ignore) || []).concat(SOFT) }));
  }
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
const CARD = { N: { x: 0, y: -1, z: 0 }, S: { x: 0, y: 1, z: 0 }, E: { x: 1, y: 0, z: 0 }, O: { x: -1, y: 0, z: 0 }, H: { x: 0, y: 0, z: 1 }, B: { x: 0, y: 0, z: -1 } };
async function libre(actor, d) {
  const v = CARD[d], list = (await call('connections', actor)).filter((c) => !c.connected && c.normal);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y + (c.normal.z || 0) * v.z;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function link(key, from, fromName, to, toName) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { if (!DRY) console.log(key.padEnd(36), 'saute (bout absent)'); return null; }
  const fn = CARD[fromName] ? await libre(from, fromName) : fromName, tn = CARD[toName] ? await libre(to, toName) : toName;
  const r = await call('belt', REC.pipe, from, fn, { path: to, name: tn }, { dryRun: DRY });
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
// Convoyeur ou ascenseur entre deux connecteurs ; degagement souple seul accepte apres verification a blanc
async function link2(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { if (!DRY) console.log(key.padEnd(36), 'saute (bout absent)'); return null; }
  const fn = CARD[fromName] ? await libre(from, fromName) : fromName, tn = CARD[toName] ? await libre(to, toName) : toName;
  let r = await call('belt', recipe, from, fn, { path: to, name: tn }, Object.assign({ dryRun: DRY }, opts || {}));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || {}, { ignore: [SOFT] });
    const t = await call('belt', recipe, from, fn, { path: to, name: tn }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(36), 'degagement souple seul en cause, accepte'); r = DRY ? t : await call('belt', recipe, from, fn, { path: to, name: tn }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
// Ascenseur d'un connecteur vers un point libre a la hauteur z, bout libre tourne vers dir (trieur.js, ascenseurDirect)
async function ascenseurBas(key, C, nom, z, dir, snap) {
  if (st.links[key]) return st.links[key];
  for (const scroll of [180, 90, -90, 0]) {
    const c = (await call('connections', C)).find((x) => x.name === nom);
    const o = { endZ: z, snapTolerance: snap == null ? 400 : snap, endScroll: scroll };
    const cible = { x: Math.round(c.location.x), y: Math.round(c.location.y), z };
    let r = await call('belt', REC.lift, C, nom, cible, o);
    // degagement souple seul (repartiteur de derivation du cuivre a 2,5 m, rang 2 sud) : accepte apres verification a blanc
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
      const t = await call('belt', REC.lift, C, nom, cible, Object.assign({ dryRun: true, ignore: [SOFT] }, o));
      if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(36), 'degagement souple seul en cause, accepte'); r = await call('belt', REC.lift, C, nom, cible, Object.assign({ ignore: [SOFT] }, o)); }
    }
    if (!r.built) { report(key, r); return null; }
    const cs = await call('connections', r.actor), libre_ = cs.find((x) => !x.connected);
    const ok = libre_ && Math.abs(libre_.location.z - z) <= 50 && libre_.normal.x * dir.x + libre_.normal.y * dir.y > 0.9;
    console.log(key.padEnd(36), 'essai bras', scroll, ':', libre_ ? 'bout libre z ' + Math.round(libre_.location.z) + ' n ' + [libre_.normal.x, libre_.normal.y].map((v) => Math.round(v * 10) / 10).join(',') : 'aucun');
    if (ok) { report(key, r); st.links[key] = r.actor; save(); return r.actor; }
    await call('dismantle', r.actor, true);
    await new Promise((res) => setTimeout(res, 1500));
  }
  throw new Error(key + ' : aucune rotation du bras ne tourne le bout libre vers ' + JSON.stringify(dir));
}
const beltPoints = (b) => pipePoints(b);
// point a la distance d (uu) du debut d'une polyligne
function pointA(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z);
    if (d <= l) { const t = d / l; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t }; }
    d -= l;
  }
  return pts[pts.length - 1];
}
async function pipePoints(pipe) {
  const pose = await call('pose', pipe);
  const pts = (await call('dump', pipe, 3, 30, ['mSplineData'])).mSplineData;
  const yaw = pose.rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = pose.location;
  return pts.map((p) => ({ x: o.x + p.Location.X * c - p.Location.Y * s, y: o.y + p.Location.X * s + p.Location.Y * c, z: o.z + p.Location.Z }));
}
// Pompe Mk2 au point accepte le plus haut d'un tuyau entre zmin et zmax (essai-8-etages.js) ; null si aucun
async function pompeHaut(key, pipe, zmin, zmax) {
  const w = await pipePoints(pipe), cand = [];
  for (let i = 0; i < w.length - 1; i++) for (let t = 0.05; t < 1; t += 0.05) cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t });
  cand.sort((a, b) => b.z - a.z);
  for (const p of cand.filter((q) => q.z >= zmin && q.z <= zmax)) {
    const aim = [{ x: p.x, y: p.y + 300, z: p.z + 300 }, p];
    const t = await call('buildAim', REC.pump2, aim[0], aim[1], { dryRun: true, onActor: pipe });
    if (t.blocking && t.blocking.length) continue;
    const r = DRY ? t : await call('buildAim', REC.pump2, aim[0], aim[1], { onActor: pipe });
    console.log(key.padEnd(36), 'a', (p.z / 100).toFixed(1), 'm');
    report(key, r);
    if (r.built) { st.actors[key] = r.actor; st.pompesZ = st.pompesZ || {}; st.pompesZ[key] = p.z; save(); }
    return p.z;
  }
  return null;
}
const raf = (r, f, k) => 'r' + r + ' ' + etage(f) + ' raffinerie ' + k;
const J = (r, f, x) => st.actors['r' + r + ' ' + etage(f) + ' eau ' + x / 100];
const col = (r, cote, k) => 'r' + r + ' ' + cote + ' colonne ' + k;

const PHASES = {
  async raffineries() {
    etiquettes('circuit:fer-e126', 'role:raffinerie');
    for (const r of RS) for (const f of F) for (const k of K) await build(raf(r, f, k), REC.refinery, { x: X(k), y: RANGS[r], z: ETAGES[f] }, YAW[COTE(f)], AIR);
  },

  async recettes() {
    for (const r of RS) for (const f of F) for (const k of K) {
      const key = raf(r, f, k), a = st.actors[key];
      if (!a || DRY) { console.log(key.padEnd(36), DRY ? REC.fer : 'absente'); continue; }
      const m = await call('machine', a);
      if (m && String(m.recipe).includes(REC.fer)) continue;   // deja reglee (changer de recette vide la machine)
      console.log(key.padEnd(36), (await call('setRecipe', a, REC.fer)).recipe);
    }
  },

  // dos a dos : nord a 14 m de l'axe (sortie au nord, molette 0), sud a 14 m (sortie au sud, molette 180), sous la
  // jonction de leur colonne
  async extracteurs() {
    etiquettes('circuit:fer-e126', 'role:extracteur');
    for (const r of RS) for (const cote of COTES) for (const k of KS) {
      const key = col(r, cote, k) + ' extracteur';
      if (st.actors[key]) continue;
      const x = XC(cote, k), y = RANGS[r] + 1400 * S[cote];
      const res = await call('buildAim', REC.extractor, { x, y, z: 1000 }, { x, y, z: -1815 }, { dryRun: DRY, onActor: WATER_VOLUME, scrollRotation: cote === 'sud' ? 180 : 0 });
      report(key, res);
      if (res.built) { st.actors[key] = res.actor; save(); }
    }
  },

  // ligne d'eau de chaque etage, du cote de ses entrees, a +5 m et 14 m de l'axe : jonctions des 11 raffineries, tuyaux de
  // voisine en voisine, branche vers chaque raffinerie
  async eau() {
    etiquettes('circuit:fer-e126', 'role:eau');
    for (const r of RS) for (const f of F) {
      const cote = COTE(f), y = RANGS[r] + Y_LIGNE * S[cote], z = ETAGES[f] + ZF;
      const xs = K.map((k) => XC(cote, k)).sort((a, b) => b - a);   // d'est en ouest
      for (const x of xs) await build('r' + r + ' ' + etage(f) + ' eau ' + x / 100, REC.junction, { x, y, z }, 0, AIR);
      for (let i = 1; i < xs.length; i++) await link('r' + r + ' ' + etage(f) + ' eau ' + xs[i - 1] / 100 + ' > ' + xs[i] / 100, J(r, f, xs[i - 1]), 'O', J(r, f, xs[i]), 'E');
      for (const k of K) await link('r' + r + ' ' + etage(f) + ' eau > raffinerie ' + k, J(r, f, XC(cote, k)), cote === 'sud' ? 'N' : 'S', st.actors[raf(r, f, k)], 'PipeInputFactory');
    }
  },

  // extracteur -> relais A (vertical, -14,9 m, 21,8 m de l'axe) -> relais B (-2 m) -> tuyau en S -> relais a chaque
  // hauteur de ligne (19 m de l'axe), jusqu'a celle du dernier etage du cote -> piquage horizontal dans le cote exterieur
  // de la jonction de la colonne sur la ligne de chaque etage de son cote (dernier compris)
  async colonnes() {
    etiquettes('circuit:fer-e126', 'role:eau');
    for (const r of RS) for (const cote of COTES) for (const k of KS) {
      const s = S[cote], vers = s > 0 ? 'N' : 'S', dehors = s > 0 ? 'S' : 'N', { niveaux, taps } = colonne(cote);
      const x = XC(cote, k), c = col(r, cote, k);
      const A = await build(c + ' relais A', REC.junction, { x, y: RANGS[r] + Y_A * s, z: Z_A }, 0, VERT);
      await link(c + ' extracteur > A', st.actors[c + ' extracteur'], 'FGPipeConnectionFactory', A, vers);
      let bas = await build(c + ' relais B', REC.junction, { x, y: RANGS[r] + Y_A * s, z: Z_B }, 0, VERT), prec = 'B';
      await link(c + ' A > B', A, 'H', bas, 'B');
      for (const z of niveaux) {
        const rel = await build(c + ' relais ' + z / 100, REC.junction, { x, y: RANGS[r] + Y_COL * s, z }, 0, VERT);
        await link(c + ' ' + prec + ' > ' + z / 100, bas, 'H', rel, 'B');
        if (taps.includes(z)) await link(c + ' > ' + etage(NIVEAUX.indexOf(z)), rel, vers, J(r, NIVEAUX.indexOf(z), x), dehors);
        bas = rel; prec = String(z / 100);
      }
    }
  },

  // Mk2 en relais (essai-8-etages.js) : chacune au point accepte le plus haut sous la portee de la precedente (position +
  // 50 m, marge 5 m), la premiere sous la poussee de l'extracteur (sortie -14,9 m + 10 m), sur la montee droite A > B,
  // jusqu'a depasser le dernier etage ; jamais sur le tuyau en S (B > premiere ligne), incline
  async pompes() {
    etiquettes('circuit:fer-e126', 'role:pompe');
    for (const r of RS) for (const cote of COTES) for (const k of KS) {
      const c = col(r, cote, k), { top, niveaux } = colonne(cote), tuyaux = [{ key: c + ' A > B', bas: c + ' relais A', z0: Z_A + 100, z1: Z_B - 100 }];
      let prec = String(niveaux[0] / 100);
      for (const z of niveaux.slice(1)) { tuyaux.push({ key: c + ' ' + prec + ' > ' + z / 100, bas: c + ' relais ' + prec, z0: Number(prec) * 100 + 100, z1: z - 100 }); prec = String(z / 100); }
      // tuyau d'une cle : celui de l'etat s'il existe encore, sinon (coupe par une pompe, ou recolle par le jeu quand on
      // retire une pompe) celui qui part du haut du relais du bas
      const tuyau = async (t) => {
        if (st.links[t.key]) { try { await call('pose', st.links[t.key]); return st.links[t.key]; } catch (e) { LOG.debug(t.key, 'relu en jeu'); } }
        if (!st.actors[t.bas]) return null;
        const h = (await call('connections', st.actors[t.bas])).find((x) => x.name === 'Connection1');
        if (!h || !h.connected || !h.to) return null;
        st.links[t.key] = String(h.to).slice(0, String(h.to).lastIndexOf('.')); save();
        return st.links[t.key];
      };
      st.pompesZ = st.pompesZ || {};
      let portee = Z_A + 1000, bas = Z_A, n = 0;
      while (portee < top + 300) {
        n++;
        const key = c + ' pompe ' + n;
        if (st.actors[key]) { bas = st.pompesZ[key]; portee = bas + 5000; continue; }
        const zmax = portee - 500;
        let z = null;
        for (const t of [...tuyaux].reverse().filter((u) => u.z0 <= zmax && u.z1 > bas + 200)) {
          const pipe = await tuyau(t);
          if (!pipe) continue;
          z = await pompeHaut(key, pipe, bas + 200, zmax);
          if (z !== null) break;
        }
        if (z === null) throw new Error(key + ' : aucun point accepte sous ' + zmax / 100 + ' m');
        if (DRY) break;
        bas = z; portee = z + 5000;
      }
      LOG.debug(c, n, 'pompes');
    }
  },

  // Minerai de chaque etage, a +11 m et 16 m de l'axe du cote des entrees : repartiteurs devant les entrees (x + 2 au sud,
  // x - 2 au nord), d'est en ouest (cap 180 : entree a l'est, branche Output2 au nord, Output3 au sud) ; tete a l'est
  // (repartiteur de la position 10, entree libre) : nourrie par la montee du couloir. Ascenseur de chaque raffinerie pose
  // depuis son entree (9 m de l'axe) vers un point a 15 m, bras du haut retourne (molette 180) : le jeu l'accroche a la
  // branche du repartiteur (module-circuits-e126.js, phase minerai).
  async minerai() {
    etiquettes('circuit:fer-e126', 'role:minerai');
    for (const r of RS) for (const f of F) {
      const cote = COTE(f), s = S[cote], y = RANGS[r] + 1600 * s, z = ETAGES[f] + 1100, dx = cote === 'sud' ? 200 : -200;
      const R = (k) => st.actors['r' + r + ' ' + etage(f) + ' minerai ' + k];
      for (const k of K) await build('r' + r + ' ' + etage(f) + ' minerai ' + k, REC.splitter, { x: X(k) + dx, y, z }, 180, AIR);
      for (let k = K.length - 1; k > 0; k--) await link2('r' + r + ' ' + etage(f) + ' minerai ' + k + ' > ' + (k - 1), REC.belt, R(k), 'Output1', R(k - 1), 'Input1');
      for (const k of K) {
        const key = 'r' + r + ' ' + etage(f) + ' minerai > raffinerie ' + k;
        if (st.links[key] || DRY) { if (DRY) console.log(key.padEnd(36), 'apres les repartiteurs'); continue; }
        const pt = { x: X(k) + dx, y: RANGS[r] + 1500 * s, z };
        const res = await call('belt', REC.lift, st.actors[raf(r, f, k)], 'Input0', pt, { endZ: z, snapTolerance: 400, endScroll: 180 });
        report(key, res);
        const branche = cote === 'sud' ? 'Output2' : 'Output3';
        const ok = res.built && (await call('connections', R(k))).some((c) => c.name === branche && c.connected);
        if (!ok) throw new Error(key + ' : ascenseur pose mais pas accroche au repartiteur (' + branche + ') ' + JSON.stringify(res.snapped));
        st.links[key] = res.actor; save();
      }
    }
  },

  // Premier montage (16/11/2026, remplace) : 4 montees dans la bande ouest du couloir (repartiteurs, relais, ascenseurs) et
  // une pile basse a x 1 214,5 ; demontes, reseau d'abord, avant les lignes centrees. Une seule passe (st.monteesDemontees).
  async demonteMontees() {
    if (st.monteesDemontees) throw new Error('montees deja demontees (st.monteesDemontees)');
    const A = Object.keys(st.actors).filter((k) => / montee /.test(k)), L = Object.keys(st.links).filter((k) => / montee /.test(k));
    const pf = path.join(__dirname, 'pile-fer-e126-state.json');
    const pile = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')) : { colonnes: [], lignes: {} };
    const pieces = [...A.map((k) => st.actors[k]), ...L.map((k) => st.links[k]), ...pile.colonnes.flat(), ...Object.values(pile.lignes).flat()].filter(Boolean);
    console.log(pieces.length, 'pieces a demonter (' + A.length + ' acteurs, ' + L.length + ' liaisons, pile basse ' + (pile.colonnes.flat().length + Object.values(pile.lignes).flat().length) + ')');
    if (DRY) return;
    const list = ordreDemontage(pieces);
    for (let i = 0; i < list.length; i += 60) console.log('  lot', i / 60 + 1, JSON.stringify(await call('dismantleMany', list.slice(i, i + 60), true)));
    for (const k of A) delete st.actors[k];
    for (const k of L) delete st.links[k];
    st.monteesDemontees = true; save();
    fs.renameSync(pf, pf.replace(/\.json$/, '.demontee.json'));
  },

  // Lignes hautes centrees (+25 a +217 m), leurs branchements et leurs pieds (16-17/11/2026) : remplaces par les lignes
  // d'approvisionnement en bas, sur la pile du couloir (utilisateur, 17/11/2026 : « je veux les lignes d'appro du fer
  // stackees en bas dans le couloir, et tu te demerdes pour faire descendre les ascenseurs qui viennent se servir sur
  // elles », « quand je dis stackees c'est sur stacked pole »). Reseau d'abord. Une seule passe.
  async demonteLignesHautes() {
    if (st.lignesHautesDemontees) throw new Error('lignes hautes deja demontees (st.lignesHautesDemontees)');
    const A = Object.keys(st.actors).filter((k) => /^L\d+ (r\d e\d|moniteur)$/.test(k));
    const L = Object.keys(st.links).filter((k) => /^L\d+ /.test(k));
    console.log(A.length + L.length, 'pieces a demonter (' + A.length + ' acteurs, ' + L.length + ' liaisons)');
    if (DRY) return;
    const list = ordreDemontage([...A.map((k) => st.actors[k]), ...L.map((k) => st.links[k])]);
    for (let i = 0; i < list.length; i += 60) console.log('  lot', i / 60 + 1, JSON.stringify(await call('dismantleMany', list.slice(i, i + 60), true)));
    for (const k of A) delete st.actors[k];
    for (const k of L) delete st.links[k];
    st.lignesHautesDemontees = true; save();
  },

  // Montee du sud a deplacer (17/11/2026 : x 1 214,5 avec rampe de fin de ligne, puis x 1 213,05 « trop pres ») :
  // repartiteurs, relais, convoyeurs de tete, ascenseurs entre etages et, s'il y en a une, rampe de fin de ligne (dernier
  // troncon de la pile qui finit sur le premier repartiteur) ; reseau d'abord (ordreDemontage). Gardes : ascenseur
  // d'entree du q3, moniteur, piquage et pied, premiers troncons. Chaque piece doit porter ses etiquettes (nom perime au
  // rechargement sinon). Relancable : ne demonte que ce que l'etat liste.
  async demonteMonteeSud() {
    const pf = path.join(__dirname, 'pile-e126-circuits-state.json'), pile = JSON.parse(fs.readFileSync(pf, 'utf8'));
    const full = (a) => (a.startsWith('/') ? a : PREFIX + a);
    for (const r of RS) {
      const pre = 'r' + r + ' montee sud ', vieux = (k) => k.startsWith(pre) && !/^r\d montee sud (entree|moniteur|piquage|pied)/.test(k);
      const A = Object.keys(st.actors).filter(vieux), L = Object.keys(st.links).filter(vieux);
      const id = 'fer-r' + r + '-sud', segs = pile.lignes[id] || [], dernier = segs[segs.length - 1];
      const first = st.actors[pre + etage(0)];
      const rampe = dernier && first && (await call('connections', full(dernier))).some((c) => c.to && c.to.startsWith(full(first) + '.')) ? dernier : null;
      const pieces = [...A.map((k) => [st.actors[k], 'plan:module-fer-e126']), ...L.map((k) => [st.links[k], 'plan:module-fer-e126'])];
      if (rampe) pieces.push([full(rampe), 'circuit:' + id]);
      if (!pieces.length) { console.log('r' + r, ': rien a demonter'); continue; }
      for (const [a, t] of pieces) {
        const tags = (await call('tags', a)).tags || [];
        if (!tags.includes(t)) throw new Error(short(a) + ' : etiquette ' + t + ' absente (nom perime ?), rien demonte');
      }
      console.log('r' + r, ':', pieces.length, 'pieces (' + A.length + ' acteurs, ' + L.length + ' liaisons' + (rampe ? ', rampe ' + short(rampe) : '') + ')');
      if (DRY) continue;
      const list = ordreDemontage(pieces.map(([a]) => a));
      console.log('  ', JSON.stringify(await call('dismantleMany', list, true)));
      for (const k of A) delete st.actors[k];
      for (const k of L) delete st.links[k];
      save();
      if (rampe) { segs.pop(); fs.writeFileSync(pf, JSON.stringify(pile, null, 1) + '\n'); }
    }
  },

  // Passage a 6 etages (voir l'en-tete) : pieces des etages e7 et e8 lues dans la base de l'usine (suivi a jour), pas
  // dans l'etat (noms perimes au rechargement ; moities de tuyau coupees par une pompe, sans etiquettes) :
  //  - noeuds (pieces etiquetees plan:module-fer-e126) : raffineries, lignes d'eau et repartiteurs de minerai de e7 / e8 ;
  //    repartiteurs e7 / e8 des montees et leurs relais (sud : e6, nord : e7) ; relais de colonne et pompes au-dessus du
  //    nouveau haut des colonnes (sud : ligne d'eau de e5, 133 m ; nord : de e6, 165 m) ; poteaux de e7 / e8 ; poteaux
  //    d'eau de +192 m qui n'alimentent plus que des pieces retirees (ceux du sud, le 17/11) ;
  //  - reseau : ascenseurs, convoyeurs et tuyaux cites par les raccords d'un noeud, etiquetes ou non ; pieces que la base
  //    dit raccordees a un noeud sans que le noeud les cite (17/11 : 28 tuyaux d'avant la coupe par une pompe et 17
  //    convoyeurs, tous absents du jeu) relues en jeu, demontees si elles y sont raccordees a un noeud.
  // Les cables partent avec leurs poteaux et machines. Releve du 17/11 : 212 noeuds, 268 pieces de reseau (52
  // ascenseurs, 44 convoyeurs, 172 tuyaux). Ensuite : cles de e7 / e8 retirees de l'etat, zone relue.
  // Eau du montage a 8 etages, demontee pour la refaire (utilisateur, 17/11/2026 : « je prefere refaire toute l'eau, comme
  // ca on aura le bon script pour le prochain rang ») : extracteurs, relais des colonnes (21,8 m, pied compris), pompes,
  // poteaux d'eau, jonction ouest des lignes d'eau (k = -2) et tout tuyau accroche a l'une de ces pieces, d'apres leurs
  // propres raccords dans la base (moities de tuyau coupees par une pompe, sans etiquette, comprises) ; une piece qui cite
  // un noeud sans etre citee par lui est relue en jeu. Restent : les lignes d'eau des etages (jonctions k = 0 ... 10, tuyaux
  // entre elles, branches vers les raffineries). Les poteaux d'eau ne doivent porter que des cables de l'eau ou de
  // l'arrivee (poteau P1 de l'etage 1) : sinon, arret. --dry : comptes seulement.
  // Une passe (17/11/2026) : colonnes posees avec le tuyau en S partant du relais A (la premiere pompe y tombait sur la
  // partie inclinee). Demonte le tuyau du haut du relais A (lu en jeu : le jeu recolle le tuyau quand on retire une pompe,
  // la cle d'etat ne vaut plus) ; la phase colonnes pose ensuite le relais B, A > B et B > premiere ligne.
  async piedsColonnes() {
    const list = [];
    for (const r of RS) for (const cote of COTES) for (const k of KS) {
      const c = col(r, cote, k);
      if (st.actors[c + ' relais B'] || !st.actors[c + ' relais A']) continue;
      const h = (await call('connections', st.actors[c + ' relais A'])).find((x) => x.name === 'Connection1');
      if (h && h.connected && h.to) list.push(String(h.to).slice(0, String(h.to).lastIndexOf('.')));
      if (!DRY) delete st.links[c + ' A > 5'];
    }
    console.log(list.length, 'tuyaux en S a demonter');
    if (DRY) return;
    for (let i = 0; i < list.length; i += 60) console.log('  lot', i / 60 + 1, JSON.stringify(await call('dismantleMany', list.slice(i, i + 60), true)));
    save();
  },

  async demonteEau() {
    const db = new (require('node:sqlite').DatabaseSync)(path.join(__dirname, 'cache', 'usine.sqlite'), { readOnly: true });
    const owner = (c) => c.slice(0, c.lastIndexOf('.'));
    const near = (a, b, t) => Math.abs(a - b) <= (t || 30);
    const XO = { sud: XC('sud', -2), nord: XC('nord', -2) };
    const rows = db.prepare("select path, classe, x, y, z, etiquettes from piece where retire_t is null and etiquettes like '%plan:module-fer-e126%'").all();
    const noeuds = new Map();
    for (const p of rows) {
      const c = p.classe || '', k = Math.abs(p.y - RANGS[1]) < Math.abs(p.y - RANGS[2]) ? 1 : 2, dy = p.y - RANGS[k];
      const cote = dy > 0 ? 'sud' : 'nord', ady = Math.abs(dy);
      let raison = null;
      if (/WaterPump/.test(c)) raison = 'extracteur';
      else if (/PipelinePump/.test(c)) raison = 'pompe';
      else if (/PipelineJunction/.test(c)) {
        if (near(ady, Y_COL_8)) raison = 'relais de colonne';
        else if (near(ady, Y_LIGNE) && near(p.x, XO[cote])) raison = 'jonction ouest de ligne';
      } else if (/PowerPole/.test(c) && near(ady, Y_COL_8, 100)) raison = 'poteau d\'eau';
      if (raison) noeuds.set(p.path, raison);
    }
    const permis = new Set(Object.entries(st.actors).filter(([k]) => /^poteau r\d e1 P1$/.test(k)).map(([, v]) => v));
    const etrangers = [];
    for (const [p, raison] of noeuds) {
      if (raison !== 'poteau d\'eau') continue;
      for (const cb of db.prepare('select de, vers from cable where de like ? or vers like ?').all(p + '.%', p + '.%')) {
        const o = owner(cb.de) === p ? owner(cb.vers) : owner(cb.de);
        if (!noeuds.has(o) && !permis.has(o)) etrangers.push(short(p) + ' - ' + short(o));
      }
    }
    const NET = /ConveyorBelt|ConveyorLift|Pipeline(MK2)?(_NoIndicator)?_C_/;
    const reseau = new Set(), suspects = new Set();
    for (const p of noeuds.keys()) {
      const cites = db.prepare('select vers from raccord where piece = ? and vers is not null').all(p).map((v) => owner(v.vers)).filter((o) => NET.test(o));
      cites.forEach((o) => reseau.add(o));
      for (const v of db.prepare('select piece from raccord where vers like ?').all(p + '.%')) if (NET.test(v.piece) && !cites.includes(v.piece)) suspects.add(v.piece);
    }
    for (const p of reseau) suspects.delete(p);
    const parRaison = {};
    for (const v of noeuds.values()) parRaison[v] = (parRaison[v] || 0) + 1;
    const parClasse = {};
    for (const p of reseau) { const k = short(p).replace(/_C_\d+$/, ''); parClasse[k] = (parClasse[k] || 0) + 1; }
    console.log(noeuds.size, 'noeuds', JSON.stringify(parRaison));
    console.log(reseau.size, 'pieces de reseau', JSON.stringify(parClasse), ';', suspects.size, 'suspectes a relire en jeu');
    if (etrangers.length) console.log('POTEAUX D\'EAU CABLES A AUTRE CHOSE :', etrangers.join(', '));
    if (DRY) return;
    if (etrangers.length) throw new Error('poteaux d\'eau cables a autre chose que l\'eau : rien n\'est demonte');
    let absentes = 0;
    for (const p of suspects) {
      let cs;
      try { cs = await call('connections', p); } catch (e) { absentes++; continue; }
      if (cs.some((c) => c.connected && c.to && noeuds.has(owner(String(c.to))))) reseau.add(p);
      else console.log('suspecte gardee', short(p), '(raccordee ailleurs en jeu)');
    }
    console.log('suspectes absentes du jeu :', absentes);
    const list = ordreDemontage([...reseau, ...noeuds.keys()]);
    for (let i = 0; i < list.length; i += 60) console.log('  lot', i / 60 + 1, JSON.stringify(await call('dismantleMany', list.slice(i, i + 60), true)));
    // etat : colonnes (extracteurs, relais, tuyaux, piquages, pompes), poteaux d'eau et leurs cables, et toute cle d'une
    // piece demontee (jonction ouest des lignes et son tuyau)
    const parti = new Set(list.map(short));
    const vieux = (k) => /^r\d (sud|nord) colonne /.test(k) || /^poteau r\d eau /.test(k);
    for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(st[t])) if (vieux(k) || parti.has(short(v))) delete st[t][k];
    delete st.pompesZ;
    for (const k of Object.keys(st.wires)) if (/^eau > /.test(k) || k.split(' > ').some((x) => parti.has(x))) delete st.wires[k];
    save();
    console.log('etat nettoye ; relire la zone (base a jour, puis connecteurs libres en jeu)');
  },

  async demonteE7E8() {
    const db = new (require('node:sqlite').DatabaseSync)(path.join(__dirname, 'cache', 'usine.sqlite'), { readOnly: true });
    const HAUT = { sud: 13300, nord: 16500 }, Z_E7 = 19200, Z_E8 = 22400;
    const owner = (c) => c.slice(0, c.lastIndexOf('.'));
    const near = (a, b, t) => Math.abs(a - b) <= (t || 30);
    const rows = db.prepare("select path, classe, x, y, z, etiquettes from piece where retire_t is null and etiquettes like '%plan:module-fer-e126%'").all();
    const geo = (p) => { const k = Math.abs(p.y - RANGS[1]) < Math.abs(p.y - RANGS[2]) ? 1 : 2, dy = p.y - RANGS[k]; return { cote: dy > 0 ? 'sud' : 'nord', ady: Math.abs(dy) }; };
    const noeuds = new Map(), eau192 = [];
    for (const p of rows) {
      const c = p.classe || '', g = geo(p), e = p.z >= Z_E8 - 100 ? 'e8' : 'e7';
      let raison = null;
      if (/OilRefinery/.test(c)) { if (p.z >= Z_E7 - 100) raison = 'raffinerie ' + e; }
      else if (/PipelineJunction/.test(c)) {
        if (near(g.ady, Y_COL_8)) { if (p.z > HAUT[g.cote] + 50) raison = 'relais de colonne ' + g.cote; }
        else if (near(g.ady, Y_LIGNE) && p.z >= Z_E7 + ZF - 100) raison = 'ligne d\'eau ' + e;
      } else if (/PipelinePump/.test(c)) { if (p.z > HAUT[g.cote] + 50) raison = 'pompe ' + g.cote; }
      else if (/ConveyorAttachment(Splitter|Merger)/.test(c)) {
        if (p.z >= Z_E7 + 1100 - 50) raison = (/role:montee/.test(p.etiquettes) ? 'montee ' : 'minerai ') + e;
        else if (/Merger/.test(c) && g.cote === 'sud' && near(p.z, ETAGES[5] + 1100, 50) && /role:montee/.test(p.etiquettes)) raison = 'montee sud relais e6';
      } else if (/PowerPole/.test(c)) {
        if (near(g.ady, Y_POTEAUX) && p.z >= Z_E7 - 100) raison = 'poteau ' + e;
        else if (near(g.ady, Y_COL_8, 600) && near(p.z, Z_E7, 50)) eau192.push(p);
      }
      if (raison) noeuds.set(p.path, raison);
    }
    const cables = (p) => db.prepare('select de, vers from cable where de like ? or vers like ?').all(p + '.%', p + '.%');
    for (const p of eau192) {
      const vivants = cables(p.path).map((c) => (owner(c.de) === p.path ? owner(c.vers) : owner(c.de))).filter((a) => !noeuds.has(a) && !/PowerPole/.test(a));
      if (!vivants.length) noeuds.set(p.path, 'poteau d\'eau 192');
    }
    const NET = /ConveyorBelt|ConveyorLift|Pipeline(MK2)?(_NoIndicator)?_C_/;
    const reseau = new Set(), suspects = new Set();
    for (const p of noeuds.keys()) {
      const cites = db.prepare('select vers from raccord where piece = ? and vers is not null').all(p).map((v) => owner(v.vers)).filter((o) => NET.test(o));
      cites.forEach((o) => reseau.add(o));
      for (const v of db.prepare('select piece from raccord where vers like ?').all(p + '.%')) if (NET.test(v.piece) && !cites.includes(v.piece)) suspects.add(v.piece);
    }
    for (const p of reseau) suspects.delete(p);
    const parRaison = {};
    for (const v of noeuds.values()) parRaison[v] = (parRaison[v] || 0) + 1;
    console.log(noeuds.size, 'noeuds', JSON.stringify(parRaison));
    console.log(reseau.size, 'pieces de reseau ;', suspects.size, 'suspectes a relire en jeu');
    if (DRY) return;
    let absentes = 0;
    for (const p of suspects) {
      let cs;
      try { cs = await call('connections', p); } catch (e) { absentes++; continue; }
      if (cs.some((c) => c.connected && c.to && noeuds.has(owner(String(c.to))))) reseau.add(p);
      else console.log('suspecte gardee', short(p), '(raccordee ailleurs en jeu)');
    }
    console.log('suspectes absentes du jeu :', absentes);
    const list = ordreDemontage([...reseau, ...noeuds.keys()]);
    for (let i = 0; i < list.length; i += 60) console.log('  lot', i / 60 + 1, JSON.stringify(await call('dismantleMany', list.slice(i, i + 60), true)));
    // etat : cles de e7 / e8, des montees et du haut des colonnes, et toute cle d'une piece demontee
    const parti = new Set(list.map(short));
    const vieux = (k) => /^r\d e[78] /.test(k) || /^poteau r\d e[78] /.test(k) ||
      /^r\d montee sud (e7|relais e6|> e7|e5 > e7)/.test(k) || /^r\d montee nord (e8|relais e7|> e8|e6 > e8)/.test(k) ||
      /^r\d sud colonne -?\d+ (relais 165|133 > 165|> e7)$/.test(k) || /^r\d nord colonne -?\d+ (relais 197|165 > 197|> e8)$/.test(k);
    for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(st[t])) if (vieux(k) || parti.has(short(v))) delete st[t][k];
    for (const [k, z] of Object.entries(st.pompesZ || {})) if (z > HAUT[/ sud /.test(k) ? 'sud' : 'nord'] + 50) { delete st.pompesZ[k]; delete st.actors[k]; delete st.wires['eau > ' + k]; }
    for (const k of Object.keys(st.wires)) if (/ e[78] /.test(k) || k.split(/ > | - /).some((x) => parti.has(x))) delete st.wires[k];
    save();
    console.log('etat nettoye ; relire la zone (base a jour, puis connecteurs libres en jeu)');
  },

  // Montees (voir l'en-tete) : repartiteurs, relais, sorties vers les tetes, ascenseurs entre etages
  async montees() {
    etiquettes('circuit:fer-e126', 'role:minerai', 'role:montee');
    for (const m of MONTEES.filter((x) => RS.includes(x.r))) {
      const ys = yTete(m), fs_ = F.filter((f) => COTE(f) === m.cote), key = montee(m), Sp = [], Rl = [];
      for (const f of fs_) Sp.push(await build(key + ' ' + etage(f), REC.splitter, { x: XR[m.cote], y: ys, z: ETAGES[f] + 1100 }, -90, AIR));
      // --repartiteurs : repartiteurs seuls, pour juger de leur place (utilisateur, 17/11/2026 : « place juste les
      // splitters, je te dirais »)
      if (process.argv.includes('--repartiteurs')) continue;
      for (let i = 1; i < fs_.length; i++) Rl.push(await build(key + ' relais ' + etage(fs_[i] - 1), REC.merger, { x: XR[m.cote], y: ys, z: ETAGES[fs_[i] - 1] + 1100 }, 90, AIR));
      if (DRY) continue;
      // convoyeur de tete : 2 m au sud, 5 m au nord
      for (const [i, f] of fs_.entries()) await link2(key + ' > ' + etage(f), REC.belt, Sp[i], 'O', st.actors['r' + m.r + ' ' + etage(f) + ' minerai 10'], 'Input1');
      for (let i = 1; i < fs_.length; i++) {
        const t = key + ' ' + etage(fs_[i - 1]) + ' > ' + etage(fs_[i]);
        await link2(t + ' bas', REC.lift, Sp[i - 1], 'Output1', Rl[i - 1], 'Input1', { snapTolerance: 400 });
        await link2(t + ' haut', REC.lift, Rl[i - 1], 'Output1', Sp[i], 'Input1', { snapTolerance: 400 });
      }
    }
  },

  // Piquages sur la pile : repartiteur tourne vers le nord, a l'etage de la ligne, 4 m au sud de la tete de la montee ;
  // ascenseur entre sa sortie ouest et l'entree du premier repartiteur de la montee, pose depuis le bas (nord : du
  // piquage, qui monte vers 43 m ; sud : du repartiteur de 11 m vers le piquage plus haut). Pose depuis le haut, un
  // ascenseur monte quand meme et se raccordait a distance (garde de client.js).
  async piquages() {
    etiquettes('circuit:fer-e126', 'role:minerai', 'role:piquage');
    for (const m of MONTEES.filter((x) => RS.includes(x.r))) {
      const key = montee(m), first = st.actors[key + ' ' + etage(F.find((f) => COTE(f) === m.cote))];
      const P = await build(key + ' piquage', REC.splitter, { x: XP, y: yTete(m) + 400, z: zPiquage(m) }, -90, AIR);
      if (DRY) continue;
      if (!PIED_DIRECT(m.cote)) {
        // sud : convoyeur de 2 m de la sortie ouest du piquage a l'aplomb de l'ascenseur (fusionneur provisoire, entree a
        // l'est sur l'axe de l'ascenseur, demonte ensuite), puis ascenseur pose depuis l'entree du premier repartiteur
        // jusqu'au bout de ce convoyeur. L'ascenseur pose d'abord ne tournait pas son bras du haut vers le piquage
        // (bout libre au sud, a l'ouest ou au nord selon la molette, ou raccorde de lui-meme au piquage a 2 m).
        if (st.links[key + ' pied']) continue;
        const k = key + ' pied convoyeur';
        if (!st.links[k]) {
          const M = await build(k + ' relais provisoire', REC.merger, { x: XR[m.cote] - 100, y: yTete(m) + 400, z: zPiquage(m) }, 180, AIR);
          await link2(k, REC.belt, P, await libre(P, 'O'), M, 'Input1');
          await call('dismantle', M, true);
          delete st.actors[k + ' relais provisoire']; save();
          await new Promise((res) => setTimeout(res, 1500));
        }
        const b = st.links[k], bout = (await call('connections', b)).find((c) => !c.connected);
        // bras du bas au nord (entree du repartiteur), du haut a l'est (convoyeur) : rotations essayees tour a tour, le
        // garde face a face de client.js demonte les mauvaises
        for (const scroll of [90, -90, 180, 0]) {
          try { await link2(key + ' pied', REC.lift, first, 'Input1', b, bout.name, { snapTolerance: 400, endScroll: scroll }); break; } catch (e) {
            if (!/face a face/.test(e.message)) throw e;
            console.log((key + ' pied').padEnd(36), 'bras', scroll, ': pas face a face');
            await new Promise((res) => setTimeout(res, 1500));
          }
        }
        if (!st.links[key + ' pied']) throw new Error(key + ' pied : aucune rotation du bras ne raccorde face a face');
        continue;
      }
      if (st.links[key + ' pied']) continue;
      const ouest = await libre(P, 'O');
      const piquageEnBas = zPiquage(m) < ETAGES[F.find((f) => COTE(f) === m.cote)] + 1100;
      const [de, deNom, vers, versNom] = piquageEnBas ? [P, ouest, first, 'Input1'] : [first, 'Input1', P, ouest];
      // un bras vers le piquage (est), l'autre vers l'entree du repartiteur (nord) : quart de tour ; rotations essayees
      // tour a tour, le garde face a face de client.js demonte les mauvaises
      for (const scroll of [90, -90, 180, 0]) {
        try { await link2(key + ' pied', REC.lift, de, deNom, vers, versNom, { snapTolerance: 400, endScroll: scroll }); break; } catch (e) {
          if (!/face a face/.test(e.message)) throw e;
          console.log((key + ' pied').padEnd(36), 'bras', scroll, ': pas face a face');
          await new Promise((res) => setTimeout(res, 1500));
        }
      }
      if (!st.links[key + ' pied']) throw new Error(key + ' pied : aucune rotation du bras ne raccorde face a face');
    }
  },

  // Lignes de la pile du couloir : plan de pile-convoyeurs.js (layouts/pile-e126-circuits.json, pile du cuivre) mis a jour
  // (colonnes -2 700, -2 728, -2 756 ; lignes du fer aux etages 2 a 5, du tampon au piquage) ; sortie haute du q3 :
  // ascenseur jusqu'a 17 m (bout libre au nord) d'abord. Pose : node pile-convoyeurs.js layouts/pile-e126-circuits.json
  // colonnes | convoyeurs | verifie, puis phase moniteurs.
  async pile() {
    etiquettes('circuit:fer-e126', 'role:minerai', 'role:pile');
    const f = path.join(__dirname, 'layouts', 'pile-e126-circuits.json'), plan = JSON.parse(fs.readFileSync(f, 'utf8'));
    plan.colonnes = [-270000, -272800, -275600].map((y) => ({ x: XP, y, base: 800 }));
    plan.lignes = plan.lignes.filter((l) => !/^fer-/.test(l.id));
    for (const m of MONTEES.filter((x) => !x.couloirEo)) {   // rang 3 : lignes posees par couloir-eo.js
      const [q, sortie] = m.de.split('.');
      let de = short(TAMPON[q]) + '.' + sortie;
      if (m.ascenseur) {
        const a = DRY ? null : await ascenseurBas(montee(m) + ' entree', TAMPON[q], sortie, zPile(m.niveau), DIRV.N);
        // bout du haut : libre avant la pose de la ligne, raccorde a son premier troncon ensuite
        if (a) de = short(a) + '.' + ((await call('connections', a)).find((c) => !c.connected) || { name: 'ConveyorAny1' }).name;
      }
      // sortie basse du q3 (utilisateur, 17/11/2026, « celle la va pas » : entree a la colonne de -2 728, elle montait en
      // diagonale le long de la pile, a travers les autres lignes) : convoyeur au ras de l'eau jusqu'a la bande ouest du
      // couloir (fusionneur provisoire, demonte), ascenseur jusqu'a son etage, convoyeur jusqu'a la premiere colonne
      if (m.bout && !DRY) {
        const k = montee(m) + ' entree';
        if (!st.links[k + ' convoyeur']) {
          const z0 = Math.round((await call('connections', TAMPON[q])).find((x) => x.name === sortie).location.z);
          const M = await build(k + ' relais provisoire', REC.merger, { x: m.bout.x, y: m.bout.y, z: z0 }, m.bout.yaw, AIR);
          await link2(k + ' convoyeur', REC.belt, TAMPON[q], sortie, M, 'Input1');
          await call('dismantle', M, true);
          delete st.actors[k + ' relais provisoire']; save();
          await new Promise((res) => setTimeout(res, 1500));
        }
        const b = st.links[k + ' convoyeur'];
        const a = st.links[k] || await ascenseurBas(k, b, (await call('connections', b)).find((c) => !c.connected).name, zPile(m.niveau), DIRV.N);
        de = short(a) + '.' + ((await call('connections', a)).find((c) => !c.connected) || { name: 'ConveyorAny1' }).name;
      }
      // arrivee : le piquage ; a defaut (montee du sud pas encore refaite), le premier repartiteur de la montee
      const arrivee = st.actors[montee(m) + ' piquage'] || st.actors[montee(m) + ' ' + etage(F.find((f) => COTE(f) === m.cote))];
      plan.lignes.push({ id: 'fer-r' + m.r + '-' + m.cote, etage: m.niveau, de, entree: m.entree, sortie: m.sortie, a: short(arrivee || 'arrivee') + '.Input1' });
    }
    plan.note = 'Pile du couloir de N266 E126 (x 1 217, pied a 8 m) : minerai de cuivre a l\'etage 1 (module-circuits-e126.js, phase tronc), fer aux etages 2 a 5 (module-fer-e126.js, phase pile).';
    if (!DRY) fs.writeFileSync(f, JSON.stringify(plan, null, 1) + '\n');
    console.log(DRY ? 'plan (essai) :' : 'plan ecrit : ' + f, JSON.stringify(plan.lignes, null, 1));
  },

  // Moniteur sur le premier convoyeur de chaque ligne du fer, au pied du couloir (pile-e126-circuits-state.json)
  async moniteurs() {
    const ps = JSON.parse(fs.readFileSync(path.join(__dirname, 'pile-e126-circuits-state.json'), 'utf8'));
    for (const m of MONTEES.filter((x) => !x.couloirEo)) {   // rang 3 : ses lignes viennent de couloir-eo.js
      const id = 'fer-r' + m.r + '-' + m.cote, key = montee(m) + ' moniteur';
      const b = m.bout ? st.links[montee(m) + ' entree convoyeur'] : (ps.lignes[id] || [])[0];   // entree par le bas : convoyeur au ras de l'eau
      if (st.actors[key] || !b) { if (!b) console.log(key.padEnd(36), 'ligne non posee'); continue; }
      const pts = await beltPoints(b);
      let p = null;
      for (const d of [300, 500, 800, 1200, 1600]) {
        const q = pointA(pts, d), t = await call('buildAim', REC.monitor, { x: q.x, y: q.y, z: q.z + 800 }, q, { onActor: b, dryRun: true });
        if (!(t.blocking && t.blocking.filter((x) => x !== SOFT).length)) { p = q; break; }
      }
      if (!p) { console.log(key.padEnd(36), 'aucun point accepte'); continue; }
      if (DRY) { console.log(key.padEnd(36), 'valide (essai)'); continue; }
      etiquettes('circuit:fer-e126', 'role:moniteur', 'ligne:' + id);
      const r = await call('buildAim', REC.monitor, { x: p.x, y: p.y, z: p.z + 800 }, p, { onActor: b, ignore: [SOFT] });
      report(key, r);
      st.actors[key] = r.actor; save();
    }
  },
  async courant() {
    etiquettes('circuit:fer-e126', 'role:courant');
    const p = (n) => st.actors['poteau ' + n];
    for (const r of RS) {
      for (const f of F) for (const [i, [, , x]] of POTEAUX_E.entries()) await build('poteau r' + r + ' ' + etage(f) + ' P' + i, REC.pole, { x, y: RANGS[r] - Y_POTEAUX, z: ETAGES[f] }, 0, AIR);
      for (const cote of ['sud', 'nord']) for (const [i, x] of X_EAU.entries()) for (const z of Z_EAU) await build('poteau r' + r + ' eau ' + cote + ' ' + i + ' ' + z / 100, REC.pole, { x, y: RANGS[r] + Y_COL * S[cote], z }, 0, AIR);
    }
    if (DRY) return;
    const circ = JSON.parse(fs.readFileSync(path.join(__dirname, 'module-circuits-e126-state.json'), 'utf8')).actors;
    const ARRIVEE = { 1: circ['poteau couloir B'], 2: circ['poteau couloir C'], 3: circ['poteau couloir D'] };
    const plan = [];
    for (const r of RS) {
      const e = (f, i) => 'r' + r + ' ' + etage(f) + ' P' + i;
      plan.push([ARRIVEE[r], p(e(0, 1)), 'arrivee r' + r]);
      for (const f of F) {
        plan.push([p(e(f, 0)), p(e(f, 1))]);
        if (f) plan.push([p(e(f - 1, 1)), p(e(f, 1))]);
        POTEAUX_E.forEach(([k0, k1], i) => { for (let k = k0; k <= k1; k++) plan.push([p(e(f, i)), st.actors[raf(r, f, k)], raf(r, f, k)]); });
      }
      // eau : chaine par plan (0 -> +64 -> +128 m, ouest -> est), arrivee au poteau de l'etage 1 le plus proche ;
      // extracteurs et pompes au poteau de leur plan le plus proche qui a une place
      for (const cote of ['sud', 'nord']) {
        const w = (i, z) => p('r' + r + ' eau ' + cote + ' ' + i + ' ' + z / 100);
        plan.push([p(e(0, 1)), w(1, 0)], [w(0, 0), w(1, 0)]);
        for (const i of [0, 1]) for (let j = 1; j < Z_EAU.length; j++) plan.push([w(i, Z_EAU[j - 1]), w(i, Z_EAU[j])]);
      }
    }
    for (const [a, b, k] of plan) {
      const wk = short(a) + ' > ' + (k || short(b));
      if (st.wires[wk] || !a || !b) continue;
      const res = await call('wire', a, b, {});
      report('cable ' + wk, res);
      if (res.built) { st.wires[wk] = res.actor || true; save(); }
    }
    // extracteurs et pompes : poteau d'eau de leur cote, le plus proche (en 3D) qui a une place
    for (const r of RS) for (const cote of ['sud', 'nord']) {
      const poles = Object.keys(st.actors).filter((k) => k.startsWith('poteau r' + r + ' eau ' + cote + ' '));
      const pos = {};
      for (const k of poles) pos[k] = (await call('pose', st.actors[k])).location;
      for (const [k, a] of Object.entries(st.actors).filter(([k]) => k.startsWith('r' + r + ' ' + cote + ' colonne ') && / (extracteur|pompe \d+)$/.test(k))) {
        if (st.wires['eau > ' + k]) continue;
        const at = (await call('pose', a)).location;
        const tri = poles.slice().sort((u, v) => Math.hypot(pos[u].x - at.x, pos[u].y - at.y, pos[u].z - at.z) - Math.hypot(pos[v].x - at.x, pos[v].y - at.y, pos[v].z - at.z));
        let ok = false;
        for (const pk of tri) {
          const pw = await call('power', st.actors[pk]);
          if (pw.wires >= pw.maxWires) continue;
          const res = await call('wire', st.actors[pk], a, {});
          if (res.built) { st.wires['eau > ' + k] = res.actor || true; save(); ok = true; console.log(('cable eau > ' + k).padEnd(36), pk); break; }
        }
        if (!ok) throw new Error(k + ' : aucun poteau d\'eau libre');
      }
    }
  },

  // eau dans les raffineries de chaque etage, extracteurs
  async verifie() {
    for (const r of RS) {
      for (const f of F) {
        let eau = 0, n = 0, prod = 0;
        for (const k of K) {
          const a = st.actors[raf(r, f, k)]; if (!a) continue;
          const d = await call('dump', a, 1, 2, ['mInputInventory']);
          const inv = await call('dump', d.mInputInventory, 4, 20, ['mInventoryStacks']);
          eau += (inv.mInventoryStacks || []).filter((s) => /Water/.test(String(s.Item && s.Item.ItemClass))).reduce((t, s) => t + s.NumItems, 0);
          prod += (await call('machine', a)).productivity || 0; n++;
        }
        console.log('rang', r, etage(f), '(' + COTE(f) + ')', n, 'raffineries, eau', Math.round(eau / 1000), 'm3, productivite moyenne', Math.round(100 * prod / Math.max(1, n)), '%');
      }
    }
  },
};

(async () => {
  const phase = process.argv[2];
  if (!PHASES[phase]) throw new Error('phases : ' + Object.keys(PHASES).join(' | '));
  await PHASES[phase]();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
