// Usine de stators de N266 E126 : face est rentree contre les piles de tubes d'acier (utilisateur, 15/11/2026 : « on
// s'etale beaucoup trop a l'est », « tu as fait quoi, j'ai toujours ces belt qui depassent », « go », « pose tout je te fais
// confiance »).
//  - boucles de montee des lingots (une par rangee, y -2 730 / -2 790 / -2 850 / -2 910) : colonne de 3 relais empiles
//    (1, 33, 67 m) reposee de x 1 218 a x 1 206, meme montage : lingots des raffineries du sol (relais d'amont a x 1 168,
//    1 m) -> relais bas, ascenseur face est -> relais a 33 m (lingots des raffineries du haut, relais d'amont a x 1 168,
//    33 m), ascenseur face nord -> relais haut (67 m) -> repartiteur d'arrivee de la pile de tubes (x 1 196, y + 33 m) ;
//  - collecteur des stators : relais a 64,5 m repose de x 1 230 a x 1 212 (memes y, -2 872 .. -2 692), arrivees des
//    rangees depuis leurs relais a x 1 190 (22 m au lieu de 39), puis vers l'est jusqu'au relais d'angle existant
//    (1 241 ; -2 691), d'ou la descente vers le tampon q4 de h3 ne change pas.
// La pile de minerai (layouts/pile-e126-minerai.json) est ensuite ramenee sous le collecteur (x 1 212).
// usage : node compacte-e126.js boucles [--dry] | collecteur [--dry] | verifie      etat : compacte-e126-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'compacte-e126-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'retires', 'releve']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche|refuse/.test(e.message)) throw e; await sleep(1500); } } }
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const MRG = 'Recipe_ConveyorAttachmentMerger_C', BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const P = (id) => PRE + id;
const XB = 120600, XC = 121200; // nouvelles colonnes des boucles, nouveau collecteur

// boucles (releve de la base du 15/11/2026 22:22, verifie en jeu avant demontage)
const BOUCLES = [
  { y: -273000, U1: 'Build_ConveyorAttachmentMerger_C_2144571559.Output1', U33: 'Build_ConveyorAttachmentMerger_C_2144570047.Output1', D: 'Build_ConveyorAttachmentSplitter_C_2144559892.Input1',
    vieux: ['Build_ConveyorBeltMk6_C_2144568238', 'Build_ConveyorAttachmentMerger_C_2144568346', 'Build_ConveyorLiftMk6_C_2144568206', 'Build_ConveyorAttachmentMerger_C_2144568337', 'Build_ConveyorBeltMk6_C_2144568054', 'Build_ConveyorLiftMk6_C_2144567951', 'Build_ConveyorAttachmentMerger_C_2144568321', 'Build_ConveyorBeltMk6_C_2144529225'] },
  { y: -279000, U1: 'Build_ConveyorAttachmentMerger_C_2144482649.Output1', U33: 'Build_ConveyorAttachmentMerger_C_2144480799.Output1', D: 'Build_ConveyorAttachmentSplitter_C_2144471658.Input1',
    vieux: ['Build_ConveyorBeltMk6_C_2144478842', 'Build_ConveyorAttachmentMerger_C_2144478970', 'Build_ConveyorLiftMk6_C_2144478805', 'Build_ConveyorAttachmentMerger_C_2144478955', 'Build_ConveyorBeltMk6_C_2144478654', 'Build_ConveyorLiftMk6_C_2144478543', 'Build_ConveyorAttachmentMerger_C_2144478935', 'Build_ConveyorBeltMk6_C_2144439216'] },
  { y: -285000, U1: 'Build_ConveyorAttachmentMerger_C_2144422075.Output1', U33: 'Build_ConveyorAttachmentMerger_C_2144420154.Output1', D: 'Build_ConveyorAttachmentSplitter_C_2144411255.Input1',
    vieux: ['Build_ConveyorBeltMk6_C_2144418127', 'Build_ConveyorAttachmentMerger_C_2144418252', 'Build_ConveyorLiftMk6_C_2144418091', 'Build_ConveyorAttachmentMerger_C_2144418230', 'Build_ConveyorBeltMk6_C_2144417934', 'Build_ConveyorLiftMk6_C_2144417824', 'Build_ConveyorAttachmentMerger_C_2144418219', 'Build_ConveyorBeltMk6_C_2144378415'] },
  { y: -291000, U1: 'Build_ConveyorAttachmentMerger_C_2144361299.Output1', U33: 'Build_ConveyorAttachmentMerger_C_2144359382.Output1', D: 'Build_ConveyorAttachmentSplitter_C_2144349964.Input1',
    vieux: ['Build_ConveyorBeltMk6_C_2144357290', 'Build_ConveyorAttachmentMerger_C_2144357410', 'Build_ConveyorLiftMk6_C_2144357253', 'Build_ConveyorAttachmentMerger_C_2144357390', 'Build_ConveyorBeltMk6_C_2144357102', 'Build_ConveyorLiftMk6_C_2144356991', 'Build_ConveyorAttachmentMerger_C_2144357379', 'Build_ConveyorBeltMk6_C_2144317447'] },
];
// collecteur : relais (y, arrivee d'une rangee : convoyeur actuel depuis le relais de x 1 190), du nord au sud
const COLLECTEUR = [
  { y: -287200, vieux: 'Build_ConveyorAttachmentMerger_C_2144316657', arrivee: 'Build_ConveyorBeltMk6_C_2144316551' },
  { y: -284200, vieux: 'Build_ConveyorAttachmentMerger_C_2144316646' },
  { y: -281200, vieux: 'Build_ConveyorAttachmentMerger_C_2144377636', arrivee: 'Build_ConveyorBeltMk6_C_2144377529' },
  { y: -278200, vieux: 'Build_ConveyorAttachmentMerger_C_2144377625' },
  { y: -275200, vieux: 'Build_ConveyorAttachmentMerger_C_2144438524', arrivee: 'Build_ConveyorBeltMk6_C_2144438335' },
  { y: -272200, vieux: 'Build_ConveyorAttachmentMerger_C_2144438515' },
  { y: -269200, vieux: 'Build_ConveyorAttachmentMerger_C_2144504666', arrivee: 'Build_ConveyorBeltMk6_C_2144504556' },
];
const CHAINE_VIEUX = ['Build_ConveyorBeltMk6_C_2144316429', 'Build_ConveyorBeltMk6_C_2144316305', 'Build_ConveyorBeltMk6_C_2144377403',
  'Build_ConveyorBeltMk6_C_2144377277', 'Build_ConveyorBeltMk6_C_2144438298', 'Build_ConveyorBeltMk6_C_2144438176', 'Build_ConveyorBeltMk6_C_2147427091'];
const ANGLE = 'Build_ConveyorAttachmentMerger_C_2147427153'; // (1 241 ; -2 691 ; 64,5 m) : descente vers le tampon q4 de h3
const ZC = 6450;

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
// lien d'un connecteur donne (« acteur.connecteur ») ou d'un cote (acteur, direction cardinale) vers un autre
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
async function retire(key, paths) {
  if (st.retires[key]) return;
  if (DRY) { console.log(key.padEnd(18), 'a demonter :', paths.length, 'pieces'); return; }
  // pieces du montage d'origine (posees hors session) : force, demande de l'utilisateur (« pose tout je te fais confiance »)
  const res = await rpc('dismantleMany', paths.map(P), true);
  console.log(key.padEnd(18), 'demonte', JSON.stringify(res).slice(0, 200));
  if (res.failed && res.failed.length) throw new Error(key + ' : demontage incomplet');
  st.retires[key] = true; save();
}

async function boucles() {
  etiquettes('circuit:usine-stators-e126', 'role:boucle-lingots');
  for (const [i, b] of BOUCLES.entries()) {
    const k = 'b' + (i + 1);
    // hauteurs des 3 relais releves sur les anciens (memes hauteurs), avant demontage
    if (!st.releve[k]) {
      const z = [];
      for (const v of [b.vieux[1], b.vieux[3], b.vieux[6]]) z.push((await rpc('pose', P(v))).location.z);
      st.releve[k] = z; save();
    }
    const [z1, z2, z3] = st.releve[k];
    if (!DRY) await retire(k + ' ancienne', b.vieux);
    const M1 = await build(k + ' bas', MRG, { x: XB, y: b.y, z: z1 }, CAP.E, AIR);
    const M2 = await build(k + ' milieu', MRG, { x: XB, y: b.y, z: z2 }, CAP.N, AIR);
    const M3 = await build(k + ' haut', MRG, { x: XB, y: b.y, z: z3 }, CAP.S, AIR);
    if (DRY) continue;
    await lien(k + ' sol > bas', P(b.U1), null, M1, 'O');
    await lien(k + ' 33m > milieu', P(b.U33), null, M2, 'O');
    await lien(k + ' bas > milieu', M1, 'E', M2, 'E', true);
    await lien(k + ' milieu > haut', M2, 'N', M3, 'N', true);
    await lien(k + ' haut > pile', M3, 'S', P(b.D), null);
  }
}

async function collecteur() {
  etiquettes('circuit:usine-stators-e126', 'role:collecteur-stators');
  // amont de chaque arrivee : connecteur de depart du convoyeur actuel (relais de x 1 190)
  for (const c of COLLECTEUR) if (c.arrivee && !st.releve['amont ' + c.y]) {
    const cs = await rpc('connections', P(c.arrivee));
    const a0 = cs.find((x) => x.name === 'ConveyorAny0');
    if (!a0 || !a0.to) throw new Error('arrivee ' + c.arrivee + ' sans amont');
    st.releve['amont ' + c.y] = a0.to; save();
  }
  if (!DRY) await retire('collecteur ancien', [...COLLECTEUR.map((c) => c.vieux), ...COLLECTEUR.filter((c) => c.arrivee).map((c) => c.arrivee), ...CHAINE_VIEUX]);
  const R = [];
  for (const [i, c] of COLLECTEUR.entries()) R.push(await build('c' + i, MRG, { x: XC, y: c.y, z: ZC }, i === COLLECTEUR.length - 1 ? CAP.E : CAP.S, AIR));
  if (DRY) return;
  for (let i = 1; i < COLLECTEUR.length; i++) await lien('c' + (i - 1) + ' > c' + i, R[i - 1], 'S', R[i], 'N');
  for (const [i, c] of COLLECTEUR.entries()) if (c.arrivee) await lien('rangee > c' + i, st.releve['amont ' + c.y], null, R[i], 'O');
  await lien('c' + (COLLECTEUR.length - 1) + ' > angle', R[COLLECTEUR.length - 1], 'E', P(ANGLE), 'O');
}

async function verifie() {
  for (const [k, a] of Object.entries(st.actors)) {
    const l = (await rpc('connections', a)).filter((c) => !c.connected).map((c) => c.name);
    console.log(k.padEnd(12), short(a).padEnd(50), l.length ? 'libres : ' + l.join(', ') : 'tout raccorde');
  }
  console.log(Object.keys(st.links).length, 'convoyeurs / ascenseurs poses');
}

(async () => {
  const ph = { boucles, collecteur, verifie }[phase];
  if (!ph) throw new Error('usage : node compacte-e126.js boucles [--dry] | collecteur [--dry] | verifie');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; }).finally(() => etiquettes());
