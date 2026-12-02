// Plan d'implantation du site N21 E210 (plan s-site1-cop-rf-n192f, noeud s25 : 130 modules, 1 721 machines, eau 7 600
// m3/min ; systemes directeurs d'assemblage x25 (108,4 /min, au broyeur), unites de controle adaptatives x37, supercalculateurs
// x8, ordinateurs x11, ordinateurs a cristaux x15, barres EM x5, toles alclad x4 (1 897 /min, vers N94 E173), limiteurs IA x6,
// coke x1, caoutchouc x1, lingots de caterium x2, oscillateurs x13, cristaux de quartz x2), pose en hologramme « n21 »
// (implantation-lib.js) avant le couloir est S207 E187 -> N146 E267 (charbon compacte, famille 4 du plan), qui le traverse
// (utilisateur, 02/12/2026 : « comme le couloir sud », sites du trajet modelises d'abord).
// Modules : definitions lues par plan-carte/une-passe-donnees.js (types de une-passe-ns.json), machines par module :
//  - systemes directeurs (haut-modules.js, id ads ; 4,5 /min) : 6 assembleuses + broyeur ;
//  - unites de controle adaptatives (haut-modules.js, acu ; 6 /min) : 6 faconneuses ;
//  - supercalculateurs (haut-modules.js, sup ; 14,4 /min) : 6 faconneuses + 16 constructeurs de fil + 4 raffineries de
//    lingots de fer purs ;
//  - ordinateurs (passe4.js, ord ; 45 /min, recette Caterium Computer) : 12 faconneuses + 7 assembleuses de fil rapide fondu
//    (Fused Quickwire, plan_recette) + 7 raffineries de lingots de cuivre purs ;
//  - ordinateurs a cristaux (haut-modules.js, orc ; 20 /min) : 6 assembleuses ;
//  - barres EM (passe4.js, em ; 24 /min) : 6 assembleuses ;
//  - toles alclad (passe-alu.js, mal ; 600 /min) : 3 raffineries d'alumine (Sloppy Alumina) + 4 de chutes (Electrode Aluminum
//    Scrap) + 20 « fonderies » (Pure Aluminum Ingot : recette de fondeur dans le jeu et dans plan_recette, posee en fondeurs)
//    + 20 assembleuses d'alclad + 6 raffineries de lingots de cuivre ;
//  - limiteurs IA (passe3.js, lia ; 45 /min) : 9 assembleuses + 10 assembleuses de fil rapide + 10 raffineries de toles a la
//    vapeur + 16 de lingots de cuivre purs (montage de S257 O72, s257-plan.js) ;
//  - coke (petrochimie) (une-passe-donnees.js petro|coke ; 600 /min) : 5 raffineries de residu lourd + 5 de coke + 3 de
//    caoutchouc residuel ;
//  - caoutchouc (petrochimie) (petro|cao ; 450 /min) : 5 raffineries de residu lourd + 3 de caoutchouc residuel + 4 melangeurs
//    de carburant dilue + 5 raffineries de plastique recycle + 9 de caoutchouc recycle ;
//  - lingots de caterium (passe1.js, lca ; 600 /min) : 50 raffineries (Pure Caterium Ingot) ;
//  - oscillateurs (passe4.js, osc ; 11,25 /min, Insulated Crystal Oscillator) : 6 faconneuses ;
//  - cristaux de quartz (passe1.js, cqz ; 945 /min) : 18 raffineries (Pure Quartz Crystal).
// Montage (N146 E267 / S257 O72) : une bande nord-sud par groupe de modules, raffineries au pas de 12 m sur deux etages
// (etage du haut tourne de 180 deg), machines sans fluide en piles au-dessus ; modules sans raffinerie en bandes de piles
// seules (cablage de N146) ; bandes au pas de 44 m de part et d'autre d'une epine est-ouest de 44 m au point du plan.
// Chaque bande prend la colonne libre la plus proche du centre ou elle tient : 20 m au moins de tout gisement, bas de chaque
// machine a 1 m au moins au-dessus du relief (base geo, premier contact vu d'en haut).
// Terrain (base geo, 02/12) : massif rocheux en etages au point du plan (aiguilles de 200 a 222 m, paliers de 88 a 150 m,
// gisements de caterium a 0-6 m dessous, au centre), roches de 150 a 250 m a l'ouest, plateau de 88-90 m a l'est (u 75 a
// 375), plateau de 100-113 m au nord, mer a -17 m au sud et au sud-est (v > 100).
// Eau du plan (sites-s-site1-cop-rf-n192f.json, eau.liens) : lac a -0,7 m au centre ((206 000 ; -21 000), 600), rivieres au
// nord ((208 000 ; -41 000) 600 ; (209 000 ; -31 000) 300), lac a 54,9 m au nord-ouest ((192 000 ; -43 000), 600), lac a
// -14 m au sud ((213 000 ; -9 000), 300), lac a 24,4 m a 560 m au sud-sud-ouest ((185 105 ; 29 000), 5 200, 18 extracteurs).
// Acces : au bord de l'emprise, vers les voisins du plan (lignes du noeud s25, plan.js site N21E210) ; le tronc de la
// famille 4 (charbon compacte S207 -> N146, caoutchouc, bauxite, soufre) entre au nord-est (N34 E231) et ressort au
// nord-ouest (N40 E176).
// Repere : centre au point du plan, u vers l'est, v vers le sud (m). Etages (--z bas,haut,piles, m) : 230 / 262, piles 294 :
// au-dessus des aiguilles du centre (222 m) ; plus bas, les bandes s'ecartent du point (emprise de 944 m a 230 m, 990 m a 220,
// 1 078 m a 210, 1 518 m a 150 ; a 100 m, plus de colonne libre des la 11e bande).
// Usage : TRACER_AGENT=geo node n21-plan.js [--z 230,262,294] [--pose] [--force]   ecrit n21-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');

const FRAME = { x: 209690.8, y: -21329.2, z: 0, axis: 0 };
const ZARG = (() => { const i = process.argv.indexOf('--z'); return i < 0 ? [230, 262, 294] : process.argv[i + 1].split(',').map(Number); })();
const Z = ZARG.slice(0, 2), ZPILES = ZARG[2];
const PAS_BANDES = 44, EPINE = 22, MARGE_GISEMENT = 20;
const CON = 'Build_ConstructorMk1_C', ASM = 'Build_AssemblerMk1_C', MAN = 'Build_ManufacturerMk1_C', FDR = 'Build_SmelterMk1_C', SNK = 'Build_ResourceSink_C';
// pas entre piles (m) et hauteur d'etage (m) par machine (montages de N146, S216, S90)
const PP = { [CON]: [12, 10], [ASM]: [16, 10], [MAN]: [22, 14], [FDR]: [12, 10], [SNK]: [18, 0] };

// piles d'une bande, posees bout a bout le long de l'axe, centrees sur le milieu de la bande : [nom, [etages...], classe]
function train(liste) {
  const ent = liste.map(([nom, et, cls]) => ({ nom, et, cls, L: et.length * PP[cls][0] }));
  const tot = ent.reduce((s, e) => s + e.L, 0), out = [];
  let x = -tot / 2;
  for (const e of ent) {
    // piles de meme hauteur regroupees (implantation-lib : n piles identiques au pas donne)
    let k = 0;
    while (k < e.et.length) {
      let j = k; while (j + 1 < e.et.length && e.et[j + 1] === e.et[k]) j++;
      const n = j - k + 1, c = x + (k + n / 2) * PP[e.cls][0];
      out.push([e.nom + (e.et.length > 1 && n < e.et.length ? ' ' + k : ''), c, n, e.et[k], e.cls, PP[e.cls][0], PP[e.cls][1]]);
      k = j + 1;
    }
    x += e.L;
  }
  return { piles: out, L: tot };
}
const rep = (n, e) => Array(n).fill(e);
const piles = (n, e, reste) => rep(n, e).concat(reste ? [reste] : []);

// --- groupes de modules -> bandes (machines comptees : 1 721 au plan) ---------------------------------------------------
const BANDES = [];
const bande = (g, n, recette, liste, extra) => { const t = train(liste || []); BANDES.push(Object.assign({ g, n: n || Math.max(1, Math.round(t.L / 12) + 1), recette, piles: t.piles }, extra || {})); };
// lingots de caterium x2 : 100 raffineries
for (const [i, n] of [[0, 13], [1, 13], [2, 13], [3, 11]].values()) bande('caterium ' + i, n, () => 'caterium pur');
// cristaux de quartz x2 : 36 raffineries
for (const i of [0, 1]) bande('quartz ' + i, 9, () => 'cristaux de quartz purs');
// limiteurs IA x6 (montage de S257) : 16 cuivre + 10 toles, fil rapide 1 x 10, limiteurs 1 x 9
for (let i = 0; i < 6; i++) bande('limiteurs ' + i, 13, (e, k) => (e === 'bas' || k < 3 ? 'cuivre pur' : 'toles vapeur'), [['fil rapide', [10], ASM], ['limiteurs IA', [9], ASM]]);
// ordinateurs x11 : 5 bandes de 2 modules (14 cuivre, fil rapide 2 x 7, faconneuses 2 x 12) + 1 bande d'un module
for (let i = 0; i < 5; i++) bande('ordinateurs ' + i + ' (2 modules)', 7, () => 'cuivre pur', [['fil rapide', [7, 7], ASM], ['ordinateurs', [12, 12], MAN]]);
bande('ordinateurs 5 (1 module)', 4, (e, k) => (e === 'haut' && k === 3 ? null : 'cuivre pur'), [['fil rapide', [7], ASM], ['ordinateurs', [12], MAN]]);
// supercalculateurs x8 : 4 bandes de 2 modules (8 fer pur, fil 11 + 11 + 10, faconneuses 1 x 12)
for (let i = 0; i < 4; i++) bande('supercalculateurs ' + i + ' (2 modules)', 4, () => 'fer pur', [['fil', [11, 11, 10], CON], ['supercalculateurs', [12], MAN]]);
// toles alclad x4 : une bande par module (alumine 3, chutes 4, cuivre 6 ; lingots d'aluminium 2 x 10 fondeurs, alclad 2 x 10)
for (let i = 0; i < 4; i++) bande('alclad ' + i, 7, (e, k) => (e === 'bas' ? (k < 3 ? 'alumine' : 'chutes') : k < 6 ? 'cuivre pur' : null), [['lingots d\'aluminium', [10, 10], FDR], ['alclad', [10, 10], ASM]]);
// petrochimie : coke (13 raffineries), caoutchouc (22 raffineries + 4 melangeurs, bande de melangeurs au pas de 20 m)
bande('coke', 7, (e, k) => (e === 'bas' ? (k < 5 ? 'residu lourd' : 'coke') : k < 3 ? 'coke' : k < 6 ? 'caoutchouc residuel' : null));
bande('caoutchouc', 11, (e, k) => (e === 'bas' ? (k < 5 ? 'residu lourd' : k < 8 ? 'caoutchouc residuel' : 'plastique recycle') : k < 2 ? 'plastique recycle' : 'caoutchouc recycle'));
bande('caoutchouc melangeurs', 2, () => 'carburant dilue', null, { cls: 'Build_Blender_C', pas: 20 });
// bandes de piles seules
bande('systemes directeurs 0 (14 modules)', 0, () => null, [['systemes directeurs', rep(7, 12), ASM], ['broyeur', [1], SNK]]);
bande('systemes directeurs 1 (11 modules)', 0, () => null, [['systemes directeurs', piles(5, 12, 6), ASM], ['broyeur', [1], SNK]]);
bande('unites de controle 0 (14 modules)', 0, () => null, [['unites de controle', rep(7, 12), MAN]]);
bande('unites de controle 1 (14 modules)', 0, () => null, [['unites de controle', rep(7, 12), MAN]]);
bande('unites de controle 2 (9 modules)', 0, () => null, [['unites de controle', piles(4, 12, 6), MAN]]);
bande('ordinateurs a cristaux (15 modules)', 0, () => null, [['ordinateurs a cristaux', piles(7, 12, 6), ASM]]);
bande('barres EM (5 modules)', 0, () => null, [['barres EM', piles(2, 12, 6), ASM]]);
bande('oscillateurs (13 modules)', 0, () => null, [['oscillateurs', piles(6, 12, 6), MAN]]);

const machinesDe = (b) => { let m = 0; for (const e of ['bas', 'haut']) for (let k = 0; k < b.n; k++) if (b.recette(e, k)) m++; for (const p of b.piles) if (p[4] !== SNK) m += p[2] * p[3]; return m; };
const MACHINES = BANDES.reduce((s, b) => s + machinesDe(b), 0);
if (MACHINES !== 1721) throw new Error('machines : ' + MACHINES + ' (plan : 1 721)');

// gisements a moins de 900 m (data/mapObjects.json), dans le repere du site
const data = require('../../../../data/mapObjects.json');
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const GIS = find(data.options.find((t) => t.tabId === 'resource_nodes')).concat(find(data.options.find((t) => t.tabId === 'resource_wells')))
  .map((n) => ({ u: (n.x - FRAME.x) / 100, v: (n.y - FRAME.y) / 100 })).filter((n) => Math.hypot(n.u, n.v) < 1500);

// voisins du plan hors du site (lignes du noeud s25, carte_etape) : [nom de l'acces, u, v] (m, repere du site) ; les
// gisements des sauts (caterium au centre, fer N26 E233 / N23 E238 a l'est, quartz N5 E194 / N14 E197 / N17 E190 au
// sud-ouest) sont dans l'emprise, servis sans acces
const VOISINS = [
  ['acces nord-est (N34 E231 : tronc de la famille 4 - charbon compacte S207 -> N146, caoutchouc, bauxite, soufre ; cartes de N96 E296, cuivre, stators, SAM et fer de passage)', 209, -123],
  ['acces nord-ouest (N40 E176 : tronc vers N94 E173 - caoutchouc, batteries, cablage, coke, petrole ; alclad ; compacte, soufre, bauxite, caoutchouc de passage)', -337, -188],
  ['acces sud (S42 E218 : cuivre, bauxite, petrole, cadres lourds ; fer de passage)', 88, 631],
  ['acces ouest (SAM de passage vers N24 E153)', -567, -27],
  ['acces sud-ouest (cuivre S15 E158)', -520, 362],
];

(async () => {
  if (process.env.TRACER_AGENT !== 'geo') throw new Error('lancer avec TRACER_AGENT=geo (relief de la base geo)');
  // relief : grille de 6 m sur 2 x 1 000 m, premier contact vu d'en haut (comme le controle d'implantation-lib)
  const geo = require('./geo-agent');
  const PAS = 6, R = 1000, NG = Math.round((2 * R) / PAS) + 1, pts = [];
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) pts.push({ x: FRAME.x + (-R + i * PAS) * 100, y: FRAME.y + (-R + j * PAS) * 100 });
  const zr = (await geo.call('reliefPoints', pts, 90000, -60000)).z;
  const sol = (u0, u1, v0, v1) => {
    let m = -Infinity;
    for (let j = Math.max(0, Math.floor((v0 + R) / PAS)); j <= Math.min(NG - 1, Math.ceil((v1 + R) / PAS)); j++)
      for (let i = Math.max(0, Math.floor((u0 + R) / PAS)); i <= Math.min(NG - 1, Math.ceil((u1 + R) / PAS)); i++) { const h = zr[j * NG + i]; if (h != null) m = Math.max(m, h / 100); }
    return m;
  };
  // colonnes candidates des deux cotes de l'epine, de la plus proche du centre a la plus lointaine
  const SLOTS = [];
  for (let c = -20; c <= 20; c++) for (const sens of [-1, 1]) SLOTS.push({ u: c * PAS_BANDES, sens, v0: sens * (EPINE + 10), d: Math.abs(c) + (sens > 0 ? 0.25 : 0) });
  SLOTS.sort((a, b) => a.d - b.d);
  const ok = (b, s) => {
    const T = I.site('essai', FRAME);
    T.bande(b.g, Object.assign({ u: s.u, v0: s.v0, sens: s.sens, z: Z, zPiles: ZPILES }, b));
    for (const p of T.blocs) {
      const e = I.aabb(p);
      if (GIS.some((g) => Math.hypot(Math.max(0, e.u0 - g.u, g.u - e.u1), Math.max(0, e.v0 - g.v, g.v - e.v1)) < MARGE_GISEMENT)) return false;
      if (e.z0 < sol(e.u0, e.u1, e.v0, e.v1) + 1) return false;
    }
    return true;
  };
  const S = I.site('n21', FRAME), pris = new Set(), places = [];
  for (const b of BANDES) {
    const s = SLOTS.find((q) => !pris.has(q) && ok(b, q));
    if (!s) throw new Error('aucune colonne libre pour ' + b.g);
    pris.add(s); places.push({ b, s });
    S.bande(b.g, Object.assign({ u: s.u, v0: s.v0, sens: s.sens, z: Z, zPiles: ZPILES }, b));
  }
  // acces : sur la droite du centre au voisin, 20 m hors de l'emprise (les noeuds N34 E231 et N40 E176 du tronc sont dans
  // l'emprise : la droite est prolongee jusqu'au bord) ; colonne du bas de l'etage du bas au haut des piles
  const e = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity };
  for (const p of S.blocs) { const a = I.aabb(p); e.u0 = Math.min(e.u0, a.u0); e.u1 = Math.max(e.u1, a.u1); e.v0 = Math.min(e.v0, a.v0); e.v1 = Math.max(e.v1, a.v1); }
  for (const [n, u, v] of VOISINS) {
    const d = Math.hypot(u, v), du = u / d, dv = v / d;
    const t = Math.min(du > 0 ? e.u1 / du : du < 0 ? e.u0 / du : Infinity, dv > 0 ? e.v1 / dv : dv < 0 ? e.v0 / dv : Infinity) + 20;
    S.acces(n, Math.round(du * t), Math.round(dv * t), Z[0] - 40, ZPILES - Z[0] + 60);
  }
  const raff = places.reduce((s, p) => s + ['bas', 'haut'].reduce((a, f) => a + [...Array(p.b.n).keys()].filter((k) => p.b.recette(f, k) && !p.b.cls).length, 0), 0);
  console.log('modules : 130 au plan ;', BANDES.length, 'bandes,', MACHINES, 'machines (plan : 1 721) dont', raff, 'raffineries ; etages', Z.join(' / '), 'm, piles', ZPILES, 'm');
  const us = places.map((p) => p.s.u);
  console.log('colonnes : u', Math.min(...us), '..', Math.max(...us), 'm ; emprise u', Math.round(e.u0), '..', Math.round(e.u1), 'm, v', Math.round(e.v0), '..', Math.round(e.v1), 'm ;',
    Math.round(e.u1 - e.u0), 'x', Math.round(e.v1 - e.v0), 'm');
  for (const p of places) console.log('  ', p.b.g.padEnd(36), 'u', String(p.s.u).padStart(5), p.s.sens < 0 ? 'nord' : 'sud ');
  for (const p of S.blocs.filter((x) => x.acces)) { const w = S.monde(p.u, p.v); console.log('   ' + p.nom.slice(0, 60).padEnd(60), 'u', p.u, 'v', p.v, '| monde (' + Math.round(w.x) + ' ; ' + Math.round(w.y) + ')'); }
  await I.lancer([S], { pose: process.argv.includes('--pose'), force: process.argv.includes('--force') });
})().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
