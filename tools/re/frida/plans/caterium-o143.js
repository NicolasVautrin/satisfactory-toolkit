// Quai q1 du caterium de N211 O143 (600/min, jamais decharge jusqu'au 29/10 : utilisateur, nuit du 29/10 : « y'a
// peut-etre le quai de caterium gare N211 o143 a decharger quelque part », puis le 29/10 soir : « t'as branche le quai de
// caterium ? » ; 26 raffineries de caterium pur a sec, filactif court, cellules du nucleaire arretees).
// Depuis « pose le trieur a O143 q1 » (le soufre du module 3, embarque a N126 avec le caterium, arrive par ce quai) : le
// trieur generique (trieur.js <quai> OreGold:31:N,Sulfur:24:O --compact --deux-sorties, etat trieur-<quai>-state.json)
// remplace le premier montage (tampon, relais, ascenseur : demontes) ; ce script raccorde la tete T1 du caterium (31 m,
// sortie nord) a la ligne de la foreuse de caterium 2147219490 (600/min, a 31 m le long de x -137 400 vers les
// raffineries) : relais D au nord de T1 (sortie est), relais M a mi-chemin, entree ouest du relais 2147215092 de la
// ligne : 600 + 600 = 1 200, un Mk6. La tete T2 du soufre (24 m, sortie ouest) reste libre (ligne du module 3).
// node caterium-o143.js [--dry]   etat : plans/caterium-o143-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');

const P = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const DRY = process.argv.includes('--dry');
const FILE = path.join(__dirname, 'caterium-o143-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n');
const QUAI = 'Build_TrainDockingStation_C_2145676150';
const T1 = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'trieur-quai-2145676150-state.json'), 'utf8')).actors.T1;
const ARRIVEE = P + 'Build_ConveyorAttachmentMerger_C_2147215092';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const MRG = 'Recipe_ConveyorAttachmentMerger_C', BELT = 'Recipe_ConveyorBeltMk6_C';
const PIECES = [
  ['relais D', { x: -143530, y: -215100, z: 3100 }, 0],
  ['relais M', { x: -140500, y: -215100, z: 3100 }, 0],
];
async function cote(actor, nx, ny) {
  const c = (await call('connections', actor)).find((x) => x.direction === 'input' && !x.connected && x.normal.x * nx + x.normal.y * ny > 0.7);
  if (!c) throw new Error('pas d\'entree libre vers (' + nx + ',' + ny + ') sur ' + short(actor));
  return c.name;
}
(async () => {
  for (const [k, at, yaw] of PIECES) {
    if (st.actors[k]) continue;
    const r = await call('build', MRG, at, yaw, Object.assign({ dryRun: DRY }, AIR));
    const ok = r.built || (DRY && !(r.blocking || []).length);
    console.log(k.padEnd(26), r.built ? short(r.actor) : ok ? 'valide (essai)' : 'REFUSE ' + JSON.stringify(r.blocking));
    if (!ok) throw new Error(k + ' refuse');
    if (r.built) { st.actors[k] = r.actor; save(); }
  }
  if (DRY) return;
  const LIENS = [
    ['T1 > D', () => T1(), 'Output1', () => st.actors['relais D'], () => cote(st.actors['relais D'], 0, 1)],
    ['D > M', () => st.actors['relais D'], 'Output1', () => st.actors['relais M'], async () => 'Input1'],
    ['M > ligne de la foreuse', () => st.actors['relais M'], 'Output1', () => ARRIVEE, async () => 'Input3'],
  ];
  for (const [k, from, fn, to, tn] of LIENS) {
    if (st.links[k]) continue;
    const r = await call('belt', BELT, from(), fn, { path: to(), name: await tn() }, {});
    if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(k + ' : ' + (r.built ? 'bout non accroche ' + JSON.stringify(r.snapped) : 'refuse ' + JSON.stringify(r.blocking)));
    st.links[k] = r.actor; save();
    console.log(k.padEnd(26), short(r.actor));
  }
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
