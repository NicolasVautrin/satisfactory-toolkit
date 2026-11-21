// Flux d'un plan note par le juge (juge.js) : part du transport qui reste locale (convoyeurs entre modules d'un meme amas)
// et part qui passe par le train entre zones de gare, globalement, par amas et par objet.
// Utilisateur, 21/11/2026 : « mesurer les flux inter-modules au sein d'un amas et les comparer aux flux inter-gares »
//   node juge-flux.js [nom=plan-actuel] [--seuil 100]
// Lit juge-<nom>-carte.json (ecrit par juge.js). Les debits sont ceux que choisit le juge (programme de transport) : qui
// alimente qui est un choix du solveur, pas une donnee du plan.
// - Rattachement : une source ou un intrant appartient au module, au gisement ou au site fixe de meme position (et de meme
//   nom / ressource) ; les cas non rattaches ou ambigus sont comptes.
// - Amas : modules regroupes de proche en proche (lien simple) a moins de --seuil m de centre a centre ; seuil par defaut
//   tire de l'arbre couvrant minimal des modules (histogramme affiche) ; meme mesure a seuil / 2 et seuil x 2, et avec
//   « amas = zone de gare » (zone dont le module charge ou decharge le plus, sinon la plus proche a moins du rayon).
// - Train : le juge donne des debits par (zone de depart, zone d'arrivee, objet), pas des trajets ; un trajet source ->
//   gare -> train -> gare -> intrant est reparti au prorata des chargements et des dechargements de l'objet dans chaque
//   gare (melange proportionnel). Les totaux par categorie et par amas n'en dependent pas, seuls les decoupages fins
//   (sites fixes par train, train interne a un amas) en dependent.
// - Fluides : objets dont un wagon porte la sorte 'f<objet>'. Debits en objets/min (m3/min pour les fluides), travail en
//   objets x m / min.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : Number(argv[i + 1]); };
const NOM = argv.find((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--'))) || 'plan-actuel';
const SEUIL = opt('seuil', 100);
const F = S + 'juge-' + NOM + '-carte.json';
if (!fs.existsSync(F)) { console.error('introuvable :', F); process.exit(1); }
const C = JSON.parse(fs.readFileSync(F, 'utf8'));
for (const k of ['modules', 'gisements', 'fixes', 'sources', 'intrants', 'directs', 'chargements', 'dechargements', 'trains', 'wagons', 'zones', 'manques']) C[k] = C[k] || [];
const RAYON = C.rayon || 700;

// --- formats (espaces ordinaires, virgule decimale)
const nb = (v, d = 0) => { const s = Math.abs(v).toFixed(d).split('.'); return (v < 0 ? '-' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (s[1] ? ',' + s[1] : ''); };
const pc = (a, b) => (b > 0 ? nb((100 * a) / b, 1) + ' %' : '-');
const Mm = (v) => nb(v / 1e6, 2);
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
function table(tete, lignes, gauche = 1) {
  const L = [tete, ...lignes].map((l) => l.map(String));
  const w = tete.map((_, j) => Math.max(...L.map((l) => (l[j] || '').length)));
  const fmt = (l) => l.map((c, j) => (j < gauche ? c.padEnd(w[j]) : c.padStart(w[j]))).join('  ');
  console.log(fmt(L[0])); console.log(w.map((x) => '-'.repeat(x)).join('  '));
  for (const l of L.slice(1)) console.log(fmt(l));
}
const titre = (t) => console.log('\n== ' + t);
// noms des objets du juge (identifiants de une-passe.json ; noms de haut-modules.js, sans accents pour le terminal)
const OBJ = { Iron: 'minerai de fer', Copper: 'minerai de cuivre', Gold: 'minerai de caterium', Stone: 'calcaire', Coal: 'charbon', SAM: 'SAM', Bauxite: 'bauxite', Sulfur: 'soufre', Oil: 'petrole', Nitrogen: 'azote', RawQuartz: 'quartz brut', Uranium: 'uranium', Water: 'eau', lca: 'lingots de caterium', cqz: 'cristaux de quartz', tuy: 'tuyaux en fer', pla: 'plaques de fer', pou: 'poudre de cuivre', pmo: 'poutres moulees', cab: 'cables', sta: 'stators', rot: 'rotors', lia: 'limiteurs IA', pcb: 'cartes de circuits', pen: 'poutres enrobees', rip: 'plaques renforcees', can: 'canisters', em: 'barres EM', osc: 'oscillateurs', caw: 'cablage automatise', cmo: 'cadres modulaires', pin: 'plaquage intelligent', mot: 'moteurs', ord: 'ordinateurs', rsam: 'SAM reanimee', coke: 'coke de petrole', ptf: 'turbocarburant emballe', fuel: 'carburant', nit: 'acide nitrique', bat: 'batteries', hmf: 'cadres lourds', vfw: 'cadres polyvalents', men: 'moteurs modulaires', cool: 'systemes de refroidissement', tcr: 'cristaux temporels', sup: 'supercalculateurs', acu: 'unites de controle adaptatives', mfg: 'generateurs de champ magnetique', alu: "lingots d'aluminium", ads: "systemes directeurs d'assemblage", rcu: 'unites de controle radio', ffr: 'cadres fusionnes', pn2: 'azote emballe', fic: 'trigons de ficsite', pcc: 'cubes de conversion de pression', tmo: 'moteurs turbo', tpr: 'fusees a propulsion thermique', qua: 'pieces de projet (bloc quantique)', alc: 'toles alclad', ds: 'dissipateurs', rf: 'carburant pour fusees', cc: 'charbon compacte', cao: 'caoutchouc', plas: 'plastique' };

// --- rattachement des sources et intrants (position + nom)
const cle = (p) => p.x + '|' + p.y;
const parPos = (arr) => { const m = new Map(); arr.forEach((e, k) => { const c = cle(e); if (!m.has(c)) m.set(c, []); m.get(c).push(k); }); return m; };
const PM = parPos(C.modules), PG = parPos(C.gisements), PF = parPos(C.fixes);
const ambig = { sources: 0, intrants: 0 }, horsR = { sources: 0, intrants: 0 };
const SRC = C.sources.map((s) => {
  const c = cle(s), cand = s.quoi === 'gisement' ? (PG.get(c) || []).filter((k) => C.gisements[k].res === s.i).map((k) => ({ t: 'G', k })) : (PM.get(c) || []).filter((k) => C.modules[k].nom === s.quoi).map((k) => ({ t: 'M', k }));
  if (cand.length > 1) ambig.sources++; if (!cand.length) horsR.sources++;
  return cand.length === 1 ? cand[0] : null;
});
const INT = C.intrants.map((d) => {
  const c = cle(d), cand = [...(PM.get(c) || []).filter((k) => C.modules[k].nom === d.quoi).map((k) => ({ t: 'M', k })), ...(PF.get(c) || []).filter((k) => C.fixes[k].nom === d.quoi).map((k) => ({ t: 'F', k }))];
  if (cand.length > 1) ambig.intrants++; if (!cand.length) horsR.intrants++;
  return cand.length === 1 ? cand[0] : null;
});
const posPartagees = { mg: C.gisements.filter((g) => PM.has(cle(g))).length, mf: C.fixes.filter((f) => PM.has(cle(f))).length, gf: C.fixes.filter((f) => PG.has(cle(f))).length, mm: [...PM.values()].filter((v) => v.length > 1).length };

// --- fluides et nature des objets (brut = sorti d'un gisement, produit = sorti d'un module)
const FLU = new Set(C.wagons.filter((w) => w.sorte !== 's').map((w) => String(w.sorte).slice(1)));
const BRUT = new Set(C.sources.filter((s, k) => SRC[k] && SRC[k].t === 'G').map((s) => s.i));
const PRODUIT = new Set(C.sources.filter((s, k) => SRC[k] && SRC[k].t === 'M').map((s) => s.i));
const mixtes = [...BRUT].filter((i) => PRODUIT.has(i));

// --- controles de coherence du fichier
const avert = [];
const tol = 0.05;
{
  const sortie = new Array(C.sources.length).fill(0), entree = new Array(C.intrants.length).fill(0);
  for (const l of C.directs) { sortie[l.s] += l.q; entree[l.d] += l.q; if (C.sources[l.s].i !== l.i || C.intrants[l.d].i !== l.i) avert.push('direct d\'objet incoherent : ' + JSON.stringify(l)); }
  for (const l of C.chargements) { sortie[l.s] += l.q; if (C.sources[l.s].i !== l.i) avert.push('chargement d\'objet incoherent : ' + JSON.stringify(l)); }
  for (const l of C.dechargements) { entree[l.d] += l.q; if (C.intrants[l.d].i !== l.i) avert.push('dechargement d\'objet incoherent : ' + JSON.stringify(l)); }
  for (const m of C.manques) entree[m.d] += m.q;
  const surS = sortie.map((q, k) => q - C.sources[k].q).filter((e) => e > tol), ecI = entree.map((q, k) => q - C.intrants[k].q).filter((e) => Math.abs(e) > tol);
  if (surS.length) avert.push(surS.length + ' sources expedient plus que leur debit (ecart max ' + nb(Math.max(...surS), 2) + ' /min)');
  if (ecI.length) avert.push(ecI.length + ' intrants dont directs + dechargements + manque different de la demande (ecart max ' + nb(Math.max(...ecI.map(Math.abs)), 2) + ' /min)');
  var CTRL = { surS: surS.length, ecI: ecI.length, offre: C.sources.reduce((a, s) => a + s.q, 0), expedie: sortie.reduce((a, q) => a + q, 0), demande: C.intrants.reduce((a, d) => a + d.q, 0), manque: C.manques.reduce((a, m) => a + m.q, 0) };
  // conservation en gare : chargements = trains au depart, dechargements = trains a l'arrivee, par (zone, objet)
  const ag = (arr, z) => { const o = {}; for (const x of arr) { const k = x[z] + '|' + x.i; o[k] = (o[k] || 0) + x.q; } return o; };
  const ecart = (a, b) => Math.max(0, ...[...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => Math.abs((a[k] || 0) - (b[k] || 0))));
  CTRL.gareL = ecart(ag(C.chargements, 'z'), ag(C.trains, 'a')); CTRL.gareU = ecart(ag(C.dechargements, 'z'), ag(C.trains, 'b'));
  if (CTRL.gareL > 1 || CTRL.gareU > 1) avert.push('conservation en gare : ecart ' + nb(Math.max(CTRL.gareL, CTRL.gareU), 2) + ' /min');
  // couts recalcules (convoyeur 0,5 par objet x m, uranium x 0,1 ; train 0,05) contre le bilan
  const qm = (arr) => arr.reduce((a, x) => a + x.q * x.m * (x.i === 'Uranium' ? 0.1 : 1), 0);
  CTRL.cDir = 0.5 * qm(C.directs); CTRL.cGar = 0.5 * (qm(C.chargements) + qm(C.dechargements)); CTRL.cTr = 0.05 * C.trains.reduce((a, t) => a + t.q * t.m, 0);
}

// --- trajets elementaires : directs, et trajets par train repartis au prorata en gare
const LIV = []; // { s, d, i, q, mc (convoyeurs), mt (train), voie: 'direct' | 'train' }
for (const l of C.directs) LIV.push({ s: l.s, d: l.d, i: l.i, q: l.q, mc: l.m, mt: 0, voie: 'direct' });
{
  const grp = (arr, z) => { const o = new Map(); for (const x of arr) { const k = x[z] + '|' + x.i; if (!o.has(k)) o.set(k, []); o.get(k).push(x); } return o; };
  const CH = grp(C.chargements, 'z'), DE = grp(C.dechargements, 'z');
  const tot = (l) => l.reduce((a, x) => a + x.q, 0);
  for (const t of C.trains) {
    const L = CH.get(t.a + '|' + t.i) || [], U = DE.get(t.b + '|' + t.i) || [];
    const tl = tot(L), tu = tot(U);
    if (!tl || !tu) { avert.push('train sans chargement ou sans dechargement : ' + JSON.stringify(t)); continue; }
    for (const l of L) for (const u of U) { const q = (t.q * l.q * u.q) / (tl * tu); LIV.push({ s: l.s, d: u.d, i: t.i, q, mc: l.m + u.m, mt: t.m, voie: 'train' }); }
  }
}

// --- amas
function amasDistance(seuil) {
  const n = C.modules.length, p = Array.from({ length: n }, (_, k) => k);
  const f = (k) => { while (p[k] !== k) { p[k] = p[p[k]]; k = p[k]; } return k; };
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (dist(C.modules[a], C.modules[b]) <= seuil) { const ra = f(a), rb = f(b); if (ra !== rb) p[ra] = rb; }
  return renum(C.modules.map((_, k) => f(k)));
}
function amasZones() {
  const use = C.modules.map(() => ({}));
  for (const l of C.chargements) { const r = SRC[l.s]; if (r && r.t === 'M') use[r.k][l.z] = (use[r.k][l.z] || 0) + l.q; }
  for (const l of C.dechargements) { const r = INT[l.d]; if (r && r.t === 'M') use[r.k][l.z] = (use[r.k][l.z] || 0) + l.q; }
  let parFlux = 0, parProx = 0, sans = 0, plusieurs = 0;
  const id = C.modules.map((m, k) => {
    const e = Object.entries(use[k]);
    if (e.length) { parFlux++; if (e.length > 1) plusieurs++; return 'z' + e.sort((a, b) => b[1] - a[1])[0][0]; }
    let best = null, bd = Infinity; for (const z of C.zones) { const d = dist(z, m); if (d < bd) { bd = d; best = z; } }
    if (best && bd <= RAYON) { parProx++; return 'z' + best.z; }
    sans++; return 'm' + k; // sans zone a moins du rayon : module seul
  });
  const r = renum(id); r.info = { parFlux, parProx, sans, plusieurs }; return r;
}
function renum(id) {
  const m = new Map(), am = id.map((v) => { if (!m.has(v)) m.set(v, m.size); return m.get(v); });
  const membres = Array.from({ length: m.size }, () => []); am.forEach((a, k) => membres[a].push(k));
  return { am, membres, cle: [...m.keys()] };
}

// --- mesure pour un decoupage en amas
function mesure(A) {
  const am = A.am, K = A.membres.length;
  const cat = {}; const ajC = (c, x) => { const o = cat[c] || (cat[c] = { q: 0, qf: 0, wc: 0, wt: 0 }); o.q += x.q; if (FLU.has(x.i)) o.qf += x.q; o.wc += x.q * x.mc; o.wt += x.q * x.mt; };
  const par = Array.from({ length: K }, () => ({ interne: 0, sortDir: 0, entDir: 0, charge: 0, decharge: 0, brutDir: 0, brutTrain: 0, trainInterne: 0 }));
  const obj = {}; const ajO = (i, champ, q) => { const o = obj[i] || (obj[i] = { tot: 0, train: 0, interne: 0, entre: 0, gisement: 0, fixes: 0, wtrain: 0 }); o[champ] += q; };
  for (const x of LIV) {
    const s = SRC[x.s], d = INT[x.d]; if (!s || !d) continue;
    ajO(x.i, 'tot', x.q);
    if (d.t === 'F') { ajC(x.voie === 'train' ? '6 vers les sites fixes (train)' : '6 vers les sites fixes (direct)', x); ajO(x.i, 'fixes', x.q); if (x.voie === 'train') { ajO(x.i, 'train', x.q); ajO(x.i, 'wtrain', x.q * x.mt); } else if (s.t === 'M') par[am[s.k]].sortDir += x.q; continue; }
    const B = am[d.k];
    if (s.t === 'G') {
      if (x.voie === 'direct') { ajC('1 gisement -> module (direct)', x); par[B].brutDir += x.q; ajO(x.i, 'gisement', x.q); } else { ajC('2 gisement -> gare -> train -> gare -> module', x); ajO(x.i, 'train', x.q); ajO(x.i, 'wtrain', x.q * x.mt); }
      continue;
    }
    const Ao = am[s.k];
    if (x.voie === 'direct') {
      if (Ao === B) { ajC('3 module -> module, meme amas (direct)', x); par[Ao].interne += x.q; ajO(x.i, 'interne', x.q); } else { ajC('4 module -> module, entre amas (direct)', x); par[Ao].sortDir += x.q; par[B].entDir += x.q; ajO(x.i, 'entre', x.q); }
    } else { ajC('5 module -> gare -> train -> gare -> module', x); ajO(x.i, 'train', x.q); ajO(x.i, 'wtrain', x.q * x.mt); if (Ao === B) par[Ao].trainInterne += x.q; }
  }
  // gares : charges et decharges exacts (convoyeurs des gares), produits et bruts separes
  for (const l of C.chargements) { const s = SRC[l.s]; if (s && s.t === 'M') par[am[s.k]].charge += l.q; }
  for (const l of C.dechargements) { const d = INT[l.d]; if (d && d.t === 'M') { if (BRUT.has(l.i)) par[am[d.k]].brutTrain += l.q; else par[am[d.k]].decharge += l.q; } }
  return { cat, par, obj };
}
const tailles = (A) => A.membres.map((m) => m.length).sort((a, b) => b - a);
const resume = (A, M) => {
  const t = tailles(A), c = (k) => (M.cat[k] || { q: 0 }).q;
  const mi = c('3 module -> module, meme amas (direct)'), me = c('4 module -> module, entre amas (direct)'), mt = c('5 module -> gare -> train -> gare -> module'), tt = mt + c('2 gisement -> gare -> train -> gare -> module') + c('6 vers les sites fixes (train)');
  return { n: t.length, max: t[0], med: t[Math.floor(t.length / 2)], seuls: t.filter((x) => x === 1).length, mi, me, mt, tt, part: mi / (mi + me + mt) };
};

// ===================== sortie
console.log('Flux du plan', C.plan || NOM, '(juge du', C.date || '?', ', statut', C.statut || '?', ')');
console.log('debits choisis par le juge (programme de transport) : qui alimente qui est un choix du solveur, pas une donnee du plan');

titre('Rattachement des sources et intrants (position + nom)');
console.log(`sources : ${C.sources.length}, non rattachees ${horsR.sources}, ambigues ${ambig.sources} | intrants : ${C.intrants.length}, non rattaches ${horsR.intrants}, ambigus ${ambig.intrants}`);
console.log(`positions partagees : module/module ${posPartagees.mm}, module/gisement ${posPartagees.mg}, module/site fixe ${posPartagees.mf}, gisement/site fixe ${posPartagees.gf}`);
console.log(`objets bruts (gisements) ${BRUT.size}, produits (modules) ${PRODUIT.size}, a la fois bruts et produits : ${mixtes.length ? mixtes.join(', ') : 'aucun'} | fluides (wagons 'f') : ${[...FLU].join(', ') || 'aucun'}`);

titre('Controles du fichier');
console.log(`offre des sources ${nb(CTRL.offre)} /min, dont expedie ${nb(CTRL.expedie)} (reste ${nb(CTRL.offre - CTRL.expedie)} : gisements et coproduits non utilises) ; sources au-dessus de leur debit : ${CTRL.surS}`);
console.log(`demande des intrants ${nb(CTRL.demande)} /min = livre ${nb(LIV.reduce((a, x) => a + x.q, 0), 1)} + manque ${nb(CTRL.manque, 2)} ; intrants desequilibres : ${CTRL.ecI}`);
console.log(`conservation en gare (chargements / trains / dechargements, par zone et objet) : ecart max ${nb(CTRL.gareL, 2)} au depart, ${nb(CTRL.gareU, 2)} a l'arrivee`);
const B0 = C.bilan || {};
console.log(`couts recalcules : convoyeurs directs ${Mm(CTRL.cDir)} M (bilan ${B0.convoyeursDirects != null ? Mm(B0.convoyeursDirects) : '?'}), des gares ${Mm(CTRL.cGar)} M (bilan ${B0.convoyeursGares != null ? Mm(B0.convoyeursGares) : '?'}), train ${Mm(CTRL.cTr)} M (bilan ${B0.train != null ? Mm(B0.train) : '?'})`);
for (const a of avert) console.log('attention :', a);

// arbre couvrant minimal des modules : histogramme des aretes (choix du seuil)
titre('Distances entre modules voisins (aretes de l\'arbre couvrant minimal, centre a centre)');
{
  const n = C.modules.length, inT = new Array(n).fill(false), best = new Array(n).fill(Infinity), ar = [];
  if (n) best[0] = 0;
  for (let it = 0; it < n; it++) { let u = -1; for (let k = 0; k < n; k++) if (!inT[k] && (u < 0 || best[k] < best[u])) u = k; inT[u] = true; if (it) ar.push(best[u]); for (let v = 0; v < n; v++) if (!inT[v]) { const w = dist(C.modules[u], C.modules[v]); if (w < best[v]) best[v] = w; } }
  const B = [20, 30, 40, 50, 60, 70, 80, 100, 150, 200, 300, 500, 700, 1000, Infinity];
  const h = B.map((b, k) => ar.filter((e) => e > (k ? B[k - 1] : 0) && e <= b).length);
  console.log(B.map((b, k) => (k ? '>' + B[k - 1] : '') + '..' + (b === Infinity ? '' : b) + ' m : ' + h[k]).join(' | '));
  const tri = ar.slice().sort((a, b) => a - b), sous = tri.filter((e) => e <= SEUIL), sur = tri.filter((e) => e > SEUIL);
  console.log(`seuil retenu ${SEUIL} m : plus longue arete dessous ${sous.length ? nb(sous[sous.length - 1]) : '-'} m, plus courte au-dessus ${sur.length ? nb(sur[0]) : '-'} m`);
}

const AD = amasDistance(SEUIL), MD = mesure(AD);
const AZ = amasZones(), MZ = mesure(AZ);

titre(`Amas de proche en proche a ${SEUIL} m : ${AD.membres.length} amas`);
{ const t = tailles(AD); console.log(`tailles (modules) : ${t.slice(0, 25).join(' ')}${t.length > 25 ? ' ...' : ''} | mediane ${t[Math.floor(t.length / 2)]}, modules seuls ${t.filter((x) => x === 1).length}`); }

const bilanTable = (M, lib) => {
  titre('Bilan global (' + lib + ')');
  const cats = Object.keys(M.cat).sort();
  const T = cats.reduce((a, k) => a + M.cat[k].q, 0);
  const WC = cats.reduce((a, k) => a + M.cat[k].wc, 0), WT = cats.reduce((a, k) => a + M.cat[k].wt, 0);
  table(['flux', 'debit /min', 'dont fluides', 'part', 'L conv. m', 'L train m', 'travail conv. M', 'part', 'travail train M', 'part'],
    [...cats.map((k) => { const o = M.cat[k]; return [k.slice(2), nb(o.q), nb(o.qf), pc(o.q, T), nb(o.wc / o.q), o.wt ? nb(o.wt / o.q) : '-', Mm(o.wc), pc(o.wc, WC), o.wt ? Mm(o.wt) : '-', o.wt ? pc(o.wt, WT) : '-']; }),
      ['total livre', nb(T), nb(cats.reduce((a, k) => a + M.cat[k].qf, 0)), '100 %', nb(WC / T), '', Mm(WC), '100 %', Mm(WT), '100 %']]);
  console.log('L conv. : longueur moyenne ponderee des convoyeurs du trajet (pour le train : convoyeur vers la gare + convoyeur depuis la gare) ; L train : entre zones de gare ;');
  console.log('travail en millions d\'objets x m / min (le juge paie 0,5 par objet x m de convoyeur, 0,05 de train) ; debits des fluides en m3/min comptes avec les objets');
};
bilanTable(MD, `amas a ${SEUIL} m`);

// comparaison interne / gares
const cmp = (A, M, lib) => {
  const r = resume(A, M), c = (k) => M.cat[k] || { q: 0, wc: 0, wt: 0 };
  const i3 = c('3 module -> module, meme amas (direct)'), t5 = c('5 module -> gare -> train -> gare -> module');
  console.log(`${lib} : interne ${nb(r.mi)} /min contre train ${nb(r.mt)} /min de produits (rapport ${nb(r.mi / r.mt, 2)}) et ${nb(r.tt)} /min tous objets (rapport ${nb(r.mi / r.tt, 2)}) ; travail de convoyeur interne ${Mm(i3.wc)} M obj.m/min contre, pour les produits par train, ${Mm(t5.wc)} M de convoyeur (vers et depuis les gares) et ${Mm(t5.wt)} M de train`);
  console.log(`   flux de produits module -> module : ${pc(r.mi, r.mi + r.me + r.mt)} dans l'amas, ${pc(r.me, r.mi + r.me + r.mt)} entre amas par convoyeur, ${pc(r.mt, r.mi + r.me + r.mt)} par train`);
};
titre('Flux internes aux amas contre flux entre gares');
cmp(AD, MD, `amas a ${SEUIL} m`);

const parAmas = (A, M, lib, nmax) => {
  titre('Par amas (' + lib + '), tries par nombre de modules ; produits seulement sauf colonnes « brut »');
  const L = A.membres.map((mb, a) => {
    const p = M.par[a], cx = mb.reduce((s, k) => s + C.modules[k].x, 0) / mb.length, cy = mb.reduce((s, k) => s + C.modules[k].y, 0) / mb.length;
    const fam = {}; for (const k of mb) fam[C.modules[k].passe] = (fam[C.modules[k].passe] || 0) + 1;
    let et = 0; for (let u = 0; u < mb.length; u++) for (let v = u + 1; v < mb.length; v++) et = Math.max(et, dist(C.modules[mb[u]], C.modules[mb[v]]));
    return { a, n: mb.length, et, pos: (A.info && String(A.cle[a]).startsWith('z') ? 'zone ' + String(A.cle[a]).slice(1) + ' ' : '') + card(cx, cy), fam: Object.entries(fam).sort((u, v) => v[1] - u[1]).map(([f, k]) => f + ' ' + k).slice(0, 2).join(', '), ...p };
  }).sort((u, v) => v.n - u.n || v.interne - u.interne);
  const ligne = (r) => [r.lib || ('#' + r.a + ' ' + r.pos), r.fam || '', nb(r.n), r.et != null ? nb(r.et) : '', nb(r.interne), nb(r.sortDir), nb(r.entDir), nb(r.charge), nb(r.decharge), nb(r.brutDir), nb(r.brutTrain), pc(r.interne, r.interne + r.entDir + r.decharge), pc(r.interne, r.interne + r.sortDir + r.charge)];
  const tete = ['amas', 'familles', 'modules', 'etendue m', 'interne', 'direct sortant', 'direct entrant', 'charge gare', 'decharge gare', 'brut direct', 'brut train', 'int./entrees', 'int./sorties'];
  const reste = L.slice(nmax), som = (k) => reste.reduce((s, r) => s + r[k], 0);
  const lr = reste.length ? [{ lib: `${reste.length} autres amas`, fam: '', n: som('n'), interne: som('interne'), sortDir: som('sortDir'), entDir: som('entDir'), charge: som('charge'), decharge: som('decharge'), brutDir: som('brutDir'), brutTrain: som('brutTrain') }] : [];
  const tout = L.reduce((o, r) => { for (const k of ['n', 'interne', 'sortDir', 'entDir', 'charge', 'decharge', 'brutDir', 'brutTrain']) o[k] += r[k]; return o; }, { lib: 'total', fam: '', n: 0, interne: 0, sortDir: 0, entDir: 0, charge: 0, decharge: 0, brutDir: 0, brutTrain: 0 });
  table(tete, [...L.slice(0, nmax).map(ligne), ...lr.map(ligne), ligne(tout)], 2);
  console.log('interne : convoyeurs directs entre modules de l\'amas ; direct sortant / entrant : convoyeurs directs avec un autre amas (sortant compris vers les sites fixes) ;');
  console.log('charge / decharge gare : produits vers / depuis une gare ; brut : minerais et fluides des gisements ; int./entrees = interne / (interne + direct entrant + decharge gare) ; int./sorties = interne / (interne + direct sortant + charge gare)');
  const ti = L.reduce((s, r) => s + r.trainInterne, 0);
  console.log(`train entre deux modules du meme amas (estimation au prorata en gare) : ${nb(ti, 1)} /min ; amas plus etendus que la portee des convoyeurs (${RAYON} m) : ${L.filter((r) => r.et > RAYON).length}`);
  // potentiel : par amas et par produit, min(production, consommation) des modules de l'amas
  const prod = {}, cons = {};
  C.sources.forEach((x, k) => { const r = SRC[k]; if (r && r.t === 'M') { const c = A.am[r.k] + '|' + x.i; prod[c] = (prod[c] || 0) + x.q; } });
  C.intrants.forEach((x, k) => { const r = INT[k]; if (r && r.t === 'M' && PRODUIT.has(x.i)) { const c = A.am[r.k] + '|' + x.i; cons[c] = (cons[c] || 0) + x.q; } });
  const pot = Object.keys(cons).reduce((a, c) => a + Math.min(cons[c], prod[c] || 0), 0), ci = Object.values(cons).reduce((a, q) => a + q, 0), mi = L.reduce((a, r) => a + r.interne, 0);
  console.log(`potentiel interne (somme par amas et par produit de min(production, consommation) dans l'amas) : ${nb(pot)} /min sur ${nb(ci)} /min de produits consommes par les modules, realise ${nb(mi)} (${pc(mi, pot)} du potentiel)`);
  return L;
};
const LD = parAmas(AD, MD, `${SEUIL} m`, 20);

// par objet
titre(`Par objet (amas a ${SEUIL} m) : les 10 qui voyagent le plus en train (debit livre par train)`);
{
  const nomO = {}; for (const m of C.modules) if (!nomO[m.sortie]) nomO[m.sortie] = m.nom;
  const nom = (i) => (OBJ[i] || nomO[i] || i) + ' (' + i + (BRUT.has(i) ? ', brut' : '') + ')';
  const O = Object.entries(MD.obj).map(([i, o]) => ({ i, ...o }));
  const lig = (o) => [nom(o.i) + (FLU.has(o.i) ? ' [fluide]' : ''), nb(o.tot), nb(o.train), pc(o.train, o.tot), o.train ? nb(o.wtrain / o.train) : '-', pc(o.interne, o.tot), pc(o.entre, o.tot), pc(o.gisement, o.tot), pc(o.fixes, o.tot)];
  const tete = ['objet', 'livre /min', 'par train', 'part train', 'L train m', 'dans l\'amas', 'entre amas (direct)', 'gisement direct', 'vers sites fixes'];
  table(tete, O.slice().sort((a, b) => b.train - a.train).slice(0, 10).map(lig));
  titre(`Par objet : les 10 produits qui restent le plus dans leur amas (part interne, produits livres a 50 /min au moins)`);
  table(tete, O.filter((o) => PRODUIT.has(o.i) && o.tot >= 50).sort((a, b) => b.interne / b.tot - a.interne / a.tot || b.tot - a.tot).slice(0, 10).map(lig));
  titre('Par objet : les 10 produits les moins regroupes (part interne la plus faible, 50 /min au moins)');
  table(tete, O.filter((o) => PRODUIT.has(o.i) && o.tot >= 50).sort((a, b) => a.interne / a.tot - b.interne / b.tot || b.tot - a.tot).slice(0, 10).map(lig));
}

// sensibilite au seuil et decoupage du juge
titre('Sensibilite du decoupage');
{
  const lignes = [];
  for (const s of [SEUIL / 2, SEUIL, SEUIL * 2]) { const A = s === SEUIL ? AD : amasDistance(s), r = resume(A, s === SEUIL ? MD : mesure(A)); lignes.push([`proche en proche ${nb(s)} m`, nb(r.n), nb(r.max), nb(r.med), nb(r.seuls), nb(r.mi), nb(r.me), nb(r.mt), pc(r.mi, r.mi + r.me + r.mt), nb(r.mi / r.mt, 2)]); }
  const r = resume(AZ, MZ); lignes.push(['amas = zone de gare', nb(r.n), nb(r.max), nb(r.med), nb(r.seuls), nb(r.mi), nb(r.me), nb(r.mt), pc(r.mi, r.mi + r.me + r.mt), nb(r.mi / r.mt, 2)]);
  table(['decoupage', 'amas', 'plus gros', 'mediane', 'modules seuls', 'interne /min', 'entre amas /min', 'train /min', 'part interne', 'interne / train'], lignes);
  console.log('produits seulement (module -> module) ; part interne = interne / (interne + entre amas + train)');
  const i = AZ.info; console.log(`zones de gare : ${i.parFlux} modules rattaches a la zone ou ils chargent ou dechargent le plus (dont ${i.plusieurs} en utilisent plusieurs), ${i.parProx} a la plus proche a moins de ${RAYON} m, ${i.sans} sans zone`);
}
titre('Amas = zone de gare');
cmp(AZ, MZ, 'amas = zone de gare');
parAmas(AZ, MZ, 'zone de gare', 15);
