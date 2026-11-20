// Masque de l'eau reelle de la carte, a la resolution de la carte du plan (1 case = 1 px = 396,875 uu ≈ 4 m) :
//  - altitude du sol par case = plus bas sommet des tuiles de relief du viewer qui y tombe (conversion glTF -> jeu de
//    geo-agent.js : x = 10000 (px - min) + worldMinX - 50800, y idem avec pz, z = 10000 py + 100) ;
//  - niveau d'eau par case : plans d'eau des lacs (WaterPlane, rectangles tournes), dalles d'ocean de surface (z > -30 m),
//    rivieres (disques de leur largeur le long des points) ;
//  - eau = sol au moins 1 m sous le niveau d'eau (les plans des lacs passent sous le relief : seule la partie noyee compte).
// Ecrit eau-masque.json (dimensions, niveau d'eau par case d'eau) et plans/cache/carte/carte-eau.png (calque bleu).
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const S = __dirname.replace(/\\/g, '/') + '/';
const { lireGlb } = require(ROOT + 'tools/re/frida/plans/geo-glb');
const { createCanvas } = require(ROOT + 'node_modules/canvas');
const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
const water = require(ROOT + 'data/viewer-assets/water/water_layout.json');
const TPX = 32, TILE = 12700, OFF = 50800, SG = 10000, DZ = 100;
const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY));
const maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX;
const SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
const sol = new Float32Array(W * H).fill(Infinity);
let t0 = Date.now();
for (const t of meta) {
  const f = ROOT + 'data/viewer-assets/landscape/glb/' + t.tile + '.glb';
  if (!fs.existsSync(f)) continue;
  const P = lireGlb(f).positions;
  let mnx = Infinity, mnz = Infinity;
  for (let k = 0; k < P.length; k += 3) { if (P[k] < mnx) mnx = P[k]; if (P[k + 2] < mnz) mnz = P[k + 2]; }
  for (let k = 0; k < P.length; k += 3) {
    const x = SG * (P[k] - mnx) + t.worldMinX - OFF, y = SG * (P[k + 2] - mnz) + t.worldMinY - OFF, z = SG * P[k + 1] + DZ;
    const i = Math.floor((x - X0) / SC), j = Math.floor((y - Y0) / SC);
    if (i < 0 || j < 0 || i >= W || j >= H) continue;
    if (z < sol[j * W + i]) sol[j * W + i] = z;
  }
}
// cases sans sommet : plus proche voisin rempli (balayages)
for (let pass = 0; pass < 4; pass++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const k = j * W + i; if (sol[k] !== Infinity) continue;
  let m = Infinity; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < W && jj < H) m = Math.min(m, sol[jj * W + ii]); }
  if (m !== Infinity) sol[k] = m;
}
console.log('relief', W, 'x', H, 'en', Math.round((Date.now() - t0) / 1000), 's');
const niveau = new Float32Array(W * H).fill(NaN), sorte = new Uint8Array(W * H); // 1 lac, 2 mer, 3 riviere
const poly = (pts, z, k) => { // remplissage d'un polygone convexe (cases dont le centre est dedans)
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  for (let j = Math.max(0, Math.floor(Math.min(...ys))); j <= Math.min(H - 1, Math.ceil(Math.max(...ys))); j++) for (let i = Math.max(0, Math.floor(Math.min(...xs))); i <= Math.min(W - 1, Math.ceil(Math.max(...xs))); i++) {
    const cx = i + 0.5, cy = j + 0.5; let dedans = true, sgn = 0;
    for (let a = 0; a < pts.length; a++) { const p = pts[a], q = pts[(a + 1) % pts.length]; const c = (q[0] - p[0]) * (cy - p[1]) - (q[1] - p[1]) * (cx - p[0]); if (c !== 0) { if (!sgn) sgn = Math.sign(c); else if (Math.sign(c) !== sgn) { dedans = false; break; } } }
    if (dedans) { const g = j * W + i; if (isNaN(niveau[g]) || z > niveau[g]) { niveau[g] = z; sorte[g] = k; } }
  }
};
const rect = (p, k) => { const a = 2 * Math.atan2(p.qz || 0, p.qw == null ? 1 : p.qw), c = Math.cos(a), s = Math.sin(a), hx = 50 * p.sx, hy = 50 * p.sy; return [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([u, v]) => [(p.x + u * c - v * s - X0) / SC, (p.y + u * s + v * c - Y0) / SC]); };
for (const p of water.placements) {
  if (p.mesh === 'WaterPlane') poly(rect(p), p.z, 1);
  else if (p.mesh === 'SM_OceanPlane' && p.z > -3000) poly(rect(p), p.z, 2);
}
for (const r of water.rivers) for (let a = 0; a < r.points.length; a++) {
  const p = r.points[a], q = r.points[Math.min(a + 1, r.points.length - 1)];
  const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / SC));
  for (let s = 0; s < n; s++) {
    const t = s / n, x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t, z = p.z + (q.z - p.z) * t, rad = ((p.w || 500) * (1 - t) + (q.w || 500) * t) / 2 / SC;
    const ci = (x - X0) / SC, cj = (y - Y0) / SC;
    for (let j = Math.floor(cj - rad); j <= Math.ceil(cj + rad); j++) for (let i = Math.floor(ci - rad); i <= Math.ceil(ci + rad); i++) {
      if (i < 0 || j < 0 || i >= W || j >= H || Math.hypot(i + 0.5 - ci, j + 0.5 - cj) > rad) continue;
      const g = j * W + i; if (isNaN(niveau[g]) || z > niveau[g]) { niveau[g] = z; sorte[g] = 3; }
    }
  }
}
// eau reelle : sol au moins 1 m sous le niveau (rivieres : sol sous le niveau + 2 m, leur plan suit le lit)
const eau = new Uint8Array(W * H); let n = { 1: 0, 2: 0, 3: 0 };
for (let g = 0; g < W * H; g++) {
  if (isNaN(niveau[g])) continue;
  const prof = niveau[g] - sol[g];
  if ((sorte[g] === 3 && prof > -200) || prof >= 100) { eau[g] = sorte[g]; n[sorte[g]]++; }
}
console.log('cases d\'eau : lacs', n[1], 'mer', n[2], 'rivieres', n[3], '(1 case ≈ 16 m2)');
const cv = createCanvas(W, H), cx = cv.getContext('2d'), img = cx.createImageData(W, H);
for (let g = 0; g < W * H; g++) if (eau[g]) { img.data[4 * g] = 40; img.data[4 * g + 1] = eau[g] === 2 ? 110 : 150; img.data[4 * g + 2] = 255; img.data[4 * g + 3] = eau[g] === 2 ? 110 : 200; }
cx.putImageData(img, 0, 0);
fs.mkdirSync(ROOT + 'tools/re/frida/plans/cache/carte', { recursive: true });
fs.writeFileSync(ROOT + 'tools/re/frida/plans/cache/carte/carte-eau.png', cv.toBuffer('image/png'));
// cases d'eau (indices) et niveaux, pour les distances
const idx = []; for (let g = 0; g < W * H; g++) if (eau[g]) idx.push(g);
fs.writeFileSync(S + 'eau-masque.json', JSON.stringify({ W, H, SC, X0, Y0, cases: idx, niveaux: idx.map((g) => Math.round(niveau[g])), sortes: idx.map((g) => eau[g]) }));
fs.writeFileSync(S + 'sol.bin', Buffer.from(sol.buffer));
console.log('fini en', Math.round((Date.now() - t0) / 1000), 's');
