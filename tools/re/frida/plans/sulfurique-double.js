// Second tuyau d'acide sulfurique (utilisateur, 30/10/2026 : « ou doubler les pipes », « go prepare le trace du second
// pipe ») : le tuyau unique de l'usine (acide-sulfurique.js) aux trois modules porte 648 m3/min (216 par module) pour
// 600 au plus (Mk2). Le collecteur est coupe entre les raffineries 28 et 29 : les 5 de l'est (250 m3/min) gardent
// l'ancien tuyau, qui ne sert plus que le module 1 (216) ; les 10 de l'ouest (500) partent par un nouveau tuyau jusqu'au
// premier relais du module 2 (modules 2 et 3 : 432), dont le tuyau venant du module 1 est coupe.
// Trace : jonction de la raffinerie 28 (sortie nord) -> descente a -14,5 m (jonctions tournees comme SA / SB de
// sulfurique() dans module-nuke1.js) -> parallele a l'ancien tuyau, 4 m a cote et toujours du meme cote pour ne jamais
// le croiser : est le long de y -233 800, nord le long de x -89 400 (sous le nitrique), est le long de y -241 800,
// nord le long de x -80 600
// (a l'est du tronc du module 1, du cote oppose aux lignes des rangees), a -17,5 m -> relais 0 du module 2 (entree sud,
// -14,5 m). Tout en contrebas de la source, sans pompe, comme l'ancien.
// node sulfurique-double.js controle | pose [--dry] | coupe [--dry]
//   controle : trace contre les obstacles releves (tuyaux, batiments) ; pose : jonctions et tuyaux du nouveau trace ;
//   coupe : coupe du collecteur et du tuyau module 1 -> module 2, puis raccord du nouveau tuyau au module 2.
// Etat : sulfurique-double-state.json ; etiquettes circuit:acide-sulfurique-m2-m3 (client.js).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const phase = argv[0];
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'sulfurique-double-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {}, coupes: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable|refuse/.test(e.message)) throw e; await sleep(1500); } } }
const etat = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f + '-state.json'), 'utf8'));

const JUNCTION = 'Recipe_PipelineJunction_Cross_C', PIPE = 'Recipe_PipelineMK2_C';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const SOFT = 'FGCDEncroachingSoftClearance';
// -17,5 m : sous le nitrique (-13 m) et l'ancien sulfurique (-14,5 m) (controle du 30/10/2026 : le nitrique longe
// x -89 600 de y -233 600 a -241 300 et remonte a -9 m vers y -241 400 ; a -16 m et au-dessus, convoyeurs, ascenseur et
// extracteur d'eau a l'est du nitrique ; a -17 et -18 m, libre de x -91 000 a -89 000 sur toute la remontee)
const Z = -1750, ZH = 500, XN = -89400;
const usine = etat('acide-sulfurique'), m1 = etat('module1'), m2 = etat('module2');
const C28 = usine.actors['acide -100600'];                 // jonction du collecteur, raffinerie 28 (x -100 600)
const CUT_COLLECTEUR = usine.links['acide -99400 > -100600'];
const CUT_M1_M2 = m2.links['sulfurique S relais 0'];       // tuyau S3 du module 1 -> relais 0 du module 2
const M2_R0 = m2.actors['sulfurique S relais 0'];
// jonctions du trace : [cle, x, y, z, cap, roulis] ; a cap 0 : Connection0 ouest, 1 est, 2 sud, 3 nord
const PTS = [
  ['DA', -100600, -233800, ZH, -90, -90], ['DB', -100600, -233800, Z, 0, -90],
  ['D1', -97000, -233800, Z, 0], ['D2', -93000, -233800, Z, 0], ['DC', XN, -233800, Z, 0],
  ['DD', XN, -237800, Z, 0], ['DE', XN, -241800, Z, 0],
  ['DF', -84800, -241800, Z, 0], ['DG', -80600, -241800, Z, 0],
  ['D3', -80600, -246200, Z, 0], ['D4', -80600, -250600, Z, 0], ['D5', -80600, -255000, Z, 0], ['D6', -80600, -259400, Z, 0],
];
// tuyaux : [cle, de, connecteur, vers, connecteur] (meme montage que usine > SA, chute, SB > SC... de sulfurique())
const LIENS = [
  ['C28 > DA', 'C28', 'Connection3', 'DA', 'Connection0'], ['chute', 'DA', 'Connection3', 'DB', 'Connection2'],
  ['DB > D1', 'DB', 'Connection1', 'D1', 'Connection0'], ['D1 > D2', 'D1', 'Connection1', 'D2', 'Connection0'],
  ['D2 > DC', 'D2', 'Connection1', 'DC', 'Connection0'], ['DC > DD', 'DC', 'Connection3', 'DD', 'Connection2'],
  ['DD > DE', 'DD', 'Connection3', 'DE', 'Connection2'], ['DE > DF', 'DE', 'Connection1', 'DF', 'Connection0'],
  ['DF > DG', 'DF', 'Connection1', 'DG', 'Connection0'], ['DG > D3', 'DG', 'Connection3', 'D3', 'Connection2'],
  ['D3 > D4', 'D3', 'Connection3', 'D4', 'Connection2'], ['D4 > D5', 'D4', 'Connection3', 'D5', 'Connection2'],
  ['D5 > D6', 'D5', 'Connection3', 'D6', 'Connection2'],
];
const actor = (k) => (k === 'C28' ? C28 : k === 'M2' ? M2_R0 : st.actors[k]);

function report(key, r) {
  console.log(key.padEnd(20), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, at, yaw, roll) {
  if (st.actors[key]) return st.actors[key];
  const opts = Object.assign({ dryRun: DRY }, AIR, roll ? { roll } : {});
  let r = await rpc('build', JUNCTION, at, yaw, opts);
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts, { ignore: [...AIR.ignore, SOFT], dryRun: true });
    const t = await rpc('build', JUNCTION, at, yaw, o);
    if (!(t.blocking && t.blocking.length)) r = DRY ? t : await rpc('build', JUNCTION, at, yaw, Object.assign(o, { dryRun: false }));
  }
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function link(key, a, an, b, bn) {
  if (st.links[key]) return st.links[key];
  const A = actor(a), B = actor(b);
  if (!A || !B) { console.log(key.padEnd(20), 'a construire'); return null; }
  const r = await rpc('belt', PIPE, A, an, { path: B, name: bn }, { dryRun: DRY });
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}

// trace contre les obstacles releves par tracer.js (tuyaux, convoyeurs, batiments), 1,5 m autour de l'axe
async function controle() {
  const T = require('./tracer');
  const xs = PTS.map((p) => p[1]), ys = PTS.map((p) => p[2]);
  const box = { x0: Math.min(...xs) - 3000, x1: Math.max(...xs) + 3000, y0: Math.min(...ys, -263100) - 3000, y1: Math.max(...ys) + 3000 };
  const ignore = new Set([C28, M2_R0, CUT_M1_M2].map(short));
  const W = { box, relief: await T.relief(box, 800) };
  W.near = T.index(await T.obstacles(box, ignore));
  const seg = (a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 100), hits = new Map();
    for (let s = 1; s < n; s++) {
      const t = s / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
      for (const [ox, oy] of [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]]) {
        const h = T.hitColumn(W, x + ox, y + oy, z - 150, z + 150, z - 150);
        if (h && h !== 'relief') { if (!hits.has(h)) hits.set(h, [Math.round(x), Math.round(y)]); break; }
      }
    }
    return [...hits].map(([h, p]) => h + ' en ' + p.join(','));
  };
  const P = Object.fromEntries(PTS.map(([k, x, y, z]) => [k, { x, y, z }]));
  P.C28 = (await rpc('pose', C28)).location;
  const r0 = await rpc('pose', M2_R0); P.M2 = (r0[0] || r0).location;
  let bad = 0;
  for (const [k, a, , b] of [...LIENS, ['D6 > M2', 'D6', '', 'M2']]) {
    const h = seg(P[a], P[b]), len = Math.hypot(P[b].x - P[a].x, P[b].y - P[a].y, P[b].z - P[a].z) / 100;
    if (h.length || len > 56) bad++;
    console.log(k.padEnd(12), len.toFixed(1).padStart(5), 'm', len > 56 ? '| TROP LONG' : '', h.length ? '| ' + h.join(' ; ') : '');
  }
  console.log(bad ? bad + ' troncon(s) a revoir' : 'trace libre');
}

async function pose() {
  etiquettes('circuit:acide-sulfurique-m2-m3', 'role:relais');
  for (const [k, x, y, z, yaw, roll] of PTS) await build(k, { x, y, z }, yaw, roll);
  etiquettes('circuit:acide-sulfurique-m2-m3', 'role:tuyau');
  for (const l of LIENS) await link(...l);
}

// coupe du collecteur (raffineries 28 | 29) et du tuyau module 1 -> module 2, puis raccord du nouveau tuyau au module 2
async function coupe() {
  if (!st.links['D5 > D6']) throw new Error('pose d\'abord le nouveau trace');
  for (const [k, p] of [['collecteur 28|29', CUT_COLLECTEUR], ['module 1 > module 2', CUT_M1_M2]]) {
    if (st.coupes[k]) continue;
    console.log(k.padEnd(20), DRY ? 'a couper : ' + short(p) : 'coupe ' + short(p));
    if (DRY) continue;
    await rpc('dismantle', p, true);
    st.coupes[k] = p; save();
  }
  if (DRY) return;
  await sleep(3000);
  etiquettes('circuit:acide-sulfurique-m2-m3', 'role:tuyau');
  await link('D6 > M2', 'D6', 'Connection3', 'M2', 'Connection2');
}

(async () => {
  const ph = { controle, pose, coupe }[phase];
  if (!ph) throw new Error('phase : controle | pose [--dry] | coupe [--dry]');
  for (const [k, v] of [['C28', C28], ['coupe collecteur', CUT_COLLECTEUR], ['coupe M1 > M2', CUT_M1_M2], ['relais 0 M2', M2_R0]]) if (!v) throw new Error(k + ' introuvable dans les etats');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
