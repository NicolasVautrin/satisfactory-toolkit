// Deux tuyaux d'acide sulfurique par paires de modules (utilisateur, 13/11/2026 : « en fait 2 tuyaux suffisent : 1 modules
// 1 & 2, 1 modules 3 & 4 », puis « go ») : jusqu'ici l'ancien tuyau (5 raffineries de l'est, 250 m3/min) servait le
// module 1, le deuxieme (sulfurique-double.js : 13 raffineries de l'ouest depuis sulfurique-m4.js, 650) les modules 2, 3
// et 4 (plus de 600 m3/min pour un tuyau Mk2). Sur la ligne x -810 (-14 m) les relais se suivent du sud au nord : module
// 1 (y -2 454 .. -2 588), module 2 (-2 631 .. -2 818), module 3 (-2 861 .. -3 048), puis la branche du module 4.
//  - collecteur : coupure deplacee entre x -1 066 et -1 054 (ouest : 5 raffineries du bas + 3 de l'etage = 400 m3/min ;
//    est : 10 raffineries = 500), coupure du 30/10 (x -1 006 | -994) refermee ;
//  - depart du deuxieme tuyau deplace dans la partie ouest : descente WA / WB a x -1 066 (memes jonctions tournees que
//    DA / DB), relais W1, raccord a D1 ; DA, DB et leurs tuyaux retires ;
//  - modules 1 + 2 (ancien tuyau) : bout du module 1 (S3) -> relais 0 du module 2, comme avant le 30/10 ;
//  - modules 3 + 4 (deuxieme tuyau) : prolonge de D6 vers le nord, 4 m a l'est de la ligne x -810 (meme cote), D7..D12
//    a -17,5 m, jusqu'au relais 0 du module 3 ; liaison module 2 (S3) -> module 3 (relais 0) coupee.
// node sulfurique-paires.js controle | pose [--dry] | bascule [--dry] | verifie
//   controle : troncons neufs contre les obstacles releves (base geographique), longueur <= 50 m ;
//   pose     : pieces neuves sans rien couper (descente ouest et sa suite jusqu'a W1, prolongement D7..D12) ;
//   bascule  : coupures et raccords, dans l'ordre qui prive le moins longtemps : module 2 sur l'ancien tuyau, modules 3 et
//              4 sur le prolongement, puis collecteur et depart ouest.
// Etat : sulfurique-paires-state.json (non versionne).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const LOG = (...a) => console.log(...a); // trace du chantier

const argv = process.argv.slice(2);
const phase = argv[0];
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'sulfurique-paires-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {}, coupes: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable|refuse/.test(e.message)) throw e; await sleep(1500); } } }
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const J = (n) => PRE + 'Build_PipelineJunction_Cross_C_' + n, T = (n) => PRE + 'Build_PipelineMK2_C_' + n;
const JUNCTION = 'Recipe_PipelineJunction_Cross_C', PIPE = 'Recipe_PipelineMK2_C';
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const Z = -1750, ZH = 500;
const dbl = JSON.parse(fs.readFileSync(path.join(__dirname, 'sulfurique-double-state.json'), 'utf8'));
// pieces existantes (relevees dans la base et les etats le 13/11/2026)
const EX = {
  C1066: J(2143666896), C1054: J(2143666928), C1006: J(2143667070), C994: J(2143667106), // collecteur du bas
  M1S3: J(2142761235), M2R0: J(2141445178), M2S3: J(2141444625), M3R0: J(2140310990),
  D1: dbl.actors.D1, D6: dbl.actors.D6, DA: dbl.actors.DA, DB: dbl.actors.DB,
};
const COUPES = {
  'collecteur 1066|1054': T(2143666290), 'module 2 > module 3': T(2140193508),
  'D6 > M2': dbl.links['D6 > M2'], 'C28 > DA': dbl.links['C28 > DA'], chute: dbl.links.chute, 'DB > D1': dbl.links['DB > D1'],
};
// jonctions neuves : [cle, x, y, z, cap, roulis] ; a cap 0 : Connection0 ouest, 1 est, 2 sud, 3 nord
const PTS = [
  ['WA', -106600, -233800, ZH, -90, -90], ['WB', -106600, -233800, Z, 0, -90], ['W1', -101800, -233800, Z, 0],
  ['D7', -80600, -263500, Z, 0], ['D8', -80600, -267600, Z, 0], ['D9', -80600, -271700, Z, 0],
  ['D10', -80600, -275800, Z, 0], ['D11', -80600, -279900, Z, 0], ['D12', -80600, -284000, Z, 0],
];
// tuyaux poses sans rien couper
const LIENS_POSE = [
  ['C1066 > WA', 'C1066', 'Connection3', 'WA', 'Connection0'], ['chute ouest', 'WA', 'Connection3', 'WB', 'Connection2'],
  ['WB > W1', 'WB', 'Connection1', 'W1', 'Connection0'],
  ['D7 > D8', 'D7', 'Connection3', 'D8', 'Connection2'], ['D8 > D9', 'D8', 'Connection3', 'D9', 'Connection2'],
  ['D9 > D10', 'D9', 'Connection3', 'D10', 'Connection2'], ['D10 > D11', 'D10', 'Connection3', 'D11', 'Connection2'],
  ['D11 > D12', 'D11', 'Connection3', 'D12', 'Connection2'],
];
// bascule : etapes dans l'ordre ; ['coupe', cle] ou ['lien', cle, de, connecteur, vers, connecteur] ou ['retire', cle de jonction]
const BASCULE = [
  ['coupe', 'D6 > M2'], ['lien', 'M1S3 > M2R0', 'M1S3', 'Connection3', 'M2R0', 'Connection2'],
  ['coupe', 'module 2 > module 3'], ['lien', 'D6 > D7', 'D6', 'Connection3', 'D7', 'Connection2'], ['lien', 'D12 > M3R0', 'D12', 'Connection3', 'M3R0', 'Connection2'],
  ['lien', 'C1006 > C994', 'C1006', 'Connection1', 'C994', 'Connection0'], ['coupe', 'collecteur 1066|1054'],
  ['coupe', 'C28 > DA'], ['coupe', 'chute'], ['coupe', 'DB > D1'], ['retire', 'DA'], ['retire', 'DB'],
  ['lien', 'W1 > D1', 'W1', 'Connection1', 'D1', 'Connection0'],
];
const actor = (k) => st.actors[k] || EX[k];

function report(key, r) {
  LOG(key.padEnd(22), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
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
  if (!A || !B) { LOG(key.padEnd(22), 'a construire (bout pas encore pose)'); return null; }
  const r = await rpc('belt', PIPE, A, an, { path: B, name: bn }, { dryRun: DRY });
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}

async function controle() {
  const T0 = require('./tracer');
  const P = Object.fromEntries(PTS.map(([k, x, y, z]) => [k, { x, y, z }]));
  for (const k of ['C1066', 'D1', 'D6', 'M3R0', 'M1S3', 'M2R0']) P[k] = (await rpc('pose', EX[k])).location;
  const segs = [...LIENS_POSE, ['D6 > D7', 'D6', '', 'D7'], ['D12 > M3R0', 'D12', '', 'M3R0'], ['W1 > D1', 'W1', '', 'D1'], ['M1S3 > M2R0', 'M1S3', '', 'M2R0']];
  const xs = Object.values(P).map((p) => p.x), ys = Object.values(P).map((p) => p.y);
  const box = { x0: Math.min(...xs) - 3000, x1: Math.max(...xs) + 3000, y0: Math.min(...ys) - 3000, y1: Math.max(...ys) + 3000 };
  const ignore = new Set([...Object.values(EX), ...Object.values(COUPES)].map(short));
  const W = { box, relief: await T0.relief(box, 800) };
  W.near = T0.index(await T0.obstacles(box, ignore));
  let bad = 0;
  for (const [k, a, , b] of segs) {
    const A = P[a], B = P[b], n = Math.ceil(Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) / 100), hits = new Map();
    for (let s = 1; s < n; s++) {
      const t = s / n, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, z = A.z + (B.z - A.z) * t;
      for (const [ox, oy] of [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]]) {
        const h = T0.hitColumn(W, x + ox, y + oy, z - 150, z + 150, z - 150);
        if (h && h !== 'relief') { if (!hits.has(h)) hits.set(h, [Math.round(x), Math.round(y)]); break; }
      }
    }
    const len = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) / 100, h = [...hits].map(([o, p]) => o + ' en ' + p.join(','));
    if (h.length || len > 50) bad++;
    LOG(k.padEnd(16), len.toFixed(1).padStart(5), 'm', len > 50 ? '| TROP LONG' : '', h.length ? '| ' + h.join(' ; ') : '');
  }
  LOG(bad ? bad + ' troncon(s) a revoir' : 'trace libre');
}

async function pose() {
  etiquettes('circuit:acide-sulfurique-m3-m4', 'role:relais');
  for (const [k, x, y, z, yaw, roll] of PTS) await build(k, { x, y, z }, yaw, roll);
  etiquettes('circuit:acide-sulfurique-m3-m4', 'role:tuyau');
  for (const l of LIENS_POSE) await link(...l);
}

async function bascule() {
  if (!['WB > W1', 'D11 > D12'].every((k) => st.links[k])) throw new Error('pose d\'abord les pieces neuves');
  for (const e of BASCULE) {
    if (e[0] === 'coupe' || e[0] === 'retire') {
      const k = e[1], p = e[0] === 'coupe' ? COUPES[k] : EX[k];
      if (st.coupes[k]) continue;
      LOG(k.padEnd(22), DRY ? 'a retirer : ' + short(p) : 'retire ' + short(p));
      if (DRY) continue;
      await rpc('dismantle', p, true);
      st.coupes[k] = p; save();
      await sleep(1000);
    } else {
      etiquettes(e[1] === 'M1S3 > M2R0' || e[1] === 'C1006 > C994' ? 'circuit:acide-sulfurique-m1-m2' : 'circuit:acide-sulfurique-m3-m4', 'role:tuyau');
      if (DRY) { LOG(e[1].padEnd(22), 'a poser'); continue; }
      await link(...e.slice(1));
    }
  }
}

async function verifie() {
  for (const [k, a] of Object.entries(Object.assign({}, EX, st.actors))) {
    if (st.coupes[k]) continue;
    const cs = await rpc('connections', a);
    LOG(k.padEnd(10), short(a).padEnd(44), cs.map((c) => c.name.replace('Connection', 'C') + (c.connected ? '+' : '-')).join(' '));
  }
}

(async () => {
  const ph = { controle, pose, bascule, verifie }[phase];
  if (!ph) throw new Error('phase : controle | pose [--dry] | bascule [--dry] | verifie');
  for (const [k, v] of Object.entries(Object.assign({}, EX, COUPES))) if (!v) throw new Error(k + ' introuvable');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
