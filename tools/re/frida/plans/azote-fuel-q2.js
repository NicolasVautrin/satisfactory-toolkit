// Azote au carburant par le quai q2 (utilisateur, 12-13/11/2026 : « je viens de supprimer l'export d'acide nitrique depuis
// l'ouest au fuel, on va remplacer ca par un export d'azote, il faut apporter 750 m3/min au fuel », « reprends le chantier
// de l'azote », « il faut purger les quais aussi »). Chargement : reseau des 2 extracteurs du groupe-est du puits « N for
// nuke » (450 m3/min) -> tuyau de 1,3 km trace par tracer-tuyau.js (layouts/pile-tuyaux-azote-fuel-q2.json, pose par
// pile-tuyaux.js) -> reservoir du quai q2 de N204 O100 ; branche des 4 melangeurs d'acide coupee. Ici, cote carburant :
// reservoir du quai q2 de « N266 E53 <- N204 O100 » (sortie nord libre) -> jonction J0 (9 m au nord) -> jonction Ji inseree
// sur le tuyau du couloir d'azote des melangeurs nitro (y -2 694, -1,25 m) ; le dernier tuyau (reservoir -> J0) n'est pose
// qu'une fois le wagon du q2 vide de son acide nitrique et le reseau du quai purge (sinon l'acide passerait dans l'azote).
// usage : node azote-fuel-q2.js prepare [--dry] | etat | raccorde [--dry] | attend
// Etat : azote-fuel-q2-state.json (non versionne).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const LOG = (...a) => console.log(...a); // trace du chantier

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'azote-fuel-q2-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const JUNCTION = 'Recipe_PipelineJunction_Cross_C', PIPE = 'Recipe_PipelineMK2_C';
const OK = ['FGCDInvalidFloor', 'FGCDEncroachingSoftClearance'];
const TANK = PRE + 'Build_IndustrialTank_C_2145745985';      // reservoir du quai q2 (cote carburant), ConnectionAny1 libre
const DOCK = PRE + 'Build_TrainDockingStationLiquid_C_2145747711';
const COULOIR = PRE + 'Build_PipelineMK2_C_2145701777';      // couloir d'azote, y -2 694, x 540 -> 580, -1,25 m
const WAGON = PRE + 'BP_FreightWagon_C_2140902266';          // wagon du quai q2 (acide nitrique au 13/11/2026)

// contenu d'un wagon (mStorageInventory) ou d'un quai (mInventory : stock interne, que la purge du quai ne vide pas ; quai
// du carburant, 13/11/2026 : 763 m3 d'acide reverses dans le reservoir apres sa purge)
async function contenu(a, f = 'mStorageInventory') {
  const d = await call('dump', a, 1, 5, [f]);
  const ip = d[f] && (d[f].path || d[f]);
  const s = ip ? (await call('dump', ip, 3, 40, ['mInventoryStacks'])).mInventoryStacks : [];
  const c = {};
  for (const x of s) if (x.Item && x.Item.ItemClass) { const k = String(x.Item.ItemClass).split('.').pop().replace(/^Desc_|_C$/g, ''); c[k] = (c[k] || 0) + Math.round(x.NumItems / 1000); }
  return c;
}
async function reseau() { return (await call('connections', TANK)).find((c) => c.name === 'ConnectionAny0').network; }

const PHASES = {
  async prepare() {
    etiquettes('circuit:azote-fuel-q2', 'role:raccord');
    const tc = (await call('connections', TANK)).find((c) => c.name === 'ConnectionAny1');
    if (tc.connected) throw new Error('sortie nord du reservoir deja prise');
    if (!st.actors.J0) {
      const at = { x: Math.round(tc.location.x), y: Math.round(tc.location.y - 800), z: Math.round(tc.location.z) };
      const pre = await call('build', JUNCTION, at, 0, { dryRun: true });
      const autres = (pre.blocking || []).filter((b) => !OK.includes(b));
      LOG('J0', JSON.stringify(at), DRY ? 'essai ' + JSON.stringify(pre.blocking || []) : '');
      if (autres.length) throw new Error('J0 refusee ' + JSON.stringify(pre.blocking));
      if (!DRY) { const r = await call('build', JUNCTION, at, 0, { ignore: OK }); if (!r.built) throw new Error('J0 non construite'); st.actors.J0 = r.actor; save(); LOG('J0 construite', short(r.actor)); }
    }
    if (!st.actors.Ji) {
      const at = { x: 54500, y: -269400, z: -125 }, vise = { x: at.x, y: at.y, z: at.z + 300 };
      const pre = await call('buildAim', JUNCTION, vise, at, { onActor: COULOIR, dryRun: true });
      const autres = (pre.blocking || []).filter((b) => !OK.includes(b));
      LOG('Ji sur le couloir', DRY ? 'essai ' + JSON.stringify(pre.blocking || []) : '');
      if (autres.length) throw new Error('Ji refusee ' + JSON.stringify(pre.blocking));
      if (!DRY) { const r = await call('buildAim', JUNCTION, vise, at, { onActor: COULOIR, ignore: OK }); if (!r.built) throw new Error('Ji non construite ' + JSON.stringify(r).slice(0, 200)); st.actors.Ji = r.actor; save(); LOG('Ji construite', short(r.actor)); }
    }
    if (DRY) return;
    if (!st.links['J0 > Ji']) {
      const cs = await call('connections', st.actors.Ji);
      LOG('Ji', JSON.stringify(cs.map((c) => [c.name, c.connected, Math.round(c.location.y), [c.normal.x, c.normal.y].map((v) => v.toFixed(1)).join(',')])));
      const nord = cs.find((c) => !c.connected && c.normal.y < -0.7);
      if (!nord) throw new Error('Ji : pas d\'entree nord libre');
      const r = await call('belt', PIPE, st.actors.J0, 'Connection1', { path: st.actors.Ji, name: nord.name }, {});
      if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error('J0 > Ji non pose ' + JSON.stringify(r).slice(0, 200));
      st.links['J0 > Ji'] = r.actor; save(); LOG('J0 > Ji pose', short(r.actor));
    }
  },
  async etat() {
    LOG('wagon q2', JSON.stringify(await contenu(WAGON)), '| reseau du quai q2', await reseau(), '| raccord', st.links['reservoir > J0'] ? 'pose' : 'a faire');
  },
  // wagon vide d'acide : purge du reseau du quai (quai, tuyau, reservoir), puis reservoir -> J0
  async raccorde() {
    const w = await contenu(WAGON), q = await contenu(DOCK, 'mInventory');
    if (w.NitricAcid) throw new Error('le wagon du q2 porte encore ' + w.NitricAcid + ' m3 d\'acide nitrique : attendre son dechargement au quai q2 du carburant');
    if (q.NitricAcid) throw new Error('le quai q2 du carburant garde ' + q.NitricAcid + ' m3 d\'acide nitrique : attendre qu\'il se vide dans le reservoir');
    const sub = (await call('scan', 'FGPipeSubsystem', { x: 0, y: 0, z: 0 }, 10000000, 2, {})).items[0].path;
    const net = await reseau();
    LOG('purge du reseau du quai q2 :', net, DRY ? '(essai)' : '');
    if (DRY) return;
    if (net == null || net < 0) throw new Error('reseau du quai q2 introuvable');
    await call('flushPipeNetwork', sub, net);
    for (const a of [DOCK, TANK]) await call('flushIntegrant', sub, a);
    etiquettes('circuit:azote-fuel-q2', 'role:raccord');
    const r = await call('belt', PIPE, TANK, 'ConnectionAny1', { path: st.actors.J0, name: 'Connection2' }, {});
    if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error('reservoir > J0 non pose ' + JSON.stringify(r).slice(0, 200));
    st.links['reservoir > J0'] = r.actor; save(); LOG('reservoir > J0 pose', short(r.actor));
  },
  // attente du dechargement de l'acide du wagon (releve toutes les 60 s, 90 min au plus), puis raccorde
  async attend() {
    for (let t = 0; t < 90; t++) {
      const w = await contenu(WAGON), q = await contenu(DOCK, 'mInventory');
      if (!w.NitricAcid && !q.NitricAcid) { LOG(new Date().toTimeString().slice(0, 8), 'plus d\'acide : wagon', JSON.stringify(w), '| quai', JSON.stringify(q)); return PHASES.raccorde(); }
      if (t % 5 === 0) LOG(new Date().toTimeString().slice(0, 8), 'wagon du q2 :', JSON.stringify(w), '| quai q2 du carburant :', JSON.stringify(q));
      await new Promise((r) => setTimeout(r, 60000));
    }
    LOG('90 min sans dechargement : raccord non pose');
  },
};
if (!PHASES[phase]) { console.error('usage : node azote-fuel-q2.js prepare [--dry] | etat | raccorde [--dry] | attend'); process.exit(2); }
PHASES[phase]().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
