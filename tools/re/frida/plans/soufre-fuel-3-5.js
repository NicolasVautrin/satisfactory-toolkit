// Soufre des modules de carburant 3, 4 et 5 (utilisateur, 13/11/2026 : « on passe au soufre ») : 410/min par module, 1 230
// pour les trois. Bilan du 13/11 : les modules 1 et 2 prennent 818/min au haut de la montee de soufre (moniteurs de
// l'utilisateur : 727 de la foreuse au sud, 94 du tampon de g a l'ouest) ; le tampon de soufre de g (quai q3 de N266 E53
// h3, 2147267993, 1 800/min de S150 O169) est plein, sa sortie haute Output2 libre, la foreuse de soufre de g a 4 %.
// Ligne S2, Mk6 (1 200/min) : Output2 du tampon (33 m, au nord) -> relais (fusionneurs en l'air) 4 m au-dessus de ceux de la
// ligne de g vers le carburant (soufre-g-carburant.js, y -2 698, memes x) -> convoyeur a bout libre (relais provisoire
// demonte) -> ascenseur accroche a ce bout, sans fusionneur (regle de l'utilisateur, 13/11/2026), jusqu'a l'etage 2 des
// poteaux de la colonne du couloir est (-12 m) -> convoyeur jusqu'au poteau c0 -> poteaux c1 a c6 ; bout libre en c6, en
// attente des modules 3 a 5 (repartiteur de prise devant chaque module, comme le soufre des modules 1 et 2).
// node soufre-fuel-3-5.js ligne [--dry]     etat : soufre-fuel-3-5-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'soufre-fuel-3-5-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TAMPON = PRE + 'Build_StorageContainerMk2_C_2147267993', SORTIE = 'Output2';
const REC = { merger: 'Recipe_ConveyorAttachmentMerger_C', belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C' };
const SOFT = 'FGCDEncroachingSoftClearance', AIR = 'FGCDInvalidFloor';
const Y = -269800, DZ = 400;                      // y des relais de la ligne de g ; 4 m au-dessus
const XL = 74900;                                 // bout libre du convoyeur du haut, l'ascenseur juste a l'est (colonne x 752)
const ETAGE = 2, Z_ETAGE = -1400 + 200 * (ETAGE - 1);   // accroche des poteaux de la colonne (couloir-est.js : etage 1 a -14 m)
const N = { x: 0, y: -1 };

function report(key, r) {
  console.log(key.padEnd(28), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai' : 'NON construit',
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
// liaison de { path, name } a { path, name } ou a un poteau ({ pole, sens })
async function lien(key, recipe, from, to, opts) {
  if (st.links[key]) return st.links[key];
  if (!from.path || from.path.startsWith('PLAN:') || (to.path && to.path.startsWith('PLAN:'))) { console.log(key.padEnd(28), 'saute (bout a poser)'); return null; }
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
  st.links[key] = r.actor; save();
  await sleep(200);
  return r.actor;
}
const bout = (key) => ({ path: st.links[key] || 'PLAN:' + key, name: 'ConveyorAny1' });
async function port(actor, direction, v) {
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  list.sort((a, b) => (b.normal.x * v.x + b.normal.y * v.y) - (a.normal.x * v.x + a.normal.y * v.y));
  if (!list.length) throw new Error('aucun connecteur ' + direction + ' libre sur ' + short(actor));
  return list[0].name;
}

async function ligne() {
  const out = (await call('connections', TAMPON)).find((c) => c.name === SORTIE);
  if (out.connected && !st.links['tampon > R0']) throw new Error('sortie ' + SORTIE + ' du tampon deja prise');
  // relais de la ligne de g (memes x), 4 m plus haut
  const sg = JSON.parse(fs.readFileSync(path.join(__dirname, 'soufre-g-carburant-state.json'), 'utf8'));
  const xs = [];
  for (let i = 0; sg.actors['ligne ' + i]; i++) {
    const p = (await call('pose', sg.actors['ligne ' + i])).location;
    if (Math.abs(p.y - Y) < 100 && Math.abs(p.z - 3000) < 200) xs.push(Math.round(p.x));
  }
  if (xs.length < 5) throw new Error('relais de la ligne de g non retrouves : ' + xs.join(' '));
  const z = Math.round(out.location.z) + 100 + 0;   // comme la ligne de g : relais 1 m au-dessus de la sortie du tampon
  const ZR = z;
  console.log('relais en x', xs.map((x) => Math.round(x / 100)).join(' '), 'a', (ZR / 100).toFixed(1), 'm (ligne de g a', ((ZR - DZ) / 100).toFixed(1), 'm)');
  const pile = JSON.parse(fs.readFileSync(path.join(__dirname, 'pile-carburant-est-state.json'), 'utf8'));
  const pole = (j) => ((pile.colonnes || [])[j] || [])[ETAGE - 1];
  etiquettes('circuit:soufre-fuel-3-5', 'role:ligne');
  try {
    let prev = { path: TAMPON, name: SORTIE };
    for (const [i, x] of xs.entries()) {
      const R = await piece('R' + i, REC.merger, { x, y: Y, z: ZR }, 0);
      const inName = R.startsWith('PLAN:') ? null : await port(R, 'input', i === 0 ? { x: 0, y: 1 } : { x: -1, y: 0 });
      await lien(i === 0 ? 'tampon > R0' : 'R' + (i - 1) + ' > R' + i, REC.belt, prev, { path: R, name: inName });
      prev = { path: R, name: 'Output1' };
    }
    const last = xs.length - 1;
    // convoyeur du haut a bout libre : pose sur un relais provisoire, demonte
    if (!st.links['haut'] && !DRY) {
      const T = await piece('relais provisoire', REC.merger, { x: XL + 100, y: Y, z: ZR }, 0);
      await lien('haut', REC.belt, prev, { path: T, name: await port(T, 'input', { x: -1, y: 0 }) });
      await call('dismantle', T, true); console.log('relais provisoire'.padEnd(28), 'demonte');
      delete st.actors['relais provisoire']; save();
      await sleep(1500);
    } else if (DRY) console.log('haut'.padEnd(28), 'convoyeur de R' + last + ' a x', XL / 100, ': pose reelle seulement');
    // ascenseur du bout libre, hauteur imposee (etage 2 de la colonne), sortie basse tournee au nord
    if (!st.links['ascenseur'] && !DRY) {
      const h = (await call('connections', st.links['haut'])).find((c) => c.name === 'ConveyorAny1');
      let r = null;
      for (const es of [90, 270]) {
        r = await call('belt', REC.lift, st.links['haut'], 'ConveyorAny1', { x: Math.round(h.location.x), y: Math.round(h.location.y), z: Z_ETAGE }, { endZ: Z_ETAGE, snapTolerance: 400, endScroll: es });
        report('ascenseur (endScroll ' + es + ')', r);
        if (!r.built) continue;
        const libre = (await call('connections', r.actor)).find((c) => !c.connected);
        const ok = libre && Math.abs(libre.location.z - Z_ETAGE) < 50 && libre.normal.y < -0.9;
        console.log('   bout bas', JSON.stringify(libre && libre.location), 'normale', libre && libre.normal.x.toFixed(2) + ',' + libre.normal.y.toFixed(2), ok ? 'ok' : 'a refaire');
        if (ok) { st.links['ascenseur'] = r.actor; st.basAscenseur = libre.name; save(); break; }
        await call('dismantle', r.actor, true); await sleep(1500);
      }
      if (!st.links['ascenseur']) throw new Error('ascenseur : bout bas pas au nord a ' + Z_ETAGE / 100 + ' m');
    } else if (DRY) console.log('ascenseur'.padEnd(28), 'jusqu\'a', Z_ETAGE / 100, 'm : pose reelle seulement');
    // colonne : c0 a c6 a l'etage 2, bout libre en c6
    prev = { path: st.links['ascenseur'] || 'PLAN:ascenseur', name: st.basAscenseur };
    for (let j = 0; j <= 6; j++) {
      if (!pole(j)) throw new Error('poteau c' + j + ' etage ' + ETAGE + ' absent');
      await lien('> c' + j, REC.belt, prev, { pole: pole(j), sens: N });
      prev = bout('> c' + j);
    }
  } finally { etiquettes(); }
}

(async () => {
  if (phase !== 'ligne') { console.error('usage : node soufre-fuel-3-5.js ligne [--dry]'); process.exitCode = 2; return; }
  const T = require('./tracer');
  const src = await T.loadArea({ x0: 47000, y0: -298000, x1: 80000, y1: -266000 });
  try { await ligne(); } finally { await call('streamingSourceRemove', src); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
