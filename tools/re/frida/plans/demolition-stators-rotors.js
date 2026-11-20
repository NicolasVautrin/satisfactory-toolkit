// Demolition du complexe stators / rotors de N266 E126 (utilisateur, 16/11/2026 : « il faut commencer par demonter tout
// l'existant », « procede par reseau, couper les entrees et sorties et apres tu look les reseaux isoles », « supprime le
// trieur aussi il est pas standard, on le refera » ; « ce soufre alimente le nuke et on l'a arrete »). Le complexe est
// refait en bandes de raffineries de fer sur 8 etages (essai-8-etages.js).
// Selection par les raccords enregistres dans la base de l'usine (convoyeurs et tuyaux ; le reseau electrique reste) :
//  - graines : machines sans etiquette de la boite aux recettes des stators et des rotors (lingots de fer et de cuivre
//    purs, toles vapeur, stators, rotors, vis, tuyaux d'acier, fil), extracteurs d'eau sans etiquette, trieur du q2 de h0
//    d'E102 (repartiteurs intelligents de x 980 .. 1 010) et son broyeur ;
//  - parcours : pieces sans etiquette de la boite (hors ferroviaire, electricite, conteneurs), et pieces des chantiers
//    du complexe (ETIQUETTES_DU_COMPLEXE) ; arret aux tampons des quais, aux gares et aux autres chantiers (circuits et
//    leur couloir, soufre, ...) : ce sont les entrees et sorties coupees ;
//  - en plus : poteaux de la pile du minerai des stators (portent les convoyeurs, sans raccord), les deux conteneurs de
//    stock du trieur, la tranche d'essai a 8 etages (essai-8-etages-state.json et les troncons nes de ses pompes).
// Ecrit un inventaire au format de bulle.js : node bulle.js surligner <fichier>, puis node bulle.js demolir <fichier>
// (reseau d'abord, voir client.js), puis menage.js sur la zone.
// usage : node demolition-stators-rotors.js [--out bulle-stators-rotors.json]
'use strict';
const fs = require('fs');
const path = require('path');
const db = require('./usine-db').open();

const argv = process.argv.slice(2);
const OUT = path.resolve(__dirname, argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'bulle-stators-rotors.json');
const BOITE = { x0: 77000, x1: 125000, y0: -296000, y1: -260000 };
const P = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const ETIQUETTES_DU_COMPLEXE = /plan:compacte-e126|plan:fer-appoint-e102|plan:fer-raffineries-est|pile:e126-minerai|plan:degage-h5|plan:fusionneur-prioritaire/;
const RECETTES = /PureIronIngot|PureCopperIngot|SteamedCopperSheet|Recipe_Stator|CopperRotor|Alternate_Screw|SteelPipe_Iron|Alternate_Wire_1/;
const STOCK_TRIEUR = [P + 'Build_StorageContainerMk2_C_2143880622', P + 'Build_StorageContainerMk2_C_2143880605'];
const actorOf = (c) => c.split('.').slice(0, -1).join('.');
const short = (p) => String(p).split('.').pop();

const piece = new Map(db.prepare('select path, classe, x, y, z, recette, etiquettes from piece where retire_t is null').all().map((r) => [r.path, r]));
const dans = (r) => r && r.x >= BOITE.x0 && r.x <= BOITE.x1 && r.y >= BOITE.y0 && r.y <= BOITE.y1;
const sansEtiquette = (r) => !r.etiquettes || r.etiquettes === '[]';
const HORS = /Railroad|Train|Station|Platform|Locomotive|Freight|PowerPole|PowerTower|PowerLine|RadarTower|StorageContainer/;
const membre = (r) => r && ((dans(r) && sansEtiquette(r) && !HORS.test(r.classe)) || (!sansEtiquette(r) && ETIQUETTES_DU_COMPLEXE.test(r.etiquettes)) || STOCK_TRIEUR.includes(r.path));

const voisins = new Map();
const lien = (a, b) => { if (!voisins.has(a)) voisins.set(a, []); voisins.get(a).push(b); };
for (const r of db.prepare("select piece, vers from raccord where vers is not null and genre in ('convoyeur', 'tuyau')").all()) { lien(r.piece, actorOf(r.vers)); lien(actorOf(r.vers), r.piece); }

const graines = [...piece.values()].filter((r) => dans(r) && sansEtiquette(r) && (
  (/OilRefinery|Constructor|Assembler/.test(r.classe) && RECETTES.test(String(r.recette)))
  || /WaterPump/.test(r.classe) || /ResourceSink/.test(r.classe)
  || (/SplitterSmart/.test(r.classe) && r.x >= 98000 && r.x <= 101000 && r.y >= -272000 && r.y <= -270000)));
const complexe = new Set(graines.map((r) => r.path)), file = [...complexe], coupures = new Map();
while (file.length) {
  const p = file.shift();
  for (const b of voisins.get(p) || []) {
    if (complexe.has(b)) continue;
    const r = piece.get(b);
    if (membre(r)) { complexe.add(b); file.push(b); continue; }
    const k = b;
    if (!coupures.has(k)) coupures.set(k, { dehors: b, classe: r ? r.classe : 'absente de la base', etiquettes: r && !sansEtiquette(r) ? r.etiquettes : '', ou: r ? [r.x, r.y, r.z].map((v) => Math.round(v / 100)) : null, depuis: [] });
    coupures.get(k).depuis.push(p);
  }
}
// poteaux de la pile du minerai (portent les convoyeurs sans raccord)
for (const r of piece.values()) if (!sansEtiquette(r) && /pile:e126-minerai/.test(r.etiquettes)) complexe.add(r.path);
for (const p of STOCK_TRIEUR) if (piece.has(p)) complexe.add(p);
// tranche d'essai a 8 etages
const essai = [];
try {
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, 'essai-8-etages-state.json'), 'utf8'));
  essai.push(...Object.values(s.actors), ...Object.values(s.links));
  for (const p of essai) complexe.add(p);
} catch (e) { /* pas d'essai */ }

const actors = [...complexe].map((p) => { const r = piece.get(p); return { path: p, class: r ? r.classe : short(p).replace(/_\d+$/, ''), location: r ? { x: r.x, y: r.y, z: r.z } : null }; });
fs.writeFileSync(OUT, JSON.stringify({ origine: 'demolition-stators-rotors.js', date: new Date().toISOString(), actors, lightweight: [] }, null, 1));

const parClasse = {};
for (const a of actors) { const c = String(a.class).replace(/^Build_|_C$/g, ''); parClasse[c] = (parClasse[c] || 0) + 1; }
console.log(actors.length, 'pieces a demolir (dont', graines.length, 'graines,', essai.length, 'de l\'essai a 8 etages) :');
console.log(' ', Object.entries(parClasse).sort((a, b) => b[1] - a[1]).map(([c, n]) => n + ' ' + c).join(', '));
console.log(coupures.size, 'pieces exterieures touchees (entrees et sorties coupees) :');
const parType = {};
for (const c of coupures.values()) { const k = c.classe.replace(/^Build_|_C$/g, '') + (c.etiquettes ? ' ' + (c.etiquettes.match(/plan:[^"]+|"[^"]+/) || [''])[0] : ''); (parType[k] = parType[k] || []).push(c); }
for (const [k, list] of Object.entries(parType)) console.log('  ', String(list.length).padStart(3), k.padEnd(60), list.slice(0, 4).map((c) => c.ou ? '(' + c.ou.join(' ; ') + ')' : short(c.dehors)).join(' '));
console.log('inventaire :', OUT);
