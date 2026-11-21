// Flux en train d'un plan note par le juge -> registre des gares lu par tournees.js (utilisateur, 21/11/2026 : « ok y'a moyen
// de rationaliser les voies ferrees ? ») : la carte du juge trace un trait par paire de zones de gare ; les tournees (4 poles
// au plus) puis le reseau physique commun (reseau-voie.js, une double voie) se calculent a partir de ce registre.
// Lit juge-<nom>-carte.json (flux entre zones : trains) et le fichier de donnees du plan (plafond des quais, fluides) ; ecrit
// gares-plan-<R>.json au format de tournees.js : une paire par (zone d'origine, zone de destination), un objet par flux,
// quais = debit / plafond du quai (au-dessus), fluide marque (un wagon de fluide ne porte qu'un fluide).
//   node juge-tournees.js <nom> [--donnees une-passe.json] [--R <nom>]
//   puis : node tournees.js <R> --scen d --cpsat 600 ; node reseau-voie.js <R> ; node juge-carte.js <nom>
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const NOM = process.argv[2];
if (!NOM || NOM.startsWith('--')) { console.error('usage : node juge-tournees.js <nom> [--donnees une-passe.json] [--R <nom>]'); process.exit(1); }
const R = arg('R', NOM);
const C = JSON.parse(fs.readFileSync(S + 'juge-' + NOM + '-carte.json', 'utf8'));
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe.json'), 'utf8'));
const FL = new Set(D.fluides), Q = D.quais;
// noms des objets (tournees.js lit les piles par nom ; un nom inconnu compte 100 objets par pile)
const RES = { Iron: 'minerai de fer', Copper: 'minerai de cuivre', Stone: 'calcaire', Coal: 'charbon', Oil: 'petrole', Gold: 'minerai de caterium', RawQuartz: 'quartz brut', Bauxite: 'bauxite', Sulfur: 'soufre', SAM: 'SAM', Uranium: 'uranium', Nitrogen: 'azote' };
// noms des produits : celui du type qui le sort, sauf les objets que plusieurs types sortent ou qu'aucun ne sort en principal
const NOMS = { cao: 'caoutchouc', plas: 'plastique', coke: 'coke de petrole', cc: 'charbon compacte', bu: 'barres d\'uranium', dn: 'dechets nucleaires', bpu: 'barres de plutonium' };
for (const t of Object.values(D.types)) if (!NOMS[t.sortie]) NOMS[t.sortie] = t.nom;
const nom = (i) => RES[i] || NOMS[i] || i;
const zone = new Map(C.zones.map((z) => [z.z, z]));
const paires = new Map();
for (const t of C.trains) {
  if (!(t.q > 0.01)) continue;
  const k = t.a + '>' + t.b;
  if (!paires.has(k)) { const a = zone.get(t.a), b = zone.get(t.b); paires.set(k, { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, za: t.a, zb: t.b, items: [] }); }
  paires.get(k).items.push({ item: nom(t.i), id: t.i, q: Math.round(t.q * 100) / 100, quais: Math.ceil(t.q / Q[t.i] - 1e-9), ...(FL.has(t.i) ? { fluide: true } : {}) });
}
// gares de reference d'une paire (affichage de tournees.js) : wagons du juge entre ces deux zones / 4
const wag = {}; for (const w of C.wagons) wag[w.a + '>' + w.b] = (wag[w.a + '>' + w.b] || 0) + w.n;
const out = [...paires.entries()].map(([k, p]) => ({ ...p, quais: p.items.reduce((s, i) => s + i.quais, 0), gares: Math.ceil((wag[k] || 1) / 4) }));
fs.writeFileSync(S + 'gares-plan-' + R + '.json', JSON.stringify({ source: 'juge-' + NOM + '-carte.json', paires: out }));
const q = C.trains.reduce((s, t) => s + t.q, 0);
console.log('plan', NOM, ':', out.length, 'paires de zones,', C.trains.length, 'flux,', Math.round(q), 'objets/min en train dont', Math.round(C.trains.filter((t) => FL.has(t.i)).reduce((s, t) => s + t.q, 0)), 'm3/min de fluides | juge :', C.bilan.wagons, 'wagons,', C.bilan.gares, 'gares');
console.log('ecrit gares-plan-' + R + '.json -> node tournees.js ' + R + ' --scen d --cpsat 600');
