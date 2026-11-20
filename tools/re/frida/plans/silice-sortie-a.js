// Ligne de sortie du bloc A de l'atelier de silice des circuits -> tampon du q4 de N204 O100 (utilisateur, 15/11/2026 :
// « go » apres l'alimentation du bloc A ; quai q4 de N204 O100 en chargement, tampon tampon-q4-n204.js).
// Trace (routeur-air.js, base geographique et base de l'usine relue le 15/11/2026 a 20:56) : a plat a 65 m depuis la
// sortie ouest du collecteur du bloc A (-702 ; -1 517), relais aux virages et tous les 40 m environ : vers le nord le long
// de x -711 jusqu'a y -1 849, vers l'ouest le long de y -1 849 jusqu'a x -915, vers le nord le long de x -915 jusqu'a
// y -1 985, vers l'ouest jusqu'a la colonne (-943,2 ; -1 985), 24 m au sud de l'entree du tampon. Colonne : relais
// empiles a 65, 37 et 8,5 m, ascenseurs de 28 m (face nord, puis face sud), convoyeur a plat de 24 m jusqu'a l'entree
// haute du conteneur (Input1, 8,5 m).
// usage : node silice-sortie-a.js pose [--dry] | verifie         etat : silice-sortie-a-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'silice-sortie-a-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche|refuse/.test(e.message)) throw e; await sleep(1500); } } }
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const MRG = 'Recipe_ConveyorAttachmentMerger_C', BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const COLLECTEUR = PRE + 'Build_ConveyorAttachmentMerger_C_2145876922'; // sortie Output1 vers l'ouest, 65 m
const TAMPON = PRE + 'Build_StorageContainerMk2_C_2145767539'; // entree haute Input1 (-943,2 ; -2 009,2 ; 8,5 m)
const Z = 6500, Z2 = 3700, Z3 = 849, XC = -94320, YC = -198500;
// relais a plat (trace du routeur) : [nom, x, y, sortie]
const TRACE = [[-71120, -151700, 'N'], [-71120, -155700, 'N'], [-71120, -160100, 'N'], [-71120, -164100, 'N'], [-71120, -168500, 'N'],
  [-71120, -172500, 'N'], [-71120, -176500, 'N'], [-71120, -180900, 'N'], [-71120, -184900, 'O'], [-75120, -184900, 'O'],
  [-79120, -184900, 'O'], [-83520, -184900, 'O'], [-87520, -184900, 'O'], [-91520, -184900, 'N'], [-91520, -188500, 'N'],
  [-91520, -191700, 'N'], [-91520, -195300, 'N'], [-91520, -198500, 'O']];
const RELAIS = TRACE.map(([x, y, cap], i) => ['S' + i, x, y, Z, cap]);
// colonne : haut (entree est, sortie nord vers l'ascenseur 1), milieu (entree nord, sortie sud vers l'ascenseur 2),
// bas (entree sud, sortie nord vers le tampon)
RELAIS.push(['C65', XC, YC, Z, 'N'], ['C37', XC, YC, Z2, 'S'], ['C9', XC, YC, Z3, 'N']);
const OPP = { N: 'S', S: 'N', E: 'O', O: 'E' };

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(14), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  let r = await rpc('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || AIR); o.ignore = [...(o.ignore || []), SOFT];
    const t = await rpc('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(14), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('build', recipe, at, yaw, o); }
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
  if (!from || !to) { console.log(key.padEnd(14), 'a construire'); return null; }
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  const recipe = lift ? LIFT : BELT, base = lift ? { snapTolerance: 400 } : {};
  let r = await rpc('belt', recipe, from, a, { path: to, name: b }, Object.assign({ dryRun: DRY }, base));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, base, { ignore: [SOFT] });
    const t = await rpc('belt', recipe, from, a, { path: to, name: b }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(14), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('belt', recipe, from, a, { path: to, name: b }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}

async function pose() {
  const src = await require('./tracer').loadArea({ x0: -95500, y0: -201500, x1: -69500, y1: -150500 });
  try {
    etiquettes('circuit:silice-circuits', 'role:sortie-bloc-a');
    for (const [k, x, y, z, cap] of RELAIS) await build(k, MRG, { x, y, z }, CAP[cap], AIR);
    if (DRY) { console.log('raccords : apres la pose des relais'); return; }
    const A = (k) => st.actors[k];
    await lien('collecteur > S0', COLLECTEUR, 'O', A('S0'), 'E');
    for (let i = 1; i < TRACE.length; i++) {
      const out = TRACE[i - 1][2];
      await lien('S' + (i - 1) + ' > S' + i, A('S' + (i - 1)), out, A('S' + i), OPP[out]);
    }
    await lien('S' + (TRACE.length - 1) + ' > C65', A('S' + (TRACE.length - 1)), 'O', A('C65'), 'E');
    // ascenseurs entre connecteurs empiles, du meme cote (face nord, puis face sud)
    await lien('C65 > C37', A('C65'), 'N', A('C37'), 'N', true);
    await lien('C37 > C9', A('C37'), 'S', A('C9'), 'S', true);
    await lien('C9 > tampon', A('C9'), 'N', TAMPON, 'S');
  } finally { etiquettes(); await rpc('streamingSourceRemove', src); }
}

async function verifie() {
  for (const [k, a] of Object.entries(st.actors)) {
    const l = (await rpc('connections', a)).filter((c) => !c.connected).map((c) => c.name);
    console.log(k.padEnd(5), short(a).padEnd(52), l.length ? 'libres : ' + l.join(', ') : 'tout raccorde');
  }
  console.log(Object.keys(st.links).length, 'convoyeurs / ascenseurs');
}

(async () => {
  const ph = { pose, verifie }[phase];
  if (!ph) throw new Error('usage : node silice-sortie-a.js pose [--dry] | verifie');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
