// Traceur 3D de convoyeurs en l'air (couloir principal du nucleaire, 30/10/2026 ; utilisateur : « go » pour un traceur
// des raccords, au sud du couloir ou une vingtaine de lignes arrivent serrees). Le trace suit le montage de trajet()
// (module-nuke1.js), deja pose et verifie en jeu : relais en l'air (fusionneurs) aux virages et aux bouts des
// ascenseurs, convoyeurs droits et a plat entre eux, sur x ou sur y, ascenseurs verticaux pour changer de hauteur
// (regle de l'utilisateur : « lignes a plat et ascenseurs plutot que de longues rampes »), 8 m de convoyeur au moins
// entre deux relais. Recherche A* sur une grille de 4 m en plan et de 2 m en hauteur.
// Cases bloquees : obstacles lus par tracer.js (batiments, convoyeurs, tuyaux, ascenseurs, sans les pieces ignorees),
// cases reservees (lignes deja tracees et leurs voisines au meme etage, zones donnees). Un relais (fusionneur, 4 x 4 x
// 2,6 m) ne se pose pas a 2 m au-dessus ou au-dessous d'une ligne deja tracee, et en interdit autant aux suivantes ; une
// ligne d'un autre etage peut passer 2 m au-dessus ou au-dessous d'un convoyeur, comme dans une pile.
'use strict';
const T = require('./tracer');

const CELL = 400, DZ = 200, MAXRUN = 4400, TURN = 10, LIFT = 20;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // E, S, O, N (y + : sud)
const NOMS = ['E', 'S', 'O', 'N'];
const dirOf = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3));

class Tas {
  constructor() { this.a = []; }
  push(x) { const a = this.a; a.push(x); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= x.f) break; a[i] = a[p]; i = p; } a[i] = x; }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].f < a[c].f) c++; if (a[c].f >= last.f) break; a[i] = a[c]; i = c; } a[i] = last; }
    return top;
  }
  get size() { return this.a.length; }
}

// Monde : boite, relief, obstacles indexes, cases reservees (interdites) et occupees (cases des lignes tracees).
// box en uu : { x0, y0, x1, y1, z0, z1 }
async function monde(box, ignore) {
  const R = await T.relief({ x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 }, 800);
  const near = T.index(await T.obstacles({ x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 }, ignore || new Set()));
  return { box, W: { relief: R, near }, cache: new Map(), reserve: new Set(), occupe: new Set(), relais: new Set() };
}
const cle = (i, j, k) => i + ',' + j + ',' + k;
const pos = (M, i, j, k) => ({ x: M.box.x0 + i * CELL, y: M.box.y0 + j * CELL, z: M.box.z0 + k * DZ });
const cell = (M, p) => ({ i: Math.round((p.x - M.box.x0) / CELL), j: Math.round((p.y - M.box.y0) / CELL), k: Math.round((p.z - M.box.z0) / DZ) });
const dans = (M, i, j, k) => i >= 0 && j >= 0 && k >= 0 && M.box.x0 + i * CELL <= M.box.x1 && M.box.y0 + j * CELL <= M.box.y1 && M.box.z0 + k * DZ <= M.box.z1;
// premier obstacle touche par des colonnes (decalages en plan) de z + b a z + h, ou null ; memorise par case et gabarit
function touche(M, sorte, i, j, k, ofs, b, h) {
  const c = sorte + cle(i, j, k);
  if (M.cache.has(c)) return M.cache.get(c);
  const p = pos(M, i, j, k);
  let hit = null;
  for (const [ox, oy] of ofs) { hit = T.hitColumn(M.W, p.x + ox, p.y + oy, p.z + b, p.z + h, p.z + b); if (hit) break; }
  M.cache.set(c, hit);
  return hit;
}
const CROIX = (r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]];
const CARRE = (r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [r, -r], [-r, r], [-r, -r]];
// convoyeur : 1,2 m autour de l'axe, de 0,8 m sous a 1,2 m au-dessus
const libre = (M, i, j, k) => dans(M, i, j, k) && !M.reserve.has(cle(i, j, k)) && !touche(M, 'c', i, j, k, CROIX(120), -80, 120);
// relais (fusionneur) : sa boite, et aucune ligne tracee 2 m au-dessus ou au-dessous
const relaisOk = (M, i, j, k) => !touche(M, 'r', i, j, k, CARRE(180), -140, 140) && !M.occupe.has(cle(i, j, k - 1)) && !M.occupe.has(cle(i, j, k + 1));
// colonne d'ascenseur : il monte a cote des connecteurs des relais (2 a 3 m de leur centre, cote choisi a la pose)
const colonneOk = (M, i, j, k) => dans(M, i, j, k) && !M.reserve.has(cle(i, j, k)) && !touche(M, 'a', i, j, k, CROIX(260), -100, 100);
const why = (M, i, j, k) => (M.reserve.has(cle(i, j, k)) ? 'reserve' : M.cache.get('c' + cle(i, j, k)) || 'hors boite');

// Approche : cases du convoyeur que la pile posera du relais d'arrivee (i, j, k ; sortie vers sens) a sa colonne
// (courbe d'Hermite de pile-convoyeurs.js, tangentes de la longueur de la corde ; colonne { x, y, d : sens de la pile })
function approche(M, i, j, k, sens, col) {
  const p0 = pos(M, i, j, k), [ax, ay] = DIRS[sens], len = Math.hypot(col.x - p0.x, col.y - p0.y), out = new Map();
  const n = Math.ceil(len / 100);
  for (let s = 0; s <= n; s++) {
    const t = s / n, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
    const x = h[0] * p0.x + h[1] * ax * len + h[2] * col.x + h[3] * col.d.x * len, y = h[0] * p0.y + h[1] * ay * len + h[2] * col.y + h[3] * col.d.y * len;
    // les 3 derniers metres touchent la piece d'arrivee (repartiteur existant de l'epine, par exemple) : pas comptes
    if (Math.hypot(col.x - x, col.y - y) < 300) continue;
    const q = cell(M, { x, y, z: p0.z });
    out.set(cle(q.i, q.j, k), { i: q.i, j: q.j, k, x, y });
  }
  return [...out.values()];
}
// approche libre : pas d'obstacle sur le convoyeur, aucune autre ligne a son etage, aucun relais 2 m dessus ou dessous
// (les zones reservees du tronc ne comptent pas : c'est la qu'elle passe)
const approcheOk = (M, A) => A.every((q) => !T.hitColumn(M.W, q.x, q.y, pos(M, 0, 0, q.k).z - 80, pos(M, 0, 0, q.k).z + 120, pos(M, 0, 0, q.k).z - 80)
  && !M.occupe.has(cle(q.i, q.j, q.k)) && !M.relais.has(cle(q.i, q.j, q.k - 1)) && !M.relais.has(cle(q.i, q.j, q.k + 1)));

// A* : dep { x, y, z, cap } (relais existant ou repartiteur de coupe, sortie vers cap, indice de DIRS) ; but { x0, x1,
// y0, y1, z, sortie, col } (dernier relais dans la boite, a l'altitude z, sortie vers sortie, approche libre jusqu'a la
// colonne col { x, y, d })
function route(M, dep, but, opts = {}) {
  const s = cell(M, dep);
  const g = { i0: Math.ceil((but.x0 - M.box.x0) / CELL), i1: Math.floor((but.x1 - M.box.x0) / CELL), j0: Math.ceil((but.y0 - M.box.y0) / CELL), j1: Math.floor((but.y1 - M.box.y0) / CELL), k: Math.round((but.z - M.box.z0) / DZ) };
  const dist = (a, lo, hi) => (a < lo ? lo - a : a > hi ? a - hi : 0);
  const h = (i, j, k) => (dist(i, g.i0, g.i1) + dist(j, g.j0, g.j1)) * CELL / 100 + (k !== g.k ? LIFT : 0);
  // le relais d'arrivee sort vers but.sortie : on n'y arrive pas en marchant dans le sens oppose
  const appr = new Map();
  const fin = (c) => {
    if (!(c.i >= g.i0 && c.i <= g.i1 && c.j >= g.j0 && c.j <= g.j1 && c.k === g.k && c.l >= 2 && c.d !== (but.sortie + 2) % 4 && relaisOk(M, c.i, c.j, c.k))) return false;
    const key = cle(c.i, c.j, c.k);
    if (!appr.has(key)) appr.set(key, approcheOk(M, approche(M, c.i, c.j, c.k, but.sortie, but.col)));
    return appr.get(key);
  };
  const open = new Tas(), best = new Map(), from = new Map();
  const sk = (n) => n.i + ',' + n.j + ',' + n.k + ',' + n.d + ',' + n.l;
  // relais de coupe hors de la grille : si la case de depart est en arriere de lui, une case de plus avant le premier
  // relais (8 m de convoyeur au moins)
  const [ax, ay] = DIRS[dep.cap], p0 = pos(M, s.i, s.j, s.k), recul = (p0.x - dep.x) * ax + (p0.y - dep.y) * ay < -1;
  const start = { i: s.i, j: s.j, k: s.k, d: dep.cap, l: recul ? -1 : 0, g: 0 };
  start.f = h(s.i, s.j, s.k);
  open.push(start); best.set(sk(start), 0);
  let n = 0;
  const MAXN = opts.max || 600000;
  while (open.size && n++ < MAXN) {
    const c = open.pop();
    if (c.g > best.get(sk(c))) continue;
    if (fin(c)) {
      const path = [];
      for (let x = c; x; x = from.get(sk(x))) path.unshift(x);
      return { path, explores: n };
    }
    const next = [];
    // a plat : tout droit, ou virage de 90 deg sur un relais (8 m au moins depuis le precedent) ; au pied ou en haut
    // d'un ascenseur, n'importe quel sens (le cote de l'ascenseur se choisit a la pose)
    for (const nd of c.d < 0 ? [0, 1, 2, 3] : [c.d, (c.d + 1) % 4, (c.d + 3) % 4]) {
      const turn = c.d >= 0 && nd !== c.d;
      if (turn && (c.l < 2 || !relaisOk(M, c.i, c.j, c.k))) continue;
      const [dx, dy] = DIRS[nd], ni = c.i + dx, nj = c.j + dy;
      if (!libre(M, ni, nj, c.k)) continue;
      next.push({ i: ni, j: nj, k: c.k, d: nd, l: turn || c.d < 0 ? 1 : Math.min(c.l + 1, 2), g: c.g + CELL / 100 + (turn ? TURN : 0) });
    }
    // ascenseur vertical de 4 a 48 m, entre deux relais
    if (c.l >= 2 && relaisOk(M, c.i, c.j, c.k)) {
      for (const sg of [-1, 1]) {
        for (let m = 1; m <= 24; m++) {
          const nk = c.k + sg * m;
          if (!colonneOk(M, c.i, c.j, nk)) break;
          if (m >= 2 && libre(M, c.i, c.j, nk) && relaisOk(M, c.i, c.j, nk)) next.push({ i: c.i, j: c.j, k: nk, d: -1, l: 0, g: c.g + LIFT + m * DZ / 100 * 0.5, lift: true });
        }
      }
    }
    for (const x of next) {
      const key = sk(x);
      if (best.has(key) && best.get(key) <= x.g) continue;
      best.set(key, x.g); from.set(key, c);
      x.f = x.g + h(x.i, x.j, x.k);
      open.push(x);
    }
  }
  const [dx, dy] = DIRS[dep.cap];
  throw new Error('aucun chemin (' + n + ' cases explorees ; sortie du relais de coupe : ' + [1, 2].map((t) => why(M, s.i + dx * t, s.j + dy * t, s.k)).join(', ') + ')');
}

// Relais du chemin (sans le depart, deja pose) : virages, haut et bas des ascenseurs, arrivee ; puis relais
// intermediaires sur les lignes droites de plus de 44 m, places ou aucune ligne tracee ne passe 2 m dessus ou dessous.
// Chaque relais : { x, y, z, lift (bas ou haut d'ascenseur atteint par l'ascenseur), i, j, k }
function relais(M, path) {
  const R = [];
  for (let n = 1; n < path.length; n++) {
    const c = path[n], nx = path[n + 1];
    if (n === path.length - 1 || c.lift || nx.lift || (c.d >= 0 && nx.d !== c.d)) R.push({ ...pos(M, c.i, c.j, c.k), lift: !!c.lift, i: c.i, j: c.j, k: c.k });
  }
  const s = path[0], out = [];
  let prev = { ...pos(M, s.i, s.j, s.k), i: s.i, j: s.j, k: s.k };
  for (const b of R) {
    const len = Math.abs(b.i - prev.i) + Math.abs(b.j - prev.j);
    if (!b.lift && len * CELL > MAXRUN) {
      const nb = Math.ceil((len * CELL) / MAXRUN) - 1, di = Math.sign(b.i - prev.i), dj = Math.sign(b.j - prev.j);
      for (let q = 1; q <= nb; q++) {
        const t0 = Math.round((len * q) / (nb + 1));
        // decalage de 0, +-1, +-2 cases autour de la position reguliere ; 8 m des relais voisins au moins
        const t = [0, 1, -1, 2, -2].map((o) => t0 + o).find((t) => t >= 2 && t <= len - 2 && relaisOk(M, prev.i + di * t, prev.j + dj * t, b.k));
        if (t == null) throw new Error('pas de place pour un relais entre ' + [prev.x, prev.y].join(',') + ' et ' + [b.x, b.y].join(','));
        const i = prev.i + di * t, j = prev.j + dj * t;
        out.push({ ...pos(M, i, j, b.k), lift: false, i, j, k: b.k });
      }
    }
    out.push(b);
    prev = b;
  }
  return out;
}

// reserve un chemin trace : cases du chemin et voisines au meme etage, colonnes des ascenseurs et leurs voisines,
// 2 m au-dessus et au-dessous des relais ; cases occupees : celles du chemin et des ascenseurs
function reserver(M, path, pts, but) {
  const voisins = (i, j, k) => { for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) M.reserve.add(cle(i + di, j + dj, k)); };
  if (but) { const f = path[path.length - 1]; for (const q of approche(M, f.i, f.j, f.k, but.sortie, but.col)) { voisins(q.i, q.j, q.k); M.occupe.add(cle(q.i, q.j, q.k)); } }
  for (const p of pts) M.relais.add(cle(p.i, p.j, p.k));
  for (let n = 0; n < path.length; n++) {
    const c = path[n];
    voisins(c.i, c.j, c.k); M.occupe.add(cle(c.i, c.j, c.k));
    if (c.lift) {
      const a = path[n - 1];
      for (let k = Math.min(a.k, c.k); k <= Math.max(a.k, c.k); k++) { voisins(c.i, c.j, k); M.occupe.add(cle(c.i, c.j, k)); }
    }
  }
  for (const p of pts) { M.reserve.add(cle(p.i, p.j, p.k - 1)); M.reserve.add(cle(p.i, p.j, p.k + 1)); }
}
// reserve une boite (zone du tronc, approche d'une colonne d'entree...)
function reserverBoite(M, b) {
  for (let i = Math.floor((b.x0 - M.box.x0) / CELL); i <= Math.ceil((b.x1 - M.box.x0) / CELL); i++)
    for (let j = Math.floor((b.y0 - M.box.y0) / CELL); j <= Math.ceil((b.y1 - M.box.y0) / CELL); j++)
      for (let k = Math.floor((b.z0 - M.box.z0) / DZ); k <= Math.ceil((b.z1 - M.box.z0) / DZ); k++) M.reserve.add(cle(i, j, k));
}

module.exports = { monde, route, relais, reserver, reserverBoite, cell, pos, cle, libre, why, dirOf, DIRS, NOMS, CELL, DZ };
