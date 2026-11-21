// Fond de carte mixte (utilisateur, 21/11/2026 : « le relief est pas tres clair sur la map, tu aurais moyen de combiner la map
// utilisee dans le jeu et celle reconstruite a partir des textures ») : trois couches fondues, au double de la resolution de
// carte-fond.jpg (1 px = ~2 m), dans le meme cadre (carte-plan.js : tuile 12 700 uu, decalage 50 800 uu) :
//   - la carte du jeu (data/map.jpg, 5000 x 5000, carte de l'interface du jeu reprise du wiki ; calage SCIM : X -324 698,8 ->
//     425 301,8, Y -375 000 -> 375 000, .claude/skills/satisfactory/map.md) : eau, teintes d'altitude, bords des plateaux ;
//   - les textures du relief (carte-fond.jpg, carte-plan.js) : couleurs du sol (herbe, foret, roche, sable) ;
//   - un ombrage du relief (lumiere du nord-ouest, 45 degres), calcule sur l'altitude de la base geographique (geo-agent.js :
//     terrain et rochers, lod0), surface de l'eau a plat (eau-masque.json).
// Ecrit plans/cache/carte/carte-fond-mixte.jpg (lu par juge-carte.js s'il existe).
//   GEO_FILS=8 node carte-fond-mixte.js [--carte 0.55] [--ombre 0.6] [--pas 4]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const { createCanvas, loadImage } = require(ROOT + 'node_modules/canvas');
const geo = require('../geo-agent');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const PART_CARTE = arg('carte', 0.55), OMBRE = arg('ombre', 0.6), PAS = arg('pas', 4) * 100;
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
// cadre de carte-fond.jpg (carte-plan.js)
const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
const TPX = 32, TILE = 12700, OFF = 50800;
const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY));
const maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX;
const SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
const K = 2, W2 = W * K, H2 = H * K, SC2 = SC / K; // image de sortie au double
// carte du jeu (calage SCIM)
const GX0 = -324698.832031, GX1 = 425301.832031, GY0 = -375000, GY1 = 375000;

(async () => {
  const t0 = Date.now();
  // --- altitude : grille de PAS sur tout le cadre (base geographique), eau a plat
  const nx = Math.ceil(W * SC / PAS) + 1, ny = Math.ceil(H * SC / PAS) + 1;
  console.log('relief : grille de', nx, 'x', ny, '(' + PAS / 100 + ' m) par la base geographique, fils', process.env.GEO_FILS || 8);
  const rel = await geo.call('relief', X0, Y0, nx, ny, PAS, 300000, -150000);
  const M = JSON.parse(fs.readFileSync(S + 'eau-masque.json', 'utf8'));
  const niv = new Map(); M.cases.forEach((c, k) => niv.set(c, M.niveaux[k]));
  const Z = new Float32Array(nx * ny);
  let zmin = Infinity;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = X0 + i * PAS, y = Y0 + j * PAS;
    let z = rel.z[k];
    const mi = Math.floor((x - M.X0) / M.SC), mj = Math.floor((y - M.Y0) / M.SC);
    const w = mi >= 0 && mj >= 0 && mi < M.W && mj < M.H ? niv.get(mj * M.W + mi) : undefined;
    if (w != null && (z == null || z < w)) z = w;
    Z[k] = z == null ? NaN : z; if (z != null && z < zmin) zmin = z;
  }
  for (let k = 0; k < Z.length; k++) if (isNaN(Z[k])) Z[k] = zmin; // hors terrain : bas, a plat
  console.log('relief releve en', Math.round((Date.now() - t0) / 1000), 's');
  // ombrage (Horn) : lumiere azimut 315 (nord-ouest ; nord = -Y en haut de la carte), hauteur 45 degres, relief x 2
  const az = 315 * Math.PI / 180, alt = 45 * Math.PI / 180, EXAG = 2;
  const sh = new Float32Array(nx * ny);
  const at = (i, j) => Z[Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const dzdx = ((at(i + 1, j - 1) + 2 * at(i + 1, j) + at(i + 1, j + 1)) - (at(i - 1, j - 1) + 2 * at(i - 1, j) + at(i - 1, j + 1))) / (8 * PAS) * EXAG;
    const dzdy = ((at(i - 1, j + 1) + 2 * at(i, j + 1) + at(i + 1, j + 1)) - (at(i - 1, j - 1) + 2 * at(i, j - 1) + at(i + 1, j - 1))) / (8 * PAS) * EXAG;
    const pente = Math.atan(Math.hypot(dzdx, dzdy)), aspect = Math.atan2(dzdy, -dzdx);
    // image : y vers le bas = +Y du jeu (sud) ; azimut mesure depuis le nord (-Y) dans le sens horaire
    const v = Math.cos(alt) * Math.cos(pente) + Math.sin(alt) * Math.sin(pente) * Math.cos(az - Math.PI / 2 - aspect);
    sh[j * nx + i] = Math.max(0, v);
  }
  // --- images sources
  const fond = await loadImage(OUT + 'carte-fond.jpg'), jeu = await loadImage(ROOT + 'data/map.jpg');
  const lire = (img, w, h) => { const c = createCanvas(w, h), x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
  const F = lire(fond, W2, H2); // textures, mises au double
  // carte du jeu reprojetee dans le cadre : la portion utile, a la taille de sortie
  const cj = createCanvas(W2, H2), xj = cj.getContext('2d');
  const sx = (X0 - GX0) / (GX1 - GX0) * jeu.width, sy = (Y0 - GY0) / (GY1 - GY0) * jeu.height;
  const sw = (W * SC) / (GX1 - GX0) * jeu.width, shh = (H * SC) / (GY1 - GY0) * jeu.height;
  xj.drawImage(jeu, sx, sy, sw, shh, 0, 0, W2, H2);
  const J = xj.getImageData(0, 0, W2, H2).data;
  // --- melange : couleur = carte du jeu x PART_CARTE + textures x (1 - PART_CARTE), puis ombrage ; eau : la carte du jeu
  const out = createCanvas(W2, H2), xo = out.getContext('2d'), im = xo.createImageData(W2, H2), D = im.data;
  for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
    const p = (j * W2 + i) * 4;
    const x = X0 + (i + 0.5) * SC2, y = Y0 + (j + 0.5) * SC2;
    // ombrage interpole
    const fx = (x - X0) / PAS, fy = (y - Y0) / PAS, i0 = Math.min(nx - 2, Math.floor(fx)), j0 = Math.min(ny - 2, Math.floor(fy)), ax = fx - i0, ay = fy - j0;
    const s = sh[j0 * nx + i0] * (1 - ax) * (1 - ay) + sh[j0 * nx + i0 + 1] * ax * (1 - ay) + sh[(j0 + 1) * nx + i0] * (1 - ax) * ay + sh[(j0 + 1) * nx + i0 + 1] * ax * ay;
    const mi = Math.floor((x - M.X0) / M.SC), mj = Math.floor((y - M.Y0) / M.SC);
    const surEau = mi >= 0 && mj >= 0 && mi < M.W && mj < M.H && niv.has(mj * M.W + mi);
    const part = surEau ? 0.85 : PART_CARTE;
    const f = surEau ? 1 : (1 - OMBRE) + OMBRE * 1.25 * s; // ombrage : ~0.4 (versant a l'ombre) a 1.15 (versant au soleil)
    for (let c = 0; c < 3; c++) D[p + c] = Math.max(0, Math.min(255, (J[p + c] * part + F[p + c] * (1 - part)) * f));
    D[p + 3] = 255;
  }
  xo.putImageData(im, 0, 0);
  fs.writeFileSync(OUT + 'carte-fond-mixte.jpg', out.toBuffer('image/jpeg', { quality: 0.85 }));
  console.log('ecrit carte-fond-mixte.jpg (' + W2 + ' x ' + H2 + ') en', Math.round((Date.now() - t0) / 1000), 's');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
