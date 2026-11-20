// Sites possibles pour 2,5 modules de carburant pour fusees (utilisateur, 18/11/2026 : « pour le rocket fuel il manque encore
// 2,5 modules, comment on gere ca ? ») : besoin par module (lu en jeu) petrole 390, soufre 425, azote 150 ; on cherche les
// zones ou petrole, soufre et azote libres coexistent a moins de R km (gisements libres de carte-sites.json, puits d'azote
// de mapObjects.json dont aucun extracteur n'est pose dans la base).
'use strict';
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const S = __dirname.replace(/\\/g, '/') + '/';
const R = Number(process.argv[2] || 2) * 100000, MOD = 2.5;
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const BES = { Oil: 390 * MOD, Sulfur: 425 * MOD, Nitrogen: 150 * MOD };
const { sites } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 }, OIL = { RP_Pure: 600, RP_Normal: 300, RP_Inpure: 150, RP_Impure: 150 };
const pts = sites.flatMap((s) => s.noeuds).filter((n) => n.res === 'Oil' || n.res === 'Sulfur').map((n) => ({ x: n.x, y: n.y, res: n.res, q: (n.res === 'Oil' ? OIL : RATE)[n.purity] || 0 }));
// puits : satellites d'azote et de petrole ; occupes si un extracteur de la base est a moins de 30 m
const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const ext = db.prepare("select x, y from piece where retire_t is null and classe like '%FrackingExtractor%'").all();
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const puits = find(require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options.find((t) => t.tabId === 'resource_wells'));
const SAT = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
for (const w of puits) {
  if (w.core) continue; const res = /Nitrogen/.test(w.type || '') ? 'Nitrogen' : /LiquidOil/.test(w.type || '') ? 'Oil' : null; if (!res) continue;
  if (ext.some((e) => Math.hypot(e.x - w.x, e.y - w.y) < 3000)) continue;
  pts.push({ x: w.x, y: w.y, res, q: SAT[w.purity] || 0 });
}
const cand = [];
for (const c of pts.filter((p) => p.res === 'Oil')) {
  const t = { Oil: 0, Sulfur: 0, Nitrogen: 0 }; for (const p of pts) if (Math.hypot(p.x - c.x, p.y - c.y) <= R) t[p.res] += p.q;
  const ratio = Math.min(t.Oil / BES.Oil, t.Sulfur / BES.Sulfur, t.Nitrogen / BES.Nitrogen);
  cand.push({ c, t, ratio });
}
cand.sort((a, b) => b.ratio - a.ratio);
const vus = []; console.log('besoin pour', MOD, 'modules : petrole', BES.Oil, '| soufre', BES.Sulfur, '| azote', BES.Nitrogen, '| rayon', R / 100000, 'km');
for (const x of cand) { if (vus.some((v) => Math.hypot(v.x - x.c.x, v.y - x.c.y) < R)) continue; vus.push(x.c); console.log('  ', card(x.c).padEnd(11), 'petrole', String(Math.round(x.t.Oil)).padStart(5), '| soufre', String(Math.round(x.t.Sulfur)).padStart(5), '| azote', String(Math.round(x.t.Nitrogen)).padStart(4), '| couvre', Math.round(100 * Math.min(1, x.ratio)) + ' %'); if (vus.length >= 8) break; }
