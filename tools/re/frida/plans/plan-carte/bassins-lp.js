// Placement par bassins, toutes les etapes decidees ensemble (utilisateur, 23/11/2026 : « j'ai l'impression qu'on aurait moyen
// de faire mieux si le ferroviaire pouvait etre pris en compte des la passe 1 », « c'est adapte au solveur lineaire ? »,
// « y'a 2 variables a prendre en compte la position et le nombre de modules », « la premiere passe doit prendre en compte
// non pas les modules les plus elabores, mais les modules avec les extrants sans debouches -> sink », « la tolerance
// d'eloignement des gisements doit peut-etre etre adaptative en fonction du niveau d'elaboration »).
// Autre approche que une-passe-lp.js (« c'est vraiment une autre approche ») : aucun fichier existant n'est modifie.
//
// Pourquoi : le plan paie des liaisons, pas du transport (up-ns1c-cj : 88 wagons de solides pour 15 wagons pleins, une gare
// par wagon). Et il consomme 85 a 100 % de chaque ressource de la carte : un placement etape par etape (haut-bas.js, essai
// hb1 : 127 wagons au juge contre 105) laisse aux dernieres etapes les restes, ou qu'ils soient. Ici tout est decide a la fois.
//
// Modele :
//   - bassins : disques de --bassin m (700) couvrant tous les gisements et les sites fixes (choix glouton sur la grille de
//     350 m) ; un gisement appartient au bassin le plus proche ; dans un bassin tout s'echange par convoyeur ;
//   - reseau en etoile : quelques bassins sont des sites d'assemblage (« hubs ») ; chaque autre bassin n'echange par train
//     qu'avec son hub (le plus proche), les hubs echangent entre eux. C'est la hierarchie que donne la tolerance par niveau :
//     les premieres transformations restent au gisement, l'elabore se regroupe. Les hubs sont choisis un par un (celui qui
//     fait le plus baisser le cout), jusqu'a --hubs au plus ; puis chaque bassin essaie de changer de hub ;
//   - variables : production de chaque type de module dans chaque bassin (donc position ET nombre de modules : le nombre
//     est la production / debit du module, arrondie au-dessus, le dernier a charge partielle), flux de chaque objet sur
//     chaque liaison permise ; pas de correspondance : ce qui quitte un bassin y a ete produit (comme le juge) ;
//   - seule demande imposee : la production nette du plan de reference (ce qui part au sink et aux centrales), calculee comme
//     le juge (lignes net_) ; les recettes sont celles des types de l'optimiseur ;
//   - un wagon entre deux bassins coute --lien (3,5 M : une gare + un wagon), par (origine, destination, solides | un fluide),
//     au plafond du quai. Le programme lineaire paie les wagons au prorata ; --tours tours d'ajustement des prix (prix du
//     wagon = --lien x wagons entiers / wagons utilises, plafonne a --plafond fois) ferment ensuite les liaisons presque
//     vides ; meme chose pour le prix d'un module (--prix-module) ;
//   - tolerance par niveau (--tolerance m, defaut 0 = sans) : une ressource brute ne voyage vers un module de niveau n que
//     depuis un bassin a moins de n x tolerance. En regle stricte elle bute sur le carburant pour fusees (niveau 1, cinq
//     ressources jamais reunies dans un meme bassin) ;
//   - radioactif (sansTrain) : convoyeur seul entre bassins a moins de --ru, au cout x --uranium (comme le juge).
// HARDCODE (estimations) : --lien 3,5 M (gare 3 M + wagon 0,5 M du juge, une gare par wagon d'apres les tournees) ;
// --prix-module 0,3 M (celui de une-passe-lp.js, pas un cout mesure) ; --plafond 25.
//   node bassins-lp.js [--nom bl1] [--donnees une-passe-ns-fer.json] [--hubs 6] [--tours 25] [--tolerance 0]
// Ecrit bassins-<nom>.lp (dernier modele) et bassins-<nom>.json (bassins, hubs, modules par bassin, wagons). Les mailles des
// modules sont ensuite posees par haut-bas.js --affectation bassins-<nom>.json, qui ecrit une-passe-sol-<nom>.json pour le juge.
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = arg('nom', 'bl1');
const RB = arg('bassin', 700), RU = arg('ru', 4500), CU = arg('uranium', 0.1), BELT = arg('belt', 0.5), TRAIN = arg('train', 0.05);
const LIEN = arg('lien', 3.5e6), PM = arg('prix-module', 0.3e6), PLAFOND = arg('plafond', 25), MMAX = arg('plafond-module', 10);
// --voisins m (utilisateur, 23/11/2026, « go » pour bl2 ; « on est d'accord que tu forces rien, les contraintes amenent
// naturellement le solveur a positionner le carburant au sud-est ») : en plus de l'etoile, deux bassins a moins de m metres
// PEUVENT s'echanger par train ; c'est une permission, pas une regle. Sans elle un module qui puise dans deux bassins ne peut
// aller qu'au hub : bl1 y mettait le carburant pour fusees (petrole, soufre, azote, charbon), alors que ces quatre ressources
// couvrent 98 % de son besoin a moins de 1,5 km de S193 E123. Un wagon entre voisins part au prix de --depart-voisins fois
// --lien (il doit meriter son wagon). Les hubs sont cherches avec les voisins permis : les --finalistes meilleurs candidats
// (classes sur le cout du programme) font chacun leur ajustement des prix, le meilleur cout vrai l'emporte.
const VOIS = arg('voisins', 0), DV = arg('depart-voisins', 2), PATIENCE = arg('patience', 8), FINALISTES = arg('finalistes', 3);
// --etoile-dabord 1 (essai bl2 du 23/11/2026 : cherche de zero avec les voisins permis, le programme ouvrait des liaisons
// presque vides et finissait a 105 wagons contre 81 pour l'etoile seule, alors que la solution de l'etoile reste permise) :
// l'etoile est d'abord resolue seule, puis les voisins sont permis et l'ajustement des prix repart de sa solution et de ses
// prix ; le resultat ne peut pas etre pire que l'etoile. --hubs-de <nom> : reprend les hubs de bassins-<nom>.json.
const ETOILE_DABORD = arg('etoile-dabord', 0), HUBS_DE = arg('hubs-de', '');
let voisinsActifs = VOIS > 0 && !ETOILE_DABORD;
const TOLN = arg('tolerance', 0), KMAX = arg('hubs', 6), TOURS = arg('tours', 25), MANQ = arg('manque', 1e8), TOL = arg('arrondi', 0.005), GARDES = arg('candidats', 14);
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe-ns-fer.json'), 'utf8'));
const P = 35000, M = (v) => (v / 1e6).toFixed(1) + ' M', E = (v) => Math.round(v).toLocaleString('fr');
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const dm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const QCAP = D.quais, FLUIDE = new Set(D.fluides), SANS = new Set(D.sansTrain);
const sorte = (i) => (FLUIDE.has(i) ? 'f' + i : 's');

// --- types utilises, objets, production nette imposee (comme juge.js : lignes net_)
const TY = Object.keys(D.types).filter((k) => D.exemplaires.some((e) => e.type === k)).map((cle, ti) => ({ ti, cle, t: D.types[cle] }));
const sorties = (t) => [[t.sortie, 1], ...Object.entries(t.coproduits || {})];
const PRODUITS = new Set(); for (const { t } of TY) for (const [i] of sorties(t)) PRODUITS.add(i);
const NET = {}, FR = {};
{
  const off = {}, dem = {}, plus = (o, i, q) => { o[i] = (o[i] || 0) + q; };
  for (const g of D.gisements) plus(off, g.res, g.q);
  for (const f of D.fixes) { for (const [i, q] of Object.entries(f.offres || {})) plus(off, i, q); for (const [i, q] of Object.entries(f.demandes || {})) plus(dem, i, q); }
  const ref = D.exemplaires.filter((e) => !e.facultatif || e.actif0);
  for (const e of ref) { const t = D.types[e.type]; for (const [i, c] of sorties(t)) { plus(off, i, c * e.debit); plus(NET, i, c * e.debit); } for (const [i, q] of Object.entries(t.par)) plus(dem, i, q * e.debit); }
  for (const i of Object.keys(dem)) { const o = off[i] || 0; if (o >= dem[i]) continue; const r = o / dem[i]; if (1 - r > TOL) { console.error('deficit du plan de reference :', i); process.exit(1); } FR[i] = r * (1 - 1e-6); }
  for (const e of ref) for (const [i, q] of Object.entries(D.types[e.type].par)) if (NET[i] != null) NET[i] -= q * e.debit * (FR[i] || 1);
}
const fr = (i) => FR[i] || 1;
const OBJ = [...new Set([...D.gisements.filter((g) => g.q > 0).map((g) => g.res), ...D.fixes.flatMap((f) => [...Object.keys(f.offres || {}), ...Object.keys(f.demandes || {})]), ...PRODUITS, ...TY.flatMap(({ t }) => Object.keys(t.par))])];
const oi = Object.fromEntries(OBJ.map((i, k) => [i, k]));
// niveau d'elaboration : objet = le plus bas de ses producteurs ; type = 1 + son intrant le plus elabore
const nivObj = {};
for (let tour = 0, ch = true; ch && tour < 100; tour++) { ch = false; for (const { t } of TY) { const v = 1 + Math.max(0, ...Object.keys(t.par).map((k) => (PRODUITS.has(k) ? (nivObj[k] ?? Infinity) : 0))); for (const [s] of sorties(t)) if (v < (nivObj[s] ?? Infinity)) { nivObj[s] = v; ch = true; } } }
for (const x of TY) x.niveau = 1 + Math.max(0, ...Object.keys(x.t.par).map((k) => (PRODUITS.has(k) ? nivObj[k] : 0)));
const nivDe = {}; // brut -> niveaux des types qui le consomment directement
for (const { t, niveau } of TY) for (const k of Object.keys(t.par)) if (!PRODUITS.has(k)) (nivDe[k] = nivDe[k] || new Set()).add(niveau);

// --- bassins : couverture gloutonne des gisements et des sites fixes
const pts = [...D.gisements.filter((g) => g.q > 0).map((g) => ({ x: g.x, y: g.y, res: g.res, q: g.q })), ...D.fixes.map((f) => ({ x: f.x, y: f.y, site: f }))];
let B = [];
{
  const cand = new Map(), r = Math.ceil(RB * 100 / P);
  for (const g of pts) { const i0 = Math.floor(g.x / P), j0 = Math.floor(g.y / P); for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) { const c = { x: (i + 0.5) * P, y: (j + 0.5) * P }; if (dm(c, g) <= RB) cand.set(i + ',' + j, c); } }
  const C = [...cand.values()], couvert = new Set();
  for (const c of C) c.pts = pts.map((g, k) => (dm(c, g) <= RB ? k : -1)).filter((k) => k >= 0);
  while (couvert.size < pts.length) {
    let best = null, bn = 0;
    for (const c of C) { let k = 0, d = 0; for (const id of c.pts) if (!couvert.has(id)) { k++; d += dm(c, pts[id]); } const v = k - d / 1e6; if (v > bn) { bn = v; best = c; } }
    for (const id of best.pts) couvert.add(id);
    B.push({ x: best.x, y: best.y });
  }
  // chaque point au bassin le plus proche ; les bassins restes vides disparaissent
  for (let tour = 0; tour < 5; tour++) {
    for (const b of B) b.n = 0;
    for (const g of pts) { let k = 0; for (let j = 1; j < B.length; j++) if (dm(B[j], g) < dm(B[k], g)) k = j; g.b = k; B[k].n++; }
    if (B.every((b) => b.n > 0)) break;
    B = B.filter((b) => b.n > 0);
  }
}
const NB = B.length;
B.forEach((b, k) => { b.k = k; b.offre = {}; b.dem = {}; b.off = {}; });
for (const g of pts) {
  const b = B[g.b];
  if (g.res) b.offre[g.res] = (b.offre[g.res] || 0) + g.q;
  if (g.site) { for (const [i, q] of Object.entries(g.site.demandes || {})) b.dem[i] = (b.dem[i] || 0) + q; for (const [i, q] of Object.entries(g.site.offres || {})) b.off[i] = (b.off[i] || 0) + q; }
}
const DIST = B.map((a) => B.map((b) => dm(a, b)));
console.log('bassins :', NB, '(disques de', RB, 'm) | ressources differentes par bassin : mediane', B.map((b) => Object.keys(b.offre).length).sort((x, y) => x - y)[NB >> 1], '| types de module', TY.length, '| objets', OBJ.length);
console.log('sink et centrales (production nette imposee, les 12 plus gros) :', Object.entries(NET).filter(([, q]) => q > 1e-6).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([i, q]) => i + ' ' + (+q.toFixed(1))).join(', '));

// --- programme lineaire pour un reseau donne (hubs, hub de chaque bassin), des prix de wagon et de module donnes
const LP = S + 'bassins-' + NOM + '.lp', SOL = S + 'bassins-' + NOM + '-sol.json';
let nLp = 0;
function resoudre(hubs, hubDe, prix, mult) {
  const voisins = voisinsActifs;
  const rows = new Map(), cost = new Map(), liens = new Map(), sens = new Map(), rhs = new Map();
  const add = (r, k, v) => { let L = rows.get(r); if (!L) rows.set(r, (L = [])); L.push((k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(8)) + ' ' + v); };
  const ligne = (r, s, v) => { sens.set(r, s); rhs.set(r, v); if (!rows.has(r)) rows.set(r, []); };
  const estHub = new Set(hubs);
  const etoile = (a, b) => (estHub.has(a) && estHub.has(b)) || hubDe[a] === b || hubDe[b] === a;
  const permis = (a, b) => etoile(a, b) || (voisins && DIST[a][b] <= VOIS);
  for (let b = 0; b < NB; b++) for (const i of OBJ) {
    ligne('eq_' + oi[i] + '_' + b, '>=', (B[b].dem[i] || 0) - (B[b].off[i] || 0) - (B[b].offre[i] || 0));
    add('eq_' + oi[i] + '_' + b, 1, 'm_' + oi[i] + '_' + b); cost.set('m_' + oi[i] + '_' + b, MANQ);
    ligne('so_' + oi[i] + '_' + b, '<=', (B[b].off[i] || 0) + (B[b].offre[i] || 0)); // pas de correspondance
  }
  for (const { ti, t, niveau } of TY) for (let b = 0; b < NB; b++) {
    const v = 'p_' + ti + '_' + b; cost.set(v, PM * (mult ? mult[ti][b] : 1) / t.module);
    for (const [i, c] of sorties(t)) { add('eq_' + oi[i] + '_' + b, c, v); add('so_' + oi[i] + '_' + b, -c, v); if (NET[i] > 1e-6) add('net_' + oi[i], c, v); }
    for (const [i, a] of Object.entries(t.par)) {
      add('eq_' + oi[i] + '_' + b, -a * fr(i), v); if (NET[i] > 1e-6) add('net_' + oi[i], -a * fr(i), v);
      if (TOLN > 0 && !PRODUITS.has(i) && !SANS.has(i)) add('niv_' + oi[i] + '_' + niveau + '_' + b, -a * fr(i), v);
    }
  }
  for (const [i, q] of Object.entries(NET)) if (q > 1e-6) ligne('net_' + oi[i], '>=', Math.max(0, q * (1 - 1e-6) - 1e-3));
  const flux = (v, i, a, b) => { add('eq_' + oi[i] + '_' + a, -1, v); add('eq_' + oi[i] + '_' + b, 1, v); add('so_' + oi[i] + '_' + a, 1, v); };
  const surLien = (a, b, i, v) => { const k = a + '_' + b + '_' + sorte(i); let L = liens.get(k); if (!L) liens.set(k, (L = { k, a, b, sorte: sorte(i), vars: [], voisin: !etoile(a, b) })); const cap = QCAP[i] || 1600; L.vars.push({ v, cap }); cost.set(v, ((prix && prix.get(k)) || (L.voisin ? LIEN * DV : LIEN)) / cap + TRAIN * DIST[a][b]); };
  for (let a = 0; a < NB; a++) for (let b = 0; b < NB; b++) {
    if (a === b) continue;
    const d = DIST[a][b], ok = permis(a, b);
    for (const i of OBJ) {
      if (SANS.has(i)) { if (d <= RU - RB) { const v = 'z_' + oi[i] + '_' + a + '_' + b; cost.set(v, BELT * CU * d); flux(v, i, a, b); } continue; }
      if (!ok) continue;
      if (TOLN > 0 && !PRODUITS.has(i)) { for (const n of nivDe[i] || []) if (d <= n * TOLN) { const v = 'r_' + oi[i] + '_' + n + '_' + a + '_' + b; flux(v, i, a, b); add('niv_' + oi[i] + '_' + n + '_' + b, 1, v); surLien(a, b, i, v); } } else { const v = 'y_' + oi[i] + '_' + a + '_' + b; flux(v, i, a, b); surLien(a, b, i, v); }
    }
  }
  for (const r of rows.keys()) if (r.startsWith('niv_')) ligne(r, '<=', 0);
  const out = ['Minimize', ' obj:' + [...cost.entries()].map(([v, c]) => ' + ' + (+c.toFixed(6)) + ' ' + v).join(''), 'Subject To'];
  for (const [r, L] of rows) if (L.length && sens.has(r)) out.push(' ' + r + ':' + L.join('') + ' ' + sens.get(r) + ' ' + rhs.get(r).toFixed(6));
  out.push('End'); fs.writeFileSync(LP, out.join('\n'));
  const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', LP, SOL, '120', '0'], { encoding: 'utf8' }); nLp++;
  if (run.status !== 0) { console.error(run.stdout, run.stderr); process.exit(1); }
  const sol = JSON.parse(fs.readFileSync(SOL, 'utf8').replace(/\b-?Infinity\b|\bNaN\b/g, 'null'));
  if (!/Optimal/i.test(sol.status)) return null;
  // bilan vrai : wagons et modules entiers
  const cols = sol.columns; let wag = 0, tr = 0, km = 0, belt = 0, nmod = 0, mq = 0, frac = 0; const W = [];
  for (const L of liens.values()) {
    let F = 0, q = 0; for (const x of L.vars) { const v = cols[x.v] || 0; if (v > 1e-7) { F += v / x.cap; q += v; } }
    L.F = F; if (F <= 1e-7) continue;
    const n = Math.ceil(F - 1e-6); wag += n; frac += F; tr += q; km += TRAIN * q * DIST[L.a][L.b]; W.push({ a: L.a, b: L.b, sorte: L.sorte, f: F, n, q, voisin: L.voisin });
  }
  for (const [v, x] of Object.entries(cols)) { if (v[0] === 'z') { const [, , a, b] = v.split('_'); belt += BELT * CU * DIST[+a][+b] * x; } else if (v[0] === 'm') mq += x; }
  for (const { ti, t } of TY) for (let b = 0; b < NB; b++) { const p = cols['p_' + ti + '_' + b] || 0; if (p > 1e-7) nmod += Math.ceil(p / t.module - 1e-6); }
  return { cols, liens, cout: wag * LIEN + km + belt + nmod * PM + mq * MANQ, wag, frac, tr, km, belt, nmod, mq, W, paires: new Set(W.map((w) => Math.min(w.a, w.b) + '-' + Math.max(w.a, w.b))).size, modele: sol.objective };
}
const hubLePlusProche = (hubs) => B.map((b, k) => (hubs.includes(k) ? -1 : hubs.reduce((m, h) => (DIST[k][h] < DIST[k][m] ? h : m), hubs[0])));
const resume = (b) => M(b.cout) + ' | wagons ' + b.wag + ' (' + Math.round(100 * b.frac / Math.max(1, b.wag)) + ' % remplis) | paires ' + b.paires + ' | modules ' + b.nmod + (b.mq > 1e-3 ? ' | MANQUE ' + b.mq.toFixed(1) : '');

// --- ajustement des prix sur un reseau : ferme les liaisons presque vides, regroupe les modules ; rend le meilleur cout vrai
function ajuster(H, hd, depart, trace, etat) {
  const prix = (etat && etat.prix) || new Map(), mult = (etat && etat.mult) || TY.map(() => new Array(NB).fill(1)); let cur = depart, meilleur = depart, sansGain = 0;
  if (etat) { etat.prix = prix; etat.mult = mult; }
  for (let tour = 1; tour <= TOURS && sansGain < PATIENCE; tour++) {
    for (const X of cur.liens.values()) if (X.F > 1e-7) prix.set(X.k, Math.min(LIEN * Math.ceil(X.F - 1e-6) / X.F, LIEN * PLAFOND)); else if (!prix.has(X.k)) prix.set(X.k, X.voisin ? LIEN * DV : LIEN);
    for (const { ti, t } of TY) for (let bb = 0; bb < NB; bb++) { const p = cur.cols['p_' + ti + '_' + bb] || 0; if (p > 1e-7) { const x = p / t.module; mult[ti][bb] = Math.min(Math.ceil(x - 1e-6) / x, MMAX); } }
    cur = resoudre(H, hd, prix, mult); if (!cur) break;
    if (cur.cout < meilleur.cout - 1) { meilleur = cur; sansGain = 0; if (trace) console.log('  prix, tour', tour, ':', resume(cur)); } else sansGain++;
  }
  return meilleur;
}
// --- choix des hubs, un par un. Sans voisins, un candidat se juge sur son cout vrai (wagons entiers). Avec voisins, le
// programme a prix lineaires ouvre des liaisons presque vides : les candidats sont classes sur le cout du programme, puis
// les --finalistes meilleurs font leur ajustement des prix et se jugent sur le cout vrai.
const t0 = Date.now(), temps = () => Math.round((Date.now() - t0) / 1000) + ' s';
const cle = (x) => (voisinsActifs ? x.modele : x.cout);
let hubs = [], best = null, cands = B.map((x) => x.k);
if (HUBS_DE) {
  const A = JSON.parse(fs.readFileSync(S + 'bassins-' + HUBS_DE + '.json', 'utf8'));
  if (A.bassins.length !== NB || A.bassins.some((x, k) => x.x !== B[k].x || x.y !== B[k].y)) { console.error('hubs-de : les bassins de', HUBS_DE, 'ne sont pas les memes'); process.exit(1); }
  hubs = A.hubs; best = { H: hubs, hd: A.hubDe, b: resoudre(hubs, A.hubDe, null, null) };
  console.log('hubs repris de', HUBS_DE, ':', hubs.map((h) => card(B[h])).join(', '), '->', resume(best.b), '|', temps());
}
for (let K = 1; !HUBS_DE && K <= KMAX; K++) {
  const essais = [];
  for (const c of cands) { if (hubs.includes(c)) continue; const H = [...hubs, c], hd = hubLePlusProche(H), r = resoudre(H, hd, null, null); if (r) essais.push({ c, H, hd, b: r }); }
  essais.sort((x, y) => cle(x.b) - cle(y.b));
  if (!essais.length) break;
  if (K === 1) cands = essais.slice(0, GARDES).map((x) => x.c); // les meilleurs seuls restent candidats pour la suite
  let e = essais[0];
  if (voisinsActifs) {
    console.log('hubs', K, ': candidats (cout du programme) :', essais.slice(0, FINALISTES).map((x) => card(B[x.c]) + ' ' + M(x.b.modele)).join(', '), '|', temps());
    for (const x of essais.slice(0, FINALISTES)) { x.b = ajuster(x.H, x.hd, x.b, false); console.log('   ', x.H.map((h) => card(B[h])).join(', '), '->', resume(x.b), '|', temps()); }
    e = essais.slice(0, FINALISTES).sort((x, y) => x.b.cout - y.b.cout)[0];
  }
  console.log('hubs', K, ':', e.H.map((h) => card(B[h])).join(', '), '->', resume(e.b), '|', temps());
  if (best && e.b.cout >= best.b.cout) break;
  best = e; hubs = e.H;
}
// chaque bassin essaie un autre hub que le plus proche (sans voisins seulement : avec eux, un bassin a deja d'autres voies)
if (hubs.length > 1 && !voisinsActifs && !HUBS_DE) {
  let gains = 0;
  for (let k = 0; k < NB; k++) {
    if (hubs.includes(k)) continue;
    // un seul essai par bassin : le hub suivant par la distance (un essai par hub couterait trop de programmes)
    const h = hubs.filter((x) => x !== best.hd[k]).sort((x, y) => DIST[k][x] - DIST[k][y])[0];
    const hd = best.hd.slice(); hd[k] = h; const r = resoudre(hubs, hd, null, null); if (r && r.cout < best.b.cout - 1) { best = { H: hubs, hd, b: r }; gains++; }
  }
  console.log('changements de hub :', gains, '->', resume(best.b), '|', temps());
}
const etatPrix = {};
if (!voisinsActifs) best = { ...best, b: ajuster(hubs, best.hd, best.b, true, etatPrix) };
if (VOIS > 0 && ETOILE_DABORD) {
  console.log('etoile seule :', resume(best.b), '|', temps(), '-> voisins a moins de', VOIS, 'm permis, l\'ajustement repart de cette solution');
  voisinsActifs = true; const avant = best.b.cout;
  best = { ...best, b: ajuster(hubs, best.hd, best.b, true, etatPrix) };
  console.log(best.b.cout < avant - 1 ? 'les voisins ameliorent : ' + M(avant) + ' -> ' + M(best.b.cout) : 'les voisins n\'ameliorent rien : la solution reste celle de l\'etoile');
}
const b = best.b, cols = b.cols, hd = best.hd;
console.log('\nmeilleur (' + nLp + ' programmes, ' + Math.round((Date.now() - t0) / 1000) + ' s) : cout', M(b.cout), '| wagons', b.wag, '(' + b.W.filter((w) => w.sorte !== 's').reduce((s, w) => s + w.n, 0) + ' de fluide), remplis a', Math.round(100 * b.frac / Math.max(1, b.wag)) + ' % | paires de bassins reliees', b.paires, '|', E(b.tr), 'objets/min en train | modules', b.nmod, '| manque', b.mq.toFixed(1));
console.log('hubs :', hubs.map((h) => card(B[h]) + ' (' + hd.filter((x) => x === h).length + ' bassins)').join(', '));
if (VOIS > 0) { const V = b.W.filter((w) => w.voisin), nv = V.reduce((s, w) => s + w.n, 0); console.log('liaisons entre bassins voisins (moins de ' + VOIS + ' m) :', V.length, 'sur', b.W.length, '|', nv, 'wagons, remplis a', Math.round(100 * V.reduce((s, w) => s + w.f, 0) / Math.max(1, nv)) + ' % :', V.slice().sort((x, y) => y.q - x.q).slice(0, 10).map((w) => card(B[w.a]) + ' > ' + card(B[w.b]) + ' ' + E(w.q)).join(' ; ')); }
// ou le programme a mis le carburant pour fusees (rien ne l'impose)
{ const rf = TY.find((x) => x.t.sortie === 'rf'); if (rf) console.log('carburant pour fusees :', B.map((x, k) => [x, cols['p_' + rf.ti + '_' + k] || 0]).filter((x) => x[1] > 1).sort((x, y) => y[1] - x[1]).map(([x, p]) => card(x) + (hubs.includes(x.k) ? ' (hub)' : '') + ' ' + E(p) + ' /min').join(' ; ')); }
// modules par bassin
const modules = [];
for (const { ti, cle, t, niveau } of TY) for (let bb = 0; bb < NB; bb++) {
  const p = cols['p_' + ti + '_' + bb] || 0; if (!(p > 1e-7)) continue;
  const n = Math.ceil(p / t.module - 1e-6); modules.push({ type: cle, nom: t.nom, niveau, bassin: bb, n, production: p, charge: p / (n * t.module), debit: t.module, machines: t.machines || 6 });
}
for (const bb of B) { bb.modules = 0; bb.machines = 0; }
for (const x of modules) { B[x.bassin].modules += x.n; B[x.bassin].machines += x.n * x.machines; }
console.log('modules :', modules.reduce((s, x) => s + x.n, 0), '(reference : 1 550) | couples (type, bassin)', modules.length, 'dont', modules.filter((x) => x.charge < 0.5).length, 'dont le dernier module tourne a moins de 50 %');
console.log('plus gros bassins :', B.slice().sort((x, y) => y.machines - x.machines).slice(0, 8).map((x) => card(x) + (hubs.includes(x.k) ? ' (hub)' : '') + ' ' + x.modules + ' modules / ' + x.machines + ' machines').join(' ; '));
// niveau des modules : hubs et autres bassins
{
  const nv = (sel) => { const s = {}; for (const x of modules) if (sel(x.bassin)) s[x.niveau] = (s[x.niveau] || 0) + x.n; return Object.keys(s).sort().map((n) => 'niveau ' + n + ' : ' + s[n]).join(', '); };
  console.log('modules par niveau, dans les hubs :', nv((k) => hubs.includes(k))); console.log('modules par niveau, dans les autres bassins :', nv((k) => !hubs.includes(k)));
}
console.log('wagons par liaison : 1 wagon', b.W.filter((w) => w.n === 1).length, '| 2', b.W.filter((w) => w.n === 2).length, '| 3 et plus', b.W.filter((w) => w.n >= 3).length, '| remplis a moins de 10 % :', b.W.filter((w) => w.f / w.n < 0.1).length, 'sur', b.W.length, 'liaisons');
const flux = {}; for (const [v, x] of Object.entries(cols)) if (v[0] === 'y' || v[0] === 'r') { const i = OBJ[+v.split('_')[1]]; flux[i] = (flux[i] || 0) + x; }
console.log('objets en train (les 12 plus gros) :', Object.entries(flux).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([i, q]) => i + ' ' + E(q)).join(', '));
const manques = Object.entries(cols).filter(([v, x]) => v[0] === 'm' && x > 1e-6).map(([v, x]) => { const [, o, bb] = v.split('_'); return OBJ[+o] + ' ' + x.toFixed(1) + ' en ' + card(B[+bb]); });
if (manques.length) console.log('MANQUES (objet introuvable dans le bassin) :', manques.join(' ; '));
const nRef = {}; for (const e of D.exemplaires) if (!e.facultatif || e.actif0) nRef[e.type] = (nRef[e.type] || 0) + 1;
const nNew = {}; for (const x of modules) nNew[x.type] = (nNew[x.type] || 0) + x.n;
console.log('modules par type (plan / reference), ecarts de plus de 20 % :', TY.filter(({ cle }) => Math.abs((nNew[cle] || 0) - (nRef[cle] || 0)) > 0.2 * (nRef[cle] || 1)).map(({ cle, t }) => t.nom + ' ' + (nNew[cle] || 0) + '/' + (nRef[cle] || 0)).join(', ') || 'aucun');
fs.writeFileSync(S + 'bassins-' + NOM + '.json', JSON.stringify({
  plan: NOM, date: new Date().toISOString(), methode: 'bassins-lp', parametres: { RB, RU, CU, BELT, TRAIN, LIEN, PM, PLAFOND, MMAX, TOLN, KMAX, TOURS, VOIS, DV, PATIENCE, FINALISTES, ETOILE_DABORD, HUBS_DE },
  bilan: { cout: b.cout, wagons: b.wag, paires: b.paires, remplissage: b.frac / Math.max(1, b.wag), train: b.tr, modules: b.nmod, manque: b.mq },
  hubs, hubDe: hd, bassins: B.map((x) => ({ k: x.k, x: x.x, y: x.y, hub: hubs.includes(x.k), offre: x.offre, modules: x.modules, machines: x.machines })), modules, wagons: b.W,
}));
console.log('ecrit bassins-' + NOM + '.json');
