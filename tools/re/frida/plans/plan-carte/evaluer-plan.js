// Evaluateur d'un plan a positions fixees (utilisateur, 21/11/2026 : « go pour l'etape 1 », demarche de l'agent Fable : un
// juge unique, qui note tout plan de la meme facon, a commencer par le plan actuel). Les modules sont la ou le plan les pose ;
// l'evaluateur choisit au mieux QUI LIVRE QUOI A QUI et OU SONT LES GARES :
//   - convoyeur d'une source (gisement, sortie ou coproduit d'un module, complexe fixe) a un intrant du meme objet, a moins de
//     --rmax (uranium : --ru, cout x --uranium), cout --belt par objet/min et par m (convention des passes) ;
//   - train : convoyeur de la source a une gare de chargement (<= --rmax), quais de chargement, quais de dechargement, convoyeur
//     de la gare de dechargement a l'intrant (<= --rmax) ; gares possibles : barycentre de chaque maille de --maille m qui
//     contient un module ou un gisement ; une gare charge ou decharge (4 quais au plus, un objet par quai, plafond du quai
//     par objet) ; reserve commune par objet (charge = decharge) ; cout : --gare / 2 par gare, --quai / 2 par quai (une paire
//     de gares a 4 quais coute --gare, une paire de quais --quai, comme dans gares.js) ; uranium jamais en train ;
//   - manque : --manque par objet/min non livre (dernier recours, compte a part).
// Deux chiffres : borne (relaxation : quais et gares au prorata) et cout entier (quais et gares entiers, HiGHS, --temps s) ;
// puis le trajet en train, a posteriori : transport au plus court entre gares de chargement et de dechargement (objet x km).
//   node evaluer-plan.js [--solution une-passe-sol.json] [--nom plan-actuel] [--temps 300] [--maille 350]
// Sans --solution : positions de depart de une-passe.json (positions du plan actuel, modules facultatifs actifs au depart).
// Ecrit evaluation-<nom>.json.
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const RMAX = arg('rmax', 700), RU = arg('ru', 4500), BELT = arg('belt', 0.5), CU = arg('uranium', 0.1), TRAIN = arg('train', 0.05), COUPLES = arg('couples', 0);
const QUAI = arg('quai', 500000), GARE = arg('gare', 6000000), MAILLE = arg('maille', 350), MANQUE = arg('manque', 1e7);
const TEMPS = arg('temps', 0), NOM = arg('nom', 'plan-actuel'), SOL = arg('solution', '');
const D = JSON.parse(fs.readFileSync(S + 'une-passe.json', 'utf8'));
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100; // m
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const FL = new Set(D.fluides), SANS = new Set(D.sansTrain), QCAP = D.quais;

// --- positions des modules : depart (plan actuel) ou solution
const pos = D.exemplaires.map((e) => ({ x: e.x, y: e.y, actif: !e.facultatif || !!e.actif0 }));
if (SOL) {
  const R = JSON.parse(fs.readFileSync(S + SOL, 'utf8'));
  let k = 0; for (const e of R.entites) if (e.k === 'ex') { pos[k] = { x: e.x, y: e.y, actif: e.actif }; k++; }
}
// --- sources et intrants, regroupes par (position a 1 m pres, objet)
const SRC = new Map(), DEM = new Map();
const cle = (p, i) => Math.round(p.x / 100) + ',' + Math.round(p.y / 100) + '|' + i;
const ajoute = (M, p, i, q, quoi) => { if (!(q > 1e-6)) return; const k = cle(p, i); const r = M.get(k) || { x: p.x, y: p.y, i, q: 0, quoi: new Set() }; r.q += q; r.quoi.add(quoi); M.set(k, r); };
for (const g of D.gisements) ajoute(SRC, g, g.res, g.q, 'gisement');
D.exemplaires.forEach((e, k) => {
  if (!pos[k].actif) return;
  const t = D.types[e.type];
  ajoute(SRC, pos[k], t.sortie, e.debit, t.nom);
  for (const [i, c] of Object.entries(t.coproduits)) ajoute(SRC, pos[k], i, c * e.debit, t.nom);
  for (const [i, a] of Object.entries(t.par)) ajoute(DEM, pos[k], i, a * e.debit, t.nom);
});
for (const f of D.fixes) { for (const [i, q] of Object.entries(f.offres)) ajoute(SRC, f, i, q, f.nom); for (const [i, q] of Object.entries(f.demandes)) ajoute(DEM, f, i, q, f.nom); }
const src = [...SRC.values()], dem = [...DEM.values()];
src.forEach((s, k) => { s.k = k; }); dem.forEach((d, k) => { d.k = k; });
const demTot = {}; for (const d of dem) demTot[d.i] = (demTot[d.i] || 0) + d.q;
// --- gares possibles : barycentre des entites de chaque maille
const mailles = new Map();
for (const p of [...src, ...dem]) { const k = Math.floor(p.x / (MAILLE * 100)) + ',' + Math.floor(p.y / (MAILLE * 100)); const m = mailles.get(k) || { sx: 0, sy: 0, n: 0 }; m.sx += p.x; m.sy += p.y; m.n++; mailles.set(k, m); }
const sites = [...mailles.values()].map((m, h) => ({ h, x: m.sx / m.n, y: m.sy / m.n }));
console.log('plan :', NOM, '| sources', src.length, '| intrants', dem.length, '(regroupes par position) | gares possibles', sites.length, '(mailles de', MAILLE, 'm)');

// --- modele
const lim = (i) => (i === 'Uranium' ? RU : RMAX);
const cb = (i, d) => BELT * d * (i === 'Uranium' ? CU : 1);
const parObjet = (L) => { const m = {}; for (const x of L) (m[x.i] = m[x.i] || []).push(x); return m; };
const srcI = parObjet(src), demI = parObjet(dem);
const BL = [], CH = [], DE = []; // convoyeurs directs, vers gares de chargement, depuis gares de dechargement
for (const d of dem) for (const s of srcI[d.i] || []) { const m = dist(s, d); if (m <= lim(d.i)) BL.push({ v: 'b_' + s.k + '_' + d.k, s, d, m }); }
for (const s of src) if (!SANS.has(s.i) && demTot[s.i] > 0) for (const g of sites) { const m = dist(s, g); if (m <= RMAX) CH.push({ v: 'l_' + s.k + '_' + g.h, s, g, m }); }
for (const d of dem) if (!SANS.has(d.i)) for (const g of sites) { const m = dist(g, d); if (m <= RMAX) DE.push({ v: 'u_' + g.h + '_' + d.k, d, g, m }); }
const QL = new Map(), QU = new Map(); // (gare, objet) -> quais
for (const c of CH) QL.set(c.g.h + '|' + c.s.i, { g: c.g, i: c.s.i, v: 'ql_' + c.g.h + '_' + c.s.i, flux: [] });
for (const c of CH) QL.get(c.g.h + '|' + c.s.i).flux.push(c.v);
for (const c of DE) { const k = c.g.h + '|' + c.d.i; if (!QU.has(k)) QU.set(k, { g: c.g, i: c.d.i, v: 'qu_' + c.g.h + '_' + c.d.i, flux: [] }); QU.get(k).flux.push(c.v); }
// une reserve par objet n'a de sens que si l'objet peut a la fois etre charge et decharge
const chargeable = new Set([...QL.values()].map((q) => q.i)), dechargeable = new Set([...QU.values()].map((q) => q.i));
const train = (i) => chargeable.has(i) && dechargeable.has(i);
const ql = [...QL.values()].filter((q) => train(q.i)), qu = [...QU.values()].filter((q) => train(q.i));
const ch = CH.filter((c) => train(c.s.i)), de = DE.filter((c) => train(c.d.i));
const gl = [...new Set(ql.map((q) => q.g.h))], gu = [...new Set(qu.map((q) => q.g.h))];
console.log('convoyeurs possibles', BL.length, '| vers gares', ch.length, '| depuis gares', de.length, '| quais possibles', ql.length + qu.length, '| objets par train possibles', [...chargeable].filter(train).length);

// rho (slope scaling) : prix par objet sur les flux de chaque (gare, objet), sans variables de quais ni de gares
function ecrire(entier, rho) {
  const parFlux = {}; if (rho) for (const q of [...ql, ...qu]) for (const v of q.flux) parFlux[v] = rho[q.v];
  const fx = (c, v) => T(c + (rho ? parFlux[v] || 0 : 0), v);
  const L = ['Minimize', ' obj:' + BL.map((b) => T(cb(b.d.i, b.m), b.v)).join('') + ch.map((c) => fx(cb(c.s.i, c.m), c.v)).join('') + de.map((c) => fx(cb(c.d.i, c.m), c.v)).join('')
    + (rho ? '' : ql.map((q) => T(QUAI / 2, q.v)).join('') + qu.map((q) => T(QUAI / 2, q.v)).join('') + gl.map((h) => T(GARE / 2, 'gl_' + h)).join('') + gu.map((h) => T(GARE / 2, 'gu_' + h)).join(''))
    + dem.map((d) => T(MANQUE, 'm_' + d.k)).join(''), 'Subject To'];
  const parS = {}, parD = {};
  for (const x of [...BL, ...ch]) (parS[x.s.k] = parS[x.s.k] || []).push(x.v);
  for (const x of [...BL, ...de]) (parD[x.d.k] = parD[x.d.k] || []).push(x.v);
  for (const s of src) if (parS[s.k]) L.push(' cap_' + s.k + ':' + parS[s.k].map((v) => T(1, v)).join('') + ' <= ' + s.q.toFixed(4));
  for (const d of dem) L.push(' dem_' + d.k + ':' + (parD[d.k] || []).map((v) => T(1, v)).join('') + ' + 1 m_' + d.k + ' >= ' + d.q.toFixed(4));
  if (!rho) {
    for (const q of [...ql, ...qu]) L.push(' ' + q.v.replace('q', 'c') + ':' + q.flux.map((v) => T(1, v)).join('') + T(-QCAP[q.i], q.v) + ' <= 0');
    const parGl = {}, parGu = {}; for (const q of ql) (parGl[q.g.h] = parGl[q.g.h] || []).push(q.v); for (const q of qu) (parGu[q.g.h] = parGu[q.g.h] || []).push(q.v);
    for (const h of gl) L.push(' kl_' + h + ':' + parGl[h].map((v) => T(1, v)).join('') + ' - 4 gl_' + h + ' <= 0');
    for (const h of gu) L.push(' ku_' + h + ':' + parGu[h].map((v) => T(1, v)).join('') + ' - 4 gu_' + h + ' <= 0');
  }
  for (const i of [...chargeable].filter(train)) L.push(' res_' + i + ':' + ch.filter((c) => c.s.i === i).map((c) => T(1, c.v)).join('') + de.filter((c) => c.d.i === i).map((c) => T(-1, c.v)).join('') + ' = 0');
  if (!rho) L.push('Bounds', ...ql.map((q) => ' 0 <= ' + q.v + ' <= 16'), ...qu.map((q) => ' 0 <= ' + q.v + ' <= 16'), ...gl.map((h) => ' 0 <= gl_' + h + ' <= 20'), ...gu.map((h) => ' 0 <= gu_' + h + ' <= 20'));
  if (entier) L.push('General', ...ql.map((q) => ' ' + q.v), ...qu.map((q) => ' ' + q.v), ...gl.map((h) => ' gl_' + h), ...gu.map((h) => ' gu_' + h));
  L.push('End');
  const f = S + 'evaluer-' + NOM + (rho ? '-pente' : entier ? '' : '-relache') + '.lp';
  fs.writeFileSync(f, L.join('\n'));
  return f;
}
function resoudre(entier, depart, rho) {
  const lp = ecrire(entier, rho), so = lp.replace(/\.lp$/, '-sol.json');
  const t0 = Date.now();
  const r = spawnSync('python', ['-I', S + 'resoudre_lp.py', lp, so, String(entier ? TEMPS : 3600), entier ? '0.005' : '0', ...(depart ? [depart] : [])], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stdout, r.stderr); process.exit(1); }
  // resoudre_lp.py ecrit l'ecart d'un programme sans entiers en Infinity (JSON de Python, pas de JavaScript)
  const sol = JSON.parse(fs.readFileSync(so, 'utf8').replace(/\b-?Infinity\b|\bNaN\b/g, 'null'));
  return { sol, s: Math.round((Date.now() - t0) / 1000) };
}

const rel = resoudre(false);
console.log('borne (relaxation) :', Math.round(rel.sol.objective).toLocaleString('fr'), '| statut', rel.sol.status, '| en', rel.s, 's');
// arrondi d'une solution a debits continus : quais au-dessus (par gare et objet), gares au-dessus (4 quais) ; realisable par
// construction ; rend les colonnes completes (depart du programme entier), le cout et les debits par (gare, objet)
function arrondir(cols) {
  const c = { ...cols }, R = (v) => cols[v] || 0, F = {};
  for (const q of [...ql, ...qu]) { F[q.v] = q.flux.reduce((a, v) => a + R(v), 0); c[q.v] = Math.ceil(F[q.v] / QCAP[q.i] - 1e-6); }
  const ng = {};
  const g = (L, p) => { const m = {}; for (const q of L) m[q.g.h] = (m[q.g.h] || 0) + c[q.v]; for (const h of Object.keys(m)) { c[p + h] = Math.ceil(m[h] / 4 - 1e-9); ng[p + h] = { gares: c[p + h], quais: m[h] }; } };
  g(ql, 'gl_'); g(qu, 'gu_');
  const cout = [...ql, ...qu].reduce((a, q) => a + c[q.v] * QUAI / 2, 0) + Object.values(ng).reduce((a, x) => a + x.gares * GARE / 2, 0)
    + BL.reduce((a, b) => a + cb(b.d.i, b.m) * R(b.v), 0) + ch.reduce((a, x) => a + cb(x.s.i, x.m) * R(x.v), 0) + de.reduce((a, x) => a + cb(x.d.i, x.m) * R(x.v), 0) + dem.reduce((a, d) => a + MANQUE * R('m_' + d.k), 0);
  return { c, cout, F, ng };
}
// slope scaling (methode proposee par l'agent Fable, 21/11/2026) : la relaxation repartit les flux sur beaucoup de gares et
// l'arrondi paie des quais presque vides (1 020 M contre 843 M de gares et quais dans le plan) ; a chaque tour, chaque
// (gare, objet) recoit un prix par objet = cout reel de ses quais et de sa part de gares / son debit au tour precedent ; les
// petits flux deviennent chers et se regroupent. Depart : prix a pleine charge. --pentes tours au plus, meilleur arrondi garde.
const PENTES = arg('pentes', 15);
let meilleur = arrondir(rel.sol.columns);
console.log('relaxation arrondie (quais et gares au-dessus) :', Math.round(meilleur.cout).toLocaleString('fr'));
{
  const plein = (q) => (QUAI / 2 + GARE / 8) / QCAP[q.i];
  const rho = {}; for (const q of [...ql, ...qu]) rho[q.v] = plein(q);
  const estQl = new Set(ql.map((q) => q.v));
  for (let k = 1; k <= PENTES; k++) {
    const r = resoudre(false, null, rho);
    const a = arrondir(r.sol.columns);
    const mieux = a.cout < meilleur.cout - 1;
    if (mieux) meilleur = a;
    console.log('   pente', k, ':', Math.round(a.cout).toLocaleString('fr'), mieux ? '(meilleur)' : '');
    let change = 0;
    for (const q of [...ql, ...qu]) {
      const f = a.F[q.v]; if (!(f > 1e-3)) continue;
      const st = a.ng[(estQl.has(q.v) ? 'gl_' : 'gu_') + q.g.h];
      const n = a.c[q.v] * (QUAI / 2 + GARE / 2 * st.gares / st.quais) / f;
      if (Math.abs(n - rho[q.v]) > 1e-6 * rho[q.v]) change++;
      rho[q.v] = n;
    }
    if (!change) break;
  }
}
fs.writeFileSync(S + 'evaluer-' + NOM + '-depart.json', JSON.stringify(meilleur.c));
console.log('meilleur arrondi :', Math.round(meilleur.cout).toLocaleString('fr'));
let finale = { cols: meilleur.c, cout: meilleur.cout, statut: 'arrondi (slope scaling)', ecart: null };
// programme entier complet par HiGHS (--temps s, 0 par defaut : deux essais de 300 s le 21/11/2026 sans rien ameliorer)
if (TEMPS > 0) {
  const ent = resoudre(true, S + 'evaluer-' + NOM + '-depart.json');
  console.log('HiGHS entier :', Math.round(ent.sol.objective).toLocaleString('fr'), '| statut', ent.sol.status, '| ecart', ent.sol.gap != null ? (100 * ent.sol.gap).toFixed(2) + ' %' : '-', '| en', ent.s, 's');
  if (ent.sol.objective < finale.cout - 1) finale = { cols: ent.sol.columns, cout: ent.sol.objective, statut: 'HiGHS ' + ent.sol.status, ecart: ent.sol.gap };
}
// gares et quais par CP-SAT (--cpsat s ; utilisateur, 21/11/2026 : « go pour la 2 ») : ce qui part en train est fixe (meilleure
// solution), decoupe en morceaux d'un quai au plus par source et par intrant ; CP-SAT choisit la gare de chaque morceau, les
// quais et les gares (evaluer_gares_cpsat.py)
const CPSAT = arg('cpsat', 300);
if (CPSAT > 0) {
  const C = finale.cols, R = (v) => C[v] || 0, morceaux = [];
  const parS = {}, parD = {};
  for (const c of ch) if (R(c.v) > 1e-6) (parS[c.s.k] = parS[c.s.k] || []).push(c);
  for (const c of de) if (R(c.v) > 1e-6) (parD[c.d.k] = parD[c.d.k] || []).push(c);
  const decoupe = (sens, x, liens, cand) => {
    const tot = liens.reduce((a, c) => a + R(c.v), 0), cap = QCAP[x.i], n = Math.max(1, Math.ceil(tot / cap - 1e-9));
    const dep = liens.reduce((b, c) => (R(c.v) > R(b.v) ? c : b)).g.h;
    for (let k = 0; k < n; k++) { const a = tot / n; morceaux.push({ sens, i: x.i, x: x.k, q: a, a: Math.round(a * 10), depart: dep, cand: cand.map((c) => ({ h: c.g.h, cout: Math.round(cb(x.i, c.m) * a) })) }); }
  };
  for (const s of src) if (parS[s.k]) decoupe('L', s, parS[s.k], ch.filter((c) => c.s.k === s.k));
  for (const d of dem) if (parD[d.k]) decoupe('U', d, parD[d.k], de.filter((c) => c.d.k === d.k));
  const caps = {}; for (const i of Object.keys(QCAP)) caps[i] = Math.floor(QCAP[i] * 10);
  const fi = S + 'evaluer-' + NOM + '-gares.json', fo = S + 'evaluer-' + NOM + '-gares-sol.json';
  fs.writeFileSync(fi, JSON.stringify({ morceaux, caps, quai: QUAI / 2, gare: GARE / 2, sites: Object.fromEntries(sites.map((g) => [g.h, { x: g.x, y: g.y }])), tempsCouples: COUPLES, train: TRAIN, paireGares: GARE, paireQuais: QUAI }));
  const t0 = Date.now();
  const r = spawnSync('python', [S + 'evaluer_gares_cpsat.py', fi, fo, String(CPSAT), '16'], { encoding: 'utf8' });
  fs.writeFileSync(S + 'evaluer-' + NOM + '-gares.log', r.stdout + r.stderr);
  if (r.status === 0) {
    const o = JSON.parse(fs.readFileSync(fo, 'utf8'));
    // colonnes de la solution : convoyeurs directs et manques de la meilleure solution, convoyeurs des gares, quais et
    // gares de CP-SAT
    const c2 = {};
    for (const [v, x] of Object.entries(C)) if (v.startsWith('b_') || v.startsWith('m_')) c2[v] = x;
    morceaux.forEach((p, k) => { const h = o.choix[k]; const v = p.sens === 'L' ? 'l_' + p.x + '_' + h : 'u_' + h + '_' + p.x; c2[v] = (c2[v] || 0) + p.q; });
    for (const q of o.quais) c2[(q.sens === 'L' ? 'ql_' : 'qu_') + q.h + '_' + q.i] = q.n;
    for (const g of o.gares) c2[(g.sens === 'L' ? 'gl_' : 'gu_') + g.h] = g.n;
    const cout = o.objectif + BL.reduce((a, b) => a + cb(b.d.i, b.m) * (c2[b.v] || 0), 0) + dem.reduce((a, d) => a + MANQUE * (c2['m_' + d.k] || 0), 0);
    console.log('CP-SAT gares :', Math.round(cout).toLocaleString('fr'), '| statut', o.statut, '| borne des gares', Math.round(o.borne).toLocaleString('fr'), '| objectif des gares', Math.round(o.objectif).toLocaleString('fr'), '| morceaux', morceaux.length, '| en', Math.round((Date.now() - t0) / 1000), 's');
    if (cout < finale.cout - 1) finale = { cols: c2, cout, statut: 'CP-SAT ' + o.statut, ecart: null, borneGares: o.borne };
    // couples (regle de l'utilisateur) : cout conforme = convoyeurs (directs et des gares) + couples, paires de quais, train
    if (o.couples) {
      const cvG = morceaux.reduce((a, p, k) => a + (p.cand.find((c) => c.h === o.choix[k])?.cout || 0), 0);
      const cvD = BL.reduce((a, b) => a + cb(b.d.i, b.m) * (c2[b.v] || 0), 0), mq = dem.reduce((a, d) => a + (c2['m_' + d.k] || 0), 0);
      finale.couples = { ...o.couples, convoyeursDirects: cvD, convoyeursGares: cvG, transport: cvD + cvG + o.couples.objectif, manque: mq };
      console.log('couples :', o.couples.nCouples, 'couples de gares,', o.couples.nPairesQuais, 'paires de quais | transport conforme', Math.round(finale.couples.transport).toLocaleString('fr'), '| statut', o.couples.statut, '| borne du sous-probleme', Math.round(o.couples.borne).toLocaleString('fr'));
    }
  } else console.log('CP-SAT gares : echec (evaluer-' + NOM + '-gares.log)');
}
const V = (v) => finale.cols[v] || 0;
const ent = { sol: { objective: finale.cout, gap: finale.ecart, status: finale.statut } };
console.log('cout entier retenu :', Math.round(finale.cout).toLocaleString('fr'), '(' + finale.statut + ')');

// --- bilan
const sum = (L, f) => L.reduce((a, x) => a + f(x), 0);
const cBelt = sum(BL, (b) => cb(b.d.i, b.m) * V(b.v)), cGare = sum(ch, (c) => cb(c.s.i, c.m) * V(c.v)) + sum(de, (c) => cb(c.d.i, c.m) * V(c.v));
const nQ = sum(ql, (q) => Math.round(V(q.v))) + sum(qu, (q) => Math.round(V(q.v))), nG = sum(gl, (h) => Math.round(V('gl_' + h))) + sum(gu, (h) => Math.round(V('gu_' + h)));
const nGl = sum(gl, (h) => Math.round(V('gl_' + h))), nGu = sum(gu, (h) => Math.round(V('gu_' + h)));
const parTrain = sum(ch, (c) => V(c.v));
const manque = {}; for (const d of dem) { const m = V('m_' + d.k); if (m > 0.05) manque[d.i] = (manque[d.i] || 0) + m; }
// trajet en train a posteriori : par objet, transport au plus court des gares de chargement aux gares de dechargement
const trajets = {};
{
  const L = ['Minimize', ' obj:'], C = [];
  let nv = 0;
  for (const i of [...chargeable].filter(train)) {
    const o = {}, a = {};
    for (const c of ch) if (c.s.i === i && V(c.v) > 1e-6) o[c.g.h] = (o[c.g.h] || 0) + V(c.v);
    for (const c of de) if (c.d.i === i && V(c.v) > 1e-6) a[c.g.h] = (a[c.g.h] || 0) + V(c.v);
    const O = Object.keys(o), Aa = Object.keys(a); if (!O.length || !Aa.length) continue;
    trajets[i] = { O, Aa, o, a };
    for (const p of O) for (const q of Aa) { L[1] += T(dist(sites[p], sites[q]) / 1000, 't_' + i + '_' + p + '_' + q); nv++; }
    for (const p of O) C.push(' to_' + i + '_' + p + ':' + Aa.map((q) => T(1, 't_' + i + '_' + p + '_' + q)).join('') + ' = ' + o[p].toFixed(4));
    for (const q of Aa) C.push(' ta_' + i + '_' + q + ':' + O.map((p) => T(1, 't_' + i + '_' + p + '_' + q)).join('') + ' = ' + a[q].toFixed(4));
  }
  let km = 0;
  if (nv) {
    fs.writeFileSync(S + 'evaluer-' + NOM + '-trains.lp', [...L, 'Subject To', ...C, 'End'].join('\n'));
    const r = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'evaluer-' + NOM + '-trains.lp', S + 'evaluer-' + NOM + '-trains-sol.json', '300', '0'], { encoding: 'utf8' });
    if (r.status === 0) km = JSON.parse(fs.readFileSync(S + "evaluer-" + NOM + "-trains-sol.json", "utf8").replace(/\b-?Infinity\b|\bNaN\b/g, "null")).objective;
  }
  trajets.km = km;
}
const res = {
  plan: NOM, solution: SOL || null, date: new Date().toISOString(), parametres: { RMAX, RU, BELT, CU, QUAI, GARE, MAILLE, MANQUE },
  borne: rel.sol.objective, cout: ent.sol.objective, ecart: ent.sol.gap, statut: ent.sol.status,
  detail: { convoyeurs: cBelt, convoyeursGares: cGare, quais: nQ, quaisCout: nQ * QUAI / 2, gares: nG, garesChargement: nGl, garesDechargement: nGu, garesCout: nG * GARE / 2, parTrain, objetKmTrain: trajets.km, manque },
  gares: [...gl.map((h) => ({ h, x: sites[h].x, y: sites[h].y, mode: 'chargement', gares: Math.round(V('gl_' + h)), quais: ql.filter((q) => q.g.h === h && Math.round(V(q.v)) > 0).map((q) => ({ objet: q.i, quais: Math.round(V(q.v)) })) })),
    ...gu.map((h) => ({ h, x: sites[h].x, y: sites[h].y, mode: 'dechargement', gares: Math.round(V('gu_' + h)), quais: qu.filter((q) => q.g.h === h && Math.round(V(q.v)) > 0).map((q) => ({ objet: q.i, quais: Math.round(V(q.v)) })) }))].filter((g) => g.gares > 0),
};
fs.writeFileSync(S + 'evaluation-' + NOM + '.json', JSON.stringify(res, null, 1));
const M = (v) => (v / 1e6).toFixed(1) + ' M';
// transport seul : cout sans la penalite des manques (les manques sont comptes a part, en objets/min)
const mqTot = Object.values(manque).reduce((a, q) => a + q, 0);
res.transport = res.cout - MANQUE * mqTot;
if (finale.couples) res.couples = finale.couples;
fs.writeFileSync(S + 'evaluation-' + NOM + '.json', JSON.stringify(res, null, 1));
console.log('== evaluation', NOM, ': transport', M(res.transport), '| cout avec manques', M(res.cout), '| borne', M(res.borne), '(manques compris)');
console.log('   convoyeurs directs', M(cBelt), '| convoyeurs des gares', M(cGare));
console.log('   gares', nG, '(' + nGl, 'de chargement,', nGu, 'de dechargement) :', M(nG * GARE / 2), '| quais', nQ, ':', M(nQ * QUAI / 2));
console.log('   par train', Math.round(parTrain), 'objets/min | trajet en train', Math.round(trajets.km).toLocaleString('fr'), 'objets x km /min');
if (finale.couples) { const c = finale.couples; console.log('== avec la regle des couples : transport', M(c.transport), '|', c.nCouples, 'couples de gares (' + 2 * c.nCouples, 'gares) :', M(c.nCouples * GARE), '|', c.nPairesQuais, 'paires de quais :', M(c.nPairesQuais * QUAI), '| train', M(TRAIN * c.objetM), '(' + Math.round(c.objetM / 1000).toLocaleString('fr'), 'objets x km /min) | convoyeurs', M(c.convoyeursDirects + c.convoyeursGares)); }
console.log('   manque', Object.keys(manque).length ? Object.entries(manque).map(([i, q]) => i + ' ' + Math.round(q)).join(', ') : 'aucun');
console.log('ecrit evaluation-' + NOM + '.json');
