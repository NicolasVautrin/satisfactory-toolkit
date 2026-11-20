// Arrivee du soufre pur au trieur de h3 (N266 E126) rapprochee des quais (utilisateur, 16/11/2026 : « essaye de
// rapprocher le fusionneur souffre des quais pour laisser de la place a la rangee 1 ») : la colonne fusionneur
// prioritaire (28,5 m) -> ascenseur -> repartiteur (32,5 m), posee par variante-n266e126.js (h3-arrivee-pure, 13/11/2026)
// a (1 249,8 ; -2 713), et le petit tampon de soufre-e102 (h3-tampon-e102, a (1 233 ; -2 710)) reculent vers le sud, a
// y -2 704,5 : l'ascenseur, au nord de la colonne, passe de -2 717 a -2 708,5. La rangee 1 de l'atelier de circuits
// (module-circuits-e126.js) peut alors se poser vers y -2 727, a 48 m de la rangee 2 (lignes du sud a -2 711 / -2 713).
// Plus au sud, la place est prise : colonne d'ascenseurs de h0 a (1 256,6 ; -2 701), broyeur (bord nord a -2 699),
// tampon de reserve (bord nord a -2 695,5).
// Montage identique : memes raccords lointains (relais 2146420232 de soufre-e102, fusionneur 2146217322 de
// soufre-carburant, entrees nord des fusionneurs prioritaires du q2), memes caps, memes priorites (relues sur l'ancien
// fusionneur, reportees par cote), memes etiquettes, moniteurs reposes au milieu de leurs nouveaux convoyeurs.
// Le tampon demonte perd son stock (releve avant le demontage).
// usage : node arrivee-soufre-h3.js releve | essai | demonte | pose | verifie
// etat : arrivee-soufre-h3-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const A = (n) => PRE + n;
const FILE = path.join(__dirname, 'arrivee-soufre-h3-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SOFT = 'FGCDEncroachingSoftClearance', AIR = ['FGCDInvalidFloor'];
const REC = {
  prio: 'Recipe_ConveyorAttachmentMergerPriority_C', splitter: 'Recipe_ConveyorAttachmentSplitter_C',
  tampon: 'Recipe_StorageContainerMk1_C', belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', monitor: 'Recipe_ConveyorMonitor_C',
};
const OLD = {
  merger: A('Build_ConveyorAttachmentMergerPriority_C_2146927902'), splitter: A('Build_ConveyorAttachmentSplitter_C_2147017718'),
  lift: A('Build_ConveyorLiftMk6_C_2146927842'), tampon: A('Build_StorageContainerMk1_C_2146919262'),
  monE102: A('Build_ConveyorMonitor_C_2146919100'), monCarb: A('Build_ConveyorMonitor_C_2146927460'),
};
// Nouvelle colonne : meme x que les entrees nord des fusionneurs du q2 + 6 m, 9 m au sud de l'ancienne
const XC = 124660, YC = -270450, XT = 123300;
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const cote = (n) => Object.keys(CARD).find((k) => n.x * CARD[k].x + n.y * CARD[k].y > 0.7) || '?';

async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche/.test(e.message)) throw e; await sleep(1500); } } }
const own = (v) => String(v).slice(0, String(v).lastIndexOf('.')), nom = (v) => String(v).split('.').pop();
const sansPlan = (tags) => (tags || []).filter((t) => !/^plan:/.test(t));
async function port(actor, direction, d) {
  const v = CARD[d], list = (await rpc('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function build(key, recipe, at, yaw, tags, dry) {
  if (st.actors[key]) return st.actors[key];
  const pre = await rpc('build', recipe, at, yaw, { dryRun: true, ignore: AIR });
  const autres = (pre.blocking || []).filter((b) => b !== SOFT);
  console.log(key.padEnd(26), JSON.stringify(at), 'cap', yaw, 'essai', JSON.stringify(pre.blocking || []));
  if (dry) return null;
  if (autres.length) throw new Error(key + ' refuse ' + JSON.stringify(pre.blocking));
  etiquettes(...sansPlan(tags));
  const r = await rpc('build', recipe, at, yaw, { ignore: (pre.blocking || []).length ? AIR.concat(SOFT) : AIR });
  etiquettes();
  if (!r.built) throw new Error(key + ' non construit');
  st.actors[key] = r.actor; save(); console.log(key.padEnd(26), 'construit', short(r.actor));
  return r.actor;
}
async function lien(key, recipe, from, fromName, to, toName, tags, opts) {
  if (st.links[key]) return st.links[key];
  etiquettes(...sansPlan(tags));
  let r;
  try { r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, opts || {}); } catch (e) {
    if (!/accroche au depart/.test(e.message)) { etiquettes(); throw e; }
    console.log(key.padEnd(26), 'accroche au depart glissee, pose depuis l\'arrivee');
    r = await rpc('belt', recipe, to, toName, { path: from, name: fromName }, opts || {});
  }
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    console.log(key.padEnd(26), 'degagement souple seul en cause, accepte');
    r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({}, opts || {}, { ignore: [SOFT] }));
  }
  etiquettes();
  if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' non pose ' + JSON.stringify(r).slice(0, 300));
  st.links[key] = r.actor; save(); console.log(key.padEnd(26), 'pose', short(r.actor));
  return r.actor;
}
async function moniteur(key, belt, tags) {
  if (st.actors[key]) return;
  const cs = await rpc('connections', belt), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
  const q = { x: Math.round((a0.x + a1.x) / 2), y: Math.round((a0.y + a1.y) / 2), z: Math.round((a0.z + a1.z) / 2) };
  etiquettes(...sansPlan(tags));
  let r = await rpc('buildAim', REC.monitor, { x: q.x, y: q.y, z: q.z + 800 }, q, { onActor: belt });
  if (!r.built && r.blocking && r.blocking.every((x) => /Soft/.test(x))) r = await rpc('buildAim', REC.monitor, { x: q.x, y: q.y, z: q.z + 800 }, q, { onActor: belt, ignore: r.blocking });
  etiquettes();
  st.actors[key] = r.built ? r.actor : null; save();
  console.log(key.padEnd(26), r.built ? 'pose ' + short(r.actor) : 'NON pose ' + JSON.stringify(r.blocking));
}
const tagsOf = async (a) => ((await rpc('tags', a).catch(() => ({ tags: [] }))).tags || []);

const PHASES = {
  // Raccords lointains, caps, priorites, etiquettes, stock du tampon
  async releve() {
    const R = { pieces: {}, belts: {} };
    for (const [k, a] of Object.entries(OLD)) {
      const p = await rpc('pose', a);
      R.pieces[k] = { path: a, location: p.location, yaw: Math.round(p.rotation.yaw), tags: await tagsOf(a) };
      console.log(k.padEnd(10), short(a), JSON.stringify(p.location), 'cap', Math.round(p.rotation.yaw), R.pieces[k].tags.join(' '));
    }
    // convoyeurs de chaque connecteur du fusionneur, du repartiteur et du tampon, et le connecteur au bout
    for (const k of ['merger', 'splitter', 'tampon']) {
      for (const c of await rpc('connections', OLD[k])) {
        if (!c.connected) { console.log('  ', k, c.name, cote(c.normal), 'libre'); continue; }
        const belt = own(c.to), bc = await rpc('connections', belt), autre = bc.find((x) => x.to && own(x.to) !== OLD[k]);
        R.belts[k + '.' + c.name] = { cote: cote(c.normal), direction: c.direction, belt, bout: autre ? autre.to : null, tags: await tagsOf(belt) };
        console.log('  ', k, c.name.padEnd(8), c.direction.padEnd(6), cote(c.normal), short(belt), '->', autre ? short(own(autre.to)) + '.' + nom(autre.to) : '?');
      }
    }
    R.priorites = (await rpc('mergerPriorities', OLD.merger)).priorities;
    R.prioCote = {};
    for (const c of await rpc('connections', OLD.merger)) if (c.direction === 'input') R.prioCote[cote(c.normal)] = R.priorites[c.name];
    console.log('priorites', JSON.stringify(R.priorites), 'par cote', JSON.stringify(R.prioCote));
    const d = await rpc('dump', OLD.tampon, 1, 2, ['mStorageInventory']);
    const inv = await rpc('dump', d.mStorageInventory, 4, 30, ['mInventoryStacks']);
    R.stock = (inv.mInventoryStacks || []).reduce((s, x) => s + (x.NumItems || 0), 0);
    console.log('stock du tampon', R.stock);
    st.releve = R; save();
  },

  // Essai a blanc aux nouvelles positions (anciennes pieces encore la : degagement souple attendu)
  async essai() {
    const R = st.releve; if (!R) throw new Error('releve d\'abord');
    await build('tampon e102', REC.tampon, { x: XT, y: YC, z: Math.round(R.pieces.tampon.location.z) }, R.pieces.tampon.yaw, [], true);
    await build('fusionneur prioritaire', REC.prio, { x: XC, y: YC, z: Math.round(R.pieces.merger.location.z) }, R.pieces.merger.yaw, [], true);
    await build('repartiteur', REC.splitter, { x: XC, y: YC, z: Math.round(R.pieces.splitter.location.z) }, R.pieces.splitter.yaw, [], true);
  },

  // Ascenseur d'abord (le jeu reconstruit un ascenseur dont la piece d'accroche part avant lui), moniteurs, convoyeurs,
  // puis pieces ; relecture de la zone ensuite
  async demonte() {
    const R = st.releve; if (!R) throw new Error('releve d\'abord');
    const belts = [...new Set(Object.values(R.belts).map((b) => b.belt))].filter((b) => !/ConveyorLift/.test(b));
    const lot = [OLD.lift, OLD.monE102, OLD.monCarb, ...belts, OLD.merger, OLD.splitter, OLD.tampon];
    const r = await rpc('dismantleMany', lot, true);
    console.log('demontage', JSON.stringify(r).slice(0, 400));
    await sleep(2000);
    const restes = ((await rpc('scan', 'FGBuildable', { x: 124000, y: -270900, z: 3000 }, 1800, 80, {})).items || [])
      .filter((it) => /ConveyorLift|MergerPriority_C_|Splitter_C_|StorageContainerMk1|ConveyorMonitor/.test(it.path));
    for (const it of restes) {
      const cs = await rpc('connections', it.path).catch(() => []);
      console.log('  reste', short(it.path), cs.map((c) => c.name + (c.connected ? '+' : '-')).join(' '));
    }
  },

  async pose() {
    const R = st.releve; if (!R) throw new Error('releve d\'abord');
    const B = (k) => R.belts[k];
    const bout = (k) => [own(B(k).bout), nom(B(k).bout)];
    // raccords lointains, par cote sur les anciennes pieces
    const find = (piece, dir, c) => Object.entries(R.belts).find(([k, b]) => k.startsWith(piece + '.') && b.direction === dir && b.cote === c);
    const e102In = find('tampon', 'input', 'O'), tamponOut = find('tampon', 'output', 'E');
    const carbIn = find('merger', 'input', 'E'), versH = find('splitter', 'output', 'S'), versB = find('splitter', 'output', 'O');
    for (const [n, v] of Object.entries({ e102In, tamponOut, carbIn, versH, versB })) if (!v) throw new Error('releve incomplet : ' + n);
    const T = await build('tampon e102', REC.tampon, { x: XT, y: YC, z: Math.round(R.pieces.tampon.location.z) }, R.pieces.tampon.yaw, R.pieces.tampon.tags);
    const M = await build('fusionneur prioritaire', REC.prio, { x: XC, y: YC, z: Math.round(R.pieces.merger.location.z) }, R.pieces.merger.yaw, R.pieces.merger.tags);
    const S = await build('repartiteur', REC.splitter, { x: XC, y: YC, z: Math.round(R.pieces.splitter.location.z) }, R.pieces.splitter.yaw, R.pieces.splitter.tags);
    const [rel, relN] = [own(e102In[1].bout), nom(e102In[1].bout)];
    const b1 = await lien('e102 > tampon', REC.belt, rel, relN, T, await port(T, 'input', 'O'), e102In[1].tags);
    await lien('tampon > fusionneur', REC.belt, T, await port(T, 'output', 'E'), M, await port(M, 'input', 'O'), tamponOut[1].tags);
    const b3 = await lien('carburant > fusionneur', REC.belt, own(carbIn[1].bout), nom(carbIn[1].bout), M, await port(M, 'input', 'E'), carbIn[1].tags);
    await lien('fusionneur > repartiteur', REC.lift, M, 'Output1', S, await port(S, 'input', 'N'), R.pieces.lift.tags, { snapTolerance: 400 });
    await lien('repartiteur > file haute', REC.belt, S, await port(S, 'output', 'S'), own(versH[1].bout), nom(versH[1].bout), versH[1].tags);
    await lien('repartiteur > file basse', REC.belt, S, await port(S, 'output', 'O'), own(versB[1].bout), nom(versB[1].bout), versB[1].tags);
    // priorites reportees par cote
    const prios = {};
    for (const c of await rpc('connections', M)) if (c.direction === 'input') prios[c.name] = R.prioCote[cote(c.normal)] || 0;
    console.log('priorites', JSON.stringify((await rpc('mergerPriorities', M, prios)).priorities));
    await moniteur('moniteur e102', b1, R.pieces.monE102.tags);
    await moniteur('moniteur carburant', b3, R.pieces.monCarb.tags);
  },

  async verifie() {
    for (const [k, a] of Object.entries(Object.assign({}, st.actors, st.links))) {
      if (!a) continue;
      const cs = await rpc('connections', a).catch(() => []);
      console.log(k.padEnd(26), short(a).padEnd(46), cs.map((c) => c.name + (c.connected ? '+' : '-')).join(' '));
    }
    const M = st.actors['fusionneur prioritaire'];
    if (M) console.log('priorites', JSON.stringify((await rpc('mergerPriorities', M)).priorities));
  },
};

(async () => {
  const ph = PHASES[process.argv[2]];
  if (!ph) throw new Error('phases : ' + Object.keys(PHASES).join(' | '));
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; }).finally(() => etiquettes());
