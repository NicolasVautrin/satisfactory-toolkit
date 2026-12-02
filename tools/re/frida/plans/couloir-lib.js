// Hologrammes de couloirs (piles de convoyeurs) le long de points de passage : moteur de couloir-sud-plan.js (29/11/2026)
// generalise le 01/12/2026 pour les couloirs du nucleaire nord-est (utilisateur : « je veux surtout les hologrammes des
// couloirs ») : plusieurs chemins dans un hologramme, plancher au-dessus de l'eau. couloir-sud-plan.js garde sa copie
// (couloir-sud.js relit son etat).
// Un chemin = points de passage W [{ nom, x, y (uu), t (cle de troncon dans LIGNES, du point au suivant), z? (bout impose,
// uu : ligne du bas, pied = z - 3 m), base? (pied impose, m) }] et LIGNES { t: nombre de lignes }.
// Hauteurs (regle : grandes hauteurs a plat + ascenseurs) : par troncons de 50 m, sol le plus haut sous le couloir (10 m de
// large, base geo) + 2 m, au moins zMin (m : niveau libre pour les extracteurs au-dessus de l'eau, la base geo donne le
// fond) ; gisement a moins de 20 m du couloir : pied 31 m au-dessus ; creux franchis a la hauteur du plus bas des deux
// bords ; paliers voisins a moins de 20 m fondus au plus haut ; colonnes d'ascenseurs aux changements de palier.
// Volume : 10 m de large, lignes aux etages impairs (pile-convoyeurs.js : etage e a pied + 3 + 2 (e - 1) m).
// Controles : hologrammes de sites (*-plan-state.json), pieces posees (base), gisements a moins de 20 m.
//   const { couloirs } = require('./couloir-lib');
//   await couloirs({ nom, chemins: [{ nom, W, LIGNES, zMin? }], zMin?, frame?, pose? })  ecrit <nom>-plan-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { aabb } = require('./implantation-lib');

const LARG = 10, PAS = 50, FONTE = 20;
const H = (n) => 3 + 4 * (n - 1) + 2; // haut du volume au-dessus du pied (m)
const D = __dirname;
const data = require('../../../../data/mapObjects.json');
const find = (o, d = 0) => (d > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const G = data.options.filter((t) => t.tabId === 'resource_nodes' || t.tabId === 'resource_wells').flatMap((t) => find(t));
const dSeg = (p, a, c) => { const vx = c.x - a.x, vy = c.y - a.y, l2 = vx * vx + vy * vy || 1, f = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2)); return Math.hypot(p.x - a.x - f * vx, p.y - a.y - f * vy); };

// paliers d'un chemin : troncons de 50 m (T), hauteur requise (req), paliers (P)
// options : plafond (m, 900 par defaut) : le relief est releve sous cette hauteur (passer sous une arche : la base geo
// donne le premier contact vu d'en haut) ; pente (fraction, ex. 0,12) : rampe douce au lieu de paliers et de colonnes
// (utilisateur, 01/12/2026 : « descendre en pente douce par le canyon a l'est ») : pied de chaque troncon = le plus bas qui
// respecte le relief et la pente maximale entre troncons (enveloppe max_k (req_k - pente x distance)), marches de 50 m.
async function paliers(geo, W, LIGNES, zMin, { plafond = 900, pente = null } = {}) {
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
  const z = (await geo.call('reliefPoints', pts, plafond * 100, -60000)).z;
  const req = T.map(() => -Infinity);
  z.forEach((h, k) => { if (h != null) req[idx[k]] = Math.max(req[idx[k]], h / 100 + 2); });
  for (const [j, t] of T.entries()) for (const g of G) if (dSeg(g, t.a, t.b) < (LARG / 2 + 20) * 100) req[j] = Math.max(req[j], g.z / 100 + 31);
  if (zMin != null) for (let j = 0; j < req.length; j++) req[j] = Math.max(req[j], zMin);
  // bouts imposes (troncons de longueur nulle, hauteur fixe) : une colonne les relie au premier et au dernier palier
  const W0 = W[0], WN = W[W.length - 1];
  if (W0.z != null) { T.unshift({ i: 0, a: { x: W0.x, y: W0.y }, b: { x: W0.x, y: W0.y }, d: T[0].d, lignes: T[0].lignes, fixe: W0.z / 100 - 3 }); req.unshift(T[0].fixe); }
  if (WN.z != null) { T.push({ i: W.length - 2, a: { x: WN.x, y: WN.y }, b: { x: WN.x, y: WN.y }, d: T[T.length - 1].d, lignes: T[T.length - 1].lignes, fixe: WN.z / 100 - 3 }); req.push(T[T.length - 1].fixe); }
  if (pente) {
    // rampe : abscisse du milieu de chaque troncon, enveloppe de pente, troncons voisins de meme pied reunis
    const s = []; let acc = 0;
    for (const t of T) { const L = Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y) / 100; s.push(acc + L / 2); acc += L; }
    const r = req.map((v, j) => (T[j].fixe != null ? T[j].fixe : v === -Infinity ? -1e9 : v));
    const base = r.map((_, j) => (T[j].fixe != null ? T[j].fixe : Math.ceil(Math.max(...r.map((v, k) => v - pente * Math.abs(s[j] - s[k]))))));
    const P = [];
    for (const [j] of T.entries()) { const cur = P[P.length - 1]; if (cur && cur.base === base[j]) cur.t.push(j); else P.push({ t: [j], base: base[j], min: base[j], fixe: T[j].fixe != null, rampe: true }); }
    return { T, P, req };
  }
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
  return { T, P, req };
}

// blocs d'hologramme d'un chemin (repere FRAME, m) ; prefixe : nom du chemin
function blocsDe(W, T, P, UV, prefixe) {
  const blocs = [];
  let long = 0, asc = 0, hasc = 0;
  for (const [pi, p] of P.entries()) {
    const parSeg = new Map();
    for (const j of p.t) { const t = T[j]; const s = parSeg.get(t.i) || { i: t.i, a: t.a, b: t.b, d: t.d, lignes: t.lignes }; s.b = t.b; s.lignes = Math.max(s.lignes, t.lignes); parSeg.set(t.i, s); }
    for (const s of parSeg.values()) {
      const L = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) / 100, m = UV({ x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 });
      if (L < 1) continue; // bout fixe (longueur nulle)
      long += L;
      blocs.push({ nom: prefixe + 'palier ' + pi + ' (' + p.base + ' m, ' + s.lignes + ' lignes) ' + W[s.i].nom, u: m.u, v: m.v, z: p.base + H(s.lignes) / 2 + 1, lu: L / 2, lv: LARG / 2, lz: H(s.lignes) / 2 - 1, yaw: (Math.atan2(s.d.y, s.d.x) * 180) / Math.PI, palier: pi });
    }
    if (pi > 0 && p.rampe && P[pi - 1].rampe) { hasc += Math.abs(p.base - P[pi - 1].base); continue; } // marche de rampe, pas de colonne
    if (pi > 0) {
      const q = P[pi - 1], at = T[p.t[0]].a, dz = Math.abs(p.base - q.base), n = Math.max(...[...parSeg.values()].map((s) => s.lignes));
      asc++; hasc += dz;
      blocs.push(Object.assign(UV(at), { nom: prefixe + 'colonne ' + pi + ' : ' + q.base + ' -> ' + p.base + ' m (' + Math.ceil(dz / 48) + ' ascenseurs par ligne)', z: (Math.min(p.base, q.base) + Math.max(p.base, q.base) + H(n)) / 2, lu: LARG / 2, lv: LARG / 2, lz: (dz + H(n)) / 2, yaw: 0, colonne: true }));
    }
  }
  return { blocs, long, asc, hasc };
}

// controles des blocs (monde) : hologrammes de sites (sauf exclus), pieces posees, gisements
function controles(blocs, FRAME, exclus) {
  const sites = [];
  for (const f of fs.readdirSync(D).filter((f) => /-plan-state\.json$/.test(f) && !exclus.some((re) => re.test(f)))) {
    let s; try { s = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); } catch (e) { continue; }
    const F = s.frame; if (!F) continue;
    const L = s.blocs || (s.plan ? Object.values(s.plan).flat() : []), a = ((F.axis || 0) * Math.PI) / 180;
    for (const p of L) { if (p.lu == null) continue; const bb = aabb(p); const c = [[bb.u0, bb.v0], [bb.u1, bb.v0], [bb.u0, bb.v1], [bb.u1, bb.v1]].map(([u, v]) => ({ x: F.x + (u * Math.cos(a) - v * Math.sin(a)) * 100, y: F.y + (u * Math.sin(a) + v * Math.cos(a)) * 100 }));
      sites.push({ site: f.replace('-plan-state.json', ''), nom: p.nom, x0: Math.min(...c.map((q) => q.x)), x1: Math.max(...c.map((q) => q.x)), y0: Math.min(...c.map((q) => q.y)), y1: Math.max(...c.map((q) => q.y)), z0: bb.z0, z1: bb.z1 }); }
  }
  const pas = [];
  for (const bl of blocs) {
    const a = (bl.yaw * Math.PI) / 180, n = Math.max(1, Math.ceil((2 * bl.lu) / 10));
    for (let k = 0; k <= n; k++) { const f = -bl.lu + (2 * bl.lu * k) / n; pas.push({ bl, x: FRAME.x + (bl.u + f * Math.cos(a)) * 100, y: FRAME.y + (bl.v + f * Math.sin(a)) * 100, r: bl.lv * 100, z0: bl.z - bl.lz, z1: bl.z + bl.lz }); }
  }
  const touche = new Map();
  for (const q of pas) for (const s of sites) if (q.x >= s.x0 - q.r && q.x <= s.x1 + q.r && q.y >= s.y0 - q.r && q.y <= s.y1 + q.r && q.z1 >= s.z0 && q.z0 <= s.z1) { const k = s.site + ' | ' + s.nom; if (!touche.has(k)) touche.set(k, q.bl.nom); }
  console.log('blocs de sites dans le volume du couloir :', touche.size || 'aucun');
  for (const [k, v] of [...touche].slice(0, 40)) console.log('    ' + k.padEnd(70), '<-', v);
  const db = require('./usine-db').open({ readonly: true });
  const st = db.prepare("select path, classe, x, y, z, etiquettes from piece where retire_t is null and classe not like '%PowerLine%' and x between ? and ? and y between ? and ? and z between ? and ?");
  const pc = new Map();
  for (const q of pas) for (const r of st.all(q.x - q.r, q.x + q.r, q.y - q.r, q.y + q.r, q.z0 * 100 - 200, q.z1 * 100 + 200)) {
    const t = JSON.parse(r.etiquettes || '[]').find((e) => /^(module|circuit|pile|plan):/.test(e)) || 'sans etiquette';
    const k = r.classe.replace(/^Build_|_C$/g, '') + ' (' + t + ')';
    if (!pc.has(k)) pc.set(k, { n: new Set(), ex: q.bl.nom }); pc.get(k).n.add(r.path);
  }
  console.log('pieces deja posees dans le volume :', pc.size || 'aucune');
  for (const [k, v] of pc) console.log('    ' + String(v.n.size).padStart(4) + ' ' + k.padEnd(60), '<-', v.ex);
  const gs = [];
  for (const g of G) for (const q of pas) if (Math.hypot(g.x - q.x, g.y - q.y) < q.r + 2000 && q.z0 < g.z / 100 + 30) { gs.push((g.type || '').replace(/^Desc_|_C$/g, '') + ' ' + (g.purity || '').replace('RP_', '') + ' (' + Math.round(g.x / 100) + ' ; ' + Math.round(g.y / 100) + ') <- ' + q.bl.nom); break; }
  console.log('gisements a moins de 20 m du couloir :', gs.length || 'aucun');
  for (const g of gs) console.log('    ' + g);
  return { sites: touche, pieces: pc, gisements: gs };
}

// chemins -> paliers, blocs, controles, etat <nom>-plan-state.json, hologramme <nom> (--pose)
async function couloirs({ nom, chemins, zMin = null, frame = null, pose = false, controler = true, exclus = [] }) {
  process.env.TRACER_AGENT = process.env.TRACER_AGENT || 'geo';
  const geo = require('./geo-agent');
  const tous = chemins.flatMap((c) => c.W);
  const FRAME = frame || (() => { const xs = tous.map((p) => p.x), ys = tous.map((p) => p.y); return { x: Math.round((Math.min(...xs) + Math.max(...xs)) / 2), y: Math.round((Math.min(...ys) + Math.max(...ys)) / 2), z: 0, axis: 0 }; })();
  const UV = (p) => ({ u: (p.x - FRAME.x) / 100, v: (p.y - FRAME.y) / 100 });
  const blocs = [], resume = [];
  for (const c of chemins) {
    const { T, P, req } = await paliers(geo, c.W, c.LIGNES, c.zMin != null ? c.zMin : zMin, { plafond: c.plafond, pente: c.pente });
    const r = blocsDe(c.W, T, P, UV, c.nom ? c.nom + ' : ' : '');
    blocs.push(...r.blocs);
    if (c.pente) {
      let pmax = 0; for (let i = 1; i < P.length; i++) pmax = Math.max(pmax, Math.abs(P[i].base - P[i - 1].base) / PAS);
      console.log((c.nom || 'trace') + ' : rampe,', Math.round(r.long), 'm,', c.W.length, 'points, de', P[0].base, 'a', P[P.length - 1].base, 'm, haut', Math.max(...P.map((p) => p.base)), 'm, pente max', Math.round(pmax * 100), '% (', Math.round(r.hasc), 'm de denivele cumule )');
    } else console.log((c.nom || 'trace') + ' :', Math.round(r.long), 'm,', c.W.length, 'points,', P.length, 'paliers,', r.asc, 'colonnes (', Math.round(r.hasc), 'm de denivele )');
    for (const [pi, p] of P.entries()) {
      const t0 = T[p.t[0]], t1 = T[p.t[p.t.length - 1]], L = p.t.filter((j) => Math.hypot(T[j].b.x - T[j].a.x, T[j].b.y - T[j].a.y) > 100).length * PAS;
      console.log('  palier', String(pi).padStart(2), String(p.base).padStart(5), 'm |', String(L).padStart(5), 'm |', c.W[t0.i].nom, '->', c.W[t1.i + 1] ? c.W[t1.i + 1].nom : '?', '| sol max', Math.round(Math.max(...p.t.map((j) => req[j]))) - 2, 'm');
    }
    resume.push({ nom: c.nom, points: c.W, paliers: P.map((p) => ({ base: p.base, troncons: p.t.length })) });
  }
  const ctl = controler ? controles(blocs, FRAME, [new RegExp('^' + nom + '-plan-state'), ...exclus]) : null;
  fs.writeFileSync(path.join(D, nom + '-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, chemins: resume, blocs }, null, 1));
  if (pose) {
    const { call } = require('./client');
    const r = await call('ghost', blocs.map(({ nom: n, palier, colonne, ...p }) => p), { name: nom, center: [0, 0], frame: FRAME });
    console.log('hologramme ' + nom + ' :', r.blocks, 'blocs, fige');
  }
  return { FRAME, blocs, controles: ctl };
}

module.exports = { couloirs, paliers, blocsDe, controles, H, LARG };
