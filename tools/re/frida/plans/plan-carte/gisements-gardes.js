// Gisements encore ecartes du plan (utilisateur, 20/11/2026 : « on a dit que tous les gisements sont libres, on ne prend
// pas en compte les gisements exploites par le nuke ou le fuel existant ») : gisements et satellites du jeu (mapObjects.json)
// absents des points libres (carte-sites.json) et des gisements rendus (liberes-modules.json), avec ce qui les exploite en
// jeu (usine.sqlite : extracteur a moins de 30 m).
'use strict';
const fs = require('fs');
const S = __dirname + '/';
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const { DatabaseSync } = require('node:sqlite');
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const MINE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 }, POMPE = { RP_Pure: 600, RP_Normal: 300, RP_Inpure: 150, RP_Impure: 150 }, SAT = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const MO = require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options;
const R = (t) => String(t).replace(/^Desc_|_C$/g, '').replace(/^Ore/, '').replace('LiquidOil', 'Oil');
const libres = J('carte-sites.json').sites.flatMap((s) => s.noeuds);
const rendus = J('liberes-modules.json');
const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const ext = db.prepare("select classe, x, y from piece where retire_t is null and (classe like '%Miner%' or classe like '%OilPump%' or classe like '%FrackingExtractor%' or classe like '%WaterPump%')").all();
const court = (p) => String(p).split('.').pop();
const res = [];
for (const n of find(MO.find((t) => t.tabId === 'resource_nodes'))) {
  if (libres.some((m) => court(m.path) === court(n.pathName))) continue;
  const r = R(n.type), q = (r === 'Oil' ? POMPE : MINE)[n.purity] || 0;
  const rendu = rendus.find((e) => Math.hypot(e.x - n.x, e.y - n.y) < 100);
  const e = ext.find((p) => Math.hypot(p.x - n.x, p.y - n.y) < 3000);
  res.push({ res: r, x: n.x, y: n.y, q, purity: n.purity, sorte: 'gisement', rendu: rendu ? rendu.q : 0, extracteur: e ? e.classe.split('.').pop() : null });
}
for (const w of find(MO.find((t) => t.tabId === 'resource_wells'))) {
  if (w.core === true || String(w.pathName).includes('Core')) continue;
  const r = /Nitrogen/.test(w.type || '') ? 'Nitrogen' : /LiquidOil/.test(w.type || '') ? 'Oil' : null; if (!r) continue;
  const e = ext.find((p) => Math.hypot(p.x - w.x, p.y - w.y) < 3000);
  if (!e) continue; // satellite libre : deja dans les points d'appro
  const rendu = rendus.find((x) => Math.hypot(x.x - w.x, x.y - w.y) < 100);
  res.push({ res: r, x: w.x, y: w.y, q: SAT[w.purity] || 0, purity: w.purity, sorte: 'satellite', rendu: rendu ? rendu.q : 0, extracteur: e.classe.split('.').pop() });
}
const tot = {}; for (const g of res) { const k = g.res + (g.rendu > 0 ? ' rendu' : ' ECARTE'); tot[k] = (tot[k] || 0) + g.q; }
console.log('gisements / satellites hors des points libres :', res.length, '| rendus au plan :', res.filter((g) => g.rendu > 0).length, '| encore ecartes :', res.filter((g) => !(g.rendu > 0)).length);
console.log('debits :', JSON.stringify(Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, Math.round(v)]))));
for (const g of res.filter((g) => !(g.rendu > 0))) console.log('  ecarte :', g.res.padEnd(9), g.sorte.padEnd(10), card(g.x, g.y).padEnd(11), g.purity, g.q, '/min | extracteur en jeu :', g.extracteur || 'aucun');
fs.writeFileSync(S + 'gisements-gardes.json', JSON.stringify(res));
