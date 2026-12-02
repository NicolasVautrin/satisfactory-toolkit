// Plan d'implantation du second site nucleaire S222 O139 (plan s-site1-cop-rf : combustible nucleaire x2 (14,4 barres
// d'uranium), retraitement x2 (3,6 barres de plutonium), lingots de caterium x1 (290 /min), barres EM x3 (69,6), poutres
// moulees x1 (64,8), stators x5 (104,4), limiteurs IA x2 (84) ; 16 modules, eau 20 647 m3/min) sur le trajet du couloir sud
// (utilisateur, 29/11/2026 : « passe par l'est »), pose en hologramme « s222 » (implantation-lib.js).
// Meme montage que S165 O195 (memes modules, a un pres : regle « memes fonctions = meme montage ») : bloc nucleaire et
// fabriques communes (nuke-s165-plan.js), champ de 29 centrales, bandes de la plaine sur la mer (nuke-s165-plaine-plan.js),
// repris dans leur repere (u, v du bloc de S165) et poses tels quels a un autre point et un autre cap. Differences :
//  - poutres moulees (64,8, recette Molded Beam : 120 acier + 80 beton -> 45, module de S181) a la place des dissipateurs :
//    sur la bande B4 (caterium, sans pile a S165), 2 raffineries de beton humide en haut (k 9-10, un extracteur de plus),
//    piles acier compacte 2 x 9 et poutres 1 x 2 (fonderies, comme S181) ; charbon compacte de la tour de 8 (43,2) ;
//  - sans dissipateurs, B2 a 20 raffineries de toles (limiteurs IA : 2 x 10) et B3 32 de cuivre pur (2 x 16).
// Terrain (base geo et emplacements d'extracteur, 29/11) : au point du plan, une bande de mer (-17 m) de 100 m de large
// seulement, entre la cote (0 a 80 m) au nord, le couloir s181-s227 deja pose et l'or de S227 O132 ; au sud, un ravin
// sans fond et des lacs profonds (-42 a -134 m), une falaise de 110 m a 700 m au sud ; mer libre au sud-ouest, au sud du
// champ de centrales reserve a S165. Site au point du plan (regle : le plan fixe l'emplacement), aux hauteurs de S165 :
//  - champ des centrales SUR LA MER au sud-ouest (utilisateur, 29/11/2026 : « il faut que les centrales soient sur l'eau »),
//    bloc nucleaire colle a son cote est comme a S165 (bloc et champ gardent leur position relative), au-dessus du bord de
//    la mer et des lacs profonds, fabriques communes au bout nord du bloc, contre la bande de mer ;
//  - plaine a l'est du bloc, en l'air au-dessus du ravin (meme montage, tournee : bandes nord-sud) ; pas d'extracteur sous
//    les bandes : leur eau vient des sources du plan sur la bande de mer (15 000 m3/min a 43 m, 4 447 a 202 m, 1 200 a
//    140 m), laissee libre.
// Repere du site : centre au point du plan, u vers l'est, v vers le sud (m) ; chaque ensemble y est pose par le point et le
// cap du repere du bloc de S165 (POSE).
// Usage : TRACER_AGENT=geo node s222-plan.js [--pose] [--force]   ecrit s222-plan-state.json (non versionne)
'use strict';
const I = require('./implantation-lib');
const N = require('./nuke-s165-plan');
const PL = require('./nuke-s165-plaine-plan');

const argv = process.argv.slice(2);
const FRAME = { x: -138689, y: 222393, z: 0, axis: 0 };
// bloc et champ : cap 270 (le nord du bloc, arrivees et fabriques communes, vers la bande de mer ; le champ a l'ouest) ;
// plaine : cap 0 (bandes nord-sud, B1 a l'ouest contre le bloc, B4 a l'est)
const POSE = { bloc: { u: -303, v: 220, cap: 270 }, plaine: { u: -371, v: 200, cap: 0 } };
const place = (p, P) => { const a = (P.cap * Math.PI) / 180; return Object.assign({}, p, { u: P.u + p.u * Math.cos(a) - p.v * Math.sin(a), v: P.v + p.u * Math.sin(a) + p.v * Math.cos(a), yaw: p.yaw + P.cap }); };
const S = I.site('s222', FRAME);
const etages = (p) => { const m = / \((\d+) etages\)/.exec(p.nom); return m ? Number(m[1]) : 1; };

// bloc nucleaire et fabriques communes, champ des centrales (tels quels)
for (const p of N.PLAN.modules) S.blocs.push(Object.assign(place(p, POSE.bloc), { groupe: 'bloc', machines: p.nom === 'mat' ? 0 : etages(p) }));
for (const p of N.PLAN.centrales) S.blocs.push(Object.assign(place(p, POSE.bloc), { nom: 'centrale ' + p.nom, groupe: 'centrales', machines: 1 }));
// bandes de la plaine (fabrique : null = position libre)
const BANDES = [
  { id: 'B1 fer', y: -277000, f: () => 'fer pur', bas: [0, 13], haut: [0, 12], ext: { bas: [7], haut: [6] } },
  { id: 'B2 toles', y: -286000, f: () => 'toles vapeur', bas: [0, 15], haut: [0, 3], ext: { bas: [4, 11], haut: [4] } },
  { id: 'B3 cuivre', y: -295000, f: () => 'cuivre pur', bas: [0, 15], haut: [0, 15], ext: { bas: [7], haut: [8] } },
  { id: 'B4 caterium', y: -304000, f: (e, k) => (e === 'haut' && k >= 9 ? 'beton humide' : 'caterium pur'), bas: [0, 15], haut: [0, 10], ext: { bas: [4, 11], haut: [4, 11] } },
];
const PILES = [
  ...PL.PILES.filter((p) => p[1] !== 'dissipateurs'),
  ['B4 caterium', 'acier compacte', -91000, 2, 9, 'Build_FoundryMk1_C', 16, 10],
  ['B4 caterium', 'poutres moulees', -84000, 1, 2, 'Build_FoundryMk1_C', 12, 10],
];
const push = (p, groupe, machines = 1) => S.blocs.push(Object.assign(place(p, POSE.plaine), { groupe, machines }));
let raff = 0;
for (const B of BANDES) {
  for (const [e, [k0, k1], z, cap] of [['bas', B.bas, 0, 0], ['haut', B.haut, 32, 180]]) for (let k = k0; k <= k1; k++) {
    push(PL.machine('Build_OilRefinery_C', PL.X(k), B.y, z, cap, 0, B.id + ' ' + e + ' ' + k + ' ' + B.f(e, k)), 'plaine'); raff++;
  }
  // pas d'extracteur sous les bandes (en l'air au-dessus du ravin) : eau des sources du plan, sur la bande de mer
}
for (const [b, nom, cx, n, et, cls, pas, esp] of PILES) {
  const B = BANDES.find((x) => x.id === b);
  for (let k = 0; k < n; k++) push(PL.machine(cls, cx + (k - (n - 1) / 2) * pas * 100, B.y, 64, 90, (et - 1) * esp, b + ' ' + nom + ' pile ' + k + ' (' + et + ' etages)'), 'plaine', et);
}
S.bandes.push(...BANDES.map((B) => ({ nom: B.id, raffineries: B.bas[1] - B.bas[0] + B.haut[1] - B.haut[0] + 2 })));

// champ des centrales reserve a S165 (pas encore pose) : aucun bloc a moins de 15 m
function reserveS165() {
  const F = N.FRAME, a = (F.axis * Math.PI) / 180, out = [];
  const W = N.PLAN.centrales.map((p) => { const b = I.aabb(p); return [[b.u0, b.v0], [b.u1, b.v0], [b.u0, b.v1], [b.u1, b.v1]].map(([u, v]) => S.repere(F.x + (u * Math.cos(a) - v * Math.sin(a)) * 100, F.y + (u * Math.sin(a) + v * Math.cos(a)) * 100)); });
  const box = (pts) => ({ u0: Math.min(...pts.map((q) => q.u)), u1: Math.max(...pts.map((q) => q.u)), v0: Math.min(...pts.map((q) => q.v)), v1: Math.max(...pts.map((q) => q.v)) });
  const R = W.map(box);
  for (const p of S.blocs) {
    const b = I.aabb(p);
    for (const r of R) { const d = Math.hypot(Math.max(0, r.u0 - b.u1, b.u0 - r.u1), Math.max(0, r.v0 - b.v1, b.v0 - r.v1)); if (d < 15) { out.push({ nom: p.nom, d }); break; } }
  }
  return out;
}

// centrales sur l'eau : au moins un emplacement d'extracteur de mer accepte en jeu (base, eau_emplacement) sous chaque
// centrale, a 10 m pres
function surEau() {
  const db = require('./usine-db').open(), out = [];
  const q = db.prepare("select count(*) n from eau_emplacement where sorte = 'mer' and ok = 1 and x between ? and ? and y between ? and ?");
  for (const p of S.blocs.filter((b) => b.groupe === 'centrales')) {
    const b = I.aabb(p), c0 = S.monde(b.u0 - 10, b.v0 - 10), c1 = S.monde(b.u1 + 10, b.v1 + 10);
    if (!q.get(Math.min(c0.x, c1.x), Math.max(c0.x, c1.x), Math.min(c0.y, c1.y), Math.max(c0.y, c1.y)).n) out.push(p.nom);
  }
  return out;
}

(async () => {
  const E = surEau();
  console.log('centrales hors de la mer :', E.length ? E.join(', ') : 'aucune');
  const R = reserveS165();
  console.log('champ de centrales reserve a S165 a moins de 15 m :', R.length || 'aucun');
  for (const r of R.slice(0, 10)) console.log('     ' + r.nom.padEnd(60), r.d.toFixed(1), 'm');
  console.log('raffineries de la plaine :', raff, '| site au point', FRAME.x / 100, FRAME.y / 100, 'cap', FRAME.axis, '| a', Math.round(Math.hypot(FRAME.x + 138689, FRAME.y - 222393) / 100), 'm du point du plan');
  if ((R.length || E.length) && argv.includes('--pose') && !argv.includes('--force')) throw new Error('centrales hors de la mer ou champ de S165 empiete : hologramme non pose');
  await I.lancer([S], { pose: argv.includes('--pose'), force: argv.includes('--force') });
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
