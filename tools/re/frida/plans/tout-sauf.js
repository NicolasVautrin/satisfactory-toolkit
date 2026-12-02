// Inventaire « tout sauf » (utilisateur, 22/11/2026 : « on peut tout supprimer les anciens complexes nuke et fuel au nord »,
// « on va supprimer les trains et tout le reseau ferre aussi », « le mieux c'est peut etre tout - (les elements des 2
// nouvelles tours) ») : lu dans la base (cache/usine.sqlite), sans toucher au jeu. Ce qu'on GARDE :
//   - les pieces etiquetees module:carburant-ne / module:carburant-tour et celles des fichiers d'etat des deux tours et de
//     leurs intrants (ETATS), puis tout ce qui leur est raccorde par convoyeur ou tuyau (moities de tuyaux coupes par une
//     pompe, poteaux des lignes) ; une machine non etiquetee atteinte ainsi est signalee ;
//   - les pieces speciales (tours radar, ascenseur spatial, MAM) ;
//   - tout le reseau electrique (utilisateur, 22/11/2026 : « on supprime pas l'elec et les tours radar ») : poteaux,
//     pylones, cables, interrupteurs ; les generateurs des anciens complexes partent avec eux ;
//   - --elagage : au lieu de tout le reseau electrique, seulement l'ancien reseau qui relie encore des pieces gardees
//     (graphe des cables, machines non gardees retirees, poteaux non gardes elagues tant qu'ils sont en bout de branche,
//     composantes sans piece gardee retirees).
// Tout le reste part (rails, gares, quais, signaux compris) ; les pieces legeres (fondations, murs...) partent toutes sauf
// celles a moins de --marge m d'une piece gardee (signalees). Ecrit inventaire-tout-sauf.json : { actors: [{ path, class }],
// legers: [{ classe, idx, x, y, z }], garde: [...] } (entree de demolition-mesuree.js) et un bilan.
//   node tout-sauf.js [--marge 20] [--elagage]
'use strict';
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const D = __dirname;
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const MARGE = Number(arg('marge', 20)) * 100;
const db = new DatabaseSync(path.join(D, 'cache', 'usine.sqlite'), { readOnly: true });
const ETATS = ['fusee-ne-state.json', 'fusee-ne-intrants-state.json', 'fusee-tour-state.json', 'fusee-intrants-state.json', 'foreuses-fusee-ne-state.json',
  'foreuses-tour-fusee-state.json', 'pile-fusee-sud-state.json', 'fusee-charbon-sol-state.json', 'fusee-soufre-sol-state.json'];
const SPECIAL = /RadarTower|SpaceElevator|Mam_C|TradingPost|HubTerminal|WorkBench/;
const POTEAU = /PowerPole|PowerTower|PowerSwitch|CircuitSwitch/;
const ELEC = /PowerPole|PowerTower|PowerSwitch|CircuitSwitch|PowerLine|PowerStorage/, ELAGAGE = process.argv.includes('--elagage');
const TRANSPORT = /ConveyorBelt|ConveyorLift|ConveyorAttachment|Pipeline|PipeSupport|ConveyorPole|Valve|ConveyorMonitor/;
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const acteur = (c) => (c ? c.slice(0, c.lastIndexOf('.')) : null);

const pieces = db.prepare('select path, classe, x, y, z, etiquettes from piece where retire_t is null').all();
const P = new Map(pieces.map((p) => [p.path, p]));
const garde = new Set(), motif = new Map();
const prend = (p, m) => { if (P.has(p) && !garde.has(p)) { garde.add(p); motif.set(p, m); return true; } return false; };
for (const p of pieces) {
  if (/module:carburant-(ne|tour)/.test(p.etiquettes || '')) prend(p.path, 'etiquette');
  if (SPECIAL.test(p.classe)) prend(p.path, 'special');
  if (!ELAGAGE && ELEC.test(p.classe)) prend(p.path, 'electricite');
}
for (const f of ETATS) {
  const fp = path.join(D, f);
  if (!fs.existsSync(fp)) { console.log('etat absent :', f); continue; }
  const walk = (o) => { if (typeof o === 'string' && /PersistentLevel\./.test(o)) prend(o, 'etat ' + f); else if (o && typeof o === 'object') Object.values(o).forEach(walk); };
  walk(JSON.parse(fs.readFileSync(fp, 'utf8')));
}
// raccords convoyeur / tuyau : fermeture
const voisins = new Map();
for (const r of db.prepare("select piece, vers from raccord where genre in ('convoyeur', 'tuyau') and vers is not null").all()) {
  const a = r.piece, b = acteur(r.vers);
  if (!P.has(a) || !P.has(b)) continue;
  (voisins.get(a) || voisins.set(a, new Set()).get(a)).add(b);
  (voisins.get(b) || voisins.set(b, new Set()).get(b)).add(a);
}
const machinesAtteintes = [];
const file = [...garde];
while (file.length) {
  const a = file.pop();
  for (const b of voisins.get(a) || []) {
    if (garde.has(b)) continue;
    const cls = P.get(b).classe;
    if (!TRANSPORT.test(cls)) machinesAtteintes.push({ de: a, b, cls });
    prend(b, 'raccord');
    file.push(b);
  }
}
// electricite : graphe des cables
const cables = db.prepare('select de, vers, piece from cable').all().map((c) => ({ a: acteur(c.de), b: acteur(c.vers), w: c.piece }))
  .filter((c) => P.has(c.a) && P.has(c.b));
const adj = new Map();
const lie = (a, b, w) => (adj.get(a) || adj.set(a, new Map()).get(a)).set(b, w);
for (const c of cables) { lie(c.a, c.b, c.w); lie(c.b, c.a, c.w); }
const vivant = new Set([...adj.keys()].filter((n) => garde.has(n) || POTEAU.test(P.get(n).classe)));
const deg = (n) => [...adj.get(n).keys()].filter((m) => vivant.has(m)).length;
let change = true;
while (change) {
  change = false;
  for (const n of [...vivant]) if (!garde.has(n) && deg(n) <= 1) { vivant.delete(n); change = true; }
}
// composantes restantes : gardees seulement si elles contiennent une piece gardee
const vu = new Set(), dorsale = new Set();
for (const n of vivant) {
  if (vu.has(n)) continue;
  const comp = [], q = [n]; vu.add(n);
  while (q.length) { const x = q.pop(); comp.push(x); for (const m of adj.get(x).keys()) if (vivant.has(m) && !vu.has(m)) { vu.add(m); q.push(m); } }
  if (comp.some((x) => garde.has(x))) for (const x of comp) if (!garde.has(x)) dorsale.add(x);
}
for (const x of dorsale) prend(x, 'dorsale electrique');
for (const c of cables) if (garde.has(c.a) && garde.has(c.b) && P.has(c.w)) prend(c.w, 'cable entre pieces gardees');
// inventaire
const actors = pieces.filter((p) => !garde.has(p.path)).map((p) => ({ path: p.path, class: p.classe }));
const gardes = pieces.filter((p) => garde.has(p.path));
const legers = db.prepare('select classe, idx, x, y, z from leger').all();
// pieces legeres gardees : pres des pieces gardees hors reseau electrique (un poteau garde peut rester sans sa fondation)
const appuis = gardes.filter((g) => !ELEC.test(g.classe));
const pres = legers.filter((l) => appuis.some((g) => Math.abs(g.x - l.x) < MARGE && Math.abs(g.y - l.y) < MARGE && Math.abs(g.z - l.z) < MARGE));
const presK = new Set(pres.map((l) => l.classe + '#' + l.idx));
fs.writeFileSync(path.join(D, 'inventaire-tout-sauf.json'), JSON.stringify({
  date: new Date().toISOString(), actors, legers: legers.filter((l) => !presK.has(l.classe + '#' + l.idx)), legersGardes: pres,
  garde: gardes.map((p) => ({ path: p.path, class: p.classe, motif: motif.get(p.path) })),
}) + '\n');
// bilan
const par = (L, f) => { const o = {}; for (const x of L) { const k = f(x); o[k] = (o[k] || 0) + 1; } return Object.entries(o).sort((a, b) => b[1] - a[1]); };
console.log('pieces en place', pieces.length, '| gardees', gardes.length, '| a demolir', actors.length, '| pieces legeres a demolir', legers.length - pres.length, '(gardees, a moins de ' + MARGE / 100 + ' m d\'une piece gardee :', pres.length + ')');
console.log('gardees par motif :', par(gardes, (p) => motif.get(p.path).replace(/^etat .*/, 'etat')).map(([k, n]) => k + ' ' + n).join(', '));
console.log('dorsale electrique ancienne gardee :', dorsale.size, 'poteaux', par([...dorsale].map((x) => P.get(x)), (p) => card(Math.round(p.x / 50000) * 50000, Math.round(p.y / 50000) * 50000)).slice(0, 12).map(([k, n]) => k + ' ' + n).join(', '));
console.log('machines non etiquetees atteintes par raccord :', machinesAtteintes.length, machinesAtteintes.slice(0, 15).map((m) => m.cls.replace(/^Build_|_C$/g, '') + ' ' + card(P.get(m.b).x, P.get(m.b).y)).join(' | '));
console.log('a demolir par classe :', par(actors, (a) => a.class.replace(/^Build_|_C$/g, '')).map(([k, n]) => k + ' ' + n).join(', '));
console.log('speciales gardees :', gardes.filter((p) => SPECIAL.test(p.classe)).map((p) => p.classe.replace(/^Build_|_C$/g, '') + ' ' + card(p.x, p.y)).join(', '));
