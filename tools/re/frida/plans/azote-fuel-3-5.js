// Azote des modules de carburant 3, 4 et 5 (utilisateur, 13/11/2026 : « on passe a l'azote ») : 150 m3/min par module,
// 750 pour les cinq = q1 (300) + q2 (450) de N266 E53 <- N204 O100 (« normalement y'a 750 d'azote qui arrive »). Les deux
// arrivent aujourd'hui par la traverse d'azote (q2 par J0 -> Ji, azote-fuel-q2.js) puis un seul tuyau Mk2 a l'etage 1 de la
// colonne du couloir est : 600 m3/min au plus, pour 750.
// Ligne N2b : sortie nord libre de J0 (jonction du reservoir du q2) -> relais (jonctions en l'air) le long de y -2 722 a
// +8,75 m (bande libre au sud du module 1, qui commence a y -2 724) -> jonction d'entree dans la colonne entre c0 et c1
// (x 752, 2 m au-dessus du petrole D ; l'abord de c0 est pris par les deux ascenseurs de soufre et les tuyaux du pied) ->
// supports de l'etage 6 de c1 a c6 (couloir-est.js colonnes) ; bout libre en c6, en attente des modules 3 a 5. Le q2 se
// partage entre la traverse (modules 1 et 2, avec le q1) et N2b.
// node azote-fuel-3-5.js ligne [--dry]     etat : azote-fuel-3-5-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'azote-fuel-3-5-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const J0 = PRE + 'Build_PipelineJunction_Cross_C_2146827373';    // jonction du reservoir du q2 (505 ; -2 699 ; 5 m)
const REC = { pipe: 'Recipe_PipelineMK2_C', junction: 'Recipe_PipelineJunction_Cross_C' };
const SOFT = 'FGCDEncroachingSoftClearance', AIR = 'FGCDInvalidFloor';
const PLAT = { O: 'Connection0', E: 'Connection1', S: 'Connection2', N: 'Connection3' };   // jonction a plat, cap 0
const ETAGE = 6, Z = -500 + 200 * (ETAGE - 1) + 375;   // accroche du support d'etage 6 (couloir-est.js : zSup)
const YL = -272200, XC = 75200;
const RELAIS = [51400, 56000, 60600, 65200, 69800];      // x des relais le long de y -2 722 (46 m)
const ENTREE = { x: XC, y: -272200, z: Z };              // jonction d'entree dans la colonne, entre c0 (-2 710) et c1 (-2 750)

function report(key, r) {
  console.log(key.padEnd(26), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai' : 'NON construit',
    r.blocking && r.blocking.length ? JSON.stringify(r.blocking) : '', r.snapped && r.snapped.some((s) => s === null) ? 'BOUT NON ACCROCHE' : '');
}
const autorises = (b) => (b || []).filter((d) => d !== SOFT && d !== AIR);
async function piece(key, recipe, at, yaw) {
  if (st.actors[key]) return st.actors[key];
  const pre = await call('build', recipe, at, yaw, { ignore: [AIR, SOFT], dryRun: true });
  if (autorises(pre.blocking).length || DRY) { report(key, pre); if (!DRY) throw new Error(key + ' : refuse'); return 'PLAN:' + key; }
  const r = await call('build', recipe, at, yaw, { ignore: [AIR, SOFT] });
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  st.actors[key] = r.actor; save();
  return r.actor;
}
async function lien(key, from, to) {
  if (st.links[key]) return st.links[key];
  if (!from.path || !to.path || from.path.startsWith('PLAN:') || to.path.startsWith('PLAN:')) { console.log(key.padEnd(26), 'saute (bout a poser)'); return null; }
  const pre = await call('belt', REC.pipe, from.path, from.name, to, { dryRun: true });
  if (autorises(pre.blocking).length || DRY) { report(key, pre); if (!DRY) throw new Error(key + ' : refuse'); return null; }
  const r = await call('belt', REC.pipe, from.path, from.name, to, { ignore: [SOFT] });
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
  st.links[key] = r.actor; save();
  await sleep(200);
  return r.actor;
}

async function ligne() {
  const n = (await call('connections', J0)).find((c) => c.name === PLAT.N);
  if (n.connected && !st.links['J0 > R0']) throw new Error('sortie nord de J0 deja prise');
  const ce = JSON.parse(fs.readFileSync(path.join(__dirname, 'couloir-est-state.json'), 'utf8'));
  etiquettes('circuit:azote-fuel-3-5', 'role:conduite');
  try {
    // premier relais : entree sud (J0 est au sud-ouest), puis vers l'est
    let prev = { path: J0, name: PLAT.N };
    for (const [i, x] of RELAIS.entries()) {
      const R = await piece('R' + i, REC.junction, { x, y: YL, z: Z }, 0);
      await lien(i === 0 ? 'J0 > R0' : 'R' + (i - 1) + ' > R' + i, prev, { path: R, name: i === 0 ? PLAT.S : PLAT.O });
      prev = { path: R, name: PLAT.E };
    }
    const E = await piece('entree colonne', REC.junction, ENTREE, 0);
    await lien('R' + (RELAIS.length - 1) + ' > entree', prev, { path: E, name: PLAT.O });
    prev = { path: E, name: PLAT.N };
    for (let j = 1; j <= 6; j++) {
      const s = (ce.supports['c' + j] || [])[ETAGE - 1];
      if (!s) throw new Error('support c' + j + ' etage ' + ETAGE + ' absent (node couloir-est.js colonnes)');
      const t = await lien((j === 1 ? 'entree' : '') + ' > c' + j, prev, { path: s, name: 'SnapOnly0' });
      prev = { path: t || 'PLAN:', name: 'PipelineConnection1' };
    }
  } finally { etiquettes(); }
}

(async () => {
  if (phase !== 'ligne') { console.error('usage : node azote-fuel-3-5.js ligne [--dry]'); process.exitCode = 2; return; }
  const T = require('./tracer');
  const src = await T.loadArea({ x0: 47000, y0: -298000, x1: 80000, y1: -266000 });
  try { await ligne(); } finally { await call('streamingSourceRemove', src); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
