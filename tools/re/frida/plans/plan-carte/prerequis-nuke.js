// Usine des prerequis du nucleaire : machines a recette par zone (fabriques communes autour de N211 / N150, sites d'acide,
// modules radioactifs), ce que chaque zone produit, et poids du nucleaire dans l'electricite (centrales par classe)
'use strict';
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const short = (p) => String(p).split('.').pop().replace(/^Recipe_(Alternate_)?|_C$/g, '');
const rows = db.prepare('select path, classe, x, y, z, recette, cadence, etiquettes from piece where retire_t is null').all();
const zone = (p) => {
  const x = p.x / 100, y = p.y / 100;
  if (x > -1560 && x < -780 && y > -2400 && y < -2120) return 'A prerequis N211 (O96 / O119 / O143)';
  if (x > -1000 && x < -700 && y > -1560 && y < -1440) return 'B silice / beton (N150)';
  if (x > -1050 && x < -800 && y > -2350 && y < -2280) return 'C acide sulfurique';
  if (x > 3000 && x < 3300 && y > -3000 && y < -2780) return 'D acide nitrique E331';
  if (x > -1700 && x < -1250 && y > 1100 && y < 1750) return 'E acide nitrique g6';
  if (x > -2550 && x < -2150 && y > -2050 && y < -1850) return 'F acide nitrique ouest';
  if (x > -1300 && x < -780 && y > -3360 && y < -2420) return 'M modules nucleaires';
  if (x > -800 && x < -370 && y > -3050 && y < -2440) return 'P aluminium / dissipateurs / plutonium';
  if (x > -400 && x < 40 && y > -2800 && y < -2720) return 'P2 cuivre de l\'alu';
  if (x > 540 && x < 760 && y > -3500 && y < -2720) return 'Z carburant';
  return null;
};
const z = {};
for (const p of rows) {
  if (!p.recette) continue; const k = zone(p); if (!k) continue;
  const g = z[k] || (z[k] = { n: 0, rec: {} }); g.n++; const r = short(p.recette); g.rec[r] = (g.rec[r] || 0) + 1;
}
for (const [k, g] of Object.entries(z).sort()) console.log(k.padEnd(42), String(g.n).padStart(4), '|', Object.entries(g.rec).sort((a, b) => b[1] - a[1]).map(([r, n]) => n + ' ' + r).join(', '));
// toutes les pieces (reseau compris) par zone, pour l'ampleur d'un demontage
const t = {}; for (const p of rows) { const k = zone(p); if (k) t[k] = (t[k] || 0) + 1; }
console.log('pieces par zone (machines + reseau) :', JSON.stringify(t));
console.log('== centrales');
const gen = {}; for (const p of rows) if (/Generator/.test(p.classe)) { const k = p.classe.replace(/^Build_|_C$/g, '') + ' @' + (zone(p) || 'ailleurs'); const g = gen[k] || (gen[k] = { n: 0, c: 0 }); g.n++; g.c += p.cadence || 1; }
for (const [k, g] of Object.entries(gen)) console.log('  ', String(g.n).padStart(4), k, '| cadence moyenne', Math.round(100 * g.c / g.n) + ' %');
