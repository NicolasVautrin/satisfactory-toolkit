// Placement « de proche en proche » : chaque module au barycentre de ce qu'il echange (utilisateur, 24/11/2026 : « pour moi
// y'a aucune raison d'imposer 700 m pour les sites centraux, les sites secondaires peuvent faire parvenir leurs extrants aux
// sites de plus haut niveau via belt et de proche en proche atteindre un rayon bien plus large que 700 m », « est-ce qu'on
// peut prolonger cette notion de barycentre sans imposer un site central ? »). Suite de barycentres.js, qui ne plaçait que
// les sites sink. Autre approche que une-passe-lp.js et bassins-lp.js : aucun fichier existant n'est modifie.
//
// Rien n'est impose : ni site central, ni bassins, ni etoile. Points fixes : les gisements et les sites nucleaires. Modules :
// ceux du plan de reference (--note), a leur charge ; seules leurs positions changent. Deux gestes repetes :
//   1. qui fournit qui : pour chaque objet, les couples (fournisseur, client) pris du plus proche au plus lointain, chacun
//      dans la limite de ce qu'il offre et demande (gisements : leur debit) ;
//   2. chaque module va au barycentre de ses echanges (fournisseurs de ses intrants, clients de ses sorties), poids d'un
//      echange = debit + --egal (objets/min). --egal 0 : barycentre au debit (le brut, lourd, tire fort ; l'elabore, leger,
//      presque pas). --egal grand : chaque echange tire autant (un train coute un wagon quel que soit son debit ; les sauts
//      d'une chaine s'egalisent).
// Depart, dans l'ordre du sink vers les gisements : modules sink au barycentre de leurs ressources (barycentres-<--bary>.json),
// modules a ressources brutes sur les gisements de leur ressource principale, les autres chez leurs clients.
// Mesure : part des echanges qui tiennent en un saut de --saut m (700, la portee d'un convoyeur du juge), sites apparus
// (modules a moins de 100 m de proche en proche). Le plan se note ensuite comme les autres (juge.js, tournees.js).
//   node proche.js [--nom p1] [--egal 200] [--note up-ns1c-cj] [--bary b1] [--tours 200]
// Ecrit une-passe-sol-<nom>.json (lu par juge.js --solution), proche-<nom>.json et la carte cache/carte/proche-<nom>.html.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = arg('nom', 'p1'), NOTE = arg('note', 'up-ns1c-cj'), BARY = arg('bary', 'b1'), EGAL = arg('egal', 0), SAUT = arg('saut', 700), TOURS = arg('tours', 200);
// Utilisateur, 24/11/2026 : « pour moi les debits sont plus importants, on pourrait meme envisager de se passer de trains,
// si un convoyeur mk6 peut acheminer un mixte d'intrants au site central ». Donc : poids au debit (--egal 0 par defaut), et
// le plan se juge sur son cout « tout par convoyeur » (debit x distance, sans plafond de 700 m), pas sur le nombre de sauts.
// --median 1 : chaque module va au point qui minimise debit x distance (mediane ponderee, pas de Weiszfeld) au lieu du
// barycentre, qui minimise debit x distance au carre. --depart <note> : part des positions de cette note (avec --tours 0 :
// mesure un plan existant dans la meme monnaie). --critere sauts : garde le tour qui a le moins d'echanges de plus d'un saut.
const MEDIAN = arg('median', 0), DEPART = arg('depart', ''), CRIT = arg('critere', 'cout'), BELT = arg('belt', 0.5), MK6 = 1200, MK2 = 600;
const FLUIDES = new Set(['Oil', 'Nitrogen', 'fuel', 'nit', 'rf']);
const FICHIER = S + 'une-passe-sol-' + NOM + '.json';
if (fs.existsSync(FICHIER) && JSON.parse(fs.readFileSync(FICHIER, 'utf8')).methode !== 'proche') { console.error('refus :', FICHIER, 'existe et ne vient pas de proche.js ; choisir un autre --nom'); process.exit(1); }
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe-ns-fer.json'), 'utf8'));
const C = JSON.parse(fs.readFileSync(S + 'juge-' + NOTE + '-carte.json', 'utf8'));
const BY = JSON.parse(fs.readFileSync(S + 'barycentres-' + BARY + '.json', 'utf8'));
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const dm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;

// --- noeuds : gisements et sites fixes (immobiles), modules (libres)
const parNom = {}; for (const [cle, t] of Object.entries(D.types)) parNom[t.passe + '|' + t.nom] = { cle, t };
const N = []; // { x, y, fixe, off: {objet: q}, dem: {objet: q}, ... }
for (const g of D.gisements) if (g.q > 0) N.push({ x: g.x, y: g.y, fixe: true, genre: 'gisement', nom: g.res, off: { [g.res]: g.q }, dem: {} });
for (const f of D.fixes) N.push({ x: f.x, y: f.y, fixe: true, genre: 'site', nom: f.nom, off: { ...(f.offres || {}) }, dem: { ...(f.demandes || {}) } });
const mods = [];
// --solution <fichier> : modules d'un plan ecrit en « partiels » (sites.js : type, position, debit, charge), pour le mesurer
// avec la meme methode que les autres (a employer avec --tours 0) ; sinon les modules de la note --note
const SOLUTION = arg('solution', '');
const SRC = SOLUTION ? JSON.parse(fs.readFileSync(S + SOLUTION, 'utf8')).partiels.map((e) => ({ cle: e.type, x: e.x, y: e.y, debit: e.debit, charge: e.charge == null ? 1 : e.charge })) : C.modules;
for (const m of SRC) {
  const { cle, t } = m.cle ? { cle: m.cle, t: D.types[m.cle] } : parNom[m.passe + '|' + m.nom], charge = m.charge == null ? 1 : m.charge, p = m.debit * charge;
  if (p < 1e-6) continue; // module a l'arret dans la note : il ne porte aucun echange
  const n = { x: 0, y: 0, x0: m.x, y0: m.y, fixe: false, genre: 'module', nom: t.nom, cle, t, debit: m.debit, p, off: { [t.sortie]: p }, dem: {} };
  for (const [i, c] of Object.entries(t.coproduits || {})) n.off[i] = (n.off[i] || 0) + c * p;
  for (const [i, a] of Object.entries(t.par)) n.dem[i] = a * p;
  N.push(n); mods.push(n);
}
N.forEach((n, k) => { n.k = k; });
const types = [...new Set(mods.map((m) => m.t))];
const PRODUITS = new Set(); for (const t of types) { PRODUITS.add(t.sortie); for (const c of Object.keys(t.coproduits || {})) PRODUITS.add(c); }
const OBJ = [...new Set(N.flatMap((n) => [...Object.keys(n.off), ...Object.keys(n.dem)]))];
// niveau d'elaboration (couleur de la carte) et hauteur (ordre du sink vers les gisements)
const nivObj = {};
for (let tour = 0, ch = true; ch && tour < 100; tour++) { ch = false; for (const t of types) { const v = 1 + Math.max(0, ...Object.keys(t.par).map((k) => (PRODUITS.has(k) ? (nivObj[k] ?? Infinity) : 0))); for (const s of [t.sortie, ...Object.keys(t.coproduits || {})]) if (v < (nivObj[s] ?? Infinity)) { nivObj[s] = v; ch = true; } } }
const niveau = (t) => 1 + Math.max(0, ...Object.keys(t.par).map((k) => (PRODUITS.has(k) ? nivObj[k] : 0)));
const haut = new Map();
{
  const cons = new Map(types.map((a) => { const outs = new Set([a.sortie, ...Object.keys(a.coproduits || {})]); return [a, types.filter((b) => b !== a && Object.keys(b.par).some((i) => outs.has(i)))]; }));
  const H = (a, pile) => { if (haut.has(a)) return haut.get(a); if (pile.has(a)) return 0; pile.add(a); const L = cons.get(a), h = L.length ? 1 + Math.max(...L.map((b) => H(b, pile))) : 0; pile.delete(a); haut.set(a, h); return h; };
  for (const a of types) H(a, new Set());
}

// --- depart : du sink vers les gisements
const gisDe = {}; for (const n of N) if (n.genre === 'gisement') (gisDe[n.nom] = gisDe[n.nom] || []).push(n);
for (const L of Object.values(gisDe)) L.sort((a, b) => b.off[a.nom] - a.off[b.nom]);
const spirale = (j) => { const r = 6000 * Math.sqrt(j), a = j * 2.399963; return [r * Math.cos(a), r * Math.sin(a)]; }; // ecarte des modules poses au meme point (60 m par rang)
{
  const place = new Map(); // type -> ses modules deja poses
  for (const t of types.slice().sort((a, b) => haut.get(a) - haut.get(b))) {
    const L = mods.filter((m) => m.t === t), bruts = Object.entries(t.par).filter(([k]) => !PRODUITS.has(k) && gisDe[k]).sort((a, b) => b[1] - a[1]);
    const by = BY.sites.filter((s) => !s.fixe && s.id.replace(/\d+$/, '') === t.sortie);
    const clients = [...place.entries()].filter(([b]) => b.par[t.sortie] != null || Object.keys(t.coproduits || {}).some((i) => b.par[i] != null)).flatMap(([, M]) => M);
    L.forEach((m, j) => {
      const [dx, dy] = spirale(j);
      if (by.length) { const s = by[j % by.length]; m.x = s.x + dx; m.y = s.y + dy; }                                             // module sink : barycentre de ses ressources
      else if (bruts.length) { const G = gisDe[bruts[0][0]], g = G[j % G.length]; m.x = g.x + dx / 4; m.y = g.y + dy / 4; }   // ressource brute : sur ses gisements, les plus gros d'abord
      else if (clients.length) { const c = clients[(j * 7) % clients.length]; m.x = c.x + dx / 4; m.y = c.y + dy / 4; }       // sinon chez un client
      else { m.x = dx; m.y = dy; }
    });
    place.set(t, L);
  }
}

if (DEPART || SOLUTION) { // positions d'une note : la meme (--note) ou une autre qui a les memes modules dans le meme ordre
  if (DEPART === NOTE || SOLUTION) for (const m of mods) { m.x = m.x0; m.y = m.y0; }
  else { const A = JSON.parse(fs.readFileSync(S + 'juge-' + DEPART + '-carte.json', 'utf8')).modules.filter((m) => m.debit * (m.charge == null ? 1 : m.charge) >= 1e-6); if (A.length !== mods.length) { console.error('depart : modules differents'); process.exit(1); } mods.forEach((m, j) => { m.x = A[j].x; m.y = A[j].y; }); }
}
// --- 1. qui fournit qui : couples du plus proche au plus lointain
function partage() {
  const liens = [];
  for (const i of OBJ) {
    const src = N.filter((n) => n.off[i] > 1e-9), dst = N.filter((n) => n.dem[i] > 1e-9);
    if (!src.length || !dst.length) continue;
    const P = [];
    for (let a = 0; a < src.length; a++) for (let b = 0; b < dst.length; b++) if (src[a] !== dst[b]) P.push([dm(src[a], dst[b]), a, b]);
    P.sort((x, y) => x[0] - y[0]);
    const so = src.map((n) => n.off[i]), de = dst.map((n) => n.dem[i]);
    for (const [d, a, b] of P) { const q = Math.min(so[a], de[b]); if (q <= 1e-9) continue; so[a] -= q; de[b] -= q; liens.push({ a: src[a], b: dst[b], i, q, d }); }
  }
  return liens;
}
// --- 2. chacun au barycentre de ses echanges
function bouger(liens) {
  const sx = new Float64Array(N.length), sy = new Float64Array(N.length), sw = new Float64Array(N.length);
  for (const l of liens) { const w = MEDIAN ? (l.q + EGAL) / Math.max(l.d, 20) : l.q + EGAL; sx[l.a.k] += w * l.b.x; sy[l.a.k] += w * l.b.y; sw[l.a.k] += w; sx[l.b.k] += w * l.a.x; sy[l.b.k] += w * l.a.y; sw[l.b.k] += w; }
  let mx = 0;
  for (const n of mods) { if (!(sw[n.k] > 0)) continue; const x = sx[n.k] / sw[n.k], y = sy[n.k] / sw[n.k]; mx = Math.max(mx, Math.hypot(x - n.x, y - n.y) / 100); n.x = x; n.y = y; }
  return mx;
}
const mesure = (liens) => { const q = liens.reduce((s, l) => s + l.q, 0), court = liens.filter((l) => l.d <= SAUT); return { n: liens.length, q, nCourt: court.length, qCourt: court.reduce((s, l) => s + l.q, 0), qm: liens.reduce((s, l) => s + l.q * l.d, 0), longs: liens.length - court.length }; };
let TR = null; // reseau de troncs (troncs.js), pour la carte
const mieux = (m, b) => (CRIT === 'sauts' ? m.longs < b.longs || (m.longs === b.longs && m.qm < b.qm) : m.qm < b.qm);
const t0 = Date.now();
let liens = partage(), best = { m: mesure(liens), tour: 0, pos: mods.map((n) => [n.x, n.y]) };
console.log('  depart   : cout tout par convoyeur', (BELT * best.m.qm / 1e6).toFixed(1), 'M |', Math.round(100 * best.m.qCourt / best.m.q) + ' % du debit en un saut');
for (let tour = 1; tour <= TOURS; tour++) {
  const mv = bouger(liens); liens = partage();
  const m = mesure(liens);
  if (mieux(m, best.m)) best = { m, tour, pos: mods.map((n) => [n.x, n.y]) };
  if (tour === 1 || tour % 20 === 0 || mv < 5) console.log('  tour', String(tour).padStart(3), ': echanges', m.n, '| cout', (BELT * m.qm / 1e6).toFixed(1), 'M | en un saut de', SAUT, 'm :', Math.round(100 * m.nCourt / m.n) + ' % des echanges,', Math.round(100 * m.qCourt / m.q) + ' % du debit | plus longs :', m.longs, '| deplacement max', fr(mv), 'm');
  if (mv < 5) break;
}
mods.forEach((n, j) => { n.x = best.pos[j][0]; n.y = best.pos[j][1]; });
liens = partage();
const M = mesure(liens);
console.log('\nplan', NOM, '(poids d\'un echange = debit +', EGAL + ') : meilleur au tour', best.tour, 'en', Math.round((Date.now() - t0) / 1000), 's |', mods.length, 'modules,', M.n, 'echanges');
{
  // tout par convoyeur : cout du juge (--belt par objet/min et par m), sans plafond de portee ; equivalent en convoyeurs Mk6
  // pleins (1 200 /min) et tuyaux Mk2 (600 m3/min), comme si chaque echange remplissait sa part de ligne
  const sol = liens.filter((l) => !FLUIDES.has(l.i)), flu = liens.filter((l) => FLUIDES.has(l.i)), km = (L, cap, f) => L.filter(f).reduce((s, l) => s + l.q * l.d, 0) / cap / 1000;
  console.log('TOUT PAR CONVOYEUR : cout', (BELT * M.qm / 1e6).toFixed(1), 'M (' + (BELT * liens.filter((l) => l.d <= SAUT).reduce((s, l) => s + l.q * l.d, 0) / 1e6).toFixed(1), 'M en un saut,', (BELT * liens.filter((l) => l.d > SAUT).reduce((s, l) => s + l.q * l.d, 0) / 1e6).toFixed(1), 'M au-dela) | distance moyenne', fr(M.qm / M.q), 'm');
  console.log('   equivalent en lignes pleines : convoyeurs Mk6', fr(km(sol, MK6, () => true)), 'km (dont', fr(km(sol, MK6, (l) => l.d > SAUT)), 'km au-dela d\'un saut) | tuyaux Mk2', fr(km(flu, MK2, () => true)), 'km (dont', fr(km(flu, MK2, (l) => l.d > SAUT)), 'km au-dela)');
  // Utilisateur, 24/11/2026 : « un belt mk6 qui transporte 12/min doit couter tres cher ». Le cout ci-dessus fait payer a un
  // echange sa part de ligne (12 /min = 1 % d'un Mk6) : c'est un plancher, vrai seulement si chaque ligne est pleine. A
  // l'autre bout, UNE LIGNE PAR ECHANGE : un convoyeur entier (ou plusieurs au-dela de 1 200 /min), quel que soit son debit.
  const propre = (L, cap, f) => L.filter(f).reduce((s, l) => s + l.d * Math.ceil(l.q / cap - 1e-9), 0) / 1000;
  const kS = propre(sol, MK6, () => true), kSl = propre(sol, MK6, (l) => l.d > SAUT), kF = propre(flu, MK2, () => true), kFl = propre(flu, MK2, (l) => l.d > SAUT);
  const rempli = (L, cap) => L.reduce((s, l) => s + l.q * l.d, 0) / Math.max(1, L.reduce((s, l) => s + l.d * Math.ceil(l.q / cap - 1e-9) * cap, 0));
  console.log('UNE LIGNE PAR ECHANGE : convoyeurs Mk6', fr(kS), 'km (dont', fr(kSl), 'km au-dela d\'un saut), remplis a', Math.round(100 * rempli(sol, MK6)) + ' % | tuyaux Mk2', fr(kF), 'km (dont', fr(kFl), 'km au-dela), remplis a', Math.round(100 * rempli(flu, MK2)) + ' % | cout a', BELT * MK6, 'par m de Mk6 et', BELT * MK2, 'par m de Mk2 :', ((BELT * MK6 * kS + BELT * MK2 * kF) * 1000 / 1e6).toFixed(0), 'M');
  const petits = sol.filter((l) => l.d > SAUT && l.q < 60);
  console.log('   echanges de plus d\'un saut sous 60 /min (5 % d\'un Mk6) :', petits.length, 'sur', sol.filter((l) => l.d > SAUT).length, '|', fr(petits.reduce((s, l) => s + l.d, 0) / 1000), 'km de convoyeurs pour', fr(petits.reduce((s, l) => s + l.q, 0)), 'objets/min');
}
console.log('echanges en un saut de', SAUT, 'm :', M.nCourt, 'sur', M.n, '(' + Math.round(100 * M.nCourt / M.n) + ' %) |', Math.round(100 * M.qCourt / M.q) + ' % du debit | plus longs :', M.longs, 'echanges,', fr(M.q - M.qCourt), 'objets/min');
{
  const cl = [[700, 1400], [1400, 2100], [2100, 3500], [3500, 1e9]];
  console.log('echanges plus longs, par distance :', cl.map(([a, b]) => { const L = liens.filter((l) => l.d > a && l.d <= b); return (b > 1e8 ? '> ' + a : a + '-' + b) + ' m : ' + L.length + ' (' + fr(L.reduce((s, l) => s + l.q, 0)) + ' /min)'; }).join(' ; '));
  const parObj = {}; for (const l of liens) if (l.d > SAUT) { const e = (parObj[l.i] = parObj[l.i] || { n: 0, q: 0 }); e.n++; e.q += l.q; }
  console.log('objets des echanges plus longs (les 12 plus gros debits) :', Object.entries(parObj).sort((a, b) => b[1].q - a[1].q).slice(0, 12).map(([i, e]) => i + ' ' + fr(e.q) + ' (' + e.n + ')').join(', '));
  const brut = liens.filter((l) => l.a.genre === 'gisement'); console.log('ressources brutes :', Math.round(100 * brut.filter((l) => l.d <= SAUT).reduce((s, l) => s + l.q, 0) / brut.reduce((s, l) => s + l.q, 0)) + ' % du debit a moins de', SAUT, 'm de son gisement');
}
// --- sites apparus : modules a moins de 100 m de proche en proche
const par = mods.map((_, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
{
  const G = 10000, grille = new Map(), key = (x, y) => Math.floor(x / G) + ',' + Math.floor(y / G);
  mods.forEach((m, i) => { const k = key(m.x, m.y); if (!grille.has(k)) grille.set(k, []); grille.get(k).push(i); });
  mods.forEach((m, i) => { const gx = Math.floor(m.x / G), gy = Math.floor(m.y / G); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of grille.get((gx + a) + ',' + (gy + b)) || []) if (j > i && Math.hypot(mods[j].x - m.x, mods[j].y - m.y) <= G) par[find(i)] = find(j); });
}
const amasM = new Map(); mods.forEach((m, i) => { const r = find(i); if (!amasM.has(r)) amasM.set(r, []); amasM.get(r).push(m); m.amas = r; });
const amas = [...amasM.values()].map((L) => ({ L, x: L.reduce((s, m) => s + m.x, 0) / L.length, y: L.reduce((s, m) => s + m.y, 0) / L.length, machines: L.reduce((s, m) => s + (m.t.machines || 6), 0) })).sort((a, b) => b.machines - a.machines);
console.log('sites apparus (modules a moins de 100 m de proche en proche) :', amas.length, '| les plus gros :', amas.slice(0, 8).map((a) => card(a) + ' ' + a.L.length + ' modules / ' + a.machines + ' machines').join(' ; '));
{
  // COUT D'UN CONVOYEUR selon l'utilisateur (24/11/2026 : « pour moi le cout d'un belt c'est (le gap a l'optimum) *
  // distance ») : ce qui manque pour qu'il soit plein, fois sa longueur. Un Mk6 plein (1 200 /min) ne coute rien, un Mk6 a
  // 12 /min coute 99 % de sa longueur. Compte ici en « km de convoyeur vide » = somme (lignes - debit / capacite) x km ;
  // tuyaux Mk2 (600 m3/min) de meme. Deux regroupements : une ligne par echange ; puis lignes mixtes entre deux sites (tout
  // ce qui va d'un site a un autre voyage ensemble, trie a l'arrivee ; un gisement compte avec le site a moins de 100 m,
  // sinon seul ; un fluide ne se melange pas).
  const vide = (q, cap, d) => (Math.ceil(q / cap - 1e-9) - q / cap) * d / 1000;
  const cap = (l) => (FLUIDES.has(l.i) ? MK2 : MK6);
  const seul = (f) => liens.filter(f).reduce((s, l) => s + vide(l.q, cap(l), l.d), 0);
  console.log('GAP A L\'OPTIMUM x DISTANCE, une ligne par echange :', fr(seul(() => true)), 'km de convoyeur vide (' + fr(seul((l) => l.d <= SAUT)), 'en un saut,', fr(seul((l) => l.d > SAUT)), 'au-dela)');
  const siteDe = (n) => (n.genre === 'module' ? 'm' + n.amas : (() => { let b = null, bd = 100; for (const a of amas) { const d = dm(a, n); if (d <= bd) { bd = d; b = a; } } return b ? 'm' + b.L[0].amas : 'f' + n.k; })());
  const cache = new Map(), sd = (n) => { if (!cache.has(n.k)) cache.set(n.k, siteDe(n)); return cache.get(n.k); };
  const G = new Map(); let interne = 0;
  for (const l of liens) {
    const a = sd(l.a), b = sd(l.b); if (a === b) { interne += vide(l.q, cap(l), l.d); continue; }
    const k = a + '>' + b + '|' + (FLUIDES.has(l.i) ? l.i : 's'); let e = G.get(k); if (!e) G.set(k, (e = { q: 0, qd: 0, cap: cap(l), n: 0 })); e.q += l.q; e.qd += l.q * l.d; e.n++;
  }
  let v = 0, vl = 0, km = 0, lignes = 0, vc = 0;
  for (const e of G.values()) { const d = e.qd / e.q, x = vide(e.q, e.cap, d), nb = Math.ceil(e.q / e.cap - 1e-9); v += x; km += nb * d / 1000; lignes += nb; if (d > SAUT) vl += x; else vc += x; }
  console.log('GAP A L\'OPTIMUM x DISTANCE, lignes mixtes entre deux sites :', fr(v + interne), 'km de convoyeur vide (' + fr(vc + interne), 'en un saut dont', fr(interne), 'a l\'interieur des sites,', fr(vl), 'au-dela) |', G.size, 'liaisons de site a site,', lignes, 'lignes,', fr(km), 'km de lignes, remplies a', Math.round(100 * (1 - v / Math.max(1e-9, km))) + ' %');
  // RESEAU DE TRONCS : les echanges de plus d'un saut entre sites differents partagent des lignes le long de tracés communs
  // (troncs.js) ; les echanges d'un saut restent des lignes mixtes de site a site.
  const centre = new Map(amas.map((a) => ['m' + a.L[0].amas, a])), pos = (n) => { const id = sd(n), c = centre.get(id) || n; return { id, x: c.x, y: c.y }; };
  const longs = liens.filter((l) => l.d > SAUT && sd(l.a) !== sd(l.b)).map((l) => ({ a: pos(l.a), b: pos(l.b), i: l.i, q: l.q, fluide: FLUIDES.has(l.i) }));
  let kmLoc = 0, videLoc = 0; for (const e of G.values()) { const d = e.qd / e.q; if (d > SAUT) continue; const nb = Math.ceil(e.q / e.cap - 1e-9); kmLoc += nb * d / 1000; videLoc += vide(e.q, e.cap, d); }
  const t1 = Date.now(); TR = require('./troncs').troncs(longs, { voisins: arg('voisins', 6), passes: arg('passes', 6) });
  console.log('RESEAU DE TRONCS (echanges de plus d\'un saut : ' + TR.echanges + ', ' + fr(TR.debit) + ' /min, ' + TR.noeuds + ' sites) :', fr(TR.km), 'km de lignes (Mk6 mixtes', fr(TR.mk6), 'km, tuyaux Mk2', fr(TR.mk2), 'km) = utile', fr(TR.utile), '+ vide', fr(TR.vide), '| remplies a', Math.round(100 * TR.utile / Math.max(1e-9, TR.km)) + ' % |', TR.troncons, 'troncons, jusqu\'a', TR.maxLignes, 'lignes sur un troncon | detour moyen x' + TR.detour.toFixed(2), '| sans regroupement (plus court chemin) :', fr(TR.depart.km), 'km |', Math.round((Date.now() - t1) / 1000) + ' s');
  console.log('   tri a l\'arrivee des troncs :', TR.sitesTries, 'sites,', TR.objetsATrier, 'objets a trier');
  console.log('TOTAL DES LIGNES ENTRE SITES :', fr(TR.km + kmLoc), 'km (troncs', fr(TR.km), '+ lignes d\'un saut', fr(kmLoc) + ') = utile', fr(TR.utile + kmLoc - videLoc), '+ vide', fr(TR.vide + videLoc), '| a l\'interieur des sites, en plus :', fr(interne), 'km vides');
}
for (const t of types.filter((x) => haut.get(x) === 0)) { const L = mods.filter((m) => m.t === t), s = new Map(); for (const m of L) s.set(m.amas, (s.get(m.amas) || 0) + 1); console.log('  ', t.nom.replace(/ \(.*/, '').padEnd(34), L.length, 'modules dans', s.size, 'site(s) :', [...s.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([r, n]) => card(amas.find((a) => a.L[0].amas === r)) + ' x' + n).join(', ')); }

// --- fichiers : tous les modules en « partiels », exemplaires de la reference eteints (comme haut-bas.js --affectation)
const ent = D.exemplaires.map((e) => ({ k: 'ex', x: e.x, y: e.y, actif: false }));
fs.writeFileSync(FICHIER, JSON.stringify({ date: new Date().toISOString(), methode: 'proche', egal: EGAL, median: MEDIAN, entites: ent, partiels: mods.map((m) => ({ type: m.cle, x: Math.round(m.x), y: Math.round(m.y), debit: m.debit })) }));
fs.writeFileSync(S + 'proche-' + NOM + '.json', JSON.stringify({ plan: NOM, date: new Date().toISOString(), parametres: { EGAL, SAUT, NOTE, BARY, TOURS, MEDIAN, DEPART, CRIT }, mesure: M, tour: best.tour, sites: amas.slice(0, 60).map((a) => ({ x: a.x, y: a.y, modules: a.L.length, machines: a.machines })) }));

// --- carte
const meta = require(ROOT + 'data/viewer-assets/landscape/landscape_layout.json');
const TPX = 32, TILE = 12700, OFF = 50800;
const minX = Math.min(...meta.map((m) => m.worldMinX)), minY = Math.min(...meta.map((m) => m.worldMinY)), maxX = Math.max(...meta.map((m) => m.worldMaxX)), maxY = Math.max(...meta.map((m) => m.worldMaxY));
const W = Math.round((maxX - minX) / TILE) * TPX, H = Math.round((maxY - minY) / TILE) * TPX, SC = TILE / TPX, X0 = minX - OFF, Y0 = minY - OFF;
const px = (x) => ((x - X0) / SC).toFixed(1), py = (y) => ((y - Y0) / SC).toFixed(1);
const FOND = fs.existsSync(OUT + 'carte-fond-mixte.jpg') ? 'carte-fond-mixte.jpg' : 'carte-fond.jpg';
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const NIV = ['#888', '#7fdc78', '#74a9ff', '#f2c14e', '#ff9f5a', '#ff6b6b', '#e86fb8', '#c58bff', '#ffffff'];
const svgL = liens.filter((l) => !TR || l.d <= SAUT).map((l) => `<line x1="${px(l.a.x)}" y1="${py(l.a.y)}" x2="${px(l.b.x)}" y2="${py(l.b.y)}" class="${l.d <= SAUT ? 'c' : 'l'}" stroke-width="${Math.max(0.5, Math.sqrt(l.q) / 12).toFixed(1)}"><title>${esc(l.i)} ${fr(l.q, 1)} /min, ${fr(l.d)} m\n${esc(l.a.nom)} → ${esc(l.b.nom)}</title></line>`);
const svgT = TR ? TR.segments.map((g) => `<line x1="${px(g.a.x)}" y1="${py(g.a.y)}" x2="${px(g.b.x)}" y2="${py(g.b.y)}" stroke="#ffb347" stroke-width="${(1.5 + 1.6 * (g.mk6 + g.mk2)).toFixed(1)}" opacity="0.9" stroke-linecap="round"><title>tronc : ${g.mk6} Mk6 (${fr(g.q6)} /min), ${g.mk2} Mk2 (${fr(g.q2)} m3/min), ${fr(g.len)} m</title></line>`) : [];
const svgG = N.filter((n) => n.genre === 'gisement').map((n) => `<circle cx="${px(n.x)}" cy="${py(n.y)}" r="3.5" fill="#222" stroke="#bbb" stroke-width="1"><title>gisement ${esc(n.nom)} ${fr(n.off[n.nom])} /min — ${card(n)}</title></circle>`);
const svgM = mods.map((m) => `<circle cx="${px(m.x)}" cy="${py(m.y)}" r="5" fill="${NIV[Math.min(niveau(m.t), NIV.length - 1)]}" stroke="#111" stroke-width="1"><title>${esc(m.nom)} (niveau ${niveau(m.t)}) ${fr(m.p, 1)} /min — ${card(m)}</title></circle>`);
fs.writeFileSync(OUT + 'proche-' + NOM + '.html', `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Proche en proche ${esc(NOM)}</title><style>
html,body{margin:0;height:100%;background:#14161a;color:#e6e6e6;font-family:system-ui,Segoe UI,sans-serif}#carte{width:100%;height:100%;display:block;cursor:grab}
line.c{stroke:#9fd0ff;opacity:.35}line.l{stroke:#ff4d4d;opacity:.75}
#leg{position:fixed;top:10px;left:10px;background:#14161ae6;padding:10px 14px;border-radius:8px;font-size:13px;max-width:440px;line-height:1.45}#leg b{font-size:14px}#leg span.p{display:inline-block;width:11px;height:11px;border-radius:50%;margin:0 4px 0 8px}
</style></head><body><div id="leg"><b>De proche en proche : chaque module au barycentre de ses échanges</b><br>Plan ${esc(NOM)} · poids d'un échange = débit + ${EGAL} · ${mods.length} modules, ${amas.length} sites apparus<br>
Traits bleus : échanges en un saut de ${SAUT} m (${Math.round(100 * M.nCourt / M.n)} % des échanges, ${Math.round(100 * M.qCourt / M.q)} % du débit). <span style="color:#ffb347">Traits orange</span> : troncs des échanges plus longs (${M.longs} échanges, ${fr(M.q - M.qCourt)} /min)${TR ? ' : ' + fr(TR.km) + ' km de lignes, remplies à ' + Math.round(100 * TR.utile / Math.max(1e-9, TR.km)) + ' %' : ''} ; épaisseur = nombre de lignes.<br>
Modules par niveau :${[1, 2, 3, 4, 5, 6, 7].map((n) => `<span class="p" style="background:${NIV[n]}"></span>${n}`).join('')} · points noirs : gisements<br><small>Molette : zoom · glisser : déplacer · survol : détail</small></div>
<svg id="carte" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><image href="${FOND}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" opacity="0.7"/>
<g>${svgL.join('')}</g><g>${svgT.join('')}</g><g>${svgG.join('')}</g><g>${svgM.join('')}</g></svg>
<script>
const svg=document.getElementById('carte');let vb=[0,0,${W},${H}];const set=()=>svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));
svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect(),k=e.deltaY>0?1.2:1/1.2,mx=vb[0]+(e.clientX-r.left)/r.width*vb[2],my=vb[1]+(e.clientY-r.top)/r.height*vb[3];vb=[mx-(mx-vb[0])*k,my-(my-vb[1])*k,vb[2]*k,vb[3]*k];set();},{passive:false});
let d=null;svg.addEventListener('mousedown',e=>{d=[e.clientX,e.clientY,vb[0],vb[1]];});window.addEventListener('mouseup',()=>{d=null;});
window.addEventListener('mousemove',e=>{if(!d)return;const r=svg.getBoundingClientRect();vb[0]=d[2]-(e.clientX-d[0])/r.width*vb[2];vb[1]=d[3]-(e.clientY-d[1])/r.height*vb[3];set();});
</script></body></html>`);
console.log('ecrit une-passe-sol-' + NOM + '.json, proche-' + NOM + '.json | carte : http://127.0.0.1:8770/proche-' + NOM + '.html');
