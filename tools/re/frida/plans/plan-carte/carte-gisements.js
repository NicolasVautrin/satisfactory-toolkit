// Gisements et puits de la carte (mapObjects.json) croises avec l'eau (water_layout.json : lacs WaterPlane, dalles
// d'ocean, rivieres) : pour chaque gisement, distance a plat a l'eau la plus proche et denivele ; regroupement des
// gisements voisins (moins de RAYON m) en sites ; debit de chaque site a 250 % (Mk3 : pur 1 200, normal 600, impur 300)
// Ecrit carte-sites.json (pour la carte) et affiche le bilan par ressource et les sites.
'use strict';
const fs = require('fs');
const OUT = '<dossier du plan>/carte-sites.json';
const RAYON = Number(process.argv[2] || 500) * 100;
const data = require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json');
const water = require('C:/Users/nicolasv/satisfactory-toolkit/data/viewer-assets/water/water_layout.json');
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
// gisements libres seulement (sauf --tous) : ceux qu'une piece de la base exploite encore sont ecartes (18/11/2026 :
// « tu as libere les gisements des foreuses que l'on puisse recalculer les regions ? »)
const { DatabaseSync } = require('node:sqlite');
const dbx = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const exploites = new Set(dbx.prepare('select gisement from piece where retire_t is null and gisement is not null').all().map((r) => String(r.gisement).split('.').pop()));
const tousNoeuds = find(data.options.find((t) => t.tabId === 'resource_nodes'));
const nodes = process.argv.includes('--tous') ? tousNoeuds : tousNoeuds.filter((n) => !exploites.has(String(n.pathName).split('.').pop()));
console.log('gisements libres', nodes.length, 'sur', tousNoeuds.length);
// les geysers (geothermie) sont rangs avec les puits, sans type : type Geyser (19/11/2026, « puits undefined » sur la carte)
const wells = find(data.options.find((t) => t.tabId === 'resource_wells')).map((w) => (w.type || !/Geyser/.test(w.pathName || '') ? w : { ...w, type: 'Geyser' }));
// eau : points echantillonnes (pas de 20 m) dans les rectangles des plans et le long des rivieres
const pts = [];
const quatYaw = (p) => 2 * Math.atan2(p.qz || 0, p.qw == null ? 1 : p.qw);
for (const p of water.placements) {
  if (!/WaterPlane|OceanPlane/.test(p.mesh)) continue;
  const base = p.mesh === 'SM_OceanPlane' ? 100 : 100; // maillage de 1 m x 1 m (a l'echelle)
  const hx = base * (p.sx || 1) / 2, hy = base * (p.sy || 1) / 2, a = quatYaw(p), c = Math.cos(a), s = Math.sin(a);
  if (p.mesh === 'SM_OceanPlane' && p.z < -3000) continue; // dalles enfouies (jusqu'a -428 m) : pas de l'eau en surface
  // pas de 20 m, au plus 60 x 60 points par dalle (les dalles du large font jusqu'a 10 km)
  const nu = Math.max(1, Math.min(60, Math.ceil(2 * hx / 2000))), nv = Math.max(1, Math.min(60, Math.ceil(2 * hy / 2000)));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = -hx + 2 * hx * i / nu, v = -hy + 2 * hy * j / nv;
    pts.push({ x: p.x + u * c - v * s, y: p.y + u * s + v * c, z: p.z, k: p.mesh === 'SM_OceanPlane' ? 'ocean' : 'lac' });
  }
}
// index en grille (cases de 100 m) pour l'eau la plus proche
const CELL = 10000, grid = new Map();
for (const w of pts) { const k = Math.floor(w.x / CELL) + ',' + Math.floor(w.y / CELL); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(w); }
function nearest(x, y) {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); let best = null;
  for (let r = 0; r < 80; r++) {
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      for (const w of grid.get((cx + i) + ',' + (cy + j)) || []) { const d = Math.hypot(w.x - x, w.y - y); if (!best || d < best.d) best = { d, w }; }
    }
    if (best && best.d < r * CELL) break;
  }
  return best;
}
// controles : points connus (N266 E126 sur la mer, gare S13 E101 dans les terres)
for (const [nomPt, x, y] of [['N266 E126 (sur la mer)', 120000, -270000], ['nucleaire (sur la mer)', -100000, -290000], ['gare S13 E101', 101000, 13200], ['centre de la carte', 0, 0]]) {
  const b = nearest(x, y);
  console.log('controle', nomPt, '-> eau', b.w.k, Math.round(b.d / 100), 'm, z eau', Math.round(b.w.z / 100));
}
{ const ks = {}; for (const w of pts) ks[w.k] = (ks[w.k] || 0) + 1; console.log('points d\'eau par sorte', JSON.stringify(ks)); }
for (const r of water.rivers) for (const q of r.points) pts.push({ x: q.x, y: q.y, z: q.z, k: 'riviere' });
const ocean0 = water.placements.find((p) => p.mesh === 'SM_OceanPlane');
const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
const res = (t) => String(t).replace(/^Desc_|_C$/g, '').replace(/^Ore/, '').replace('LiquidOil', 'Oil');
for (const n of nodes) {
  const best = nearest(n.x, n.y);
  n.eau = { d: Math.round(best.d / 100), dz: Math.round((n.z - best.w.z) / 100), k: best.w.k };
  n.debit = RATE[n.purity] || 0;
  n.res = res(n.type);
}
// regroupement par proximite (lien simple)
const sites = []; const vu = new Set();
for (const n of nodes) {
  if (vu.has(n)) continue;
  const s = [n]; vu.add(n);
  for (let i = 0; i < s.length; i++) for (const m of nodes) if (!vu.has(m) && Math.hypot(m.x - s[i].x, m.y - s[i].y) < RAYON) { vu.add(m); s.push(m); }
  const tot = {}; for (const m of s) tot[m.res] = (tot[m.res] || 0) + m.debit;
  const cx = s.reduce((a, m) => a + m.x, 0) / s.length, cy = s.reduce((a, m) => a + m.y, 0) / s.length, cz = s.reduce((a, m) => a + m.z, 0) / s.length;
  const eau = s.reduce((b, m) => (!b || m.eau.d < b.d ? m.eau : b), null);
  const puits = wells.filter((w) => Math.hypot(w.x - cx, w.y - cy) < 100000).map((w) => res(w.type));
  sites.push({ x: Math.round(cx), y: Math.round(cy), z: Math.round(cz), n: s.length, tot, eau, puits: [...new Set(puits)].join('+'), noeuds: s.map((m) => ({ x: m.x, y: m.y, z: m.z, res: m.res, purity: m.purity, path: m.pathName })) });
}
sites.sort((a, b) => Object.values(b.tot).reduce((x, y) => x + y, 0) - Object.values(a.tot).reduce((x, y) => x + y, 0));
const parRes = {}; for (const n of nodes) { const r = parRes[n.res] || (parRes[n.res] = { debit: 0, n: 0, eau500: 0 }); r.debit += n.debit; r.n++; if (n.eau.d <= 500) r.eau500 += n.debit; }
console.log('gisements', nodes.length, '| puits', wells.length, '| points d\'eau', pts.length, '| dalle d\'ocean', ocean0 && JSON.stringify(ocean0));
console.log('== par ressource : debit a 250 %, dont a moins de 500 m de l\'eau');
for (const [r, v] of Object.entries(parRes).sort((a, b) => b[1].debit - a[1].debit)) console.log('  ', r.padEnd(12), String(v.debit).padStart(6), '/min', String(v.n).padStart(3), 'gisements | pres de l\'eau', v.eau500);
console.log('== sites (gisements a moins de', RAYON / 100, 'm les uns des autres)', sites.length);
for (const s of sites.slice(0, 45)) console.log('  ', ('@' + Math.round(s.x / 100) + ',' + Math.round(s.y / 100) + ',' + Math.round(s.z / 100)).padEnd(20), String(s.n).padStart(3), Object.entries(s.tot).sort((a, b) => b[1] - a[1]).map(([r, d]) => r + ' ' + d).join(', ').padEnd(60), '| eau', s.eau.k, s.eau.d, 'm, denivele', s.eau.dz, 'm', s.puits ? '| puits ' + s.puits : '');
fs.writeFileSync(OUT, JSON.stringify({ sites, eau: pts.filter((p, i) => p.k !== 'ocean' || i % 3 === 0), puits: wells.map((w) => ({ x: w.x, y: w.y, z: w.z, res: res(w.type), purity: w.purity, core: !!w.core })) }));
