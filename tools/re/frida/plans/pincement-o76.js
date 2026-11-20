// Pincement a 7 m au bout est de la double voie o76 (double-voie.js) : deraillement de deux trains de N279 E331 ->
// N211 O96 le 30/10/2026 a 02 h 01 (garde-deraillement, enregistreur : trains en sens inverse entres ensemble dans les
// deux quarts de cercle). La reprise du 28/10 a remis la voie a 7,5 m mais a garde les deux quarts de cercle
// d'ecartement (rayon 17,75 m depuis les aiguillages S_A (-599,79 ; -2 597,12) et S_B (-599,79 ; -2 639,62), 42,5 m l'un
// de l'autre) : 42,5 - 2 x 17,75 = 7,0 m au depart des courbes (x -617,54). Reprise : le quart de cercle de S_A (R2) au
// rayon 17,25 m et le rail droit qui le precede (R1), joint deplace a (-617,04 ; -2 614,37) : 7,5 m de R4 / R11 ;
// 17,25 m reste au-dessus du minimum du jeu (17 m). Signal de bloc du joint repose sur le joint neuf (meme cote).
// node pincement-o76.js essai | demonte | pose | signal | verifie        etat : pincement-o76-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');

const LV = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const T = (id) => LV + 'Build_RailroadTrack_C_' + id;
const RECIPE = 'Recipe_RailroadTrack_C';
const OLD = { R1: T('2145425467'), R2: T('2145425506'), signal: LV + 'Build_RailroadBlockSignal_C_2145425312' };
const START = { path: T('2144362523'), name: 'TrackConnection0' }; // R10, bout ouest garde (cap est)
const END = { path: T('2144362918'), name: 'TrackConnection1' };   // R6, aiguillage S_A (avec R3)
const R = 1725; // rayon du quart de cercle neuf (cm)
const FILE = path.join(__dirname, 'pincement-o76-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { demontes: [], poses: {} };
const save = () => fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n');
const yawOf = (n) => (Math.atan2(n.y, n.x) * 180) / Math.PI;
const connOf = async (c) => (await call('rails', c.path)).connections.find((x) => x.name === c.name);
const linked = (info, name, want) => info.connections.find((c) => c.name === name).connections.some((c) => c.track === want.path && c.name === want.name);

async function points() {
  const s = await connOf(START), e = await connOf(END);
  // depart : cap = normale sortante du bout garde ; arrivee : cap = oppose de la normale sortante de l'aiguillage
  const from = { x: s.location.x, y: s.location.y, z: s.location.z, yaw: yawOf(s.normal), grade: 0 };
  const end = { x: e.location.x, y: e.location.y, z: e.location.z, yaw: yawOf({ x: -e.normal.x, y: -e.normal.y }), grade: 0 };
  // centre du quart de cercle : a R de l'aiguillage vers l'ouest ; joint a R au nord du centre (cap est)
  const J = { x: Math.round((end.x - R) * 10) / 10, y: Math.round((end.y - R) * 10) / 10, z: end.z, yaw: 0, grade: 0 };
  return { from, J, end };
}

const PH = {
  async essai() {
    const { from, J, end } = await points();
    console.log('joint neuf', JSON.stringify(J), '| aiguillage', JSON.stringify(end));
    const a = await call('rail', RECIPE, from, J, { dryRun: true });
    console.log('R1 neuf', a.blocking.length ? 'REFUS ' + a.blocking.join(',') : 'ok', (a.disqualifiers || []).join(','));
    const b = await call('rail', RECIPE, J, end, { dryRun: true });
    console.log('R2 neuf', b.blocking.length ? 'REFUS ' + b.blocking.join(',') : 'ok', (b.disqualifiers || []).join(','));
  },
  async demonte() {
    for (const p of [OLD.signal, OLD.R2, OLD.R1]) {
      if (st.demontes.includes(p)) continue;
      await call('dismantle', p, true);
      st.demontes.push(p); save();
      console.log('demonte', short(p));
    }
  },
  async pose() {
    if (![OLD.signal, OLD.R1, OLD.R2].every((p) => st.demontes.includes(p))) throw new Error('demonte d\'abord');
    const sub = (await call('scan', 'FGRailroadSubsystem', null, 0, 1, {})).items[0].path;
    const { from, J, end } = await points();
    if (!st.poses.R1) {
      const res = await call('rail', RECIPE, from, J, {});
      if (!res.built) throw new Error('R1 refuse : ' + JSON.stringify(res.blocking));
      let info = await call('rails', res.actor);
      if (!linked(info, 'TrackConnection0', START)) await call('railLink', sub, res.actor, 'TrackConnection0', START.path, START.name);
      info = await call('rails', res.actor);
      if (!linked(info, 'TrackConnection0', START)) { await call('dismantle', res.actor, true); throw new Error('R1 non raccorde a R10, retire'); }
      st.poses.R1 = res.actor; save();
      console.log('R1 neuf', short(res.actor), (info.length / 100).toFixed(1) + ' m, raccorde a R10');
    }
    if (!st.poses.R2) {
      const res = await call('rail', RECIPE, { path: st.poses.R1, name: 'TrackConnection1' }, end, {});
      if (!res.built) throw new Error('R2 refuse : ' + JSON.stringify(res.blocking));
      let info = await call('rails', res.actor);
      if (!linked(info, 'TrackConnection1', END)) await call('railLink', sub, res.actor, 'TrackConnection1', END.path, END.name);
      info = await call('rails', res.actor);
      const ok0 = linked(info, 'TrackConnection0', { path: st.poses.R1, name: 'TrackConnection1' }), ok1 = linked(info, 'TrackConnection1', END);
      if (!ok0 || !ok1) { await call('dismantle', res.actor, true); throw new Error('R2 non raccorde (' + ok0 + ', ' + ok1 + '), retire'); }
      st.poses.R2 = res.actor; save();
      console.log('R2 neuf', short(res.actor), (info.length / 100).toFixed(1) + ' m, raccorde a R1 neuf et a l\'aiguillage');
    }
  },
  async signal() {
    if (st.poses.signal) return console.log('signal deja pose', short(st.poses.signal));
    const guard = { path: st.poses.R2, name: 'TrackConnection0' };
    const res = await call('signal', 'Recipe_RailroadBlockSignal_C', guard, { leftHanded: true });
    if (!res.built) throw new Error('signal refuse : ' + JSON.stringify(res.blocking));
    st.poses.signal = res.actor; save();
    await new Promise((r) => setTimeout(r, 2000));
    const v = (await call('dump', res.actor, 1, 1, ['mBlockValidation'])).mBlockValidation;
    const b1 = (await call('dump', st.poses.R2, 1, 1, ['mSignalBlockID'])).mSignalBlockID, b2 = (await call('dump', st.poses.R1, 1, 1, ['mSignalBlockID'])).mSignalBlockID;
    console.log('signal', short(res.actor), 'validation', v, b1 !== b2 ? 'blocs coupes' : 'BLOCS NON COUPES');
  },
  async verifie() {
    const R4 = T('2145425417');
    const a = await call('rails', st.poses.R2), b = await call('rails', R4);
    const j = a.connections.find((c) => c.name === 'TrackConnection0').location, k = b.connections.find((c) => c.name === 'TrackConnection1').location;
    console.log('ecart au depart des courbes :', (Math.hypot(j.x - k.x, j.y - k.y) / 100).toFixed(2), 'm (joint neuf', (j.x / 100).toFixed(2), (j.y / 100).toFixed(2), '| R4', (k.x / 100).toFixed(2), (k.y / 100).toFixed(2) + ')');
    const e = await connOf(END);
    console.log('aiguillage S_A :', e.connections.length, 'branches,', e.switchPositions, 'positions');
  },
};
const ph = process.argv[2];
if (!PH[ph]) { console.error('usage : node pincement-o76.js <' + Object.keys(PH).join('|') + '>'); process.exit(1); }
PH[ph]().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
