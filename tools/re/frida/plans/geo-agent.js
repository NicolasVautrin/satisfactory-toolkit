// Agent geographique (utilisateur, 11/11/2026 : « j'aimerais bien voir tes perfs en trace avec une base geographique »,
// « peut-etre que three.js te permet de faire la meme chose que ce que tu fais in game de maniere plus efficace », « un
// three.js headless c'est possible ? », « avec la base on pourra profiter des LOD », « on pourrait aussi utiliser le
// multi threading ») : repond hors du jeu aux appels que le traceur fait a l'agent pour le relief et les rochers (relief,
// reliefPoints, sweeps, rays, ground, sources de streaming), par des rayons lances avec three.js (sans affichage) et
// l'index three-mesh-bvh sur les maillages du jeu extraits par pak-tool (data/viewer-assets : tuiles de terrain, decor
// diffuse et statique au niveau de detail GEO_LOD, lod0 par defaut). Batiments (scan, pose, courbes, sommets
// d'ascenseur, pieces legeres) : base de l'usine. Le reste (connecteurs, ce que la base ne connait pas) va au jeu.
//
// Comme en jeu (game.js : naturalTop, sweepBox) : un rayon ne touche que les faces tournees vers lui (il traverse une
// roche dont il part de l'interieur, comme la collision du jeu) ; balayage d'une petite boite = rayon de son centre,
// contact recule de sa demi-longueur le long du trajet (axe X de la boite le long du trajet). Repere : glTF (x, y, z) ->
// monde (uu) ; terrain : (10 000 (x - min x) + worldMinX - 50 800, 10 000 (z - min z) + worldMinY - 50 800, 10 000 y + 100)
// comme le visualiseur ; decor : local (100 x, 100 z, 100 y), echelle, rotation (quaternion du jeu), position.
// Verifie le 11/11/2026 contre 33 releves faits en jeu (cache du traceur) : sol a moins de 2 m sur 91 a 100 % des points,
// surplombs retrouves a 90-100 %, dessous a 7-20 cm (mediane).
//
// Regions de 256 m : triangles du terrain et des rochers qui les touchent, et leur index, construits une fois par des
// fils de calcul (worker_threads, GEO_FILS, 16 au plus), gardes sur disque (cache/geo/regions-<lod>-v<version>/).
// Les grands releves (relief, reliefPoints) sont partages par rangees entre ces fils.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
// three 0.18x avertit que require() disparaitra au profit d'import : avertissement tu (le module reste en CommonJS)
const emit = process.emitWarning;
process.emitWarning = function (w, ...rest) { if (/THREE_CJS|require\("three"\)/.test(String((w && w.message) || w) + String(rest[0] || ''))) return; return emit.call(process, w, ...rest); };
const THREE = require('three');
const { MeshBVH, OrientedBox } = require('three-mesh-bvh');
process.emitWarning = emit;
const { lireGlb } = require('./geo-glb');

const A = path.join(__dirname, '..', '..', '..', '..', 'data', 'viewer-assets');
const LOD = process.env.GEO_LOD || 'lod0';
const REG = 25600; // region (uu)
const OFF = 50800, S = 10000;
// Terrain extrait 1 m trop bas : mesure le 11/11/2026 sur 33 zones relevees en jeu (cache du traceur), ecart du terrain
// nu de -99 a -100 uu partout (mediane), quelle que soit la zone. Origine non trouvee (position de l'acteur Landscape,
// hors des tuiles exportees ?) : decalage constant ajoute, a revoir si les tuiles sont reextraites
const DZ_TERRAIN = 100;
const VERSION = 3; // regions sur disque : a changer avec la facon de les construire (2 : terrain releve de 1 m ; 3 : version de l'index gardee)
const CACHE = path.join(__dirname, 'cache', 'geo');
const DREG = path.join(CACHE, 'regions-' + LOD + '-v' + VERSION);
// sans collision en jeu (cascades, plans, vegetation d'instances) ; les arbres geants (TitanTree), eux, arretent les rayons
const SANS = /Waterfall|Grass|Bush|Fern|Flower|Foliage|^Plane$|^None$/i;
// GEO_SANS_CIMES=1 : feuillage des arbres geants (TitanTree_Leaves) ignore par les rayons et les boites, au moment du contact
// (regions sur disque inchangees). Pour chercher une voie sous une canopee : anneau de la zone 12 (23/11/2026), sol a 100 m,
// voie a 125 m, cime a 195-220 m prise pour le relief par le traceur (depart « dans un obstacle »). Valider ensuite SANS
// cette option (gabarit balaye contre le feuillage) ; la pose en jeu juge chaque rail.
const SANS_CIMES = process.env.GEO_SANS_CIMES ? /TitanTree_Leaves/i : null;
const cime = (R, tri) => { if (!SANS_CIMES) return false; const s = R.src[Math.floor(R.geom.index.array[tri * 3] / 3)]; return s !== 0 && SANS_CIMES.test(R.noms[s] || ''); };

let L = null;
const stats = { regions: 0, construites: 0, lues: 0, triangles: 0, rayons: 0, construction: 0, lecture: 0, rayonsMs: 0 };
function init() {
  if (L) return L;
  const tiles = JSON.parse(fs.readFileSync(path.join(A, 'landscape', 'landscape_layout.json'), 'utf8'));
  const sc = JSON.parse(fs.readFileSync(path.join(A, 'scenery', 'scenery_layout.json'), 'utf8'));
  // dossier lu une fois (un test d'existence par placement coutait 57 s sous Windows, 11/11/2026)
  const dispo = new Set(fs.readdirSync(path.join(A, 'scenery', LOD)).map((f) => f.replace(/\.glb$/, '')));
  const places = [...sc.streaming, ...sc.staticMeshes].filter((p) => p.mesh && !SANS.test(p.mesh) && dispo.has(p.mesh));
  // bornes locales de chaque maillage (gardees sur disque, par niveau de detail)
  fs.mkdirSync(DREG, { recursive: true });
  const fb = path.join(CACHE, 'bornes-' + LOD + '.json');
  const bornes = fs.existsSync(fb) ? JSON.parse(fs.readFileSync(fb, 'utf8')) : {};
  let neuf = false;
  for (const m of new Set(places.map((p) => p.mesh))) {
    if (bornes[m]) continue;
    const P = lireGlb(path.join(A, 'scenery', LOD, m + '.glb')).positions;
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < P.length; k += 3) for (let c = 0; c < 3; c++) { if (P[k + c] < b[c]) b[c] = P[k + c]; if (P[k + c] > b[c + 3]) b[c + 3] = P[k + c]; }
    bornes[m] = b; neuf = true;
  }
  if (neuf) fs.writeFileSync(fb, JSON.stringify(bornes));
  // emprise au sol de chaque placement (coins de ses bornes transformes)
  for (const p of places) {
    const b = bornes[p.mesh];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const gx of [b[0], b[3]]) for (const gy of [b[1], b[4]]) for (const gz of [b[2], b[5]]) {
      const w = place(p, gx, gy, gz);
      if (w[0] < x0) x0 = w[0]; if (w[0] > x1) x1 = w[0]; if (w[1] < y0) y0 = w[1]; if (w[1] > y1) y1 = w[1];
    }
    p.box = [x0, y0, x1, y1];
  }
  L = { tiles, places, meshes: new Map(), regions: new Map() };
  return L;
}
// glTF local d'un decor -> monde
function place(p, gx, gy, gz) {
  const qx = p.qx || 0, qy = p.qy || 0, qz = p.qz || 0, qw = p.qw === undefined ? 1 : p.qw;
  const vx = 100 * gx * (p.sx || 1), vy = 100 * gz * (p.sy || 1), vz = 100 * gy * (p.sz || 1);
  const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
  return [vx + qw * tx + (qy * tz - qz * ty) + p.x, vy + qw * ty + (qz * tx - qx * tz) + p.y, vz + qw * tz + (qx * ty - qy * tx) + p.z];
}
const glb = (file) => { if (!L.meshes.has(file)) L.meshes.set(file, lireGlb(file)); return L.meshes.get(file); };

// --- regions ---------------------------------------------------------------------------------------------------------------
// region (i, j) : terrain et rochers qui la touchent ; source de chaque triangle (0 = terrain, sinon nom du maillage)
function construireRegion(i, j) {
  init();
  const x0 = i * REG - 200, y0 = j * REG - 200, x1 = x0 + REG + 400, y1 = y0 + REG + 400;
  const pos = [], src = [], noms = ['Landscape'];
  const ajoute = (W, I, flip, s) => {
    for (let k = 0; k < I.length; k += 3) {
      const a = 3 * I[k], b = 3 * I[k + (flip ? 2 : 1)], c = 3 * I[k + (flip ? 1 : 2)];
      if (Math.max(W[a], W[b], W[c]) < x0 || Math.min(W[a], W[b], W[c]) > x1 || Math.max(W[a + 1], W[b + 1], W[c + 1]) < y0 || Math.min(W[a + 1], W[b + 1], W[c + 1]) > y1) continue;
      pos.push(W[a], W[a + 1], W[a + 2], W[b], W[b + 1], W[b + 2], W[c], W[c + 1], W[c + 2]);
      src.push(s);
    }
  };
  // terrain : (x, y, z) glTF -> (x, z, y) monde, un echange d'axes : faces retournees
  for (const t of L.tiles) {
    if (t.worldMaxX - OFF < x0 || t.worldMinX - OFF > x1 || t.worldMaxY - OFF < y0 || t.worldMinY - OFF > y1) continue;
    const g = glb(path.join(A, 'landscape', 'glb', t.tile + '.glb')), P = g.positions;
    let mnx = Infinity, mnz = Infinity;
    for (let k = 0; k < P.length; k += 3) { if (P[k] < mnx) mnx = P[k]; if (P[k + 2] < mnz) mnz = P[k + 2]; }
    const W = new Float32Array(P.length);
    for (let k = 0; k < P.length; k += 3) { W[k] = S * (P[k] - mnx) + t.worldMinX - OFF; W[k + 1] = S * (P[k + 2] - mnz) + t.worldMinY - OFF; W[k + 2] = S * P[k + 1] + DZ_TERRAIN; }
    ajoute(W, g.indices, true, 0);
  }
  // rochers : echange d'axes et echelle negative eventuelle
  for (const p of L.places) {
    const [bx0, by0, bx1, by1] = p.box;
    if (bx1 < x0 || bx0 > x1 || by1 < y0 || by0 > y1) continue;
    const g = glb(path.join(A, 'scenery', LOD, p.mesh + '.glb')), P = g.positions, W = new Float32Array(P.length);
    for (let k = 0; k < P.length; k += 3) { const w = place(p, P[k], P[k + 1], P[k + 2]); W[k] = w[0]; W[k + 1] = w[1]; W[k + 2] = w[2]; }
    noms.push(p.mesh);
    ajoute(W, g.indices, Math.sign((p.sx || 1) * (p.sy || 1) * (p.sz || 1)) > 0, noms.length - 1);
  }
  const ntri = src.length;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
  // index explicite : l'index de recherche reordonne les triangles, la source suit par le premier sommet
  const index = new Uint32Array(ntri * 3);
  for (let k = 0; k < index.length; k++) index[k] = k;
  geom.setIndex(new THREE.BufferAttribute(index, 1));
  return { bvh: ntri ? new MeshBVH(geom) : null, geom, src: Uint16Array.from(src), noms, ntri };
}
// fichier : [longueur de l'en-tete][en-tete JSON][tampons alignes sur 8 octets]
const fichier = (i, j) => path.join(DREG, i + '_' + j + '.bin');
function ecrireRegion(i, j, R) {
  const s = R.bvh ? MeshBVH.serialize(R.bvh, { cloneBuffers: false }) : { roots: [], index: R.geom.index.array, indirectBuffer: null };
  const parts = [['pos', R.geom.attributes.position.array], ['src', R.src], ['index', s.index], ...s.roots.map((r, k) => ['root' + k, new Uint8Array(r)])];
  const head = Buffer.from(JSON.stringify({ v: VERSION, bvh: s.version, noms: R.noms, ntri: R.ntri, parts: parts.map(([n, a]) => [n, a.constructor.name, a.byteLength]) }));
  const pad = (n) => (8 - (n % 8)) % 8;
  const bufs = [Buffer.alloc(4), head, Buffer.alloc(pad(4 + head.length))];
  bufs[0].writeUInt32LE(head.length);
  for (const [, a] of parts) { bufs.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.alloc(pad(a.byteLength))); }
  const tmp = fichier(i, j) + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, Buffer.concat(bufs));
  fs.renameSync(tmp, fichier(i, j));
}
const TYPES = { Float32Array, Uint16Array, Uint32Array, Uint8Array };
function lireRegion(i, j) {
  const f = fichier(i, j);
  if (!fs.existsSync(f)) return null;
  const b = fs.readFileSync(f), hl = b.readUInt32LE(0), h = JSON.parse(b.toString('utf8', 4, 4 + hl));
  if (h.v !== VERSION) return null;
  let off = 4 + hl; off += (8 - (off % 8)) % 8;
  const parts = {};
  for (const [n, t, len] of h.parts) { const ab = new ArrayBuffer(len); new Uint8Array(ab).set(b.subarray(off, off + len)); parts[n] = new TYPES[t](ab); off += len + ((8 - (len % 8)) % 8); }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(parts.pos, 3));
  geom.setIndex(new THREE.BufferAttribute(parts.index, 1));
  const roots = Object.keys(parts).filter((n) => /^root\d+$/.test(n)).sort((a, c) => Number(a.slice(4)) - Number(c.slice(4))).map((n) => parts[n].buffer);
  // version du format de three-mesh-bvh : sans elle, deserialize croit a un ancien format et le convertit (lent)
  const bvh = h.ntri ? MeshBVH.deserialize({ version: h.bvh, roots, index: parts.index, indirectBuffer: null }, geom, { setIndex: false }) : null;
  return { bvh, geom, src: parts.src, noms: h.noms, ntri: h.ntri };
}
function region(i, j) {
  if (!L) init();
  const key = i + ',' + j;
  if (L.regions.has(key)) return L.regions.get(key);
  let t0 = Date.now(), R = lireRegion(i, j);
  if (R) { stats.lues++; stats.lecture += Date.now() - t0; } else {
    R = construireRegion(i, j);
    stats.construites++; stats.construction += Date.now() - t0;
    ecrireRegion(i, j, R);
  }
  L.regions.set(key, R);
  stats.regions++; stats.triangles += R.ntri;
  return R;
}
const ri = (v) => Math.floor(v / REG);
const regionsBoite = (x0, y0, x1, y1) => { const out = []; for (let i = ri(Math.min(x0, x1)); i <= ri(Math.max(x0, x1)); i++) for (let j = ri(Math.min(y0, y1)); j <= ri(Math.max(y0, y1)); j++) out.push([i, j]); return out; };

// --- rayons ----------------------------------------------------------------------------------------------------------------
const ray = new THREE.Ray();
// premier contact d'un segment (faces tournees vers lui), dans les regions qu'il traverse
function premier(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return null;
  const Rs = regionsBoite(from.x, from.y, to.x, to.y).map(([i, j]) => region(i, j));
  const t0 = Date.now();
  stats.rayons++;
  ray.origin.set(from.x, from.y, from.z); ray.direction.set(dx / len, dy / len, dz / len);
  let best = null;
  for (const R of Rs) {
    if (!R.bvh) continue;
    let h;
    if (SANS_CIMES) { h = null; for (const c of R.bvh.raycast(ray, THREE.FrontSide, 0, len)) if (!cime(R, c.faceIndex) && (!h || c.distance < h.distance)) h = c; }
    else h = R.bvh.raycastFirst(ray, THREE.FrontSide, 0, len);
    if (h && (!best || h.distance < best.distance)) { best = h; best.R = R; }
  }
  stats.rayonsMs += Date.now() - t0;
  if (!best) return null;
  const v = best.R.geom.index.array[best.faceIndex * 3], s = best.R.src[Math.floor(v / 3)], nom = best.R.noms[s];
  return { point: best.point, distance: best.distance, normal: best.face ? best.face.normal : null, dir: ray.direction.clone(),
    component: s === 0 ? { path: 'Landscape.LandscapeComponent', cls: 'LandscapeComponent' } : { path: 'Decor.' + nom, cls: 'StaticMeshComponent' } };
}
// --- boites --------------------------------------------------------------------------------------------------------------
// Boite orientee comme celle du jeu (sweepRotation) : axe X le long du trajet (lacet, tangage), Y en travers a
// l'horizontale, Z vers le haut ; tout triangle qui la touche compte (une boite qui part dans la roche la touche aussitot,
// comme en jeu au depart d'un balayage)
const obb = new OrientedBox(), mat = new THREE.Matrix4(), bmin = new THREE.Vector3(), bmax = new THREE.Vector3(), tmp = new THREE.Vector3();
function boiteTouche(c, half, yawDeg, pitchDeg) {
  const y = (yawDeg * Math.PI) / 180, p = (pitchDeg * Math.PI) / 180, cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p);
  mat.set(cp * cy, -sy, -sp * cy, c.x, cp * sy, cy, -sp * sy, c.y, sp, 0, cp, c.z, 0, 0, 0, 1);
  bmin.set(-half.x, -half.y, -half.z); bmax.set(half.x, half.y, half.z);
  obb.set(bmin, bmax, mat); obb.needsUpdate = true; obb.update();
  const r = Math.hypot(half.x, half.y, half.z);
  for (const [i, j] of regionsBoite(c.x - r, c.y - r, c.x + r, c.y + r)) {
    const R = region(i, j);
    if (!R.bvh) continue;
    let hit = null;
    R.bvh.shapecast({
      intersectsBounds: (box) => obb.intersectsBox(box),
      intersectsTriangle: (tri, ti) => { if (!cime(R, ti) && obb.intersectsTriangle(tri)) { hit = { R, ti, tri: tri.clone() }; return true; } return false; },
    });
    if (hit) return hit;
  }
  return null;
}
// balayage d'une boite de from a to : positions espacees de 1,5 demi-longueur (les boites se recouvrent), premier contact
// affine par dichotomie (5 cm) ; centre de la boite au contact, point touche le plus proche, source
function balayer(from, to, half, yaw, pitch) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz), h = Math.hypot(dx, dy);
  const Y = yaw != null ? yaw : (h > 1e-6 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0);
  const P = pitch != null ? pitch : (h > 1e-6 || Math.abs(dz) > 1e-6 ? (Math.atan2(dz, h) * 180) / Math.PI : 0);
  const at = (t) => ({ x: from.x + dx * t, y: from.y + dy * t, z: from.z + dz * t });
  const n = Math.max(1, Math.ceil(len / Math.max(5, 1.5 * half.x)));
  let libre = -1, touche = null, tTouche = null;
  for (let k = 0; k <= n; k++) { const t = k / n, hh = boiteTouche(at(t), half, Y, P); stats.boites++; if (hh) { touche = hh; tTouche = t; break; } libre = t; }
  if (!touche) return null;
  if (libre >= 0) {
    let a = libre, b = tTouche;
    while ((b - a) * len > 5) { const m = (a + b) / 2, hh = boiteTouche(at(m), half, Y, P); stats.boites++; if (hh) { b = m; touche = hh; } else a = m; }
    tTouche = b;
  }
  const centre = at(tTouche), impact = touche.tri.closestPointToPoint(tmp.set(centre.x, centre.y, centre.z), new THREE.Vector3());
  const v = touche.R.geom.index.array[touche.ti * 3], s = touche.R.src[Math.floor(v / 3)];
  return { location: centre, impact, component: s === 0 ? { path: 'Landscape.LandscapeComponent', cls: 'LandscapeComponent' } : { path: 'Decor.' + touche.R.noms[s], cls: 'StaticMeshComponent' } };
}
stats.boites = 0;

const r0 = (v) => ({ x: Math.round(v.x), y: Math.round(v.y), z: Math.round(v.z) });
const dessus = (x, y, zTop, zBottom) => { const h = premier({ x, y, z: zTop }, { x, y, z: zBottom }); return h ? Math.round(h.point.z) : null; };
const grille = (x0, y0, nx, ny, step, zTop, zBottom) => { const z = new Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = dessus(x0 + i * step, y0 + j * step, zTop, zBottom); return z; };

// --- fils de calcul --------------------------------------------------------------------------------------------------------
// Le 11/11/2026, le jeu a plante (assertion dans un fil d'arriere-plan du moteur) pendant un essai a 16 fils qui chargeait
// la machine : lien non prouve, mais 8 fils au plus par defaut et priorite basse, pour laisser sa place au jeu
let pool = null;
const NFILS = Math.max(1, Math.min(os.cpus().length - 4, Number(process.env.GEO_FILS) || 8));
const priorite = () => { try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* sans effet */ } };
priorite();
function fils() {
  if (pool) return pool;
  pool = { libres: [], attente: [], tous: [] };
  for (let k = 0; k < NFILS; k++) {
    const w = new Worker(__filename, { workerData: { geoFil: true }, env: process.env });
    w.unref();
    w.on('message', (m) => { const cb = w.cb; w.cb = null; pool.libres.push(w); suivant(); cb(m); });
    // fil mort : retire du lot, sa tache en echec (sinon elle attendrait pour toujours)
    w.on('error', (e) => { const cb = w.cb; w.cb = null; pool.tous = pool.tous.filter((x) => x !== w); pool.libres = pool.libres.filter((x) => x !== w); if (process.env.GEO_PROFIL) console.error('geo : fil en erreur :', e.message); if (cb) cb({ erreur: e.message }); });
    pool.tous.push(w); pool.libres.push(w);
  }
  return pool;
}
function suivant() {
  while (pool.libres.length && pool.attente.length) { const w = pool.libres.pop(), [tache, cb] = pool.attente.shift(); w.cb = cb; w.postMessage(tache); }
  // plus rien a faire : les fils s'arretent (ils retenaient le processus apres la fin du traceur, 11/11/2026)
  if (!pool.attente.length && pool.libres.length === pool.tous.length) {
    const p = pool;
    setTimeout(() => { if (pool === p && !p.attente.length && p.libres.length === p.tous.length) { pool = null; for (const w of p.tous) w.terminate(); } }, 500).unref();
  }
}
const executer = (tache) => new Promise((ok, ko) => { fils(); pool.attente.push([tache, (m) => (m && m.erreur ? ko(new Error(m.erreur)) : ok(m))]); suivant(); });
// regions absentes du disque : construites en parallele
async function preparer(regs) {
  init();
  const manque = regs.filter(([i, j]) => !L.regions.has(i + ',' + j) && !fs.existsSync(fichier(i, j)));
  if (manque.length < 2) return;
  const t0 = Date.now();
  await Promise.all(manque.map(([i, j]) => executer({ type: 'construire', i, j })));
  stats.construites += manque.length; stats.construction += Date.now() - t0;
  if (process.env.GEO_PROFIL) console.error('geo :', manque.length, 'regions construites en parallele en', Date.now() - t0, 'ms');
}
if (!isMainThread && workerData && workerData.geoFil) {
  priorite();
  parentPort.on('message', (m) => {
    try {
      if (m.type === 'construire') { ecrireRegion(m.i, m.j, construireRegion(m.i, m.j)); parentPort.postMessage({ ok: true }); }
      else if (m.type === 'grille') parentPort.postMessage({ z: grille(m.x0, m.y0, m.nx, m.ny, m.step, m.zTop, m.zBottom) });
      else if (m.type === 'points') parentPort.postMessage({ z: m.points.map((p) => dessus(p.x, p.y, m.zTop, m.zBottom)) });
    } catch (e) { parentPort.postMessage({ erreur: e.message }); }
  });
}

// --- appels de l'agent -----------------------------------------------------------------------------------------------------
const GRAND = 20000; // points : au-dela, releve partage entre les fils
let sources = [];
const IMPL = {
  // meme regle que naturalTop : premier relief ou rocher en descendant de zTop (rien n'est construit ici)
  async relief(x0, y0, nx, ny, step, zTop, zBottom) {
    await preparer(regionsBoite(x0, y0, x0 + (nx - 1) * step, y0 + (ny - 1) * step));
    let z;
    if (nx * ny < GRAND) z = grille(x0, y0, nx, ny, step, zTop, zBottom);
    else {
      const rows = Math.max(1, Math.ceil(ny / (NFILS * 4)));
      const parts = [];
      for (let j = 0; j < ny; j += rows) parts.push(executer({ type: 'grille', x0, y0: y0 + j * step, nx, ny: Math.min(rows, ny - j), step, zTop, zBottom }));
      z = (await Promise.all(parts)).flatMap((r) => r.z);
    }
    return { x0, y0, nx, ny, step, z, skipped: {}, foliageIgnored: true };
  },
  async reliefPoints(points, zTop, zBottom) {
    if (!points.length) return { z: [], skipped: {} };
    // bornes par une boucle : Math.min(...) sur un million de points depasse la pile
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of points) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
    await preparer(regionsBoite(x0, y0, x1, y1));
    if (points.length < GRAND) return { z: points.map((p) => dessus(p.x, p.y, zTop, zBottom)), skipped: {} };
    const n = Math.ceil(points.length / (NFILS * 4)), parts = [];
    for (let k = 0; k < points.length; k += n) parts.push(executer({ type: 'points', points: points.slice(k, k + n), zTop, zBottom }));
    return { z: (await Promise.all(parts)).flatMap((r) => r.z), skipped: {} };
  },
  // balayage d'une boite : petite boite (sondes de surplomb, 10 cm) = rayon de son centre, centre au contact recule de la
  // demi-longueur ; plus grande (gabarit de valider) : boite orientee balayee contre les triangles (balayer)
  sweeps(items) {
    return items.map(({ from, to, half, yaw, pitch }) => {
      if (half && Math.max(half.x, half.y, half.z) > 20) {
        const b = balayer(from, to, half, yaw, pitch);
        return b ? { hit: true, location: r0(b.location), impact: r0(b.impact), normal: null, component: b.component } : { hit: false };
      }
      const h = premier(from, to);
      if (!h) return { hit: false };
      const back = (half && half.x) || 0;
      return { hit: true, location: r0({ x: h.point.x - h.dir.x * back, y: h.point.y - h.dir.y * back, z: h.point.z - h.dir.z * back }), impact: r0(h.point),
        normal: h.normal ? { x: h.normal.x, y: h.normal.y, z: h.normal.z } : null, component: h.component };
    });
  },
  rays(segments) { return segments.map(({ from, to }) => { const h = premier(from, to); return h ? { hit: true, location: r0(h.point), component: h.component } : { hit: false }; }); },
  ground(x, y, zTop, zBottom) { const h = premier({ x, y, z: zTop }, { x, y, z: zBottom }); return h ? h.point.z : null; },
  // mailles d'une grille (cellule (i, j) entre les points (i, j) et (i + 1, j + 1)) que touche l'emprise au sol d'un rocher :
  // bornes de son maillage, son niveau de detail le plus grossier (utilisateur, 11/11/2026 : « fais affiner la recherche
  // avec les LOD autour des rochers »)
  rochesMasque(x0, y0, nx, ny, step) {
    init();
    const out = new Set(), x1 = x0 + (nx - 1) * step, y1 = y0 + (ny - 1) * step;
    for (const p of L.places) {
      const [bx0, by0, bx1, by1] = p.box;
      if (bx1 < x0 || bx0 > x1 || by1 < y0 || by0 > y1) continue;
      const i0 = Math.max(0, Math.floor((bx0 - x0) / step)), i1 = Math.min(nx - 2, Math.floor((bx1 - x0) / step));
      const j0 = Math.max(0, Math.floor((by0 - y0) / step)), j1 = Math.min(ny - 2, Math.floor((by1 - y0) / step));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.add(j * nx + i);
    }
    return [...out];
  },
  // tout est deja la : les sources ajoutees sont aussitot « chargees »
  streamingSourceAdd(points) { sources = points.map((_, k) => 'geo:' + k); return sources; },
  streamingSources() { return sources.map((p) => ({ path: p, completed: true })); },
  streamingSourceRemove() { return true; },
  // --- batiments : base de l'usine (base.js : releve d'une sauvegarde, suivi du journal), meme forme qu'en jeu ----------
  // (utilisateur, 11/11/2026 : « pour les batiments tu as tout dans la base normalement »). Pieces en place seulement.
  scan(kind, center, radius, limit, opts) {
    if (kind !== 'FGBuildable' || (opts && (opts.tag || opts.tags || opts.machine)) || !base()) return JEU;
    const c = center || { x: 0, y: 0, z: 0 }, r = radius || 0;
    const rows = req('scan', 'select path, classe, x, y, z, cap from piece where retire_t is null and x between ? and ? and y between ? and ?').all(c.x - r, c.x + r, c.y - r, c.y + r);
    const items = [];
    for (const p of rows) {
      const d = Math.hypot(p.x - c.x, p.y - c.y, (p.z || 0) - (c.z || 0));
      if (d <= r) items.push({ path: p.path, class: p.classe, location: { x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z || 0) }, yaw: Math.round(p.cap || 0), distance: Math.round(d) });
    }
    items.sort((a, b) => a.distance - b.distance);
    return { origin: c, total: req('total', 'select count(*) n from piece where retire_t is null').get().n, inRadius: items.length, items: items.slice(0, limit || 50) };
  },
  pose(p) {
    const r = base() && req('pose', 'select classe, x, y, z, cap from piece where path = ? and retire_t is null').get(p);
    if (!r || r.x === null) return JEU;
    return { class: r.classe, location: { x: r.x, y: r.y, z: r.z }, rotation: { pitch: 0, yaw: r.cap || 0, roll: 0 } };
  },
  // courbe (mSplineData) et sommet d'ascenseur (mTopTransform) ; tout autre champ : le jeu
  dump(p, depth, limit, only) {
    if (!Array.isArray(only) || only.length !== 1 || !base()) return JEU;
    const r = req('courbe', 'select points, haut from courbe where piece = ?').get(p);
    const v = (a, k) => ({ X: a[k], Y: a[k + 1], Z: a[k + 2] });
    if (only[0] === 'mSplineData' && r && r.points) return { mSplineData: JSON.parse(r.points).map((a) => ({ Location: v(a, 0), ArriveTangent: v(a, 3), LeaveTangent: v(a, 6) })) };
    if (only[0] === 'mTopTransform' && r && r.haut) return { mTopTransform: { Translation: v(JSON.parse(r.haut), 0) } };
    return JEU;
  },
  lightweight(cls, center, radius) {
    if (!base()) return JEU;
    const k = String(cls).split('.').pop(), c = center || { x: 0, y: 0, z: 0 }, r = radius || 0;
    const rows = req('leger', 'select idx, x, y, z from leger where classe = ? and x between ? and ? and y between ? and ?').all(k, c.x - r, c.x + r, c.y - r, c.y + r);
    const items = rows.filter((l) => Math.hypot(l.x - c.x, l.y - c.y, l.z - (c.z || 0)) <= r).map((l) => ({ index: l.idx, location: { x: Math.round(l.x), y: Math.round(l.y), z: Math.round(l.z) } }));
    return { count: req('nleger', 'select count(*) n from leger where classe = ?').get(k).n, items };
  },
};
// base de l'usine (absente : batiments lus en jeu) ; requetes preparees une fois (preparees a chaque appel : 16 s sur
// 28 pour les obstacles d'une zone de 400 m, 11/11/2026)
let BDD;
const REQ = {};
const req = (k, sql) => REQ[k] || (REQ[k] = base().prepare(sql));
function base() {
  if (BDD === undefined) { const U = require('./usine-db'); BDD = U.exists() ? U.open() : null; }
  return BDD;
}
const JEU = Symbol('jeu'); // reponse a demander au jeu
stats.jeu = {}; // appels renvoyes au jeu, par fonction
async function call(fn, ...args) {
  if (IMPL[fn]) { const r = await IMPL[fn](...args); if (r !== JEU) return r; }
  stats.jeu[fn] = (stats.jeu[fn] || 0) + 1;
  return require('./client').call(fn, ...args); // connecteurs, et ce que la base ne connait pas : le jeu
}
if (process.env.GEO_PROFIL) process.on('exit', () => console.error('geo : appels renvoyes au jeu', JSON.stringify(stats.jeu), '; rayons', stats.rayons));

module.exports = { call, stats, region, premier, init, preparer, regionsBoite };
