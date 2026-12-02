// Tour de carburant pour fusees au bord du lac du sud-est (lac 367, FGWaterVolume52_2, surface -93,55 m), 365 m a l'est-
// nord-est du point du plan juge-up-ns1 (S229 E125) : les 5 modules du plan (5 x 500 m3/min) en une seule tour.
// Construite le 21/11/2026 en 5 demi-modules a partir du ras de l'eau ; refaite le 22/11/2026 (utilisateur : « la regle :
// pour les constructions au dessus de point d'eau, on laisse toujours un niveau pour les extracteurs d'eau », « pour la
// tour carburant on refait les niveaux machines 5 -> 3, et on remonte tout le reste », « et on place les extracteurs sous
// la tour ») :
//  - etages 1 et 2 : chacun un module compact complet de la mer du nord (1 000 m3/min, carburant-fusee.js), le meme que la
//    pile du nord-est (fusee-ne.js) ; etage 3 : un demi-module (500 m3/min, montage de la tour du 21/11 : moitie est du
//    module compact, B1 refaite, R au-dessus des D). Bord est XE et bord sud YS inchanges : les tetes est (petrole, soufre,
//    charbon, azote) gardent leur x et leur y, seule leur hauteur change ; tete d'acide nitrique a l'ouest.
//  - hauteurs : melangeurs de l'etage 1 a 17 m au-dessus de l'eau (sommet d'un extracteur ~15 m), pas de 49 m ; le niveau
//    de l'eau reste aux extracteurs.
//  - eau : 5 extracteurs a 250 % SOUS la tour (2 par etage complet, 1 pour le demi-etage), au pas de 20 m sous la bande
//    sud, sortie au sud ; une colonne verticale par extracteur (jonctions debout, pompes Mk2) jusqu'a une jonction de la
//    ligne d'eau des D de son etage.
//  - generateurs : les 5 etages de 48 du 21/11 restent (32 m d'un etage a l'autre, a partir de 151,75 m) ; 5 colonnes de
//    carburant a l'est : etage 1 est -> g1, etage 1 ouest -> g2, etage 2 est -> g3, etage 2 ouest -> g4, etage 3 -> g5
//    (les colonnes des etages bas les plus a l'est, comme avant).
//  - extrants : colonne du charbon compacte a l'ouest (x 146 000, celle des modules complets ; le demi-etage y arrive par un
//    relais dans sa moitie ouest libre), colonne du caoutchouc a l'est (x 165 000, celle du 21/11 ; les etages complets y
//    arrivent par deux relais au nord des D) ; au pied : repartiteur intelligent, export libre, trop-plein au broyeur.
//  - courant : poteaux Mk3 en l'air, chaines verticales S (sud, x 160 000) et F (nord-est) ; arrivee par les poteaux du
//    21/11 (gardes) ; un poteau au-dessus des extracteurs ; relais F entre l'etage 3 et les generateurs.
// Tetes d'entree libres a chaque etage, raccordees ensuite par fusee-intrants.js.
// usage : node fusee-tour.js <phase> [--etages=1,2] [--dry]      (tout --dry : toutes les phases a blanc, puis le controle)
//   demontage : inventaire de l'ancienne tour (pieces relevees en jeu dans son volume, moities hautes des tuyaux coupes
//               par les pompes comprises) et de l'atelier d'acide, ecrit bulle-tour-367.json (a surligner puis demolir
//               par bulle.js) ; purge : retire de l'etat les pieces demolies (apres bulle.js demolir).
// Etat : fusee-tour-state.json (generateurs, collecteurs et poteaux d'arrivee du 21/11 gardes), plan releve a blanc :
// fusee-tour-plan-state.json (non versionnes).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const WATER_VOLUME = PREFIX + 'FGWaterVolume52_2';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const TAG = 'module:carburant-tour';
const REC = {
  refinery: 'Recipe_OilRefinery_C', blender: 'Recipe_Blender_C', generator: 'Recipe_GeneratorFuel_C',
  pipe: 'Recipe_PipelineMK2_C', junction: 'Recipe_PipelineJunction_Cross_C', pump1: 'Recipe_PipelinePump_C',
  pump2: 'Recipe_PipelinePumpMk2_C', extractor: 'Recipe_WaterPump_C', pole: 'Recipe_PowerPoleMk3_C',
  splitter: 'Recipe_ConveyorAttachmentSplitter_C', smart: 'Recipe_ConveyorAttachmentSplitterSmart_C', merger: 'Recipe_ConveyorAttachmentMerger_C',
  belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', sink: 'Recipe_ResourceSink_C',
  P: 'Recipe_Alternate_HeavyOilResidue_C', F: 'Recipe_Alternate_HeavyOilResidue_C', C: 'Recipe_PetroleumCoke_C',
  R: 'Recipe_ResidualRubber_C', D: 'Recipe_Alternate_DilutedFuel_C', T: 'Recipe_Alternate_TurboBlendFuel_C',
  K: 'Recipe_RocketFuel_C', N: 'Recipe_Alternate_RocketFuel_Nitro_C',
};

// --- Site : bord est XE et bord sud YS de la tour (coordonnees du module 1 decalees : dx), surface du lac ZW -----------
// Lac 367 : releve accepte par le jeu de x 154 000 a 164 000 et y 205 000 a 229 000 (releve-extracteurs, 21/11/2026)
const XE = 164000, YS = 227000, ZW = -9355;
const dx = (v) => XE - 74000 + v;
const range = (n) => [...Array(n).keys()];
const PAS = 4900, Z_BASE = ZW + 1700;                      // melangeurs de l'etage 1 a 17 m au-dessus de l'eau

// Modeles d'etage. complet : module compact (fusee-ne.js) ; demi : moitie est, B1 refaite (fusee-tour.js du 21/11)
const XH = (k) => dx(73400 - 1200 * k), XT = (k) => dx(73000 - 1900 * k), X3 = XT;
const MOD = {
  complet: {
    KH: range(16), TH: (k) => (k < 4 ? (k % 2 === 0 ? 'P' : 'C') : 'F'),
    KR: range(7), XR: (k) => dx(55600 + 1400 * k), KD: range(4), XD: (j) => dx(65900 + 1900 * j),
    KT: range(10), K3: range(9), T3: (k) => (k < 2 ? 'N' : 'K'),
    XRES: dx(54750), XRESINE: dx(54500), X_RELAIS_RB1: [dx(56900), dx(58900), dx(62900)], X_RELAIS_EAU: [dx(57900), dx(61900)],
    // module compact : K 7 x 100 + N 2 x 150 ; turbo 420 = 10 T a 93,3 % ; carburant 340 = 4 D a 85 % ; coke 210 = 2 C a
    // 87,5 % ; residu 450 = 12 F a 93,75 % ; resine 260 = 7 R a 92,9 %
    CLOCK: { P: 0.875, C: 0.875, F: 0.9375, R: 6.5 / 7, D: 0.85, T: 420 / 450, K: 1, N: 1 },
  },
  demi: {
    KH: range(8), TH: (k) => (k === 0 ? 'P' : k === 1 ? 'C' : 'F'),
    KR: range(4), XR: (k) => dx(68600 + 1400 * k), KD: [0, 1], XD: (j) => dx(69700 + 1900 * j),
    KT: range(5), K3: range(5), T3: (k) => (k === 0 ? 'N' : 'K'),
    XRES: dx(64350), XRESINE: dx(64100), X_RELAIS_RB1: [dx(66900)], X_RELAIS_EAU: [],
    X_CARB: dx(69800), X_TURBO: dx(68650),
    // demi-module : K 4 x 87,5 % x 100 + N 150 ; turbo 210 = 5 T ; carburant 170 = 2 D ; coke 105 = 1 C ; residu 225 =
    // 6 F ; resine 130 = 4 R a 81,25 %
    CLOCK: { P: 0.875, C: 0.875, F: 0.9375, R: 0.8125, D: 0.85, T: 420 / 450, K: 0.875, N: 1 },
  },
};
{
  const M = MOD.complet;
  M.X_CARB = Math.max(...M.KT.map((k) => XT(k) + 600).filter((x) => x <= M.XD(0) + 600 - 300));
  M.X_TURBO = Math.round((XT(M.KT.length - 2) + 600 + X3(M.K3.length - 2) + 200) / 2);
}
for (const M of Object.values(MOD)) M.X_COLONNE = M.XR(0) - 200;   // colonne d'eau vers la ligne des R

const TYPES = ['complet', 'complet', 'demi'];
const N = TYPES.length;
const NIV = TYPES.map((t, k) => {
  const Z1 = Z_BASE + PAS * k, Z0 = Z1 + 1700;
  return { k, nom: 'e' + (k + 1), t, M: MOD[t], Z1, Z0, ZB: Z1 + 100, ZF: Z1 + 500, ZF2: Z1 + 900, ZS2: Z1 + 1300, ZB0: Z0 + 100, ZF0: Z0 + 500, ZRES: Z1 + 1100 };
});
// generateurs du 21/11 (gardes) : le premier etage 32 m au-dessus des raffineries du 5e demi-etage d'alors (melangeurs a
// 30 cm au-dessus de l'eau, pas de 49 m)
const NG = 5;
const ZG0 = ZW + 30 + 4 * PAS + 1700 + 3200;
const ZG = range(NG).map((j) => ZG0 + 3200 * j);

// Rangees (du sud au nord), comme le module compact
const YB1 = YS - 3500, YB1S = YB1 + 2600, YB1N = YB1 - 3000, YRS = YB1 + 1400, YRN = YB1 - 1400;
const YB2 = YS - 8300, YB2S = YB2 + 1200, YB2N = YB2 - 1240;
const YH = YB2, YHS = YH + 1400, YHN = YH - 1400;
const YB3 = YS - 11300, YB3S = YB3 + 1200, YB3N = YB3 - 1240;
const Y_CARB_EST = Math.round((YB2S + YB3S) / 2), YRES_V = YHN + 700;
// Coke des T et charbon des N (+13 m) : 2 m au sud des lignes du module compact, ascenseurs face a face (garde faceAFace
// de client.js)
const Y_COKE = YB2S + 200, Y_CHARBON = YB3S + 200;
const ASC_FACE = { snapTolerance: 400, endScroll: 180 };
const YAWH = { P: 0, F: 0, C: 180 };
const XEST = dx(74400), XCOKE_V = dx(74200);
const X_RELAIS_OUEST = [dx(69300), dx(72500)];               // relais du troncon ouest d'un etage complet (+9 m)
// Colonnes de carburant (a l'est, YB3N) : x du montant de l'etage de generateurs g (collecteurs du 21/11)
const XGC = (g) => dx(76600 - 500 * g);
const COLONNES = NIV.flatMap((L) => (L.t === 'complet'
  ? [{ L, t: 'est', g: 2 * L.k, z0: L.ZF }, { L, t: 'ouest', g: 2 * L.k + 1, z0: L.ZF2 }]
  : [{ L, t: '', g: 2 * L.k, z0: L.ZF }])).map((C) => Object.assign(C, { x: XGC(C.g), nom: 'fusee ' + C.L.nom + (C.t ? ' ' + C.t : ''), pied: C.L.nom + ' fusee ' + (C.t ? C.t + ' ' : '') + XGC(C.g) }));
if (COLONNES.length !== NG) throw new Error('colonnes de carburant : ' + COLONNES.length + ' pour ' + NG + ' etages de generateurs');
const colonne = (L, t) => COLONNES.find((C) => C.L === L && C.t === t);
// Eau : extracteurs sous la bande sud de la tour, au pas de 20 m, sortie au sud (cap 180), relais A debout 2,2 m au sud de
// la sortie, colonne droite en (XX, Y_COLE) jusqu'au cote sud d'une jonction de la ligne d'eau des D de l'etage
// (sortie d'un extracteur : 4,6 m devant le centre, 2,4 m au-dessus, releve en jeu le 22/11). x 151 000 .. 159 000 : plus a
// l'est (x 161 000 .. 165 000, y 223 000 .. 227 000), haut-fond (FGCDResourceIsTooShallow, essai du 22/11 et releve)
const XX = range(5).map((i) => dx(61000 + 2000 * i));
const EAU = [[XX[0], XX[1]], [XX[2], XX[3]], [XX[4]]];       // entrees de la ligne d'eau de chaque etage
const Y_COLE = YS - 300, Y_EXT = Y_COLE - 780, Z_A = ZW + 240;
const etageEau = (i) => NIV.find((L) => EAU[L.k].includes(XX[i]));
// Extrants : une colonne par produit, fusionneurs empiles (48 m entre deux au plus, 1 m plus bas a chaque etage), caps
// alternes ; la ligne de l'etage entre par le cote. Au pied : repartiteur intelligent, export libre et trop-plein au broyeur
const COLONNES_EXTRANTS = {
  compacte: { x: dx(56000), y: YB3N, z: (L) => L.ZB - 100 * L.k, cap: (k) => (k % 2 === 0 ? -90 : 90), cote: 'E',
    de: (L) => (L.t === 'complet' ? [L.nom + ' compacte ' + (L.M.K3.length - 1), 'Output1'] : [L.nom + ' compacte relais', 'Output1']) },
  caoutchouc: { x: dx(75000), y: YRN, z: (L) => L.ZB0 - 100 * L.k, cap: (k) => (k % 2 === 0 ? 90 : -90), cote: 'W',
    de: (L) => (L.t === 'complet' ? [L.nom + ' caoutchouc relais 2', 'Output1'] : [L.nom + ' caoutchouc ' + (L.M.KR.length - 1), 'Output1']) },
};
const X_COMPACTE_RELAIS = dx(61000), X_CAOUTCHOUC_RELAIS = [dx(67800), dx(71400)];
// Generateurs (module compact) : paires de rangees N / S a +-13 m du collecteur, 8 colonnes a 24 m
const YM = [YS - 2400, YS - 7200, YS - 12000], YRELAIS_G = [YS - 4800, YS - 9600];
const KG = range(8), XG = (c) => dx(72800 - 2400 * c);
const XQ = [71600, 66800, 62000, 57200].map(dx);
// Jonctions debout (roulis -90) : axe nord-sud (cap -90) 0 sud, 1 nord, 2 haut, 3 bas ; est-ouest (cap 0) 0 ouest,
// 1 est, 2 haut, 3 bas. Jonction a plat (cap 0) : 0 ouest, 1 est, 2 sud, 3 nord.
const DEBOUT = { NS: { S: 'Connection0', N: 'Connection1', H: 'Connection2', B: 'Connection3' }, EO: { O: 'Connection0', E: 'Connection1', H: 'Connection2', B: 'Connection3' } };
// Repartiteurs / fusionneurs : cap 0 -> 2 sud, 3 nord ; cap 180 -> 2 nord, 3 sud ; cap 90 -> 2 ouest, 3 est ; cap -90 -> 2 est, 3 ouest
const SIDE = { 0: { S: 2, N: 3 }, 180: { N: 2, S: 3 }, 90: { W: 2, E: 3 }, '-90': { E: 2, W: 3 } };
const side = (yaw, s) => SIDE[yaw][s];
// Courant : chaines S (sud, entre les colonnes d'eau des extracteurs 2 et 3) et F (nord-est)
const X_S = dx(70000), Y_S = YS - 300, X_F = dx(76000), Y_F = YB3N + 1200;
const ZONE = { x0: dx(52000), y0: YS - 16000, x1: dx(80000), y1: YS + 3500 };

// --- Etat --------------------------------------------------------------------------------------------------------
const FILE = path.join(__dirname, 'fusee-tour-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
// Pieces du 21/11 gardees : generateurs, collecteurs, montants, poteaux des generateurs et de l'arrivee. Le reste de
// l'ancien etat (tour en 5 demi-etages) est a demonter (phase demontage) ; tant qu'il est dans l'etat, la pose reelle est
// refusee, et a blanc il est ignore (memes cles que la nouvelle tour).
const GARDE_ACTEUR = /^(g\d (G|collecteur|montant) |poteau (g\d|arrivee) )/;
const GARDE_LIEN = /^g\d (collecteur|montant) /;
const anciens = () => ({
  actors: Object.keys(st.actors).filter((k) => !GARDE_ACTEUR.test(k) && st.migrations?.v3 !== true),
  links: Object.keys(st.links).filter((k) => !GARDE_LIEN.test(k) && st.migrations?.v3 !== true),
});
if (!(st.migrations && st.migrations.v3)) {
  const old = anciens();
  if (old.actors.length + old.links.length && DRY) {
    for (const k of old.actors) delete st.actors[k];
    for (const k of old.links) delete st.links[k];
    const gardes = new Set(Object.values(st.actors).map(short));
    for (const k of Object.keys(st.wires)) { const [a, b] = k.split(' > '); if (!GARDE_ACTEUR.test('poteau ' + a + ' ') || !gardes.has(b)) delete st.wires[k]; }
  }
}
// A blanc, le jeu ne valide chaque piece que contre l'existant : le plan est releve pour le controle (chevauchements
// entre pieces neuves, longueurs et pentes des liaisons) ; une piece planifiee est designee par 'PLAN:<cle>'
const PLAN = {}, PLAN_LINKS = [], PLAN_WIRES = [];
const PLAN_FILE = path.join(__dirname, 'fusee-tour-plan-state.json');
const planRef = (k) => 'PLAN:' + k;
const isPlan = (p) => typeof p === 'string' && p.startsWith('PLAN:');
const A = (k) => st.actors[k] || (DRY && PLAN[k] ? planRef(k) : undefined);
const exigeV3 = () => { if (!DRY && !(st.migrations && st.migrations.v3)) throw new Error('ancienne tour encore dans l\'etat : demontage, bulle.js demolir, puis purge'); };

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(44), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  if (DRY && PLAN[key]) return planRef(key);
  exigeV3();
  const r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, AIR, opts || {}));
  report(key, r);
  if (DRY) { PLAN[key] = { recipe, at, yaw, roll: opts && opts.roll, blocking: r.blocking || [] }; return planRef(key); }
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function link(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(44), 'saute (bout absent)'); return null; }
  if (DRY && (isPlan(from) || isPlan(to))) { PLAN_LINKS.push({ key, recipe, from, fromName, to, toName }); return null; }
  exigeV3();
  const r = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {}));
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
// Jonction debout (axe 'NS' ou 'EO') ; une fois posee, ses connecteurs sont compares a DEBOUT
async function debout(key, at, axe) {
  if (st.actors[key]) return st.actors[key];
  const a = await build(key, REC.junction, at, axe === 'NS' ? -90 : 0, { roll: -90 });
  if (DRY || !a) return a;
  const cs = await call('connections', a), dir = (n) => cs.find((c) => c.name === n).normal;
  const attendu = axe === 'NS' ? { S: { y: 1 }, N: { y: -1 }, H: { z: 1 }, B: { z: -1 } } : { O: { x: -1 }, E: { x: 1 }, H: { z: 1 }, B: { z: -1 } };
  for (const [k, v] of Object.entries(attendu)) {
    const n = dir(DEBOUT[axe][k]), [c, s] = Object.entries(v)[0];
    if (Math.abs(n[c] - s) > 0.1) throw new Error(key + ' : ' + DEBOUT[axe][k] + ' tourne vers ' + JSON.stringify(n) + ', attendu ' + k);
  }
  return a;
}
// Pompe sur la partie verticale d'un tuyau (le jeu la refuse a plat), au point accepte le plus haut entre zmin et zmax
// (le plus bas si basse) ; null si aucun
async function pompeHaut(key, recipe, pipe, zmin, zmax, basse) {
  // points tous les 25 cm au plus (au pas de 5 % d'un tuyau de 44 m, un seul point tombait dans la fenetre de 3 m de la
  // premiere pompe d'une colonne, 22/11/2026)
  const w = await pipePoints(pipe), cand = [];
  for (let i = 0; i < w.length - 1; i++) {
    const n = Math.max(20, Math.ceil(Math.hypot(w[i + 1].x - w[i].x, w[i + 1].y - w[i].y, w[i + 1].z - w[i].z) / 25));
    for (let j = 1; j < n; j++) { const t = j / n; cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t }); }
  }
  cand.sort((a, b) => (basse ? a.z - b.z : b.z - a.z));
  for (const p of cand.filter((q) => q.z >= zmin && q.z <= zmax)) {
    const aim = [{ x: p.x, y: p.y + 300, z: p.z + 300 }, p];
    const t = await call('buildAim', recipe, aim[0], aim[1], { dryRun: true, onActor: pipe });
    if (t.blocking && t.blocking.length) continue;
    const r = await call('buildAim', recipe, aim[0], aim[1], { onActor: pipe });
    console.log(key.padEnd(44), 'a', (p.z / 100).toFixed(1), 'm');
    report(key, r);
    if (r.built) { st.actors[key] = r.actor; st.pompesZ = st.pompesZ || {}; st.pompesZ[key] = p.z; save(); }
    return p.z;
  }
  return null;
}
// Tuyaux d'une colonne droite en (x, y), relus en jeu (une pompe coupe son tuyau : la moitie haute est un nouvel acteur)
async function tuyauxEn(x, y, z) {
  const out = [];
  for (const it of (await call('scan', 'Build_PipelineMK2_C', { x, y, z }, 6000, 60, {})).items) {
    let w;
    try { w = await pipePoints(it.path); } catch (e) { continue; }  // tuyau que la pompe precedente vient de couper (detruit)
    if (w.every((p) => Math.abs(p.x - x) < 150 && Math.abs(p.y - y) < 150)) out.push({ pipe: it.path, z0: Math.min(...w.map((p) => p.z)), z1: Math.max(...w.map((p) => p.z)) });
  }
  return out;
}
// Pompes Mk2 en relais le long d'une colonne droite : la premiere au plus bas sous la poussee du depart (porteeDepart :
// une machine ou un extracteur pousse ~10 m), les suivantes au point accepte le plus haut sous la portee de la precedente
// (+50 m, marge 5 m)
async function pompesColonne(nom, xy, zDepart, porteeDepart, zHaut) {
  let portee = porteeDepart, bas = zDepart, n = 0;
  while (portee < zHaut + 300) {
    n++;
    const key = nom + ' pompe ' + n;
    if (st.actors[key]) { bas = st.pompesZ[key]; portee = bas + 5000; continue; }
    const zmax = portee - 500;
    let z = null;
    for (const t of (await tuyauxEn(xy.x, xy.y, (bas + zmax) / 2)).filter((u) => u.z0 <= zmax && u.z1 > bas + 200).sort((u, v) => (n === 1 ? u.z0 - v.z0 : v.z0 - u.z0))) {
      z = await pompeHaut(key, REC.pump2, t.pipe, bas + 200, zmax, n === 1);
      if (z !== null) break;
    }
    if (z === null) throw new Error(key + ' : aucun point accepte sous ' + zmax / 100 + ' m');
    bas = z; portee = z + 5000;
  }
  console.log((nom + ' :').padEnd(44), n, 'pompes Mk2, portee', portee / 100, 'm pour', zHaut / 100, 'm');
}
// Ligne de jonctions a (y, z), chainee d'est en ouest (Connection0 ouest -> Connection1 est de la voisine)
async function junctionLine(prefix, xs, y, z) {
  const sorted = [...new Set(xs)].sort((a, b) => b - a);
  for (const x of sorted) await build(prefix + ' ' + x, REC.junction, { x, y, z }, 0);
  for (let i = 1; i < sorted.length; i++) await link(prefix + ' ' + sorted[i - 1] + ' > ' + sorted[i], REC.pipe, A(prefix + ' ' + sorted[i - 1]), 'Connection0', A(prefix + ' ' + sorted[i]), 'Connection1');
  return (x) => A(prefix + ' ' + x);
}
async function recettes(list, CLOCK) {
  for (const { key, t } of list) {
    const a = A(key);
    if (!a || DRY) { console.log(key.padEnd(44), DRY ? REC[t] + ' a ' + Math.round(CLOCK[t] * 1000) / 10 + ' %' : 'absent'); continue; }
    const r = await call('setRecipe', a, REC[t]);
    if (CLOCK[t] !== 1) await call('setClock', a, CLOCK[t]);
    console.log(key.padEnd(44), r.recipe, 'a', Math.round(CLOCK[t] * 1000) / 10, '%');
  }
}

// --- Un etage : phases du module compact (complet) ou du demi-module, cles prefixees par le nom de l'etage -----------
const ETAGE = {
  // Rangee H (au-dessus des T) : complet 2 paires P -> C et 12 F ; demi 1 P, 1 C, 6 F
  async raffineries(L, a, b) { const { KH, TH } = L.M; for (const k of KH) await b('H ' + k + ' ' + TH(k), REC.refinery, { x: XH(k), y: YH, z: L.Z0 }, YAWH[TH(k)]); },
  async recettesH(L, a, b, c) { const { KH, TH, CLOCK } = L.M; await recettes(KH.map((k) => ({ key: c('H ' + k + ' ' + TH(k)), t: TH(k) })), CLOCK); },
  async paires(L, a, b, c) {
    const { KH, TH } = L.M;
    for (const k of KH.filter((q) => TH(q) === 'P')) await link(c('paire ' + k), REC.pipe, a('H ' + k + ' P'), 'PipeOutputFactory', a('H ' + (k + 1) + ' C'), 'PipeInputFactory');
  },
  // Petrole au sud (+5) : une jonction devant chaque P et F, tete est libre (Connection1 de la premiere)
  async petrole(L, a, b, c) {
    const { KH, TH } = L.M, PF = KH.filter((k) => TH(k) !== 'C');
    const J = await junctionLine(c('petrole'), PF.map((k) => XH(k) - 200), YHS, L.Z0 + 500);
    for (const k of PF) await link(c('petrole > H ' + k), REC.pipe, J(XH(k) - 200), 'Connection3', a('H ' + k + ' ' + TH(k)), 'PipeInputFactory');
  },
  // Coke vers l'est (cap 0), descente de 5 m a l'est des T, la ligne des T le distribue vers l'ouest
  async coke(L, a, b, c) {
    const { KH, TH } = L.M;
    const ce = KH.filter((k) => TH(k) === 'C').map((k) => ({ key: 'coke ' + k, x: XH(k) - 200, k })).sort((u, v) => u.x - v.x); // d'ouest en est
    for (const p of ce) await b(p.key, REC.merger, { x: p.x, y: YHS, z: L.ZB0 }, 0);
    for (const p of ce) await link(c('H ' + p.k + ' > coke'), REC.belt, a('H ' + p.k + ' C'), 'Output1', a(p.key), 'Input' + side(0, 'N'));
    for (let i = 1; i < ce.length; i++) await link(c(ce[i - 1].key + ' > ' + ce[i].key), REC.belt, a(ce[i - 1].key), 'Output1', a(ce[i].key), 'Input1');
    const haut = await b('coke descente', REC.merger, { x: XCOKE_V, y: Y_COKE, z: L.ZB0 }, 0);
    const bas = await b('coke montee haut', REC.merger, { x: XCOKE_V, y: Y_COKE, z: L.ZS2 }, 180);
    await link(c(ce[ce.length - 1].key + ' > descente'), REC.belt, a(ce[ce.length - 1].key), 'Output1', haut, 'Input1');
    await link(c('coke descente ascenseur'), REC.lift, haut, 'Output1', bas, 'Input1', { snapTolerance: 400 });
  },
  // Resine au nord (+1), vers l'ouest, descente contre la face ouest jusqu'a la ligne des R (cap 0, vers l'est)
  async resine(L, a, b, c) {
    const { KH, TH, XRESINE } = L.M, PF = KH.filter((k) => TH(k) !== 'C');
    const pts = PF.map((k) => ({ key: 'resine ' + k, x: XH(k) + 200, k }));
    for (const p of pts) await b(p.key, REC.merger, { x: p.x, y: YHN, z: L.ZB0 }, 180);
    for (const p of pts) await link(c('H ' + p.k + ' > resine'), REC.belt, a('H ' + p.k + ' ' + TH(p.k)), 'Output1', a(p.key), 'Input' + side(180, 'S'));
    for (let i = 1; i < pts.length; i++) await link(c(pts[i - 1].key + ' > ' + pts[i].key), REC.belt, a(pts[i - 1].key), 'Output1', a(pts[i].key), 'Input1');
    const ymid = Math.round((YHN + YRS) / 2);
    await b('resine couloir', REC.merger, { x: XRESINE, y: YHN, z: L.ZB0 }, 90);
    await link(c('resine > couloir'), REC.belt, a(pts[pts.length - 1].key), 'Output1', a('resine couloir'), 'Input' + side(90, 'E'));
    await b('resine relais', REC.merger, { x: XRESINE, y: ymid, z: L.ZB0 }, 90);
    await link(c('resine couloir > relais'), REC.belt, a('resine couloir'), 'Output1', a('resine relais'), 'Input1');
    await b('resine haut', REC.merger, { x: XRESINE, y: YRS, z: L.ZB0 }, 0);
    await link(c('resine relais > haut'), REC.belt, a('resine relais'), 'Output1', a('resine haut'), 'Input' + side(0, 'N'));
  },
  // Residu au nord (+5) : jonction devant chaque F, prolonge jusqu'a la face ouest
  async residu(L, a, b, c) {
    const { KH, TH, XRES } = L.M, FS = KH.filter((k) => TH(k) === 'F');
    const J = await junctionLine(c('residu H'), FS.map((k) => XH(k) - 200).concat([XRES]), YHN, L.Z0 + 500);
    for (const k of FS) await link(c('H ' + k + ' > residu'), REC.pipe, a('H ' + k + ' F'), 'PipeOutputFactory', J(XH(k) - 200), 'Connection2');
  },
  // Rangee B1 : R (0 m) et D (-17 m ; complet : D a l'est des R ; demi : R au-dessus des D)
  async raffineriesR(L, a, b) { const { KR, XR } = L.M; for (const k of KR) await b('R ' + k, REC.refinery, { x: XR(k), y: YB1, z: L.Z0 }, 0); },
  async melangeursD(L, a, b) { const { KD, XD } = L.M; for (const j of KD) await b('D ' + j, REC.blender, { x: XD(j), y: YB1, z: L.Z1 }, 180); },
  async recettesB1(L, a, b, c) { const { KR, KD, CLOCK } = L.M; await recettes(KR.map((k) => ({ key: c('R ' + k), t: 'R' })).concat(KD.map((j) => ({ key: c('D ' + j), t: 'D' }))), CLOCK); },
  // Eau (+5, au sud des D) : entrees des colonnes des extracteurs (cote sud, voir colonnesEau), D, relais, colonne
  // (pompe Mk1) vers la ligne des R (+5 au-dessus des R, au sud)
  async eau(L, a, b, c) {
    const { KD, XD, KR, XR, X_RELAIS_EAU, X_COLONNE } = L.M;
    const J = await junctionLine(c('eau bas'), EAU[L.k].concat(KD.map((j) => XD(j) + 200), X_RELAIS_EAU, [X_COLONNE]), YB1S, L.ZF);
    for (const j of KD) await link(c('eau > D ' + j), REC.pipe, J(XD(j) + 200), 'Connection3', a('D ' + j), 'PipeInputFactory');
    const R = await junctionLine(c('eau R'), KR.map((k) => XR(k) - 200), YRS, L.ZF0);
    for (const k of KR) await link(c('eau > R ' + k), REC.pipe, R(XR(k) - 200), 'Connection3', a('R ' + k), 'PipeInputFactory');
    await link(c('colonne eau'), REC.pipe, J(X_COLONNE), 'Connection3', R(X_COLONNE), 'Connection2');
    if (DRY) { console.log(c('pompe eau').padEnd(44), 'posee apres le tuyau (Mk1 sur la colonne)'); return; }
    if (!st.actors[c('pompe eau')]) {
      const z = await pompeHaut(c('pompe eau'), REC.pump1, st.links[c('colonne eau')], L.ZF + 300, L.Z0, true);
      if (z === null) throw new Error(c('pompe eau') + ' : aucun point accepte');
    }
  },
  // Residu (+9, au sud des D) : depuis la face ouest (descente de H, voir fluidesT), relais, devant les D
  async residuB1(L, a, b, c) {
    const { KD, XD, XRES, X_RELAIS_RB1 } = L.M;
    const J = await junctionLine(c('residu B1'), [XRES].concat(X_RELAIS_RB1, KD.map((j) => XD(j) + 600)), YB1S, L.ZF2);
    for (const j of KD) await link(c('residu > D ' + j), REC.pipe, J(XD(j) + 600), 'Connection3', a('D ' + j), 'PipeInputFactory1');
  },
  // Carburant (+5, au nord des D) jusqu'a X_CARB, sous la jonction de carburant des T (reliee dans fluidesT)
  async carburantB1(L, a, b, c) {
    const { KD, XD, X_CARB } = L.M;
    const J = await junctionLine(c('carburant B1'), KD.map((j) => XD(j) + 600).concat([X_CARB]), YB1N, L.ZF);
    for (const j of KD) await link(c('D ' + j + ' > carburant'), REC.pipe, a('D ' + j), 'PipeOutputFactory', J(XD(j) + 600), 'Connection2');
  },
  // Resine (0 m) : repartiteurs devant les R depuis le haut de la descente ; le dernier intelligent, tout a sa
  // raffinerie (pas de trop-plein : « toute la resine n'est pas transformee en rubber ? »)
  async resineR(L, a, b, c) {
    const { KR, XR } = L.M, last = KR.length - 1;
    for (const k of KR) await b('resine R ' + k, k === last ? REC.smart : REC.splitter, { x: XR(k) + 200, y: YRS, z: L.ZB0 }, 0);
    await link(c('resine haut > R 0'), REC.belt, a('resine haut'), 'Output1', a('resine R 0'), 'Input1');
    for (let k = 1; k < KR.length; k++) await link(c('resine R ' + (k - 1) + ' > ' + k), REC.belt, a('resine R ' + (k - 1)), 'Output1', a('resine R ' + k), 'Input1');
    for (const k of KR) await link(c('resine > R ' + k), REC.belt, a('resine R ' + k), 'Output' + side(0, 'N'), a('R ' + k), 'Input0');
    const S = a('resine R ' + last);
    if (!DRY && S && /Smart/.test(S)) {
      const r = await call('smartRules', S, [{ item: 'any', output: side(0, 'N') - 1 }]);
      console.log(c('resine R ' + last + ' : regles').padEnd(44), JSON.stringify(r).slice(0, 120));
    }
  },
  // Caoutchouc (0 m, au nord des R, vers l'est) : vers la colonne du caoutchouc (voir extrants ; etage complet : deux
  // relais au nord des D)
  async caoutchouc(L, a, b, c) {
    const { KR, XR } = L.M;
    for (const k of KR) await b('caoutchouc ' + k, REC.merger, { x: XR(k) + 200, y: YRN, z: L.ZB0 }, 0);
    for (const k of KR) await link(c('R ' + k + ' > caoutchouc'), REC.belt, a('R ' + k), 'Output1', a('caoutchouc ' + k), 'Input' + side(0, 'S'));
    for (let k = 1; k < KR.length; k++) await link(c('caoutchouc ' + (k - 1) + ' > ' + k), REC.belt, a('caoutchouc ' + (k - 1)), 'Output1', a('caoutchouc ' + k), 'Input1');
    if (L.t !== 'complet') return;
    for (const [i, x] of X_CAOUTCHOUC_RELAIS.entries()) await b('caoutchouc relais ' + (i + 1), REC.merger, { x, y: YRN, z: L.ZB0 }, 0);
    await link(c('caoutchouc ' + (KR.length - 1) + ' > relais 1'), REC.belt, a('caoutchouc ' + (KR.length - 1)), 'Output1', a('caoutchouc relais 1'), 'Input1');
    await link(c('caoutchouc relais 1 > 2'), REC.belt, a('caoutchouc relais 1'), 'Output1', a('caoutchouc relais 2'), 'Input1');
  },
  // Rangee B2 : T
  async melangeursT(L, a, b) { for (const k of L.M.KT) await b('T ' + k, REC.blender, { x: XT(k), y: YB2, z: L.Z1 }, 180); },
  async recettesT(L, a, b, c) { await recettes(L.M.KT.map((k) => ({ key: c('T ' + k), t: 'T' })), L.M.CLOCK); },
  // Soufre (+1, repartiteurs cap 180, tete est libre) -> Input0
  async soufreT(L, a, b, c) {
    const { KT } = L.M;
    for (const k of KT) await b('soufre T ' + k, REC.splitter, { x: XT(k) - 200, y: YB2S, z: L.ZB }, 180);
    for (let k = 1; k < KT.length; k++) await link(c('soufre T ' + (k - 1) + ' > ' + k), REC.belt, a('soufre T ' + (k - 1)), 'Output1', a('soufre T ' + k), 'Input1');
    for (const k of KT) await link(c('soufre > T ' + k), REC.belt, a('soufre T ' + k), 'Output' + side(180, 'N'), a('T ' + k), 'Input0');
  },
  // Residu (+5) et carburant (+9) des T ; descente verticale du residu de H (face ouest) vers les T et vers B1
  async fluidesT(L, a, b, c) {
    const { KT, XRES, X_CARB } = L.M;
    const R = await junctionLine(c('residu T'), [XRES].concat(KT.map((k) => XT(k) + 200)), YB2S, L.ZF);
    for (const k of KT) await link(c('residu > T ' + k), REC.pipe, R(XT(k) + 200), 'Connection3', a('T ' + k), 'PipeInputFactory');
    const deb = (s, at, axe) => debout(c(s), at, axe);
    const VH = await deb('residu descente haut', { x: XRES, y: YRES_V, z: L.Z0 + 500 }, 'NS');
    const VM = await deb('residu descente milieu', { x: XRES, y: YRES_V, z: L.ZRES }, 'NS');
    const VB = await deb('residu descente bas', { x: XRES, y: YRES_V, z: L.ZF }, 'NS');
    await link(c('residu H > descente'), REC.pipe, a('residu H ' + XRES), 'Connection2', VH, DEBOUT.NS.N);
    await link(c('residu descente haut > milieu'), REC.pipe, VH, DEBOUT.NS.B, VM, DEBOUT.NS.H);
    await link(c('residu descente milieu > bas'), REC.pipe, VM, DEBOUT.NS.B, VB, DEBOUT.NS.H);
    await link(c('residu descente > T'), REC.pipe, VB, DEBOUT.NS.S, R(XRES), 'Connection3');
    const yc = Math.round((YRES_V + YB1S) / 2);
    const RC = await b('residu couloir ' + yc, REC.junction, { x: XRES, y: yc, z: L.ZRES }, 0);
    await link(c('residu descente > couloir'), REC.pipe, VM, DEBOUT.NS.S, RC, 'Connection3');
    await link(c('residu couloir > B1'), REC.pipe, RC, 'Connection2', a('residu B1 ' + XRES), 'Connection3');
    const C = await junctionLine(c('carburant T'), [XEST].concat(KT.map((k) => XT(k) + 600)), YB2S, L.ZF2);
    for (const k of KT) await link(c('carburant > T ' + k), REC.pipe, C(XT(k) + 600), 'Connection3', a('T ' + k), 'PipeInputFactory1');
    await link(c('carburant B1 > T'), REC.pipe, a('carburant B1 ' + X_CARB), 'Connection3', C(X_CARB), 'Connection2');
  },
  // Coke (+13) : repartiteurs depuis le bas de la descente (cap 180, vers l'ouest), ascenseur face a face vers Input1
  async cokeT(L, a, b, c) {
    const { KT } = L.M;
    for (const k of KT) await b('coke T ' + k, REC.splitter, { x: XT(k) - 600, y: Y_COKE, z: L.ZS2 }, 180);
    await link(c('coke montee > T 0'), REC.belt, a('coke montee haut'), 'Output1', a('coke T 0'), 'Input1');
    for (let k = 1; k < KT.length; k++) await link(c('coke T ' + (k - 1) + ' > ' + k), REC.belt, a('coke T ' + (k - 1)), 'Output1', a('coke T ' + k), 'Input1');
    for (const k of KT) await link(c('coke > T ' + k), REC.lift, a('T ' + k), 'Input1', a('coke T ' + k), 'Output' + side(180, 'N'), ASC_FACE);
  },
  // Turbocarburant (+5, au nord), liaison droite en X_TURBO vers la ligne des K
  async turbo(L, a, b, c) {
    const { KT, X_TURBO } = L.M;
    const J = await junctionLine(c('turbo T'), KT.map((k) => XT(k) + 600).concat([X_TURBO]), YB2N, L.ZF);
    for (const k of KT) await link(c('T ' + k + ' > turbo'), REC.pipe, a('T ' + k), 'PipeOutputFactory', J(XT(k) + 600), 'Connection2');
  },
  // Rangee B3 : N (est) et K
  async melangeursB3(L, a, b) { const { K3, T3 } = L.M; for (const k of K3) await b('B3 ' + k + ' ' + T3(k), REC.blender, { x: X3(k), y: YB3, z: L.Z1 }, 180); },
  async recettesB3(L, a, b, c) { const { K3, T3, CLOCK } = L.M; await recettes(K3.map((k) => ({ key: c('B3 ' + k + ' ' + T3(k)), t: T3(k) })), CLOCK); },
  // K : turbo (+5) depuis la ligne des T, acide nitrique (+9, tete ouest libre)
  async fluidesK(L, a, b, c) {
    const { K3, T3, X_TURBO } = L.M, KS = K3.filter((k) => T3(k) === 'K');
    const TU = await junctionLine(c('turbo K'), [X_TURBO].concat(KS.map((k) => X3(k) + 200)), YB3S, L.ZF);
    for (const k of KS) await link(c('turbo > K ' + k), REC.pipe, TU(X3(k) + 200), 'Connection3', a('B3 ' + k + ' K'), 'PipeInputFactory');
    await link(c('turbo T > K'), REC.pipe, a('turbo T ' + X_TURBO), 'Connection3', TU(X_TURBO), 'Connection2');
    const NI = await junctionLine(c('nitrique K'), KS.map((k) => X3(k) + 600), YB3S, L.ZF2);
    for (const k of KS) await link(c('nitrique > K ' + k), REC.pipe, NI(X3(k) + 600), 'Connection3', a('B3 ' + k + ' K'), 'PipeInputFactory1');
  },
  // N : azote (+5, tete est libre) et carburant (+9) depuis le bout est de la ligne de carburant des T
  async fluidesN(L, a, b, c) {
    const { K3, T3 } = L.M, NS = K3.filter((k) => T3(k) === 'N');
    const AZ = await junctionLine(c('azote N'), [XEST].concat(NS.map((k) => X3(k) + 200)), YB3S, L.ZF);
    for (const k of NS) await link(c('azote > N ' + k), REC.pipe, AZ(X3(k) + 200), 'Connection3', a('B3 ' + k + ' N'), 'PipeInputFactory');
    const CA = await junctionLine(c('carburant N'), NS.map((k) => X3(k) + 600), YB3S, L.ZF2);
    for (const k of NS) await link(c('carburant > N ' + k), REC.pipe, CA(X3(k) + 600), 'Connection3', a('B3 ' + k + ' N'), 'PipeInputFactory1');
    const E = await b('carburant est ' + Y_CARB_EST, REC.junction, { x: XEST + 400, y: Y_CARB_EST, z: L.ZF2 }, 0);
    await link(c('carburant T > est'), REC.pipe, a('carburant T ' + XEST), 'Connection3', E, 'Connection2');
    const NE = await b('carburant N est', REC.junction, { x: XEST + 400, y: YB3S, z: L.ZF2 }, 0);
    await link(c('carburant est > N'), REC.pipe, E, 'Connection3', NE, 'Connection2');
    await link(c('carburant N est > ligne'), REC.pipe, NE, 'Connection0', CA(X3(NS[0]) + 600), 'Connection1');
  },
  // N : soufre (+1) et charbon (+13, ascenseurs face a face), repartiteurs cap 180, tetes est libres
  async solidesN(L, a, b, c) {
    const { K3, T3 } = L.M, NS = K3.filter((k) => T3(k) === 'N');
    for (const k of NS) await b('soufre N ' + k, REC.splitter, { x: X3(k) - 200, y: YB3S, z: L.ZB }, 180);
    for (const k of NS) await b('charbon N ' + k, REC.splitter, { x: X3(k) - 600, y: Y_CHARBON, z: L.ZS2 }, 180);
    for (let i = 1; i < NS.length; i++) {
      await link(c('soufre N ' + NS[i - 1] + ' > ' + NS[i]), REC.belt, a('soufre N ' + NS[i - 1]), 'Output1', a('soufre N ' + NS[i]), 'Input1');
      await link(c('charbon N ' + NS[i - 1] + ' > ' + NS[i]), REC.belt, a('charbon N ' + NS[i - 1]), 'Output1', a('charbon N ' + NS[i]), 'Input1');
    }
    for (const k of NS) {
      await link(c('soufre > N ' + k), REC.belt, a('soufre N ' + k), 'Output' + side(180, 'N'), a('B3 ' + k + ' N'), 'Input0');
      await link(c('charbon > N ' + k), REC.lift, a('B3 ' + k + ' N'), 'Input1', a('charbon N ' + k), 'Output' + side(180, 'N'), ASC_FACE);
    }
  },
  // Au nord : carburant pour fusees jusqu'au pied de sa colonne a l'est (jonction debout) ; etage complet : deux troncons
  // de 500 m3/min, est (N, K 2-3) a +5 m, ouest (K 4-8) a +9 m ramene a l'est au-dessus du premier par deux relais ;
  // demi-etage : un troncon a +5 m. Charbon compacte (+1, vers l'ouest, vers la colonne des extrants ; demi-etage : par un
  // relais dans la moitie ouest libre, voir extrants)
  async sortiesB3(L, a, b, c) {
    const { K3, T3 } = L.M;
    if (L.t === 'complet') {
      const SEG_EST = K3.filter((k) => k < 4), SEG_OUEST = K3.filter((k) => k >= 4);
      const Ce = colonne(L, 'est'), Co = colonne(L, 'ouest');
      await debout(c('fusee est ' + Ce.x), { x: Ce.x, y: YB3N, z: L.ZF }, 'EO');
      const E = await junctionLine(c('fusee est'), SEG_EST.map((k) => X3(k) + 600).concat([Ce.x]), YB3N, L.ZF);
      for (const k of SEG_EST) await link(c('B3 ' + k + ' > fusee'), REC.pipe, a('B3 ' + k + ' ' + T3(k)), 'PipeOutputFactory', E(X3(k) + 600), 'Connection2');
      await debout(c('fusee ouest ' + Co.x), { x: Co.x, y: YB3N, z: L.ZF2 }, 'EO');
      const W = await junctionLine(c('fusee ouest'), SEG_OUEST.map((k) => X3(k) + 600).concat(X_RELAIS_OUEST, [Co.x]), YB3N, L.ZF2);
      for (const k of SEG_OUEST) await link(c('B3 ' + k + ' > fusee'), REC.pipe, a('B3 ' + k + ' K'), 'PipeOutputFactory', W(X3(k) + 600), 'Connection2');
    } else {
      const C1 = colonne(L, '');
      await debout(c('fusee ' + C1.x), { x: C1.x, y: YB3N, z: L.ZF }, 'EO');
      const E = await junctionLine(c('fusee'), K3.map((k) => X3(k) + 600).concat([C1.x]), YB3N, L.ZF);
      for (const k of K3) await link(c('B3 ' + k + ' > fusee'), REC.pipe, a('B3 ' + k + ' ' + T3(k)), 'PipeOutputFactory', E(X3(k) + 600), 'Connection2');
    }
    const pts = K3.map((k) => ({ key: 'compacte ' + k, x: X3(k) + 200 }));
    for (const p of pts) await b(p.key, REC.merger, { x: p.x, y: YB3N, z: L.ZB }, 180);
    for (const k of K3) await link(c('B3 ' + k + ' > compacte'), REC.belt, a('B3 ' + k + ' ' + T3(k)), 'Output1', a('compacte ' + k), 'Input' + side(180, 'S'));
    for (let i = 1; i < pts.length; i++) await link(c(pts[i - 1].key + ' > ' + pts[i].key), REC.belt, a(pts[i - 1].key), 'Output1', a(pts[i].key), 'Input1');
  },
};
const ORDRE_ETAGE = ['raffineries', 'recettesH', 'paires', 'petrole', 'coke', 'resine', 'residu', 'raffineriesR', 'melangeursD',
  'recettesB1', 'eau', 'residuB1', 'carburantB1', 'resineR', 'caoutchouc', 'melangeursT', 'recettesT', 'soufreT', 'fluidesT',
  'cokeT', 'turbo', 'melangeursB3', 'recettesB3', 'fluidesK', 'fluidesN', 'solidesN', 'sortiesB3'];
async function etage(L, ph) {
  const c = (s) => L.nom + ' ' + s, a = (s) => A(c(s)), b = (s, recipe, at, yaw, opts) => build(c(s), recipe, at, yaw, opts);
  etiquettes(TAG, 'etage:' + L.nom, 'role:' + ph);
  await ETAGE[ph](L, a, b, c);
}
const etages = () => {
  const o = process.argv.find((x) => x.startsWith('--etages='));
  return o ? o.split('=')[1].split(',').map((v) => NIV[Number(v) - 1]) : NIV;
};

// Colonne d'eau de l'extracteur i (etage L) : relais A debout 2,2 m au sud de la sortie, relais debout a +30 m au-dessus
// de la base de chaque etage traverse, dernier tuyau du haut du dernier relais au cote sud de la jonction d'entree
// (etage 1 : relais a +13 m, juste au-dessus des extracteurs : la pompe veut un troncon vertical, le jeu la refusait sur
// le tuyau courbe du relais A a la ligne, 22/11/2026)
const relaisEau = (L) => [Z_A].concat(L.k === 0 ? [Z_A + 1300] : NIV.slice(0, L.k).map((m) => m.Z1 + 3000));
// Colonne de carburant : du pied (bout est de son troncon) au collecteur nord de l'etage de generateurs ; relais debout
// tous les 48 m au plus
const relaisFusee = (C) => {
  const z1 = ZG[C.g] + 180, n = Math.ceil((z1 - C.z0) / 4800);
  return range(n).map((i) => Math.round(C.z0 + ((i + 1) * (z1 - C.z0)) / n));
};

// Volume de l'ancienne tour (5 demi-etages du 21/11 : machines x 153 600 .. 166 600, extracteurs au sud a y 228 080,
// colonnes de carburant jusqu'aux collecteurs des generateurs) et pieces de l'atelier d'acide (fusee-intrants.js) qui
// tombent dans l'emprise des etages complets ou sont raccordees aux tetes de l'ancienne tour
const VIEUX = { x0: 152500, x1: 168000, y0: 210000, y1: 231000, z0: ZW - 300, z1: ZG[NG - 1] + 2600 };
const INTRANTS_FILE = path.join(__dirname, 'fusee-intrants-state.json');
// (le collecteur des satellites de l'atelier, au pied du pressuriseur, reste : azote collecteur atelier, azote atelier
// relais _2)
const ATELIER_ACTEUR = /^(atelier |acide |poteau acide |poteau atelier |azote atelier \d|tour e1 )/;
const ATELIER_LIEN = /^(atelier |acide |azote atelier (\d|>)|azote tour > relais atelier|relais atelier > azote)| > tete e\d$/;
const BULLE = path.join(__dirname, 'bulle-tour-367.json');
const classe = (p) => p.split('.').pop().replace(/_\d+$/, '');

const PHASES = {
  // Recapitulatif du site (sans le jeu)
  async site() {
    const m = (v) => (v / 100).toFixed(1);
    console.log('tour : machines x', dx(54000), '..', dx(77000), ', y', YS - 13300, '..', YS, '; generateurs x', XG(7) - 1100, '..', XG(0) + 1100);
    for (const L of NIV) console.log(L.nom + ' (' + L.t + ') : melangeurs a', m(L.Z1), 'm, raffineries a', m(L.Z0), 'm, sommet ~', m(L.Z1 + 4700), 'm');
    ZG.forEach((z, j) => console.log('generateurs ' + (j + 1) + ' :', m(z), 'm'));
    for (const C of COLONNES) console.log(C.nom.padEnd(18), ': x', C.x, ', de', m(C.z0), 'a', m(ZG[C.g] + 180), 'm (g' + (C.g + 1) + ')');
    XX.forEach((x, i) => console.log('extracteur ' + i + ' : x', x, 'y', Y_EXT, '-> etage', etageEau(i).nom, ', colonne en y', Y_COLE));
    console.log('surface du lac', m(ZW), 'm ; sommet d\'un extracteur ~', m(ZW + 1500), 'm');
  },
  // Inventaire a demonter (sans rien demonter) : pieces relevees en jeu dans le volume de l'ancienne tour, sauf celles a
  // garder (generateurs, collecteurs, poteaux des generateurs et de l'arrivee), les cables (ils partent avec leurs
  // poteaux) et les pieces d'autres etats (montees, pile du couloir sud, foreuses) ; plus l'atelier d'acide
  async demontage() {
    if (st.migrations && st.migrations.v3) throw new Error('deja fait (nouvelle tour dans l\'etat)');
    const I = JSON.parse(fs.readFileSync(INTRANTS_FILE, 'utf8'));
    const garde = new Set();
    for (const [k, v] of Object.entries(st.actors)) if (GARDE_ACTEUR.test(k)) garde.add(v);
    for (const [k, v] of Object.entries(st.links)) if (GARDE_LIEN.test(k)) garde.add(v);
    // pieces d'autres etats : tout fichier *-state.json sauf celui de la tour, et les cles des intrants hors atelier
    const autres = new Set();
    const atelier = new Map();
    for (const [k, v] of Object.entries(I.actors)) (ATELIER_ACTEUR.test(k) ? atelier.set(v, 'intrants ' + k) : autres.add(v));
    for (const [k, v] of Object.entries(I.links)) (ATELIER_LIEN.test(k) ? atelier.set(v, 'intrants ' + k) : autres.add(v));
    for (const f of fs.readdirSync(__dirname).filter((n) => /-state\.json$/.test(n) && !/^fusee-(tour|intrants)/.test(n))) {
      try {
        const o = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
        for (const t of ['actors', 'links']) for (const v of Object.values(o[t] || {})) if (typeof v === 'string') autres.add(v);
      } catch (e) { /* fichier d'etat d'un autre format */ }
    }
    const c = { x: (VIEUX.x0 + VIEUX.x1) / 2, y: (VIEUX.y0 + VIEUX.y1) / 2, z: (VIEUX.z0 + VIEUX.z1) / 2 };
    const r = Math.hypot(VIEUX.x1 - c.x, VIEUX.y1 - c.y, VIEUX.z1 - c.z) + 100;
    const vus = (await call('bubble', c, r, [])).actors;
    const dedans = vus.filter((a) => a.location.x >= VIEUX.x0 && a.location.x <= VIEUX.x1 && a.location.y >= VIEUX.y0 && a.location.y <= VIEUX.y1 && a.location.z >= VIEUX.z0 && a.location.z <= VIEUX.z1);
    const tourParChemin = new Map();
    for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(st[t])) tourParChemin.set(v, k);
    const out = [], laisses = {}, sansEtat = {};
    for (const a of dedans) {
      if (/PowerLine/.test(a.class)) { laisses.cables = (laisses.cables || 0) + 1; continue; }
      // indicateurs de debit : poses par le jeu sur les tuyaux, ils partent avec eux (ceux des collecteurs gardes restent)
      if (/PipelineFlowIndicator/.test(a.class)) { laisses.indicateurs = (laisses.indicateurs || 0) + 1; continue; }
      if (garde.has(a.path)) { laisses.gardes = (laisses.gardes || 0) + 1; continue; }
      if (autres.has(a.path) && !atelier.has(a.path)) { laisses.autres_etats = (laisses.autres_etats || 0) + 1; continue; }
      const k = tourParChemin.get(a.path) || atelier.get(a.path);
      if (!k) sansEtat[a.class] = (sansEtat[a.class] || 0) + 1;
      out.push({ path: a.path, class: a.class, location: a.location, cle: k || '(hors etat : moitie de tuyau coupe par une pompe, piece refaite par le jeu)' });
    }
    // pieces de l'ancienne tour hors du volume (broyeur ouest...) et atelier d'acide hors du volume (melangeurs, plaques,
    // ligne d'azote de l'atelier)
    const dans = new Set(out.map((a) => a.path));
    let absents = 0;
    for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(st[t])) if (!(t === 'actors' ? GARDE_ACTEUR : GARDE_LIEN).test(k)) atelier.set(v, atelier.get(v) || k);
    for (const [p, k] of atelier) {
      if (dans.has(p)) continue;
      try { const pose = await call('pose', p); out.push({ path: p, class: classe(p), location: pose.location, cle: k }); } catch (e) { absents++; }
    }
    // convoyeurs et tuyaux hors inventaire dont tous les bouts raccordes y sont (moitie de tuyau coupe par une pompe dont le
    // chemin est encore cite, par erreur, dans l'etat d'un autre plan : le jeu reutilise les numeros d'acteurs)
    const inv = new Set(out.map((a) => a.path)), vus2 = new Set();
    let ajoutes = 0;
    for (const a of [...out]) {
      if (/Pole|PowerLine/.test(a.class)) continue;
      let cs; try { cs = await call('connections', a.path); } catch (e) { continue; }
      for (const cn of cs) {
        if (!cn.connected || !cn.to) continue;
        const own = cn.to.slice(0, cn.to.lastIndexOf('.'));
        if (inv.has(own) || vus2.has(own) || garde.has(own) || !/ConveyorBelt|ConveyorLift|PipelineMK|Pipeline_C/.test(own)) continue;
        vus2.add(own);
        const cs2 = await call('connections', own);
        if (cs2.every((c2) => !c2.connected || !c2.to || inv.has(c2.to.slice(0, c2.to.lastIndexOf('.'))))) {
          out.push({ path: own, class: classe(own), location: (await call('pose', own)).location, cle: '(hors etat : tous ses bouts dans l\'inventaire)' });
          inv.add(own); ajoutes++;
        }
      }
    }
    console.log('raccords orphelins ajoutes :', ajoutes);
    const parClasse = {};
    for (const a of out) parClasse[a.class.replace(/^Build_|_C$/g, '')] = (parClasse[a.class.replace(/^Build_|_C$/g, '')] || 0) + 1;
    fs.writeFileSync(BULLE, JSON.stringify({ date: new Date().toISOString(), note: 'ancienne tour du lac 367 et atelier d\'acide (fusee-tour.js demontage)', actors: out, lightweight: [] }, null, 1));
    console.log(JSON.stringify({ fichier: BULLE, a_demonter: out.length, dont_hors_etat: sansEtat, atelier_absent_du_jeu: absents, laisses, par_classe: parClasse }, null, 1));
    console.log('verifier en jeu : node bulle.js surligner bulle-tour-367.json  (--off pour retirer) ; puis, sur accord : node bulle.js demolir bulle-tour-367.json ; puis node fusee-tour.js purge');
  },
  // Apres la demolition : retire de l'etat les pieces de l'inventaire qui ne sont plus en jeu (tour et intrants), les
  // cables des poteaux retires ; passe l'etat a la nouvelle tour (migrations.v3)
  async purge() {
    if (DRY) throw new Error('purge : pas d\'essai a blanc');
    const inv = JSON.parse(fs.readFileSync(BULLE, 'utf8'));
    const restent = [];
    for (const a of inv.actors) { try { await call('pose', a.path); restent.push(a); } catch (e) { /* demonte */ } }
    if (restent.length) { console.log('encore en jeu :', restent.length, restent.slice(0, 20).map((a) => a.cle + ' ' + short(a.path))); throw new Error('demolition incomplete'); }
    const partis = new Set(inv.actors.map((a) => a.path));
    const purger = (o, keep) => { let n = 0; for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(o[t] || {})) if (partis.has(v) || (keep && !keep(t, k))) { delete o[t][k]; n++; } return n; };
    const nT = purger(st, (t, k) => (t === 'actors' ? GARDE_ACTEUR.test(k) : GARDE_LIEN.test(k)));
    const courts = new Set(Object.values(st.actors).map(short));
    let nW = 0;
    for (const k of Object.keys(st.wires)) { const [a, b] = k.split(' > '); if (!GARDE_ACTEUR.test('poteau ' + a + ' ') || !courts.has(b)) { delete st.wires[k]; nW++; } }
    for (const k of Object.keys(st.pompesZ || {})) if (!st.actors[k]) delete st.pompesZ[k];
    delete st.migrations; st.migrations = { v3: true };
    save();
    const I = JSON.parse(fs.readFileSync(INTRANTS_FILE, 'utf8'));
    const nI = purger(I);
    // cables des intrants : cle « acteur court > acteur court » ; retire si l'un des deux bouts est demonte
    const partisCourts = new Set([...partis].map(short));
    let nWI = 0;
    for (const k of Object.keys(I.wires || {})) { const [a, b] = k.split(' > '); if (partisCourts.has(a) || partisCourts.has(b)) { delete I.wires[k]; nWI++; } }
    for (const k of Object.keys(I.pompesZ || {})) if (!I.actors[k]) delete I.pompesZ[k];
    fs.writeFileSync(INTRANTS_FILE, JSON.stringify(I, null, 1) + '\n');
    console.log('tour :', nT, 'cles retirees,', nW, 'cables ;', Object.keys(st.actors).length, 'acteurs gardes | intrants :', nI, 'cles retirees,', nWI, 'cables');
  },
  // 5 extracteurs sous la bande sud de la tour, sortie au sud (molette 180), au pas de 20 m
  async extracteurs() {
    etiquettes(TAG, 'role:extracteur');
    for (const i of range(XX.length)) {
      const key = 'extracteur ' + i;
      if (A(key)) continue;
      exigeV3();
      const r = await call('buildAim', REC.extractor, { x: XX[i], y: Y_EXT, z: ZW + 1000 }, { x: XX[i], y: Y_EXT, z: ZW - 85 }, { dryRun: DRY, onActor: WATER_VOLUME, scrollRotation: 180 });
      report(key, r);
      if (r.hologram) console.log('   hologramme', JSON.stringify(r.hologram.location), 'cap', Math.round(r.hologram.rotation.yaw));
      if (DRY && r.hologram) PLAN[key] = { recipe: REC.extractor, at: r.hologram.location, yaw: r.hologram.rotation.yaw, blocking: r.blocking || [] };
      if (r.built) { st.actors[key] = r.actor; save(); }
    }
  },
  async etages() {
    for (const L of etages()) for (const ph of ORDRE_ETAGE) { console.log('--- ' + L.nom + ' ' + ph); await etage(L, ph); }
  },
  async colonnesEau() {
    etiquettes(TAG, 'role:eau');
    for (const [i, x] of XX.entries()) {
      const L = etageEau(i);
      if (!etages().includes(L)) continue;
      const zs = relaisEau(L), nom = 'eau ' + i, keys = zs.map((z, j) => nom + (j === 0 ? ' relais A' : ' relais ' + j));
      for (const [j, z] of zs.entries()) await debout(keys[j], { x, y: Y_COLE, z }, 'NS');
      await link(nom + ' extracteur > A', REC.pipe, A('extracteur ' + i), 'FGPipeConnectionFactory', A(keys[0]), DEBOUT.NS.N);
      for (let j = 1; j < keys.length; j++) await link(nom + ' ' + j, REC.pipe, A(keys[j - 1]), DEBOUT.NS.H, A(keys[j]), DEBOUT.NS.B);
      await link(nom + ' > ' + L.nom, REC.pipe, A(keys[keys.length - 1]), DEBOUT.NS.H, A(L.nom + ' eau bas ' + x), 'Connection2');
    }
  },
  // generateurs et collecteurs : poses le 21/11 (gardes) ; phases conservees pour une reprise
  async generateurs() {
    etiquettes(TAG, 'role:generateur');
    for (const [j, z] of ZG.entries()) for (const [p, ym] of YM.entries()) for (const c of KG) {
      await build('g' + (j + 1) + ' G ' + p + ' N ' + c, REC.generator, { x: XG(c), y: ym - 1300, z }, 180);
      await build('g' + (j + 1) + ' G ' + p + ' S ' + c, REC.generator, { x: XG(c), y: ym + 1300, z }, 0);
    }
  },
  async collecteurs() {
    etiquettes(TAG, 'role:collecteur');
    for (const [j, z] of ZG.entries()) {
      const g = 'g' + (j + 1), zj = z + 180, xm = XGC(j);
      for (const [p, ym] of YM.entries()) {
        const J = await junctionLine(g + ' collecteur ' + p, KG.map(XG).concat([xm]), ym, zj);
        for (const c of KG) {
          await link(g + ' collecteur ' + p + ' > N ' + c, REC.pipe, J(XG(c)), 'Connection3', A(g + ' G ' + p + ' N ' + c), 'FGPipeConnectionFactory');
          await link(g + ' collecteur ' + p + ' > S ' + c, REC.pipe, J(XG(c)), 'Connection2', A(g + ' G ' + p + ' S ' + c), 'FGPipeConnectionFactory');
        }
      }
      for (const y of YRELAIS_G) await build(g + ' montant ' + y, REC.junction, { x: xm, y, z: zj }, 0);
      const noeud = (y) => (YM.includes(y) ? A(g + ' collecteur ' + YM.indexOf(y) + ' ' + xm) : A(g + ' montant ' + y));
      const all = [...new Set(YM.concat(YRELAIS_G))].sort((a, b) => b - a);
      for (let i = 1; i < all.length; i++) await link(g + ' montant ' + all[i - 1] + ' > ' + all[i], REC.pipe, noeud(all[i - 1]), 'Connection3', noeud(all[i]), 'Connection2');
    }
  },
  // Colonnes de carburant : pied (haut de la jonction debout EO du bout du troncon) -> relais debout NS -> cote nord du
  // collecteur de la paire 2 (bout nord du montant)
  async colonnesFusee() {
    etiquettes(TAG, 'role:carburant-generateurs');
    for (const C of COLONNES.filter((q) => etages().includes(q.L))) {
      const zs = relaisFusee(C), keys = zs.map((z, i) => C.nom + ' relais ' + i);
      for (const [i, z] of zs.entries()) await debout(keys[i], { x: C.x, y: YB3N, z }, 'NS');
      await link(C.nom + ' pied', REC.pipe, A(C.pied), DEBOUT.EO.H, A(keys[0]), DEBOUT.NS.B);
      for (let i = 1; i < keys.length; i++) await link(C.nom + ' ' + (i - 1) + ' > ' + i, REC.pipe, A(keys[i - 1]), DEBOUT.NS.H, A(keys[i]), DEBOUT.NS.B);
      await link(C.nom + ' > collecteur', REC.pipe, A(keys[keys.length - 1]), DEBOUT.NS.S, A('g' + (C.g + 1) + ' collecteur 2 ' + C.x), 'Connection3');
    }
  },
  // Pompes Mk2 des colonnes (apres la pose des tuyaux) : la premiere au plus bas (poussee de l'extracteur ou des melangeurs)
  async pompes() {
    etiquettes(TAG, 'role:pompe');
    if (DRY) { console.log('pompes : posees sur les tuyaux construits (premiere au plus bas, puis tous les ~45 m)'); return; }
    for (const [i, x] of XX.entries()) { const L = etageEau(i); if (etages().includes(L)) await pompesColonne('eau ' + i, { x, y: Y_COLE }, Z_A, Z_A + 1000, L.ZF); }
    for (const C of COLONNES.filter((q) => etages().includes(q.L))) await pompesColonne(C.nom, { x: C.x, y: YB3N }, C.z0, C.z0 + 1200, ZG[C.g] + 180);
  },
  // Eclats : extracteurs (et generateurs s'il en manque) a 250 %
  async eclats() {
    for (const [key, a] of Object.entries(st.actors).filter(([k]) => /^(g\d G |extracteur )/.test(k))) {
      if (DRY) continue;
      const m = await call('machine', a);                    // reprise : pas d'eclats en plus a une machine qui les a
      if (m.pendingPotential >= 2.49) continue;
      if ((m.powerShards || 0) < 3) await call('addShards', a, 3 - (m.powerShards || 0));
      const s = await call('setClock', a, 2.5);
      console.log(key.padEnd(44), 'cadence', s.pendingPotential, 'eclats', s.powerShards);
    }
    if (DRY) console.log('eclats : 3 par extracteur (' + XX.length + '), cadence 250 % ; generateurs deja a 250 %');
  },
  // Extrants : relais des etages, colonnes (COLONNES_EXTRANTS) et pied de la tour
  async extrants() {
    etiquettes(TAG, 'role:extrants');
    for (const L of NIV.filter((q) => q.t !== 'complet')) {
      const r = await build(L.nom + ' compacte relais', REC.merger, { x: X_COMPACTE_RELAIS, y: YB3N, z: L.ZB }, 180);
      await link(L.nom + ' compacte ' + (L.M.K3.length - 1) + ' > relais', REC.belt, A(L.nom + ' compacte ' + (L.M.K3.length - 1)), 'Output1', r, 'Input1');
    }
    for (const [p, C] of Object.entries(COLONNES_EXTRANTS)) {
      const m = (L) => 'extrant ' + p + ' ' + L.nom;
      for (const L of [...NIV].reverse()) await build(m(L), REC.merger, { x: C.x, y: C.y, z: C.z(L) }, C.cap(L.k));
      for (const L of NIV) { const [k, cn] = C.de(L); await link(m(L) + ' entree', REC.belt, A(k), cn, A(m(L)), 'Input' + side(C.cap(L.k), C.cote)); }
      for (let k = N - 1; k > 0; k--) await link(m(NIV[k]) + ' > ' + NIV[k - 1].nom, REC.lift, A(m(NIV[k])), 'Output1', A(m(NIV[k - 1])), 'Input1', { snapTolerance: 400 });
    }
    const L0 = NIV[0], Cw = COLONNES_EXTRANTS.compacte, Ce = COLONNES_EXTRANTS.caoutchouc;
    // pied ouest : export du charbon compacte au nord, trop-plein a l'ouest vers le broyeur
    const Sw = await build('extrant compacte export', REC.smart, { x: Cw.x, y: Cw.y - 1160, z: Cw.z(L0) }, -90);
    const Ww = await build('broyeur ouest', REC.sink, { x: Cw.x - 1400, y: Cw.y - 1160, z: L0.Z1 }, -90);
    await link('extrant compacte > export', REC.belt, A('extrant compacte e1'), 'Output1', Sw, 'Input1');
    await link('extrant compacte export > broyeur', REC.belt, Sw, 'Output' + side(-90, 'W'), Ww, 'Input0');
    // pied est : export du caoutchouc a l'est, trop-plein au sud vers le broyeur (entree au nord)
    const xs = Ce.x + 1600;
    const Se = await build('extrant caoutchouc export', REC.smart, { x: xs, y: Ce.y + 800, z: Ce.z(L0) }, 0);
    const We = await build('broyeur est', REC.sink, { x: xs, y: Ce.y + 2200, z: L0.Z0 }, 180);
    await link('extrant caoutchouc > export', REC.belt, A('extrant caoutchouc e1'), 'Output1', Se, 'Input1');
    await link('extrant caoutchouc export > broyeur', REC.belt, Se, 'Output' + side(0, 'S'), We, 'Input0');
    if (!DRY) {
      for (const [S, rules] of [[Sw, [{ item: 'any', output: 0 }, { item: 'overflow', output: side(-90, 'W') - 1 }]], [Se, [{ item: 'any', output: 0 }, { item: 'overflow', output: side(0, 'S') - 1 }]]]) {
        const r = await call('smartRules', S, rules);
        console.log(('regles ' + short(S)).padEnd(44), JSON.stringify(r).slice(0, 120));
      }
    }
  },
  // Courant : poteaux Mk3 en l'air (10 connexions au plus, cables de 70 m au plus)
  //  - etage complet (module compact) : L1w, L1e (D) a la base, L1r (R), Hw, He (H) au niveau des raffineries, L3w, L3m,
  //    L3e (T et B3) entre B2 et B3 ; demi-etage : L1 (D), Lr (R), He (H), L3e (T), L3w (B3) ; S (chaine verticale au
  //    sud) et F (chaine au nord-est, pompes des colonnes de carburant) a +25 m ;
  //  - au-dessus des extracteurs : « eau bas », relie au S de l'etage 1 ;
  //  - etages de generateurs (gardes) : relies a la chaine F par un relais entre l'etage 3 et les generateurs ;
  //  - arrivee : poteaux du 21/11 (gardes), le dernier relie au S de l'etage 1.
  async courant() {
    etiquettes(TAG, 'role:courant');
    const P = {};
    for (const L of etages()) {
      const e = L.nom;
      Object.assign(P, L.t === 'complet' ? {
        [e + ' L1w']: { x: dx(60000), y: YS - 5600, z: L.Z1 }, [e + ' L1e']: { x: dx(67000), y: YS - 5600, z: L.Z1 },
        [e + ' L1r']: { x: dx(59800), y: YS - 5600, z: L.Z0 }, [e + ' Hw']: { x: dx(61500), y: YS - 5600, z: L.Z0 },
        [e + ' He']: { x: dx(69000), y: YS - 5600, z: L.Z0 },
        [e + ' L3w']: { x: dx(58500), y: YS - 9700, z: L.Z1 }, [e + ' L3m']: { x: dx(64000), y: YS - 9700, z: L.Z1 },
        [e + ' L3e']: { x: dx(70000), y: YS - 9700, z: L.Z1 },
      } : {
        [e + ' L1']: { x: dx(68000), y: YS - 5600, z: L.Z1 }, [e + ' Lr']: { x: dx(67000), y: YS - 5600, z: L.Z0 },
        [e + ' He']: { x: dx(70500), y: YS - 5600, z: L.Z0 }, [e + ' L3e']: { x: dx(71000), y: YS - 9700, z: L.Z1 },
        [e + ' L3w']: { x: dx(67200), y: YS - 9700, z: L.Z1 },
      });
      P[e + ' S'] = { x: X_S, y: Y_S, z: L.Z1 + 2500 };
      P[e + ' F'] = { x: X_F, y: Y_F, z: L.Z1 + 2500 };
    }
    // au-dessus des extracteurs (sommet ~15 m) et sous l'etage 1, entre les colonnes d'eau 2 et 3
    P['eau bas'] = { x: (XX[2] + XX[3]) / 2, y: Y_S, z: ZW + 1600 };
    // broyeur du pied du caoutchouc (a l'est)
    P['extrants est'] = { x: X_F, y: Y_S, z: NIV[0].Z0 + 800 };
    // relais F entre l'etage 3 et le premier etage de generateurs (cables de 70 m au plus)
    const zF3 = NIV[N - 1].Z1 + 2500, nF = Math.ceil((ZG[0] - zF3) / 6000);
    for (let i = 1; i < nF; i++) P['F relais ' + i] = { x: X_F, y: Y_F, z: Math.round(zF3 + (i * (ZG[0] - zF3)) / nF) };
    const nArr = Math.max(0, ...Object.keys(st.actors).filter((k) => /^poteau arrivee \d+$/.test(k)).map((k) => Number(k.split(' ').pop())));
    if (!nArr) throw new Error('poteaux d\'arrivee du 21/11 absents de l\'etat');
    for (const [nm, at] of Object.entries(P)) await build('poteau ' + nm, REC.pole, at, 0);
    const p = (nm) => A('poteau ' + nm);
    const plan = [['e1 S', p('arrivee ' + nArr)], ['eau bas', p('e1 S')]];
    const EL = etages();
    for (const [i, L] of EL.entries()) {
      const e = L.nom, a = (s) => A(e + ' ' + s), { KH, TH, KR, KD, KT, K3, T3 } = L.M;
      if (i > 0) plan.push([e + ' S', p(EL[i - 1].nom + ' S')], [e + ' F', p(EL[i - 1].nom + ' F')]);
      if (L.t === 'complet') {
        plan.push([e + ' L1e', p(e + ' S')], [e + ' L1w', p(e + ' L1e')], [e + ' L1r', p(e + ' L1w')], [e + ' Hw', p(e + ' L1r')],
          [e + ' He', p(e + ' L1e')], [e + ' L3e', p(e + ' L1e')], [e + ' L3m', p(e + ' L3e')], [e + ' L3w', p(e + ' L1w')]);
        if (i === 0) plan.push([e + ' F', p(e + ' L3e')]);
        KH.forEach((k) => plan.push([e + (k < 8 ? ' He' : ' Hw'), a('H ' + k + ' ' + TH(k))]));
        KR.forEach((k) => plan.push([e + ' L1r', a('R ' + k)]));
        plan.push([e + ' L1w', a('pompe eau')]);
        KD.forEach((j) => plan.push([e + ' L1e', a('D ' + j)]));
        const pT = (k) => e + (k < 3 ? ' L3e' : k < 7 ? ' L3m' : ' L3w');
        KT.forEach((k) => plan.push([pT(k), a('T ' + k)]));
        K3.forEach((k) => plan.push([pT(k), a('B3 ' + k + ' ' + T3(k))]));
      } else {
        plan.push([e + ' L1', p(e + ' S')], [e + ' Lr', p(e + ' L1')], [e + ' He', p(e + ' Lr')], [e + ' L3e', p(e + ' L1')], [e + ' L3w', p(e + ' L3e')]);
        if (i === 0) plan.push([e + ' F', p(e + ' L3e')]);
        KH.forEach((k) => plan.push([e + ' He', a('H ' + k + ' ' + TH(k))]));
        KR.forEach((k) => plan.push([e + ' Lr', a('R ' + k)]));
        plan.push([e + ' Lr', a('pompe eau')]);
        KD.forEach((j) => plan.push([e + ' L1', a('D ' + j)]));
        KT.forEach((k) => plan.push([e + ' L3e', a('T ' + k)]));
        K3.forEach((k) => plan.push([e + ' L3w', a('B3 ' + k + ' ' + T3(k))]));
      }
    }
    // broyeurs du pied (extrants), extracteurs
    plan.push(['e1 L3w', A('broyeur ouest')], ['extrants est', p('e1 S')], ['extrants est', A('broyeur est')]);
    XX.forEach((x, i) => plan.push(['eau bas', A('extracteur ' + i)]));
    // chaine F -> generateurs : relais, puis g1 F (les cables des etages de generateurs entre eux sont gardes)
    let prev = EL[EL.length - 1].nom + ' F';
    for (let i = 1; i < nF; i++) { plan.push(['F relais ' + i, p(prev)]); prev = 'F relais ' + i; }
    plan.push(['g1 F', p(prev)]);
    // pompes des colonnes (posees) : au poteau S, F ou « eau bas » le plus proche qui a encore une place
    const count = {};
    const compte = (a, b) => {
      count[a] = (count[a] || 0) + 1;
      const kb = isPlan(b) ? (b.slice(5).startsWith('poteau ') ? b.slice(5) : null) : Object.keys(st.actors).find((k) => k.startsWith('poteau ') && st.actors[k] === b);
      if (kb) count[kb.slice(7)] = (count[kb.slice(7)] || 0) + 1;
    };
    for (const k of Object.keys(st.wires)) { const [a] = k.split(' > '); count[a] = (count[a] || 0) + 1; }
    for (const [a, b] of plan) compte(a, b);
    if (!DRY) {
      // poteaux F des etages de generateurs (gardes) : candidats pour les pompes hautes des colonnes de carburant ; leurs
      // cables lus en jeu, plus ceux du plan pas encore poses
      const PG = {};
      for (const [j] of ZG.entries()) {
        const nm = 'g' + (j + 1) + ' F', act = A('poteau ' + nm);
        if (!act || isPlan(act)) continue;
        PG[nm] = (await call('pose', act)).location;
        const pend = plan.filter(([a, b]) => (a === nm || b === act) && !st.wires[a + ' > ' + short(b)]).length;
        count[nm] = (await call('power', act)).wires + pend;
      }
      for (const [key, act] of Object.entries(st.actors).filter(([k]) => / pompe \d+$/.test(k))) {
        if (Object.keys(st.wires).some((w) => w.endsWith(' > ' + short(act)))) continue;
        const l = (await call('pose', act)).location;
        const cands = Object.entries(Object.assign({}, P, PG)).filter(([nm]) => (/ (S|F)$|^F relais /.test(nm) || nm === 'eau bas') && (count[nm] || 0) < 10)
          .map(([nm, at]) => ({ nm, d: Math.hypot(at.x - l.x, at.y - l.y, at.z - l.z) })).filter((q) => q.d < 6500).sort((u, v) => u.d - v.d);
        if (!cands.length) {
          const proches = Object.entries(Object.assign({}, P, PG)).filter(([nm]) => / (S|F)$|^F relais /.test(nm) || nm === 'eau bas')
            .map(([nm, at]) => nm + ' ' + Math.round(Math.hypot(at.x - l.x, at.y - l.y, at.z - l.z) / 100) + ' m (' + (count[nm] || 0) + ')').sort((u, v) => parseInt(u.split(' ').slice(-3)[0], 10) - parseInt(v.split(' ').slice(-3)[0], 10));
          throw new Error(key + ' (' + Math.round(l.z / 100) + ' m) : aucun poteau a moins de 65 m avec une place ; ' + proches.slice(0, 8).join(', '));
        }
        plan.push([cands[0].nm, act]); compte(cands[0].nm, act);
      }
    }
    const over = Object.entries(count).filter(([, v]) => v > 10);
    if (over.length) throw new Error('poteaux trop charges : ' + JSON.stringify(over));
    for (const [a, b] of plan) {
      const key = a + ' > ' + (b ? short(b) : '?');
      if (st.wires[key]) continue;
      if (!p(a) || !b) { console.log(('cable ' + key).padEnd(44), 'saute (bout absent)'); continue; }
      if (DRY && (isPlan(p(a)) || isPlan(b))) { PLAN_WIRES.push({ key, from: p(a), to: b }); continue; }
      exigeV3();
      const r = await call('wire', p(a), b, { dryRun: DRY });
      report('cable ' + key, r);
      if (r.built) { st.wires[key] = r.actor || true; save(); }
    }
  },

  // Arrivee du courant par l'ouest : les poteaux 6 a 8 du 21/11 (x 150 000 .. 150 700, -68 m) tombent dans les etages
  // complets ; nouveaux poteaux O1..O6 a l'ouest de la tour (x 140 500, a la hauteur de l'arrivee), du poteau 5 au poteau 9,
  // poses et raccordes avant le retrait des anciens (le reseau electrique cede : feedback reseaux-adaptent)
  async arriveeOuest() {
    etiquettes(TAG, 'role:courant');
    const z = -6825, O = [[144500, 208000], [140500, 211500], [140500, 217000], [140500, 222500], [140500, 228000], [145800, 229800]];
    for (const [i, [x, y]] of O.entries()) await build('poteau arrivee O' + (i + 1), REC.pole, { x, y, z }, 0);
    const p = (nm) => A('poteau ' + nm);
    const plan = [['arrivee O1', p('arrivee 5')]].concat(O.slice(1).map((q, i) => ['arrivee O' + (i + 2), p('arrivee O' + (i + 1))]), [['arrivee 9', p('arrivee O6')]]);
    for (const [a, b] of plan) {
      const key = a + ' > ' + (b ? short(b) : '?');
      if (st.wires[key]) continue;
      if (DRY && (isPlan(p(a)) || isPlan(b))) { PLAN_WIRES.push({ key, from: p(a), to: b }); console.log(('cable ' + key).padEnd(44), 'a poser'); continue; }
      const r = await call('wire', p(a), b, { dryRun: DRY });
      report('cable ' + key, r);
      if (r.built) { st.wires[key] = r.actor || true; save(); }
    }
    if (DRY) return;
    const pw = await call('power', p('arrivee 9'));
    if (!(pw.circuitId >= 0)) throw new Error('arrivee 9 sans circuit apres le detour');
    for (const n of [6, 7, 8]) {
      const k = 'poteau arrivee ' + n, act = st.actors[k];
      if (!act) continue;
      await call('dismantle', act, true);
      console.log('retire', k, short(act));
      delete st.actors[k];
      for (const w of Object.keys(st.wires)) if (w.startsWith('arrivee ' + n + ' > ') || w.endsWith(' > ' + short(act))) delete st.wires[w];
      save();
    }
    console.log('arrivee 9 : circuit', pw.circuitId);
  },

  // Toutes les phases dans l'ordre, zone chargee par une source de streaming ; a blanc (--dry), puis controle du plan
  async tout() {
    const ORDRE = ['extracteurs', 'etages', 'colonnesEau', 'colonnesFusee', 'pompes', 'eclats', 'extrants', 'courant'];
    const src = await require('./tracer').loadArea(ZONE);
    try {
      for (const ph of ORDRE) { console.log('=== ' + ph); await PHASES[ph](); }
    } finally { await call('streamingSourceRemove', src); }
    if (DRY) {
      fs.writeFileSync(PLAN_FILE, JSON.stringify({ PLAN, PLAN_LINKS, PLAN_WIRES }) + '\n');
      await PHASES.controle();
    }
  },

  // Controle du plan releve a blanc :
  //  - refus du jeu, piece par piece, contre l'existant (tant que l'ancienne tour est debout, ses pieces bloquent la
  //    nouvelle : refus par chevauchement attendus) ;
  //  - chevauchements entre pieces neuves (boites de clearance du jeu, sans les aides au raccord excludeForSnapping ;
  //    AABB monde, exactes aux caps multiples de 90 deg ; jonctions debout comptees a plat) ;
  //  - liaisons, d'un connecteur a l'autre : convoyeurs et tuyaux de 56 m au plus, ascenseurs de 4 a 48 m a la verticale ;
  //  - croisements entre liaisons et traversees de batiments ; cables de 70 m au plus ;
  //  - rien de neuf sous le sommet des extracteurs, hors extracteurs, relais A et poteau « eau bas ».
  async controle() {
    if (!DRY) throw new Error('controle : seulement a blanc (node fusee-tour.js tout --dry, ou controle --dry sur le dernier plan releve)');
    if (!Object.keys(PLAN).length) {
      if (!fs.existsSync(PLAN_FILE)) throw new Error('pas de plan releve : node fusee-tour.js tout --dry');
      const f = JSON.parse(fs.readFileSync(PLAN_FILE, 'utf8'));
      Object.assign(PLAN, f.PLAN); PLAN_LINKS.push(...f.PLAN_LINKS); PLAN_WIRES.push(...f.PLAN_WIRES);
    }
    const CLEAR = require(path.join(__dirname, '..', '..', '..', '..', 'data', 'clearanceData.json'));
    const cls = (recipe) => recipe.replace(/^Recipe_/, 'Build_');
    const rot = (v, yaw) => { const a = (yaw * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z }; };
    const m = (n) => (n / 100).toFixed(1);
    const refus = Object.entries(PLAN).filter(([, p]) => p.blocking.length);
    console.log('\n=== CONTROLE tour : ' + Object.keys(PLAN).length + ' pieces, ' + PLAN_LINKS.length + ' liaisons, ' + PLAN_WIRES.length + ' cables');
    console.log('refus du jeu (contre l\'existant) :', refus.length ? refus.length : 'aucun');
    const motifs = {};
    for (const [, p] of refus) for (const b of p.blocking) motifs[b] = (motifs[b] || 0) + 1;
    if (refus.length) console.log('   motifs :', JSON.stringify(motifs));
    for (const [k, p] of refus.filter(([, q]) => q.blocking.some((b) => !/Encroaching|Clearance|Overlap/i.test(b))).slice(0, 40)) console.log('   ', k, p.blocking.join(','));
    const boxes = [];
    for (const [key, p] of Object.entries(PLAN)) {
      const c = CLEAR[cls(p.recipe)];
      if (!c) continue;
      for (const b of c.boxes.filter((q) => !q.excludeForSnapping)) {
        const rt = b.relativeTransform || {}, t = rt.translation || { x: 0, y: 0, z: 0 };
        const ryaw = rt.rotation ? (2 * Math.atan2(rt.rotation.z, rt.rotation.w) * 180) / Math.PI : 0;
        const pts = [];
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          const l = rot({ x, y, z }, ryaw), w = rot({ x: l.x + t.x, y: l.y + t.y, z: l.z + t.z }, p.yaw);
          pts.push({ x: p.at.x + w.x, y: p.at.y + w.y, z: p.at.z + w.z });
        }
        const mn = {}, mx = {};
        for (const a of ['x', 'y', 'z']) { mn[a] = Math.min(...pts.map((q) => q[a])); mx[a] = Math.max(...pts.map((q) => q[a])); }
        boxes.push({ key, soft: b.type === 'CT_Soft', mn, mx });
      }
    }
    const pairs = new Map();
    const sorted = [...boxes].sort((a, b) => a.mn.x - b.mn.x);
    for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length && sorted[j].mn.x < sorted[i].mx.x; j++) {
      const a = sorted[i], b = sorted[j];
      if (a.key === b.key) continue;
      const d = ['x', 'y', 'z'].map((q) => Math.min(a.mx[q], b.mx[q]) - Math.max(a.mn[q], b.mn[q]));
      if (d.some((v) => v <= 1)) continue;
      const k = a.key < b.key ? a.key + ' | ' + b.key : b.key + ' | ' + a.key;
      const depth = Math.min(...d), e = pairs.get(k);
      if (!e || depth > e.depth) pairs.set(k, { depth, soft: a.soft || b.soft });
    }
    const hard = [...pairs].filter(([, e]) => !e.soft), soft = [...pairs].filter(([, e]) => e.soft);
    console.log('chevauchements entre pieces neuves : ' + hard.length + ' entre boites dures, ' + soft.length + ' avec une boite souple');
    for (const [k, e] of hard.concat(soft).sort((a, b) => b[1].depth - a[1].depth).slice(0, 40)) console.log('   ', (e.soft ? 'souple ' : 'DURE   ') + m(e.depth) + ' m', k);
    const ext = { x0: Math.min(...boxes.map((b) => b.mn.x)), x1: Math.max(...boxes.map((b) => b.mx.x)), y0: Math.min(...boxes.map((b) => b.mn.y)), y1: Math.max(...boxes.map((b) => b.mx.y)), z0: Math.min(...boxes.map((b) => b.mn.z)), z1: Math.max(...boxes.map((b) => b.mx.z)) };
    console.log('emprise : x ' + Math.round(ext.x0) + ' .. ' + Math.round(ext.x1) + ' (' + m(ext.x1 - ext.x0) + ' m), y ' + Math.round(ext.y0) + ' .. ' + Math.round(ext.y1) + ' (' + m(ext.y1 - ext.y0) + ' m), z ' + m(ext.z0) + ' .. ' + m(ext.z1) + ' m');
    const bas = boxes.filter((b) => b.mn.z < ZW + 1550 && !/^(extracteur |eau \d relais A|poteau eau bas)/.test(b.key)).map((b) => b.key);
    console.log('pieces neuves sous le sommet des extracteurs (' + m(ZW + 1550) + ' m) :', bas.length ? [...new Set(bas)].join(', ') : 'aucune');
    const CACHE = path.join(__dirname, 'cache', 'connecteurs.json');
    const OFF = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
    const offsets = async (c) => {
      if (OFF[c] !== undefined) return OFF[c];
      const it = ((await call('scan', c, null, 0, 1, {})).items || [])[0];
      if (!it) return (OFF[c] = null);
      const pose = await call('pose', it.path), cs = await call('connections', it.path);
      OFF[c] = {};
      for (const k of cs) OFF[c][k.name] = rot({ x: k.location.x - pose.location.x, y: k.location.y - pose.location.y, z: k.location.z - pose.location.z }, -(pose.rotation.yaw || 0));
      fs.mkdirSync(path.dirname(CACHE), { recursive: true });
      fs.writeFileSync(CACHE, JSON.stringify(OFF, null, 1) + '\n');
      return OFF[c];
    };
    // jonction debout : connecteurs a 1 m du centre, dans l'axe (DEBOUT)
    const DEB = { NS: { Connection0: { x: 0, y: 100, z: 0 }, Connection1: { x: 0, y: -100, z: 0 }, Connection2: { x: 0, y: 0, z: 100 }, Connection3: { x: 0, y: 0, z: -100 } },
      EO: { Connection0: { x: -100, y: 0, z: 0 }, Connection1: { x: 100, y: 0, z: 0 }, Connection2: { x: 0, y: 0, z: 100 }, Connection3: { x: 0, y: 0, z: -100 } } };
    const at = async (ref, name) => {
      if (isPlan(ref)) {
        const p = PLAN[ref.slice(5)];
        if (p.roll === -90) { const o = DEB[p.yaw === -90 ? 'NS' : 'EO'][name]; if (o) return { pos: { x: p.at.x + o.x, y: p.at.y + o.y, z: p.at.z + o.z } }; }
        const o = await offsets(cls(p.recipe));
        if (!o || !o[name]) return { pos: p.at, approx: true };
        const w = rot(o[name], p.yaw);
        return { pos: { x: p.at.x + w.x, y: p.at.y + w.y, z: p.at.z + w.z } };
      }
      const c = (await call('connections', ref)).find((k) => k.name === name);
      return c ? { pos: c.location } : { pos: (await call('pose', ref)).location, approx: true };
    };
    const bad = [], segs = [];
    let approx = 0;
    for (const l of PLAN_LINKS) {
      const a = await at(l.from, l.fromName), b = await at(l.to, l.toName);
      if (a.approx || b.approx) approx++;
      segs.push({ key: l.key, kind: /Lift/.test(l.recipe) ? 'lift' : /Pipeline/.test(l.recipe) ? 'pipe' : 'belt', a: a.pos, b: b.pos, ends: [l.from, l.to] });
      const dh = Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y), dz = Math.abs(b.pos.z - a.pos.z), L = Math.hypot(dh, dz);
      // ascenseur : bouts empiles (3 m au plus) ou face a face (6 m, colonne au milieu)
      if (/Lift/.test(l.recipe)) { if (dz < 400 || dz > 4800 || (dh > 300 && Math.abs(dh - 600) > 50)) bad.push(l.key + ' : ascenseur de ' + m(dz) + ' m, decale de ' + m(dh) + ' m'); continue; }
      if (L > 5600) bad.push(l.key + ' : ' + m(L) + ' m (56 au plus)');
      if (L < 50) bad.push(l.key + ' : ' + m(L) + ' m (trop court)');
    }
    const pts = (s) => { const L = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y, s.b.z - s.a.z), n = Math.max(1, Math.ceil(L / 100)); return range(n + 1).map((i) => ({ x: s.a.x + ((s.b.x - s.a.x) * i) / n, y: s.a.y + ((s.b.y - s.a.y) * i) / n, z: s.a.z + ((s.b.z - s.a.z) * i) / n })); };
    for (const s of segs) {
      s.p = pts(s);
      s.mn = { x: Math.min(s.a.x, s.b.x), y: Math.min(s.a.y, s.b.y), z: Math.min(s.a.z, s.b.z) };
      s.mx = { x: Math.max(s.a.x, s.b.x), y: Math.max(s.a.y, s.b.y), z: Math.max(s.a.z, s.b.z) };
    }
    const cross = [];
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const s = segs[i], t = segs[j];
      if (s.ends.some((e) => t.ends.includes(e))) continue;
      if (s.mn.x > t.mx.x + 300 || t.mn.x > s.mx.x + 300 || s.mn.y > t.mx.y + 300 || t.mn.y > s.mx.y + 300 || s.mn.z > t.mx.z + 900 || t.mn.z > s.mx.z + 900) continue;
      const pipeBelt = (s.kind === 'pipe') !== (t.kind === 'pipe');
      let worst = null;
      for (const p of s.p) for (const q of t.p) {
        const dh = Math.hypot(p.x - q.x, p.y - q.y), d = Math.hypot(dh, p.z - q.z);
        if (pipeBelt) {
          const pipe = s.kind === 'pipe' ? p : q, belt = s.kind === 'pipe' ? q : p, up = pipe.z - belt.z;
          if (dh < 200 && up >= 0 && up < 200 && (!worst || up < worst.v)) worst = { v: up, what: 'tuyau ' + m(up) + ' m au-dessus d\'un convoyeur' };
        } else {
          const lim = s.kind === 'pipe' ? 100 : 120;
          if (d < lim && (!worst || d < worst.v)) worst = { v: d, what: (s.kind === 'pipe' ? 'tuyaux' : 'convoyeurs') + ' a ' + m(d) + ' m' };
        }
      }
      if (worst) cross.push(s.key + ' / ' + t.key + ' : ' + worst.what);
    }
    const hardBoxes = boxes.filter((b) => !b.soft);
    for (const s of segs) {
      const own = new Set(s.ends.filter(isPlan).map((e) => e.slice(5)));
      const inner = s.p.filter((p) => Math.hypot(p.x - s.a.x, p.y - s.a.y, p.z - s.a.z) > 200 && Math.hypot(p.x - s.b.x, p.y - s.b.y, p.z - s.b.z) > 200);
      const hit = hardBoxes.find((b) => !own.has(b.key) && inner.some((p) => p.x > b.mn.x && p.x < b.mx.x && p.y > b.mn.y && p.y < b.mx.y && p.z > b.mn.z && p.z < b.mx.z));
      if (hit) cross.push(s.key + ' : traverse ' + hit.key);
    }
    console.log('croisements entre liaisons et traversees de batiments :', cross.length ? cross.length : 'aucun');
    for (const s of cross.slice(0, 60)) console.log('   ', s);
    console.log('liaisons a controler :', bad.length ? bad.length : 'aucune', approx ? '(' + approx + ' bouts au centre du batiment, connecteur non lu)' : '');
    for (const s of bad.slice(0, 40)) console.log('   ', s);
    const longs = [];
    for (const w of PLAN_WIRES) {
      const a = isPlan(w.from) ? PLAN[w.from.slice(5)].at : (await call('pose', w.from)).location;
      const b = isPlan(w.to) ? PLAN[w.to.slice(5)].at : (await call('pose', w.to)).location;
      const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (L > 7000) longs.push(w.key + ' : ' + m(L) + ' m');
    }
    console.log('cables de plus de 70 m :', longs.length ? longs.length : 'aucun');
    for (const s of longs) console.log('   ', s);
  },

  async verifie() {
    let libres = 0;
    for (const [key, a] of Object.entries(st.actors)) {
      const conns = await call('connections', a);
      const free = conns.filter((c) => !c.connected && !/Power/.test(c.name)).map((c) => c.name);
      libres += free.length;
      if (free.length) console.log(key.padEnd(44), 'libres :', free.join(' '));
    }
    console.log(Object.keys(st.actors).length, 'acteurs,', Object.keys(st.links).length, 'liaisons,', libres, 'connecteurs libres');
  },
};

const phase = process.argv[2];
if (!PHASES[phase]) {
  console.error('usage : node fusee-tour.js <' + Object.keys(PHASES).join('|') + '> [--etages=1,2] [--dry]');
  process.exit(2);
}
PHASES[phase]().then(() => save()).catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
