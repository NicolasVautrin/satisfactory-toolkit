// Passe 5 du plan (haut du plan, utilisateur 20/11/2026 : « go ») : place les modules d'un niveau du catalogue
// (haut-modules.js) aux poles, comme la passe 4 (HiGHS natif, resoudre_lp.py). Offres : reste du niveau precedent
// (reste5-<n-1>.json ; reste5-0.json = inventaire-haut.js : reserves des passes 1 a 4 + ressources libres). Besoins :
// besoins-haut.json (cibles du bilan, bilan-haut.py). Trains : quais entiers, 1 600 /min au plus par quai (quai fluide
// 896,5 m3/min), paires de gares de 4 quais (gares.js, registre gares-plan.json) ; convoyeur seul dans un meme pole de gare.
// Sorties : passe5-<n>.json { modules, convoyeurs, acces, trains, points }, reste5-<n>.json (offres restantes + production).
//   node passe-haut.js --niveau <n> [--temps 600] [--train 0.05] [--belt 0.5] [--quai 500000] [--gare 6000000] [--ksrc 6]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const NV = arg('niveau', 1), TRAIN = arg('train', 0.05), BELT = arg('belt', 0.5), QUAI = arg('quai', 500000), GARE = arg('gare', 6000000), TEMPS = arg('temps', 600), KSRC = arg('ksrc', 6);
const { MODULES, OBJETS, PILES_HAUT } = require(S + 'haut-modules.js');
const BES = Object.fromEntries(J('besoins-haut.json').map((b) => [b.id, b.besoin]));
const PRODUITS = MODULES.filter((m) => m.niveau === NV && (BES[m.id] || 0) > 0.5).map((m) => ({ ...m, besoin: BES[m.id] }));
const TAG = '5-' + NV, NOMG = '5n' + NV;
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const NOMI = (i) => OBJETS[i][0];
const PILES = J('piles.json');
const CAP = (i) => { if (OBJETS[i][1]) return 896.5; const C = 32 * (PILES[OBJETS[i][2]] || PILES_HAUT[i] || 100); return Math.min(1600, 2400 * C / (C + 2400 * 0.4513)); }; // 1 600 /min au plus par quai (20/11) ; quai fluide 896,5
const poles = J('reste5-' + (NV - 1) + '.json').map((p, j) => ({ j, x: p.x, y: p.y, offre: { ...p.offre }, collecte: !!p.collecte }));
// POLES INDUSTRIELS DU HAUT (utilisateur, 20/11/2026 : « go pour 2 », regrouper les chaines) : un module d'assemblage
// (non lie a un gisement, m.brut faux) ne se pose que dans un pole de gare ouvert pour le haut ; ouvrir un pole de gare
// coute OUV, ceux ouverts aux niveaux precedents sont gratuits (hubs-haut-<n>.json). Les echanges dans un pole de gare
// passent par convoyeur : les chaines se concentrent au lieu de semer de petits flux par train. --ouverture 0 : sans.
const OUV = arg('ouverture', 20000000);
const ouverts = new Set(NV > 1 && fs.existsSync(S + 'hubs-haut-' + (NV - 1) + '.json') ? J('hubs-haut-' + (NV - 1) + '.json') : []);
const hubCle = (p) => { const h = require(S + 'gares.js').hubDe(S, p); return Math.round(h.x) + ',' + Math.round(h.y); };
const ecritOuverts = (s) => fs.writeFileSync(S + 'hubs-haut-' + NV + '.json', JSON.stringify([...s]));
if (!PRODUITS.length) { ecritOuverts(ouverts); console.log('niveau', NV, ': aucun module a placer'); fs.writeFileSync(S + 'reste' + TAG + '.json', JSON.stringify(poles.map((p) => ({ x: p.x, y: p.y, offre: p.offre, collecte: p.collecte })))); fs.writeFileSync(S + 'passe' + TAG + '.json', JSON.stringify({ modules: [], convoyeurs: [], acces: [], trains: [], points: 0 })); process.exit(0); }
const ITEMS = [...new Set(PRODUITS.flatMap((p) => Object.keys(p.par)))];
// poles candidats d'un module : ceux qui tiennent deja un de ses intrants (un module sans intrant sur place paierait tout
// son approvisionnement : jamais meilleur qu'un pole qui en a un)
const cibles = {}; for (const p of PRODUITS) cibles[p.id] = poles.filter((t) => Object.keys(p.par).some((i) => (t.offre[i] || 0) > 0.5));
const tgts = {}; for (const i of ITEMS) tgts[i] = [...new Set(PRODUITS.filter((p) => p.par[i]).flatMap((p) => cibles[p.id]))];
const GT = require(S + 'gares.js').trajet;
const flux = [];
for (const i of ITEMS) {
  const srcs = poles.filter((s) => (s.offre[i] || 0) > 0.5);
  for (const t of tgts[i]) {
    const ok = new Set(srcs.filter((s) => s.j !== t.j).map((s) => ({ j: s.j, d: dist(s, t) })).sort((a, b) => a.d - b.d).slice(0, KSRC).map((x) => x.j));
    for (const s of srcs) if (s.j === t.j || ok.has(s.j)) flux.push({ i, s: s.j, t: t.j, d: dist(s, t) });
  }
}
for (const f of flux) if (f.s !== f.t) Object.assign(f, GT(S, poles[f.s], poles[f.t]));
const train = (f) => f.s !== f.t && !f.meme;
const gv = (f) => 'g_' + f.i + '_' + f.s + '_' + f.t, xv = (p, t) => 'x_' + p.id + '_' + t, kv = (p, t) => 'k_' + p.id + '_' + t;
const offreTot = {}; for (const p of poles) for (const [i, q] of Object.entries(p.offre)) offreTot[i] = (offreTot[i] || 0) + q;
const dem = {}; for (const p of PRODUITS) for (const [i, a] of Object.entries(p.par)) dem[i] = (dem[i] || 0) + p.besoin * a;
console.log('niveau', NV, '|', PRODUITS.map((p) => p.id).join(', '), '| poles', poles.length, '| flux', flux.length, '| intrants demandes / offerts :', ITEMS.map((i) => NOMI(i) + ' ' + Math.round(dem[i]) + '/' + Math.round(offreTot[i] || 0)).join(', '));
const kmax = (p) => Math.ceil(p.besoin / p.module - 1e-9);
// manque : 1e6 x (1 + intrants par unite) par unite manquante, au-dessus de tout cout de transport ou de gare d'un module
const PEN = (p) => 1e6 * (1 + Object.values(p.par).reduce((a, b) => a + b, 0));
const L = ['Minimize', ' obj:' + flux.filter((f) => f.s !== f.t).map((f) => T(TRAIN * f.dt + BELT * f.db, gv(f))).join('') + PRODUITS.flatMap((p) => cibles[p.id].map((t) => T(50, kv(p, t.j)))).join('') + PRODUITS.map((p) => T(PEN(p), 'm_' + p.id)).join(''), 'Subject To'];
for (const s of poles) for (const i of ITEMS) { if (!((s.offre[i] || 0) > 0.5)) continue; const fs_ = flux.filter((f) => f.i === i && f.s === s.j); if (fs_.length) L.push(' off_' + i + '_' + s.j + ':' + fs_.map((f) => T(1, gv(f))).join('') + ' <= ' + s.offre[i].toFixed(3)); }
for (const i of ITEMS) for (const t of tgts[i]) { const ps = PRODUITS.filter((p) => p.par[i] && cibles[p.id].includes(t)); const fs_ = flux.filter((f) => f.i === i && f.t === t.j); L.push(' bal_' + i + '_' + t.j + ':' + (fs_.length ? fs_.map((f) => T(1, gv(f))).join('') : ' 0 ' + xv(ps[0], t.j)) + ps.map((p) => T(-p.par[i], xv(p, t.j))).join('') + ' >= 0'); }
for (const p of PRODUITS) L.push(' dem_' + p.id + ':' + cibles[p.id].map((t) => T(1, xv(p, t.j))).join('') + ' + 1 m_' + p.id + ' >= ' + p.besoin.toFixed(3));
for (const p of PRODUITS) for (const t of cibles[p.id]) L.push(' cap_' + p.id + '_' + t.j + ': 1 ' + xv(p, t.j) + T(-p.module, kv(p, t.j)) + ' <= 0');
// ouverture des poles industriels du haut : k <= kmax x oh (pole de gare pas encore ouvert)
const hubsV = new Map();
if (OUV > 0) for (const p of PRODUITS) if (!p.brut) for (const t of cibles[p.id]) { const c = hubCle(t); if (ouverts.has(c)) continue; if (!hubsV.has(c)) hubsV.set(c, 'oh_' + hubsV.size); L.push(' ou_' + p.id + '_' + t.j + ': 1 ' + kv(p, t.j) + T(-kmax(p), hubsV.get(c)) + ' <= 0'); }
L[1] += [...hubsV.values()].map((v) => T(OUV, v)).join('');
L.push('Bounds', ...PRODUITS.flatMap((p) => cibles[p.id].map((t) => ' 0 <= ' + kv(p, t.j) + ' <= ' + kmax(p))), ...[...hubsV.values()].map((v) => ' 0 <= ' + v + ' <= 1'));
L.push('General', ...PRODUITS.flatMap((p) => cibles[p.id].map((t) => ' ' + kv(p, t.j))), ...[...hubsV.values()].map((v) => ' ' + v), 'End');
const Q = require(S + 'gares.js').quais({ S, nom: NOMG, QUAI, flux: flux.filter(train).map((f) => ({ g: gv(f), item: NOMI(f.i), a: poles[f.s], b: poles[f.t], cap: CAP(f.i), u: Math.min(poles[f.s].offre[f.i] || Infinity, dem[f.i] || Infinity) })) });
const G = require(S + 'gares.js')({ S, nom: NOMG, GARE, liens: Q.liens });
L[1] += G.objectif + Q.objectif;
L.splice(L.indexOf('Bounds'), 0, ...G.contraintes, ...Q.contraintes);
L.splice(L.indexOf('Bounds') + 1, 0, ...G.bornes, ...Q.bornes);
L.splice(L.indexOf('General') + 1, 0, ...G.entiers, ...Q.entiers);
fs.writeFileSync(S + 'passe' + TAG + '.lp', L.join('\n'));
const t0 = Date.now();
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe' + TAG + '.lp', S + 'passe' + TAG + '-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8', env: process.env });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = J('passe' + TAG + '-sol.json');
const val = (v) => sol.columns[v] || 0;
console.log('statut', sol.status, '| ecart', sol.gap != null ? (100 * sol.gap).toFixed(2) + ' %' : '-', '| en', Math.round((Date.now() - t0) / 1000), 's');
const out = []; let points = 0;
for (const p of PRODUITS) {
  // seuil bas (20/11/2026) : un module du bloc quantique fait 4 /min, une production de 0,3 /min est reelle (le seuil de
  // 0,5 de la passe 4 en ecartait 0,33 propulseur, 1,3 M points)
  const ts = cibles[p.id].filter((t) => val(xv(p, t.j)) > 0.01);
  const mods = ts.reduce((a, t) => a + Math.round(val(kv(p, t.j))), 0), prod = ts.reduce((a, t) => a + val(xv(p, t.j)), 0);
  if (p.points) points += prod * Object.values(p.points).reduce((a, b) => a + b, 0);
  console.log('==', p.nom, '(' + p.machines + ',', p.module, '/min) : besoin', Math.round(p.besoin), '| produit', Math.round(prod), '|', mods, 'modules |', ts.length, 'poles | manque', Math.round(val('m_' + p.id)));
  console.log('   ', ts.sort((a, b) => val(kv(p, b.j)) - val(kv(p, a.j))).map((t) => card(t.x, t.y) + ' ' + Math.round(val(kv(p, t.j)))).join(' | '));
  for (const t of ts) out.push({ produit: p.nom, id: p.id, niveau: NV, modules: Math.round(val(kv(p, t.j))), x: t.x, y: t.y, prod: Math.round(val(xv(p, t.j)) * 100) / 100 });
}
// controle : chaque intrant consomme a sa source
let viol = 0; for (const i of ITEMS) for (const t of tgts[i]) { const c = PRODUITS.reduce((a, p) => a + (cibles[p.id].includes(t) ? (p.par[i] || 0) * val(xv(p, t.j)) : 0), 0); const r = flux.filter((f) => f.i === i && f.t === t.j).reduce((a, f) => a + val(gv(f)), 0); if (c > r + 1) { viol++; console.log('  ! consommation sans source', NOMI(i), card(t.x, t.y), Math.round(c), '>', Math.round(r)); } }
console.log('controle des bilans :', viol ? viol + ' ecart(s)' : 'chaque intrant consomme a sa source');
{ const avant = ouverts.size; for (const m of out) if (!PRODUITS.find((q) => q.id === m.id).brut) ouverts.add(hubCle(m)); ecritOuverts(ouverts);
  console.log('== poles industriels du haut :', ouverts.size, 'ouverts dont', ouverts.size - avant, 'a ce niveau :', [...ouverts].map((c) => { const [x, y] = c.split(',').map(Number); return card(x, y); }).join(', ')); }
const convoyeurs = flux.filter((f) => f.s !== f.t && f.meme && val(gv(f)) > 0.5).map((f) => ({ item: NOMI(f.i), de: { x: poles[f.s].x, y: poles[f.s].y }, vers: { x: poles[f.t].x, y: poles[f.t].y }, q: Math.round(val(gv(f))), m: Math.round(f.db) }));
console.log('== convoyeurs entre poles d\'un meme pole de gare :', convoyeurs.length, convoyeurs.map((c) => c.item + ' ' + c.q + ' sur ' + c.m + ' m').join(' | '));
const trains = Q.trains(val);
const acces = flux.filter((f) => train(f) && val(gv(f)) > 0.5).flatMap((f) => { const q = Math.round(val(gv(f))); return [{ item: NOMI(f.i), sens: 'depart', site: { x: poles[f.s].x, y: poles[f.s].y }, pole: { x: f.ha.x, y: f.ha.y }, q }, { item: NOMI(f.i), sens: 'arrivee', site: { x: poles[f.t].x, y: poles[f.t].y }, pole: { x: f.hb.x, y: f.hb.y }, q }]; });
console.log('== paires de gares :', JSON.stringify(G.enregistre(val, (l) => l.q.reduce((s, v) => s + val(v), 0))));
console.log('== liaisons par train :', trains.length, '| quais', trains.reduce((a, l) => a + l.quais, 0));
for (const l of trains.sort((a, b) => b.q - a.q)) console.log('  ', l.item.padEnd(30), card(l.de.x, l.de.y).padEnd(11), '->', card(l.vers.x, l.vers.y).padEnd(11), String(Math.round(l.q)).padStart(6), '/min,', l.quais, 'quai(s),', (l.d / 1000).toFixed(1), 'km');
if (points) console.log('== points au broyeur :', (points / 1e6).toFixed(1), 'M /min');
// reste : offre - envoye (sur place compris) + recu non consomme ; + production du niveau (pieces de projet : au broyeur)
{
  const envoye = (i, s) => flux.filter((f) => f.i === i && f.s === s).reduce((a, f) => a + val(gv(f)), 0);
  const recu = (i, t) => flux.filter((f) => f.i === i && f.t === t).reduce((a, f) => a + val(gv(f)), 0);
  const conso = (i, t) => PRODUITS.reduce((a, p) => a + (cibles[p.id].some((c) => c.j === t) ? (p.par[i] || 0) * val(xv(p, t)) : 0), 0);
  const reste = poles.map((s) => { const o = { ...s.offre }; for (const i of ITEMS) { const v = (o[i] || 0) - envoye(i, s.j) + Math.max(0, recu(i, s.j) - conso(i, s.j)); if (v > 0.5) o[i] = Math.round(v * 1000) / 1000; else delete o[i]; } return { x: s.x, y: s.y, offre: o, collecte: s.collecte }; });
  for (const m of out) { const p = PRODUITS.find((q) => q.id === m.id); if (p.points) continue; const r = reste.find((q) => q.x === m.x && q.y === m.y); r.offre[p.sort] = Math.round(((r.offre[p.sort] || 0) + m.prod) * 1000) / 1000; }
  fs.writeFileSync(S + 'reste' + TAG + '.json', JSON.stringify(reste));
}
fs.writeFileSync(S + 'passe' + TAG + '.json', JSON.stringify({ modules: out, convoyeurs, acces, trains: trains.map((l) => ({ item: l.item, de: { x: l.de.x, y: l.de.y }, vers: { x: l.vers.x, y: l.vers.y }, q: Math.round(l.q), quais: l.quais })), points }));
