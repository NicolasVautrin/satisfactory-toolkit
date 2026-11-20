// Fabriques d'un site nucleaire du plan (utilisateur, 19/11/2026 : « les raffineries de cat et de cuivre et les assembleuses
// de quickwire vont jamais etre modelisees ») : le module nucleaire de passe-modules.js englobe ses fabriques communes ;
// ce releve les rend visibles. Besoins d'un module = zone des modules du nucleaire actuel au regime nominal / 7 ; chaque
// produit intermediaire est fait avec la recette qu'utilise aujourd'hui le nucleaire (zones prerequis, silice / beton,
// acides), remontee jusqu'aux matieres premieres ; machines a 100 %.
//   node fabriques-nuke.js [passe-nuke.json]
'use strict';
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const S = __dirname.replace(/\\/g, '/') + '/';
const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const GD = require('C:/Users/nicolasv/satisfactory-toolkit/data/gameData.json');
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const nom = (n) => (GD.items[n] && GD.items[n].name) || String(n).replace(/^Desc_|_C$/g, '');
const BAT = { Desc_OilRefinery_C: 'raffineries', Desc_AssemblerMk1_C: 'assembleuses', Desc_ManufacturerMk1_C: 'faconneuses', Desc_Blender_C: 'melangeurs', Desc_ConstructorMk1_C: 'constructeurs', Desc_SmelterMk1_C: 'fonderies', Desc_FoundryMk1_C: 'fonderies avancees', Desc_HadronCollider_C: 'accelerateurs' };
const zone = (p) => { const x = p.x / 100, y = p.y / 100;
  if (x > -1300 && x < -780 && y > -3360 && y < -2420) return 'M';
  if ((x > -1560 && x < -780 && y > -2400 && y < -2120) || (x > -1000 && x < -700 && y > -1560 && y < -1440) || (x > -1050 && x < -800 && y > -2350 && y < -2280) || (x > 3000 && x < 3300 && y > -3000 && y < -2780) || (x > -1700 && x < -1250 && y > 1100 && y < 1750) || (x > -2550 && x < -2150 && y > -2050 && y < -1850)) return 'C';
  return null; };
// recettes du nucleaire actuel : modules (M) et fabriques communes (C)
const recM = new Map(), recC = new Map();
for (const p of db.prepare('select x, y, recette from piece where retire_t is null and recette is not null').all()) { const z = zone(p); if (!z) continue; const k = String(p.recette).split('.').pop(); const r = GD.recipes[k]; if (!r) continue; const m = z === 'M' ? recM : recC; m.set(k, (m.get(k) || 0) + 1); }
// besoins d'un module : intrants nets de la zone M au regime nominal, / 7
const net = {}; for (const [k, n] of recM) { const r = GD.recipes[k], f = 60 / r.time * n / 7; for (const i of r.ingredients) net[i.item] = (net[i.item] || 0) - i.amount * f; for (const i of r.products) net[i.item] = (net[i.item] || 0) + i.amount * f; }
// fabrication de chaque intermediaire par la recette commune qui le produit
const parProduit = new Map(); for (const [k] of recC) for (const p of GD.recipes[k].products) if (!parProduit.has(p.item)) parProduit.set(p.item, k);
const LIVRES = /GoldIngot|ElectromagneticControlRod|CrystalOscillator|Rotor|AluminumPlateReinforced|SteelPlate|NuclearWaste|NonFissibleUranium/; // livres par le plan ou internes
const machines = {}, brut = {};
const fabrique = (item, q) => {
  const k = parProduit.get(item);
  if (!k || LIVRES.test(item)) { brut[item] = (brut[item] || 0) + q; return; }
  const r = GD.recipes[k]; const prod = r.products.find((p) => p.item === item).amount * 60 / r.time; const n = q / prod;
  const bk = nom(r.products[0].item) + ' (' + (r.name || k) + ')';
  machines[bk] = { n: (machines[bk] ? machines[bk].n : 0) + n, bat: BAT[r.producedIn && r.producedIn[0]] || r.producedIn };
  for (const i of r.ingredients) fabrique(i.item, i.amount * 60 / r.time * n);
};
for (const [item, v] of Object.entries(net)) if (v < -0.01) fabrique(item, -v);
const rad = [...recM].map(([k, n]) => ({ k: GD.recipes[k].name || k, n: n / 7, bat: BAT[GD.recipes[k].producedIn[0]] }));
console.log('== un module nucleaire (moitie d\'un module actuel), machines a 100 %');
console.log('  radioactif :', rad.map((r) => (Math.round(r.n * 10) / 10) + ' ' + r.bat + ' ' + r.k).join(', '), '+ ~14,6 centrales a 250 %');
console.log('  fabriques communes :'); for (const [k, m] of Object.entries(machines)) console.log('    ', (Math.round(m.n * 10) / 10 + '').padStart(5), m.bat, k);
console.log('  matieres premieres et livraisons :', Object.entries(brut).map(([k, v]) => nom(k) + ' ' + Math.round(v)).join(', '));
const f = process.argv[2] || 'passe-nuke.json';
if (fs.existsSync(S + f)) {
  console.log('== par site (' + f + ')');
  for (const s of JSON.parse(fs.readFileSync(S + f, 'utf8')).sites) console.log('  ', card(s.x, s.y), s.modules, 'module(s) :', Object.entries(machines).map(([k, m]) => Math.ceil(m.n * s.modules - 1e-6) + ' ' + m.bat + ' ' + k.replace(/ \(.*\)$/, '')).join(', '));
}
