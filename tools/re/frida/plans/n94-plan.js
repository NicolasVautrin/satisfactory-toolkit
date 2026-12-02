// Plan d'implantation du site N94 E173 (plan s-site1-cop-rf-n192f, noeud s109 : batteries x7 (1 084 /min, vers N21 E210),
// mixte caoutchouc + plastique x10 (caoutchouc 3 134 vers N21 E210), plastique x1, coke de petrole x2 (370,6 vers N21 E210),
// coke (petrochimie) x1, toles alclad x1, dissipateurs x1 (36 vers le nucleaire nord-est N254 E135) ; 23 modules, 625
// machines, eau 5 876 m3/min), pose en hologramme « n94 » (implantation-lib.js) avant le couloir est du charbon compacte
// (cc:S207E187>N146E267 et la famille 4 du plan y passent : regle « modeliser un gros site avant un couloir »).
// Modules (types de la passe unique, plan-carte/une-passe-ns.json ; charges du plan : une-passe-sol-s-site1-cop-rf-n192f.json) :
//  - batteries (haut|bat, 180 /min, 7 modules a 86 %) : 6 faconneuses (Classic Battery : 45 soufre + 52,5 alclad + 60
//    plastique + 90 fil -> 30) + 24 constructeurs de fil + 5 raffineries de lingots de fer purs (plan-carte/haut-modules.js,
//    maj-doc-haut.js) ;
//  - mixte caoutchouc + plastique (petro|mix, 325 caoutchouc + 125 plastique, 10 modules a 96,4 %) : 5 raffineries de residu
//    lourd + 3 de caoutchouc residuel (derniere a 50 %) + 4 melangeurs de carburant dilue + 6 raffineries de plastique
//    recycle (derniere a 83 %) + 8 de caoutchouc recycle (derniere a 50 %) (plan-carte/une-passe-donnees.js « compose », sur
//    150 m3/min de petrole, recettes et debits de plan-carte/passe-petrole.js) ;
//  - plastique (petro|pla, 450 /min, 1 module a 46,7 %) : 5 residu lourd + 3 caoutchouc residuel (50 %) + 4 melangeurs + 10
//    plastique recycle (44 %) + 4 caoutchouc recycle (89 %) (meme source) ;
//  - coke de petrole (haut|coke, 360 /min, 2 modules a 51,5 %) : 3 raffineries de residu lourd + 3 de coke, resine au
//    broyeur (haut-modules.js) ;
//  - coke (petrochimie) (petro|coke, 600 /min, 1 module a 6,1 %) : 5 residu lourd + 5 coke + 3 caoutchouc residuel (50 %)
//    (une-passe-donnees.js) ;
//  - toles alclad (alu|mal, 600 /min, 1 module a 30 %) : 3 raffineries d'alumine + 4 de chutes + 20 fonderies de lingots
//    purs d'aluminium + 20 assembleuses d'alclad + 6 raffineries de lingots de cuivre (plan-carte/passe-alu.js) ; le lingot
//    pur d'aluminium (60 chutes -> 30) se fait au four (Smelter), comme a S90 (s90-plan.js « fonderies aluminium ») ;
//  - dissipateurs (alu|ds, 45 /min, 1 module a 80 %) : 6 assembleuses + 6 raffineries de toles + 4 de lingots de cuivre
//    (passe-alu.js).
// Montage (N146 / N196 / S90) : une bande par groupe de modules, raffineries au pas de 12 m sur deux etages, machines sans
// fluide en piles au-dessus ; melangeurs de carburant dilue au bout de leur bande, au pas de 20 m (S101 E83). Bandes au pas de
// 44 m de part et d'autre d'une epine de 44 m au point du plan, orientee nord-sud dans l'axe du tronc du plan (arrive de
// N65 E158 au sud-sud-ouest, repart vers N116 E182 au nord-nord-est) ; chaque bande prend la colonne libre la plus proche
// du centre, a 20 m au moins de tout gisement, sans relief sous son etage du bas.
//  - batteries : 2 bandes (4 + 3 modules) : 20 / 15 raffineries, piles de faconneuses 2 x 12 / 2 x 9, de fil 8 x 12 / 6 x 12 ;
//  - petrochimie : une bande par module mixte ou plastique (22 raffineries + 4 melangeurs) ;
//  - coke : une bande (2 modules de coke de petrole + 1 de coke petrochimie : 25 raffineries) ;
//  - aluminium : une bande (alclad + dissipateurs : 23 raffineries ; piles de fours 2 x 10, d'assembleuses d'alclad 2 x 10, de
//    dissipateurs 1 x 6).
// Lignes et eau du plan (plan.js site N94E173 ; plan-carte/sites-s-site1-cop-rf-n192f.json eau.liens) -> acces :
//  - sud : tronc depuis N65 E158 (caoutchouc, batteries, coke vers N21 E210 ; alclad, soufre S3 E92 / S13 E297, bauxite,
//    petrole N229 E44 depuis le sud ; cc et caoutchouc de passage), soufre N76 E128, eau du puits BP_FrackingCore11 (1 575)
//    et du lac (143 000 ; -53 000) (300) ;
//  - nord : tronc vers N116 E182 (cc, caoutchouc, dissipateurs, uranium, quartz brut de passage ; soufre N247 E188 / N277
//    E247, petrole N194 / N213 / N223, coke N192 E149, plastique N254 E135, fer N116 E182 depuis le nord), cuivre N116 E168,
//    eau des lacs du nord (1 301 + 300 + 300) et de la mer (141 000 ; -160 000) (600) ;
//  - ouest : plastique de S28 O63 / S14 O27 et caoutchouc de S8 O1 (par N95 E104) ;
//  - est : eau du puits BP_FrackingCore12 (1 500).
// Petrole du site : gisements N95 E173, N92 E174, N94 E176, N89 E167 au centre (sauts du plan), laisses libres a 20 m.
// Repere : centre au point du plan, u vers le nord (axe 270), v vers l'est (m). Etages (--z bas,haut,piles, m) : 95 / 127,
// piles 159. Terrain (base geo, 02/12) : fonds de 10 a 25 m au point, mer a l'ouest, mais buttes de 50 a 93 m entre les
// colonnes de bandes (et rochers de 100 a 200 m plus loin) : a 30 m ou a 60 m, les 15 bandes ne tiennent pas a 12 colonnes
// du centre ; a 95 m, toutes les colonnes proches sont libres (emprise 420 x 394 m).
// Usage : TRACER_AGENT=geo node n94-plan.js [--z 95,127,159] [--pose] [--force]   ecrit n94-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');

const FRAME = { x: 173154.3, y: -94356.4, z: 0, axis: 270 };
const S = I.site('n94', FRAME);
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const ZZ = (opt('z') || '95,127,159').split(',').map(Number), Z = ZZ.slice(0, 2), ZPILES = ZZ[2];
const PAS_BANDES = 44, EPINE = 22, MARGE_GISEMENT = 20;
const MAN = 'Build_ManufacturerMk1_C', CON = 'Build_ConstructorMk1_C', ASM = 'Build_AssemblerMk1_C', FOUR = 'Build_SmelterMk1_C', BLD = 'Build_Blender_C';

// groupes de modules -> bandes ; recette(etage, k) : libelle de la raffinerie a la position k ; melangeurs : nombre au bout
// de la bande (deux etages) ; piles : [nom, dv depuis le milieu des raffineries, piles, etages, classe, pas, espacement]
const BANDES = [];
BANDES.push({ g: 'batteries A (4 modules)', n: 10, recette: () => 'lingots de fer purs',
  piles: [['fil', -20, 8, 12, CON, 12, 10], ['faconneuses', 48, 2, 12, MAN, 22, 14]] });
BANDES.push({ g: 'batteries B (3 modules)', n: 8, recette: (e, k) => (e === 'haut' && k === 7 ? null : 'lingots de fer purs'),
  piles: [['fil', -18, 6, 12, CON, 12, 10], ['faconneuses', 38, 2, 9, MAN, 22, 14]] });
// petrochimie : residu lourd en bas ; caoutchouc residuel, plastique et caoutchouc recycles (P, R, U) en haut comme a S90
const MIX = { bas: (k) => (k < 5 ? 'residu lourd' : 'caoutchouc recycle'), haut: (k) => (k < 3 ? 'caoutchouc residuel' : k < 9 ? 'plastique recycle' : 'caoutchouc recycle') };
const PLA = { bas: (k) => (k < 5 ? 'residu lourd' : 'plastique recycle'), haut: (k) => (k < 3 ? 'caoutchouc residuel' : k < 7 ? 'plastique recycle' : 'caoutchouc recycle') };
for (let i = 0; i < 10; i++) BANDES.push({ g: 'mixte ' + i, n: 11, recette: (e, k) => MIX[e](k), melangeurs: 2 });
BANDES.push({ g: 'plastique', n: 11, recette: (e, k) => PLA[e](k), melangeurs: 2 });
BANDES.push({ g: 'coke (3 modules)', n: 13, recette: (e, k) => (e === 'bas' ? (k < 11 ? 'residu lourd' : 'caoutchouc residuel') : k < 11 ? 'coke' : k === 11 ? 'caoutchouc residuel' : null) });
BANDES.push({ g: 'aluminium (alclad + dissipateurs)', n: 12,
  recette: (e, k) => (e === 'bas' ? (k < 3 ? 'alumine' : k < 7 ? 'chutes' : 'lingots de cuivre purs') : k < 5 ? 'lingots de cuivre purs' : k < 11 ? 'toles a la vapeur' : null),
  piles: [['fours aluminium', -40, 2, 10, FOUR, 12, 10], ['assembleuses alclad', 0, 2, 10, ASM, 16, 10], ['assembleuses dissipateurs', 40, 1, 6, ASM, 16, 10]] });
const machines = BANDES.reduce((s, b) => { let m = 2 * (b.melangeurs || 0); for (const e of ['bas', 'haut']) for (let k = 0; k < b.n; k++) if (b.recette(e, k)) m++; for (const p of b.piles || []) m += p[2] * p[3]; return s + m; }, 0);

// gisements a moins de 800 m (data/mapObjects.json), dans le repere du site
const data = require('../../../../data/mapObjects.json');
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const GIS = find(data.options.find((t) => t.tabId === 'resource_nodes')).concat(find(data.options.find((t) => t.tabId === 'resource_wells')))
  .map((n) => S.repere(n.x, n.y)).filter((n) => Math.hypot(n.u, n.v) < 800);
// emprise en plan d'une bande (raffineries 22 m de large, melangeurs et piles compris)
const fin = (b) => (b.n - 1) * 12 + 5 + 2 + 9; // centre du premier melangeur apres la derniere raffinerie
function emprise(u, v0, sens, b) {
  const V = (k) => v0 + sens * 12 * k, vm = V((b.n - 1) / 2);
  const vs = [V(0) - 5 * sens, V(b.n - 1) + 5 * sens];
  if (b.melangeurs) vs.push(v0 + sens * (fin(b) + 20 * (b.melangeurs - 1) + 9));
  for (const [, dv, n, , , pas] of b.piles || []) for (const k of [0, n - 1]) { const c = vm + sens * (dv + (k - (n - 1) / 2) * pas); vs.push(c - 10, c + 10); }
  return { u0: u - 12, u1: u + 12, v0: Math.min(...vs), v1: Math.max(...vs) };
}
const libreGis = (e) => GIS.every((g) => Math.hypot(Math.max(0, e.u0 - g.u, g.u - e.u1), Math.max(0, e.v0 - g.v, g.v - e.v1)) >= MARGE_GISEMENT);

(async () => {
  // relief (base geo) sur une grille de 8 m : sol le plus haut sous l'emprise d'une bande < etage du bas - 1 m
  process.env.TRACER_AGENT = process.env.TRACER_AGENT || 'geo';
  const geo = require('./geo-agent');
  const R = 640, P = 8, pts = [];
  for (let u = -R; u <= R; u += P) for (let v = -R; v <= R; v += P) pts.push(S.monde(u, v));
  const zs = (await geo.call('reliefPoints', pts, 90000, -60000)).z, N = 2 * R / P + 1;
  const sol = (u, v) => { const i = Math.round((u + R) / P), j = Math.round((v + R) / P); if (i < 0 || j < 0 || i >= N || j >= N) return Infinity; const h = zs[i * N + j]; return h == null ? -Infinity : h / 100; };
  const libreSol = (e) => { for (let u = e.u0; u <= e.u1 + 0.1; u += P) for (let v = e.v0; v <= e.v1 + 0.1; v += P) if (sol(u, v) > Z[0] - 1) return false; return true; };
  // colonnes candidates des deux cotes de l'epine (u le long de l'epine), de la plus proche du centre a la plus lointaine
  const SLOTS = [];
  for (let c = -12; c <= 12; c++) for (const sens of [-1, 1]) SLOTS.push({ u: c * PAS_BANDES, sens, v0: sens * (EPINE + 10), d: Math.abs(c) + (sens > 0 ? 0.25 : 0) });
  SLOTS.sort((a, b) => a.d - b.d);
  const pris = new Set(), places = [];
  for (const b of BANDES) {
    const s = SLOTS.find((q) => !pris.has(q) && libreGis(emprise(q.u, q.v0, q.sens, b)) && libreSol(emprise(q.u, q.v0, q.sens, b)));
    if (!s) throw new Error('aucune colonne libre pour ' + b.g);
    pris.add(s);
    places.push({ b, s });
    S.bande(b.g, { u: s.u, v0: s.v0, sens: s.sens, n: b.n, z: Z, zPiles: ZPILES, recette: b.recette, piles: b.piles });
    if (b.melangeurs) S.bande(b.g, { u: s.u, v0: s.v0 + s.sens * fin(b), sens: s.sens, n: b.melangeurs, z: Z, cls: BLD, pas: 20, recette: () => 'melangeur de carburant dilue' });
  }
  const us = places.map((p) => p.s.u), es = places.map((p) => emprise(p.s.u, p.s.v0, p.s.sens, p.b));
  const umin = Math.min(...us) - 12, umax = Math.max(...us) + 12, vmin = Math.min(...es.map((e) => e.v0)), vmax = Math.max(...es.map((e) => e.v1));
  S.acces('acces sud (tronc de N65 E158 ; soufre N76 E128 ; eau du puits 11 et du lac du sud-ouest)', umin - 40, 0, Z[0], 100);
  S.acces('acces nord (tronc vers N116 E182 ; cuivre N116 E168 ; eau des lacs du nord et de la mer)', umax + 40, 0, Z[0], 100);
  S.acces('acces ouest (plastique S28 O63 / S14 O27, caoutchouc S8 O1 par N95 E104)', 0, vmin - 20, Z[0], 100);
  S.acces('acces est (eau du puits 12)', 0, vmax + 20, Z[0], 100);

  console.log('modules : 23 au plan ;', BANDES.length, 'bandes,', machines, 'machines (plan : 625)');
  console.log('emprise : u', Math.round(umin), '..', Math.round(umax), 'm (nord), v', Math.round(vmin), '..', Math.round(vmax), 'm (est) ;', Math.round(umax - umin), 'x', Math.round(vmax - vmin), 'm');
  for (const p of places) { const w = S.monde(p.s.u, p.s.v0); console.log('  ', p.b.g.padEnd(36), 'u', String(p.s.u).padStart(5), p.s.sens < 0 ? 'ouest' : 'est  ', '| depart monde (' + Math.round(w.x) + ' ; ' + Math.round(w.y) + ')'); }
  for (const a of S.blocs.filter((x) => x.acces)) { const w = S.monde(a.u, a.v); console.log('  ', a.nom.slice(0, 60).padEnd(60), 'u', Math.round(a.u), 'v', Math.round(a.v), '| monde (' + Math.round(w.x) + ' ; ' + Math.round(w.y) + ')'); }
  await I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') });
})().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
