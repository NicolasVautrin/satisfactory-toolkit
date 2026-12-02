// Plan d'implantation du site voisin S181 O168 (plan s-site1-cop-rf : rotors x9 (96 /min : 48 pour S165 O195, 48 pour
// S222 O139), poutres moulees x1 (64,8 pour S165), dissipateurs x1 (36 pour S222)), pose en hologramme « s181 » a la taille
// reelle des machines (clearanceData) avant le montage (utilisateur, 28/11/2026 : « go pour les sites voisins », « un plan a
// ete etabli pourquoi tu ne le suis pas ? », « positionne un hologram »).
// Au point du plan (plaine cotiere, sol 6-16 m, entre le fer S180 O168 et le calcaire S184 O151), eau de la source du plan
// (mer S188 O187 : 3 extracteurs, 2 tuyaux). Montage de la bande commune de S165 (repere du bloc : x = 100 v - 86 200,
// y = -100 u - 254 500), en l'air au-dessus de la plaine : une rangee de 16 raffineries au pas de 12 m (v 253 a 433 m,
// axe u 110 m : entre le rocher de 46 m a l'ouest et le pied du plateau a l'est, cote sud hors du replat de 50 m) sur
// deux etages, 20 m (cap 0 : entrees au sud) et 52 m (cap 180 : entrees au nord) ; piles sans fluide au-dessus (84 m).
// Fabriques dimensionnees au total du site, recettes de l'optimiseur :
//  - bas : k0-6 fer pur (416 lingots pour les vis ; minerai par la tete ouest), k7 libre (tete du cuivre, minerai venu
//    du sud), k8-15 cuivre pur (300 lingots) ;
//  - haut : k0-13 toles a la vapeur (300 toles : rotors 192, dissipateurs 108 ; lingots de cuivre du bas, tete ouest),
//    k14-15 beton humide (115,2 pour les poutres ; calcaire par la tete est, cote nord : le cote sud du bout est touche
//    le pied du plateau) ;
//  - piles : rotors A 1 x 5 et B 1 x 4 (Copper Rotor, 94,8 %), vis A 2 x 10 et B 2 x 8 (Cast Screw, 92,4 % : A -> rotors A,
//    B -> rotors B), dissipateurs 1 x 5 (Heat Sink, 96 %), acier compacte 2 x 9 (Compacted Steel Ingot, 96 %), poutres
//    1 x 2 (Molded Beam, 72 %) ;
//  - eau : haut 444 m3/min (2 extracteurs a 250 %), bas 208 (1), sur la mer au pied de la falaise.
// Usage : node s181-plan.js [--pose]   ecrit s181-plan-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const C = require('../../../../data/clearanceData.json');

const FRAME = { x: -186319.6251195969, y: 201332.79810252093, z: 0, axis: 248 };
const O = { x: -86200, y: -254500 };
const UV = (x, y) => ({ u: -(y - O.y) / 100, v: (x - O.x) / 100 });
const XY = (u, v) => ({ x: O.x + 100 * v, y: O.y - 100 * u });
const boite = (cls) => {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
};
function machine(cls, x, y, z, yawAncien, haut = 0, nom) {
  const b = boite(cls), p = UV(x, y), yaw = yawAncien + 90;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, u: p.u + cx * Math.cos(a) - cy * Math.sin(a), v: p.v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2,
    lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw };
}

// bande : axe u 110 m (y -265 500), k0 a v 253 m ; etages (m, monde) ; familles par position
const Y = -265500, X = (k) => -60900 + 1200 * k, Z = { bas: 20, haut: 52 }, ZPILES = 84;
const BANDE = {
  bas: (k) => (k <= 6 ? 'fer' : k === 7 ? null : 'cuivre'),
  haut: (k) => (k <= 13 ? 'toles' : 'beton'),
};
// extracteurs : emplacements de la base (eau_emplacement, mer, ok) au pied de la falaise ; etage servi
const EXTRACTEURS = [
  { f: 'haut', u: 143, v: 137 },
  { f: 'haut', u: 158, v: 99 },
  { f: 'bas', u: 61, v: 125 },
];
// piles : nom, v du centre (m), piles, etages, classe, pas (m), espacement (m)
const PILES = [
  ['rotors A', 248, 1, 5, 'Build_AssemblerMk1_C', 16, 10],
  ['vis A', 278, 2, 10, 'Build_ConstructorMk1_C', 12, 10],
  ['vis B', 314, 2, 8, 'Build_ConstructorMk1_C', 12, 10],
  ['rotors B', 344, 1, 4, 'Build_AssemblerMk1_C', 16, 10],
  ['dissipateurs', 368, 1, 5, 'Build_AssemblerMk1_C', 16, 10],
  ['acier', 398, 2, 9, 'Build_FoundryMk1_C', 16, 10],
  ['poutres', 428, 1, 2, 'Build_FoundryMk1_C', 12, 10],
];
const PLAN = { s181: [] };
for (const [f, fam] of Object.entries(BANDE)) for (let k = 0; k < 16; k++) if (fam(k)) PLAN.s181.push(machine('Build_OilRefinery_C', X(k), Y, Z[f], f === 'bas' ? 0 : 180, 0, f + ' ' + fam(k) + ' ' + k));
for (const e of EXTRACTEURS) { const p = XY(e.u, e.v); PLAN.s181.push(machine('Build_WaterPump_C', p.x, p.y, -18, 0, 0, 'extracteur ' + e.f + ' ' + e.u + '/' + e.v)); }
for (const [nom, v, n, etages, cls, pas, esp] of PILES) {
  for (let k = 0; k < n; k++) PLAN.s181.push(machine(cls, O.x + 100 * v + (k - (n - 1) / 2) * pas * 100, Y, ZPILES, 90, (etages - 1) * esp, nom + ' pile ' + k + ' (' + etages + ' etages)'));
}

const emprise = (L) => { const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, z1: -Infinity }; for (const p of L) { const r = Math.hypot(p.lu, p.lv); e.u0 = Math.min(e.u0, p.u - r); e.u1 = Math.max(e.u1, p.u + r); e.v0 = Math.min(e.v0, p.v - r); e.v1 = Math.max(e.v1, p.v + r); e.z1 = Math.max(e.z1, p.z + p.lz); } return e; };
(async () => {
  fs.writeFileSync(path.join(__dirname, 's181-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, origine: O, Y, bande: Object.fromEntries(Object.entries(BANDE).map(([f, fam]) => [f, [...Array(16).keys()].map(fam)])), extracteurs: EXTRACTEURS, piles: PILES, plan: PLAN }, null, 1));
  for (const [n, L] of Object.entries(PLAN)) { const e = emprise(L); console.log(n.padEnd(10), L.length, 'blocs | u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v', Math.round(e.v0), '..', Math.round(e.v1), 'm, sommet', Math.round(e.z1), 'm'); }
  if (process.argv.includes('--pose')) {
    for (const [n, L] of Object.entries(PLAN)) {
      const r = await call('ghost', L.map(({ nom, ...p }) => p), { name: n, center: [0, 0], frame: FRAME });
      console.log('hologramme', n, ':', r.blocks, 'blocs, fige');
    }
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
