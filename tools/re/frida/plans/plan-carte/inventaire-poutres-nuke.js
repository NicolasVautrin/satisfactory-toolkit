// (1) Plan : livraison des poutres moulees au nucleaire (utilisateur, 18/11/2026 : « il faut supprimer l'atelier de poutres
// au nuke et les importer ») : 227/min (plan : barres de plutonium) depuis le pole de poutres de la passe 2, ajoutee aux
// trains de passe2.json (une liaison, un quai : pile 200, plafond 2 053/min).
// (2) Jeu : inventaire de demolition de l'atelier (5 fonderies de poutres moulees, N215 O153) et du transport qui ne sert
// qu'elles (arrivees d'acier et de beton qui ne livrent qu'a elles, sorties qui ne viennent que d'elles) -> bulle-poutres.json
'use strict';
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const S = __dirname.replace(/\\/g, '/') + '/';
const P = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/';
const p2 = JSON.parse(fs.readFileSync(S + 'passe2.json', 'utf8'));
p2.trains = p2.trains.filter((t) => t.item !== 'poutres moulees (nucleaire)');
const pm = p2.modules.filter((m) => m.produit === 'poutres moulees').sort((a, b) => b.prod - a.prod)[0];
// sites du nucleaire : passe-nuke.json (19/11/2026, 7 modules places par passe-modules.js, livraison au prorata des modules) ;
// sans ce fichier, la gare N211 O143 du nucleaire actuel
const SITES_NK = fs.existsSync(S + 'passe-nuke.json') ? JSON.parse(fs.readFileSync(S + 'passe-nuke.json', 'utf8')).sites.map((s) => ({ x: s.x, y: s.y, part: s.part })) : [{ x: -142200, y: -211500, part: 1 }];
for (const s of SITES_NK) {
  const q = 227 * s.part;
  p2.trains.push({ item: 'poutres moulees (nucleaire)', de: { x: pm.x, y: pm.y }, vers: { x: s.x, y: s.y }, q, quais: 1 });
  const r = require(S + 'gares.js').ajoute(S, pm, s, 1, 'poutres moulees (nucleaire)', q); console.log('paire de gares vers le nucleaire', Math.round(s.x / 100), Math.round(s.y / 100), ':', r.meme ? 'meme pole de gare (convoyeur)' : r.gares + ' gare(s), ' + r.quais + ' quai(s) pris');
}
fs.writeFileSync(S + 'passe2.json', JSON.stringify(p2));
console.log('livraison au nucleaire ajoutee : 227 poutres moulees/min depuis', Math.round(pm.x / 100), Math.round(pm.y / 100), '(', pm.prod, '/min produites )');
const db = new DatabaseSync(P + 'cache/usine.sqlite', { readOnly: true });
const pieceOf = (c) => (c ? c.replace(/\.[^.:]+$/, '') : null);
const pieces = new Map(); for (const r of db.prepare('select path, classe, x, y, z, recette from piece where retire_t is null').all()) pieces.set(r.path, r);
const TR = /ConveyorBelt|ConveyorLift|ConveyorAttachment|StorageContainer|ConveyorMonitor/;
const aval = new Map(), amont = new Map(); const add = (m, a, b) => { if (!m.has(a)) m.set(a, new Set()); m.get(a).add(b); };
for (const r of db.prepare("select piece, sens, vers from raccord where vers is not null and genre = 'convoyeur'").all()) { const a = r.piece, b = pieceOf(r.vers); if (!pieces.has(a) || !pieces.has(b)) continue; if (r.sens === 'sortie') { add(aval, a, b); add(amont, b, a); } else if (r.sens === 'entree') { add(aval, b, a); add(amont, a, b); } }
const part = new Set([...pieces.values()].filter((p) => p.recette && /SteelBeam_Molded/.test(p.recette)).map((p) => p.path));
// atelier demonte le 18/11/2026 (446 pieces, bulle-poutres-go.json) : ne pas ecraser l'inventaire par une liste vide
if (!part.size) { console.log('atelier de poutres deja demonte : inventaire inchange'); process.exit(0); }
const feuilles = (src, g) => { const out = new Set(); const vu = new Set([src]); const f = [src]; while (f.length) { const n = f.shift(); for (const k of g.get(n) || []) { if (vu.has(k)) continue; vu.add(k); if (TR.test(pieces.get(k).classe)) { f.push(k); continue; } out.add(k); } } return out; };
const tous = (s) => s.size > 0 && [...s].every((k) => part.has(k));
const tr = [...pieces.values()].filter((p) => TR.test(p.classe) && Math.hypot(p.x + 100000, p.y + 200000) < 200000 && (tous(feuilles(p.path, aval)) || tous(feuilles(p.path, amont))));
const actors = [...tr, ...[...part].map((k) => pieces.get(k))].map((p) => ({ path: p.path, class: p.classe, location: { x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z) } }));
fs.writeFileSync(P + 'bulle-poutres.json', JSON.stringify({ center: null, radius: null, date: new Date().toISOString(), source: 'atelier de poutres moulees du nucleaire', actors, lightweight: [] }, null, 1));
const c = {}; for (const a of actors) { const k = a.class.replace(/^Build_|_C$/g, '').replace(/Mk\d+$/, ''); c[k] = (c[k] || 0) + 1; }
console.log('inventaire :', actors.length, 'pieces |', Object.entries(c).map(([k, n]) => n + ' ' + k).join(', '));
