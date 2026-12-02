// Plan d'implantation du site voisin S126 O146 (plan s-site1-cop-rf : acide nitrique x5, 432 /min : 216 pour S165 O195, 216
// pour S222 O139 par S172 O164), pose en hologramme « s126 » a la taille reelle des machines (clearanceData) avant le
// montage (utilisateur, 28/11/2026 : « go pour S126 avec obervatoire »).
// Au point du plan : le puits d'azote g6 (BP_FrackingCore5, plateau a 150-155 m), ou l'atelier nitrique-g6.js avait ete
// valide et monte le 05-06/11/2026 (demoli avec la table rase du 22/11). Meme montage, a l'effectif du plan : repere du
// coeur (u le long de la voie, cap 130 ; v vers l'est, cap 40), plancher a 176 m au-dessus des rochers ;
//  - rangee A : 7 melangeurs (u 70..190, v 30, cap 130) ; rangee B : 8 melangeurs (u 50..190, v 63, cap 310), face a face,
//    couloir central (toles, eau, azote) ; acide derriere chaque rangee ; 15 melangeurs a 96 % (Nitric Acid : 120 azote +
//    30 eau + 10 plaques -> 30 acide) ;
//  - cellule de toles au bout de l'atelier : 4 raffineries de lingots de fer purs (u 294, v 113..146, 83 %) et pile de 8
//    constructeurs de plaques (266, 103 ; 90 %) : 216 lingots -> 144 plaques ; minerai de fer de S172 O164 (116 /min) ;
//  - azote : pressuriseur du coeur a 250 % et 6 extracteurs sur les satellites du plan (28, 29, 30, 31, 32, 34 ; 1 728 m3) ;
//  - eau (source du plan : lac S167 O124, FGWaterVolume88, surface 2,5 m) : 2 extracteurs a 250 % (melangeurs 432, raffineries
//    66 m3/min ; le plan compte 150 m3 par melangeur au lieu de 30, d'ou ses 2 256 m3/min).
// Usage : node s126-plan.js [--pose]   ecrit s126-plan-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const C = require('../../../../data/clearanceData.json');
const MAP = require('../../../../data/mapObjects.json');

// repere du coeur g6 (nitrique-g6.js) ; l'hologramme prend u au cap 130 et v au cap 220 (v hologramme = -v du repere)
const G = { x: -143896, y: 122197 }, U = { x: -0.642788, y: 0.766044 }, V = { x: 0.766044, y: 0.642788 };
const FRAME = { x: G.x, y: G.y, z: 0, axis: 130 };
const local = (p) => { const dx = (p.x - G.x) / 100, dy = (p.y - G.y) / 100; return { u: dx * U.x + dy * U.y, v: dx * V.x + dy * V.y }; };
const boite = (cls) => {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
};
// machine en (u, v) du repere du coeur, cap monde, hauteur monde (m) ; haut : hauteur ajoutee (piles)
function machine(cls, u, v, z, cap, haut = 0, nom) {
  const b = boite(cls), yaw = cap - FRAME.axis;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, u: u + cx * Math.cos(a) - cy * Math.sin(a), v: -v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2,
    lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw };
}
const ZB = 176;
const RA = [...Array(7).keys()].map((k) => ({ key: 'A' + k, u: 70 + 20 * k, v: 30, cap: 130 }));
const RB = [...Array(8).keys()].map((k) => ({ key: 'B' + k, u: 50 + 20 * k, v: 63, cap: 310 }));
const RAF = [113, 124, 135, 146];
const SATS = ['28', '29', '30', '31', '32', '34'];
const EAU = [228, 250];                                           // extracteurs au lac, u (v 372), comme nitrique-g6.js
const find = (o, d = 0) => (d > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const WELLS = find(MAP.options.find((t) => t.tabId === 'resource_wells'));

const PLAN = { s126: [] };
for (const m of RA.concat(RB)) PLAN.s126.push(machine('Build_Blender_C', m.u, m.v, ZB, m.cap, 0, 'melangeur ' + m.key));
for (const [k, v] of RAF.entries()) PLAN.s126.push(machine('Build_OilRefinery_C', 294, v, ZB, 40, 0, 'raffinerie R' + k));
PLAN.s126.push(machine('Build_ConstructorMk1_C', 266, 103, ZB, -140, 7 * 10, 'pile de plaques (8 etages)'));
PLAN.s126.push(machine('Build_FrackingSmasher_C', 0, 0, 151.3, 0, 0, 'pressuriseur'));
for (const s of SATS) {
  const w = WELLS.find((x) => x.pathName.endsWith('BP_FrackingSatellite' + s));
  if (!w) throw new Error('satellite ' + s + ' introuvable dans mapObjects.json');
  const l = local(w);
  PLAN.s126.push(machine('Build_FrackingExtractor_C', l.u, l.v, w.z / 100, 0, 0, 'extracteur azote ' + s));
}
// extracteur : pied ~1 m sous la surface du lac (2,5 m)
for (const u of EAU) PLAN.s126.push(machine('Build_WaterPump_C', u, 372, 1.5, 0, 0, 'extracteur eau ' + u));

const emprise = (L) => { const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, z1: -Infinity }; for (const p of L) { const r = Math.hypot(p.lu, p.lv); e.u0 = Math.min(e.u0, p.u - r); e.u1 = Math.max(e.u1, p.u + r); e.v0 = Math.min(e.v0, p.v - r); e.v1 = Math.max(e.v1, p.v + r); e.z1 = Math.max(e.z1, p.z + p.lz); } return e; };
(async () => {
  fs.writeFileSync(path.join(__dirname, 's126-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, coeur: G, plan: PLAN }, null, 1));
  for (const [n, L] of Object.entries(PLAN)) { const e = emprise(L); console.log(n.padEnd(10), L.length, 'blocs | u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v (hologramme)', Math.round(e.v0), '..', Math.round(e.v1), 'm, sommet', Math.round(e.z1), 'm'); }
  if (process.argv.includes('--pose')) {
    for (const [n, L] of Object.entries(PLAN)) {
      const r = await call('ghost', L.map(({ nom, ...p }) => p), { name: n, center: [0, 0], frame: FRAME });
      console.log('hologramme', n, ':', r.blocks, 'blocs, fige');
    }
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
