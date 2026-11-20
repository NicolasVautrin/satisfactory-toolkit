// Tampon du q4 de N204 O100 (silice des circuits) : conteneur Mk2 au montage du q3 (charbon), 7 m au sud des entrees du
// quai, cap 180 ; sorties basse / haute -> Input0 / Input1 du quai par des convoyeurs de 3 m
const { call, short, etiquettes } = require('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/client');
const P = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const DOCK = P + 'Build_TrainDockingStation_C_2145782544';
const DRY = process.argv.includes('--dry');
(async () => {
  etiquettes('circuit:silice-circuits', 'role:tampon-q4-n204');
  const at = { x: -94320, y: -201320, z: 349 };
  let r = await call('build', 'Recipe_StorageContainerMk2_C', at, 180, { dryRun: true });
  console.log('conteneur', r.blocking && r.blocking.length ? 'REFUSE ' + JSON.stringify(r.blocking) : 'valide (essai)');
  if (DRY) process.exit(0);
  if (r.blocking && r.blocking.length) throw new Error('conteneur refuse');
  r = await call('build', 'Recipe_StorageContainerMk2_C', at, 180, {});
  if (!r.built) throw new Error('conteneur non construit ' + JSON.stringify(r.blocking));
  const C = r.actor; console.log('conteneur', short(C));
  const conns = await call('connections', C);
  for (const c of conns) console.log('  ', c.name, c.direction, '(' + [c.location.x, c.location.y, c.location.z].map((v) => Math.round(v / 10) / 10).join(', ') + ')');
  for (const [o, i] of [['Output1', 'Input0'], ['Output2', 'Input1']]) {
    const b = await call('belt', 'Recipe_ConveyorBeltMk6_C', C, o, { path: DOCK, name: i }, {});
    console.log(o, '>', i, b.built ? short(b.actor) + ' ' + JSON.stringify(b.snapped) : 'NON construit ' + JSON.stringify(b.blocking));
  }
  process.exit(0);
})().catch((e) => { console.log('ECHEC', e.message); process.exit(1); });
