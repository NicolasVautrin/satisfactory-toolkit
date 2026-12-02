// Plan d'implantation du site S90 O198 (plan s-site1-cop-rf : oscillateurs x3 (28,8 /min), toles alclad x1 (360), coke de
// petrole x1 (70,3), coke (petrochimie) x1 (73,7), mixte caoutchouc + plastique x1 (164,7), caoutchouc x1 (15,1)), pose en
// hologramme « s90 » a la taille reelle des machines (clearanceData) avant le montage (utilisateur, 28/11/2026 : « go pour
// S90, observatoir et amene moi sur place », « positionne un hologram »).
// Au point du plan, sur la mer (falaise de 160-240 m a l'est) : montage de la bande commune de S165 (rangee de 16 raffineries
// au pas de 12 m sur deux etages a 0 et 32 m, extracteurs dessous, piles sans fluide au-dessus a 64 m), a l'ouest du point,
// le long du nord-sud (mer profonde et libre sur ~240 x 390 m). Fabriques dimensionnees au total du site (libelles des types
// du plan, une-passe-ns-fer.json, ramenes aux debits de S90) :
//  - raffineries (30) : alumine 2, chutes 3, cuivre pur 4 (alclad) ; residu lourd 6, coke 2, caoutchouc residuel 4,
//    plastique recycle 4, caoutchouc recycle 5 (petrochimie, 4 modules) ; melangeurs de carburant dilue 3 (bout sud) ;
//  - piles : faconneuses d'oscillateurs 2 x 8 (Insulated Crystal Oscillator, 96 %), assembleuses d'alclad 2 x 6, fonderies
//    de lingots purs d'aluminium 2 x 6 ;
//  - eau 427 m3/min (source du plan : mer a 81 m) : 2 extracteurs a 250 % sous la bande.
// Repere de l'hologramme : centre au point du plan, u vers le nord (cap 270), v vers l'est (cap 0).
// Usage : node s90-plan.js [--pose]   ecrit s90-plan-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const C = require('../../../../data/clearanceData.json');

const FRAME = { x: -197589, y: 89599, z: 0, axis: 270 };
const boite = (cls) => {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
};
// machine en (u, v) du repere, cap monde, hauteur monde (m) ; haut : hauteur ajoutee (piles)
function machine(cls, u, v, z, cap, haut = 0, nom) {
  const b = boite(cls), yaw = cap - FRAME.axis;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, u: u + cx * Math.cos(a) - cy * Math.sin(a), v: v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2,
    lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw };
}
const V = -150;                                                  // axe de la bande (150 m a l'ouest du point)
const U = (k) => -110 + 12 * k;                                  // k0 a 110 m au sud, k15 a 70 m au nord
const BANDE = {
  bas: ['alumine', 'alumine', 'chutes', 'chutes', 'chutes', 'cuivre', 'cuivre', 'cuivre', 'cuivre', 'residu', 'residu', 'residu', 'coke', 'coke', null, null],
  haut: ['residu', 'residu', 'residu', 'res. caoutchouc', 'res. caoutchouc', 'res. caoutchouc', 'res. caoutchouc', 'plastique', 'plastique', 'plastique', 'plastique',
    'caoutchouc rec.', 'caoutchouc rec.', 'caoutchouc rec.', 'caoutchouc rec.', 'caoutchouc rec.'],
};
// piles : nom, u du centre, piles, etages, classe, pas (m), espacement (m)
const PILES = [
  ['faconneuses oscillateurs', -79, 2, 8, 'Build_ManufacturerMk1_C', 22, 14],
  ['assembleuses alclad', -22, 2, 6, 'Build_AssemblerMk1_C', 16, 10],
  ['fonderies aluminium', 26, 2, 6, 'Build_SmelterMk1_C', 12, 10],
];
const PLAN = { s90: [] };
for (const [f, fam] of Object.entries(BANDE)) fam.forEach((n, k) => { if (n) PLAN.s90.push(machine('Build_OilRefinery_C', U(k), V, f === 'bas' ? 0 : 32, f === 'bas' ? 270 : 90, 0, f + ' ' + n + ' ' + k)); });
for (const u of [-50, 20]) PLAN.s90.push(machine('Build_WaterPump_C', u, V - 25, -18, 0, 0, 'extracteur ' + u));
for (const v of [-190, -170, -150]) PLAN.s90.push(machine('Build_Blender_C', -140, v, 0, 270, 0, 'melangeur carburant dilue ' + v));
for (const [nom, uc, n, etages, cls, pas, esp] of PILES) for (let k = 0; k < n; k++) PLAN.s90.push(machine(cls, uc + (k - (n - 1) / 2) * pas, V, 64, 0, (etages - 1) * esp, nom + ' pile ' + k + ' (' + etages + ' etages)'));

const emprise = (L) => { const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, z1: -Infinity }; for (const p of L) { const r = Math.hypot(p.lu, p.lv); e.u0 = Math.min(e.u0, p.u - r); e.u1 = Math.max(e.u1, p.u + r); e.v0 = Math.min(e.v0, p.v - r); e.v1 = Math.max(e.v1, p.v + r); e.z1 = Math.max(e.z1, p.z + p.lz); } return e; };
(async () => {
  fs.writeFileSync(path.join(__dirname, 's90-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, bande: BANDE, piles: PILES, plan: PLAN }, null, 1));
  for (const [n, L] of Object.entries(PLAN)) { const e = emprise(L); console.log(n.padEnd(10), L.length, 'blocs | u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v', Math.round(e.v0), '..', Math.round(e.v1), 'm, sommet', Math.round(e.z1), 'm'); }
  if (process.argv.includes('--pose')) {
    for (const [n, L] of Object.entries(PLAN)) {
      const r = await call('ghost', L.map(({ nom, ...p }) => p), { name: n, center: [0, 0], frame: FRAME });
      console.log('hologramme', n, ':', r.blocks, 'blocs, fige');
    }
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
