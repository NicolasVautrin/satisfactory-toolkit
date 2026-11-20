// Passe 4 du plan par niveaux (utilisateur, 18/11/2026 : « go pour la passe 4 ») : barres EM, oscillateurs, cablage
// automatise, cadres modulaires, plaquage intelligent, moteurs, ordinateurs ; modules a procede unique (piles de 6),
// places aux poles des passes precedentes (HiGHS natif). Sources : produits de la passe 3, restes des passes 1 a 3,
// caoutchouc importe du complexe carburant (« le caoutchouc du carburant va au nuke », « il sert aux oscillateurs »).
// Trains : fil, vis, quickwire jamais ; les autres par quais entiers (4 au plus par liaison, plafond selon la pile).
//   node passe4.js [--train 0.05] [--quai 2000000] [--caoutchouc 9938] [--temps 300]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const TOT = require(S + 'plan-totaux.js'); console.log('besoins :', TOT.source); // redimensionnement (utilisateur, 20/11/2026 : « go avec le redimensionnement »)
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
// caoutchouc : production reelle du carburant (~650/min) ; l'ancien defaut (besoin du plan, 9 938) supposait une
// petrochimie qui n'existe pas (utilisateur, 18/11 : « le carburant ne produit pas autant de caoutchouc »)
// Depuis le 18/11 (soir) : le carburant est declare par sa resine dans passe-petrole.js, son caoutchouc arrive par
// passe-petrole.json comme les autres sites -> --caoutchouc 0 par defaut (sinon compte deux fois)
// quai et paire de gares de 4 quais : gares.js (rationalisation du 18/11/2026 ; avant : 2 000 000 par quai)
const TRAIN = arg('train', 0.05), QUAI = arg('quai', 500000), GARE = arg('gare', 6000000), CAOUT = arg('caoutchouc', 0), TEMPS = arg('temps', 300);
const CARBURANT = { x: 64000, y: -282800 };
const PRODUITS = [
  { id: 'em', prio: 10, nom: 'barres EM', par: { sta: 1.5, lia: 1 }, module: 24, besoin: TOT('Electromagnetic Control Rod'), machines: '6 assembleuses' },
  { id: 'osc', prio: 10, nom: 'oscillateurs', par: { cqz: 10, cao: 7, lia: 1 }, module: 11.25, besoin: TOT('Crystal Oscillator'), machines: '6 faconneuses' },
  { id: 'caw', prio: 5, nom: 'cablage automatise', par: { sta: 1, cab: 20 }, module: 15, besoin: TOT('Automated Wiring'), machines: '6 assembleuses' },
  { id: 'cmo', prio: 5, nom: 'cadres modulaires', par: { rip: 2 / 3, tuy: 10 / 3 }, module: 18, besoin: TOT('Modular Frame'), machines: '6 assembleuses' },
  { id: 'pin', prio: 3, nom: 'plaquage intelligent', par: { rip: 1, rot: 1 }, module: 12, besoin: TOT('Smart Plating'), machines: '6 assembleuses' },
  { id: 'mot', prio: 3, nom: 'moteurs', par: { rot: 2, sta: 2 }, module: 30, besoin: TOT('recette:Motor'), machines: '6 assembleuses' },
  // ordinateurs compose : 12 faconneuses + 7 assembleuses de quickwire (180 cartes + 270 caoutchouc + 52,5 caterium +
  // 262,5 cuivre -> 45) ; 4 entrees (la quickwire de l'optimiseur prend caterium ET cuivre)
  { id: 'ord', prio: 5, nom: 'ordinateurs', par: { pcb: 4, cao: 6, lca: 52.5 / 45, mcu: 105 / 45 }, module: 45, besoin: TOT('recette:Alternate: Caterium Computer'), machines: '12 faconneuses + 7 de quickwire + 7 raffineries de lingots de cuivre' }, // cuivre en minerai (19/11)
];
const ITEMS = { mcu: 'minerai de cuivre', sta: 'stators', rot: 'rotors', lia: 'limiteurs IA', pcb: 'cartes de circuits', rip: 'plaques renforcees', cab: 'cables', cqz: 'cristaux de quartz', cao: 'caoutchouc', tuy: 'tuyaux en fer', qwi: 'quickwire fondue', pla: 'plaques de fer', tol: 'toles a la vapeur', fil: 'fil de fer', vis: 'vis coulees', sil: 'silice bon marche', pen: 'poutres enrobees', can: 'canisters', lcu: 'lingots de cuivre', lca: 'lingots de caterium' };
const DESC = { mcu: 'Desc_OreCopper_C', sta: 'Desc_Stator_C', rot: 'Desc_Rotor_C', lia: 'Desc_CircuitBoardHighSpeed_C', pcb: 'Desc_CircuitBoard_C', rip: 'Desc_IronPlateReinforced_C', cab: 'Desc_Cable_C', cqz: 'Desc_QuartzCrystal_C', cao: 'Desc_Rubber_C', tuy: 'Desc_SteelPipe_C', qwi: 'Desc_HighSpeedWire_C', pla: 'Desc_IronPlate_C', tol: 'Desc_CopperSheet_C', fil: 'Desc_Wire_C', vis: 'Desc_IronScrew_C', sil: 'Desc_Silica_C', pen: 'Desc_SteelPlateReinforced_C', can: 'Desc_FluidCanister_C', lcu: 'Desc_CopperIngot_C', lca: 'Desc_GoldIngot_C' };
const INTERDIT = new Set(['fil', 'vis', 'qwi']);
const PILES = JSON.parse(fs.readFileSync(S + 'piles.json', 'utf8'));
const CAP = (i) => { const C = 32 * (PILES[DESC[i]] || 100); return Math.min(1600, 2400 * C / (C + 2400 * 0.4513)); }; // 1 600 /min au plus par quai, pur ou partage (utilisateur, 20/11/2026 : « on a dit 1600/min max »)
const NOM = Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [v, k]));
// poles et offres : produits de la passe 3, restes de la passe 3, cristaux de la passe 1, carburant (caoutchouc)
const poles = []; const poleDe = (e) => { let p = poles.find((q) => q.x === e.x && q.y === e.y); if (!p) { p = { j: poles.length, x: e.x, y: e.y, offre: {} }; poles.push(p); } return p; };
const ajoute = (e, i, q) => { if (!i || !(q > 0.5)) return; const p = poleDe(e); p.offre[i] = (p.offre[i] || 0) + q; };
for (const e of JSON.parse(fs.readFileSync(S + 'passe3.json', 'utf8')).modules) ajoute(e, NOM[e.produit], e.prod);
for (const p of JSON.parse(fs.readFileSync(S + 'reste3.json', 'utf8'))) for (const [i, q] of Object.entries(p.offre)) ajoute(p, i, q);
for (const e of JSON.parse(fs.readFileSync(S + 'passe1.json', 'utf8'))) if (e.produit === 'cristaux de quartz') ajoute(e, 'cqz', e.prod);
if (CAOUT > 0) { const carb = poleDe(CARBURANT); carb.source = true; carb.offre.cao = CAOUT; }
// caoutchouc des sites de petrochimie (passe-petrole.js), sources seulement
if (fs.existsSync(S + 'passe-petrole.json')) for (const e of JSON.parse(fs.readFileSync(S + 'passe-petrole.json', 'utf8'))) if (e.caoutchouc > 0.5) { const p = poleDe(e); p.source = true; p.petro = true; p.offre.cao = (p.offre.cao || 0) + e.caoutchouc; }
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const gv = (i, s, t) => 'g_' + i + '_' + s + '_' + t, yv = (i, s, t) => 'y_' + i + '_' + s + '_' + t, xv = (p, t) => 'x_' + p.id + '_' + t, kv = (p, t) => 'k_' + p.id + '_' + t;
const cibles = poles.filter((t) => !t.source);
if (process.env.PLAN_POLES) { fs.writeFileSync(S + 'poles-passe4.json', JSON.stringify(poles.map((p) => ({ j: p.j, x: p.x, y: p.y, source: !!p.source })))); process.exit(0); }
// sources les plus proches seulement (19/11/2026 : « y'a moyen de reduire la duree des passes ») : KSRC par objet et destination
const KSRC = arg('ksrc', 6);
const flux = []; for (const i of Object.keys(ITEMS)) { const srcs = poles.filter((s) => (s.offre[i] || 0) > 0.5); for (const t of cibles) { const ok = KSRC > 0 ? new Set(srcs.filter((s) => s.j !== t.j).map((s) => ({ j: s.j, d: dist(s, t) })).sort((x, y) => x.d - y.d).slice(0, KSRC).map((x) => x.j)) : null; for (const s of srcs) if (s.j === t.j || (!INTERDIT.has(i) && (!ok || ok.has(s.j)))) flux.push({ i, s: s.j, t: t.j, d: dist(s, t) }); } }
// poles de gare (gares.js) : convoyeur jusqu'au pole de gare, train entre poles de gare ; meme pole de gare : convoyeur seul
const BELT = arg('belt', 0.5), GT = require(S + 'gares.js').trajet;
for (const f of flux) if (f.s !== f.t) Object.assign(f, GT(S, poles[f.s], poles[f.t]));
const train = (f) => f.s !== f.t && !f.meme;
const offreTot = {}; for (const p of poles) for (const [i, q] of Object.entries(p.offre)) offreTot[i] = (offreTot[i] || 0) + q;
const dem = {}; for (const p of PRODUITS) for (const [i, a] of Object.entries(p.par)) dem[i] = (dem[i] || 0) + p.besoin * a;
console.log('poles', cibles.length, '+ carburant | intrants demandes / offerts :', Object.keys(dem).map((i) => ITEMS[i] + ' ' + Math.round(dem[i]) + '/' + Math.round(offreTot[i] || 0)).join(', '));
const kmax = (p) => Math.ceil(p.besoin / p.module);
const L = ['Minimize', ' obj:' + flux.filter((f) => f.s !== f.t).map((f) => T(TRAIN * f.dt + BELT * f.db, gv(f.i, f.s, f.t)) + '').join('') + PRODUITS.flatMap((p) => cibles.map((t) => T(50, kv(p, t.j)))).join('') + PRODUITS.map((p) => T(100000 * p.prio * Object.values(p.par).reduce((a, b) => a + b, 0), 'm_' + p.id)).join(''), 'Subject To'];
for (const s of poles) for (const i of Object.keys(s.offre)) { const fs_ = flux.filter((f) => f.i === i && f.s === s.j); if (fs_.length) L.push(' off_' + i + '_' + s.j + ':' + fs_.map((f) => T(1, gv(f.i, f.s, f.t))).join('') + ' <= ' + s.offre[i].toFixed(3)); }
// a chaque pole : intrant recu >= intrant consomme (sans arrivee possible : - a x >= 0, donc rien a fabriquer)
for (const t of cibles) for (const i of Object.keys(ITEMS)) { const ps = PRODUITS.filter((p) => p.par[i]); if (!ps.length) continue; const fs_ = flux.filter((f) => f.i === i && f.t === t.j); L.push(' bal_' + i + '_' + t.j + ':' + fs_.map((f) => T(1, gv(f.i, f.s, f.t))).join('') + ps.map((p) => T(-p.par[i], xv(p, t.j))).join('') + ' >= 0'); }
for (const p of PRODUITS) L.push(' dem_' + p.id + ':' + cibles.map((t) => T(1, xv(p, t.j))).join('') + ' + 1 m_' + p.id + ' >= ' + p.besoin.toFixed(3));
for (const p of PRODUITS) for (const t of cibles) L.push(' cap_' + p.id + '_' + t.j + ': 1 ' + xv(p, t.j) + T(-p.module, kv(p, t.j)) + ' <= 0');
// quais : par objet et par couple de poles de gare (Q, gares.quais)
L.push('Bounds', ...PRODUITS.flatMap((p) => cibles.map((t) => ' 0 <= ' + kv(p, t.j) + ' <= ' + kmax(p))));
L.push('General', ...PRODUITS.flatMap((p) => cibles.map((t) => ' ' + kv(p, t.j))), 'End');
// livraisons au nucleaire (utilisateur, 18/11/2026 : « il faut que tu prennes en compte les besoins du nuke, on devrait
// avoir des trajets trains vers le nuke, barres EM, oscillateurs ») : point d'arrivee = gare N211 O143 (recevait deja
// rotors et stators) ; besoins = 84 fabriques de barres U (2 barres EM, 0,6 oscillateur, 2 rotors par min chacune,
// recette lue en jeu) + barres de plutonium (75,6 barres EM, plan) ; par train, quais entiers, 4 au plus par liaison
const BESOIN_NUKE = { em: 243.6, osc: 50.4, rot: 168 };
// sites du nucleaire : passe-nuke.json (19/11/2026, 7 modules places par passe-modules.js), livraisons au prorata des
// modules de chaque site ; sans ce fichier, la gare N211 O143 du nucleaire actuel
const NUKES = fs.existsSync(S + 'passe-nuke.json') ? JSON.parse(fs.readFileSync(S + 'passe-nuke.json', 'utf8')).sites.map((s) => ({ x: s.x, y: s.y, part: s.part })) : [{ x: -142200, y: -211500, part: 1 }];
Object.assign(DESC, { em: 'Desc_ElectromagneticControlRod_C', osc: 'Desc_CrystalOscillator_C' });
const hv = (i, s, z) => 'h_' + i + '_' + s + '_' + z;
const livr = []; // { i, s, z, d }
NUKES.forEach((N, z) => {
  for (const i of ['em', 'osc']) for (const t of cibles) livr.push({ i, s: t.j, z, d: dist(t, N) });
  for (const s of poles) if (s.offre.rot > 0.5) livr.push({ i: 'rot', s: s.j, z, d: dist(s, N) });
});
for (const l of livr) Object.assign(l, GT(S, poles[l.s], NUKES[l.z])); // un site du pole de gare du nucleaire livre par convoyeur
L[1] += livr.map((l) => T(TRAIN * l.dt + BELT * l.db, hv(l.i, l.s, l.z))).join('') + NUKES.flatMap((N, z) => Object.keys(BESOIN_NUKE).map((i) => T(2e7, 'mn_' + i + '_' + z))).join('');
const cn = [];
NUKES.forEach((N, z) => { for (const [i, q] of Object.entries(BESOIN_NUKE)) cn.push(' nuk_' + i + '_' + z + ':' + livr.filter((l) => l.i === i && l.z === z).map((l) => T(1, hv(l.i, l.s, l.z))).join('') + ' + 1 mn_' + i + '_' + z + ' >= ' + (q * N.part).toFixed(3)); });
for (const i of ['em', 'osc']) for (const t of cibles) { const ls = livr.filter((l) => l.i === i && l.s === t.j); if (ls.length) cn.push(' hx_' + i + '_' + t.j + ':' + ls.map((l) => T(1, hv(l.i, l.s, l.z))).join('') + ' - 1 ' + xv(PRODUITS.find((p) => p.id === i), t.j) + ' <= 0'); }
for (const s of poles) if (s.offre.rot > 0.5) cn.push(' offn_rot_' + s.j + ':' + flux.filter((f) => f.i === 'rot' && f.s === s.j).map((f) => T(1, gv(f.i, f.s, f.t))).join('') + livr.filter((l) => l.i === 'rot' && l.s === s.j).map((l) => T(1, hv(l.i, l.s, l.z))).join('') + ' <= ' + s.offre.rot.toFixed(3));
L.splice(L.indexOf('Bounds'), 0, ...cn);


const NOMN = { em: 'barres EM (nucleaire)', osc: 'oscillateurs (nucleaire)', rot: 'rotors (nucleaire)' };
const Q = require(S + 'gares.js').quais({ S, nom: '4', QUAI, flux: [
  ...flux.filter(train).map((f) => ({ g: gv(f.i, f.s, f.t), item: ITEMS[f.i], a: poles[f.s], b: poles[f.t], cap: CAP(f.i), u: poles[f.s].offre[f.i] || Infinity })),
  ...livr.filter((l) => !l.meme).map((l) => ({ g: hv(l.i, l.s, l.z), item: NOMN[l.i], a: poles[l.s], b: NUKES[l.z], cap: CAP(l.i), u: BESOIN_NUKE[l.i] * NUKES[l.z].part })),
] });
const G = require(S + 'gares.js')({ S, nom: '4', GARE, liens: Q.liens });
L[1] += G.objectif + Q.objectif;
L.splice(L.indexOf('Bounds'), 0, ...G.contraintes, ...Q.contraintes);
L.splice(L.indexOf('Bounds') + 1, 0, ...G.bornes, ...Q.bornes);
L.splice(L.indexOf('General') + 1, 0, ...G.entiers, ...Q.entiers);
fs.writeFileSync(S + 'passe4.lp', L.join('\n'));
const t0 = Date.now();
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe4.lp', S + 'passe4-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = JSON.parse(fs.readFileSync(S + 'passe4-sol.json', 'utf8'));
const val = (v) => sol.columns[v] || 0;
console.log('statut', sol.status, '| ecart', sol.gap != null ? (100 * sol.gap).toFixed(2) + ' %' : '-', '| en', Math.round((Date.now() - t0) / 1000), 's');
const out = [];
for (const p of PRODUITS) {
  const ts = cibles.filter((t) => val(xv(p, t.j)) > 0.5);
  const mods = ts.reduce((a, t) => a + Math.round(val(kv(p, t.j))), 0), prod = ts.reduce((a, t) => a + val(xv(p, t.j)), 0);
  console.log('==', p.nom, '(' + p.machines + ',', p.module, '/min) : besoin', p.besoin, '| produit', Math.round(prod), '|', mods, 'modules |', ts.length, 'poles | manque', Math.round(val('m_' + p.id)));
  console.log('   ', ts.sort((a, b) => val(kv(p, b.j)) - val(kv(p, a.j))).map((t) => card(t.x, t.y) + ' ' + Math.round(val(kv(p, t.j)))).join(' | '));
  for (const t of ts) out.push({ produit: p.nom, modules: Math.round(val(kv(p, t.j))), x: t.x, y: t.y, prod: Math.round(val(xv(p, t.j))) });
}
// verification : aucune consommation sans source (recu >= consomme a chaque pole, par intrant)
let viol = 0; for (const t of cibles) for (const i of Object.keys(ITEMS)) { const c = PRODUITS.reduce((a, p) => a + (p.par[i] || 0) * val(xv(p, t.j)), 0); const r = flux.filter((f) => f.i === i && f.t === t.j).reduce((a, f) => a + val(gv(f.i, f.s, f.t)), 0); if (c > r + 1) { viol++; console.log('  ! consommation sans source', ITEMS[i], card(t.x, t.y), Math.round(c), '>', Math.round(r)); } }
console.log('controle des bilans :', viol ? viol + ' ecart(s)' : 'chaque intrant consomme a sa source');
const convoyeurs = flux.filter((f) => f.s !== f.t && f.meme && val(gv(f.i, f.s, f.t)) > 0.5).map((f) => ({ item: ITEMS[f.i], de: { x: poles[f.s].x, y: poles[f.s].y }, vers: { x: poles[f.t].x, y: poles[f.t].y }, q: Math.round(val(gv(f.i, f.s, f.t))), m: Math.round(f.db) }));
for (const l of livr) if (l.meme && val(hv(l.i, l.s, l.z)) > 0.5) convoyeurs.push({ item: NOMN[l.i], de: { x: poles[l.s].x, y: poles[l.s].y }, vers: { x: NUKES[l.z].x, y: NUKES[l.z].y }, q: Math.round(val(hv(l.i, l.s, l.z))), m: Math.round(l.db) });
console.log('== convoyeurs entre poles d\'un meme pole de gare :', convoyeurs.length, convoyeurs.map((c) => c.item + ' ' + c.q + ' sur ' + c.m + ' m').join(' | '));
// trains par objet et par couple de poles de gare, livraisons au nucleaire comprises (meme objet, memes quais)
const trains = Q.trains(val);
const acces = flux.filter((f) => train(f) && val(gv(f.i, f.s, f.t)) > 0.5).flatMap((f) => { const q = Math.round(val(gv(f.i, f.s, f.t))); return [{ item: ITEMS[f.i], sens: 'depart', site: { x: poles[f.s].x, y: poles[f.s].y }, pole: { x: f.ha.x, y: f.ha.y }, q }, { item: ITEMS[f.i], sens: 'arrivee', site: { x: poles[f.t].x, y: poles[f.t].y }, pole: { x: f.hb.x, y: f.hb.y }, q }]; });
for (const l of livr) if (!l.meme && val(hv(l.i, l.s, l.z)) > 0.5) acces.push({ item: NOMN[l.i], sens: 'depart', site: { x: poles[l.s].x, y: poles[l.s].y }, pole: { x: l.ha.x, y: l.ha.y }, q: Math.round(val(hv(l.i, l.s, l.z))) });
console.log('== paires de gares :', JSON.stringify(G.enregistre(val, (l) => l.q.reduce((s, v) => s + val(v), 0))));
console.log('== liaisons par train :', trains.length, '| quais', trains.reduce((a, l) => a + l.quais, 0), '| caoutchouc importe', Math.round(trains.filter((l) => l.item === 'caoutchouc').reduce((a, l) => a + l.q, 0)), '/min');
for (const l of trains.sort((a, b) => b.q - a.q)) console.log('  ', l.item.padEnd(20), card(l.de.x, l.de.y).padEnd(11), '->', card(l.vers.x, l.vers.y).padEnd(11), String(Math.round(l.q)).padStart(6), '/min,', l.quais, 'quai(s),', (l.d / 1000).toFixed(1), 'km');
// livraisons au nucleaire : dans les trains ci-dessus (quais partages par objet)
const versNuke = [];
console.log('== livraisons au nucleaire (' + NUKES.length + ' site(s)) :', Object.keys(BESOIN_NUKE).map((i) => i + ' ' + Math.round(livr.filter((l) => l.i === i).reduce((a, l) => a + val(hv(l.i, l.s, l.z)), 0)) + '/' + BESOIN_NUKE[i]).join(', '));
for (const l of versNuke) console.log('  ', l.item.padEnd(26), card(l.de.x, l.de.y).padEnd(11), '-> N211 O143', String(Math.round(l.q)).padStart(5), '/min,', l.quais, 'quai(s),', (l.d / 1000).toFixed(1), 'km');
trains.push(...versNuke);
// reste par pole apres la passe 4 (cuivre et toles pour l'aluminium)
// reste par pole (offre - flux sortants, sur place compris), calcule par la consommation (le flux sur place ne coute rien)
{
  const conso = (i, t) => PRODUITS.reduce((a, p) => a + (p.par[i] || 0) * val(xv(p, t)), 0);
  const recu = (i, t) => poles.reduce((a, s) => a + (s.j !== t ? val(gv(i, s.j, t)) : 0), 0);
  const envoye = (i, s) => poles.reduce((a, t) => a + (t.j !== s ? val(gv(i, s, t.j)) : 0), 0);
  fs.writeFileSync(S + 'reste4.json', JSON.stringify(poles.map((s) => ({ x: s.x, y: s.y, offre: Object.fromEntries(Object.entries(s.offre).map(([i, q]) => [i, Math.max(0, q - Math.max(0, conso(i, s.j) - recu(i, s.j)) - envoye(i, s.j))])) }))));
}
fs.writeFileSync(S + 'passe4.json', JSON.stringify({ modules: out, convoyeurs, acces, trains: trains.map((l) => ({ item: l.item, de: { x: l.de.x, y: l.de.y }, vers: { x: l.vers.x, y: l.vers.y }, q: Math.round(l.q), quais: l.quais })) }));
