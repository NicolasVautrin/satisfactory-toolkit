// Traceur de tuyaux (utilisateur, 13/11/2026 : « go tracer pipe », apres un trace d'azote de 1,5 km retouche a la main
// colonne par colonne dans un couloir encombre : aiguille rocheuse, trois couches de lignes le long de y -2 022) : trace
// d'un tuyau sur supports empilables (pile-tuyaux.js) d'un connecteur a un autre, en base geographique de preference
// (TRACER_AGENT=geo : relief, rochers, surplombs et batiments hors du jeu ; connecteurs lus en jeu).
//  1. recherche A* en plan, maille de 4 m alignee sur la grille du relief (la hauteur d'un support lue par pile-tuyaux
//     tombe sur le meme point) : une maille est passable s'il existe une hauteur ou l'axe du tuyau, gabarit compris
//     (1,5 m), ne touche ni relief, ni surplomb, ni batiment ; une maille « a support » a en plus une colonne libre du sol
//     jusqu'a une accroche a cette hauteur (pied + 3,75 m + 2 m par support vide) ; le trace ne reste pas plus de 44 m
//     sans maille a support ; 8 directions, virage de 90 deg au plus apres 2 pas droits, virages et hauteur penalises ;
//  2. supports et hauteurs (programmation dynamique le long du trace) : un support a chaque coude et tous les 48 m au plus,
//     tuyau droit d'un support au suivant libre a toutes les hauteurs intermediaires ; le moins de supports possible,
//     puis le moins de supports vides.
// Pas de pente imposee (un tuyau n'en a pas) ; depart et arrivee devant les connecteurs (4 m dans leur axe), sans epingle.
// Sortie : plan de pile-tuyaux.js (layouts/pile-tuyaux-<nom>.json), une ligne a l'etage 1 ; ensuite
//   node pile-tuyaux.js layouts/pile-tuyaux-<nom>.json axe | colonnes | tuyaux | verifie
// Pied des colonnes : sol de la base geographique, donne comme "base" (pose sans charger la zone en jeu) ; --sol-en-jeu
// pour le relire en jeu a la pose (pile-tuyaux --zone).
// usage : node tracer-tuyau.js --de <acteur>.<connecteur> --a <acteur>.<connecteur> --nom <nom> [--marge m] [--haut m] [--sol-en-jeu]
//   --marge : marge de la zone de recherche autour des deux bouts (60 m) ; --haut : hauteur de tuyau au plus au-dessus du
//   plus haut des deux bouts (30 m).
'use strict';
const fs = require('fs');
const path = require('path');
const T = require('./tracer');
const { call } = require(process.env.TRACER_AGENT === 'geo' ? './geo-agent' : './client');

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const P = {
  CELL: 400,      // maille (uu) = pas du releve de pile-tuyaux
  SNAP: 375,      // accroche du support empilable au-dessus de son pied
  LEVEL: 200,     // un support empile : 2 m
  SMAX: 15,       // supports vides au plus sous l'etage 1 (30 m)
  GAUGE: 150,     // demi-gabarit du tuyau autour de son axe
  MARGIN: 50,     // marge d'un batiment (comme hitColumn)
  CLEAR: 30,      // l'axe au-dessus du relief : CLEAR + GAUGE (pile-tuyaux : relief a 30 cm sous l'axe)
  SPAN: 4800,     // portee entre deux supports (Mk2 refuse a 52 m)
  MINSPAN: 800,   // supports a 8 m au moins
  RUN: 11,        // mailles au plus sans support possible (44 m)
  TURN: 800,      // cout d'un virage de 45 deg
  HPEN: 0.3,      // cout par uu de hauteur de l'axe au-dessus de l'accroche la plus basse de la maille
  // depart / arrivee : premiere maille 12 m devant le connecteur, dans son axe (a 4 m, le tuyau du connecteur a la premiere
  // colonne tournait de 45 deg en 3,5 m : FGCDPipeInvalidShape, conduite d'azote du 13/11/2026)
  LEAD: 1200,
  ZEND: 400,      // cout par uu d'ecart entre l'axe de la colonne de bout et la hauteur de son connecteur (1 support par 4 m)
};
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

async function conn(ref) {
  const i = ref.lastIndexOf('.'), a = ref.slice(0, i), name = ref.slice(i + 1);
  const full = a.includes('/') ? a : PRE + a;
  const k = (await call('connections', full)).find((c) => c.name === name);
  if (!k) throw new Error('connecteur introuvable : ' + ref);
  if (k.connected) throw new Error('connecteur deja pris : ' + ref);
  const n = Math.hypot(k.normal.x, k.normal.y) || 1;
  return { ref, actor: full.split('.').pop(), p: k.location, n: { x: k.normal.x / n, y: k.normal.y / n } };
}

// intervalles occupes en (x, y) pour l'axe du tuyau (marge m autour des obstacles) : relief, surplombs, batiments
function occupied(W, x, y, m, withRelief) {
  const out = [];
  if (withRelief) out.push([-Infinity, T.hAt(W.relief, x, y) + P.CLEAR + m]);
  for (const [ob, ot] of T.overAt(W.relief, x, y)) out.push([ob - m, ot + m]);
  for (const o of W.near(x, y)) {
    if (o.kind === 'box') {
      const a = (-o.yaw * Math.PI) / 180, dx = x - o.c.x, dy = y - o.c.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= o.h.x + P.MARGIN + m && Math.abs(ly) <= o.h.y + P.MARGIN + m) out.push([o.c.z - o.h.z - m, o.c.z + o.h.z + m]);
    } else {
      const r = o.r + P.MARGIN + m, up = (o.up || o.r) + P.MARGIN + m;
      let lo = Infinity, hi = -Infinity;
      for (let s = 0; s <= 20; s++) {
        const t = s / 20, px = o.a.x + (o.b.x - o.a.x) * t, py = o.a.y + (o.b.y - o.a.y) * t, pz = o.a.z + (o.b.z - o.a.z) * t;
        if (Math.hypot(x - px, y - py) <= r) { lo = Math.min(lo, pz); hi = Math.max(hi, pz); }
      }
      if (lo <= hi) out.push([lo - up, hi + up]);
    }
  }
  out.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const iv of out) { const l = merged[merged.length - 1]; if (l && iv[0] <= l[1]) l[1] = Math.max(l[1], iv[1]); else merged.push([iv[0], iv[1]]); }
  return merged;
}
const isFree = (occ, z) => !occ.some(([a, b]) => z >= a && z <= b);

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n) { const a = this.a; a.push(n); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].f < n.f || (a[p].f === n.f && a[p].seq <= n.seq)) break; a[i] = a[p]; i = p; } a[i] = n; }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && (a[c + 1].f < a[c].f || (a[c + 1].f === a[c].f && a[c + 1].seq < a[c].seq))) c++; if (a[c].f > last.f || (a[c].f === last.f && a[c].seq >= last.seq)) break; a[i] = a[c]; i = c; } a[i] = last; } return top; }
}

(async () => {
  const D = await conn(opt('de')), A = await conn(opt('a')), nom = opt('nom');
  if (!nom) throw new Error('--nom requis');
  const marge = Number(opt('marge', 60)) * 100, zTop = Math.max(D.p.z, A.p.z) + Number(opt('haut', 30)) * 100;
  const C = P.CELL;
  const box = {
    x0: Math.floor((Math.min(D.p.x, A.p.x) - marge) / C) * C, x1: Math.ceil((Math.max(D.p.x, A.p.x) + marge) / C) * C,
    y0: Math.floor((Math.min(D.p.y, A.p.y) - marge) / C) * C, y1: Math.ceil((Math.max(D.p.y, A.p.y) + marge) / C) * C,
  };
  const t0 = Date.now();
  const W = { box, relief: await T.relief(box, C) };
  W.near = T.index(await T.obstacles(box, new Set([D.actor, A.actor])));
  const nx = Math.round((box.x1 - box.x0) / C) + 1, ny = Math.round((box.y1 - box.y0) / C) + 1;
  console.log('zone', Math.round((box.x1 - box.x0) / 100), 'x', Math.round((box.y1 - box.y0) / 100), 'm,', nx * ny, 'mailles (' + Math.round((Date.now() - t0) / 1000) + ' s de releve)');
  const pt = (i, j) => ({ x: box.x0 + i * C, y: box.y0 + j * C });
  const cache = new Map();
  // maille : sol, intervalles occupes pour l'axe, accroches possibles d'un support (hauteur de l'axe), hauteur libre la plus basse
  function cell(i, j) {
    const k = i * ny + j;
    if (cache.has(k)) return cache.get(k);
    const p = pt(i, j), g = T.hAt(W.relief, p.x, p.y);
    const occ = occupied(W, p.x, p.y, P.GAUGE, true);
    const lowAll = Number.isFinite(g) ? g + P.SNAP : -Infinity;
    // hauteur libre la plus basse de l'axe dans la bande [sol + accroche, zTop] (Infinity si aucune)
    let low = Infinity;
    const cand = [Math.max(lowAll, -Infinity)].concat(occ.map((iv) => iv[1] + 1)).filter((z) => Number.isFinite(z) && z <= zTop);
    for (const z of cand.sort((a, b) => a - b)) if (isFree(occ, z)) { low = z; break; }
    const sup = [];
    if (Number.isFinite(g)) {
      const col = occupied(W, p.x, p.y, 0, false);
      for (let s = 0; s <= P.SMAX; s++) {
        const z = g + P.SNAP + P.LEVEL * s;
        if (z > zTop) break;
        // colonne du pied (+20 cm, comme pile-tuyaux) a l'accroche + 1 m, et axe libre a l'accroche
        if (!col.some(([a, b]) => b >= g + 20 && a <= z + 100) && isFree(occ, z)) sup.push({ s, z });
      }
    }
    const c = { i, j, p, g, occ, low, sup };
    cache.set(k, c);
    return c;
  }
  const inside = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny;
  const gridOf = (q) => [Math.round((q.x - box.x0) / C), Math.round((q.y - box.y0) / C)];
  const lead = (K) => ({ x: K.p.x + P.LEAD * K.n.x, y: K.p.y + P.LEAD * K.n.y });
  const dirOf = (u) => Math.round(((Math.atan2(u.y, u.x) / (Math.PI / 4)) % 8 + 8) % 8) % 8;
  const [si, sj] = gridOf(lead(D)), [gi, gj] = gridOf(lead(A));
  const sd = dirOf(D.n), gd = dirOf({ x: -A.n.x, y: -A.n.y });
  for (const [k, i, j] of [['depart', si, sj], ['arrivee', gi, gj]]) { const c = inside(i, j) && cell(i, j); if (!c || !c.sup.length) throw new Error(k + ' : pas de support possible devant le connecteur (' + JSON.stringify(c ? { low: c.low, g: c.g } : null) + ')'); }

  // --- 1. A* en plan -----------------------------------------------------------------------------------------------------
  const open = new Heap(), best = new Map();
  let seq = 0, found = null, expanded = 0;
  const key = (n) => (((n.i * ny + n.j) * 8 + n.d) * 3 + n.st) * (P.RUN + 1) + n.run;
  const push = (n) => { const k = key(n); if (best.has(k) && best.get(k) <= n.c) return; best.set(k, n.c); n.f = n.c + C * Math.hypot(gi - n.i, gj - n.j); n.seq = seq++; open.push(n); };
  push({ i: si, j: sj, d: sd, st: 0, run: 0, c: 0, parent: null }); // deux pas droits avant le premier virage
  while (open.size) {
    const n = open.pop();
    if (n.c > best.get(key(n))) continue;
    if (n.i === gi && n.j === gj && n.d === gd && n.st >= 2) { found = n; break; } // arrivee par deux pas droits
    if (++expanded > 3000000) break;
    for (const dd of n.st >= 2 ? [-2, -1, 0, 1, 2] : [0]) {
      const d = (n.d + dd + 8) % 8, [di, dj] = DIRS[d], i = n.i + di, j = n.j + dj;
      if (!inside(i, j)) continue;
      const c = cell(i, j);
      if (!Number.isFinite(c.low)) continue;
      // diagonale : les deux mailles du coin passables (pas de passage en biais entre deux obstacles)
      if (di && dj && (!Number.isFinite(cell(n.i + di, n.j).low) || !Number.isFinite(cell(n.i, n.j + dj).low))) continue;
      const run = c.sup.length ? 0 : n.run + 1;
      if (run > P.RUN) continue;
      const lowSup = Number.isFinite(c.g) ? c.g + P.SNAP : c.low;
      const cost = C * Math.hypot(di, dj) + P.TURN * Math.abs(dd) + P.HPEN * Math.max(0, c.low - lowSup);
      push({ i, j, d, st: dd ? 1 : Math.min(2, n.st + 1), run, c: n.c + cost, parent: n });
    }
  }
  if (!found) throw new Error('aucun trace en plan (' + expanded + ' noeuds) : zone trop petite (--marge) ou passage ferme');
  const route = [];
  for (let n = found; n; n = n.parent) route.unshift(n);
  console.log('trace en plan :', route.length, 'mailles,', expanded, 'noeuds (' + Math.round((Date.now() - t0) / 1000) + ' s)');

  // --- 2. supports et hauteurs ---------------------------------------------------------------------------------------------
  const cells = route.map((n) => cell(n.i, n.j));
  const corner = route.map((n, k) => k === 0 || k === route.length - 1 || route[k + 1].d !== n.d);
  // coude suivant (strictement apres k) : un support y est obligatoire, le tuyau ne tourne qu'aux supports
  const nextCorner = new Array(route.length);
  for (let k = route.length - 1, nc = route.length - 1; k >= 0; k--) { nextCorner[k] = nc; if (corner[k]) nc = k; }
  const dist = (a, b) => Math.hypot(cells[b].p.x - cells[a].p.x, cells[b].p.y - cells[a].p.y);
  // segment droit de (a, za) a (b, zb) : l'axe interpole libre dans chaque maille du trace entre les deux
  const segFree = (a, b, za, zb) => { for (let k = a + 1; k < b; k++) { const t = dist(a, k) / dist(a, b); if (!isFree(cells[k].occ, za + (zb - za) * t)) return false; } return true; };
  const DP = cells.map(() => new Map()); // cle s -> { cost, prev: [k, s] }
  for (const o of cells[0].sup) DP[0].set(o.s, { cost: 1 + 0.05 * o.s + Math.abs(o.z - D.p.z) / P.ZEND, z: o.z, prev: null });
  for (let a = 0; a < cells.length - 1; a++) {
    if (!DP[a].size) continue;
    const lim = nextCorner[a];
    for (let b = a + 1; b <= lim; b++) {
      const L = dist(a, b);
      if (L > P.SPAN) break;
      if (L < P.MINSPAN && b !== lim) continue;
      for (const o of cells[b].sup) {
        for (const [sa, ea] of DP[a]) {
          if (!segFree(a, b, ea.z, o.z)) continue;
          const cost = ea.cost + 1 + 0.05 * o.s + Math.abs(o.z - ea.z) / 4000 + (b === cells.length - 1 ? Math.abs(o.z - A.p.z) / P.ZEND : 0);
          const cur = DP[b].get(o.s);
          if (!cur || cost < cur.cost) DP[b].set(o.s, { cost, z: o.z, prev: [a, sa] });
        }
      }
    }
  }
  const last = cells.length - 1;
  if (!DP[last].size) {
    let k = last; while (k > 0 && !DP[k].size) k--;
    throw new Error('supports : pas de suite de supports jusqu\'au bout (bloque apres la maille ' + k + '/' + last + ' en ' + Math.round(cells[k].p.x) + ',' + Math.round(cells[k].p.y) + ')');
  }
  let [kb, sb] = [last, [...DP[last]].sort((x, y) => x[1].cost - y[1].cost)[0][0]];
  const cols = [];
  while (kb != null) { const e = DP[kb].get(sb); cols.unshift({ k: kb, s: sb, z: e.z }); if (!e.prev) break; [kb, sb] = e.prev; }
  // pied de chaque colonne : sol du releve (base geographique : maillages du jeu), donne a pile-tuyaux comme "base" (pose
  // sans relire le sol en jeu, donc sans charger la zone loin du joueur ; le controle axe prend ce meme pied) ;
  // --sol-en-jeu : pied relu en jeu a la pose (zone chargee par pile-tuyaux --zone)
  const solEnJeu = argv.includes('--sol-en-jeu');
  const colonnes = cols.map((c) => Object.assign({ x: cells[c.k].p.x, y: cells[c.k].p.y }, solEnJeu ? {} : { base: Math.round(cells[c.k].g) }, c.s ? { socle: c.s } : {}));
  const plan = { nom, colonnes, lignes: [{ id: nom, etage: 1, de: D.ref, entree: 0, sortie: colonnes.length - 1, a: A.ref }] };
  const file = path.join(__dirname, 'layouts', 'pile-tuyaux-' + nom + '.json');
  const txt = JSON.stringify(plan, null, 2).replace(/\{\s+"x": (-?\d+),\s+"y": (-?\d+)(,\s+"base": (-?\d+))?(,\s+"socle": (\d+))?\s+\}/g, (m, x, y, b3, b, s3, s) => '{"x":' + x + ',"y":' + y + (b != null ? ',"base":' + b : '') + (s ? ',"socle":' + s : '') + '}');
  fs.writeFileSync(file, txt + '\n');
  let len = 0; for (let k = 1; k < cols.length; k++) len += Math.hypot(colonnes[k].x - colonnes[k - 1].x, colonnes[k].y - colonnes[k - 1].y);
  console.log('tuyau', nom, ':', colonnes.length, 'colonnes,', Math.round(len / 100), 'm entre la premiere et la derniere,', cols.reduce((a, c) => a + c.s, 0), 'supports vides en tout (socle le plus haut', Math.max(...cols.map((c) => c.s)) + '), axe de', (Math.min(...cols.map((c) => c.z)) / 100).toFixed(1), 'a', (Math.max(...cols.map((c) => c.z)) / 100).toFixed(1), 'm (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  console.log('-> ' + path.relative(__dirname, file) + ' ; controle : node pile-tuyaux.js ' + path.relative(__dirname, file).replace(/\\/g, '/') + ' axe');
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
