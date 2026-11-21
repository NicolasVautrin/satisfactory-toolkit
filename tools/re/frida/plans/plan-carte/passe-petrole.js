// Passe petrole (utilisateur, 18/11/2026 : « go pour la passe petrole ») : petrochimie sur le petrole libre (gisements a
// 250 % : pur 600, normal 300, impur 150 m3/min ; puits avec pressuriseur : satellites 300 / 150 / 75), chaine entierement
// sur place (petrole, residu lourd, carburant sont des fluides), seuls caoutchouc et plastique voyagent.
// Recettes du plan : residu lourd (30 petrole -> 40 residu + 20 resine), caoutchouc residuel (40 resine -> 20 caoutchouc),
// carburant dilue (50 residu -> 100 carburant), plastique recycle (30 caoutchouc + 30 carburant -> 60 plastique),
// caoutchouc recycle (30 plastique + 30 carburant -> 60 caoutchouc). Modules : 6 / 6 / 6 / 6 / 6 machines (residu : 18 avant le 20/11).
// Besoins : caoutchouc 13 086 du plan ; plastique 4 703. Le complexe carburant est un site de plus, declare par sa
// production de resine (utilisateur, 18/11/2026 : « declare plutot une production de resine, on verra ce que le solveur
// en fait »), sans petrole ni carburant libres (tout part dans ses carburants pour fusees).
//   node passe-petrole.js [--F 3000000] [--temps 300]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const TOT = require(S + 'plan-totaux.js'); console.log('besoins :', TOT.source); // redimensionnement (utilisateur, 20/11/2026 : « go avec le redimensionnement »)
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const F = arg('F', 3000000), TEMPS = arg('temps', 300);
// coke de petrole (40 residu -> 120 coke par raffinerie, module de 6) pour l'aluminium : 0,4 par tole alclad x 8 394
const BESOIN = { cao: TOT('net:Rubber'), pla: TOT('net:Plastic'), coke: 0.4 * TOT('Alclad Aluminum Sheet') };
// complexe carburant (lu en jeu et dans la base le 18/11/2026) : 70 raffineries Recipe_Alternate_HeavyOilResidue (30 petrole
// -> 40 residu + 20 resine), cadence totale 65 -> 1 300 resine/min ; 35 raffineries Recipe_ResidualRubber (40 resine -> 20
// caoutchouc) deja en place : 700 caoutchouc/min de capacite, sans cout de module
const CARBURANT = { x: 64000, y: -282800, q: 0, n: 0, puits: 0, resine: arg('resine', 1300), cao0: 700, fixe: true };
const RATE = { RP_Pure: 600, RP_Normal: 300, RP_Inpure: 150, RP_Impure: 150 }, RATE_PUITS = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
// petrole libre : gisements (carte-sites.json, deja sans les exploites) + satellites des puits de petrole
const { sites } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const points = sites.flatMap((s) => s.noeuds).filter((n) => n.res === 'Oil').map((n) => ({ x: n.x, y: n.y, q: RATE[n.purity] || 0, k: 'gisement' }));
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const puits = find(require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options.find((t) => t.tabId === 'resource_wells'));
for (const w of puits) if (/LiquidOil/.test(w.type || '') && !w.core) points.push({ x: w.x, y: w.y, q: RATE_PUITS[w.purity] || 0, k: 'puits' });
// Depuis le 19/11/2026 : carburant place par passe-carburant.js (7,5 modules) ; le petrole des 5 modules actuels est
// rendu (liberes-carburant.json), celui que prennent les nouveaux poles de carburant est retire ; chaque pole de carburant
// est un site declare par sa resine (0,26 par m3 de carburant), sans raffinerie de caoutchouc deja construite
const CARB = fs.existsSync(S + 'passe-carburant.json') && !process.argv.includes('--ancien-carburant') ? JSON.parse(fs.readFileSync(S + 'passe-carburant.json', 'utf8')) : null;
// gisements rendus : carburant seul, ou carburant + nucleaire quand passe-modules.js a place le nucleaire (passe-nuke.json)
const LIBERES = fs.existsSync(S + 'passe-nuke.json') ? 'liberes-modules.json' : 'liberes-carburant.json';
if (CARB) {
  for (const e of JSON.parse(fs.readFileSync(S + LIBERES, 'utf8'))) if (e.res === 'Oil') points.push({ x: e.x, y: e.y, q: e.q, k: e.sorte === 'puits' ? 'puits' : 'gisement' });
  let pris = 0;
  for (const p of CARB.pris) if (p.res === 'Oil') { const m = points.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 100); if (m) { m.q = Math.max(0, m.q - p.q); pris += p.q; } else console.log('petrole pris par le carburant introuvable :', card(p.x, p.y), p.q); }
  console.log('carburant (passe-carburant.json) : petrole rendu par les 5 modules actuels', JSON.parse(fs.readFileSync(S + LIBERES, 'utf8')).filter((e) => e.res === 'Oil').reduce((s, e) => s + e.q, 0), '| pris par les nouveaux poles', pris);
}
// sites de petrole : points a moins de 400 m de proche en proche
const grp = []; const vu = new Set();
for (const p of points) { if (vu.has(p)) continue; const g = [p]; vu.add(p); for (let i = 0; i < g.length; i++) for (const q of points) if (!vu.has(q) && Math.hypot(q.x - g[i].x, q.y - g[i].y) < 40000) { vu.add(q); g.push(q); } const q = g.reduce((a, b) => a + b.q, 0); grp.push({ x: g.reduce((a, b) => a + b.x * b.q, 0) / q, y: g.reduce((a, b) => a + b.y * b.q, 0) / q, q, n: g.length, puits: g.filter((b) => b.k === 'puits').length }); }
grp.sort((a, b) => b.q - a.q);
if (CARB) for (const p of CARB.poles) grp.push({ x: p.x, y: p.y, q: 0, n: 0, puits: 0, resine: p.resine, cao0: 0, fixe: true });
else grp.push(CARBURANT);
console.log('petrole libre :', Math.round(points.reduce((a, b) => a + b.q, 0)), 'm3/min en', grp.length, 'sites (', points.filter((p) => p.k === 'gisement').length, 'gisements,', points.filter((p) => p.k === 'puits').length, 'satellites de puits ) | besoin : caoutchouc', BESOIN.cao, ', plastique', BESOIN.pla, '-> petrole minimal ~', Math.round((BESOIN.cao + BESOIN.pla) / 3));
// modele : par site s, petrole c, residu H = 4/3 c, resine = 2/3 c ; caoutchouc residuel r1 (resine 2 r1) ; carburant f
// (residu f / 2) ; plastique 2u (u caoutchouc + u carburant) ; caoutchouc recycle 2v (v plastique + v carburant)
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
// residu lourd en modules de 6 raffineries (180 petrole), comme les autres (utilisateur, 20/11/2026 : « y'a pas moyen de
// reduire le module petrole /3 ? ») ; avant : 18 raffineries (540)
// --diviseur N (utilisateur, 20/11/2026 : « pour le module de petro-chimie y'a pas moyen de reduire par 2 ou 3 la
// taille ? ») : modules de 6 / N machines ; MACHINES = machines par module
// modules de 2 machines par defaut depuis le 20/11 (essai : 902 machines au lieu de 936 a debits egaux, 886 utiles)
const DIV = arg('diviseur', 3), MACHINES = 6 / DIV;
const MOD = Object.fromEntries(Object.entries({ kh: 180, kr: 120, kf: 600, kp: 360, krr: 360, kc: 720 }).map(([k, v]) => [k, v / DIV]));
const L = ['Minimize', ' obj:' + grp.map((g, s) => T(F, 'o_' + s) + Object.keys(MOD).map((m) => T(50, m + '_' + s)).join('') + T(1, 'c_' + s)).join('') + T(1e6, 'm_cao') + T(1e6, 'm_pla') + T(1e6, 'm_coke'), 'Subject To'];
grp.forEach((g, s) => {
  L.push(' pet_' + s + ': 1 c_' + s + ' <= ' + g.q.toFixed(3));
  L.push(' mh_' + s + ': 1 c_' + s + ' - ' + MOD.kh + ' kh_' + s + ' <= 0');
  L.push(' res_' + s + ': 2 r1_' + s + ' - 0.666667 c_' + s + ' <= ' + (g.resine || 0));           // resine (+ resine declaree)
  L.push(' mr_' + s + ': 1 r1_' + s + ' - ' + MOD.kr + ' kr_' + s + ' <= ' + (g.cao0 || 0));      // modules (+ raffineries en place)
  L.push(' hor_' + s + ': 0.5 f_' + s + ' + 0.333333 pc_' + s + ' - 1.333333 c_' + s + ' <= 0'); // residu lourd (carburant, coke)
  L.push(' mc_' + s + ': 1 pc_' + s + ' - ' + MOD.kc + ' kc_' + s + ' <= 0');
  L.push(' mf_' + s + ': 1 f_' + s + ' - ' + MOD.kf + ' kf_' + s + ' <= 0');
  L.push(' car_' + s + ': 1 u_' + s + ' + 1 v_' + s + ' - 1 f_' + s + ' <= 0');   // carburant
  L.push(' mp_' + s + ': 2 u_' + s + ' - ' + MOD.kp + ' kp_' + s + ' <= 0');
  L.push(' mrr_' + s + ': 2 v_' + s + ' - ' + MOD.krr + ' krr_' + s + ' <= 0');
  L.push(' pln_' + s + ': 2 u_' + s + ' - 1 v_' + s + ' - 1 pl_' + s + ' = 0');    // plastique net exporte
  L.push(' can_' + s + ': 1 r1_' + s + ' + 2 v_' + s + ' - 1 u_' + s + ' - 1 ca_' + s + ' = 0'); // caoutchouc net
  L.push(' ouv_' + s + ': 1 c_' + s + ' - ' + g.q.toFixed(3) + ' o_' + s + ' <= 0');
});
L.push(' dcao:' + grp.map((g, s) => T(1, 'ca_' + s)).join('') + ' + 1 m_cao >= ' + BESOIN.cao, ' dpla:' + grp.map((g, s) => T(1, 'pl_' + s)).join('') + ' + 1 m_pla >= ' + BESOIN.pla, ' dcoke:' + grp.map((g, s) => T(1, 'pc_' + s)).join('') + ' + 1 m_coke >= ' + BESOIN.coke.toFixed(3));
// CONSOMMATEURS (utilisateur, 20/11/2026 : « quand tu lances la petrochimie, le solveur sait ou va etre consomme le
// caoutchouc ? », puis « oui ajoute le avant de relancer ») : consommateurs de l'essai precedent, comme les poles de gare
// ponderes par les flux de la passe precedente : passe4.json (oscillateurs 7 et ordinateurs 6 caoutchouc par unite),
// passe5-*.json (cadres polyvalents 4 et moteurs modulaires 15 caoutchouc, batteries 2 plastique), passe-alu.json (coke
// 0,4 par alclad) ; demandes ramenees aux besoins de cette passe. Chaque site envoie a chaque consommateur (t), au cout
// des autres passes : TRAIN x km de train + BELT x m de convoyeur (gares.js trajet). --sans-consommateurs : sans.
const TRAIN = arg('train', 0.05), BELT = arg('belt', 0.5);
const CONSO = [];
if (!process.argv.includes('--sans-consommateurs')) {
  const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
  const ajC = (p, e, q) => { if (!(q > 0.5)) return; const c = CONSO.find((x) => x.p === p && Math.hypot(x.x - e.x, x.y - e.y) < 100); if (c) c.q += q; else CONSO.push({ p, x: e.x, y: e.y, q }); };
  const d4 = lit('passe4.json'); if (d4) for (const e of d4.modules) { if (e.produit === 'oscillateurs') ajC('cao', e, e.prod * 7); if (e.produit === 'ordinateurs') ajC('cao', e, e.prod * 6); }
  for (let k = 1; k <= 7; k++) { const d = lit('passe5-' + k + '.json'); if (d) for (const e of d.modules) { if (e.id === 'vfw') ajC('cao', e, e.prod * 4); if (e.id === 'men') ajC('cao', e, e.prod * 15); if (e.id === 'bat') ajC('pla', e, e.prod * 2); } }
  const da = lit('passe-alu.json'); if (da) for (const g of da.poles) ajC('coke', g, 0.4 * g.alclad);
  for (const p of ['cao', 'pla', 'coke']) { const tot = CONSO.filter((c) => c.p === p).reduce((a, c) => a + c.q, 0); if (tot > 0) for (const c of CONSO) if (c.p === p) c.q *= BESOIN[p] / tot; }
  console.log('consommateurs de l\'essai precedent :', ['cao', 'pla', 'coke'].map((p) => p + ' ' + CONSO.filter((c) => c.p === p).length).join(', '));
}
const GT = require(S + 'gares.js').trajet;
const SORT = { cao: 'ca_', pla: 'pl_', coke: 'pc_' };
const TV = [];
CONSO.forEach((c, k) => grp.forEach((g, s) => { const tr = GT(S, g, c); TV.push({ v: 't_' + c.p + '_' + s + '_' + k, p: c.p, s, k, cout: TRAIN * tr.dt + BELT * tr.db, m: Math.hypot(g.x - c.x, g.y - c.y) / 100 }); }));
if (TV.length) {
  L[1] += TV.map((t) => T(t.cout, t.v)).join('') + CONSO.map((c, k) => T(1e6, 'mt_' + k)).join('');
  for (const p of Object.keys(SORT)) grp.forEach((g, s) => { const ts = TV.filter((t) => t.p === p && t.s === s); if (ts.length) L.push(' env_' + p + '_' + s + ':' + ts.map((t) => T(1, t.v)).join('') + T(-1, SORT[p] + s) + ' <= 0'); });
  CONSO.forEach((c, k) => L.push(' rec_' + k + ':' + TV.filter((t) => t.k === k).map((t) => T(1, t.v)).join('') + ' + 1 mt_' + k + ' >= ' + c.q.toFixed(3)));
}
L.push('Bounds', ...grp.flatMap((g, s) => [' 0 <= o_' + s + ' <= 1', ...Object.keys(MOD).map((m) => ' 0 <= ' + m + '_' + s + ' <= 100')]));
L.push('General', ...grp.flatMap((g, s) => ['o_' + s, ...Object.keys(MOD).map((m) => m + '_' + s)].map((v) => ' ' + v)), 'End');
fs.writeFileSync(S + 'passe-petrole.lp', L.join('\n'));
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe-petrole.lp', S + 'passe-petrole-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = JSON.parse(fs.readFileSync(S + 'passe-petrole-sol.json', 'utf8')); const val = (v) => sol.columns[v] || 0;
console.log('statut', sol.status, '| manque caoutchouc', Math.round(val('m_cao')), '| manque plastique', Math.round(val('m_pla')), '| manque coke', Math.round(val('m_coke')));
// distance moyenne d'envoi vers les consommateurs (ponderee par les debits)
if (TV.length) console.log('envois vers les consommateurs de l\'essai precedent :', Object.keys(SORT).map((p) => { const ts = TV.filter((t) => t.p === p); const q = ts.reduce((a, t) => a + val(t.v), 0); return p + ' ' + Math.round(q) + ' /min a ' + (q ? Math.round(ts.reduce((a, t) => a + val(t.v) * t.m, 0) / q) : 0) + ' m en moyenne'; }).join(' | '), '| non servis', Math.round(CONSO.reduce((a, c, k) => a + val('mt_' + k), 0)));
const out = [];
grp.forEach((g, s) => {
  if (val('o_' + s) < 0.5 && !(g.fixe && val('ca_' + s) > 0.5)) return;
  const m = Object.fromEntries(Object.keys(MOD).map((k) => [k, Math.round(val(k + '_' + s))]));
  const e = { x: g.x, y: g.y, petrole: Math.round(val('c_' + s)), dispo: g.q, caoutchouc: Math.round(val('ca_' + s)), plastique: Math.round(val('pl_' + s)), coke: Math.round(val('pc_' + s)), modules: m };
  if (g.fixe) { e.carburant = true; e.resine = Math.round(2 * val('r1_' + s)); e.resineDispo = g.resine; console.log('   complexe carburant : resine', e.resine + '/' + g.resine, '-> caoutchouc', e.caoutchouc, '| modules ajoutes', m.kr); }
  out.push(e);
  console.log('  ', card(g.x, g.y).padEnd(11), 'petrole', String(e.petrole).padStart(5) + '/' + g.q, '(' + g.n + ' points dont', g.puits, 'puits) | modules : residu', m.kh, ', caoutchouc res.', m.kr, ', carburant', m.kf, ', plastique', m.kp, ', caoutchouc rec.', m.krr, ', coke', m.kc, '| sort', e.caoutchouc, 'caoutchouc,', e.plastique, 'plastique,', e.coke, 'coke');
});
fs.writeFileSync(S + 'passe-petrole.json', JSON.stringify(out));
