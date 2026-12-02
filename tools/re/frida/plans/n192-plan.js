// Plan d'implantation du site nucleaire nord-est N192 E195 (plan s-site1-cop-rf : combustible nucleaire x2 (14,4 barres
// d'uranium), retraitement x2 (3,6 barres de plutonium), lingots de caterium x1 (290), barres EM x3 (69,6), oscillateurs x2
// (14,4), limiteurs IA x2 (84), cristaux de quartz x1 (144), petrochimie (caoutchouc + plastique 82,4, caoutchouc 7,6) ;
// 15 modules, 420 machines) ; utilisateur, 01/12/2026 : « go pour l'hologramme du nuke, mais pour moi y'a pas la place ».
// Pose en hologramme « n192 » (implantation-lib.js).
// Meme montage que S165 / S222 (« memes fonctions = meme montage ») : bloc nucleaire et fabriques communes, champ de 29
// centrales (nuke-s165-plan.js), poses tels quels a un autre point et un autre cap. Plaine reduite a ce que produit N192 :
//  - B2 toles (20 raffineries : limiteurs IA), B3 cuivre (32), B4 caterium (25), comme S222 (sans beton) ;
//  - B5 : cristaux de quartz (3 raffineries) et petrochimie (4 raffineries) ;
//  - piles : limiteurs IA 2 x 9, barres EM 2 x 9, quickwire 2 x 10, oscillateurs 2 x 6 (faconneuses) ;
//  - pas de B1 (fer : stators de N196 E257) ni de dissipateurs (N94 E173), pas de poutres (N146 E267).
// Terrain (base geo et emplacements d'extracteur, 01/12) : le point du plan est sur un plateau montagneux (120-140 m, arches
// et surplombs) ; la mer la plus proche est au nord-ouest, au pied d'une falaise cotiere (7 a 210 m). Pas de place au
// point du plan (utilisateur : « pour moi y'a pas la place », confirme) : TOUT LE SITE SUR LA MER du nord-ouest
// (utilisateur, depuis l'observatoire n192-mer : « oui repositionne l'hologramme il heurte la falaise la ! »). Position et
// cap du bloc les plus proches du point du plan pour lesquels chaque piece du bloc et du champ a au moins un emplacement
// d'extracteur de mer accepte en jeu sous elle (base, eau_emplacement) ; la plaine se pose de meme sur la mer, a la
// premiere place libre autour du bloc (15 m au moins du bloc et du champ).
// Repere du site : centre au point du plan, u vers l'est, v vers le sud (m).
// Usage : TRACER_AGENT=geo node n192-plan.js [--pose] [--force]   ecrit n192-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');
const N = require('./nuke-s165-plan');
const PL = require('./nuke-s165-plaine-plan');
const U = require('./usine-db');

const argv = process.argv.slice(2);
const db = U.open({ readonly: true });
// point du plan : site fixe n1 (nucleaire N192 E195) de plan-carte/barycentres-b1.json, et non le noeud de la base : depuis
// le plan s-site1-cop-rf-n192f (01/12/2026, couloirs recalcules avec le site sur la mer, retroncs.js), le noeud s112 est au
// centre du bloc pose (N254 E135). Le repere reste au point d'origine pour que --bloc -600,-625,0 garde son sens.
const N1 = require('./plan-carte/barycentres-b1.json').sites.find((s) => s.id === 'n1');
const FRAME = { x: Math.round(N1.x), y: Math.round(N1.y), z: 0, axis: 0 };
const place = (p, P) => { const a = (P.cap * Math.PI) / 180; return Object.assign({}, p, { u: P.u + p.u * Math.cos(a) - p.v * Math.sin(a), v: P.v + p.u * Math.sin(a) + p.v * Math.cos(a), yaw: p.yaw + P.cap }); };
const etages = (p) => { const m = / \((\d+) etages\)/.exec(p.nom); return m ? Number(m[1]) : 1; };

// emplacements d'extracteur de mer acceptes, en mailles de 10 m du repere du site
const MER = new Set();
for (const r of db.prepare("select x, y from eau_emplacement where sorte = 'mer' and ok = 1 and x between ? and ? and y between ? and ?").all(FRAME.x - 200000, FRAME.x + 200000, FRAME.y - 200000, FRAME.y + 200000)) {
  MER.add(Math.floor((r.x - FRAME.x) / 1000) + ',' + Math.floor((r.y - FRAME.y) / 1000));
}
const merSous = (b) => { for (let i = Math.floor((b.u0 - 10) / 10); i <= Math.floor((b.u1 + 10) / 10); i++) for (let j = Math.floor((b.v0 - 10) / 10); j <= Math.floor((b.v1 + 10) / 10); j++) if (MER.has(i + ',' + j)) return true; return false; };
// gisements (data/mapObjects.json) laisses libres a 20 m : premier essai, l'accelerateur B2 tombait sur le petrole de
// N194 E148 et la bande B2 sur l'uranium de N189 E180 (entree du site)
const data = require('../../../../data/mapObjects.json');
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const GIS = find(data.options.find((t) => t.tabId === 'resource_nodes')).concat(find(data.options.find((t) => t.tabId === 'resource_wells')))
  .map((n) => ({ u: (n.x - FRAME.x) / 100, v: (n.y - FRAME.y) / 100 })).filter((n) => Math.hypot(n.u, n.v) < 3000);
const libreGis = (L) => L.every((p) => { const b = I.aabb(p); return GIS.every((g) => Math.hypot(Math.max(0, b.u0 - g.u, g.u - b.u1), Math.max(0, b.v0 - g.v, g.v - b.v1)) >= 20); });
// surelevations (--dz-bloc m, --dz-plaine m) : bloc et plaine au-dessus du relief, centrales sur la mer
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? Number(argv[i + 1]) : d; };
const DZ_BLOC = opt('dz-bloc', 0), DZ_PLAINE = opt('dz-plaine', 0);
// relief de la base geographique (geo-agent) sur la zone de mer du nord-ouest, maille de 8 m : un emplacement d'extracteur
// sous un bloc ne suffisait pas (centrales des rangees R3 / R4 sur des ilots jusqu'a 96 m, 01/12/2026)
const ZONE = { u0: -1600, u1: 200, v0: -1400, v1: 400, pas: 8 };
const SOL = new Map();
const solMax = (b) => { let m = -Infinity; for (let i = Math.floor(b.u0 / ZONE.pas); i <= Math.floor(b.u1 / ZONE.pas); i++) for (let j = Math.floor(b.v0 / ZONE.pas); j <= Math.floor(b.v1 / ZONE.pas); j++) { const h = SOL.get(i + ',' + j); if (h === undefined) return Infinity; if (h > m) m = h; } return m; };
const auDessus = (L, dz) => L.every((p) => { const b = I.aabb(p); return b.z0 + dz >= solMax(b) + 1; });
async function releveSol() {
  const geo = require('./geo-agent');
  const pts = [], cles = [];
  for (let i = Math.floor(ZONE.u0 / ZONE.pas); i <= Math.floor(ZONE.u1 / ZONE.pas); i++) for (let j = Math.floor(ZONE.v0 / ZONE.pas); j <= Math.floor(ZONE.v1 / ZONE.pas); j++) {
    pts.push({ x: FRAME.x + (i + 0.5) * ZONE.pas * 100, y: FRAME.y + (j + 0.5) * ZONE.pas * 100 }); cles.push(i + ',' + j);
  }
  for (let k = 0; k < pts.length; k += 20000) {
    const z = (await geo.call('reliefPoints', pts.slice(k, k + 20000), 90000, -60000)).z;
    z.forEach((h, n) => SOL.set(cles[k + n], h == null ? -Infinity : h / 100));
  }
}
// position du bloc : tout le bloc et le champ au-dessus du relief (dessous a 1 m au moins du sol, base geo) et chaque
// centrale avec un emplacement d'extracteur de mer sous elle, a 20 m des gisements, au plus pres du point du plan
// (utilisateur, 01/12/2026 : « oui repositionne l'hologramme il heurte la falaise la ! »)
// La mer du nord-ouest est parsemee de rochers et d'arches au-dessus de l'eau (relief a 0 m et plus pour une mer a -17 m) :
// aucune position entierement degagee (01/12/2026). On garde celle qui a le moins de blocs sur la roche (dessous a moins de
// 1 m du sol), puis la plus proche du point du plan.
// Utilisateur, 01/12/2026 : « essaye de rapprocher le site de l'est les centrales peuvent etre au nord » : --cap 0 (champ
// au nord du bloc, l'orientation du montage de S165) et --est <roche max> : parmi les positions qui ont au plus ce nombre de
// blocs sur la roche, la plus a l'est (puis la plus proche du point du plan).
let POSE = null;
const FRONT = []; // position la plus a l'est pour chaque nombre de blocs sur la roche (--front : affiche le compromis)
const CAPS = argv.includes('--cap') ? [opt('cap', 0)] : [0, 90, 180, 270];
const EST = argv.includes('--est') ? opt('est', 3) : null;
const nRoche = (L, dz) => L.filter((p) => { const b = I.aabb(p); return b.z0 + dz < solMax(b) + 1; }).length;
const meilleur = (q, r) => (EST !== null ? (q.roche <= EST) - (r.roche <= EST) || q.u - r.u || r.d - q.d : r.roche - q.roche || r.d - q.d) > 0;
function chercheBloc() {
  for (let u = ZONE.u0; u <= ZONE.u1; u += 25) for (let v = ZONE.v0; v <= ZONE.v1; v += 25) {
    const d = Math.hypot(u, v);
    for (const cap of CAPS) {
      const P = { u, v, cap };
      const C = N.PLAN.centrales.map((p) => place(p, P));
      if (!C.every((p) => merSous(I.aabb(p)))) continue;
      const M = N.PLAN.modules.map((p) => place(p, P));
      if (!libreGis(C.concat(M))) continue;
      const roche = nRoche(C, 0) + nRoche(M, DZ_BLOC), q = { u, v, cap, d, roche };
      if (!POSE || meilleur(q, POSE)) POSE = q;
      if (!FRONT[roche] || u > FRONT[roche].u) FRONT[roche] = q;
    }
  }
}
(async () => {
await releveSol();
// --bloc u,v[,cap] : position imposee (utilisateur, 01/12/2026 : « decale un peu a l'ouest et vers le nord »)
const imp = argv.includes('--bloc') ? argv[argv.indexOf('--bloc') + 1].split(',').map(Number) : null;
if (imp) {
  const P = { u: imp[0], v: imp[1], cap: imp.length > 2 ? imp[2] : 0 };
  const C = N.PLAN.centrales.map((p) => place(p, P)), M = N.PLAN.modules.map((p) => place(p, P));
  POSE = Object.assign(P, { d: Math.hypot(P.u, P.v), roche: nRoche(C, 0) + nRoche(M, DZ_BLOC) });
  if (argv.includes('--voisins')) {
    for (let du = -100; du <= 0; du += 25) console.log('  u', String(P.u + du).padStart(5), ' ' + [-100, -75, -50, -25, 0].map((dv) => { const Q = { u: P.u + du, v: P.v + dv, cap: P.cap }; const L = N.PLAN.centrales.map((p) => place(p, Q)); const Mm = N.PLAN.modules.map((p) => place(p, Q)); return 'v ' + (P.v + dv) + ' : ' + String(nRoche(L, 0) + nRoche(Mm, DZ_BLOC)).padStart(3) + (libreGis(L.concat(Mm)) ? '' : ' (gis)'); }).join(' | '));
    process.exit(0);
  }
} else chercheBloc();
if (argv.includes('--front')) {
  let est = -Infinity;
  for (const [r, q] of FRONT.entries()) if (q && q.u > est) { est = q.u; console.log('  roche', String(r).padStart(3), ': bloc u', q.u, 'v', q.v, 'cap', q.cap, '(' + Math.round(q.d) + ' m du point)'); }
  process.exit(0);
}
if (!POSE) throw new Error('aucune place pour le bloc et le champ de centrales sur la mer dans la zone');

const S = I.site('n192', FRAME);
for (const p of N.PLAN.modules) S.blocs.push(Object.assign(place(p, POSE), { groupe: 'bloc', machines: p.nom === 'mat' ? 0 : etages(p) }, { z: p.z + DZ_BLOC }));
for (const p of N.PLAN.centrales) S.blocs.push(Object.assign(place(p, POSE), { nom: 'centrale ' + p.nom, groupe: 'centrales', machines: 1 }));

// plaine (repere de la plaine de S165 : bandes le long de x, a y fixe)
const BANDES = [
  { id: 'B2 toles', y: -286000, f: () => 'toles vapeur', bas: [0, 15], haut: [0, 3] },
  { id: 'B3 cuivre', y: -295000, f: () => 'cuivre pur', bas: [0, 15], haut: [0, 15] },
  { id: 'B4 caterium', y: -304000, f: () => 'caterium pur', bas: [0, 15], haut: [0, 8] },
  { id: 'B5 quartz et petrochimie', y: -313000, f: (e, k) => (e === 'bas' && k < 3 ? 'cristaux de quartz' : 'petrochimie'), bas: [0, 6], haut: [0, -1] },
];
const PILES = [
  ['B2 toles', 'limiteurs IA A', -93800, 1, 9, 'Build_AssemblerMk1_C', 16, 10],
  ['B2 toles', 'limiteurs IA B', -89000, 1, 9, 'Build_AssemblerMk1_C', 16, 10],
  ['B2 toles', 'barres EM', -83800, 2, 9, 'Build_AssemblerMk1_C', 16, 10],
  ['B3 cuivre', 'quickwire A', -92000, 1, 10, 'Build_AssemblerMk1_C', 16, 10],
  ['B3 cuivre', 'quickwire B', -85000, 1, 10, 'Build_AssemblerMk1_C', 16, 10],
  ['B5 quartz et petrochimie', 'oscillateurs', -88000, 2, 6, 'Build_ManufacturerMk1_C', 20, 12],
];
function plaine(P) {
  const out = [];
  for (const B of BANDES) for (const [e, [k0, k1], z, cap] of [['bas', B.bas, 0, 0], ['haut', B.haut, 32, 180]]) for (let k = k0; k <= k1; k++) {
    out.push(Object.assign(place(PL.machine('Build_OilRefinery_C', PL.X(k), B.y, z, cap, 0, B.id + ' ' + e + ' ' + k + ' ' + B.f(e, k)), P), { groupe: 'plaine', machines: 1 }));
  }
  for (const [b, nom, cx, n, et, cls, pas, esp] of PILES) {
    const B = BANDES.find((x) => x.id === b);
    for (let k = 0; k < n; k++) out.push(Object.assign(place(PL.machine(cls, cx + (k - (n - 1) / 2) * pas * 100, B.y, 64, 90, (et - 1) * esp, b + ' ' + nom + ' pile ' + k + ' (' + et + ' etages)'), P), { groupe: 'plaine', machines: et }));
  }
  return out;
}
// plaine : premiere place libre (15 m du bloc et du champ) au plus pres du bloc
const dist = (A, B) => Math.min(...A.map((a) => { const x = I.aabb(a); return Math.min(...B.map((b) => { const y = I.aabb(b); return Math.hypot(Math.max(0, x.u0 - y.u1, y.u0 - x.u1), Math.max(0, x.v0 - y.v1, y.v0 - x.v1)); })); }));
// La plaine se colle contre le bloc (utilisateur, 01/12/2026 : « pourquoi tu laisses autant d'espace entre les 2 blocs ? » :
// la recherche minimisait le deplacement du point d'ancrage de la plaine, dont les pieces sont a plusieurs centaines de
// metres de ce point dans le repere de la plaine de S165, et non l'ecart reel). Pour chaque cap, la boite de la plaine
// glisse le long des cotes est, sud et ouest de la boite du bloc, a 15 m ; on garde la place sans roche ni gisement la plus
// proche du centre du bloc (est d'abord a egalite).
const boiteDe = (L) => { const a = L.map(I.aabb); return { u0: Math.min(...a.map((b) => b.u0)), u1: Math.max(...a.map((b) => b.u1)), v0: Math.min(...a.map((b) => b.v0)), v1: Math.max(...a.map((b) => b.v1)) }; };
const BB = boiteDe(S.blocs.filter((p) => p.groupe === 'bloc')), CB = { u: (BB.u0 + BB.u1) / 2, v: (BB.v0 + BB.v1) / 2 };
let PP = null;
for (const cap of [0, 90, 180, 270]) {
  const L0 = boiteDe(plaine({ u: 0, v: 0, cap })), W = L0.u1 - L0.u0, H = L0.v1 - L0.v0;
  // centres candidats de la boite de la plaine : cote est, sud, ouest du bloc, a 15 m, pas de 10 m
  const C = [];
  for (let t = BB.v0 - H; t <= BB.v1 + H; t += 10) { C.push({ u: BB.u1 + 15 + W / 2, v: t, cote: 0 }); C.push({ u: BB.u0 - 15 - W / 2, v: t, cote: 2 }); }
  for (let t = BB.u0 - W; t <= BB.u1 + W; t += 10) C.push({ u: t, v: BB.v1 + 15 + H / 2, cote: 1 });
  for (const c of C) {
    const P = { u: c.u - (L0.u0 + L0.u1) / 2, v: c.v - (L0.v0 + L0.v1) / 2, cap };
    const L = plaine(P);
    if (!libreGis(L) || nRoche(L, DZ_PLAINE)) continue;
    const d = Math.hypot(c.u - CB.u, c.v - CB.v) + c.cote;
    if (PP && d >= PP.d) continue;
    if (dist(L, S.blocs) >= 15) PP = Object.assign(P, { d, roche: 0 });
  }
}
if (!PP) throw new Error('aucune place libre pour la plaine contre le bloc');
console.log('blocs sur la roche : bloc et champ', POSE.roche, ', plaine', PP.roche);
for (const p of plaine(PP)) S.blocs.push(Object.assign(p, { z: p.z + DZ_PLAINE }));
const raff = BANDES.reduce((s, B) => s + Math.max(0, B.bas[1] - B.bas[0] + 1) + Math.max(0, B.haut[1] - B.haut[0] + 1), 0);
S.bandes.push(...BANDES.map((B) => ({ nom: B.id, raffineries: Math.max(0, B.bas[1] - B.bas[0] + 1) + Math.max(0, B.haut[1] - B.haut[0] + 1) })));

console.log('bloc : u', POSE.u, 'v', POSE.v, 'cap', POSE.cap, '(' + Math.round(POSE.d) + ' m du point du plan) ; plaine : u', PP.u, 'v', PP.v, 'cap', PP.cap, '; raffineries de la plaine :', raff);
const all = S.blocs.map(I.aabb);
console.log('emprise : u', Math.round(Math.min(...all.map((b) => b.u0))), '..', Math.round(Math.max(...all.map((b) => b.u1))), 'm, v', Math.round(Math.min(...all.map((b) => b.v0))), '..', Math.round(Math.max(...all.map((b) => b.v1))), 'm');
await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
})().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
