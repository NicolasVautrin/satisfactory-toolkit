// Pressuriseur du puits d'azote « N for nuke » (coeur BP_FrackingCore4, ouest du nucleaire) : repose le 15/11/2026
// (utilisateur : « re place le »). Le coeur etait libre (mIsOccupied faux) et ses 7 extracteurs a 0 % : les 14
// melangeurs d'acide nitrique de l'ouest n'avaient plus d'azote, le retraitement des modules 3 et 4 manquait d'acide.
// Comme au puits g6 (nitrique-g6.js, phase puits) : pose visee sur le coeur, 3 eclats, 250 % (regle de l'utilisateur :
// pressuriseurs a 250 %), cable au poteau Mk3 alimente le plus proche, puis attente des satellites.
// usage : node pressuriseur-n-nuke.js [--dry]
'use strict';
const { call, short } = require('./client');
const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const CORE = PREFIX + 'BP_FrackingCore4';
const POTEAU = PREFIX + 'Build_PowerPoleMk3_C_2142187607'; // poteau du circuit principal a 16 m du coeur (lu le 15/11)
const EXTRACTEURS = ['2145513972', '2147355600', '2147356132', '2147355280', '2147356668', '2147356405', '2147056867']
  .map((n) => PREFIX + 'Build_FrackingExtractor_C_' + n);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const occ = (await call('dump', CORE, 1, 1, ['mIsOccupied'])).mIsOccupied;
  if (occ) { console.log('coeur deja occupe : rien a faire'); return; }
  const c = (await call('pose', CORE)).location;
  const r = await call('buildAim', 'Recipe_FrackingSmasher_C', { x: c.x, y: c.y, z: c.z + 1500 }, c,
    { dryRun: DRY, onActor: CORE, ignore: ['FGCDInvalidFloor'], tags:['circuit:azote-n-nuke', 'role:pressuriseur'] });
  console.log('pressuriseur', r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai) ' + JSON.stringify(r.blocking) : 'valide (essai)') : 'NON construit ' + JSON.stringify(r.blocking || r));
  if (DRY || !r.built) return;
  const a = r.actor;
  await call('addShards', a, 3); // un eclat par tranche de 50 % au-dela de 100
  const m = await call('setClock', a, 2.5);
  console.log('cadence demandee', Math.round(m.pendingPotential * 100) + ' %');
  const w = await call('wire', POTEAU, a, {});
  console.log('cable', w.built ? 'pose ' + short(w.actor) : 'NON pose ' + JSON.stringify(w.blocking || w));
  for (let i = 0; i < 30; i++) {
    await sleep(2000);
    const pr = [];
    for (const e of EXTRACTEURS) pr.push(Math.round(((await call('machine', e)).productivity || 0) * 100));
    console.log(`t+${(i + 1) * 2} s extracteurs : ${pr.join(' / ')} %`);
    if (pr.every((p) => p > 0)) break;
  }
  const mm = await call('machine', a);
  console.log('pressuriseur : cadence', Math.round(mm.currentPotential * 100) + ' %, productivite', Math.round((mm.productivity || 0) * 100) + ' %');
})().catch((e) => { console.log('ERR', e.message); process.exitCode = 1; });
