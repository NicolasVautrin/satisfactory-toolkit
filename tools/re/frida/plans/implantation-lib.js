// Implantation d'un site du plan en hologramme, machines a leur taille reelle (clearanceData), controles avant la pose
// (utilisateur, 29/11/2026 : « finalement modelise les sites complet, j'ai peur que tu plantes juste avec l'emprise »).
// Reprend le montage et les controles de n108-plan.js pour les sites suivants (S257 O72, S216 O53...) :
//  - bande : rangee de raffineries au pas de 12 m sur deux etages (montage de S181 / N108), etage du haut tourne de 180 deg,
//    piles des machines sans fluide au-dessus de la bande (pile.js : pas entre piles, hauteur d'etage) ;
//  - acces : colonne de 4 m au bord du site, la ou les lignes du plan entrent et sortent (emprise.js) ;
//  - controles : ecarts en plan entre ensembles (15 m ; 8 m entre bandes), relief sous chaque bloc (bas a 1 m au moins
//    au-dessus du sol, base geo, TRACER_AGENT=geo), gisements a moins de 20 m d'un bloc (data/mapObjects.json), pieces
//    deja posees dans un bloc (base de l'usine).
// Repere d'un site : centre au point du plan, u au cap `axis` (0 = est), v a axis + 90 (sud), metres.
// Usage (dans un plan de site) :
//   const I = require('./implantation-lib');
//   const S = I.site('s257', { x, y, z: 0, axis: 0 });
//   S.bande('lia n3', { u, v0: -22, sens: -1, n: 13, z: [-8, 24], recette: (etage, k) => '...', piles: [...], zPiles: 56 });
//   S.acces('acces ouest (S222)', u, v, z, h);
//   I.lancer([S], { pose: process.argv.includes('--pose') });
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../../../../data/clearanceData.json');

const ECART = 15, ECART_BANDES = 8;
function boite(cls) {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
}
// bloc d'une machine posee en (u, v) du repere (m), base a z (m), cap monde ; haut : hauteur ajoutee (pile)
function machine(frame, cls, u, v, z, cap, haut, nom, groupe) {
  const b = boite(cls), yaw = cap - frame.axis;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, groupe, u: u + cx * Math.cos(a) - cy * Math.sin(a), v: v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2,
    lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw, machines: 1 };
}
function aabb(p) {
  const a = (p.yaw * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hu = c * p.lu + s * p.lv, hv = s * p.lu + c * p.lv;
  return { u0: p.u - hu, u1: p.u + hu, v0: p.v - hv, v1: p.v + hv, z0: p.z - p.lz, z1: p.z + p.lz };
}

function site(nom, frame) {
  const a = (frame.axis * Math.PI) / 180;
  const S = { nom, frame, blocs: [], bandes: [],
    // repere -> monde (uu) et monde -> repere (m)
    monde: (u, v) => ({ x: frame.x + (u * Math.cos(a) - v * Math.sin(a)) * 100, y: frame.y + (u * Math.sin(a) + v * Math.cos(a)) * 100 }),
    repere: (x, y) => { const du = (x - frame.x) / 100, dv = (y - frame.y) / 100; return { u: du * Math.cos(a) + dv * Math.sin(a), v: -du * Math.sin(a) + dv * Math.cos(a) }; } };
  // bande de n positions au pas de 12 m le long de v, a partir de v0, vers +v (sens 1) ou -v (sens -1) ; z : [bas, haut] ;
  // recette(etage, k) : libelle de la raffinerie (null = position libre) ; piles : [nom, dv depuis le milieu, nombre de
  // piles, etages, classe, pas entre piles (m), hauteur d'etage (m)] ; cls / pas : autre machine a fluide de la bande et son
  // pas (S101 E83, 29/11/2026 : bandes de melangeurs au pas de 20 m), raffineries au pas de 12 m par defaut
  S.bande = (g, o) => {
    const cls = o.cls || 'Build_OilRefinery_C', V = (k) => o.v0 + o.sens * (o.pas || 12) * k;
    let raff = 0;
    for (const [i, e] of ['bas', 'haut'].entries()) for (let k = 0; k < o.n; k++) {
      const r = o.recette(e, k);
      if (!r) continue;
      if (cls === 'Build_OilRefinery_C') raff++;
      S.blocs.push(machine(frame, cls, o.u, V(k), o.z[i], frame.axis + 90 + (i ? 180 : 0), 0, g + ' ' + e + ' ' + k + ' ' + r, g));
    }
    const vm = V((o.n - 1) / 2);
    for (const [pn, dv, n, etages, cls, pas, esp] of o.piles || []) for (let k = 0; k < n; k++) {
      const b = machine(frame, cls, o.u, vm + o.sens * (dv + (k - (n - 1) / 2) * pas), o.zPiles, frame.axis + 90, (etages - 1) * esp, g + ' ' + pn + ' pile ' + k + ' (' + etages + ' etages)', g);
      b.machines = etages;
      S.blocs.push(b);
    }
    S.bandes.push({ nom: g, u: o.u, v0: o.v0, v1: V(o.n - 1), raffineries: raff });
  };
  S.acces = (n, u, v, z, h) => S.blocs.push({ nom: n, groupe: 'acces ' + n, u, v, z: z + h / 2, lu: 2, lv: 2, lz: h / 2, yaw: 0, machines: 0, acces: true });
  return S;
}

// controle : ecarts en plan entre groupes (vu de dessus, quelle que soit la hauteur) ; bandes entre elles : ECART_BANDES
function controle(S) {
  const bx = S.blocs.map((p) => ({ p, b: aabb(p), bande: !p.acces })), out = new Map();
  for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) {
    const A = bx[i], B = bx[j];
    if (A.p.groupe === B.p.groupe) continue;
    const du = Math.max(0, A.b.u0 - B.b.u1, B.b.u0 - A.b.u1), dv = Math.max(0, A.b.v0 - B.b.v1, B.b.v0 - A.b.v1), d = Math.hypot(du, dv);
    if (d >= (A.bande && B.bande ? ECART_BANDES : ECART)) continue;
    const k = [A.p.groupe, B.p.groupe].sort().join(' | ');
    if (!out.has(k) || d < out.get(k).d) out.set(k, { d, a: A.p.nom, b: B.p.nom });
  }
  return [...out.entries()].sort((x, y) => x[1].d - y[1].d);
}
// relief sous chaque bloc (hors acces) : bas a moins de 1 m au-dessus du sol le plus haut de son emprise
async function relief(S) {
  const geo = require('./geo-agent');
  const B = S.blocs.filter((p) => !p.acces), pts = [], idx = [];
  for (const [i, p] of B.entries()) {
    const b = aabb(p);
    for (let u = b.u0; u <= b.u1 + 0.01; u += Math.max(2, (b.u1 - b.u0) / 4)) for (let v = b.v0; v <= b.v1 + 0.01; v += Math.max(2, (b.v1 - b.v0) / 4)) { pts.push(S.monde(u, v)); idx.push(i); }
  }
  const z = (await geo.call('reliefPoints', pts, 90000, -60000)).z;
  const sol = new Map();
  z.forEach((h, j) => { if (h != null) sol.set(idx[j], Math.max(sol.has(idx[j]) ? sol.get(idx[j]) : -Infinity, h / 100)); });
  const out = [];
  for (const [i, p] of B.entries()) if (sol.has(i) && p.z - p.lz < sol.get(i) + 1) out.push({ nom: p.nom, sol: sol.get(i), bas: p.z - p.lz });
  return out;
}
// gisements (resource nodes et puits) a moins de 20 m d'un bloc, en plan
function gisements(S) {
  const data = require('../../../../data/mapObjects.json');
  const find = (o, d = 0) => (d > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
  const G = data.options.filter((t) => t.tabId === 'resource_nodes' || t.tabId === 'resource_wells').flatMap((t) => find(t));
  const bx = S.blocs.filter((p) => !p.acces).map((p) => ({ p, b: aabb(p) })), out = [];
  for (const g of G) {
    const q = S.repere(g.x, g.y);
    if (Math.abs(q.u) > 800 || Math.abs(q.v) > 800) continue;
    let d = Infinity, qui = null;
    for (const { p, b } of bx) { const e = Math.hypot(Math.max(0, b.u0 - q.u, q.u - b.u1), Math.max(0, b.v0 - q.v, q.v - b.v1)); if (e < d) { d = e; qui = p.nom; } }
    if (d < 20) out.push({ g: (g.type || '').replace(/^Desc_|_C$/g, '') + ' ' + (g.purity || '') + ' (' + Math.round(g.x / 100) + ' ; ' + Math.round(g.y / 100) + ')', d, qui });
  }
  return out;
}
// pieces deja posees (base de l'usine) dans un bloc, a 2 m pres
function pieces(S) {
  const U = require('./usine-db');
  const db = U.open();
  const B = S.blocs.map((p) => ({ p, b: aabb(p) }));
  const r = Math.max(...B.map(({ b }) => Math.max(Math.abs(b.u0), Math.abs(b.u1), Math.abs(b.v0), Math.abs(b.v1)))) * 100 * 1.5;
  const R = db.prepare('select path, classe, x, y, z, etiquettes from piece where retire_t is null and x between ? and ? and y between ? and ?').all(S.frame.x - r, S.frame.x + r, S.frame.y - r, S.frame.y + r);
  const out = new Map();
  for (const q of R) {
    const w = S.repere(q.x, q.y), z = q.z / 100;
    const hit = B.find(({ b }) => w.u >= b.u0 - 2 && w.u <= b.u1 + 2 && w.v >= b.v0 - 2 && w.v <= b.v1 + 2 && z >= b.z0 - 2 && z <= b.z1 + 2);
    if (!hit) continue;
    const t = JSON.parse(q.etiquettes || '[]').find((e) => /^(module|circuit|pile):/.test(e)) || 'sans etiquette';
    const k = q.classe.replace(/^Build_|_C$/g, '') + ' (' + t + ')';
    if (!out.has(k)) out.set(k, { n: 0, ex: hit.p.nom });
    out.get(k).n++;
  }
  return [...out.entries()];
}

async function lancer(sites, opt = {}) {
  const pose = !!opt.pose, force = !!opt.force;
  let bloque = [];
  for (const S of sites) {
    const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, z0: Infinity, z1: -Infinity };
    for (const p of S.blocs) { const b = aabb(p); e.u0 = Math.min(e.u0, b.u0); e.u1 = Math.max(e.u1, b.u1); e.v0 = Math.min(e.v0, b.v0); e.v1 = Math.max(e.v1, b.v1); e.z0 = Math.min(e.z0, b.z0); e.z1 = Math.max(e.z1, b.z1); }
    const machines = S.blocs.reduce((s, p) => s + p.machines, 0), raff = S.bandes.reduce((s, b) => s + b.raffineries, 0);
    console.log('== ' + S.nom + ' :', S.blocs.length, 'blocs,', machines, 'machines dont', raff, 'raffineries,', S.bandes.length, 'bandes | u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v', Math.round(e.v0), '..', Math.round(e.v1), 'm, z', Math.round(e.z0), '..', Math.round(e.z1), 'm');
    fs.writeFileSync(path.join(__dirname, S.nom + '-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: S.frame, bandes: S.bandes, blocs: S.blocs }, null, 1));
    const C2 = controle(S);
    console.log('   ecarts trop faibles (' + ECART + ' m entre ensembles, ' + ECART_BANDES + ' m entre bandes) :', C2.length || 'aucun');
    for (const [k, x] of C2) console.log('     ' + (x.d ? x.d.toFixed(1) + ' m' : 'CHEVAUCHEMENT').padEnd(14), k);
    const G2 = gisements(S);
    console.log('   gisements a moins de 20 m :', G2.length || 'aucun');
    for (const g of G2) console.log('     ' + g.g.padEnd(40), g.d.toFixed(1), 'm de', g.qui);
    const P2 = pieces(S);
    console.log('   pieces deja posees dans les blocs :', P2.length ? '' : 'aucune');
    for (const [k, x] of P2) console.log('     ' + String(x.n).padStart(4) + ' ' + k.padEnd(50), 'ex.', x.ex);
    if (process.env.TRACER_AGENT !== 'geo') throw new Error('controle du relief : lancer avec TRACER_AGENT=geo');
    const R2 = await relief(S);
    console.log('   blocs dans le relief (bas a moins de 1 m du sol) :', R2.length || 'aucun');
    for (const r of R2.slice(0, 15)) console.log('     ' + r.nom.padEnd(60), 'bas', r.bas.toFixed(1), 'm, sol', r.sol.toFixed(1), 'm');
    if (C2.length || G2.length || R2.length) bloque.push(S.nom);
  }
  if (pose && bloque.length && !force) throw new Error('controles en echec (' + bloque.join(', ') + ') : hologrammes non poses');
  if (pose) {
    const { call } = require('./client');
    for (const S of sites) {
      const r = await call('ghost', S.blocs.map(({ nom, groupe, machines, acces, ...p }) => p), { name: S.nom, center: [0, 0], frame: S.frame });
      console.log('hologramme', S.nom, ':', r.blocks, 'blocs, fige');
    }
  }
}

module.exports = { site, lancer, boite, machine, aabb };
