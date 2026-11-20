// Soufre pour le module 3 (utilisateur, 29/10/2026 : 2 balises « sulfur for nuke », « il faudrait ramener le souffre a
// N126 », « t'as qu'a l'embarquer avec le caterium, on fera le tri ») : gisements impurs 510 (foreuse 2147199288 deja
// posee, ligne Mk3 inachevee) et 170_363 (plateau, 232 m), 2 x 300/min a 250 % -> quai q1 (caterium) de la gare
// N126 O39 -> N266 E126 h0, par l'entree Input1 libre de son tampon (conteneur 2146991882, 4 m au-dessus de l'entree du
// caterium). Tri a l'arrivee, plus tard.
// Phases : tete (fusionneur devant Input1 + convoyeur) | ancien (demonte les 2 convoyeurs Mk3 de la ligne inachevee de
// la foreuse 510) | lignes (traces par foreuses.js / tracer.js, poses par beltline.js : commandes affichees) |
// reglages (foreuse 510 a 250 %, etiquettes du quai et des gares).
// node soufre-n126.js <phase> [--dry]   etat : plans/soufre-n126-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');

const P = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const DRY = process.argv.includes('--dry');
const FILE = path.join(__dirname, 'soufre-n126-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n');
const TAMPON = P + 'Build_StorageContainerMk2_C_2146991882', FOREUSE510 = P + 'Build_MinerMk3_C_2147199288';
const ANCIENS = [P + 'Build_ConveyorBeltMk3_C_2147187377', P + 'Build_ConveyorBeltMk3_C_2147188424'];
// fusionneur a 12 m a l'est de Input1 (-364,9 ; -1 273,9 ; 116,9), 3 m au-dessus du haut de l'ascenseur du caterium
const TETE = { x: -35300, y: -127390, z: 11600 };
const GARE = P + 'Build_TrainStation_C_2147004106', GARE_H0 = 'N266 E126 h0 <- N126 O39';

const phases = {
  async tete() {
    if (!st.actors.tete) {
      const r = await call('build', 'Recipe_ConveyorAttachmentMerger_C', TETE, 180, { dryRun: DRY, ignore: ['FGCDInvalidFloor'] });
      console.log('fusionneur de tete'.padEnd(28), r.built ? short(r.actor) : DRY && !(r.blocking || []).length ? 'valide (essai)' : 'REFUSE ' + JSON.stringify(r.blocking));
      if (!r.built) return;
      st.actors.tete = r.actor; save();
    }
    if (!st.links.tete) {
      const r = await call('belt', 'Recipe_ConveyorBeltMk6_C', st.actors.tete, 'Output1', { path: TAMPON, name: 'Input1' }, { dryRun: DRY });
      console.log('tete > tampon Input1'.padEnd(28), r.built ? short(r.actor) + ' ' + JSON.stringify(r.snapped) : 'REFUSE ' + JSON.stringify(r.blocking));
      if (r.built) { st.links.tete = r.actor; save(); }
    }
  },
  // la gare est sur une plateforme : sol a 80 m sous le fusionneur de tete (116 m) ; le traceur arrive au sol -> relais au
  // pied (a la verticale du fusionneur, sortie au sud) et ascenseur vertical jusqu'a l'entree sud (Input3) du fusionneur ;
  // les deux lignes entrent dans le relais par ses cotes est et ouest
  async pied() {
    if (!st.actors.pied) {
      const r = await call('build', 'Recipe_ConveyorAttachmentMerger_C', { x: TETE.x, y: TETE.y, z: 8900 }, 90, { dryRun: DRY, ignore: ['FGCDInvalidFloor'] });
      console.log('relais au pied'.padEnd(28), r.built ? short(r.actor) : DRY && !(r.blocking || []).length ? 'valide (essai)' : 'REFUSE ' + JSON.stringify(r.blocking));
      if (!r.built) return;
      st.actors.pied = r.actor; save();
    }
    if (!st.links.pied) {
      const r = await call('belt', 'Recipe_ConveyorLiftMk6_C', st.actors.pied, 'Output1', { path: st.actors.tete, name: 'Input3' }, { dryRun: DRY, snapTolerance: 400 });
      console.log('pied > tete (ascenseur)'.padEnd(28), r.built ? short(r.actor) + ' ' + JSON.stringify(r.snapped) : 'REFUSE ' + JSON.stringify(r.blocking));
      if (r.built) { st.links.pied = r.actor; save(); }
    }
  },
  // arrivee par l'est pour le gisement 170_363 (utilisateur : « go pour l'arrivee par l'est ») : le traceur ne trouvait
  // pas de chemin jusqu'a l'entree nord du relais au pied (ligne du 510, ascenseur du caterium) ; a l'est, le sol est a
  // 80-81 m (carte du relief). Relais R4 a 116 m, 7 m a l'est du fusionneur de tete (sortie ouest -> son entree est) ;
  // relais R5 au sol a sa verticale (82,5 m, sortie est) et ascenseur R5 -> entree est (arriere) de R4 ; la ligne entre
  // dans R5 par le sud
  async est() {
    for (const [k, z, yaw] of [['R4', 11600, 180], ['R5', 8250, 0]]) {
      if (st.actors[k]) continue;
      const r = await call('build', 'Recipe_ConveyorAttachmentMerger_C', { x: -34500, y: TETE.y, z }, yaw, { dryRun: DRY, ignore: ['FGCDInvalidFloor'] });
      console.log(('relais ' + k).padEnd(28), r.built ? short(r.actor) : DRY && !(r.blocking || []).length ? 'valide (essai)' : 'REFUSE ' + JSON.stringify(r.blocking));
      if (!r.built) { if (!DRY) return; continue; }
      st.actors[k] = r.actor; save();
    }
    if (DRY) return;
    for (const [k, rec, from, fn, to, tn, o] of [
      ['R4 > tete', 'Recipe_ConveyorBeltMk6_C', st.actors.R4, 'Output1', st.actors.tete, 'Input1', {}],
      ['R5 > R4 (ascenseur)', 'Recipe_ConveyorLiftMk6_C', st.actors.R5, 'Output1', st.actors.R4, 'Input1', { snapTolerance: 400 }],
    ]) {
      if (st.links[k]) continue;
      const r = await call('belt', rec, from, fn, { path: to, name: tn }, o);
      console.log(k.padEnd(28), r.built ? short(r.actor) + ' ' + JSON.stringify(r.snapped) : 'REFUSE ' + JSON.stringify(r.blocking));
      if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) return;
      st.links[k] = r.actor; save();
    }
    const c = (await call('connections', st.actors.R5)).filter((x) => x.direction === 'input' && !x.connected);
    console.log('entrees libres de R5 :', c.map((x) => x.name + ' (' + Math.round(x.normal.x) + ',' + Math.round(x.normal.y) + ')').join(', '));
  },
  async ancien() {
    for (const a of ANCIENS) {
      if ((st.links.anciensDemontes || []).includes(a)) continue;
      if (DRY) { console.log('a demonter', short(a)); continue; }
      await call('dismantle', a, true);
      st.links.anciensDemontes = (st.links.anciensDemontes || []).concat(a); save();
      console.log('demonte', short(a));
    }
  },
  async lignes() {
    const c = (await call('connections', st.actors.tete)).filter((x) => x.direction === 'input' && !x.connected);
    console.log('entrees libres du fusionneur de tete :', c.map((x) => x.name + ' (' + Math.round(x.normal.x) + ',' + Math.round(x.normal.y) + ')').join(', '));
    console.log('foreuse 170_363 : node foreuses.js 170_363 --ligne-vers ' + short(st.actors.tete) + '.<entree> --ligne-nom soufre-n126-170 --nom soufre-n126');
    console.log('foreuse 510     : node tracer.js convoyeur --de Build_MinerMk3_C_2147199288.Output0 --a ' + short(st.actors.tete) + '.<entree> --nom soufre-n126-510');
  },
  async reglages() {
    let r = await call('setClock', FOREUSE510, 2.5);
    if (r.pendingPotential < 2.499) { await call('addShards', FOREUSE510, 3 - (r.powerShards || 0)); r = await call('setClock', FOREUSE510, 2.5); }
    console.log('foreuse 510'.padEnd(28), Math.round(r.pendingPotential * 1000) / 10 + ' %', r.powerShards + ' eclats');
  },
};
(async () => {
  const ph = process.argv[2];
  if (!phases[ph]) throw new Error('phase : ' + Object.keys(phases).join(' | '));
  await phases[ph]();
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
