// Plan d'implantation du site N309 E222 (plan s-site1-cop-rf-n192f, noeud s155 : acide nitrique x4, 341,7 /min : 216 pour
// le nucleaire nord-est N254 E135, 125,7 pour S8 O1), pose en hologramme « n309 » a la taille reelle des machines
// (clearanceData) avant le montage (utilisateur, 02/12/2026 : « on passe aux sites », site choisi : N309 E222).
// Montage de S126 (s126-plan.js, s126.js) a l'effectif du plan, autour du puits d'azote BP_FrackingCore3 (77 m) :
//  - 2 rangees de 6 melangeurs face a face (u 60..160 m, v -16,5 / +16,5), couloir central (plaques, eau, azote) ; 12 melangeurs
//    a 95 % (Nitric Acid : 120 azote + 30 eau + 10 plaques -> 30 acide) ;
//  - cellule de plaques au bout : 3 raffineries de lingots de fer purs (88 %) et pile de 6 constructeurs de plaques (95 %) :
//    171 lingots -> 114 plaques ; minerai de fer de N240 E241 (92 /min) ;
//  - azote : pressuriseur du coeur a 250 % et 6 extracteurs sur les satellites du plan (15, 16, 14, 19, 23_5, 20) ;
//  - eau : 2 extracteurs a 250 % sur le lac au nord-est (FGWaterVolume147, surface 6,5 m), ~395 m3/min.
// Orientation : axe u cherche tous les 15 deg ; garde celui dont le plancher (relief le plus haut sous les rangees et la
// cellule, base geo n309-relief.json, + 2 m) est le plus bas, sans machine a moins de 12 m d'un satellite.
// Usage : node n309-plan.js [--axe deg] [--plancher m] [--pose]   ecrit n309-plan-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const C = require('../../../../data/clearanceData.json');
const MAP = require('../../../../data/mapObjects.json');
const RELIEF = require(path.join(process.env.TEMP || 'C:/Users/nicolasv/AppData/Local/Temp', 'claude/02bef05e2ebfebf5/1de04a93-9984-4f9a-8020-e8ac897bb06e/scratchpad/n309-relief.json'));

const G = { x: 223618, y: -311503, z: 7674 };                      // coeur BP_FrackingCore3 (releve en jeu le 02/12/2026)
const SATS = ['15', '16', '14', '19', '23_5', '20'];
const LAC = { x: 228904, y: -297784, z: 650 };                     // FGWaterVolume147
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const find = (o, d = 0) => (d > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const WELLS = find(MAP.options.find((t) => t.tabId === 'resource_wells'));
const sat = (s) => { const w = WELLS.find((x) => x.pathName.endsWith('BP_FrackingSatellite' + s)); if (!w) throw new Error('satellite ' + s + ' absent'); return w; };
const boite = (cls) => {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
};
const Z = RELIEF.Z, sol = (x, y) => RELIEF.z[Math.round((y - Z.y0) / Z.pas) * RELIEF.nx + Math.round((x - Z.x0) / Z.pas)];

function implantation(axe) {
  const a = (axe * Math.PI) / 180, U = { x: Math.cos(a), y: Math.sin(a) }, V = { x: -Math.sin(a), y: Math.cos(a) };
  const monde = (u, v) => ({ x: G.x + 100 * (u * U.x + v * V.x), y: G.y + 100 * (u * U.y + v * V.y) });
  const local = (p) => { const dx = (p.x - G.x) / 100, dy = (p.y - G.y) / 100; return { u: dx * U.x + dy * U.y, v: dx * V.x + dy * V.y }; };
  // machines (u, v, cap relatif a l'axe, classe, nom)
  const M = [];
  // rangees face a face (montage de S126 : entrees du cote +v du repere de la machine) : A en v -16,5 (cap 0, entrees vers +v),
  // B en v +16,5 (cap 180, entrees vers -v), couloir central entre les deux
  for (let k = 0; k < 6; k++) M.push({ cls: 'Build_Blender_C', u: 60 + 20 * k, v: -16.5, cap: 0, nom: 'melangeur A' + k });
  for (let k = 0; k < 6; k++) M.push({ cls: 'Build_Blender_C', u: 60 + 20 * k, v: 16.5, cap: 180, nom: 'melangeur B' + k });
  for (let k = 0; k < 3; k++) M.push({ cls: 'Build_OilRefinery_C', u: 205, v: -15 + 15 * k, cap: 90, nom: 'raffinerie R' + k });
  M.push({ cls: 'Build_ConstructorMk1_C', u: 182, v: 0, cap: 0, nom: 'pile de plaques (6 etages)', haut: 5 * 10 });
  // plancher : relief le plus haut sous l'emprise de chaque machine (boite agrandie de 2 m), + 2 m
  // relief inconnu (aucun contact de la base geo, au nord de y -3 240 m) : orientation ecartee
  let plancher = -Infinity, conflit = 0, inconnu = 0;
  const S = SATS.map((s) => local(sat(s)));
  for (const m of M) {
    const b = boite(m.cls), r = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2 + 2;
    for (let du = -r; du <= r; du += 5) for (let dv = -r; dv <= r; dv += 5) { const p = monde(m.u + du, m.v + dv), h = sol(p.x, p.y); if (h != null) plancher = Math.max(plancher, h + 2); else inconnu++; }
    for (const s of S) if (Math.hypot(s.u - m.u, s.v - m.v) < r + 12) conflit++;
  }
  return { axe, U, V, monde, local, M, S, plancher: inconnu ? Infinity : Math.ceil(plancher), conflit, inconnu };
}

const choix = opt('axe') != null ? implantation(Number(opt('axe'))) : (() => {
  const L = [];
  for (let axe = 0; axe < 360; axe += 15) L.push(implantation(axe));
  for (const i of L) console.log('axe', String(i.axe).padStart(3), 'plancher', i.plancher, 'm', i.conflit ? '| ' + i.conflit + ' conflits avec les satellites' : '');
  return L.filter((i) => !i.conflit).sort((p, q) => p.plancher - q.plancher)[0];
})();
if (!choix) { console.error('ECHEC aucune orientation sans conflit'); process.exit(1); }
// --plancher m : plancher impose (bosses du relief plus fines que la grille de 10 m, vues rouges dans l'hologramme)
if (opt('plancher') != null) choix.plancher = Number(opt('plancher'));
console.log('retenu : axe', choix.axe, 'deg, plancher', choix.plancher, 'm');

// blocs d'hologramme (repere : origine au coeur, u le long de l'axe, v hologramme = -v)
const FRAME = { x: G.x, y: G.y, z: 0, axis: choix.axe };
function bloc(cls, u, v, z, cap, haut = 0, nom) {
  const b = boite(cls), yaw = cap, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, u: u + cx * Math.cos(a) - cy * Math.sin(a), v: -v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2, lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw };
}
const PLAN = { n309: [] };
for (const m of choix.M) PLAN.n309.push(bloc(m.cls, m.u, m.v, choix.plancher, m.cap, m.haut || 0, m.nom));
PLAN.n309.push(bloc('Build_FrackingSmasher_C', 0, 0, G.z / 100, 0, 0, 'pressuriseur'));
for (const [i, s] of SATS.entries()) { const w = sat(s), l = choix.local(w); PLAN.n309.push(bloc('Build_FrackingExtractor_C', l.u, l.v, w.z / 100, 0, 0, 'extracteur azote ' + s)); }
// eau : 2 extracteurs au bord sud-ouest du lac, cote site (surface 6,5 m, pied ~1 m dessous)
{ const l = choix.local({ x: LAC.x - 2500, y: LAC.y - 1500 }); for (const dv of [-8, 8]) PLAN.n309.push(bloc('Build_WaterPump_C', l.u, l.v + dv, 5.5, 0, 0, 'extracteur eau ' + dv)); }

const emprise = (L) => { const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, z1: -Infinity }; for (const p of L) { const r = Math.hypot(p.lu, p.lv); e.u0 = Math.min(e.u0, p.u - r); e.u1 = Math.max(e.u1, p.u + r); e.v0 = Math.min(e.v0, p.v - r); e.v1 = Math.max(e.v1, p.v + r); e.z1 = Math.max(e.z1, p.z + p.lz); } return e; };
(async () => {
  fs.writeFileSync(path.join(__dirname, 'n309-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, coeur: G, axe: choix.axe, plancher: choix.plancher, plan: PLAN }, null, 1));
  for (const [n, L] of Object.entries(PLAN)) { const e = emprise(L); console.log(n.padEnd(10), L.length, 'blocs | u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v', Math.round(e.v0), '..', Math.round(e.v1), 'm, sommet', Math.round(e.z1), 'm'); }
  if (process.argv.includes('--pose')) {
    for (const [n, L] of Object.entries(PLAN)) {
      const r = await call('ghost', L.map(({ nom, ...p }) => p), { name: n, center: [0, 0], frame: FRAME });
      console.log('hologramme', n, ':', r.blocks, 'blocs, fige (collisions a relire avec ghostGet)');
    }
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
