// Moniteurs sur le chemin des limiteurs d'IA du groupe est des barres EM (utilisateur, 14/11/2026 : « pourquoi je manque d'AI
// limiter ici », puis « go » pour trois moniteurs) : les assembleuses de limiteurs du haut des colonnes de x -1 176 et -1 160
// sont bloquees en sortie pendant que les barres EM du haut de ces colonnes en manquent. Trois points du chemin :
//  A. sortie du collecteur (convoyeur apres le fusionneur 2147044318, (-1 204 ; -2 234 ; 66 m)) : tout le groupe est ;
//  B. ligne de distribution entre les repartiteurs de x -1 190 et -1 174 (y -2 226, 67 m) : colonnes -1 176 et -1 160 ;
//  C. entree de la chaine de la colonne de barres EM de x -1 176 (sortie laterale du repartiteur de x -1 174).
// Fenetre de 10 min posee par client.js. node moniteurs-limiteurs.js [--dry]
'use strict';
const { call, short, etiquettes } = require('./client');
const DRY = process.argv.includes('--dry');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const own = (v) => String(v).slice(0, String(v).lastIndexOf('.'));
const POINTS = [
  { cle: 'A sortie du collecteur', piece: 'Build_ConveyorAttachmentMerger_C_2147044318', sortie: 'Output1' },
  { cle: 'B ligne -1 190 > -1 174', piece: 'Build_ConveyorAttachmentSplitter_C_2147050692', sortie: 'Output1' },
  { cle: 'C entree colonne -1 176', piece: 'Build_ConveyorAttachmentSplitter_C_2147050574', sortie: 'Output2' },
];
(async () => {
  etiquettes('circuit:limiteurs-ia', 'role:moniteur');
  try {
    for (const p of POINTS) {
      const v = (await call('dump', PRE + p.piece + '.' + p.sortie, 1, 1, ['mConnectedComponent'])).mConnectedComponent;
      const belt = own(v);
      if (!/ConveyorBelt/.test(belt)) { console.log(p.cle.padEnd(26), 'pas un convoyeur :', short(belt)); continue; }
      const cs = await call('connections', belt);
      const a = cs.find((c) => c.name === 'ConveyorAny0').location, b = cs.find((c) => c.name === 'ConveyorAny1').location;
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (len < 300) { console.log(p.cle.padEnd(26), short(belt), 'trop court pour un moniteur (' + Math.round(len / 100) + ' m)'); continue; }
      const m = { x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2), z: Math.round((a.z + b.z) / 2) }, up = { x: m.x, y: m.y, z: m.z + 800 };
      let r = await call('buildAim', 'Recipe_ConveyorMonitor_C', up, m, { onActor: belt, dryRun: DRY });
      if (!r.built && !DRY && r.blocking && r.blocking.length === 1 && r.blocking[0] === 'FGCDEncroachingSoftClearance') r = await call('buildAim', 'Recipe_ConveyorMonitor_C', up, m, { onActor: belt, ignore: ['FGCDEncroachingSoftClearance'] });
      console.log(p.cle.padEnd(26), short(belt), Math.round(len / 100) + ' m', r.built ? 'moniteur ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON pose ' + JSON.stringify(r.blocking || r).slice(0, 150));
    }
  } finally { etiquettes(); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
