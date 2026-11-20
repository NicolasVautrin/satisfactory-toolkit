// Caoutchouc des modules de carburant 3 et suivants vers l'export (utilisateur, 14/11/2026 : « caoutchouc vers l'export comme
// m2 », puis « on attaque le module 4 ») : l'export du module 2 part de son pied (644 ; -2 926 ; 5 m), monte a 85 m, file
// vers le sud au-dessus du module 1, rejoint l'export du module 1 puis le conteneur de chargement de x 1 225 (y -2 681, 28 m).
// Montage du module 2 pour le bas : sortie (repartiteur intelligent) -> ascenseur de 5 m -> relais -> pied (x 644) ; puis
// montee de 5 a 85 m par deux ascenseurs enchaines, sans fusionneur entre eux (regle de l'utilisateur, 13/11/2026 ; le
// module 2 a des relais a 37 et 69 m) -> relais du haut (85 m, sortie ouest) -> coin nord (x 636, 8 m a l'ouest de la
// montee) -> relais vers le sud le long de x 636 a 85 m (54 m) ; puis :
//  - module 3 : coin sud (y du haut du module 2) -> entree ouest libre du relais du haut du module 2 (2144032776) ;
//  - module 4 et suivants : entree nord libre du coin nord du module precedent (la ligne continue le long de x 636).
// node caoutchouc-export.js pose --module <n> [--dry]     etat : caoutchouc-export-m<n>-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const MOD = Number(argv.includes('--module') ? argv[argv.indexOf('--module') + 1] : 3);
const FILE = path.join(__dirname, 'caoutchouc-export-m' + MOD + '-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MODULE = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'carburant-fusee-m' + MOD + '-state.json'), 'utf8')).actors;
const PRECEDENT = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'caoutchouc-export-m' + (MOD - 1) + '-state.json'), 'utf8')).actors;

const REC = { merger: 'Recipe_ConveyorAttachmentMerger_C', belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C' };
const SOFT = 'FGCDEncroachingSoftClearance', AIR = 'FGCDInvalidFloor';
const HAUT_M2 = PRE + 'Build_ConveyorAttachmentMerger_C_2144032776';    // relais du haut de l'export du module 2 (644 ; -2 926 ; 85 m)
const XV = 64400, XL = 63600, Z = 8500, ZM = 4500;                     // montee, ligne a 85 m, haut du 1er ascenseur

function report(key, r) {
  console.log(key.padEnd(30), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai' : 'NON construit',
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
async function lien(key, recipe, from, to, opts) {
  if (st.links[key]) return st.links[key];
  if (!from.path || from.path.startsWith('PLAN:') || (to.path && to.path.startsWith('PLAN:'))) { console.log(key.padEnd(30), 'saute (bout a poser)'); return null; }
  const pre = await call('belt', recipe, from.path, from.name, to, Object.assign({}, opts || {}, { dryRun: true }));
  if (autorises(pre.blocking).length || DRY) { report(key, pre); if (!DRY) throw new Error(key + ' : refuse'); return null; }
  const r = await call('belt', recipe, from.path, from.name, to, Object.assign({ ignore: [SOFT] }, opts || {}));
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  st.links[key] = r.actor; save();
  await sleep(200);
  return r.actor;
}
// connecteur libre d'un fusionneur tourne vers v
async function port(actor, direction, v) {
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  list.sort((a, b) => (b.normal.x * v.x + b.normal.y * v.y) - (a.normal.x * v.x + a.normal.y * v.y));
  if (!list.length || list[0].normal.x * v.x + list[0].normal.y * v.y < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + JSON.stringify(v) + ' sur ' + short(actor));
  return list[0].name;
}
const E = { x: 1, y: 0 }, O = { x: -1, y: 0 }, Nd = { x: 0, y: -1 };

async function pose() {
  if (MOD < 3) throw new Error('modules 3 et suivants (le module 2 a son export, carburant-fusee.js caoutchoucSortie)');
  const m = MODULE(), S3 = m['caoutchouc sortie'];
  const s0 = (await call('pose', S3)).location, YR = Math.round(s0.y), XR = Math.round(s0.x);
  const Y_RELAIS = [YR + 5400, YR + 10800];                              // relais de la ligne (54 m)
  etiquettes('module:carburant-' + MOD, 'circuit:carburant-caoutchouc', 'role:ligne');
  try {
    // bas : comme le module 2 (caoutchoucSortie de carburant-fusee.js)
    const X = await piece('relais', REC.merger, { x: XR, y: YR, z: 600 }, 180);
    if (!X.startsWith('PLAN:')) await lien('sortie > relais', REC.lift, { path: S3, name: 'Output3' }, { path: X, name: await port(X, 'input', Nd) }, { snapTolerance: 400 });
    const P = await piece('pied', REC.merger, { x: XV, y: YR, z: 500 }, -90);
    if (!P.startsWith('PLAN:')) await lien('relais > pied', REC.belt, { path: X, name: 'Output1' }, { path: P, name: await port(P, 'input', E) });
    // haut de la montee : entree tournee au nord (a l'aplomb de la sortie du pied), sortie a l'ouest
    const H = await piece('haut', REC.merger, { x: XV, y: YR, z: Z }, 180);
    // montee : deux ascenseurs enchaines (5 -> 45 -> 85 m)
    if (!DRY && !st.links['ascenseur 2']) {
      if (!st.links['ascenseur 1']) {
        const o = (await call('connections', P)).find((c) => c.name === 'Output1');
        const r = await call('belt', REC.lift, P, 'Output1', { x: Math.round(o.location.x), y: Math.round(o.location.y), z: ZM }, { endZ: ZM, snapTolerance: 400 });
        report('ascenseur 1', r);
        const libre = (await call('connections', r.actor)).find((c) => !c.connected);
        if (!libre || Math.abs(libre.location.z - ZM) > 60) { await call('dismantle', r.actor, true); throw new Error('ascenseur 1 a la mauvaise hauteur, demonte'); }
        st.links['ascenseur 1'] = r.actor; st.haut1 = libre.name; save();
      }
      const hin = await port(H, 'input', Nd);
      const r = await call('belt', REC.lift, st.links['ascenseur 1'], st.haut1, { path: H, name: hin }, { snapTolerance: 1000 });
      report('ascenseur 2', r);
      if (!r.built) throw new Error('ascenseur 2 non construit');
      st.links['ascenseur 2'] = r.actor; save();
      const cs = await call('connections', r.actor);
      console.log('   ascenseur 2 :', cs.map((c) => c.name + ' @' + [c.location.x, c.location.y, c.location.z].map((v) => Math.round(v / 100)).join(',') + (c.connected ? ' -> ' + short(String(c.to).split('.').slice(0, -1).join('.')) : ' LIBRE')).join(' | '));
      if (cs.some((c) => !c.connected)) throw new Error('ascenseur 2 : un bout non raccorde');
    } else if (DRY) console.log('ascenseurs'.padEnd(30), '5 -> 45 -> 85 m : pose reelle seulement');
    // ligne a 85 m : coin a l'ouest, relais vers le sud le long de x 636
    const C1 = await piece('coin nord', REC.merger, { x: XL, y: YR, z: Z }, 90);
    if (!C1.startsWith('PLAN:')) await lien('haut > coin nord', REC.belt, { path: H, name: 'Output1' }, { path: C1, name: await port(C1, 'input', E) });
    let prev = { path: C1, name: 'Output1' };
    for (const [i, y] of Y_RELAIS.entries()) {
      const R = await piece('relais ' + i, REC.merger, { x: XL, y, z: Z }, 90);
      if (!R.startsWith('PLAN:')) await lien((i ? 'relais ' + (i - 1) : 'coin nord') + ' > relais ' + i, REC.belt, prev, { path: R, name: await port(R, 'input', Nd) });
      prev = { path: R, name: 'Output1' };
    }
    const fin = 'relais ' + (Y_RELAIS.length - 1);
    if (MOD === 3) {
      // coin sud, puis l'entree ouest du relais du haut du module 2
      const h2 = (await call('pose', HAUT_M2)).location;
      const C2 = await piece('coin sud', REC.merger, { x: XL, y: Math.round(h2.y), z: Z }, 0);
      if (!C2.startsWith('PLAN:')) await lien(fin + ' > coin sud', REC.belt, prev, { path: C2, name: await port(C2, 'input', Nd) });
      if (!C2.startsWith('PLAN:')) await lien('coin sud > export m2', REC.belt, { path: C2, name: 'Output1' }, { path: HAUT_M2, name: await port(HAUT_M2, 'input', O) });
    } else {
      // entree nord du coin nord du module precedent, dans l'axe de la ligne
      const Cp = PRECEDENT()['coin nord'];
      if (!Cp) throw new Error('module ' + (MOD - 1) + ' : coin nord absent (caoutchouc-export.js pose --module ' + (MOD - 1) + ')');
      if (!prev.path.startsWith('PLAN:')) await lien(fin + ' > export m' + (MOD - 1), REC.belt, prev, { path: Cp, name: await port(Cp, 'input', Nd) });
    }
  } finally { etiquettes(); }
}

(async () => {
  if (phase !== 'pose') { console.error('usage : node caoutchouc-export.js pose --module <n> [--dry]'); process.exitCode = 2; return; }
  const T = require('./tracer');
  const y = -308800 - 16200 * (MOD - 3);
  const src = await T.loadArea({ x0: 60000, y0: y - 3000, x1: 68000, y1: y + 19000 });
  try { await pose(); } finally { await call('streamingSourceRemove', src); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
