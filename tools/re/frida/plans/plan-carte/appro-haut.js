// Points d'appro libres pour le haut du plan (passe 5, utilisateur 20/11/2026 : « go ») : gisements et satellites de la
// carte, gisements rendus (liberes-modules.json), moins ce que prennent deja les modules carburant / nucleaire
// (passe-carburant.json .pris), la passe 1 (minerai.json), l'aluminium (passe-alu.json) et la petrochimie
// (passe-petrole.json). Sortie : appro-haut.json [{ res, x, y, q, path, sorte }] + totaux par ressource.
'use strict';
const fs = require('fs');
const S = __dirname + '/';
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const { DatabaseSync } = require('node:sqlite');
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const court = (p) => String(p).split('.').pop();
// memes debits que passe-modules.js : foreuses Mk3 a 250 %, pompes a petrole a 250 %, satellites a 250 %
const MINE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 }, POMPE = { RP_Pure: 600, RP_Normal: 300, RP_Inpure: 150, RP_Impure: 150 }, SAT = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
const RES = ['Iron', 'Copper', 'Gold', 'Stone', 'Coal', 'SAM', 'Bauxite', 'Sulfur', 'Oil', 'RawQuartz', 'Nitrogen'];
const pts = [];
for (const n of J('carte-sites.json').sites.flatMap((s) => s.noeuds)) if (RES.includes(n.res)) pts.push({ res: n.res, x: n.x, y: n.y, q: (n.res === 'Oil' ? POMPE : MINE)[n.purity] || 0, path: court(n.path), sorte: 'gisement' });
const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const ext = db.prepare("select x, y from piece where retire_t is null and classe like '%FrackingExtractor%'").all();
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
for (const w of find(require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options.find((t) => t.tabId === 'resource_wells'))) {
  if (w.core === true || String(w.pathName).includes('Core')) continue;
  const res = /Nitrogen/.test(w.type || '') ? 'Nitrogen' : /LiquidOil/.test(w.type || '') ? 'Oil' : null; if (!res) continue;
  if (ext.some((e) => Math.hypot(e.x - w.x, e.y - w.y) < 3000)) continue; // satellite equipe : rendu par liberes-modules s'il sert les modules
  pts.push({ res, x: w.x, y: w.y, q: SAT[w.purity] || 0, path: court(w.pathName), sorte: 'puits' });
}
for (const e of J('liberes-modules.json')) if (RES.includes(e.res)) pts.push({ res: e.res, x: e.x, y: e.y, q: e.q, path: e.path, sorte: e.sorte || 'rendu', libere: true });
const tot0 = {}; for (const p of pts) tot0[p.res] = (tot0[p.res] || 0) + p.q;
// prises : par chemin si connu, sinon au plus pres (meme ressource, 1,5 km au plus : centre d'un groupe de gisements)
const manques = [];
function prend(res, x, y, q, path, quoi) {
  let r = q;
  if (path) for (const p of pts) if (r > 0 && p.res === res && p.path === court(path) && p.q > 0) { const k = Math.min(p.q, r); p.q -= k; r -= k; }
  const proches = pts.filter((p) => p.res === res && p.q > 0 && Math.hypot(p.x - x, p.y - y) <= 150000).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  for (const p of proches) { if (r <= 1e-6) break; const k = Math.min(p.q, r); p.q -= k; r -= k; }
  if (r > 1) manques.push(quoi + ' ' + res + ' ' + card(x, y) + ' ' + Math.round(r));
}
const CARB = J('passe-carburant.json');
for (const p of CARB.pris || []) prend(p.res, p.x, p.y, p.q, p.path, 'modules');
for (const a of J('minerai.json')) prend(a.res, a.de.x, a.de.y, a.q, null, 'passe 1');
for (const g of J('passe-alu.json').poles) prend('Bauxite', g.x, g.y, g.bauxite, null, 'aluminium');
for (const g of J('passe-petrole.json')) if (g.petrole > 0) prend('Oil', g.x, g.y, g.petrole, null, 'petrochimie');
const libres = pts.filter((p) => p.q > 0.5).map((p) => ({ res: p.res, x: p.x, y: p.y, q: Math.round(p.q * 1000) / 1000, path: p.path, sorte: p.sorte }));
fs.writeFileSync(S + 'appro-haut.json', JSON.stringify(libres));
const tot = {}; for (const p of libres) tot[p.res] = (tot[p.res] || 0) + p.q;
console.log('carte (gisements + satellites + rendus) :', Object.fromEntries(Object.entries(tot0).map(([k, v]) => [k, Math.round(v)])));
console.log('libre pour le haut               :', Object.fromEntries(RES.map((r) => [r, Math.round(tot[r] || 0)])));
if (manques.length) console.log('prises sans gisement trouve :', manques.join(' | '));
