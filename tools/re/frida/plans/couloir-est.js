// Couloir est des modules de carburant : petrole, azote et charbon par un seul sens (utilisateur, 31/10/2026 : « pour le
// crud oil j'y comprends rien essaye de faire un truc propre et mettre en place un couloir de distribution clair »,
// « pareil pour l'azote, ca rentre d'un cote, ca ressort de l'autre », « go pour le schema petrole azote charbon ») :
// tout ce qui vient de l'exterieur monte dans la colonne du couloir est et en sort devant la tete de la rangee de chaque
// module qui le consomme. Colonne en x 752, contre les modules (utilisateur, 31/10/2026 : « rapprocher bien plus le
// couloir est des modules, et reorganiser un peu le souffre » ; d'abord posee en x 776) : la face est des machines est en
// x 739, le couloir interne du module en x 744 (tete de l'azote des N, bout du carburant des T, colonne basse).
// Schema : plan-couloirs-carburant.html (« Petrole, azote, charbon : schema de raccordement »).
//  - colonne : poteaux empilables jusqu'a l'etage 6 (soufre etage 1, accroche -14 m ; charbon etage 6, -4 m ; 2 a 5
//    libres), supports de tuyau empilables au-dessus, tournes contre le sens de marche (etage 1 azote -1,25 m, 2 petrole
//    C des modules 3 a 5 +0,75 m, 3 petrole du module 1 +2,75 m, 4 petrole du module 2 +4,75 m, 5 petrole D +6,75 m ;
//    C et D : petrole-fuel-3-5.js), colonnes c0 a c6 (y -2 710 a -2 950, pas de 40 m) ;
//    poteaux notes aussi dans l'etat de pile-convoyeurs.js (pile carburant-est) ;
//  - prises des convoyeurs a cote de la colonne (x 748) : un repartiteur fait 2,6 m de haut, les etages 2 m ; dans la
//    colonne il toucherait les convoyeurs des etages voisins. La ligne sort de la colonne devant le module, passe par
//    ses repartiteurs (sortie ouest vers la tete de la rangee) et y rentre ; les jonctions de tuyau (petites) restent dans
//    la colonne ;
//  - traverse sud (y -2 694, x 540 a 740) : un poteau (charbon, -4 m) et un support (azote, -1,25 m) par colonne ;
//  - charbon : sortie haute du conteneur de la gare N266 E53 -> relais -> ascenseur de 12 m -> traverse -> etage 6 ->
//    un repartiteur par module -> premier repartiteur des nitro N ;
//  - soufre : une ligne commune (la foreuse pure donne 1 200/min, ~820 pour deux modules) : haut de la montee de soufre
//    (fusionneur en x 766) -> etage 1 -> deux repartiteurs par module -> premiers repartiteurs des T et des N ;
//  - azote : tampon de la gare -> traverse -> etage 1 -> jonction devant chaque module -> entree sud de la tete de
//    l'azote des N (couloir interne, x 744) ;
//  - petrole : pompe du sud par y -2 360 et x 776 (-12 m), pompe de l'ouest par le trace du routeur (montee de 22 m pour
//    passer la butte vers x 300), y -2 363 et x 776 (-7 m) ; montees verticales en x 776 au pied du couloir (jonctions
//    debout, pompe Mk1), etages 3 et 4 ; une jonction devant la tete de chaque module -> bout est de sa ligne H ;
//  - demontage : anciennes lignes, retrouvees en suivant leurs raccords depuis un bout, jusqu'aux pieces gardees ;
//  - deplacer : la colonne de x 776 et ses lignes, les montees de soufre et les arrivees en x 760-770, demontees.
//  - module3 (14/11/2026) : colonnes c7 a c10 et prises du module 3 (petrole C, soufre S2, charbon, azote N2b).
//  - module4 (14/11/2026) : colonnes c11 a c14 et prises du module 4 (petrole D, soufre S2, charbon, azote N2b).
//  - module5 (14/11/2026) : colonnes c15 a c18 et prises du module 5 (petroles A et B prolonges, soufre S2, charbon,
//    azote N2b) ; petroleC5 : marge de C (sortie nord de sa prise du module 3) vers le module 5.
// node couloir-est.js <colonnes|traverse|charbon|soufre|azote|petroleA|petroleB|demontage|deplacer|module3|module4|module5|petroleC5|verifie> [--dry]
// Etat : couloir-est-state.json (non versionne).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PR = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'couloir-est-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['poteaux', 'supports', 'pieces', 'liens', 'demonte']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PILE = path.join(__dirname, 'pile-carburant-est-state.json'), PILE_PLAN = path.join(__dirname, 'layouts', 'pile-carburant-est.json');
const M1 = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'carburant-fusee-m1-state.json'), 'utf8'));
const M2 = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'carburant-fusee-m2-state.json'), 'utf8'));
const G = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'gares-carburant-state.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const REC = {
  pole: 'Recipe_ConveyorPoleStackable_C', support: 'Recipe_PipeSupportStackable_C', belt: 'Recipe_ConveyorBeltMk6_C',
  lift: 'Recipe_ConveyorLiftMk6_C', merger: 'Recipe_ConveyorAttachmentMerger_C', splitter: 'Recipe_ConveyorAttachmentSplitter_C',
  pipe: 'Recipe_PipelineMK2_C', junction: 'Recipe_PipelineJunction_Cross_C', pump1: 'Recipe_PipelinePump_C', pump2: 'Recipe_PipelinePumpMk2_C',
};
const SOFT = 'FGCDEncroachingSoftClearance', AIR = 'FGCDInvalidFloor';

// --- geometrie --------------------------------------------------------------------------------------------------------
const XC = 75200;                                                        // colonne du couloir est
const XP = 74800;                                                        // prises des convoyeurs, a cote de la colonne
const XAM = 77600;                                                       // amenee du petrole et ses montees
// c0 .. c6 ; c7 .. c10 (module 3, 14/11/2026) : c3 .. c6 decales de 162 m (pas des modules), memes positions relatives ;
// c11 .. c14 (module 4) : c7 .. c10 decales de 162 m ; c15 .. c18 (module 5) : c11 .. c14 decales de 162 m
const YC = [-271000, -275000, -279000, -283000, -287000, -291000, -295000, -299200, -303200, -307200, -311200,
  -315400, -319400, -323400, -327400, -331600, -335600, -339600, -343600];
const POLE0 = -1700, LEVEL = 200, SNAP_P = 300, SNAP_S = 375;            // pied du 1er poteau ; etages de 2 m
const NPOLES = 6, ZCH = POLE0 + LEVEL * (NPOLES - 1) + SNAP_P;           // charbon : accroche de l'etage 6 (-4 m)
const ZSO = POLE0 + SNAP_P, ZSO_TETE = -1600;                            // soufre : etage 1 (-14 m) ; tetes des rangees (-16 m)
const SUP0 = POLE0 + LEVEL * NPOLES;                                     // pied du 1er support (-5 m)
const zSup = (e) => SUP0 + LEVEL * (e - 1) + SNAP_S;                      // accroche du support d'etage e
// etages 2 et 5 : petroles C et D des modules 3 a 5 (petrole-fuel-3-5.js, 13/11/2026), 6 : azote N2b des modules 3 a 5
// (azote-fuel-3-5.js, entree dans la colonne entre c0 et c1), poses jusqu'a c6 en attente
const ETAGE = { azote: 1, petroleC: 2, petrole1: 3, petrole2: 4, petroleD: 5, azote2: 6 };
// supports par colonne : c0..c6 jusqu'a l'etage 6 (avant le 13/11/2026 : c0..c5 jusqu'a l'etage 4, c6 l'azote seul)
const NSUP = YC.map(() => 6);
const YT = -269400, XT = [54000, 58000, 62000, 66000, 70000, 74000];     // traverse sud
const ZT_POLE = ZCH - SNAP_P, ZT_SUP = zSup(1) - SNAP_S;                  // pied du poteau (-7 m) et du support (-5 m)
// prises devant les modules, sorties vers l'ouest. Tuyaux : jonction dans la colonne, apres la colonne 'apres'.
// Convoyeurs : repartiteurs en x XP, aux y des tetes des rangees (T : y de la ligne sud de B2, N : de B3) ; la ligne
// sort de la colonne 'sort', rentre dans la colonne 'rentre' (absente : fin de ligne).
const PRISE = {
  azote1: { y: -280600, apres: 2 }, azote2: { y: -296800, apres: 6 },
  petrole1: { y: -278400, apres: 1 }, petrole2: { y: -294600, apres: 5 },
};
// convoyeurs : repartiteur dans la colonne (cap -90, sortie ouest), entre la colonne 'apres' et la suivante, comme les
// lignes partagees du couloir du nucleaire (utilisateur, 31/10/2026 : « pourquoi tu fais ce decrochage ? tu viens de
// poser des centaines de splitter sur convoyeur pour le nuke ») ; soufre : une seule prise par module, vers le
// repartiteur du module (x XD, entre les tetes des T et des N) : « un seul point de distribution pour l'ensemble du
// module, comme ca on sait exactement ce qu'un module consomme »
const PRISES_SOUFRE = [{ m: 1, y: -280100, apres: 2 }, { m: 2, y: -296300, apres: 6 }];
const PRISES_CHARBON = [{ m: 1, y: -281600, apres: 2 }, { m: 2, y: -297800, apres: 6 }];
const XD = 74600;                                                        // repartiteur du soufre du module
// haut de la montee de soufre (766 ; -2 690 ; -8 m) : fusionneur prioritaire depuis le 13/11/2026 (priorite au sud,
// fusionneur-prioritaire.js ; avant : Build_ConveyorAttachmentMerger_C_2146519787)
const SOUFRE_HAUT = PR + 'Build_ConveyorAttachmentMergerPriority_C_2146889040';
// petrole : montees verticales au pied du couloir ; amenee
const YMA = -267000, YMB = -266000;                                      // montees : pompe du sud, pompe de l'ouest
const ZA = -1200, ZB = -700;                                             // amenee : pompe du sud, pompe de l'ouest
const YRELAIS = [-240500, -245000, -249500, -254000, -258500, -263000];   // relais le long de x 776 (< 45 m)
const COIN_A = PR + 'Build_PipelineJunction_Cross_C_2146495147';         // (732 ; -2 360 ; -12 m) : coin du tuyau du sud
const DEPART_B = PR + 'Build_PipelineJunction_Cross_C_2140645283';       // (122 ; -2 366 ; -9 m) : tuyau de l'ouest
// trace de la pompe de l'ouest (routeur-air.js, 31/10/2026, grille calee sur DEPART_B) : relais ; ^ = haut ou bas d'une
// verticale ; puis vers l'est le long de y -2 363 (-7 m) au-dessus des jonctions du tuyau du sud, jusqu'a x 776
const TRACE_B = '158,-2367,-9 > 194,-2367,-9 > ^194,-2367,13 > 194,-2379,13 > 238,-2379,13 > 282,-2379,13 > 326,-2379,13 > 370,-2379,13 > 414,-2379,13 > 458,-2379,13 > 502,-2379,13 > 546,-2379,13 > ^546,-2379,-7 > 546,-2363,-7';
const XB_EST = [59200, 63800, 68500, 73100, XAM];
// courant des pompes
const POTEAU_PIED = PR + 'Build_PowerPoleMk1_C_2144800804';             // (816 ; -2 627 ; -17 m), 2 places
const POTEAU_OUEST = PR + 'Build_PowerPoleMk1_C_2145643563';            // (177 ; -2 397 ; -15 m), 2 places

// --- outils -----------------------------------------------------------------------------------------------------------
const r0 = (p) => '(' + [p.x, p.y, p.z].map((v) => Math.round(v / 100)).join(' ; ') + ')';
function report(key, r) {
  console.log(key.padEnd(34), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai' : 'NON construit',
    r.blocking && r.blocking.length ? JSON.stringify(r.blocking) : '', r.snapped && r.snapped.some((s) => s === null) ? 'BOUT NON ACCROCHE' : '');
}
// essai a blanc d'abord : seul le degagement souple (et le sol en l'air) est accepte
const autorises = (b) => (b || []).filter((d) => d !== SOFT && d !== AIR);
async function piece(key, recipe, at, yaw, opts) {
  if (st.pieces[key]) return st.pieces[key];
  const o = Object.assign({ ignore: [AIR, SOFT] }, opts || {});
  const pre = await call('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
  if (autorises(pre.blocking).length || DRY) { report(key, pre); if (!DRY) throw new Error(key + ' : refuse'); return 'PLAN:' + key; }
  const r = await call('build', recipe, at, yaw, o);
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  st.pieces[key] = r.actor; save();
  return r.actor;
}
// jonction debout : axe 'NS' (cap -90 : 0 sud, 1 nord, 2 haut, 3 bas) ou 'EO' (cap 0 : 0 ouest, 1 est, 2 haut, 3 bas)
const DEB = { NS: { S: 'Connection0', N: 'Connection1', H: 'Connection2', B: 'Connection3' }, EO: { O: 'Connection0', E: 'Connection1', H: 'Connection2', B: 'Connection3' } };
const PLAT = { O: 'Connection0', E: 'Connection1', S: 'Connection2', N: 'Connection3' };
async function debout(key, at, axe) {
  const a = await piece(key, REC.junction, at, axe === 'NS' ? -90 : 0, { roll: -90 });
  if (DRY || !a || a.startsWith('PLAN:')) return a;
  const cs = await call('connections', a), n = (c) => cs.find((x) => x.name === c).normal;
  if (n(DEB[axe].H).z < 0.9 || n(DEB[axe].B).z > -0.9) throw new Error(key + ' : connecteurs haut / bas inattendus');
  return a;
}
// liaison : de { path, name } a { path, name } ou a un poteau ({ pole, sens : direction de marche a l'arrivee })
async function lien(key, recipe, from, to, opts) {
  if (st.liens[key]) return st.liens[key];
  if (!from.path || !to || (!to.path && !to.pole) || [from.path, to.path, to.pole].some((p) => p && p.startsWith('PLAN:'))) { console.log(key.padEnd(34), 'saute (bout a poser)'); return null; }
  let dest = to, o = Object.assign({}, opts || {});
  if (to.pole) {
    const sn = (await call('connections', to.pole)).find((c) => c.name === 'SnapOnly0');
    dest = { x: sn.location.x - to.sens.x * 30, y: sn.location.y - to.sens.y * 30, z: sn.location.z };
    o.endOnActor = to.pole;
  }
  const pre = await call('belt', recipe, from.path, from.name, dest, Object.assign({}, o, { dryRun: true }));
  if (autorises(pre.blocking).length || DRY) { report(key, pre); if (!DRY) throw new Error(key + ' : refuse'); return null; }
  const r = await call('belt', recipe, from.path, from.name, dest, Object.assign({ ignore: [SOFT] }, o));
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
  st.liens[key] = r.actor; save();
  await sleep(200);
  return r.actor;
}
// bout d'arrivee d'une liaison (depart de la suivante) : { path, name } ; posee de 'from' a 'to', son bout d'arrivee est
// ConveyorAny1 (convoyeur, ascenseur) ou PipelineConnection1 (tuyau), libre tant que la suivante n'est pas posee
async function bout(key) {
  const a = st.liens[key];
  if (!a) return { path: null };
  return { path: a, name: /Pipeline/.test(a) ? 'PipelineConnection1' : 'ConveyorAny1' };
}
const N = { x: 0, y: -1 }, E = { x: 1, y: 0 };
async function pompe(key, recipe, pipeKey, zmin, zmax, poteau) {
  if (!st.pieces[key]) {
    const pipe = st.liens[pipeKey];
    if (!pipe) { console.log(key.padEnd(34), 'saute (tuyau absent)'); return; }
    const pose = await call('pose', pipe), pts = (await call('dump', pipe, 3, 30, ['mSplineData'])).mSplineData;
    const yaw = pose.rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = pose.location;
    const w = pts.map((p) => ({ x: o.x + p.Location.X * c - p.Location.Y * s, y: o.y + p.Location.X * s + p.Location.Y * c, z: o.z + p.Location.Z }));
    let done = null;
    for (let i = 0; i < w.length - 1 && !done; i++) for (let t = 0.05; t < 1 && !done; t += 0.05) {
      const p = { x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t };
      if (p.z < zmin || p.z > zmax) continue;
      const pre = await call('buildAim', recipe, { x: p.x, y: p.y + 300, z: p.z + 300 }, p, { dryRun: true, onActor: pipe });
      if (pre.blocking && pre.blocking.length) continue;
      if (DRY) { console.log(key.padEnd(34), 'essai a', (p.z / 100).toFixed(1), 'm'); return; }
      const r = await call('buildAim', recipe, { x: p.x, y: p.y + 300, z: p.z + 300 }, p, { onActor: pipe });
      report(key, r);
      if (r.built) { st.pieces[key] = r.actor; save(); done = r.actor; }
    }
    if (!done) throw new Error(key + ' : aucun point accepte entre ' + zmin / 100 + ' et ' + zmax / 100 + ' m');
    // le tuyau coupe en deux par la pompe : la cle garde une moitie, l'autre est retrouvee par les raccords
  }
  if (DRY || st.liens['cable ' + key]) return;
  const r = await call('wire', poteau, st.pieces[key], {});
  report('cable ' + key, r);
  if (r.built) { st.liens['cable ' + key] = r.actor || true; save(); }
}

// --- colonnes ---------------------------------------------------------------------------------------------------------
async function empiler(liste, n, x, y, recipe, cap, pied0, label) {
  for (let i = liste.length; i < n; i++) {
    let r;
    if (i === 0) {
      const at = { x, y, z: pied0 };
      const pre = await call('build', recipe, at, cap, { dryRun: true, ignore: [AIR, SOFT] });
      if (autorises(pre.blocking).length || DRY) { report(label + ' ' + (i + 1), pre); if (!DRY) throw new Error(label + ' : refuse'); return; }
      r = await call('build', recipe, at, cap, { ignore: [AIR, SOFT] });
    } else {
      const top = (await call('pose', liste[i - 1])).location.z + (recipe === REC.pole ? SNAP_P : LEVEL);
      const aim = { x, y, z: top };
      const pre = await call('buildAim', recipe, { x, y, z: top + 1000 }, aim, { onActor: liste[i - 1], dryRun: true });
      if (autorises(pre.blocking).length || DRY) { report(label + ' ' + (i + 1), pre); if (!DRY) throw new Error(label + ' : refuse'); return; }
      r = await call('buildAim', recipe, { x, y, z: top + 1000 }, aim, { onActor: liste[i - 1], ignore: [SOFT] });
    }
    report(label + ' ' + (i + 1), r);
    if (!r.built) throw new Error(label + ' ' + (i + 1) + ' : non construit');
    if (i > 0) {
      const p = await call('pose', r.actor), b = await call('pose', liste[i - 1]);
      if (Math.abs(p.location.z - b.location.z - LEVEL) > 5) throw new Error(label + ' ' + (i + 1) + ' : pas empile ' + r0(p.location));
    }
    liste.push(r.actor);
    save();
  }
}
async function colonnes() {
  etiquettes('circuit:couloir-est', 'role:colonne');
  const pile = JSON.parse(fs.readFileSync(PILE, 'utf8')), plan = JSON.parse(fs.readFileSync(PILE_PLAN, 'utf8'));
  for (const [j, y] of YC.entries()) {
    // poteaux : ceux de la pile (pile-convoyeurs.js), completes jusqu'a l'etage 6 ; colonne neuve en l'air
    if (!plan.colonnes[j]) { plan.colonnes[j] = { x: XC, y, base: POLE0 }; if (!DRY) fs.writeFileSync(PILE_PLAN, JSON.stringify(plan, null, 2) + '\n'); }
    const poles = (pile.colonnes[j] = pile.colonnes[j] || []);
    const avant = poles.length;
    await empiler(poles, NPOLES, XC, y, REC.pole, -90, POLE0, 'c' + j + ' poteau');
    if (!DRY && poles.length !== avant) fs.writeFileSync(PILE, JSON.stringify(pile, null, 2) + '\n');
    st.poteaux['c' + j] = poles.slice(); save();
    if (poles.length < NPOLES) return;
    // supports tournes contre le sens de marche (cap 90 pour des lignes vers le nord) : un tuyau se raccorde face a face
    // a l'accroche du support, tournee dans son cap ; dans le sens de marche, chaque tuyau depassait le support et
    // revenait en boucle (essai du 31/10/2026 : 24 m de tuyau pour 20 m au cap de marche, 20 m au cap oppose)
    const sups = (st.supports['c' + j] = st.supports['c' + j] || []);
    await empiler(sups, NSUP[j], XC, y, REC.support, 90, SUP0, 'c' + j + ' support');
    if (sups.length < NSUP[j]) return;
  }
}
async function traverse() {
  etiquettes('circuit:couloir-est', 'role:traverse');
  for (const [i, x] of XT.entries()) {
    const k = 'T' + i;
    const p = (st.poteaux[k] = st.poteaux[k] || []);
    await empiler(p, 1, x, YT, REC.pole, 0, ZT_POLE, k + ' poteau');
    const s = (st.supports[k] = st.supports[k] || []);
    await empiler(s, 1, x, YT, REC.support, 180, ZT_SUP, k + ' support'); // contre le sens de marche (vers l'est), voir colonnes
  }
}
const pole = (k, etage) => (st.poteaux[k] || [])[(etage || 1) - 1] || 'PLAN:' + k;
const sup = (k, etage) => (st.supports[k] || [])[(etage || 1) - 1] || 'PLAN:' + k;

// --- charbon ----------------------------------------------------------------------------------------------------------
async function charbon() {
  etiquettes('circuit:couloir-est-charbon', 'role:ligne');
  const conteneur = PR + 'Build_StorageContainerMk2_C_2145745938'; // tampon du quai q3 de N266 E53 (489 ; -2 681)
  const out2 = (await call('connections', conteneur)).find((c) => c.name === 'Output2');
  if (out2.connected && !st.liens['charbon conteneur > relais']) throw new Error('sortie haute du conteneur deja prise');
  const x0 = Math.round(out2.location.x), z0 = Math.round(out2.location.z);
  const R1 = await piece('charbon relais haut', REC.merger, { x: x0, y: -269300, z: z0 }, -90);
  const R2 = await piece('charbon relais bas', REC.merger, { x: x0, y: -269300, z: ZCH }, 0);
  await lien('charbon conteneur > relais', REC.belt, { path: conteneur, name: 'Output2' }, { path: R1, name: 'Input1' });
  await lien('charbon descente', REC.lift, { path: R1, name: 'Output1' }, { path: R2, name: 'Input3' }, { snapTolerance: 400 });
  // traverse, puis colonne a l'etage 6, un repartiteur par module (premier repartiteur des N)
  let prev = { path: R2, name: 'Output1' };
  for (const [i] of XT.entries()) { await lien('charbon > T' + i, REC.belt, prev, { pole: pole('T' + i), sens: E }); prev = await bout('charbon > T' + i); }
  await colonneConvoyeur('charbon', prev, NPOLES, ZCH, PRISES_CHARBON, async (m, sortie) => {
    await lien('charbon prise ' + m + ' > module ' + m, REC.belt, sortie, { path: (m === 1 ? M1() : M2()).actors['charbon N 0'], name: 'Input1' });
  });
}
// Ligne de convoyeur dans la colonne : de prev (bout avant la colonne c0) d'un poteau a l'autre a l'etage 'etage' ;
// devant chaque module, repartiteur dans la colonne (cap -90 : entree sud, sortie 1 au nord, sortie 3 a l'ouest,
// raccordee par raccord(module, sortie, prise)) ; la ligne continue par la sortie nord jusqu'au module suivant
async function colonneConvoyeur(nom, prev, etage, z, prises, raccord) {
  let j = 0;
  for (const [i, p] of prises.entries()) {
    for (; j <= p.apres; j++) { await lien(nom + ' > c' + j, REC.belt, prev, { pole: pole('c' + j, etage), sens: N }); prev = await bout(nom + ' > c' + j); }
    const S = await piece(nom + ' prise ' + p.m, REC.splitter, { x: XC, y: p.y, z }, -90);
    await lien(nom + ' c' + p.apres + ' > prise ' + p.m, REC.belt, prev, { path: S, name: 'Input1' });
    await raccord(p.m, { path: S, name: 'Output3' }, p);
    if (!prises[i + 1]) return;
    await lien(nom + ' prise ' + p.m + ' > c' + j, REC.belt, { path: S, name: 'Output1' }, { pole: pole('c' + j, etage), sens: N });
    prev = await bout(nom + ' prise ' + p.m + ' > c' + j);
    j++;
  }
}

// --- soufre -----------------------------------------------------------------------------------------------------------
async function soufre() {
  etiquettes('circuit:couloir-est-soufre', 'role:ligne');
  const out = (await call('connections', SOUFRE_HAUT)).find((c) => c.direction === 'output');
  if (out.connected && !st.liens['soufre > c0']) throw new Error('sortie du haut de la montee de soufre deja prise (phase deplacer d\'abord)');
  // une prise par module -> repartiteur du module (cap 180 : entree est ; sortie sud vers la tete des T, nord vers les N)
  await colonneConvoyeur('soufre', { path: SOUFRE_HAUT, name: out.name }, 1, ZSO, PRISES_SOUFRE, async (m, sortie, p) => {
    const T = (m === 1 ? M1() : M2()).actors;
    // a la hauteur de la colonne : 4 m de convoyeur ne descendent pas 2 m (trop raide) ; ses sorties descendent aux tetes
    const D = await piece('soufre distribution ' + m, REC.splitter, { x: XD, y: p.y, z: ZSO }, 180);
    await lien('soufre prise ' + m + ' > distribution', REC.belt, sortie, { path: D, name: 'Input1' });
    await lien('soufre distribution ' + m + ' > T', REC.belt, { path: D, name: 'Output3' }, { path: T['soufre T 0'], name: 'Input1' });
    await lien('soufre distribution ' + m + ' > N', REC.belt, { path: D, name: 'Output2' }, { path: T['soufre N 0'], name: 'Input1' });
  });
}
// Prises des convoyeurs d'abord posees a cote de la colonne (decrochages) : liaisons et repartiteurs au-dela de la
// derniere colonne gardee (charbon c2, soufre c1) demontes, puis reposes avec les repartiteurs dans la colonne
async function prisesColonne() {
  if (!st.demonte['prises a cote de la colonne']) {
    const reL = /^(charbon (c2 > charbon prise 1|prise \d > module \d|charbon prise \d > c\d|> c[3-6]|c6 > charbon prise 2)|soufre (c[15] > soufre prise T \d|prise [TN] \d > module \d|soufre prise [TN] \d > .*|> c[2-6]))$/;
    const reP = /^(charbon prise \d|soufre prise [TN] \d)$/;
    const liens = Object.entries(st.liens).filter(([k]) => reL.test(k)), pieces = Object.entries(st.pieces).filter(([k]) => reP.test(k));
    console.log('a refaire :', liens.length, 'liaisons,', pieces.length, 'repartiteurs');
    if (DRY) { console.log('   ', liens.map(([k]) => k).concat(pieces.map(([k]) => k)).join(' | ')); return; }
    for (const [, a] of liens.concat(pieces)) { try { await call('dismantle', a, true); } catch (e) { console.log('   ', short(a), ': deja absent'); } }
    for (const [k] of liens) delete st.liens[k];
    for (const [k] of pieces) delete st.pieces[k];
    st.demonte['prises a cote de la colonne'] = liens.length + pieces.length; save();
    await sleep(2500);
  }
  for (const ph of [charbon, soufre]) { console.log('--- ' + ph.name); await ph(); }
}

// --- azote ------------------------------------------------------------------------------------------------------------
async function azote() {
  etiquettes('circuit:couloir-est-azote', 'role:conduite');
  const tank = PR + 'Build_IndustrialTank_C_2145746011'; // tampon d'azote du quai q1 de N266 E53 (521 ; -2 685)
  const any1 = (await call('connections', tank)).find((c) => c.name === 'ConnectionAny1');
  if (any1.connected && !st.liens['azote > T0']) {
    // l'ancienne ligne part de la : son premier tuyau est demonte ici, le reste par la phase demontage
    const s = String((await call('dump', tank + '.ConnectionAny1', 1, 3, ['mConnectedComponent'])).mConnectedComponent || '');
    const p = s.slice(0, s.lastIndexOf('.'));
    console.log('ancienne ligne d\'azote coupee au tampon :', short(p));
    if (!DRY) { st.demonte['azote premier tuyau'] = p; save(); await call('dismantle', p, true); await sleep(2500); }
  }
  let prev = { path: tank, name: 'ConnectionAny1' };
  for (const [i] of XT.entries()) { await lien('azote > T' + i, REC.pipe, prev, { path: sup('T' + i), name: 'SnapOnly0' }); prev = await bout('azote > T' + i); }
  const J1 = await piece('azote prise 1', REC.junction, { x: XC, y: PRISE.azote1.y, z: zSup(ETAGE.azote) }, 0);
  const J2 = await piece('azote prise 2', REC.junction, { x: XC, y: PRISE.azote2.y, z: zSup(ETAGE.azote) }, 0);
  for (const j of [0, 1, 2]) { await lien('azote > c' + j, REC.pipe, prev, { path: sup('c' + j, ETAGE.azote), name: 'SnapOnly0' }); prev = await bout('azote > c' + j); }
  await lien('azote c2 > prise 1', REC.pipe, prev, { path: J1, name: PLAT.S });
  prev = { path: J1, name: PLAT.N };
  for (const j of [3, 4, 5, 6]) { await lien('azote > c' + j, REC.pipe, prev, { path: sup('c' + j, ETAGE.azote), name: 'SnapOnly0' }); prev = await bout('azote > c' + j); }
  await lien('azote c6 > prise 2', REC.pipe, prev, { path: J2, name: PLAT.S });
  // prises : entree sud libre de la tete de l'azote des N (couloir interne du module, x 744)
  await lien('azote prise 1 > module 1', REC.pipe, { path: J1, name: PLAT.O }, { path: M1().actors['azote N 74400'], name: PLAT.S });
  await lien('azote prise 2 > module 2', REC.pipe, { path: J2, name: PLAT.O }, { path: M2().actors['azote N 74400'], name: PLAT.S });
}

// --- petrole ----------------------------------------------------------------------------------------------------------
// colonne : de la montee au pied du couloir (debout NS, sortie nord) aux colonnes, jusqu'a la prise du module
async function petroleColonne(nom, etage, haut, prise) {
  let prev = { path: haut, name: DEB.NS.N };
  for (let j = 0; j <= PRISE[prise].apres; j++) { await lien(nom + ' > c' + j, REC.pipe, prev, { path: sup('c' + j, etage), name: 'SnapOnly0' }); prev = await bout(nom + ' > c' + j); }
  const P = await piece(nom + ' prise', REC.junction, { x: XC, y: PRISE[prise].y, z: zSup(etage) }, 0);
  await lien(nom + ' > prise', REC.pipe, prev, { path: P, name: PLAT.S });
  // prise : bout est de la ligne de petrole des raffineries H du module
  const m = prise === 'petrole1' ? 1 : 2;
  await lien(nom + ' prise > module ' + m, REC.pipe, { path: P, name: PLAT.O }, { path: (m === 1 ? M1() : M2()).actors['petrole 73200'], name: PLAT.E });
  return P;
}
async function petroleA() {
  etiquettes('circuit:couloir-est-petrole', 'role:conduite');
  const coin = (await call('connections', COIN_A)).find((c) => c.name === PLAT.E);
  if (coin.connected && !st.liens['petrole A coin > x776']) throw new Error('sortie est du coin du tuyau du sud deja prise');
  const A1 = await piece('petrole A coin', REC.junction, { x: XAM, y: -236000, z: ZA }, 0);
  await lien('petrole A coin > x776', REC.pipe, { path: COIN_A, name: PLAT.E }, { path: A1, name: PLAT.O });
  let prev = { path: A1, name: PLAT.N };
  for (const y of YRELAIS) {
    const J = await piece('petrole A ' + y, REC.junction, { x: XAM, y, z: ZA }, 0);
    await lien('petrole A > ' + y, REC.pipe, prev, { path: J, name: PLAT.S });
    prev = { path: J, name: PLAT.N };
  }
  const bas = await debout('petrole A montee bas', { x: XAM, y: YMA, z: ZA }, 'NS');
  const haut = await debout('petrole A montee haut', { x: XAM, y: YMA, z: zSup(ETAGE.petrole1) }, 'NS');
  await lien('petrole A > montee', REC.pipe, prev, { path: bas, name: DEB.NS.S });
  await lien('petrole A montee', REC.pipe, { path: bas, name: DEB.NS.H }, { path: haut, name: DEB.NS.B });
  await pompe('petrole A pompe', REC.pump1, 'petrole A montee', ZA + 300, zSup(ETAGE.petrole1) - 300, POTEAU_PIED);
  await petroleColonne('petrole A', ETAGE.petrole1, haut, 'petrole1');
}
async function petroleB() {
  etiquettes('circuit:couloir-est-petrole', 'role:conduite');
  const dep = (await call('connections', DEPART_B)).find((c) => c.name === PLAT.E);
  if (dep.connected && !st.liens['petrole B > 0']) throw new Error('sortie est de la jonction de depart du tuyau de l\'ouest deja prise');
  // points : trace du routeur, puis vers l'est le long de y -2 363, puis x 776 jusqu'a la montee
  const pts = TRACE_B.split(' > ').map((s) => { const v = s.replace('^', '').split(',').map(Number); return { x: v[0] * 100, y: v[1] * 100, z: v[2] * 100 }; });
  // valeurs exactes du routeur (grille calee sur la jonction de depart : x 12 163 + 400 i, y -236 750 + 400 j)
  for (const p of pts) { p.x = 12163 + Math.round((p.x - 12163) / 400) * 400; p.y = -236750 + Math.round((p.y + 236750) / 400) * 400; p.z = -900 + Math.round((p.z + 900) / 200) * 200; }
  const yE = pts[pts.length - 1].y, zE = pts[pts.length - 1].z;
  for (const x of XB_EST) pts.push({ x, y: yE, z: zE });
  for (const y of YRELAIS) pts.push({ x: XAM, y, z: zE });
  // sorte de chaque point : debout aux deux bouts d'une verticale (axe de la liaison voisine a plat), sinon a plat
  const dir = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
  const OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
  const vert = (a, b) => a && b && a.x === b.x && a.y === b.y;
  const all = [{ x: null }].concat(pts);
  let prev = { path: DEPART_B, name: PLAT.E }, prevP = (await call('pose', DEPART_B)).location;
  for (let i = 1; i < all.length; i++) {
    const p = all[i], key = 'petrole B ' + (i - 1);
    const vin = vert(all[i - 1], p), vout = vert(p, all[i + 1]);
    let a;
    if (vin || vout) {
      const plat = vin ? dir(p, all[i + 1]) : dir(prevP, p);   // direction de la liaison a plat (sortie ou arrivee)
      const axe = plat === 'N' || plat === 'S' ? 'NS' : 'EO';
      a = await debout(key, p, axe);
      const entree = vin ? (all[i - 1].z < p.z ? DEB[axe].B : DEB[axe].H) : DEB[axe][OPP[plat]];
      await lien('petrole B > ' + (i - 1), REC.pipe, prev, { path: a, name: entree });
      const sortie = vout ? (all[i + 1].z > p.z ? DEB[axe].H : DEB[axe].B) : DEB[axe][dir(p, all[i + 1] || p)];
      prev = { path: a, name: sortie };
    } else {
      a = await piece(key, REC.junction, p, 0);
      await lien('petrole B > ' + (i - 1), REC.pipe, prev, { path: a, name: PLAT[OPP[dir(prevP, p)]] });
      if (all[i + 1]) prev = { path: a, name: PLAT[dir(p, all[i + 1])] };
    }
    prevP = p;
  }
  // pompe Mk2 sur la premiere verticale (butte), au plus bas
  const iV = all.findIndex((p, i) => i > 0 && vert(p, all[i + 1]));
  await pompe('petrole B pompe butte', REC.pump2, 'petrole B > ' + iV, all[iV].z + 300, all[iV + 1].z - 300, POTEAU_OUEST);
  // montee au pied du couloir : la derniere liaison arrive par l'entree sud du bas
  const bas = await debout('petrole B montee bas', { x: XAM, y: YMB, z: ZB }, 'NS');
  const haut = await debout('petrole B montee haut', { x: XAM, y: YMB, z: zSup(ETAGE.petrole2) }, 'NS');
  const last = 'petrole B ' + (all.length - 2);
  await lien('petrole B > montee', REC.pipe, { path: st.pieces[last] || 'PLAN:' + last, name: PLAT.N }, { path: bas, name: DEB.NS.S });
  await lien('petrole B montee', REC.pipe, { path: bas, name: DEB.NS.H }, { path: haut, name: DEB.NS.B });
  await pompe('petrole B pompe', REC.pump1, 'petrole B montee', ZB + 300, zSup(ETAGE.petrole2) - 300, POTEAU_PIED);
  await petroleColonne('petrole B', ETAGE.petrole2, haut, 'petrole2');
}

// --- module 3 (utilisateur, 14/11/2026 : « go », raccords du module 3 par les couloirs) ---------------------------------
// Prises aux memes positions relatives que celles du module 2 (162 m plus au nord) : petrole C (etage 2) apres c9 ; soufre
// S2 (poteaux, etage 2), azote N2b (etage 6) et charbon (poteaux, etage 6) apres c10. Lignes C, S2 et N2b posees jusqu'a c6
// par petrole-fuel-3-5.js, soufre-fuel-3-5.js et azote-fuel-3-5.js (bouts libres), charbon depuis la sortie nord libre de
// sa prise du module 2. Chaque prise garde une sortie nord libre pour le module suivant (sauf C, dediee au module 3).
const M3 = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'carburant-fusee-m3-state.json'), 'utf8'));
const etat = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const PRISES3 = { petrole: { y: -310800, apres: 9 }, soufre: { y: -312500, apres: 10 }, azote: { y: -313000, apres: 10 }, charbon: { y: -314000, apres: 10 } };
const ZS2P = POLE0 + LEVEL + SNAP_P;                                       // poteaux, etage 2 (-12 m) : soufre S2
async function module3() {
  const m = M3().actors;
  // petrole C
  etiquettes('circuit:petrole-fuel-3-5', 'role:conduite', 'module:carburant-3');
  let prev = { path: etat('petrole-fuel-3-5-state.json').links['C > c6'], name: 'PipelineConnection1' };
  for (let j = 7; j <= PRISES3.petrole.apres; j++) { await lien('petrole C > c' + j, REC.pipe, prev, { path: sup('c' + j, ETAGE.petroleC), name: 'SnapOnly0' }); prev = await bout('petrole C > c' + j); }
  const PC = await piece('petrole C prise 3', REC.junction, { x: XC, y: PRISES3.petrole.y, z: zSup(ETAGE.petroleC) }, 0);
  await lien('petrole C > prise 3', REC.pipe, prev, { path: PC, name: PLAT.S });
  await lien('petrole C prise 3 > module 3', REC.pipe, { path: PC, name: PLAT.O }, { path: m['petrole 73200'], name: PLAT.E });
  // soufre S2 : prise dans la colonne, repartiteur de distribution du module (comme le soufre des modules 1 et 2)
  etiquettes('circuit:soufre-fuel-3-5', 'role:ligne', 'module:carburant-3');
  prev = { path: etat('soufre-fuel-3-5-state.json').links['> c6'], name: 'ConveyorAny1' };
  for (let j = 7; j <= PRISES3.soufre.apres; j++) { await lien('soufre S2 > c' + j, REC.belt, prev, { pole: pole('c' + j, 2), sens: N }); prev = await bout('soufre S2 > c' + j); }
  const SP = await piece('soufre S2 prise 3', REC.splitter, { x: XC, y: PRISES3.soufre.y, z: ZS2P }, -90);
  await lien('soufre S2 c10 > prise 3', REC.belt, prev, { path: SP, name: 'Input1' });
  const SD = await piece('soufre distribution 3', REC.splitter, { x: XD, y: PRISES3.soufre.y, z: ZS2P }, 180);
  await lien('soufre prise 3 > distribution', REC.belt, { path: SP, name: 'Output3' }, { path: SD, name: 'Input1' });
  await lien('soufre distribution 3 > T', REC.belt, { path: SD, name: 'Output3' }, { path: m['soufre T 0'], name: 'Input1' });
  await lien('soufre distribution 3 > N', REC.belt, { path: SD, name: 'Output2' }, { path: m['soufre N 0'], name: 'Input1' });
  // charbon : prolonge depuis la sortie nord de la prise du module 2
  etiquettes('circuit:couloir-est-charbon', 'role:ligne', 'module:carburant-3');
  prev = { path: st.pieces['charbon prise 2'], name: 'Output1' };
  for (let j = 7; j <= PRISES3.charbon.apres; j++) {
    const k = j === 7 ? 'charbon prise 2 > c7' : 'charbon > c' + j;
    await lien(k, REC.belt, prev, { pole: pole('c' + j, NPOLES), sens: N }); prev = await bout(k);
  }
  const CP = await piece('charbon prise 3', REC.splitter, { x: XC, y: PRISES3.charbon.y, z: ZCH }, -90);
  await lien('charbon c10 > prise 3', REC.belt, prev, { path: CP, name: 'Input1' });
  await lien('charbon prise 3 > module 3', REC.belt, { path: CP, name: 'Output3' }, { path: m['charbon N 0'], name: 'Input1' });
  // azote N2b : entree sud de la tete de l'azote des N (couloir interne, x 744), comme le module 2
  etiquettes('circuit:azote-fuel-3-5', 'role:conduite', 'module:carburant-3');
  prev = { path: etat('azote-fuel-3-5-state.json').links[' > c6'], name: 'PipelineConnection1' };
  for (let j = 7; j <= PRISES3.azote.apres; j++) { await lien('azote N2b > c' + j, REC.pipe, prev, { path: sup('c' + j, ETAGE.azote2), name: 'SnapOnly0' }); prev = await bout('azote N2b > c' + j); }
  const AP = await piece('azote N2b prise 3', REC.junction, { x: XC, y: PRISES3.azote.y, z: zSup(ETAGE.azote2) }, 0);
  await lien('azote N2b > prise 3', REC.pipe, prev, { path: AP, name: PLAT.S });
  await lien('azote N2b prise 3 > module 3', REC.pipe, { path: AP, name: PLAT.O }, { path: m['azote N 74400'], name: PLAT.S });
  etiquettes();
}

// --- module 4 (utilisateur, 14/11/2026 : « on attaque le module 4 ») ----------------------------------------------------
// Prises du module 3 decalees de 162 m ; petrole D (etage 5) depuis son bout en c6, a travers c7 .. c13 ; soufre S2,
// charbon et azote N2b depuis les sorties nord libres des prises du module 3.
const PRISES4 = { petrole: { y: -327000, apres: 13 }, soufre: { y: -328700, apres: 14 }, azote: { y: -329200, apres: 14 }, charbon: { y: -330200, apres: 14 } };
async function module4() {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, 'carburant-fusee-m4-state.json'), 'utf8')).actors;
  // petrole D
  etiquettes('circuit:petrole-fuel-3-5', 'role:conduite', 'module:carburant-4');
  let prev = { path: etat('petrole-fuel-3-5-state.json').links['D > c6'], name: 'PipelineConnection1' };
  for (let j = 7; j <= PRISES4.petrole.apres; j++) { await lien('petrole D > c' + j, REC.pipe, prev, { path: sup('c' + j, ETAGE.petroleD), name: 'SnapOnly0' }); prev = await bout('petrole D > c' + j); }
  const PD = await piece('petrole D prise 4', REC.junction, { x: XC, y: PRISES4.petrole.y, z: zSup(ETAGE.petroleD) }, 0);
  await lien('petrole D > prise 4', REC.pipe, prev, { path: PD, name: PLAT.S });
  await lien('petrole D prise 4 > module 4', REC.pipe, { path: PD, name: PLAT.O }, { path: m['petrole 73200'], name: PLAT.E });
  // soufre S2
  etiquettes('circuit:soufre-fuel-3-5', 'role:ligne', 'module:carburant-4');
  prev = { path: st.pieces['soufre S2 prise 3'], name: 'Output1' };
  for (let j = 11; j <= PRISES4.soufre.apres; j++) {
    const k = j === 11 ? 'soufre S2 prise 3 > c11' : 'soufre S2 > c' + j;
    await lien(k, REC.belt, prev, { pole: pole('c' + j, 2), sens: N }); prev = await bout(k);
  }
  const SP = await piece('soufre S2 prise 4', REC.splitter, { x: XC, y: PRISES4.soufre.y, z: ZS2P }, -90);
  await lien('soufre S2 c14 > prise 4', REC.belt, prev, { path: SP, name: 'Input1' });
  const SD = await piece('soufre distribution 4', REC.splitter, { x: XD, y: PRISES4.soufre.y, z: ZS2P }, 180);
  await lien('soufre prise 4 > distribution', REC.belt, { path: SP, name: 'Output3' }, { path: SD, name: 'Input1' });
  await lien('soufre distribution 4 > T', REC.belt, { path: SD, name: 'Output3' }, { path: m['soufre T 0'], name: 'Input1' });
  await lien('soufre distribution 4 > N', REC.belt, { path: SD, name: 'Output2' }, { path: m['soufre N 0'], name: 'Input1' });
  // charbon
  etiquettes('circuit:couloir-est-charbon', 'role:ligne', 'module:carburant-4');
  prev = { path: st.pieces['charbon prise 3'], name: 'Output1' };
  for (let j = 11; j <= PRISES4.charbon.apres; j++) {
    const k = j === 11 ? 'charbon prise 3 > c11' : 'charbon > c' + j;
    await lien(k, REC.belt, prev, { pole: pole('c' + j, NPOLES), sens: N }); prev = await bout(k);
  }
  const CP = await piece('charbon prise 4', REC.splitter, { x: XC, y: PRISES4.charbon.y, z: ZCH }, -90);
  await lien('charbon c14 > prise 4', REC.belt, prev, { path: CP, name: 'Input1' });
  await lien('charbon prise 4 > module 4', REC.belt, { path: CP, name: 'Output3' }, { path: m['charbon N 0'], name: 'Input1' });
  // azote N2b
  etiquettes('circuit:azote-fuel-3-5', 'role:conduite', 'module:carburant-4');
  prev = { path: st.pieces['azote N2b prise 3'], name: PLAT.N };
  for (let j = 11; j <= PRISES4.azote.apres; j++) {
    const k = j === 11 ? 'azote N2b prise 3 > c11' : 'azote N2b > c' + j;
    await lien(k, REC.pipe, prev, { path: sup('c' + j, ETAGE.azote2), name: 'SnapOnly0' }); prev = await bout(k);
  }
  const AP = await piece('azote N2b prise 4', REC.junction, { x: XC, y: PRISES4.azote.y, z: zSup(ETAGE.azote2) }, 0);
  await lien('azote N2b > prise 4', REC.pipe, prev, { path: AP, name: PLAT.S });
  await lien('azote N2b prise 4 > module 4', REC.pipe, { path: AP, name: PLAT.O }, { path: m['azote N 74400'], name: PLAT.S });
  etiquettes();
}

// --- module 5 (utilisateur, 14/11/2026 : « go construit le module 5 rocket fuel ») ---------------------------------------
// Prises du module 4 decalees de 162 m. Petrole : marges des lignes A et B (600 m3/min chacune pour les 390 des modules 1
// et 2 ; C +210, D +60 ; reseau.js le 14/11/2026), prolongees depuis la sortie nord libre de leur prise : B a l'etage 4
// (c6 .. c17) vers l'entree est de la tete de la ligne de petrole du module, comme les autres modules ; A a l'etage 3
// (c2 .. c17) vers l'entree sud de cette tete (les deux lignes forment alors un seul reseau, modules 1, 2 et 5). Soufre
// S2, charbon et azote N2b depuis les sorties nord libres des prises du module 4.
const PRISES5 = { petroleB: { y: -343200, apres: 17 }, petroleA: { y: -342600, apres: 17 }, soufre: { y: -344900, apres: 18 },
  azote: { y: -345400, apres: 18 }, charbon: { y: -346400, apres: 18 } };
async function nordLibre(prise, nom, cle) {
  const c = (await call('connections', prise)).find((x) => x.name === nom);
  if (c.connected && !st.liens[cle]) throw new Error(short(prise) + ' : sortie ' + nom + ' deja prise');
}
async function module5() {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, 'carburant-fusee-m5-state.json'), 'utf8')).actors;
  etiquettes('circuit:couloir-est-petrole', 'role:conduite', 'module:carburant-5');
  // petrole B : etage 4, de sa prise (module 2) a la tete du module 5 (entree est)
  await nordLibre(st.pieces['petrole B prise'], PLAT.N, 'petrole B prise > c6');
  let prev = { path: st.pieces['petrole B prise'], name: PLAT.N };
  for (let j = 6; j <= PRISES5.petroleB.apres; j++) {
    const k = j === 6 ? 'petrole B prise > c6' : 'petrole B5 > c' + j;
    await lien(k, REC.pipe, prev, { path: sup('c' + j, ETAGE.petrole2), name: 'SnapOnly0' }); prev = await bout(k);
  }
  const PB = await piece('petrole B prise 5', REC.junction, { x: XC, y: PRISES5.petroleB.y, z: zSup(ETAGE.petrole2) }, 0);
  await lien('petrole B > prise 5', REC.pipe, prev, { path: PB, name: PLAT.S });
  await lien('petrole B prise 5 > module 5', REC.pipe, { path: PB, name: PLAT.O }, { path: m['petrole 73200'], name: PLAT.E });
  // petrole A : etage 3, de sa prise (module 1) a la tete du module 5 (entree sud)
  await nordLibre(st.pieces['petrole A prise'], PLAT.N, 'petrole A prise > c2');
  prev = { path: st.pieces['petrole A prise'], name: PLAT.N };
  for (let j = 2; j <= PRISES5.petroleA.apres; j++) {
    const k = j === 2 ? 'petrole A prise > c2' : 'petrole A5 > c' + j;
    await lien(k, REC.pipe, prev, { path: sup('c' + j, ETAGE.petrole1), name: 'SnapOnly0' }); prev = await bout(k);
  }
  const PA = await piece('petrole A prise 5', REC.junction, { x: XC, y: PRISES5.petroleA.y, z: zSup(ETAGE.petrole1) }, 0);
  await lien('petrole A > prise 5', REC.pipe, prev, { path: PA, name: PLAT.S });
  await lien('petrole A prise 5 > module 5', REC.pipe, { path: PA, name: PLAT.O }, { path: m['petrole 73200'], name: PLAT.S });
  // soufre S2
  etiquettes('circuit:soufre-fuel-3-5', 'role:ligne', 'module:carburant-5');
  prev = { path: st.pieces['soufre S2 prise 4'], name: 'Output1' };
  for (let j = 15; j <= PRISES5.soufre.apres; j++) {
    const k = j === 15 ? 'soufre S2 prise 4 > c15' : 'soufre S2 > c' + j;
    await lien(k, REC.belt, prev, { pole: pole('c' + j, 2), sens: N }); prev = await bout(k);
  }
  const SP = await piece('soufre S2 prise 5', REC.splitter, { x: XC, y: PRISES5.soufre.y, z: ZS2P }, -90);
  await lien('soufre S2 c18 > prise 5', REC.belt, prev, { path: SP, name: 'Input1' });
  const SD = await piece('soufre distribution 5', REC.splitter, { x: XD, y: PRISES5.soufre.y, z: ZS2P }, 180);
  await lien('soufre prise 5 > distribution', REC.belt, { path: SP, name: 'Output3' }, { path: SD, name: 'Input1' });
  await lien('soufre distribution 5 > T', REC.belt, { path: SD, name: 'Output3' }, { path: m['soufre T 0'], name: 'Input1' });
  await lien('soufre distribution 5 > N', REC.belt, { path: SD, name: 'Output2' }, { path: m['soufre N 0'], name: 'Input1' });
  // charbon
  etiquettes('circuit:couloir-est-charbon', 'role:ligne', 'module:carburant-5');
  prev = { path: st.pieces['charbon prise 4'], name: 'Output1' };
  for (let j = 15; j <= PRISES5.charbon.apres; j++) {
    const k = j === 15 ? 'charbon prise 4 > c15' : 'charbon > c' + j;
    await lien(k, REC.belt, prev, { pole: pole('c' + j, NPOLES), sens: N }); prev = await bout(k);
  }
  const CP = await piece('charbon prise 5', REC.splitter, { x: XC, y: PRISES5.charbon.y, z: ZCH }, -90);
  await lien('charbon c18 > prise 5', REC.belt, prev, { path: CP, name: 'Input1' });
  await lien('charbon prise 5 > module 5', REC.belt, { path: CP, name: 'Output3' }, { path: m['charbon N 0'], name: 'Input1' });
  // azote N2b
  etiquettes('circuit:azote-fuel-3-5', 'role:conduite', 'module:carburant-5');
  prev = { path: st.pieces['azote N2b prise 4'], name: PLAT.N };
  for (let j = 15; j <= PRISES5.azote.apres; j++) {
    const k = j === 15 ? 'azote N2b prise 4 > c15' : 'azote N2b > c' + j;
    await lien(k, REC.pipe, prev, { path: sup('c' + j, ETAGE.azote2), name: 'SnapOnly0' }); prev = await bout(k);
  }
  const AP = await piece('azote N2b prise 5', REC.junction, { x: XC, y: PRISES5.azote.y, z: zSup(ETAGE.azote2) }, 0);
  await lien('azote N2b > prise 5', REC.pipe, prev, { path: AP, name: PLAT.S });
  await lien('azote N2b prise 5 > module 5', REC.pipe, { path: AP, name: PLAT.O }, { path: m['azote N 74400'], name: PLAT.S });
  etiquettes();
}
// Petrole C au module 5 (utilisateur, 14/11/2026 : « faut regler le pb de petrole ») : depuis que A sert aussi le module 5,
// le reseau A+B n'a plus que +30 m3/min (1 200 pour 1 170) et le bout ouest de la ligne H du module 1 se vide (H12 .. H15 a
// 5 m3/min chacune, diag-tuyaux.js). La marge de C (+210 pour le module 3) rejoint le reseau : sortie nord libre de sa prise
// du module 3, etage 2 (c10 .. c17), jonction devant le module 5 (6 m au sud de celle de A), entree sud libre de la 2e
// jonction de la ligne de petrole du module (x 70 800). Reseau A+B+C : 1 800 pour 1 560.
const Y_PRISE_C5 = -342000;
async function petroleC5() {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, 'carburant-fusee-m5-state.json'), 'utf8')).actors;
  etiquettes('circuit:petrole-fuel-3-5', 'role:conduite', 'module:carburant-5');
  await nordLibre(st.pieces['petrole C prise 3'], PLAT.N, 'petrole C prise 3 > c10');
  let prev = { path: st.pieces['petrole C prise 3'], name: PLAT.N };
  for (let j = 10; j <= 17; j++) {
    const k = j === 10 ? 'petrole C prise 3 > c10' : 'petrole C5 > c' + j;
    await lien(k, REC.pipe, prev, { path: sup('c' + j, ETAGE.petroleC), name: 'SnapOnly0' }); prev = await bout(k);
  }
  const PC = await piece('petrole C prise 5', REC.junction, { x: XC, y: Y_PRISE_C5, z: zSup(ETAGE.petroleC) }, 0);
  await lien('petrole C > prise 5', REC.pipe, prev, { path: PC, name: PLAT.S });
  await lien('petrole C prise 5 > module 5', REC.pipe, { path: PC, name: PLAT.O }, { path: m['petrole 70800'], name: PLAT.S });
  etiquettes();
}

// --- demontage des anciennes lignes -----------------------------------------------------------------------------------
async function connecte(comp) { const s = String((await call('dump', comp, 1, 3, ['mConnectedComponent'])).mConnectedComponent || ''); return s ? { o: s.slice(0, s.lastIndexOf('.')), c: s.slice(s.lastIndexOf('.') + 1) } : null; }
// pieces d'une ancienne ligne : depuis le connecteur (acteur, nom), tout ce qui y est raccorde, sans traverser les
// pieces gardees ; seulement des pieces du motif
async function ligne(acteur, nom, garde, motif, max) {
  const d = await connecte(acteur + '.' + nom);
  if (!d) return [];
  const G = new Set([acteur].concat(garde)), vus = [d.o], file = [d.o];
  while (file.length) {
    const a = file.shift();
    if (!motif.test(a)) throw new Error('piece inattendue ' + short(a) + ' (depuis ' + short(acteur) + '.' + nom + ')');
    for (const c of (await call('connections', a)).filter((x) => x.connected && !/Power/.test(x.name))) {
      const b = await connecte(a + '.' + c.name);
      if (b && !G.has(b.o) && !vus.includes(b.o)) { vus.push(b.o); file.push(b.o); }
    }
    if (vus.length > (max || 120)) throw new Error('plus de ' + (max || 120) + ' pieces depuis ' + short(acteur) + '.' + nom + ', arret');
  }
  return vus;
}
async function demonter(cle, pieces) {
  if (st.demonte[cle]) { console.log(cle.padEnd(34), 'deja demonte'); return; }
  const n = (re) => pieces.filter((a) => re.test(a)).length;
  console.log(cle.padEnd(34), pieces.length, 'pieces (' + n(/Belt|Pipeline(MK2)?_C/) + ' convoyeurs ou tuyaux)');
  if (DRY) { console.log('   ', pieces.map(short).join(' ')); return; }
  const ordre = pieces.filter((a) => /ConveyorBelt|ConveyorLift|Build_Pipeline(MK2|MK1)?_C_/.test(a)).concat(pieces.filter((a) => !/ConveyorBelt|ConveyorLift|Build_Pipeline(MK2|MK1)?_C_/.test(a)));
  for (const a of ordre) { try { await call('dismantle', a, true); } catch (e) { console.log('   ', short(a), ': deja absent'); } }
  st.demonte[cle] = pieces.length; save();
  await sleep(2500);
}
const TUY = /Build_Pipeline(MK2|MK1|Junction_Cross|Pump|PumpMk2)?_C_/, CONV = /Build_Conveyor(BeltMk\d|LiftMk\d|AttachmentMerger|AttachmentSplitter)_C_/;
async function demontage() {
  const m1 = M1().actors, m2 = M2().actors;
  // charbon : de la sortie basse du conteneur, jusqu'aux arrivees des modules (gardees)
  const conteneur = PR + 'Build_StorageContainerMk2_C_2145745938';
  await demonter('ancien charbon', await ligne(conteneur, 'Output1', [m1['charbon arrivee'], m2['charbon arrivee']], CONV));
  // azote : du premier tuyau deja coupe au tampon (ou du tampon), jusqu'aux arrivees
  const azGarde = [m1['azote arrivee'], m2['azote arrivee'], PR + 'Build_IndustrialTank_C_2145746011'].concat(st.liens['azote > T0'] ? [st.liens['azote > T0']] : []);
  const j0 = PR + 'Build_PipelineJunction_Cross_C_2146615047'; // ancienne jonction « azote 0 » (515 ; -2 703 ; 9 m)
  await demonter('ancien azote', [j0].concat(await ligne(j0, 'Connection1', azGarde, TUY), await ligne(j0, 'Connection2', azGarde, TUY)).filter((v, i, t) => t.indexOf(v) === i));
  // petrole : liaison des tetes est (x 754), montee du sud en x 732, tuyau de l'ouest au-dela de la jonction de depart,
  // liaison provisoire des bouts ouest (x 540)
  await demonter('ancien petrole tetes est', await ligne(m1['petrole 73200'], PLAT.E, [m2['petrole 73200']], TUY));
  await demonter('ancien petrole sud x 732', await ligne(COIN_A, PLAT.N, [m1['petrole 73200']], TUY));
  await demonter('ancien petrole ouest', await ligne(DEPART_B, PLAT.N, [m2['petrole 55200']], TUY));
  await demonter('ancien petrole bouts ouest', await ligne(m2['petrole 55200'], PLAT.S, [m1['petrole 55200']], TUY));
}

// --- deplacement de la colonne (x 776 -> x 752) ------------------------------------------------------------------------
// Demontes : les lignes de la colonne de x 776 (charbon, azote, petrole), ses prises et leurs raccords aux tetes ; le
// soufre, du haut de la montee aux tetes des rangees (ligne directe du module 1, ligne du module 2 de la pile
// carburant-est, repartiteurs « vers T » / « vers N » en x 766) ; les arrivees du charbon (x 760) et de l'azote (x 770)
// avec leurs liaisons aux tetes ; puis les supports et les poteaux de la colonne (du haut vers le bas). Gardes : la
// traverse, l'amenee du petrole et ses montees (x 776). Puis les phases reposent la colonne et ses lignes en x 752.
async function deplacer() {
  const S1 = M1(), S2 = M2(), m1 = S1.actors, m2 = S2.actors;
  if (!st.demonte['colonne x 776']) {
    const re = /^(charbon (> c\d|c\d > prise \d|prise \d > module \d)|azote (> c\d|c\d > prise \d|prise \d > module \d)|petrole (A|B) (> c\d|> prise|prise > module \d))$/;
    const liens = Object.entries(st.liens).filter(([k]) => re.test(k));
    const pieces = Object.entries(st.pieces).filter(([k]) => /^(charbon prise \d|azote prise \d|petrole (A|B) prise)$/.test(k));
    const soufreOld = await ligne(SOUFRE_HAUT, 'Output1', [m1['soufre T 0'], m1['soufre N 0'], m2['soufre T 0'], m2['soufre N 0']], CONV, 60);
    const arrivees = [m1['charbon arrivee'], m2['charbon arrivee'], m1['azote arrivee'], m2['azote arrivee']].filter(Boolean);
    const liensArr = [S1.links['charbon > tete'], S2.links['charbon > tete'], S1.links['azote > tete'], S2.links['azote > tete']].filter(Boolean);
    const supports = Object.entries(st.supports).filter(([k]) => /^c\d$/.test(k)).flatMap(([, l]) => l.slice().reverse());
    const poteaux = Object.entries(st.poteaux).filter(([k]) => /^c\d$/.test(k)).flatMap(([, l]) => l.slice().reverse());
    console.log('colonne x 776 :', liens.length, 'liaisons,', pieces.length, 'prises,', supports.length, 'supports,', poteaux.length, 'poteaux');
    console.log('soufre :', soufreOld.length, 'pieces ; arrivees :', arrivees.length, '+', liensArr.length, 'liaisons');
    if (DRY) { console.log('   ', soufreOld.map(short).join(' ')); return; }
    const ligneDe = (a) => /ConveyorBelt|ConveyorLift|Build_Pipeline(MK2|MK1)?_C_/.test(a);
    const ordre = liens.map(([, a]) => a).concat(liensArr, soufreOld.filter(ligneDe), pieces.map(([, a]) => a), soufreOld.filter((a) => !ligneDe(a)), arrivees, supports, poteaux);
    for (const a of ordre) { try { await call('dismantle', a, true); } catch (e) { console.log('   ', short(a), ': deja absent'); } }
    for (const [k] of liens) delete st.liens[k];
    for (const [k] of pieces) delete st.pieces[k];
    for (const k of Object.keys(st.supports)) if (/^c\d$/.test(k)) delete st.supports[k];
    for (const k of Object.keys(st.poteaux)) if (/^c\d$/.test(k)) delete st.poteaux[k];
    // etats des modules : arrivees et repartiteurs de soufre retires (leurs phases sont remplacees par ce script)
    for (const [f, S] of [['carburant-fusee-m1-state.json', S1], ['carburant-fusee-m2-state.json', S2]]) {
      for (const k of ['charbon arrivee', 'azote arrivee', 'soufre vers T', 'soufre vers N']) delete S.actors[k];
      for (const k of ['charbon > tete', 'azote > tete', 'soufre > tete T', 'soufre > tete N', 'soufre vers T > vers N']) delete S.links[k];
      fs.writeFileSync(path.join(__dirname, f), JSON.stringify(S, null, 1) + '\n');
    }
    // pile carburant-est (pile-convoyeurs.js) : colonnes en x 752, sans ligne (le soufre et le charbon sont poses ici)
    fs.writeFileSync(PILE, JSON.stringify({ colonnes: [], lignes: {} }, null, 2) + '\n');
    fs.writeFileSync(PILE_PLAN, JSON.stringify({ nom: 'carburant-est', colonnes: YC.map((y) => ({ x: XC, y, base: POLE0 })), lignes: [] }, null, 2) + '\n');
    st.demonte['colonne x 776'] = ordre.length; save();
    console.log('demonte :', ordre.length, 'pieces');
    await sleep(2500);
  }
  for (const ph of [colonnes, charbon, soufre, azote, petroleA, petroleB]) { console.log('--- ' + ph.name); await ph(); }
}

async function verifie() {
  let libres = 0;
  for (const [k, a] of Object.entries(st.pieces)) {
    const f = (await call('connections', a)).filter((c) => !c.connected && !/Power|SnapOnly/.test(c.name)).map((c) => c.name);
    if (f.length) { libres += f.length; console.log(k.padEnd(34), 'libres :', f.join(' ')); }
  }
  console.log(Object.keys(st.pieces).length, 'pieces,', Object.keys(st.liens).length, 'liaisons,', libres, 'connecteurs libres');
}

const PHASES = { colonnes, traverse, charbon, soufre, azote, petroleA, petroleB, demontage, deplacer, prisesColonne, module3, module4, module5, petroleC5, verifie };
// zone chargee par phase (sources de streaming) : le couloir et la gare ; le petrole jusqu'a ses pompes (y0 : jusqu'au
// module 5 depuis le 14/11/2026)
const COULOIR = { x0: 47000, y0: -349000, x1: 80000, y1: -266000 };
const ZONES = { petroleA: { x0: 72000, y0: -298000, x1: 80000, y1: -235000 }, petroleB: { x0: 11000, y0: -298000, x1: 80000, y1: -235000 },
  demontage: { x0: 11000, y0: -298000, x1: 80000, y1: -235000 }, deplacer: { x0: 11000, y0: -300000, x1: 80000, y1: -235000 } };
(async () => {
  const ph = PHASES[process.argv[2]];
  if (!ph) throw new Error('phase : ' + Object.keys(PHASES).join(' | '));
  const T = require('./tracer');
  const src = await T.loadArea(ZONES[process.argv[2]] || COULOIR);
  try { await ph(); } finally { await call('streamingSourceRemove', src); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
