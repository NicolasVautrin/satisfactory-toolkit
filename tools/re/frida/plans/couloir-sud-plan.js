// Couloir sud du plan s-site1-cop-rf, de la tour de 8 (S207 E187) a S181 O168 par le chemin du plan et la boucle de l'est
// (utilisateur, 29/11/2026 : « passe par l'est, puisque de toute facon il faudra aussi approvisionner les modules de
// nord-est et du nord »), pour le charbon compacte des poutres du retraitement (cc:S207E187>S181O168, 43,2 /min).
// Option retenue (29/11 : « option 2 ») : seul le charbon compacte est pose, dans une pile qui garde la place des autres
// lignes du plan ; hologramme du couloir COMPLET pour verifier la place (« prevois un hologram quand meme pour verifier
// qu'il y aura la place pour le couloir complet »).
// Trace : noeuds du chemin du plan, et dans les sites modelises leurs acces (S101 : bord nord ; S131 : epine entre les
// rangees ; S222 : bande de mer au nord du site ; S257 : epine est-ouest ; S264 : acces ouest ; retour au sud de S257 et a
// l'est de la plaine de S222) ; arrivee sur la tete de la pile s181-s227 deja posee (S227 -> S181).
// Hauteurs : paliers a plat (regle : grandes hauteurs a plat + ascenseurs, pas de rampes) : par troncons de 50 m, sol le
// plus haut sous le couloir (10 m de large, base geo) + 2 m ; les creux entre deux paliers plus hauts sont franchis a la
// hauteur du plus bas des deux (pas de descente au fond des gouffres) ; paliers voisins a moins de 20 m l'un de l'autre
// fondus au plus haut ; colonnes d'ascenseurs aux changements de palier.
// Volume du couloir complet : 10 m de large (pile de 2 m au milieu, piquages et ascenseurs de part et d'autre), lignes du
// plan du troncon aux etages impairs (montage de pile-convoyeurs.js : etage e a pied + 3 + 2 (e - 1) m), de pied + 2 m a la
// ligne du haut + 2 m.
// Usage : TRACER_AGENT=geo node couloir-sud-plan.js [--pose]   ecrit couloir-sud-plan-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { aabb } = require('./implantation-lib');

// points de passage (uu) ; t : troncon du plan (cle de LIGNES) a partir de ce point
const W = [
  // a l'ouest des coeurs des tours de 8 (x 1 774..1 999, y 1 895..2 170) et de 7 (S177 E187 : x 1 823..2 023, y 1 603..1 853),
  // SOUS leurs couloirs de tuyaux (eau, acide, azote : 130 a 172 m ; rien entre 60 et 129 m, sol 74 m au plus) : pied 82 m
  // (colonne a l'export, 126 -> 85 m pour le charbon compacte)
  { nom: 'tour de 8 : export du charbon compacte', x: 175160, y: 210481, t: 'S207-S177', z: 12600, base: 82 },
  { nom: 'ouest de la tour de 8', x: 169000, y: 210481, t: 'S207-S177', base: 82 },
  { nom: 'ouest de la tour de 7 (S177 E187)', x: 169000, y: 156000, t: 'S177-S134' },
  // a 40 m au sud-ouest du noeud (poteaux Mk3 azote et acide de la tour de 7 en (2 132 ; 1 358) et (2 179 ; 1 339))
  { nom: 'S134 E218 (a l\'ecart des poteaux de la tour de 7)', x: 215000, y: 130000, t: 'S134-S93' },
  { nom: 'S93 E199', x: 198936, y: 93354, t: 'S93-S65' },
  { nom: 'S65 E163', x: 162899, y: 65414, t: 'S65-S71' },
  { nom: 'S71 E119', x: 119149, y: 71321, t: 'S71-S101' },
  { nom: 'S101 acces nord-est', x: 109289, y: 96626, t: 'S101-S92' },
  { nom: 'S101 acces ouest', x: 68289, y: 96626, t: 'S101-S92' },
  { nom: 'S92 E38', x: 38000, y: 91736, t: 'S92-S92' },
  { nom: 'S92 O5', x: -5293, y: 92075, t: 'S92-S131' },
  { nom: 'S131 acces nord-est', x: -10409, y: 115183, t: 'S92-S131' },
  { nom: 'S131 epine est', x: -10409, y: 130783, t: 'S131-S153' },
  { nom: 'S131 acces ouest', x: -32909, y: 130783, t: 'S131-S153' },
  { nom: 'S153 O89', x: -89046, y: 153285, t: 'S153-S166' },
  { nom: 'S166 O94', x: -94265, y: 165842, t: 'S166-S222' },
  { nom: 'S222 (bande de mer, u 60 / v 15)', x: -132689, y: 223893, t: 'S222-S257' },
  { nom: 'S222 est (u 200 / v 20)', x: -118689, y: 224393, t: 'S222-S257' },
  { nom: 'S257 acces ouest', x: -101548, y: 256759, t: 'S257-S264' },
  { nom: 'S257 acces est', x: -30948, y: 256759, t: 'S257-S264' },
  { nom: 'S264 acces ouest', x: -16278, y: 256438, t: 'S264-S270' },
  { nom: 'S270 O24', x: -24066, y: 269858, t: 'S270-S282' },
  { nom: 'S257 coin sud-est (u 420 / v 220)', x: -29548, y: 278759, t: 'S270-S282' },
  { nom: 'S282 O92 (28 m au nord du gisement d\'or)', x: -92343, y: 278759, t: 'S282-S227' },
  // retour a l'est de la plaine de S222, puis sous l'aller le long de la bande de mer (v 20), a 29 m de l'or de S227 O132
  { nom: 'S222 est (u 200 / v 65)', x: -118689, y: 228893, t: 'S282-S227' },
  { nom: 'S222 (u -36 / v 65)', x: -142289, y: 228893, t: 'S282-S227' },
  { nom: 'tete de la pile s181-s227', x: -142300, y: 219200, z: 9100 },
];
// lignes du plan par troncon (plan.js troncon, 29/11) : convoyeurs ; fluides a part (une rampe de tuyaux, plus tard)
const LIGNES = { 'S207-S177': 11, 'S177-S134': 11, 'S134-S93': 19, 'S93-S65': 8, 'S65-S71': 9, 'S71-S101': 13, 'S101-S92': 10,
  'S92-S92': 14, 'S92-S131': 14, 'S131-S153': 11, 'S153-S166': 12, 'S166-S222': 14, 'S222-S257': 7, 'S257-S264': 6,
  'S264-S270': 6, 'S270-S282': 4, 'S282-S227': 4 };
const LARG = 10, PAS = 50, FONTE = 20;
const H = (n) => 3 + 4 * (n - 1) + 2; // haut du volume au-dessus du pied (m)

(async () => {
  const geo = require('./geo-agent');
  // troncons de 50 m le long du trace
  const T = [];
  for (let i = 0; i + 1 < W.length; i++) {
    const A = W[i], B = W[i + 1], L = Math.hypot(B.x - A.x, B.y - A.y), n = Math.max(1, Math.round(L / (PAS * 100)));
    const d = { x: (B.x - A.x) / L, y: (B.y - A.y) / L };
    for (let k = 0; k < n; k++) T.push({ i, a: { x: A.x + ((B.x - A.x) * k) / n, y: A.y + ((B.y - A.y) * k) / n }, b: { x: A.x + ((B.x - A.x) * (k + 1)) / n, y: A.y + ((B.y - A.y) * (k + 1)) / n }, d, lignes: LIGNES[A.t] || 4, fixe: A.base });
  }
  const pts = [], idx = [];
  for (const [j, t] of T.entries()) for (const f of [0, 0.25, 0.5, 0.75, 1]) for (const o of [-LARG / 2, 0, LARG / 2]) {
    pts.push({ x: t.a.x + (t.b.x - t.a.x) * f - t.d.y * o * 100, y: t.a.y + (t.b.y - t.a.y) * f + t.d.x * o * 100 }); idx.push(j);
  }
  const z = (await geo.call('reliefPoints', pts, 90000, -60000)).z;
  const req = T.map(() => -Infinity);
  z.forEach((h, k) => { if (h != null) req[idx[k]] = Math.max(req[idx[k]], h / 100 + 2); });
  // gisements : a moins de 20 m du couloir en plan, son pied 30 m au moins au-dessus (foreuse, extracteur)
  const data = require('../../../../data/mapObjects.json');
  const find = (o, d = 0) => (d > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
  const G = data.options.filter((t) => t.tabId === 'resource_nodes' || t.tabId === 'resource_wells').flatMap((t) => find(t));
  const dSeg = (p, a, c) => { const vx = c.x - a.x, vy = c.y - a.y, l2 = vx * vx + vy * vy || 1, f = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2)); return Math.hypot(p.x - a.x - f * vx, p.y - a.y - f * vy); };
  for (const [j, t] of T.entries()) for (const g of G) if (dSeg(g, t.a, t.b) < (LARG / 2 + 20) * 100) req[j] = Math.max(req[j], g.z / 100 + 31);
  // bouts imposes (troncons de longueur nulle, hauteur fixe) : export de la tour et tete de la pile s181-s227, charbon
  // compacte a e1 (pied = z - 3 m) ; une colonne les relie au premier et au dernier palier si besoin
  const W0 = W[0], WN = W[W.length - 1];
  T.unshift({ i: 0, a: { x: W0.x, y: W0.y }, b: { x: W0.x, y: W0.y }, d: T[0].d, lignes: T[0].lignes, fixe: W0.z / 100 - 3 });
  T.push({ i: W.length - 2, a: { x: WN.x, y: WN.y }, b: { x: WN.x, y: WN.y }, d: T[T.length - 1].d, lignes: T[T.length - 1].lignes, fixe: WN.z / 100 - 3 });
  req.unshift(T[0].fixe); req.push(T[T.length - 1].fixe);
  // creux franchis : b = max(req, min(plus haut a gauche, plus haut a droite)) ; bouts fixes
  let b = req.map((v) => (v === -Infinity ? -1e9 : Math.ceil(v)));
  for (let it = 0; it < 200; it++) {
    const nb = b.map((v, j) => (T[j].fixe != null ? T[j].fixe : Math.max(req[j] === -Infinity ? -1e9 : Math.ceil(req[j]), Math.min(b.slice(0, j).reduce((m, x) => Math.max(m, x), -1e9), b.slice(j + 1).reduce((m, x) => Math.max(m, x), -1e9)))));
    if (nb.every((v, j) => v === b[j])) break;
    b = nb;
  }
  // paliers : troncons voisins fondus tant que l'ecart reste sous FONTE m (palier au plus haut)
  const P = [];
  for (const [j, t] of T.entries()) {
    const cur = P[P.length - 1];
    if (cur && !cur.fixe && t.fixe == null && Math.abs(b[j] - cur.base) <= FONTE && Math.abs(b[j] - cur.min) <= FONTE) { cur.t.push(j); cur.base = Math.max(cur.base, b[j]); cur.min = Math.min(cur.min, b[j]); }
    else if (cur && t.fixe != null && cur.base === t.fixe) cur.t.push(j);
    else P.push({ t: [j], base: b[j], min: b[j], fixe: t.fixe != null });
  }
  // hologramme : repere au milieu du trace
  const mid = W[Math.floor(W.length / 2)], FRAME = { x: mid.x, y: mid.y, z: 0, axis: 0 };
  const UV = (p) => ({ u: (p.x - FRAME.x) / 100, v: (p.y - FRAME.y) / 100 });
  const blocs = [];
  let long = 0, asc = 0, hasc = 0;
  for (const [pi, p] of P.entries()) {
    // morceaux droits du palier (un par troncon de 50 m, fondus par segment du trace)
    const parSeg = new Map();
    for (const j of p.t) { const t = T[j]; const s = parSeg.get(t.i) || { i: t.i, a: t.a, b: t.b, d: t.d, lignes: t.lignes }; s.b = t.b; s.lignes = Math.max(s.lignes, t.lignes); parSeg.set(t.i, s); }
    for (const s of parSeg.values()) {
      const L = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) / 100, m = UV({ x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 });
      if (L < 1) continue; // bout fixe (longueur nulle)
      long += L;
      blocs.push({ nom: 'palier ' + pi + ' (' + p.base + ' m, ' + s.lignes + ' lignes) ' + W[s.i].nom, u: m.u, v: m.v, z: p.base + H(s.lignes) / 2 + 1, lu: L / 2, lv: LARG / 2, lz: H(s.lignes) / 2 - 1, yaw: (Math.atan2(s.d.y, s.d.x) * 180) / Math.PI, palier: pi });
    }
    if (pi > 0) {
      const q = P[pi - 1], at = T[p.t[0]].a, dz = Math.abs(p.base - q.base), n = Math.max(...[...parSeg.values()].map((s) => s.lignes));
      asc++; hasc += dz;
      blocs.push(Object.assign(UV(at), { nom: 'colonne ' + pi + ' : ' + q.base + ' -> ' + p.base + ' m (' + Math.ceil(dz / 48) + ' ascenseurs par ligne)', z: (Math.min(p.base, q.base) + Math.max(p.base, q.base) + H(n)) / 2, lu: LARG / 2, lv: LARG / 2, lz: (dz + H(n)) / 2, yaw: 0, colonne: true }));
    }
  }
  console.log('trace', Math.round(long), 'm,', W.length, 'points,', P.length, 'paliers,', asc, 'colonnes (', Math.round(hasc), 'm de denivele )');
  for (const [pi, p] of P.entries()) {
    const t0 = T[p.t[0]], t1 = T[p.t[p.t.length - 1]], L = p.t.length * PAS;
    console.log('  palier', String(pi).padStart(2), String(p.base).padStart(5), 'm |', String(L).padStart(5), 'm |', W[t0.i].nom, '->', W[t1.i + 1] ? W[t1.i + 1].nom : '?', '| sol max', Math.round(Math.max(...p.t.map((j) => req[j]))) - 2, 'm');
  }
  // controles : hologrammes de sites, pieces posees, gisements
  const D = __dirname, sites = [];
  for (const f of fs.readdirSync(D).filter((f) => /-plan-state\.json$/.test(f) && !/couloir-sud/.test(f))) {
    let s; try { s = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); } catch (e) { continue; }
    const F = s.frame; if (!F) continue;
    const L = s.blocs || (s.plan ? Object.values(s.plan).flat() : []), a = (F.axis * Math.PI) / 180;
    for (const p of L) { if (p.lu == null) continue; const bb = aabb(p); const c = [[bb.u0, bb.v0], [bb.u1, bb.v0], [bb.u0, bb.v1], [bb.u1, bb.v1]].map(([u, v]) => ({ x: F.x + (u * Math.cos(a) - v * Math.sin(a)) * 100, y: F.y + (u * Math.sin(a) + v * Math.cos(a)) * 100 }));
      sites.push({ site: f.replace('-plan-state.json', ''), nom: p.nom, x0: Math.min(...c.map((q) => q.x)), x1: Math.max(...c.map((q) => q.x)), y0: Math.min(...c.map((q) => q.y)), y1: Math.max(...c.map((q) => q.y)), z0: bb.z0, z1: bb.z1 }); }
  }
  // boites du couloir en monde (pas de 10 m le long de chaque bloc)
  const pas = [];
  for (const bl of blocs) {
    const a = (bl.yaw * Math.PI) / 180, n = Math.max(1, Math.ceil((2 * bl.lu) / 10));
    for (let k = 0; k <= n; k++) { const f = -bl.lu + (2 * bl.lu * k) / n; pas.push({ bl, x: FRAME.x + (bl.u + f * Math.cos(a)) * 100, y: FRAME.y + (bl.v + f * Math.sin(a)) * 100, r: bl.lv * 100, z0: bl.z - bl.lz, z1: bl.z + bl.lz }); }
  }
  const touche = new Map();
  for (const q of pas) for (const s of sites) if (q.x >= s.x0 - q.r && q.x <= s.x1 + q.r && q.y >= s.y0 - q.r && q.y <= s.y1 + q.r && q.z1 >= s.z0 && q.z0 <= s.z1) { const k = s.site + ' | ' + s.nom; if (!touche.has(k)) touche.set(k, q.bl.nom); }
  console.log('blocs de sites dans le volume du couloir :', touche.size || 'aucun');
  for (const [k, v] of [...touche].slice(0, 25)) console.log('    ' + k.padEnd(70), '<-', v);
  const db = require('./usine-db').open();
  const st = db.prepare("select path, classe, x, y, z, etiquettes from piece where retire_t is null and classe not like '%PowerLine%' and x between ? and ? and y between ? and ? and z between ? and ?");
  const pc = new Map();
  for (const q of pas) for (const r of st.all(q.x - q.r, q.x + q.r, q.y - q.r, q.y + q.r, q.z0 * 100 - 200, q.z1 * 100 + 200)) {
    const t = JSON.parse(r.etiquettes || '[]').find((e) => /^(module|circuit|pile):/.test(e)) || 'sans etiquette';
    const k = r.classe.replace(/^Build_|_C$/g, '') + ' (' + t + ')';
    if (!pc.has(k)) pc.set(k, { n: new Set(), ex: q.bl.nom }); pc.get(k).n.add(r.path);
  }
  console.log('pieces deja posees dans le volume :', pc.size || 'aucune');
  for (const [k, v] of pc) console.log('    ' + String(v.n.size).padStart(4) + ' ' + k.padEnd(60), '<-', v.ex);
  const gs = [];
  // gisement gene si le couloir passe a moins de 20 m en plan ET a moins de 30 m au-dessus (foreuse, extracteur)
  for (const g of G) for (const q of pas) if (Math.hypot(g.x - q.x, g.y - q.y) < q.r + 2000 && q.z0 < g.z / 100 + 30) { gs.push((g.type || '').replace(/^Desc_|_C$/g, '') + ' ' + (g.purity || '').replace('RP_', '') + ' (' + Math.round(g.x / 100) + ' ; ' + Math.round(g.y / 100) + ') <- ' + q.bl.nom); break; }
  console.log('gisements a moins de 20 m du couloir :', gs.length || 'aucun');
  for (const g of gs) console.log('    ' + g);
  fs.writeFileSync(path.join(D, 'couloir-sud-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, points: W, paliers: P.map((p) => ({ base: p.base, troncons: p.t.length })), blocs }, null, 1));
  if (process.argv.includes('--pose')) {
    const { call } = require('./client');
    const r = await call('ghost', blocs.map(({ nom, palier, colonne, ...p }) => p), { name: 'couloir-sud', center: [0, 0], frame: FRAME });
    console.log('hologramme couloir-sud :', r.blocks, 'blocs, fige');
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
