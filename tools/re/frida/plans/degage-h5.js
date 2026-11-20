// Devant des quais de la gare h5 de N266 E126 (53 m) degage pour ses futurs tampons et la distribution de ses sorties
// (utilisateur, 15/11/2026 : « il va falloir degager la sortie de la gare du niveau 3, on va en avoir besoin », « de quoi
// placer des tampons », « et distribuer les sorties »). Bande liberee : x 1 190 .. 1 278, y -2 676 .. -2 700, 50 .. 62 m ;
// les lignes a 64,5 m et plus restent au-dessus. Les deux descentes qui la traversaient sont reportees :
//  - acier / caoutchouc (ligne a 93 m le long de y -2 680) : colonne a l'ouest des quais, sous le relais d'arrivee
//    (1 184 ; -2 680 ; 93 m) : ascenseur face est -> relais a 63 m, ascenseur face ouest -> relais a 33,4 m, puis
//    convoyeur au nord, relais (1 184 ; -2 693) et convoyeur vers l'est jusqu'au relais existant (1 224,6 ; -2 693 ; 33,4 m)
//    au-dessus du tampon q3 de h3 (son convoyeur vers le tampon ne change pas) ;
//  - collecteur des stators : dernier relais recule de y -2 692 a y -2 708 (au nord de la bande), descente sur place
//    (face sud) jusqu'a 17,5 m, puis fusionneur insere sur la ligne des rotors (y -2 692, 17,5 m) en amont de l'ascenseur
//    du tampon q4 de h3 ; l'ancienne fin (angle a x 1 241, descente a x 1 233, retour a 16,5 m jusqu'a x 1 165) est demontee.
// usage : node degage-h5.js pose [--dry] | verifie        etat : degage-h5-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'degage-h5-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'retires', 'releve']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche|refuse/.test(e.message)) throw e; await sleep(1500); } } }
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const MRG = 'Recipe_ConveyorAttachmentMerger_C', BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const P = (id) => (id.startsWith('/') ? id : PRE + id);

// acier / caoutchouc
const A_HAUT = 'Build_ConveyorAttachmentMerger_C_2144099413';   // (1 184 ; -2 680 ; 93 m), sortie vers l'est
const A_BAS = 'Build_ConveyorAttachmentMerger_C_2144098798';    // (1 224,6 ; -2 693 ; 33,4 m) -> tampon q3 de h3
const A_VIEUX = ['Build_ConveyorLiftMk6_C_2144095794', 'Build_ConveyorLiftMk6_C_2144095771', 'Build_ConveyorAttachmentMerger_C_2144095979',
  'Build_ConveyorAttachmentMerger_C_2144095921', 'Build_ConveyorBeltMk6_C_2144095940'];
// collecteur des stators
const C5 = 'Build_ConveyorAttachmentMerger_C_2145672283';       // (1 212 ; -2 722 ; 64,5 m)
const C_VIEUX = ['Build_ConveyorAttachmentMerger_C_2145672256', 'Build_ConveyorBeltMk6_C_2145671289', 'Build_ConveyorBeltMk6_C_2145670672',
  'Build_ConveyorBeltMk6_C_2145670543', 'Build_ConveyorLiftMk6_C_2147426753', 'Build_ConveyorAttachmentMerger_C_2147427153',
  'Build_ConveyorAttachmentMerger_C_2147427008', 'Build_ConveyorAttachmentMerger_C_2147426902', 'Build_ConveyorAttachmentMerger_C_2147426805',
  'Build_ConveyorAttachmentMerger_C_2147426616', 'Build_ConveyorAttachmentMerger_C_2147426423', 'Build_ConveyorBeltMk6_C_2147426960',
  'Build_ConveyorBeltMk6_C_2147426853', 'Build_ConveyorBeltMk6_C_2147426548', 'Build_ConveyorBeltMk6_C_2147426328', 'Build_ConveyorBeltMk6_C_2147426198'];
const ARRIVEE_R1 = 'Build_ConveyorBeltMk6_C_2145670672';        // arrivee de la rangee 1 dans l'ancien dernier relais
const ROTORS = 'Build_ConveyorBeltMk6_C_2145801764';            // ligne des rotors + stators vers l'ascenseur du tampon q4 de h3

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(18), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  let r = await rpc('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || AIR); o.ignore = [...(o.ignore || []), SOFT];
    const t = await rpc('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(18), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('build', recipe, at, yaw, o); }
  }
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function port(actor, direction, d) {
  const v = CARD[d];
  const list = (await rpc('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function lien(key, from, fromDir, to, toDir, lift) {
  if (st.links[key]) return st.links[key];
  const a = fromDir ? await port(from, 'output', fromDir) : from.split('.').pop();
  const fromA = fromDir ? from : from.split('.').slice(0, -1).join('.');
  const b = toDir ? await port(to, 'input', toDir) : to.split('.').pop();
  const toA = toDir ? to : to.split('.').slice(0, -1).join('.');
  const recipe = lift ? LIFT : BELT, base = lift ? { snapTolerance: 400 } : {};
  let r = await rpc('belt', recipe, fromA, a, { path: toA, name: b }, Object.assign({ dryRun: DRY }, base));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, base, { ignore: [SOFT] });
    const t = await rpc('belt', recipe, fromA, a, { path: toA, name: b }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(18), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('belt', recipe, fromA, a, { path: toA, name: b }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
async function inserer(key, belt, at) {
  if (st.actors[key]) return st.actors[key];
  const vise = { x: at.x, y: at.y, z: at.z + 300 };
  const pre = await rpc('buildAim', MRG, vise, at, { onActor: belt, dryRun: true });
  if (DRY) { report(key, pre); return null; }
  const souple = pre.blocking && pre.blocking.length === 1 && pre.blocking[0] === SOFT;
  if (pre.blocking && pre.blocking.length && !souple) throw new Error(key + ' : refuse ' + JSON.stringify(pre.blocking));
  const r = await rpc('buildAim', MRG, vise, at, souple ? { onActor: belt, ignore: [SOFT] } : { onActor: belt });
  report(key, r);
  st.actors[key] = r.actor; save();
  return r.actor;
}
async function retire(key, paths) {
  if (st.retires[key] || DRY) { if (DRY) console.log(key.padEnd(18), 'a demonter :', paths.length, 'pieces'); return; }
  const res = await rpc('dismantleMany', paths.map(P), true); // pieces posees hors session : force (demande de l'utilisateur)
  console.log(key.padEnd(18), 'demonte', JSON.stringify(res).slice(0, 200));
  if (res.failed && res.failed.length) throw new Error(key + ' : demontage incomplet');
  st.retires[key] = true; save();
}

async function pose() {
  // releves avant demontage : hauteur du relais d'arrivee de l'acier, amont de l'arrivee de la rangee 1
  if (!st.releve.zHaut) { st.releve.zHaut = (await rpc('pose', P(A_HAUT))).location.z; st.releve.zBas = (await rpc('pose', P(A_BAS))).location.z; save(); }
  if (!st.releve.amontR1) {
    const a0 = (await rpc('connections', P(ARRIVEE_R1))).find((c) => c.name === 'ConveyorAny0');
    if (!a0 || !a0.to) throw new Error('arrivee de la rangee 1 sans amont');
    st.releve.amontR1 = a0.to; save();
  }
  const zH = st.releve.zHaut, zB = st.releve.zBas, z63 = Math.round((zH + zB) / 2);
  // --- acier / caoutchouc ---
  etiquettes('circuit:usine-stators-e126', 'role:descente-acier');
  await retire('acier ancien', A_VIEUX);
  const R63 = await build('acier 63', MRG, { x: 118400, y: -268000, z: z63 }, CAP.O, AIR);
  const R33 = await build('acier 33', MRG, { x: 118400, y: -268000, z: zB }, CAP.N, AIR);
  const RB = await build('acier relais', MRG, { x: 118400, y: -269300, z: zB }, CAP.E, AIR);
  // --- collecteur des stators ---
  etiquettes('circuit:usine-stators-e126', 'role:collecteur-stators');
  await retire('collecteur fin', C_VIEUX);
  const C6 = await build('collecteur fin', MRG, { x: 121200, y: -270800, z: 6450 }, CAP.S, AIR);
  const C7 = await build('collecteur bas', MRG, { x: 121200, y: -270800, z: 1750 }, CAP.O, AIR);
  const MI = await inserer('fusion rotors', P(ROTORS), { x: 118200, y: -269200, z: 1750 });
  if (DRY) { console.log('raccords : apres la pose des relais'); return; }
  etiquettes('circuit:usine-stators-e126', 'role:descente-acier');
  await lien('acier 93 > 63', P(A_HAUT), 'E', R63, 'E', true);
  await lien('acier 63 > 33', R63, 'O', R33, 'O', true);
  await lien('acier 33 > relais', R33, 'N', RB, 'S');
  await lien('acier relais > q3', RB, 'E', P(A_BAS), 'O');
  etiquettes('circuit:usine-stators-e126', 'role:collecteur-stators');
  await lien('c5 > fin', P(C5), 'S', C6, 'N');
  await lien('rangee 1 > fin', st.releve.amontR1, null, C6, 'O');
  await lien('fin > bas', C6, 'S', C7, 'S', true);
  await lien('bas > rotors', C7, 'O', MI, 'N');
}

async function verifie() {
  for (const [k, a] of Object.entries(st.actors)) {
    const l = (await rpc('connections', a)).filter((c) => !c.connected).map((c) => c.name);
    console.log(k.padEnd(16), short(a).padEnd(50), l.length ? 'libres : ' + l.join(', ') : 'tout raccorde');
  }
  console.log(Object.keys(st.links).length, 'convoyeurs / ascenseurs poses');
}

(async () => {
  const ph = { pose, verifie }[phase];
  if (!ph) throw new Error('usage : node degage-h5.js pose [--dry] | verifie');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; }).finally(() => etiquettes());
