// Plan d'implantation du site N68 E62 (plan s-site1-cop-rf-n192f, noeud s165 : 147 modules, 1 650 machines), utilisateur,
// 02/12/2026 : « go pour modeliser N68 E62 et amene moi sur place ». Hologramme « n68 » (implantation-lib.js) v1 pour
// juger la taille et la place du site avant tout couloir.
// Modules (plan-carte/passe2.js, passe3.js, haut-modules.js) :
//  - rotors x122 (1 363 /min) : par module 1 assembleuse (rotor de cuivre) + 4 constructeurs de vis coulees + 3 raffineries
//    (fer pur, cuivre pur, toles a la vapeur) ; montage de S181 (s181.js) : bande de 16 positions, bas fer pur k0-6 / cuivre
//    pur k8-15 (k7 libre : tete du cuivre), haut toles k0-13 ; piles rotors A 1x5, vis A 2x10, vis B 2x8, rotors B 1x4 :
//    9 modules par bande -> 14 bandes (126 modules, charge partielle admise) ;
//  - plaques de fer x10 (2 502 /min) : 6 raffineries de fer pur + 13 constructeurs par module -> 2 bandes de 30 raffineries,
//    piles de 5 x 13 constructeurs ;
//  - poudre de cuivre x1 (80,9 /min, 40 %) : 13 raffineries de cuivre pur + 2 constructeurs -> petite bande de 7 positions ;
//  - bloc quantique x14 (55,8 /min) : par module 9 collisionneurs (5 matiere noire, 4 pate nucleaire), 8 encodeurs (2
//    serveurs IA, 3 processeurs, 3 oscillateurs de superposition), 4 convertisseurs, 6 faconneuses (4 propulseurs, 2
//    cellules de singularite), 5 raffineries de beton, 1 broyeur ; machines a fluide : trois etages par module
//    (collisionneurs, encodeurs, reste), modules en rangees au pas de 70 m.
// Terrain (base geo, 02/12) : plateau de 95-150 m (bosses a 200 m), reliefs de 200-300 m au sud-ouest ; eau : lacs a 58 m
// dans le creux au sud du point (FGWaterVolume14 / 15 / 16 / 13 / 12_2), grands lacs a 131 m au sud-ouest (8, 9, 10).
// Repere : centre au point du plan (62 231 ; -68 236), u vers l'est, v vers le sud (m).
// Usage : TRACER_AGENT=geo node n68-plan.js [--z bas,haut,piles] [--pose] [--force]   ecrit n68-plan-state.json
'use strict';
const I = require('./implantation-lib');

const FRAME = { x: 62231, y: -68236, z: 0, axis: 0 };
const S = I.site('n68', FRAME);
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const ZZ = (opt('z') || '172,204,236').split(',').map(Number);
const Z = [ZZ[0], ZZ[1]], ZPILES = ZZ[2], PAS_BANDES = 44, EPINE = 22;
const CON = 'Build_ConstructorMk1_C', ASM = 'Build_AssemblerMk1_C';

const BANDES = [];
for (let i = 0; i < 14; i++) BANDES.push({ g: 'rotors ' + i, n: 16,
  recette: (e, k) => (e === 'bas' ? (k <= 6 ? 'fer pur' : k >= 8 ? 'cuivre pur' : null) : k <= 13 ? 'toles vapeur' : null),
  piles: [['rotors A', -95, 1, 5, ASM, 16, 10], ['vis A', -65, 2, 10, CON, 12, 7], ['vis B', -29, 2, 8, CON, 12, 7], ['rotors B', 1, 1, 4, ASM, 16, 10]] });
for (let i = 0; i < 2; i++) BANDES.push({ g: 'plaques ' + i, n: 15, recette: () => 'fer pur', piles: [['plaques', 0, 5, 13, CON, 12, 7]] });
BANDES.push({ g: 'poudre', n: 7, recette: (e, k) => (e === 'bas' || k < 6 ? 'cuivre pur' : null), piles: [['poudre', 0, 1, 2, CON, 12, 7]] });

// gisements (data/mapObjects.json) : le point du plan est sur un amas (fer pur x5, cuivre pur, calcaire, or, soufre) ;
// 20 m libres autour de chacun (foreuse, sortie, ligne), comme n196-plan.js
const data = require('../../../../data/mapObjects.json');
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const GIS = find(data.options.find((t) => t.tabId === 'resource_nodes')).concat(find(data.options.find((t) => t.tabId === 'resource_wells')))
  .map((n) => ({ u: (n.x - FRAME.x) / 100, v: (n.y - FRAME.y) / 100, z: n.z / 100 })).filter((n) => Math.hypot(n.u, n.v) < 2000);
// marge de 20 m en plan autour d'un gisement seulement si le bas du bloc est a moins de 30 m au-dessus de lui (v2 :
// utilisateur, 02/12/2026, vue du nord du centre : « ca fait un sacre trou la quand meme » ; une foreuse (~20 m) tient sous
// une bande a 172 m, les gisements de l'amas sont a 100-140 m)
const MARGE = 20, DEGAGEMENT = 30;
const loin = (e, zBas = 0) => GIS.every((g) => zBas - g.z >= DEGAGEMENT || Math.hypot(Math.max(0, e.u0 - g.u, g.u - e.u1), Math.max(0, e.v0 - g.v, g.v - e.v1)) >= MARGE);
function emprise(u, v0, sens, b) {
  const V = (k) => v0 + sens * 12 * k, vm = V((b.n - 1) / 2);
  const vs = [V(0) - 10 * sens, V(b.n - 1) + 10 * sens];
  for (const [, dv, n, , , pas] of b.piles) for (const k of [0, n - 1]) { const c = vm + sens * (dv + (k - (n - 1) / 2) * pas); vs.push(c - 10, c + 10); }
  return { u0: u - 12, u1: u + 12, v0: Math.min(...vs), v1: Math.max(...vs) };
}
// bandes de part et d'autre de l'epine est-ouest, colonnes au pas de 44 m : chacune prend la colonne libre la plus proche du
// centre a 20 m au moins de tout gisement
const SLOTS = [];
for (let c = -14; c <= 14; c++) for (const sens of [-1, 1]) SLOTS.push({ u: c * PAS_BANDES, sens, v0: sens * (EPINE + 10), d: Math.abs(c) + (sens > 0 ? 0.25 : 0) });
SLOTS.sort((a, b) => a.d - b.d);
const pris = new Set(), places = [];
for (const b of BANDES) {
  const s = SLOTS.find((q) => !pris.has(q) && loin(emprise(q.u, q.v0, q.sens, b), Z[0] - 5));
  if (!s) throw new Error('aucune colonne libre pour ' + b.g);
  pris.add(s);
  places.push({ b, s });
  S.bande(b.g, { u: s.u, v0: s.v0, sens: s.sens, n: b.n, z: Z, zPiles: ZPILES, recette: b.recette, piles: b.piles });
}
for (const p of places) console.log('  ', p.b.g.padEnd(12), 'u', String(p.s.u).padStart(5), p.s.sens < 0 ? 'nord' : 'sud');
const uMax = Math.max(...places.map((p) => p.s.u));

// bloc quantique a l'est des bandes : 14 modules en 2 colonnes au pas de 330 m, rangees au pas de 70 m (une rangee sautee
// si un module tombe a moins de 20 m d'un gisement) ; par module, trois etages (collisionneurs, encodeurs, convertisseurs +
// faconneuses + raffineries + broyeur) alignes le long de u
// (v1 : a l'est des bandes, les gisements de l'est repoussaient le bloc dans les montagnes du sud, sol a 262 m) : a
// l'ouest, sur les grands lacs au niveau du plateau (FGWaterVolume7 / 8 / 9, 131 m) ; --quantique u,v pour essayer ailleurs
// (essais du 02/12 : a l'ouest sur les lacs, 2 colonnes, les modules debordaient sur les bandes et le relief montait a
// 330 m ; au nord, 3 colonnes depuis (-330 ; -700) : rien dans le relief, aucun gisement, aucun chevauchement)
// v2 (02/12, « ca fait un sacre trou ») : bandes au-dessus de l'amas de gisements, bloc colle au nord des bandes (3 colonnes,
// rangees de -498 a -266) ; pose avec --force (le controle des gisements d'implantation-lib est en plan, sans la hauteur)
const QPOS = (opt('quantique') || '-468,-498').split(',').map(Number);
const QU0 = QPOS[0], QV0 = QPOS[1], QZ = ZZ[0] + 3;
const MOD = [
  [0, [['Build_HadronCollider_C', 9, 26, 'collisionneur']]],
  [32, [['Build_QuantumEncoder_C', 8, 26, 'encodeur']]],
  [64, [['Build_Converter_C', 4, 20, 'convertisseur'], ['Build_ManufacturerMk1_C', 6, 20, 'faconneuse'], ['Build_OilRefinery_C', 5, 14, 'raffinerie de beton'], ['Build_ResourceSink_C', 1, 20, 'broyeur']]],
];
// emplacements des modules : grille autour du site (u au pas de 110 m, v de 70 m) ; retenus si libres de gisements (20 m),
// hors des bandes (15 m) et au-dessus du relief (sol <= etage des collisionneurs - 3 m, base geo) ; les 14 plus proches du
// centre, sans chevauchement (emprise d'un module : 300 x 56 m)
const BANDES_E = places.map((p) => emprise(p.s.u, p.s.v0, p.s.sens, p.b));
const QL = 300, QW = 56;
async function emplacementsQuantique() {
  const geo = require('./geo-agent');
  const cand = [];
  for (let u = -1000; u <= 1000; u += 110) for (let v = -1000; v <= 1000; v += 70) {
    const e = { u0: u - 12, u1: u + QL, v0: v - QW / 2, v1: v + QW / 2 };
    if (!loin(e)) continue;
    if (BANDES_E.some((b) => !(e.u1 + 15 < b.u0 || b.u1 + 15 < e.u0 || e.v1 + 15 < b.v0 || b.v1 + 15 < e.v0))) continue;
    cand.push({ u, v, e, d: Math.hypot(u + QL / 2, v) });
  }
  const pts = [];
  for (const c of cand) for (let du = 0; du <= QL; du += 50) for (const dv of [-QW / 2, 0, QW / 2]) pts.push(S.monde(c.u + du, c.v + dv));
  const z = (await geo.call('reliefPoints', pts, 60000, -20000)).z;
  let j = 0;
  for (const c of cand) { let m = -Infinity; for (let du = 0; du <= QL; du += 50) for (let k = 0; k < 3; k++) { const h = z[j++]; if (h != null) m = Math.max(m, h / 100); } c.sol = m; }
  const ok = cand.filter((c) => c.sol <= QZ - 3).sort((a, b) => a.d - b.d), pris2 = [];
  for (const c of ok) {
    if (pris2.some((p) => !(c.e.u1 + 10 < p.e.u0 || p.e.u1 + 10 < c.e.u0 || c.e.v1 + 10 < p.e.v0 || p.e.v1 + 10 < c.e.v0))) continue;
    pris2.push(c);
    if (pris2.length === 14) break;
  }
  if (pris2.length < 14) throw new Error('bloc quantique : ' + pris2.length + ' emplacements seulement');
  return pris2;
}
let quantique = 0;
// bloc compact (v1, apres une recherche d'emplacements libres qui les dispersait tout autour du site) : 2 colonnes de 7
// modules a l'est des bandes, rangees au pas de 70 m ; modules sur un gisement decales d'une rangee ; etage des
// collisionneurs au-dessus du sol le plus haut de l'emprise (releve tous les 10 m) + 5 m
async function poserQuantique() {
  const geo = require('./geo-agent');
  const E = [];
  const NC = Number(opt('qcols') || 3);
  for (let r = 0; E.length < 14 && r < 30; r++) for (const col of [...Array(NC).keys()]) {
    if (E.length >= 14) break;
    // v2 : rangees au pas de 58 m (6 m pour les lignes entre collisionneurs), 12 m entre colonnes
    const u = QU0 + col * (QL + 12), v = QV0 + r * 58, e = { u0: u - 12, u1: u + QL, v0: v - QW / 2, v1: v + QW / 2 };
    if (loin(e, QZ)) E.push({ u, v, e });
  }
  // blocs du bloc (un seul ensemble « quantique » : 6 m entre modules voulus, pour les lignes)
  const blocs = (qz) => {
    const out = [];
    for (const [m, c] of E.entries()) for (const [dz, groupes] of MOD) {
      let u = c.u;
      for (const [cls, n, pas, nom] of groupes) for (let k = 0; k < n; k++) { out.push(I.machine(FRAME, cls, u, c.v, qz + dz, 90, 0, 'quantique ' + m + ' ' + nom + ' ' + k, 'quantique')); u += pas; }
    }
    return out;
  };
  // etage des collisionneurs : sol le plus haut sous chaque bloc (echantillonne comme le controle d'implantation-lib, dans
  // l'emprise de chaque boite) ; le bas de chaque boite (un collisionneur descend 9 m sous sa base) a 2 m au moins au-dessus
  let qz = QZ;
  const B0 = blocs(0), pts = [], idx = [];
  for (const [i, p] of B0.entries()) {
    const b = I.aabb(p);
    for (let u = b.u0; u <= b.u1 + 0.01; u += Math.max(2, (b.u1 - b.u0) / 6)) for (let v = b.v0; v <= b.v1 + 0.01; v += Math.max(2, (b.v1 - b.v0) / 6)) { pts.push(S.monde(u, v)); idx.push(i); }
  }
  const z = (await geo.call('reliefPoints', pts, 60000, -20000)).z;
  z.forEach((h, j) => { if (h != null) { const p = B0[idx[j]]; qz = Math.max(qz, Math.ceil(h / 100 + 2 - (p.z - p.lz))); } });
  for (const p of blocs(qz)) { S.blocs.push(p); quantique++; }
  console.log('   bloc quantique : u', E[0].u, '..', Math.max(...E.map((c) => c.e.u1)), 'v', Math.min(...E.map((c) => c.e.v0)), '..', Math.max(...E.map((c) => c.e.v1)), '-> collisionneurs a', qz, 'm');
}
// eau (indicatif) : extracteurs sur les lacs a 58 m du creux au sud (emplacements a relever)
S.acces('acces ouest (couloirs du plan)', -PAS_BANDES * 8 - 40, 0, ZZ[0], 100);

(async () => {
  if (process.env.TRACER_AGENT !== 'geo') throw new Error('lancer avec TRACER_AGENT=geo');
  await poserQuantique();
  const machines = S.blocs.reduce((s, p) => s + (p.machines || 0), 0);
  console.log('n68 : bandes', BANDES.length, '(rotors 14, plaques 2, poudre 1) ; bloc quantique', quantique, 'machines ; total', machines, '(plan : 1 650)');
  await I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') });
})().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
