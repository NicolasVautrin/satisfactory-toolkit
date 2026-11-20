// Couloir ouest des modules de carburant : acide nitrique et charbon compacte contre les modules (utilisateur,
// 31/10/2026 : « tu va pas laisser l'acide nitrique comme ca quand meme », « les lines acide nitrique et compacted
// doivent etre bien plus proche des modules ») ; avant, dans le couloir de transferts (acide en x 522 avec un detour par
// y -2 845, charbon compacte en x 517 et 528). Colonne en x 541, juste a l'ouest des pieces collees a la face ouest des
// modules (x 545-547,5). Meme principe que couloir-est.js :
//  - colonne : un poteau empilable par colonne (charbon compacte, accroche -14 m) et un support de tuyau au-dessus,
//    tourne contre le sens de marche (acide, -11,25 m), colonnes w0 a w6 (y -2 745 a -2 985) ;
//  - charbon compacte, vers le sud : sortie de chaque module = fusionneur dans la colonne (entree est : ligne de sa
//    rangee B3 ; entree nord : modules suivants) ; apres la sortie du module 1, repartiteur intelligent : tout vers les
//    ascenseurs, le trop-plein seul au broyeur (a l'est de la colonne, contre le dernier melangeur K du module 1, voir
//    broyeurColonne) ; ascenseurs (x 537, 4 m a l'ouest de la colonne)
//    jusqu'a +99 m ; en haut, repartiteur : a l'est les fonderies sur le module 1 (ligne existante le long de y -2 815,
//    repartiteur (569 ; -2 815 ; +99 m)), au sud l'export (x 537 a +99 m, puis vers l'est jusqu'au repartiteur de la
//    ligne d'export existante (573 ; -2 721 ; +99 m)) ;
//  - acide nitrique, vers le nord : tampon du quai q2 de N266 E53 -> deux pilones d'angle -> colonne -> une jonction par
//    module, tete de la ligne d'acide des melangeurs K (sortie est vers sa premiere jonction) ;
//  - demontage : ancien trace de l'acide (du tampon aux lignes des K) et ancien collecteur du charbon compacte (des
//    rangees B3 au repartiteur de l'export, ascenseurs et broyeur compris).
//  - acideH3 : acide de la gare N266 E53 h3 (reservoir du quai q4, a l'etage 1) par une jonction sur le premier troncon.
//  - coupeH0 : retire le tuyau du tampon q2 de h0 a la jonction (acide de h3 seul).
//  - acideH3Direct : reservoir de h3 -> pilone d'angle -> relais (jonction demontee par l'utilisateur).
//  - acideAttente : jonction de tete du module 2 -> support w6, bout libre en attente des modules 3 a 5 (13/11/2026).
//  - module3 : colonnes w7 a w10 (phase colonnes), acide et charbon compacte du module 3 (14/11/2026).
//  - module4 : colonnes w11 a w14 (phase colonnes), acide et charbon compacte du module 4 (14/11/2026).
//  - module5 : colonnes w15 a w18 (phase colonnes), acide et charbon compacte du module 5 (14/11/2026).
// node couloir-ouest.js <demontage|colonnes|compacte|acide|broyeurColonne|angleAcide|acideH3|coupeH0|acideH3Direct|acideAttente|verifie> [--dry]
// Etat : couloir-ouest-state.json (non versionne).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PR = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'couloir-ouest-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['poteaux', 'supports', 'pieces', 'liens', 'demonte']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const MF = (m) => path.join(__dirname, 'carburant-fusee-m' + m + '-state.json');
const M = (m) => JSON.parse(fs.readFileSync(MF(m), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const REC = {
  pole: 'Recipe_ConveyorPoleStackable_C', support: 'Recipe_PipeSupportStackable_C', belt: 'Recipe_ConveyorBeltMk6_C',
  lift: 'Recipe_ConveyorLiftMk6_C', merger: 'Recipe_ConveyorAttachmentMerger_C', splitter: 'Recipe_ConveyorAttachmentSplitter_C', smart: 'Recipe_ConveyorAttachmentSplitterSmart_C',
  pipe: 'Recipe_PipelineMK2_C', junction: 'Recipe_PipelineJunction_Cross_C', sink: 'Recipe_ResourceSink_C',
};
const SOFT = 'FGCDEncroachingSoftClearance', AIR = 'FGCDInvalidFloor';

// --- geometrie --------------------------------------------------------------------------------------------------------
const XW = 54100;
// w0 (sud) .. w6 ; w7 .. w10 (module 3, 14/11/2026) : w3 .. w6 decales de 162 m (pas des modules) ; w11 .. w14 (module 4) ;
// w15 .. w18 (module 5)
const YW = [-274500, -278500, -282500, -286500, -290500, -294500, -298500, -302700, -306700, -310700, -314700,
  -318900, -322900, -326900, -330900, -335100, -339100, -343100, -347100];
const POLE0 = -1700, LEVEL = 200, SNAP_P = 300, SNAP_S = 375;
const ZC = POLE0 + SNAP_P;                                               // charbon compacte (-14 m)
const SUP0 = POLE0 + LEVEL, ZA = SUP0 + SNAP_S;                          // support (pied -15 m), acide (-11,25 m)
const N = { x: 0, y: -1 }, S = { x: 0, y: 1 };
const PLAT = { O: 'Connection0', E: 'Connection1', S: 'Connection2', N: 'Connection3' };
// sorties du charbon compacte (fusionneurs dans la colonne, cap 90 : flux vers le sud, entree est = Input3) ; jonctions
// d'acide (tetes des lignes des K) ; aux y des lignes de la rangee B3 de chaque module, du nord au sud
const MODULES = [{ m: 2, yC: -300240, yA: -297800 }, { m: 1, yC: -284040, yA: -281600 }];
// colonnes entre deux y (y croissant vers le sud), dans le sens de marche
const entre = (yNord, ySud, versSud) => { const j = YW.map((y, i) => i).filter((i) => YW[i] > yNord && YW[i] < ySud); return versSud ? j.reverse() : j; };
// broyeur du trop-plein a l'est de la colonne, entre les lignes nord et sud de la rangee B3 du module 1, contre le
// dernier melangeur K ; cap 90 : entree a l'ouest (55 600), face a la sortie est du repartiteur
const BROYEUR = { x: 56100, y: -282850, z: POLE0, yaw: 90 };
// repartiteur intelligent apres la sortie du module 1 (au y du broyeur), ascenseurs, haut (+99 m) et branche de l'export
const Y_REP = BROYEUR.y, X_ASC = 53700, Y_ASC = -281500, Z_ASC = [ZC, 3000, 7400], Z_HAUT = 9900;
const EXPORT = PR + 'Build_ConveyorAttachmentSplitter_C_2144136151';     // (573 ; -2 721 ; +99 m), ligne d'export
const FONDERIES = PR + 'Build_ConveyorAttachmentSplitter_C_2144212683';  // (569 ; -2 815 ; +99 m), fonderies sur le module 1
const Y_EXPORT = [-277000, -272500];                                     // relais de la branche de l'export (x 537, +99 m)
const TAMPON_ACIDE = PR + 'Build_IndustrialTank_C_2145745985';           // tampon du quai q2 de N266 E53 (505 ; -2 685)
// angles de l'acide du tampon a la colonne : pilones de deux supports empiles (pied au sol, -17 m ; conduite sur celui du
// haut), tournes contre le sens de marche (cap = marche + 180) ; marche = bissectrice des cordes d'arrivee et de depart :
// relais : du tampon (vers le nord, -90 deg) a l'angle (-43 deg) -> -66 deg, cap 114 ;
// angle : sur la corde du relais a w0, vers le nord-est (-45 deg) -> cap 135
const PILONES_ACIDE = [{ cle: 'relais', x: 50500, y: -271200, cap: 114, n: 2 }, { cle: 'angle', x: 53000, y: -273500, cap: 135, n: 2 }];

// --- outils (comme couloir-est.js) ------------------------------------------------------------------------------------
function report(key, r) {
  console.log(key.padEnd(34), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai' : 'NON construit',
    r.blocking && r.blocking.length ? JSON.stringify(r.blocking) : '', r.snapped && r.snapped.some((s) => s === null) ? 'BOUT NON ACCROCHE' : '');
}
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
const bout = (key) => (st.liens[key] ? { path: st.liens[key], name: /Pipeline/.test(st.liens[key]) ? 'PipelineConnection1' : 'ConveyorAny1' } : { path: null });
async function empiler(liste, n, x, y, recipe, cap, pied0, label) {
  for (let i = liste.length; i < n; i++) {
    const at = { x, y, z: pied0 + i * LEVEL };                           // pieces empilees : 2 m de l'une a l'autre
    const pre = await call('build', recipe, at, cap, { dryRun: true, ignore: [AIR, SOFT] });
    if (autorises(pre.blocking).length || DRY) { report(label, pre); if (!DRY) throw new Error(label + ' : refuse'); return; }
    const r = await call('build', recipe, at, cap, { ignore: [AIR, SOFT] });
    report(label, r);
    if (!r.built) throw new Error(label + ' : non construit');
    liste.push(r.actor); save();
  }
}
// repartiteur pose sur un convoyeur deja construit (le jeu le coupe en deux) : moitie amont -> cle 'amont', aval -> 'aval'
async function surConvoyeur(key, recipe, cle, at, amont, aval) {
  if (st.pieces[key]) return st.pieces[key];
  const belt = st.liens[cle];
  if (!belt) { console.log(key.padEnd(34), 'saute (convoyeur a poser)'); return 'PLAN:' + key; }
  const vise = { x: at.x, y: at.y, z: at.z + 300 };
  const pre = await call('buildAim', recipe, vise, at, { onActor: belt, dryRun: true });
  if (autorises(pre.blocking).length || DRY) { report(key, pre); if (!DRY) throw new Error(key + ' : refuse'); return 'PLAN:' + key; }
  const r = await call('buildAim', recipe, vise, at, { onActor: belt });
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  st.pieces[key] = r.actor;
  for (const [n, k] of [['Input1', amont], ['Output1', aval]]) { const c = await connecte(r.actor + '.' + n); st.liens[k] = c ? c.o : null; }
  delete st.liens[cle]; save();
  return r.actor;
}
const pole = (j) => (st.poteaux['w' + j] || [])[0] || 'PLAN:w' + j;
const sup = (j) => (st.supports['w' + j] || [])[0] || 'PLAN:w' + j;
async function connecte(comp) { const s = String((await call('dump', comp, 1, 3, ['mConnectedComponent'])).mConnectedComponent || ''); return s ? { o: s.slice(0, s.lastIndexOf('.')), c: s.slice(s.lastIndexOf('.') + 1) } : null; }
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
    if (vus.length > (max || 80)) throw new Error('plus de ' + (max || 80) + ' pieces depuis ' + short(acteur) + '.' + nom + ', arret');
  }
  return vus;
}
const LIGNE = /ConveyorBelt|ConveyorLift|Build_Pipeline(MK2|MK1)?_C_/;
async function demonter(cle, pieces) {
  if (st.demonte[cle]) { console.log(cle.padEnd(34), 'deja demonte'); return; }
  console.log(cle.padEnd(34), pieces.length, 'pieces');
  if (DRY) { console.log('   ', pieces.map(short).join(' ')); return; }
  for (const a of pieces.filter((p) => LIGNE.test(p)).concat(pieces.filter((p) => !LIGNE.test(p)))) { try { await call('dismantle', a, true); } catch (e) { console.log('   ', short(a), ': deja absent'); } }
  st.demonte[cle] = pieces.length; save();
  await sleep(2500);
}

// --- demontage des anciennes lignes -----------------------------------------------------------------------------------
async function demontage() {
  const m1 = M(1), m2 = M(2);
  // acide : du tampon jusqu'aux premieres jonctions des lignes des K (gardees) ; les anciennes tetes en font partie
  const k1 = m1.actors['nitrique K 58400'], k2 = m2.actors['nitrique K 58400'];
  await demonter('ancien acide', await ligne(TAMPON_ACIDE, 'ConnectionAny1', [k1, k2], /Build_Pipeline(MK2|MK1|Junction_Cross|Pump|PumpMk2)?_C_/));
  // charbon compacte : des sorties des rangees B3 (derniers fusionneurs, gardes) jusqu'au repartiteur de l'export (garde)
  const c1 = m1.actors['compacte 8'], c2 = m2.actors['compacte 8'];
  const CONV = /Build_(Conveyor(BeltMk\d|LiftMk\d|AttachmentMerger|AttachmentSplitter|AttachmentSplitterSmart)|ResourceSink)_C_/;
  const p1 = await ligne(c1, 'Output1', [c2, EXPORT, FONDERIES], CONV), p2 = await ligne(c2, 'Output1', [c1, EXPORT, FONDERIES], CONV);
  await demonter('ancien charbon compacte', p1.concat(p2).filter((v, i, t) => t.indexOf(v) === i));
  if (DRY) return;
  // etats des modules : anciennes tetes et sorties retirees (cette phase les remplace)
  for (const m of [1, 2]) {
    const S = M(m);
    for (const k of ['nitrique K 53400', 'nitrique bas', 'nitrique arrivee', 'compacte sortie']) delete S.actors[k];
    for (const k of Object.keys(S.actors)) if (/^nitrique couloir /.test(k)) delete S.actors[k];
    for (const k of Object.keys(S.links)) if (/^(nitrique K 58400 > 53400|nitrique (n1 > bas|> tete|prec > couloir|couloir.*|bas.*)|compacte 8 > compacte sortie)$/.test(k)) delete S.links[k];
    fs.writeFileSync(MF(m), JSON.stringify(S, null, 1) + '\n');
  }
}

// --- colonnes ---------------------------------------------------------------------------------------------------------
async function colonnes() {
  etiquettes('circuit:couloir-ouest', 'role:colonne');
  for (const [j, y] of YW.entries()) {
    const p = (st.poteaux['w' + j] = st.poteaux['w' + j] || []);
    await empiler(p, 1, XW, y, REC.pole, 90, POLE0, 'w' + j + ' poteau');
    // support tourne contre le sens de marche de l'acide (vers le nord) : cap 90 (voir couloir-est.js)
    const s = (st.supports['w' + j] = st.supports['w' + j] || []);
    await empiler(s, 1, XW, y, REC.support, 90, SUP0, 'w' + j + ' support');
  }
}

// --- charbon compacte -------------------------------------------------------------------------------------------------
async function compacte() {
  etiquettes('circuit:couloir-ouest-compacte', 'role:ligne');
  let prev = null;
  for (const [i, md] of MODULES.entries()) {
    const C = await piece('compacte sortie ' + md.m, REC.merger, { x: XW, y: md.yC, z: ZC }, 90);
    await lien('compacte rangee ' + md.m + ' > sortie', REC.belt, { path: M(md.m).actors['compacte 8'], name: 'Output1' }, { path: C, name: 'Input3' });
    if (prev) await lien('compacte > sortie ' + md.m, REC.belt, prev, { path: C, name: 'Input1' });
    prev = { path: C, name: 'Output1' };
    // colonnes au sud de la sortie, jusqu'a la sortie du module suivant
    if (MODULES[i + 1]) for (const j of entre(md.yC, MODULES[i + 1].yC, true)) { await lien('compacte > w' + j, REC.belt, prev, { pole: pole(j), sens: S }); prev = bout('compacte > w' + j); }
  }
  // ascenseurs : fusionneurs l'un au-dessus de l'autre (x 537), relies du meme cote (sud, nord, ouest), haut : entree ouest
  const F0 = await piece('compacte ascenseur pied', REC.merger, { x: X_ASC, y: Y_ASC, z: Z_ASC[0] }, 90);   // entree nord, sortie sud
  const F1 = await piece('compacte ascenseur relais 1', REC.merger, { x: X_ASC, y: Y_ASC, z: Z_ASC[1] }, -90); // entree sud, sortie nord
  const F2 = await piece('compacte ascenseur relais 2', REC.merger, { x: X_ASC, y: Y_ASC, z: Z_ASC[2] }, 180); // entree nord (laterale), sortie ouest
  const H = await piece('compacte haut', REC.splitter, { x: X_ASC, y: Y_ASC, z: Z_HAUT }, 0);               // entree ouest ; est : fonderies ; sud : export
  // apres la sortie du module 1 : colonne w2, puis le pied des ascenseurs ; repartiteur intelligent pose ensuite sur le
  // convoyeur sortie 1 > w2, face au broyeur : tout vers les ascenseurs (centre, au sud), le trop-plein seul au broyeur (est)
  if (!st.pieces['compacte repartiteur']) await lien('compacte sortie 1 > w2', REC.belt, prev, { pole: pole(2), sens: S });
  await lien('compacte w2 > ascenseurs', REC.belt, bout(st.liens['compacte sortie 1 > w2'] ? 'compacte sortie 1 > w2' : 'compacte repartiteur > w2'), { path: F0, name: 'Input1' });
  const R = await surConvoyeur('compacte repartiteur', REC.smart, 'compacte sortie 1 > w2', { x: XW, y: Y_REP, z: ZC }, 'compacte sortie 1 > repartiteur', 'compacte repartiteur > w2');
  const B = await piece('compacte broyeur', REC.sink, { x: BROYEUR.x, y: BROYEUR.y, z: BROYEUR.z }, BROYEUR.yaw);
  await lien('compacte trop-plein', REC.belt, { path: R, name: 'Output3' }, { path: B, name: 'Input0' });
  if (!DRY && /Smart/.test(R)) console.log('regles', JSON.stringify(await call('smartRules', R, [{ item: 'any', output: 0 }, { item: 'overflow', output: 2 }])));
  await lien('compacte ascenseur 1', REC.lift, { path: F0, name: 'Output1' }, { path: F1, name: 'Input1' }, { snapTolerance: 400 });
  await lien('compacte ascenseur 2', REC.lift, { path: F1, name: 'Output1' }, { path: F2, name: 'Input2' }, { snapTolerance: 400 });
  await lien('compacte ascenseur 3', REC.lift, { path: F2, name: 'Output1' }, { path: H, name: 'Input1' }, { snapTolerance: 400 });
  await lien('compacte haut > fonderies', REC.belt, { path: H, name: 'Output1' }, { path: FONDERIES, name: 'Input1' });
  // branche de l'export : vers le sud a +99 m, puis vers l'est
  const X1 = await piece('compacte export relais', REC.merger, { x: X_ASC, y: Y_EXPORT[0], z: Z_HAUT }, 90);
  const X2 = await piece('compacte export coin', REC.merger, { x: X_ASC, y: Y_EXPORT[1], z: Z_HAUT }, 0);
  await lien('compacte haut > export', REC.belt, { path: H, name: 'Output2' }, { path: X1, name: 'Input1' });
  await lien('compacte export relais > coin', REC.belt, { path: X1, name: 'Output1' }, { path: X2, name: 'Input3' });
  await lien('compacte > export', REC.belt, { path: X2, name: 'Output1' }, { path: EXPORT, name: 'Input1' });
}

// --- acide nitrique ---------------------------------------------------------------------------------------------------
async function acide() {
  etiquettes('circuit:couloir-ouest-acide', 'role:conduite');
  const P = {};
  for (const a of PILONES_ACIDE) {
    const l = (st.supports[a.cle] = st.supports[a.cle] || []);
    await empiler(l, a.n, a.x, a.y, REC.support, a.cap, POLE0, 'acide ' + a.cle);
    P[a.cle] = l[a.n - 1] || 'PLAN:' + a.cle;
  }
  // chaque conduite finit sur le bout de la suivante quand celle-ci est deja posee (pilone refait apres coup), sinon sur
  // l'accroche du support
  const vers = (suivante, support) => (st.liens[suivante] ? { path: st.liens[suivante], name: 'PipelineConnection0' } : { path: support, name: 'SnapOnly0' });
  if (!st.pieces['acide jonction h3']) await lien('acide tampon > relais', REC.pipe, { path: TAMPON_ACIDE, name: 'ConnectionAny1' }, vers('acide relais > angle', P.relais));
  await lien('acide relais > angle', REC.pipe, bout('acide tampon > relais'), vers('acide angle > w0', P.angle));
  await lien('acide angle > w0', REC.pipe, bout('acide relais > angle'), vers('acide > w1', sup(0)));
  let prev = bout('acide angle > w0'), ySud = YW[0];
  for (const md of MODULES.slice().reverse()) {  // du sud au nord
    for (const j of entre(md.yA, ySud, false)) { await lien('acide > w' + j, REC.pipe, prev, { path: sup(j), name: 'SnapOnly0' }); prev = bout('acide > w' + j); }
    const J = await piece('acide tete ' + md.m, REC.junction, { x: XW, y: md.yA, z: ZA }, 0);
    await lien('acide > tete ' + md.m, REC.pipe, prev, { path: J, name: PLAT.S });
    await lien('acide tete ' + md.m + ' > K', REC.pipe, { path: J, name: PLAT.E }, { path: M(md.m).actors['nitrique K 58400'], name: PLAT.O });
    prev = { path: J, name: PLAT.N };
    ySud = md.yA;
  }
}

// Broyeur du trop-plein a l'est de la colonne (utilisateur, 31/10/2026 : « pose une sink a cote de ce melangeur »,
// puis « c'est un peu lourd un broyeur par module, pourquoi tu l'as branche sur le module ? tourne-le a 180 et
// branche-le sur la colonne ») : le trop-plein pose d'abord sur la ligne de la rangee du module 1 (repartiteur, son
// convoyeur, broyeur entree a l'est) est demonte (le jeu recoud la ligne de la rangee) ; broyeur repose tourne, entree
// a l'ouest (voir BROYEUR), raccorde a la sortie est du repartiteur intelligent de la colonne (compacte)
async function broyeurColonne() {
  if (!st.demonte['trop-plein du module 1']) {
    const pieces = ['compacte trop-plein 1 > broyeur'].map((k) => st.liens[k]).concat(['compacte trop-plein 1', 'compacte broyeur 1'].map((k) => st.pieces[k])).filter(Boolean);
    console.log('trop-plein du module 1 :', pieces.length, 'pieces');
    if (DRY) return;
    for (const a of pieces) { try { await call('dismantle', a, true); } catch (e) { console.log('   ', short(a), ': deja absent'); } }
    await sleep(2500);
    // ligne de la rangee recousue par le jeu : son nouveau convoyeur, de la sortie du dernier melangeur a la colonne
    const c = await connecte(M(1).actors['compacte 8'] + '.Output1');
    st.liens['compacte rangee 1 > sortie'] = c ? c.o : null;
    delete st.liens['compacte trop-plein 1 > broyeur']; delete st.liens['compacte rangee 1 > trop-plein'];
    delete st.pieces['compacte trop-plein 1']; delete st.pieces['compacte broyeur 1']; delete st.liens['compacte trop-plein']; delete st.pieces['compacte broyeur'];
    st.demonte['trop-plein du module 1'] = pieces.length; save();
    console.log('ligne de la rangee recousue :', c ? short(c.o) + ' -> ' + c.c : 'NON RECOUSUE');
  }
  await compacte();
}

// Angles de l'acide du tampon a la colonne : d'abord deux jonctions (relais 0 et 1), remplacees par des pilones de
// supports (utilisateur, 31/10/2026, en visant le relais 1 : « au lieu du raccord cible, met un pilone correctement
// oriente », puis « fais pareil pour le relais 0 ») ; chaque jonction et ses conduites sont demontees, puis l'acide est
// repris (acide)
const JONCTIONS_ACIDE = [['acide relais 1', ['acide relais 0 > 1', 'acide relais 1 > w0']], ['acide relais 0', ['acide tampon > relais 0', 'acide relais 0 > angle']]];
async function angleAcide() {
  for (const [j, ls] of JONCTIONS_ACIDE) {
    if (!st.pieces[j]) continue;
    const pieces = ls.map((k) => st.liens[k]).filter(Boolean).concat([st.pieces[j]]);
    console.log(j + ' :', pieces.length, 'pieces remplacees');
    if (DRY) continue;
    for (const a of pieces) { try { await call('dismantle', a, true); } catch (e) { console.log('   ', short(a), ': deja absent'); } }
    for (const k of ls) delete st.liens[k];
    delete st.pieces[j]; save();
    await sleep(2500);
  }
  if (!DRY) await acide();
}

// Acide de la gare N266 E53 h3 <- S150 O169 (utilisateur, 11/11/2026 : « ok on branche l'acide sur le couloir du fuel ») :
// son reservoir (quai q4, a l'etage 1, a la verticale des tampons de N266 E53) rejoint la ligne du couloir par une
// jonction sur son premier troncon, 9 m au nord du tampon du quai q2 (sortie nord ConnectionAny1 en (504,91 ; -2 690,61 ;
// +5,24 m), lue en jeu) : tampon q2 -> jonction (sud), jonction (nord) -> relais, reservoir h3 -> jonction (ouest, un
// seul tuyau qui part vers le nord et tourne vers l'est en descendant de 25 m). Quand le quai q2 passera a l'azote,
// retirer « acide tampon > jonction » : la jonction ne garde que l'acide de h3.
const TAMPON_ACIDE_H3 = PR + 'Build_IndustrialTank_C_2147267807';         // dechargement-g-state.json, « tampon acide »
const JONCTION_H3 = { x: 50491, y: -270000, z: 524 };                    // au z de la sortie du tampon q2
async function acideH3() {
  if (st.liens['acide h3 > relais']) throw new Error('raccord direct de h3 en place (acideH3Direct) : la jonction n\'a plus lieu d\'etre');
  etiquettes('circuit:couloir-ouest-acide', 'role:conduite');
  const P = st.supports.relais[st.supports.relais.length - 1];
  if (!st.demonte['acide tampon > relais'] && st.liens['acide tampon > relais']) {
    const pre = await call('build', REC.junction, JONCTION_H3, 0, { dryRun: true, ignore: [AIR, SOFT] });
    report('acide jonction h3 (essai)', pre);
    if (autorises(pre.blocking).length) throw new Error('jonction refusee');
    if (DRY) return;
    await call('dismantle', st.liens['acide tampon > relais'], true);
    st.demonte['acide tampon > relais'] = st.liens['acide tampon > relais']; delete st.liens['acide tampon > relais']; save();
    await sleep(2500);
  }
  const J = await piece('acide jonction h3', REC.junction, JONCTION_H3, 0);
  if (!st.demonte['acide tampon > jonction']) await lien('acide tampon > jonction', REC.pipe, { path: TAMPON_ACIDE, name: 'ConnectionAny1' }, { path: J, name: PLAT.S });
  await lien('acide jonction > relais', REC.pipe, { path: J, name: PLAT.N },
    st.liens['acide relais > angle'] ? { path: st.liens['acide relais > angle'], name: 'PipelineConnection0' } : { path: P, name: 'SnapOnly0' });
  await lien('acide h3 > jonction', REC.pipe, { path: TAMPON_ACIDE_H3, name: 'ConnectionAny1' }, { path: J, name: PLAT.O });
}

// Coupure du tampon q2 de h0 (utilisateur, 11/11/2026 : « coupe h0, je veux voir si la rotation des trains est suffisante
// pour approvisionner le fuel ») : le tuyau tampon q2 -> jonction est demonte ; l'acide du couloir ne vient plus que de h3.
// Pour revenir en arriere : supprimer « acide tampon > jonction » de st.demonte, puis acideH3 le repose.
async function coupeH0() {
  const a = st.liens['acide tampon > jonction'];
  if (!a) { console.log('deja coupe :', st.demonte['acide tampon > jonction'] || '?'); return; }
  console.log('demontage de', short(a));
  if (DRY) return;
  await call('dismantle', a, true);
  st.demonte['acide tampon > jonction'] = a; delete st.liens['acide tampon > jonction']; save();
  await sleep(2500);
  const J = (await call('connections', st.pieces['acide jonction h3'])).map((c) => c.name + (c.connected ? '+' : '-')).join(' ');
  const T = (await call('connections', TAMPON_ACIDE)).filter((c) => /Connection/.test(c.name)).map((c) => c.name + (c.connected ? '+' : '-')).join(' ');
  console.log('jonction :', J, '| tampon q2 h0 :', T);
}

// Raccord direct de h3 au relais (utilisateur, 11/11/2026 : apres avoir demonte la jonction h3 et ses deux tuyaux, « essaie
// de faire un truc un peu plus propre ») : le tampon q2 de h0 ne donne plus d'acide au couloir (coupeH0), la jonction n'a
// plus de raison d'etre. Un tuyau seul du reservoir au relais est trop long (FGCDPipeTooLong : 32 m a l'est, 21 m au nord,
// 41 m de descente) : pilone d'angle comme ceux du couloir (deux supports empiles, pied -17 m, tourne contre le sens de
// marche) au nord du reservoir, a la latitude du relais et a la hauteur de la ligne d'acide ; descente du reservoir vers le
// nord jusqu'au pilone, puis vers l'est jusqu'au bout de « acide relais > angle ». Marche : du nord (-90) a l'est (0) ->
// bissectrice -45, cap 135. Les pieces demontees par l'utilisateur sont notees dans st.demonte.
const PILONE_H3 = { cle: 'angle h3', x: 47291, y: -271200, cap: 135, n: 2 };
async function acideH3Direct() {
  etiquettes('circuit:couloir-ouest-acide', 'role:conduite');
  const par = " (demonte par l'utilisateur le 11/11/2026)";
  for (const k of ['acide h3 > jonction', 'acide jonction > relais']) if (st.liens[k]) { st.demonte[k] = st.liens[k] + par; delete st.liens[k]; }
  if (st.pieces['acide jonction h3']) { st.demonte['acide jonction h3'] = st.pieces['acide jonction h3'] + par; delete st.pieces['acide jonction h3']; }
  save();
  if (!st.liens['acide relais > angle']) throw new Error('tuyau « acide relais > angle » absent de l\'etat');
  const l = (st.supports[PILONE_H3.cle] = st.supports[PILONE_H3.cle] || []);
  await empiler(l, PILONE_H3.n, PILONE_H3.x, PILONE_H3.y, REC.support, PILONE_H3.cap, POLE0, 'acide ' + PILONE_H3.cle);
  const P = l[PILONE_H3.n - 1] || 'PLAN:' + PILONE_H3.cle;
  await lien('acide h3 > angle h3', REC.pipe, { path: TAMPON_ACIDE_H3, name: 'ConnectionAny1' },
    st.liens['acide angle h3 > relais'] ? { path: st.liens['acide angle h3 > relais'], name: 'PipelineConnection0' } : { path: P, name: 'SnapOnly0' });
  await lien('acide angle h3 > relais', REC.pipe, bout('acide h3 > angle h3'), { path: st.liens['acide relais > angle'], name: 'PipelineConnection0' });
}

// Acide des modules de carburant 3 a 5 (utilisateur, 13/11/2026 : « on passe a l'acide nitrique ») : la ligne finissait a
// la jonction de tete du module 2 (sortie nord libre) ; prolongee jusqu'au support w6, bout libre en attente des modules
// suivants (une jonction de tete par module, comme les modules 1 et 2). Reseau plein le 13/11 : acide en exces.
async function acideAttente() {
  etiquettes('circuit:couloir-ouest-acide', 'role:conduite');
  const J2 = st.pieces['acide tete 2'];
  const n = (await call('connections', J2)).find((c) => c.name === PLAT.N);
  if (n.connected && !st.liens['acide tete 2 > w6']) throw new Error('sortie nord de la jonction de tete du module 2 deja prise');
  await lien('acide tete 2 > w6', REC.pipe, { path: J2, name: PLAT.N }, { path: sup(6), name: 'SnapOnly0' });
}

// Module 3 (utilisateur, 14/11/2026 : raccords du module 3 par les couloirs) : seulement ses pieces (compacte() et acide()
// rejouent celles des modules 1 et 2, regles du repartiteur intelligent comprises). Positions relatives du module 2,
// 162 m plus au nord :
//  - acide : bout de « acide tete 2 > w6 » (acideAttente) -> w7 .. w9 -> jonction de tete du module 3 (y -314 000) ->
//    cote ouest de la premiere jonction des K ;
//  - charbon compacte : fusionneur de sortie du module 3 (y -316 440, entree est : ligne de sa rangee B3) -> vers le sud,
//    w10 .. w7 -> entree nord (libre) du fusionneur de sortie du module 2.
const MODULE3 = { yC: -316440, yA: -314000 };
async function module3() {
  const m3 = M(3).actors;
  etiquettes('circuit:couloir-ouest-acide', 'role:conduite', 'module:carburant-3');
  let prev = bout('acide tete 2 > w6');
  for (const j of entre(MODULE3.yA, YW[6], false)) { await lien('acide > w' + j, REC.pipe, prev, { path: sup(j), name: 'SnapOnly0' }); prev = bout('acide > w' + j); }
  const J = await piece('acide tete 3', REC.junction, { x: XW, y: MODULE3.yA, z: ZA }, 0);
  await lien('acide > tete 3', REC.pipe, prev, { path: J, name: PLAT.S });
  await lien('acide tete 3 > K', REC.pipe, { path: J, name: PLAT.E }, { path: m3['nitrique K 58400'], name: PLAT.O });
  etiquettes('circuit:couloir-ouest-compacte', 'role:ligne', 'module:carburant-3');
  const C2 = st.pieces['compacte sortie 2'];
  const in1 = (await call('connections', C2)).find((c) => c.name === 'Input1');
  if (in1.connected && !st.liens['compacte > sortie 2']) throw new Error('entree nord du fusionneur de sortie du module 2 deja prise');
  const C3 = await piece('compacte sortie 3', REC.merger, { x: XW, y: MODULE3.yC, z: ZC }, 90);
  await lien('compacte rangee 3 > sortie', REC.belt, { path: m3['compacte 8'], name: 'Output1' }, { path: C3, name: 'Input3' });
  prev = { path: C3, name: 'Output1' };
  for (const j of entre(MODULE3.yC, MODULES[0].yC, true)) { await lien('compacte > w' + j, REC.belt, prev, { pole: pole(j), sens: S }); prev = bout('compacte > w' + j); }
  await lien('compacte > sortie 2', REC.belt, prev, { path: C2, name: 'Input1' });
  etiquettes();
}

// Module 4 (utilisateur, 14/11/2026 : « on attaque le module 4 ») : module 3 decale de 162 m ; acide depuis la sortie nord
// de la jonction de tete du module 3, charbon compacte vers l'entree nord du fusionneur de sortie du module 3.
const MODULE4 = { yC: -332640, yA: -330200 };
async function module4() {
  const m4 = M(4).actors;
  etiquettes('circuit:couloir-ouest-acide', 'role:conduite', 'module:carburant-4');
  let prev = { path: st.pieces['acide tete 3'], name: PLAT.N };
  for (const j of entre(MODULE4.yA, MODULE3.yA, false)) {
    const k = prev.path === st.pieces['acide tete 3'] ? 'acide tete 3 > w' + j : 'acide > w' + j;
    await lien(k, REC.pipe, prev, { path: sup(j), name: 'SnapOnly0' }); prev = bout(k);
  }
  const J = await piece('acide tete 4', REC.junction, { x: XW, y: MODULE4.yA, z: ZA }, 0);
  await lien('acide > tete 4', REC.pipe, prev, { path: J, name: PLAT.S });
  await lien('acide tete 4 > K', REC.pipe, { path: J, name: PLAT.E }, { path: m4['nitrique K 58400'], name: PLAT.O });
  etiquettes('circuit:couloir-ouest-compacte', 'role:ligne', 'module:carburant-4');
  const C3 = st.pieces['compacte sortie 3'];
  const in1 = (await call('connections', C3)).find((c) => c.name === 'Input1');
  if (in1.connected && !st.liens['compacte > sortie 3']) throw new Error('entree nord du fusionneur de sortie du module 3 deja prise');
  const C4 = await piece('compacte sortie 4', REC.merger, { x: XW, y: MODULE4.yC, z: ZC }, 90);
  await lien('compacte rangee 4 > sortie', REC.belt, { path: m4['compacte 8'], name: 'Output1' }, { path: C4, name: 'Input3' });
  prev = { path: C4, name: 'Output1' };
  for (const j of entre(MODULE4.yC, MODULE3.yC, true)) { await lien('compacte > w' + j, REC.belt, prev, { pole: pole(j), sens: S }); prev = bout('compacte > w' + j); }
  await lien('compacte > sortie 3', REC.belt, prev, { path: C3, name: 'Input1' });
  etiquettes();
}

// Module 5 (utilisateur, 14/11/2026 : « go construit le module 5 rocket fuel ») : module 4 decale de 162 m ; acide depuis
// la sortie nord de la jonction de tete du module 4, charbon compacte vers l'entree nord du fusionneur de sortie du module 4.
const MODULE5 = { yC: -348840, yA: -346400 };
async function module5() {
  const m5 = M(5).actors;
  etiquettes('circuit:couloir-ouest-acide', 'role:conduite', 'module:carburant-5');
  const J4 = st.pieces['acide tete 4'];
  const n4 = (await call('connections', J4)).find((c) => c.name === PLAT.N);
  if (n4.connected && !st.liens['acide tete 4 > w15']) throw new Error('sortie nord de la jonction de tete du module 4 deja prise');
  let prev = { path: J4, name: PLAT.N };
  for (const j of entre(MODULE5.yA, MODULE4.yA, false)) {
    const k = prev.path === J4 ? 'acide tete 4 > w' + j : 'acide > w' + j;
    await lien(k, REC.pipe, prev, { path: sup(j), name: 'SnapOnly0' }); prev = bout(k);
  }
  const J = await piece('acide tete 5', REC.junction, { x: XW, y: MODULE5.yA, z: ZA }, 0);
  await lien('acide > tete 5', REC.pipe, prev, { path: J, name: PLAT.S });
  await lien('acide tete 5 > K', REC.pipe, { path: J, name: PLAT.E }, { path: m5['nitrique K 58400'], name: PLAT.O });
  etiquettes('circuit:couloir-ouest-compacte', 'role:ligne', 'module:carburant-5');
  const C4 = st.pieces['compacte sortie 4'];
  const in1 = (await call('connections', C4)).find((c) => c.name === 'Input1');
  if (in1.connected && !st.liens['compacte > sortie 4']) throw new Error('entree nord du fusionneur de sortie du module 4 deja prise');
  const C5 = await piece('compacte sortie 5', REC.merger, { x: XW, y: MODULE5.yC, z: ZC }, 90);
  await lien('compacte rangee 5 > sortie', REC.belt, { path: m5['compacte 8'], name: 'Output1' }, { path: C5, name: 'Input3' });
  prev = { path: C5, name: 'Output1' };
  for (const j of entre(MODULE5.yC, MODULE4.yC, true)) { await lien('compacte > w' + j, REC.belt, prev, { pole: pole(j), sens: S }); prev = bout('compacte > w' + j); }
  await lien('compacte > sortie 4', REC.belt, prev, { path: C4, name: 'Input1' });
  etiquettes();
}

async function verifie() {
  let libres = 0;
  for (const [k, a] of Object.entries(st.pieces)) {
    const f = (await call('connections', a)).filter((c) => !c.connected && !/Power|SnapOnly/.test(c.name)).map((c) => c.name);
    if (f.length) { libres += f.length; console.log(k.padEnd(34), 'libres :', f.join(' ')); }
  }
  console.log(Object.keys(st.pieces).length, 'pieces,', Object.keys(st.liens).length, 'liaisons,', libres, 'connecteurs libres');
}

const PHASES = { demontage, colonnes, compacte, acide, broyeurColonne, angleAcide, acideH3, coupeH0, acideH3Direct, acideAttente, module3, module4, module5, verifie };
(async () => {
  const ph = PHASES[process.argv[2]];
  if (!ph) throw new Error('phase : ' + Object.keys(PHASES).join(' | '));
  const T = require('./tracer');
  const src = await T.loadArea({ x0: 47000, y0: -351000, x1: 62000, y1: -266000 });   // y0 : jusqu'au module 5 (14/11/2026)
  try { await ph(); } finally { await call('streamingSourceRemove', src); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
