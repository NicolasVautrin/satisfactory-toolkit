// Demontage d'un complexe par reseau (utilisateur, 16/11/2026 : « je pense qu'il faut que tu procedes par reseau, couper
// les entrees et sorties et apres tu look les reseaux isoles »). A partir de pieces-graines (les machines du complexe),
// parcours des raccords de convoyeur et de tuyau dans la base de l'usine (pas l'electricite : le reseau electrique reste)
// jusqu'aux pieces qui ne sont pas du complexe : etiquetees par un autre chantier, ferroviaires (quais, gares), conteneurs
// (tampons des quais), ou hors de la boite. Chaque raccord vers l'une d'elles est une entree ou une sortie a couper :
// la piece de reseau du cote du complexe qui la touche. Une fois coupees, ce qui reste est isole : menage.js le
// retrouve en jeu.
// usage : node coupures.js <x0,y0,x1,y1 en m> [--json <fichier>]
//   graines : machines sans etiquette de la boite (raffineries, constructeurs, assembleuses, fonderies, melangeurs,
//   fabricants, extracteurs d'eau)
'use strict';
const fs = require('fs');
const db = require('./usine-db').open();

const argv = process.argv.slice(2);
const [x0, y0, x1, y1] = argv[0].split(',').map((v) => Number(v) * 100);
const out = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
const actorOf = (c) => c.split('.').slice(0, -1).join('.');
const short = (p) => String(p).split('.').pop();

const piece = new Map(db.prepare('select path, classe, x, y, z, etiquettes from piece where retire_t is null').all().map((r) => [r.path, r]));
const dans = (r) => r && r.x >= Math.min(x0, x1) && r.x <= Math.max(x0, x1) && r.y >= Math.min(y0, y1) && r.y <= Math.max(y0, y1);
const etiquetee = (r) => r && r.etiquettes && r.etiquettes !== '[]';
const DEHORS = /Railroad|Train|Station|Platform|Locomotive|Freight|StorageContainer|PowerPole|PowerTower/;
const exterieur = (r) => !r || !dans(r) || etiquetee(r) || DEHORS.test(r.classe);
const MACHINE = /OilRefinery|Constructor|Assembler|Foundry|Blender|Manufacturer|Smelter|WaterPump|ResourceSink/;

// voisins par les raccords de convoyeur et de tuyau, dans les deux sens
const voisins = new Map();
const lien = (a, b, nom) => { if (!voisins.has(a)) voisins.set(a, []); voisins.get(a).push({ b, nom }); };
for (const r of db.prepare("select piece, nom, vers from raccord where vers is not null and genre in ('convoyeur', 'tuyau')").all()) {
  const b = actorOf(r.vers);
  lien(r.piece, b, r.nom); lien(b, r.piece, r.vers.split('.').pop());
}

const graines = [...piece.values()].filter((r) => dans(r) && !etiquetee(r) && MACHINE.test(r.classe)).map((r) => r.path);
const complexe = new Set(graines), file = [...graines], coupures = [];
while (file.length) {
  const p = file.shift();
  for (const { b, nom } of voisins.get(p) || []) {
    if (complexe.has(b)) continue;
    const r = piece.get(b);
    if (exterieur(r)) { coupures.push({ dedans: p, nom, dehors: b, classe: r ? r.classe : '?', etiquettes: r ? r.etiquettes : null, ou: r ? [Math.round(r.x / 100), Math.round(r.y / 100), Math.round(r.z / 100)] : null }); continue; }
    complexe.add(b); file.push(b);
  }
}
const parClasse = {};
for (const p of complexe) { const c = (piece.get(p) || { classe: '?' }).classe.replace(/^Build_|_C$/g, ''); parClasse[c] = (parClasse[c] || 0) + 1; }
console.log(graines.length, 'machines-graines ;', complexe.size, 'pieces du complexe par les raccords :', JSON.stringify(parClasse));
console.log(coupures.length, 'raccords vers l\'exterieur (entrees et sorties a couper) :');
for (const c of coupures) {
  const d = piece.get(c.dedans);
  console.log('  ', short(c.dedans).padEnd(42), '(' + [Math.round(d.x / 100), Math.round(d.y / 100), Math.round(d.z / 100)].join(' ; ') + ')', '->', short(c.dehors), c.ou ? '(' + c.ou.join(' ; ') + ')' : '', c.etiquettes && c.etiquettes !== '[]' ? c.etiquettes.match(/plan:[^"]+/)?.[0] || c.etiquettes : '');
}
if (out) fs.writeFileSync(out, JSON.stringify({ complexe: [...complexe], coupures }, null, 1));
