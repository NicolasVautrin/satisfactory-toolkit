// Bilan d'un module nucleaire (utilisateur, 19/11/2026 : « est-ce qu'on pourrait faire la meme chose avec les 3.5 modules
// du nuke, et dans ce cas on libere vraiment toutes les ressources ») : machines des zones du nucleaire (prerequis-nuke.js)
// x recette (gameData.json) x cadence -> flux nets par zone et pour l'ensemble ; foreuses d'uranium et distance aux modules.
'use strict';
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const GD = require('C:/Users/nicolasv/satisfactory-toolkit/data/gameData.json');
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const zone = (p) => {
  const x = p.x / 100, y = p.y / 100;
  if (x > -1560 && x < -780 && y > -2400 && y < -2120) return 'A prerequis N211';
  if (x > -1000 && x < -700 && y > -1560 && y < -1440) return 'B silice/beton N150';
  if (x > -1050 && x < -800 && y > -2350 && y < -2280) return 'C acide sulfurique';
  if (x > 3000 && x < 3300 && y > -3000 && y < -2780) return 'D nitrique E331';
  if (x > -1700 && x < -1250 && y > 1100 && y < 1750) return 'E nitrique g6';
  if (x > -2550 && x < -2150 && y > -2050 && y < -1850) return 'F nitrique ouest';
  if (x > -1300 && x < -780 && y > -3360 && y < -2420) return 'M modules';
  return null;
};
const recettes = GD.recipes || GD.Recipes || {};
const recOf = (path) => { const k = String(path).split('.').pop(); return recettes[k] || Object.values(recettes).find((r) => r.className === k || r.slug === k); };
console.log('recettes dans gameData :', Object.keys(recettes).length, Object.keys(recettes)[0]);
const net = {}, parZone = {}; let manquantes = new Set();
for (const p of db.prepare('select classe, x, y, recette, cadence from piece where retire_t is null and recette is not null').all()) {
  const z = zone(p); if (!z) continue; const r = recOf(p.recette); if (!r) { manquantes.add(String(p.recette).split('.').pop()); continue; }
  const t = (r.time || r.duration || 1); const c = process.argv.includes('--nominal') ? 1 : (p.cadence ?? 1); const k = 60 / t * c;
  const nz = parZone[z] || (parZone[z] = {});
  for (const i of r.ingredients || []) { const n = i.item || i.itemClass; const a = (i.amount || 0) * k; nz[n] = (nz[n] || 0) - a; net[n] = (net[n] || 0) - a; }
  for (const i of r.products || []) { const n = i.item || i.itemClass; const a = (i.amount || 0) * k; nz[n] = (nz[n] || 0) + a; net[n] = (net[n] || 0) + a; }
}
// centrales : 102 a 250 %, barres U 0,2/min et Pu 0,1/min a 100 % (gameData : generateur nucleaire), eau 240 m3/min
if (manquantes.size) console.log('recettes introuvables :', [...manquantes].join(', '));
const nom = (n) => String(n).replace(/^Desc_|_C$/g, '');
for (const [z, nz] of Object.entries(parZone).sort()) console.log('==', z, ':', Object.entries(nz).filter(([, v]) => Math.abs(v) > 0.5).sort((a, b) => a[1] - b[1]).map(([n, v]) => nom(n) + ' ' + Math.round(v)).join(', '));
console.log('== ENSEMBLE (hors centrales) :', Object.entries(net).filter(([, v]) => Math.abs(v) > 0.5).sort((a, b) => a[1] - b[1]).map(([n, v]) => nom(n) + ' ' + Math.round(v)).join(', '));
const M = { x: -104000, y: -289000 };
console.log('== foreuses d\'uranium');
for (const p of db.prepare("select path, classe, x, y, cadence, gisement from piece where retire_t is null and ressource like '%Uranium%'").all()) console.log('  ', p.classe.replace(/^Build_|_C$/g, ''), card(p), Math.round(100 * (p.cadence ?? 1)) + ' %', '| a', Math.round(Math.hypot(p.x - M.x, p.y - M.y) / 100), 'm des modules');
