// Passe carburant (utilisateur, 19/11/2026 : « le relancer en integrant les 7.5 modules de rocket fuel et en liberant les
// gisements que nos 5 modules consomment actuellement ») : le solveur place 7,5 modules de carburant pour fusees (par
// demi-module de 500 m3/min) sur les gisements libres + ceux rendus par les 5 modules actuels (liberes-carburant.js).
// Les 5 modules actuels ne comptent pas comme construits : le carburant est replace comme le reste du plan.
// Module de 1 000 m3/min, lu en jeu (7 melangeurs RocketFuel + 2 RocketFuel_Nitro, turbocarburant TurboBlendFuel, coke,
// carburant dilue, residu lourd) : petrole 390, soufre 410, charbon 100, azote 150, acide nitrique 70 ; sort 120 charbon
// compacte (-> acier compacte, passe 1) et 260 resine (-> caoutchouc, passe petrole) ; generateurs sur place.
// Acide nitrique : fabrique la ou est l'azote (120 azote -> 30 acide, comme les ateliers g6 et de l'ouest) puis expedie,
// ou azote expedie et acide fait au carburant : le solveur choisit. Plaques de fer de l'acide negligees (voir HARDCODE).
// Appro : lignes locales (gisement -> pole a moins de RMAX, une ligne par 1 200/min, tuyau par 600 m3/min) ou train entre
// poles de gare (gares.js : quais par objet, paires de gares de 4 quais), comme les autres passes.
//   node passe-carburant.js [--modules 7.5] [--rmax 700] [--eau 300] [--temps 600]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const RMAX = arg('rmax', 700) * 100, F = arg('F', 2000000), TEMPS = arg('temps', 600), LIGNE = arg('ligne', 500);
const BELT = arg('belt', 0.5), TRAIN = arg('train', 0.05), QUAI = arg('quai', 500000), GARE = arg('gare', 6000000);
const EAU_MAX = arg('eau', 300) * 100, KPROCHES = arg('proches', 8);
const DEMI = 500, BESOIN = arg('modules', 7.5) * 1000, KMAX = Math.ceil(BESOIN / DEMI);
const MANQUE = 20000; // par m3/min de carburant non produit (2e7 par module, plafond des penalites du plan)
const PAR = { Oil: 0.39, Sulfur: 0.41, Coal: 0.10, Nitrogen: 0.15, Acide: 0.07 };
const SORTIES = { cc: 0.12, resine: 0.26 };
const N_PAR_ACIDE = 4; // 120 azote -> 30 acide nitrique (+ 40 eau + 10 plaques de fer)
// HARDCODE (estimation) : plaques de fer de l'acide nitrique (10 pour 30 acide, ~23/min par module, ~175/min pour 7,5
// modules, soit ~140 minerai de fer/min) non comptees : negligeables devant le fer du plan ; a ajouter si on les veut
const RES = ['Oil', 'Sulfur', 'Coal', 'Nitrogen', 'Acide'];
const NOM = { Oil: 'petrole', Sulfur: 'soufre', Coal: 'charbon', Nitrogen: 'azote', Acide: 'acide nitrique' };
const FLUIDE = { Oil: true, Nitrogen: true, Acide: true };
const piles = fs.existsSync(S + 'piles.json') ? J('piles.json') : {};
// HARDCODE (estimation) : pile absente de piles.json (soufre, charbon) supposee 100 ; a relire en jeu par stackSize
const capSolide = (desc) => { const p = piles[desc] || 100; return 2400 / (1 + 2400 * 0.4513 / (32 * p)); };
// quai fluide : 896,5 m3/min (wiki, trains.md « Throughput max : 896.5 m3/min par plateforme »)
const CAP = { Oil: 896.5, Nitrogen: 896.5, Acide: 896.5, Sulfur: capSolide('Desc_Sulfur_C'), Coal: capSolide('Desc_Coal_C') };
const CARBURANT = { x: 64000, y: -282800 }; // emplacement des 5 modules actuels (sur la mer) : candidat comme les autres
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const court = (p) => String(p).split('.').pop();
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
// --- points d'appro
const MINE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 }, POMPE = { RP_Pure: 600, RP_Normal: 300, RP_Inpure: 150, RP_Impure: 150 }, SAT = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
const pts = [];
for (const n of J('carte-sites.json').sites.flatMap((s) => s.noeuds)) if (['Oil', 'Sulfur', 'Coal'].includes(n.res)) pts.push({ res: n.res, x: n.x, y: n.y, q: (n.res === 'Oil' ? POMPE : MINE)[n.purity] || 0, path: court(n.path), sorte: 'gisement' });
const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const ext = db.prepare("select x, y from piece where retire_t is null and classe like '%FrackingExtractor%'").all();
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
for (const w of find(require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options.find((t) => t.tabId === 'resource_wells'))) {
  if (w.core === true || String(w.pathName).includes('Core')) continue;
  const res = /Nitrogen/.test(w.type || '') ? 'Nitrogen' : /LiquidOil/.test(w.type || '') ? 'Oil' : null; if (!res) continue;
  if (ext.some((e) => Math.hypot(e.x - w.x, e.y - w.y) < 3000)) continue; // satellite deja equipe
  pts.push({ res, x: w.x, y: w.y, q: SAT[w.purity] || 0, path: court(w.pathName), sorte: 'puits' });
}
const lib = J('liberes-carburant.json');
for (const e of lib) pts.push({ res: e.res, x: e.x, y: e.y, q: e.q, path: e.path, sorte: e.sorte, libere: true });
pts.forEach((p, i) => { p.i = i; });
// --- poles : points a moins de 400 m de proche en proche ; candidats carburant = poles a moins de EAU_MAX de l'eau
const M = J('eau-masque.json'); const lvl = new Map(); M.cases.forEach((g, k) => lvl.set(g, k));
function eau(x, y) {
  const ci = Math.floor((x - M.X0) / M.SC), cj = Math.floor((y - M.Y0) / M.SC);
  for (let r = 0; r < 600; r++) { let best = null; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const ii = ci + i, jj = cj + j; if (ii < 0 || jj < 0 || ii >= M.W || jj >= M.H) continue; if (lvl.get(jj * M.W + ii) === undefined) continue; const dd = Math.hypot(i, j) * M.SC; if (best == null || dd < best) best = dd; } if (best != null) return best; }
  return Infinity;
}
const poles = []; { const vu = new Set(); for (const p of pts) { if (vu.has(p)) continue; const g = [p]; vu.add(p); for (let i = 0; i < g.length; i++) for (const q of pts) if (!vu.has(q) && Math.hypot(q.x - g[i].x, q.y - g[i].y) < 40000) { vu.add(q); g.push(q); } const w = g.reduce((s, b) => s + Math.max(1, b.q), 0); poles.push({ x: g.reduce((s, b) => s + b.x * Math.max(1, b.q), 0) / w, y: g.reduce((s, b) => s + b.y * Math.max(1, b.q), 0) / w }); } }
poles.push({ ...CARBURANT, actuel: true });
poles.forEach((h, j) => { h.j = j; h.eau = h.actuel ? 0 : eau(h.x, h.y); h.rf = h.eau <= EAU_MAX; });
const arcs = []; const parPole = poles.map(() => []), arcsDe = pts.map(() => []);
for (const n of pts) for (const h of poles) { const d = Math.hypot(n.x - h.x, n.y - h.y); if (d <= RMAX) { const a = { n: n.i, h: h.j, d: d / 100, r: n.res }; arcs.push(a); parPole[h.j].push(a); arcsDe[n.i].push(a); } }
const dispo = poles.map((h) => { const o = {}; for (const a of parPole[h.j]) o[a.r] = (o[a.r] || 0) + pts[a.n].q; return o; });
const acideOk = (j) => (dispo[j].Nitrogen || 0) > 0;
const offre = (j, r) => (r === 'Acide' ? (dispo[j].Acide || 0) + (dispo[j].Nitrogen || 0) / N_PAR_ACIDE : dispo[j][r] || 0);
const RF = poles.filter((h) => h.rf);
const tot = {}; for (const p of pts) tot[p.res] = (tot[p.res] || 0) + p.q;
console.log('points d\'appro :', pts.length, '|', Object.entries(tot).map(([k, v]) => k + ' ' + Math.round(v)).join(', '), '| dont rendus :', lib.length);
console.log('poles :', poles.length, '| candidats carburant (eau a moins de', EAU_MAX / 100, 'm) :', RF.length, '| arcs :', arcs.length);
console.log('besoin pour', BESOIN / 1000, 'modules :', RES.map((r) => r + ' ' + Math.round(PAR[r] * BESOIN) + (r === 'Acide' ? ' (= azote ' + Math.round(PAR[r] * BESOIN * N_PAR_ACIDE) + ')' : '')).join(', '));
// --- expeditions par train : pour chaque candidat et chaque ressource, les KPROCHES poles sources les plus proches
const G = require(S + 'gares.js');
// carburant seul : le nucleaire reste a sa place (sites de passe-modules.js d'un essai precedent retires)
if (fs.existsSync(S + 'passe-nuke.json')) fs.renameSync(S + 'passe-nuke.json', S + 'passe-nuke-ancien.json');
G.raz(S); // registre repris par la passe 1 (qui le remet a zero puis y remet ces liaisons)
const ships = [];
for (const b of RF) for (const r of RES) {
  const src = poles.filter((a) => a.j !== b.j && offre(a.j, r) > 0).map((a) => ({ a, d: Math.hypot(a.x - b.x, a.y - b.y) })).sort((u, v) => u.d - v.d).slice(0, KPROCHES);
  for (const { a } of src) { const t = G.trajet(S, a, b); ships.push({ r, a: a.j, b: b.j, v: 's_' + RES.indexOf(r) + '_' + a.j + '_' + b.j, cout: t.meme ? BELT * t.db : BELT * t.db + TRAIN * t.dt, u: Math.min(offre(a.j, r), PAR[r] * BESOIN) }); }
}
console.log('expeditions possibles :', ships.length);
const Q = G.quais({ S, nom: 'c', QUAI, flux: ships.map((s) => ({ g: s.v, item: NOM[s.r], a: poles[s.a], b: poles[s.b], cap: CAP[s.r], u: s.u })) });
const Gp = G({ S, nom: 'c', GARE, liens: Q.liens });
// --- programme lineaire
const fv = (a) => 'f_' + a.n + '_' + a.h, lv = (a) => 'nl_' + a.n + '_' + a.h;
const xv = (h) => 'x_' + h.j, kv = (h) => 'k_' + h.j, ov = (h) => 'o_' + h.j, av = (j) => 'a_' + j;
const acides = poles.filter((h) => acideOk(h.j));
const obj = [arcs.map((a) => T(a.d + 1, fv(a)) + T(LIGNE * a.d, lv(a))).join(''), RF.map((h) => T(F, ov(h)) + T(50, kv(h))).join(''), ships.map((s) => T(s.cout, s.v)).join(''), Q.objectif, Gp.objectif, T(MANQUE, 'm_rf')].join('');
const L = ['Minimize', ' obj:' + obj, 'Subject To'];
for (const n of pts) if (arcsDe[n.i].length) L.push(' sup_' + n.i + ':' + arcsDe[n.i].map((a) => T(1, fv(a))).join('') + ' <= ' + n.q);
for (const a of arcs) L.push(' li_' + a.n + '_' + a.h + ': 1 ' + fv(a) + T(-(FLUIDE[a.r] ? 600 : 1200), lv(a)) + ' <= 0');
const entrant = (j, r) => ships.filter((s) => s.b === j && s.r === r).map((s) => T(1, s.v)).join('');
const sortant = (j, r) => ships.filter((s) => s.a === j && s.r === r).map((s) => T(-1, s.v)).join('');
for (const h of poles) for (const r of RES) {
  let e = parPole[h.j].filter((a) => a.r === r).map((a) => T(1, fv(a))).join('') + entrant(h.j, r) + sortant(h.j, r);
  if (h.rf) e += T(-PAR[r], xv(h));
  if (r === 'Nitrogen' && acideOk(h.j)) e += T(-N_PAR_ACIDE, av(h.j));
  if (r === 'Acide' && acideOk(h.j)) e += T(1, av(h.j));
  if (e) L.push(' bal_' + h.j + '_' + RES.indexOf(r) + ':' + e + ' >= 0');
}
L.push(' dem:' + RF.map((h) => T(1, xv(h))).join('') + ' + 1 m_rf >= ' + BESOIN);
for (const h of RF) { L.push(' cap_' + h.j + ': 1 ' + xv(h) + T(-DEMI, kv(h)) + ' = 0'); /* demi-modules pleins */ L.push(' ouv_' + h.j + ': 1 ' + kv(h) + T(-KMAX, ov(h)) + ' <= 0'); }
L.push(...Q.contraintes, ...Gp.contraintes);
L.push('Bounds', ...RF.map((h) => ' 0 <= ' + kv(h) + ' <= ' + KMAX), ...RF.map((h) => ' 0 <= ' + ov(h) + ' <= 1'), ...arcs.map((a) => ' 0 <= ' + lv(a) + ' <= 10'), ...Q.bornes, ...Gp.bornes);
L.push('General', ...RF.map((h) => ' ' + kv(h)), ...RF.map((h) => ' ' + ov(h)), ...arcs.map((a) => ' ' + lv(a)), ...Q.entiers, ...Gp.entiers, 'End');
fs.writeFileSync(S + 'passe-carburant.lp', L.join('\n'));
const t0 = Date.now();
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe-carburant.lp', S + 'passe-carburant-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = J('passe-carburant-sol.json'); const val = (v) => sol.columns[v] || 0;
console.log('statut', sol.status, '| ecart', sol.gap != null ? (100 * sol.gap).toFixed(2) + ' %' : '-', '| en', Math.round((Date.now() - t0) / 1000), 's | manque', Math.round(val('m_rf')), 'm3/min');
// --- resultats
const out = { besoin: BESOIN, produit: 0, manque: Math.round(val('m_rf')), poles: [], acide: [], pris: [], lignes: [], trains: [] };
for (const h of RF) {
  const rf = val(xv(h)); if (rf < 0.5) continue;
  const local = {}, recu = {};
  for (const r of RES) { local[r] = Math.round(parPole[h.j].filter((a) => a.r === r).reduce((s, a) => s + val(fv(a)), 0)); recu[r] = Math.round(ships.filter((s) => s.b === h.j && s.r === r).reduce((s, x) => s + val(x.v), 0)); }
  const e = { x: h.x, y: h.y, demi: Math.round(val(kv(h))), rf: Math.round(rf), cc: Math.round(SORTIES.cc * rf), resine: Math.round(SORTIES.resine * rf), acide: Math.round(val(av(h.j))), eau: Math.round(h.eau / 100), actuel: !!h.actuel, local, recu };
  out.poles.push(e); out.produit += e.rf;
  console.log('== carburant', card(h.x, h.y), (h.actuel ? '(emplacement actuel) ' : '') + '| ' + (e.demi / 2) + ' modules,', e.rf, 'm3/min | eau a', e.eau, 'm | charbon compacte', e.cc, '| resine', e.resine);
  console.log('   local :', RES.filter((r) => local[r]).map((r) => NOM[r] + ' ' + local[r]).join(', ') || '-', '| apporte d\'un autre pole :', RES.filter((r) => recu[r]).map((r) => NOM[r] + ' ' + recu[r]).join(', ') || '-', e.acide ? '| acide fait sur place ' + e.acide : '');
}
for (const h of acides) { if (h.rf && out.poles.some((p) => p.x === h.x && p.y === h.y)) continue; const q = val(av(h.j)); if (q > 0.5) { out.acide.push({ x: h.x, y: h.y, q: Math.round(q), azote: Math.round(N_PAR_ACIDE * q) }); console.log('   atelier d\'acide', card(h.x, h.y), Math.round(q), 'acide /min (azote', Math.round(N_PAR_ACIDE * q) + ')'); } }
for (const n of pts) { const q = arcsDe[n.i].reduce((s, a) => s + val(fv(a)), 0); if (q > 0.5) out.pris.push({ res: n.res, x: n.x, y: n.y, q: Math.round(q), path: n.path, sorte: n.sorte, libere: !!n.libere }); }
for (const a of arcs) { const q = val(fv(a)); if (q > 0.5) out.lignes.push({ res: a.r, de: { x: pts[a.n].x, y: pts[a.n].y }, vers: { x: poles[a.h].x, y: poles[a.h].y }, q: Math.round(q), m: Math.round(a.d), lignes: Math.round(val(lv(a))) }); }
out.trains = Q.trains(val).map((t) => ({ ...t, q: Math.round(t.q), d: Math.round(t.d) }));
// expeditions retenues (pole source -> pole carburant, convoyeur si meme pole de gare, sinon train) : sites pour poles-gare.js
out.expeditions = ships.filter((s) => val(s.v) > 0.5).map((s) => { const t = G.trajet(S, poles[s.a], poles[s.b]); return { res: s.r, item: NOM[s.r], de: { x: poles[s.a].x, y: poles[s.a].y }, vers: { x: poles[s.b].x, y: poles[s.b].y }, q: Math.round(val(s.v)), train: !t.meme, m: Math.round(t.meme ? t.db : t.dt) }; });
for (const e of out.expeditions.filter((x) => !x.train)) console.log('   convoyeur/tuyau', e.item.padEnd(15), card(e.de.x, e.de.y), '->', card(e.vers.x, e.vers.y), String(e.q).padStart(5), '/min,', e.m, 'm (meme pole de gare)');
for (const t of out.trains) console.log('   train', t.item.padEnd(15), card(t.de.x, t.de.y), '->', card(t.vers.x, t.vers.y), String(t.q).padStart(5), '/min,', t.quais, 'quai(s),', t.d, 'm');
const pris = {}; for (const p of out.pris) pris[p.res] = (pris[p.res] || 0) + p.q;
console.log('appro pris :', Object.entries(pris).map(([k, v]) => NOM[k] + ' ' + v).join(', '), '| dont gisements rendus :', out.pris.filter((p) => p.libere).length, '/', lib.length);
console.log('lignes locales :', out.lignes.reduce((s, l) => s + l.lignes, 0), 'lignes,', (out.lignes.reduce((s, l) => s + l.lignes * l.m, 0) / 1000).toFixed(1), 'km | trains :', out.trains.length, 'liaisons,', out.trains.reduce((s, t) => s + t.quais, 0), 'quais');
const r = Gp.enregistre(val); console.log('paires de gares du carburant :', r.paires, '| gares', r.gareTot);
fs.writeFileSync(S + 'passe-carburant.json', JSON.stringify(out));
fs.writeFileSync(S + 'minerai-carburant.json', JSON.stringify(out.lignes));
