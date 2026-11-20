// Appoint de minerai de cuivre du filactif (utilisateur, 14/11/2026 : « cette colonne manque de cuivre », colonne de filactif
// fusionne (-865 ; -2 242), cuivre en baisse vers le haut). Releve du 14/11 (sorties des sources, raffineries de cuivre pur
// atteintes) : tampon du q4 de N211 O119 (1 200/min annonces) -> 66 raffineries (990), toutes a 95 % et plus, sortie 2
// libre ; tampon du q2 de N211 O96 (900) -> 66 raffineries (990), 14 sous 95 % (rangee y -2 254, etage du haut, ouest) ;
// foreuse 2147219593 (normal, 600) -> 44 raffineries (660), 5 sous 95 % (bout ouest de y -2 318).
// Etape 1 : la ligne de O96 passe a 20 m du tampon de O119 (y -2 157, 16 m) ; son relais de x -1 260 devenu fusionneur
// prioritaire (fusionneur-prioritaire.js, priorite a l'est = O96) ; ici : sortie 2 de O119 (8,5 m, au nord) -> ascenseur a
// la hauteur de l'entree sud du fusionneur -> convoyeur -> entree sud (appoint, non prioritaire).
// node cuivre-appoint-o119.js pose [--dry]     etat : cuivre-appoint-o119-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'cuivre-appoint-o119-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
st.links = st.links || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const TAMPON = PRE + 'Build_StorageContainerMk2_C_2145680273';            // q4 de N211 O119 (-1 255 ; -2 138 ; 3 m)
const PRIO = PRE + 'Build_ConveyorAttachmentMergerPriority_C_2146396800'; // relais de la ligne de O96 (-1 260 ; -2 157 ; 16 m)
const REC = { belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C' };
const SOFT = 'FGCDEncroachingSoftClearance';

function report(key, r) {
  console.log(key.padEnd(24), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai' : 'NON construit',
    r.blocking && r.blocking.length ? JSON.stringify(r.blocking) : '', r.snapped && r.snapped.some((s) => s === null) ? 'BOUT NON ACCROCHE' : '');
}
async function pose() {
  const out = (await call('connections', TAMPON)).find((c) => c.name === 'Output2');
  if (out.connected && !st.links.ascenseur) throw new Error('sortie 2 du tampon deja prise');
  const sud = (await call('connections', PRIO)).find((c) => c.direction === 'input' && !c.connected && c.normal.y > 0.9);
  if (!sud && !st.links.convoyeur) throw new Error('entree sud du fusionneur prioritaire deja prise');
  etiquettes('circuit:cuivre-filactif', 'role:appoint');
  try {
    if (!st.links.ascenseur) {
      const z = Math.round(sud.location.z);
      const opts = { endZ: z, snapTolerance: 400 };
      const pre = await call('belt', REC.lift, TAMPON, 'Output2', { x: Math.round(out.location.x), y: Math.round(out.location.y), z }, Object.assign({ dryRun: true }, opts));
      report('ascenseur (essai)', pre);
      if (DRY) return;
      const r = await call('belt', REC.lift, TAMPON, 'Output2', { x: Math.round(out.location.x), y: Math.round(out.location.y), z }, Object.assign({ ignore: [SOFT] }, opts));
      report('ascenseur', r);
      const libre = (await call('connections', r.actor)).find((c) => !c.connected);
      if (!libre || Math.abs(libre.location.z - z) > 60) { await call('dismantle', r.actor, true); throw new Error('ascenseur a la mauvaise hauteur, demonte'); }
      st.links.ascenseur = r.actor; st.haut = libre.name; save();
    }
    if (!st.links.convoyeur) {
      const pre = await call('belt', REC.belt, st.links.ascenseur, st.haut, { path: PRIO, name: sud.name }, { dryRun: true });
      if (pre.blocking && pre.blocking.filter((b) => b !== SOFT).length) { report('convoyeur (essai)', pre); throw new Error('convoyeur refuse'); }
      const r = await call('belt', REC.belt, st.links.ascenseur, st.haut, { path: PRIO, name: sud.name }, { ignore: [SOFT] });
      report('convoyeur', r);
      if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error('convoyeur : bout non accroche');
      st.links.convoyeur = r.actor; save();
    }
    const p = await call('mergerPriorities', PRIO, {});
    console.log('priorites du fusionneur :', JSON.stringify(p));
  } finally { etiquettes(); }
}
(async () => {
  if (phase !== 'pose') { console.error('usage : node cuivre-appoint-o119.js pose [--dry]'); process.exitCode = 2; return; }
  await pose();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
