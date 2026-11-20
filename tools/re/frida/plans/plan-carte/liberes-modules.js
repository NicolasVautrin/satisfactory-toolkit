// Gisements rendus au plan par le carburant ET le nucleaire (utilisateur, 19/11/2026 : « faire la meme chose avec les 3.5
// modules du nuke, et dans ce cas on libere vraiment toutes les ressources ») : tout extracteur dont l'aval
// (aval-extracteurs.json, trains compris) n'aboutit qu'au carburant, au nucleaire ou a ses fabriques communes (zones de
// prerequis-nuke.js : prerequis N211, silice / beton N150, acides) est rendu, avec son debit a 250 %.
// Ecrit liberes-modules.json : [{ res, x, y, q, path, sorte, purete, pour }] ; --carburant : carburant seul (ancien
// liberes-carburant.json : le nucleaire garde ses gisements).
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const MO = require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json');
const noeuds = find(MO.options.find((t) => t.tabId === 'resource_nodes')), puits = find(MO.options.find((t) => t.tabId === 'resource_wells'));
const court = (p) => String(p).split('.').pop();
const MINE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 }, POMPE = { RP_Pure: 600, RP_Normal: 300, RP_Inpure: 150, RP_Impure: 150 }, SAT = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
const RES = { Desc_LiquidOil_C: 'Oil', Desc_Sulfur_C: 'Sulfur', Desc_Coal_C: 'Coal', Desc_NitrogenGas_C: 'Nitrogen', Desc_OreUranium_C: 'Uranium', Desc_Stone_C: 'Stone', Desc_RawQuartz_C: 'RawQuartz', Desc_OreCopper_C: 'Copper', Desc_OreGold_C: 'Gold', Desc_OreIron_C: 'Iron', Desc_OreBauxite_C: 'Bauxite' };
// zones du nucleaire et de ses fabriques communes (prerequis-nuke.js), en m ; marge de 50 m
const ZONES = [[-1560, -780, -2400, -2120], [-1000, -700, -1560, -1440], [-1050, -800, -2350, -2280], [3000, 3300, -3000, -2780], [-1700, -1250, 1100, 1750], [-2550, -2150, -2050, -1850], [-1300, -780, -3360, -2420]];
const enZone = (x, y) => ZONES.some(([x0, x1, y0, y1]) => x > x0 - 50 && x < x1 + 50 && y > y0 - 50 && y < y1 + 50);
const SEUL_CARBURANT = process.argv.includes('--carburant');
// classe d'une feuille : 'carburant', 'nucleaire', 'demoli' ou 'autre'
const classe = (k) => {
  if (/^carburant : /.test(k)) return 'carburant';
  if (/^nucleaire : /.test(k)) return 'nucleaire';
  if (/\(demoli\)/.test(k)) return 'demoli';
  const m = /^autre @(-?\d+),(-?\d+) : (\w+)/.exec(k); if (!m) return 'autre';
  if (/FrackingExtractor|OilPump/.test(m[3])) return 'reseau'; // autre extracteur du meme reseau de fluide
  return enZone(Number(m[1]), Number(m[2])) ? 'nucleaire' : 'autre @' + card({ x: Number(m[1]) * 100, y: Number(m[2]) * 100 }) + ' ' + m[3];
};
const out = [], gardes = [];
for (const o of require(S + 'aval-extracteurs.json')) {
  const res = RES[o.ressource]; if (!res) continue;
  const cl = Object.keys(o.feuilles || {}).map(classe).filter((c) => c !== 'reseau' && c !== 'demoli');
  if (!cl.length) continue;
  const ok = SEUL_CARBURANT ? cl.every((c) => c === 'carburant') : cl.every((c) => c === 'carburant' || c === 'nucleaire');
  const g = court(o.gisement);
  const n = noeuds.find((m) => court(m.pathName) === g) || puits.find((m) => court(m.pathName) === g);
  if (!n) { console.log('gisement introuvable :', g); continue; }
  if (!ok) { gardes.push(res + ' ' + card(n) + ' (' + [...new Set(cl)].join(', ') + ')'); continue; }
  if (res === 'Iron' && cl.every((c) => c === 'carburant')) continue; // fer de l'acier compacte : deja rendu par la passe 1
  const sorte = /Fracking/.test(o.classe) ? 'puits' : 'gisement';
  out.push({ res, x: n.x, y: n.y, q: (sorte === 'puits' ? SAT : res === 'Oil' ? POMPE : MINE)[n.purity] || 0, path: g, sorte, purete: n.purity, pour: [...new Set(cl)].join('+') });
}
const tot = {}; for (const e of out) tot[e.res] = (tot[e.res] || 0) + e.q;
for (const e of out.sort((a, b) => a.res.localeCompare(b.res))) console.log('  ', e.res.padEnd(9), card(e).padEnd(11), String(e.q).padStart(5), e.sorte.padEnd(8), e.pour);
console.log('rendu au plan :', Object.entries(tot).map(([k, v]) => k + ' ' + v).join(', '));
if (gardes.length) console.log('gardes (nourrissent autre chose) :', gardes.join(' | '));
fs.writeFileSync(S + (SEUL_CARBURANT ? 'liberes-carburant-seul.json' : 'liberes-modules.json'), JSON.stringify(out, null, 1));
