// Plan d'implantation du site N108 O195 (plan s-site1-cop-rf : stators x34 (835,7 /min), cristaux temporels sur charbon
// converti du calcaire x10 (288,9), cristaux de quartz x1 (216) ; 45 modules, ~930 machines, eau 4 834 m3/min), pose en
// hologramme « n108 » a la taille reelle des machines (clearanceData) avant le montage (utilisateur, 28/11/2026 :
// « Implanter N108 d'abord », « amene moi sur place », « avec observatoir »).
// Au point du plan, bord nord d'une plaine plate (-5..+6 m, ~450 x 500 m entre les collines de 40-110 m au nord et a
// l'ouest et N61 au sud) :
//  - epine nord-sud le long de x -1945 (droite g122 -> N108 -> N61 des couloirs du plan), couloir libre de 44 m ;
//  - 8 bandes de stators (montage de S181 : rangee de 16 raffineries au pas de 12 m sur deux etages, piles au-dessus) :
//    2 colonnes de 192 m de part et d'autre de l'epine, 4 rangees au pas de 90 m au sud du point (y -990 / -900 / -810 /
//    -720) ; etages a 30 et 62 m (butte de 27 m sous le bout ouest de la premiere rangee), piles a 94 m ;
//    par module : 7 raffineries de lingots de fer purs, 3 constructeurs de tuyaux, 9 de fil, 5 assembleuses de stators ;
//    par bande : ~30 raffineries, piles fil 2 x 10 + 2 x 10, tuyaux 1 x 13, stators 2 x 11 ;
//  - cristaux de quartz : 5 raffineries au bout est de la bande est de la derniere rangee (etage du haut) ;
//  - cristaux temporels : bloc a l'est des bandes (x -1730..-1640), 10 modules au pas de 26 m du nord au sud, chacun un
//    collisionneur de diamants (52 x 22 m) et deux piles de 5 convertisseurs (charbon converti, cristaux temporels) ;
//  - eau : 16 extracteurs a 250 % aux sources du plan, 530 m a l'est (mer (-1490 ; -805) 3 934 m3/min, lac (-1543 ;
//    -737) 900), conduites vers les bandes (a tracer avec les couloirs).
// Repere de l'hologramme : centre au point du plan, u vers le nord (cap 270), v vers l'est (cap 0).
// Usage : node n108-plan.js [--pose]   ecrit n108-plan-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');
const C = require('../../../../data/clearanceData.json');

const FRAME = { x: -194509, y: -107947, z: 0, axis: 270 };
const boite = (cls) => {
  const bs = C[cls].boxes;
  const r = { x0: Math.min(...bs.map((b) => b.min.x)), x1: Math.max(...bs.map((b) => b.max.x)), y0: Math.min(...bs.map((b) => b.min.y)), y1: Math.max(...bs.map((b) => b.max.y)), z0: Math.min(...bs.map((b) => b.min.z)), z1: Math.max(...bs.map((b) => b.max.z)) };
  for (const k of Object.keys(r)) r[k] /= 100;
  return r;
};
// machine en (u, v) du repere (m), cap monde, hauteur monde (m) ; haut : hauteur ajoutee (piles)
function machine(cls, u, v, z, cap, haut = 0, nom) {
  const b = boite(cls), yaw = cap - FRAME.axis;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (yaw * Math.PI) / 180;
  return { nom, u: u + cx * Math.cos(a) - cy * Math.sin(a), v: v + cx * Math.sin(a) + cy * Math.cos(a), z: z + (b.z0 + b.z1 + haut) / 2,
    lu: (b.x1 - b.x0) / 2, lv: (b.y1 - b.y0) / 2, lz: (b.z1 - b.z0 + haut) / 2, yaw };
}
const uY = (y) => -(y + 1079.47);                               // u d'une ordonnee monde (m)
const vX = (x) => x + 1945.09;                                  // v d'une abscisse monde (m)

// --- bandes de stators -------------------------------------------------------------------------------------------------
// rangees au pas de 90 m (v4 : remontees de 29,5 m vers le nord, le gisement g304 (noeud N80 du plan, u -282 / v 160)
// etait sous la bande est de la 3e rangee ; il est maintenant entre la 3e et la 4e)
const RANGEES = [-60, -150, -240, -330];
// gisements dans l'emprise (noeuds du plan) : 20 m libres autour de chacun en plan (foreuse, sortie, ligne)
const GISEMENTS = [['g304 (N80, caterium)', -178491, -79788], ['g122 (N140, quartz brut)', -194230, -140422], ['g173 (fer)', -187933, -114624],
  ['g174 (fer)', -186902, -118340], ['g175 (fer)', -190787, -117690], ['g172 (calcaire)', -173249, -112173]];
const COLONNES = { ouest: (k) => -202 + 12 * k, est: (k) => 22 + 12 * k };
// etages a 45 / 77 m (v2 : a 30 m, l'etage bas des bandes est des rangees 3 et 4 tombait sur la butte de 33-41 m en
// (-1800..-1740 ; -800..-750)) ; piles a 109 m
const Z = { bas: 45, haut: 77 }, ZPILES = 109;
// piles par bande : nom, v du centre relatif au milieu de la bande (m), piles, etages, classe, pas (m), espacement (m)
const PILES = [
  ['fil A', -72, 2, 10, 'Build_ConstructorMk1_C', 12, 10],
  ['tuyaux', -36, 1, 13, 'Build_ConstructorMk1_C', 12, 10],
  ['stators A', -6, 1, 11, 'Build_AssemblerMk1_C', 16, 10],
  ['stators B', 18, 1, 11, 'Build_AssemblerMk1_C', 16, 10],
  ['fil B', 54, 2, 10, 'Build_ConstructorMk1_C', 12, 10],
];
// --- cristaux temporels --------------------------------------------------------------------------------------------------
// (v1 : collisionneurs a 1 m du bout est des bandes et a 4 m les uns des autres ; decale de 25 m vers l'est, pas de 32 m)
// (v2 : bout sud sur la butte de 41 m et la bosse de 16 m, collisionneurs enfonces (leur boite descend 9 m sous leur base) :
// bloc remonte de 130 m vers le nord, sur le plat, machines a 20 m)
const TCR = { v: vX(-1677), u0: uY(-1230), pas: 32, n: 10, z: 20 };    // (v4 : 3 m de plus vers l'est, 20 m libres autour de g172)
// --- eau (centres des groupes ; emplacements exacts lus dans la base au montage) ------------------------------------------
const EAU = [{ nom: 'mer', x: -1490, y: -805, n: 13, z: 3.4 }, { nom: 'lac', x: -1543, y: -737, n: 3, z: -10.1 }];

const PLAN = { n108: [] };
const L = PLAN.n108;
let fer = 0;
const FER = 238;
for (const [r, u] of RANGEES.entries()) for (const [c, V] of Object.entries(COLONNES)) {
  for (const [f, z] of Object.entries(Z)) for (let k = 0; k < 16; k++) {
    const cqz = c === 'est' && r === RANGEES.length - 1 && f === 'haut' && k >= 11;
    if (!cqz && fer >= FER) continue;
    if (!cqz) fer++;
    L.push(machine('Build_OilRefinery_C', u, V(k), z, f === 'bas' ? 0 : 180, 0, 'bande ' + c + ' ' + r + ' ' + f + ' ' + (cqz ? 'cristaux de quartz' : 'fer') + ' ' + k));
  }
  const vm = V(7.5);
  for (const [nom, dv, n, etages, cls, pas, esp] of PILES) {
    for (let k = 0; k < n; k++) L.push(machine(cls, u, vm + dv + (k - (n - 1) / 2) * pas, ZPILES, 0, (etages - 1) * esp, 'bande ' + c + ' ' + r + ' ' + nom + ' pile ' + k + ' (' + etages + ' etages)'));
  }
}
for (let i = 0; i < TCR.n; i++) {
  const u = TCR.u0 - i * TCR.pas;
  L.push(machine('Build_HadronCollider_C', u, TCR.v, TCR.z, 0, 0, 'cristaux temporels ' + i + ' collisionneur'));
  L.push(machine('Build_Converter_C', u, TCR.v + 40, TCR.z, 0, 4 * 16, 'cristaux temporels ' + i + ' convertisseurs charbon (5 etages)'));
  L.push(machine('Build_Converter_C', u, TCR.v + 58, TCR.z, 0, 4 * 16, 'cristaux temporels ' + i + ' convertisseurs cristaux (5 etages)'));
}
for (const g of EAU) for (let i = 0; i < g.n; i++) {
  const per = Math.ceil(Math.sqrt(g.n)), a = i % per, b = Math.floor(i / per);
  L.push(machine('Build_WaterPump_C', uY(g.y) - b * 22, vX(g.x) + a * 22, g.z, 0, 0, 'extracteur ' + g.nom + ' ' + i));
}

// controle : blocs de groupes differents (bande, module de cristaux temporels, groupe d'extracteurs) qui se chevauchent ou
// laissent moins de ECART m entre eux a hauteur commune (place des lignes, tetes et couloirs ; utilisateur, 28/11/2026,
// hologramme v1 : « y'a overlap a l'est non ? » : collisionneurs a 1 m du bout est des bandes)
const ECART = 15;
// groupe : une bande (bande <colonne> <rangee>), un module de cristaux temporels, une source d'eau (extracteurs places a
// titre indicatif : emplacements exacts lus dans la base au montage)
const groupe = (nom) => nom.split(' ').slice(0, /^extracteur/.test(nom) ? 2 : 3).join(' ');
function aabb(p) {
  const a = (p.yaw * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hu = c * p.lu + s * p.lv, hv = s * p.lu + c * p.lv;
  return { u0: p.u - hu, u1: p.u + hu, v0: p.v - hv, v1: p.v + hv, z0: p.z - p.lz, z1: p.z + p.lz };
}
// ecarts en plan, quelle que soit la hauteur (vu de dessus, le bloc au sol collait aux bandes en l'air) : ECART entre
// ensembles differents (bandes, cristaux temporels, eau), 8 m entre groupes voisins d'un meme ensemble
const ensemble = (g) => g.split(' ')[0];
function controle(B) {
  const bx = B.map((p) => ({ g: groupe(p.nom), nom: p.nom, b: aabb(p) })), out = new Map();
  for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) {
    const A = bx[i], Bb = bx[j];
    if (A.g === Bb.g) continue;
    const du = Math.max(0, A.b.u0 - Bb.b.u1, Bb.b.u0 - A.b.u1), dv = Math.max(0, A.b.v0 - Bb.b.v1, Bb.b.v0 - A.b.v1), d = Math.hypot(du, dv);
    if (d >= (ensemble(A.g) === ensemble(Bb.g) ? 8 : ECART)) continue;
    const k = [A.g, Bb.g].sort().join(' | ');
    if (!out.has(k) || d < out.get(k).d) out.set(k, { d, a: A.nom, b: Bb.nom });
  }
  return [...out.entries()].sort((x, y) => x[1].d - y[1].d);
}
// relief sous chaque bloc (base geographique, TRACER_AGENT=geo) : bloc dont le bas est a moins de 1 m au-dessus du sol le
// plus haut de son emprise (utilisateur, 29/11/2026 : « la bande posee au sol a l'est overlap le terrain ») ; extracteurs
// exclus (poses sur l'eau)
async function relief(B) {
  const geo = require('./geo-agent');
  const out = [];
  for (const p of B) {
    if (/^extracteur/.test(p.nom)) continue;
    const b = aabb(p), pts = [];
    for (let u = b.u0; u <= b.u1 + 0.01; u += Math.max(2, (b.u1 - b.u0) / 6)) for (let v = b.v0; v <= b.v1 + 0.01; v += Math.max(2, (b.v1 - b.v0) / 6)) pts.push({ x: (FRAME.x / 100 + v) * 100, y: (FRAME.y / 100 - u) * 100 });
    const z = (await geo.call('reliefPoints', pts, 90000, -60000)).z.filter((h) => h != null);
    const sol = Math.max(...z) / 100, bas = p.z - p.lz;
    if (bas < sol + 1) out.push({ nom: p.nom, sol, bas });
  }
  return out;
}
const emprise = (B) => { const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity, z1: -Infinity }; for (const p of B) { const r = Math.hypot(p.lu, p.lv); e.u0 = Math.min(e.u0, p.u - r); e.u1 = Math.max(e.u1, p.u + r); e.v0 = Math.min(e.v0, p.v - r); e.v1 = Math.max(e.v1, p.v + r); e.z1 = Math.max(e.z1, p.z + p.lz); } return e; };
(async () => {
  const machines = L.reduce((a, p) => a + (/\((\d+) etages\)/.test(p.nom) ? (/pile/.test(p.nom) ? 1 : 1) * +p.nom.match(/\((\d+) etages\)/)[1] : 1), 0);
  fs.writeFileSync(path.join(__dirname, 'n108-plan-state.json'), JSON.stringify({ date: new Date().toISOString(), frame: FRAME, rangees: RANGEES, piles: PILES, tcr: TCR, eau: EAU, plan: PLAN }, null, 1));
  for (const [n, B] of Object.entries(PLAN)) { const e = emprise(B); console.log(n.padEnd(8), B.length, 'blocs,', machines, 'machines (raffineries de fer ' + fer + ') | u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v', Math.round(e.v0), '..', Math.round(e.v1), 'm, sommet', Math.round(e.z1), 'm'); }
  const C2 = controle(L);
  console.log('ecarts de moins de ' + ECART + ' m en plan entre ensembles (8 m entre groupes voisins) :', C2.length ? '' : 'aucun');
  for (const [k, e] of C2) console.log('  ' + (e.d ? e.d.toFixed(1) + ' m' : 'CHEVAUCHEMENT').padEnd(14), k, '(' + e.a + ' / ' + e.b + ')');
  if (C2.length && process.argv.includes('--pose') && !process.argv.includes('--force')) throw new Error('ecarts trop faibles : hologramme non pose');
  if (process.env.TRACER_AGENT !== 'geo') throw new Error('controle du relief : lancer avec TRACER_AGENT=geo');
  const G2 = [];
  for (const [nom, gx, gy] of GISEMENTS) {
    const gu = -(gy / 100 + 1079.47), gv = gx / 100 + 1945.09;
    let d = Infinity, qui = null;
    for (const p of L) { const b = aabb(p), du = Math.max(0, b.u0 - gu, gu - b.u1), dv = Math.max(0, b.v0 - gv, gv - b.v1), e = Math.hypot(du, dv); if (e < d) { d = e; qui = p.nom; } }
    console.log('gisement ' + nom.padEnd(26), 'u', gu.toFixed(0), 'v', gv.toFixed(0), '| bloc le plus proche a', d.toFixed(1), 'm (' + qui + ')');
    if (d < 20) G2.push(nom);
  }
  if (G2.length && process.argv.includes('--pose') && !process.argv.includes('--force')) throw new Error('gisements couverts : ' + G2.join(', '));
  const R2 = await relief(L);
  console.log('blocs enterres (bas a moins de 1 m au-dessus du sol de leur emprise) :', R2.length ? R2.length : 'aucun');
  for (const r of R2.slice(0, 20)) console.log('  ' + r.nom.padEnd(64), 'bas', r.bas.toFixed(1), 'm, sol', r.sol.toFixed(1), 'm');
  if (R2.length && process.argv.includes('--pose') && !process.argv.includes('--force')) throw new Error('blocs dans le relief : hologramme non pose');
  if (process.argv.includes('--pose')) {
    for (const [n, B] of Object.entries(PLAN)) {
      const r = await call('ghost', B.map(({ nom, ...p }) => p), { name: n, center: [0, 0], frame: FRAME });
      console.log('hologramme', n, ':', r.blocks, 'blocs, fige');
    }
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
