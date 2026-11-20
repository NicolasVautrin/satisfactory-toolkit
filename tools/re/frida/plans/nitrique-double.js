// Second tuyau d'acide nitrique (utilisateur, 31/10/2026 : « go prepare le trace du second pipe nitrique ») : le tuyau
// unique de la jonction Lb (ligne de N211 O96, ou se rejoignent le quai q1, 450 m3/min, et le complexe de l'ouest,
// 300) jusqu'a la jonction de repartition du bloc du module 1 (-90 000 ; -241 400 ; -8 m) porte 648 m3/min pour 600 au
// plus (Mk2) : les complexes tournent a 91 et 69 %, le module 3 manque d'acide. Un second tuyau EN PARALLELE sur ce
// troncon double le debit possible. Trace : sortie est libre de Lb (+16 m) -> jonction debout 19 m a l'est -> descente
// verticale a -5 m -> nord le long de x -88 900 (couloir libre sous les raffineries, qui commencent a 0 m : convoyeurs
// a 4 m a l'ouest, x -89 300, -8 et -13,5 m ; pompes a eau a 3,4 m a l'est, sous -2,3 m ; releve du 31/10/2026) jusqu'a
// y -241 800, 4 m au-dela de la jonction de repartition (l'ascenseur 2142369717, x -89 300, y -241 200, monte a -3 m) ->
// ouest et 3 m plus haut jusqu'a une jonction debout au-dessus de la jonction de repartition, descente dans son raccord
// du haut (libre). Jonctions a plat (cap 0) : Connection0 ouest, 1 est, 2 sud, 3 nord ; debout cap 0 roulis -90 : 0 ouest,
// 1 est, 2 haut, 3 bas ; debout cap -90 roulis -90 : 0 sud, 1 nord, 2 haut, 3 bas (comme nitriqueBas()).
// node nitrique-double.js controle | pose [--dry]
// Etat : nitrique-double-state.json ; etiquettes circuit:acide-nitrique-double (client.js).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'nitrique-double-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }
const JUNCTION = 'Recipe_PipelineJunction_Cross_C', PIPE = 'Recipe_PipelineMK2_C';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const SOFT = 'FGCDEncroachingSoftClearance';
const gares = JSON.parse(fs.readFileSync(path.join(__dirname, 'gares-carburant-state.json'), 'utf8'));
const LB = gares.actors['acide N211 Lb'];
const XN = -88900, ZN = -500, YS = -215800, YD = -241400, YN = -241800;
// jonction de repartition : retrouvee par sa position (le jeu l'a refaite sous un autre nom que celui de l'etat)
async function repartition() {
  const r = await rpc('scan', 'Build_PipelineJunction_Cross_C', { x: -90000, y: YD, z: -800 }, 400, 5, {});
  if (!r.items.length) throw new Error('jonction de repartition introuvable en (-90 000 ; -241 400 ; -8 m)');
  return r.items[0].path;
}
// jonctions : [cle, x, y, z, cap, roulis]
const PTS = [
  ['S0', XN, YS, 1600, 0, -90], ['S1', XN, YS, ZN, -90, -90],
  // relais a intervalles egaux (43 m : un tuyau Mk2 fait 50 m au plus)
  ...[1, 2, 3, 4, 5, 6].map((i) => ['R' + i, XN, Math.round(YS + ((YN - YS) * i) / 6), ZN, 0]),
  ['RZ', -90000, YD, -200, 0, -90],
];
const LIENS = [
  ['Lb > S0', 'LB', 'Connection1', 'S0', 'Connection0'], ['descente', 'S0', 'Connection3', 'S1', 'Connection2'],
  ['S1 > R1', 'S1', 'Connection1', 'R1', 'Connection2'], ['R1 > R2', 'R1', 'Connection3', 'R2', 'Connection2'],
  ['R2 > R3', 'R2', 'Connection3', 'R3', 'Connection2'], ['R3 > R4', 'R3', 'Connection3', 'R4', 'Connection2'],
  ['R4 > R5', 'R4', 'Connection3', 'R5', 'Connection2'], ['R5 > R6', 'R5', 'Connection3', 'R6', 'Connection2'],
  ['R6 > RZ', 'R6', 'Connection0', 'RZ', 'Connection1'], ['RZ > repartition', 'RZ', 'Connection3', 'D', 'Connection3'],
];
let D = null;
const actor = (k) => (k === 'LB' ? LB : k === 'D' ? D : st.actors[k]);

function report(key, r) {
  console.log(key.padEnd(18), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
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
  if (!A || !B) { console.log(key.padEnd(18), 'a construire'); return null; }
  const r = await rpc('belt', PIPE, A, an, { path: B, name: bn }, { dryRun: DRY });
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}

async function controle() {
  const T = require('./tracer');
  const box = { x0: -94000, x1: -86000, y0: -244000, y1: -213000 };
  D = await repartition();
  const W = { box, relief: await T.relief(box, 800) };
  W.near = T.index(await T.obstacles(box, new Set([LB, D].map(short))));
  const P = Object.fromEntries(PTS.map(([k, x, y, z]) => [k, { x, y, z }]));
  P.LB = (await rpc('pose', LB)).location; const pd = await rpc('pose', D); P.D = (pd[0] || pd).location;
  let bad = 0;
  for (const [k, a, , b] of LIENS) {
    const A = P[a], B = P[b], n = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) / 100), hits = new Map();
    for (let s = 1; s < n; s++) {
      const t = s / n, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, z = A.z + (B.z - A.z) * t;
      for (const [ox, oy] of [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]]) {
        const h = T.hitColumn(W, x + ox, y + oy, z - 150, z + 150, z - 150);
        if (h && h !== 'relief') { if (!hits.has(h)) hits.set(h, Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z / 100)); break; }
      }
    }
    const len = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) / 100;
    if (hits.size || len > 50) bad++;
    console.log(k.padEnd(18), len.toFixed(1).padStart(5), 'm', len > 50 ? '| TROP LONG' : '', hits.size ? '| ' + [...hits].map(([h, p]) => h + ' en ' + p).join(' ; ') : '');
  }
  console.log(bad ? bad + ' troncon(s) a revoir' : 'trace libre');
}

async function pose() {
  D = await repartition();
  etiquettes('circuit:acide-nitrique-double', 'role:relais');
  for (const [k, x, y, z, yaw, roll] of PTS) await build(k, { x, y, z }, yaw, roll);
  etiquettes('circuit:acide-nitrique-double', 'role:tuyau');
  for (const l of LIENS) await link(...l);
}

(async () => {
  if (!LB) throw new Error('jonction Lb introuvable dans gares-carburant-state.json');
  const ph = { controle, pose }[argv[0]];
  if (!ph) throw new Error('phase : controle | pose [--dry]');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
