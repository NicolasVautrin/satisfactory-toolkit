// Tampon du q4 de N266 E53 (dechargement de la silice des circuits) : conteneur Mk2 au montage du q3 (charbon), au nord
// du quai, entrees a 3 m de ses sorties, cap 180 ; sorties du conteneur libres (ligne vers les circuits, plus tard)
const { call, short, etiquettes } = require('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/client');
const P = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const DOCK = P + 'Build_TrainDockingStation_C_2145761280';
const DRY = process.argv.includes('--dry');
(async () => {
  etiquettes('circuit:silice-circuits', 'role:tampon-q4-e53');
  const at = { x: 47291, y: -268061, z: 349 };
  let r = await call('build', 'Recipe_StorageContainerMk2_C', at, 180, { dryRun: true });
  console.log('conteneur', r.blocking && r.blocking.length ? 'REFUSE ' + JSON.stringify(r.blocking) : 'valide (essai)');
  if (DRY || (r.blocking && r.blocking.length)) process.exit(0);
  r = await call('build', 'Recipe_StorageContainerMk2_C', at, 180, {});
  if (!r.built) throw new Error('conteneur non construit ' + JSON.stringify(r.blocking));
  const C = r.actor; console.log('conteneur', short(C));
  for (const c of await call('connections', C)) console.log('  ', c.name, c.direction, '(' + [c.location.x, c.location.y, c.location.z].map((v) => Math.round(v / 10) / 10).join(', ') + ')');
  for (const [o, i] of [['Output0', 'Input0'], ['Output1', 'Input1']]) {
    const b = await call('belt', 'Recipe_ConveyorBeltMk6_C', DOCK, o, { path: C, name: i }, {});
    console.log(o, '>', i, b.built ? short(b.actor) + ' ' + JSON.stringify(b.snapped) : 'NON construit ' + JSON.stringify(b.blocking));
  }
  process.exit(0);
})().catch((e) => { console.log('ECHEC', e.message); process.exit(1); });
