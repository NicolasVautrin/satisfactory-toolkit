// Juge d'un plan (utilisateur, 21/11/2026 : « go » ; regle des trains tranchee le meme jour : tournees de 4 poles au plus,
// wagons partages a rang fixe, gares mixtes admises ; methode de l'agent Fable : compter des wagons origine -> destination entre
// zones de gare). Note tout plan de la meme facon, a positions fixees :
//   1. etalement : les modules d'un meme point (piles du plan) sont poses sans chevauchement sur la grille de 8 m (spirale,
//      emprise estimee comme dans une_passe_cpsat.py) ; un plan deja etale ne bouge pas ;
//   2. zones de gare : parmi les barycentres des mailles de --maille m, choix glouton des emplacements qui couvrent le plus de
//      sources et d'intrants a moins de --rayon m, jusqu'a tout couvrir ; une source ou un intrant se rattache par convoyeur a
//      toute zone a moins de --rayon ;
//   3. flux : convoyeur direct source -> intrant (<= --rayon ; uranium : --ru, cout x --uranium, jamais en train), ou source ->
//      zone de chargement -> train -> zone de dechargement -> intrant ; par objet, debit entre deux zones ;
//   4. wagons : nombre entier par (zone d'origine, zone de destination, objet), au plafond du quai (un wagon = une paire de
//      quais, --quai) ; gares par zone, mixtes : (wagons charges + decharges) / 4 au-dessus, --gare par gare ; train : --train par
//      objet/min et par m entre zones ; convoyeurs : --belt par objet/min et par m ; manque : --manque par objet/min ;
//   5. resolution : relaxation (borne), slope scaling (--pentes tours), puis CP-SAT sur la partie entiere (--graines processus
//      de --fils fils, --cpsat s chacun ; non reproductible a l'identique : la note est la meilleure des graines), ce qui part
//      en train etant fixe par la meilleure solution et decoupe en morceaux d'un quai au plus.
// Test de stabilite (agent Fable ; utilisateur, 21/11/2026 : « go pour le test de stabilite ») : --decalage dx,dy deplace tous
// les modules de dx, dy cases de la grille (gisements et sites fixes inchanges). Le plan est le meme a 8 m pres : l'ecart de
// note avec le plan non decale est le bruit propre du juge (mailles, choix des zones, recherche).
//   node juge.js [--solution une-passe-sol.json] [--nom plan-actuel] [--cpsat 300] [--graines 2] [--fils 8] [--calages 6] [--decalage 0,0]
//                [--reprise 1] [--pentes 300] [--patience 60] [--origine 0,0] [--emprise 400] [--charge 1] [--donnees une-passe.json]
// Ecrit juge-<nom>.json et juge-<nom>-carte.json (donnees de la carte, dessinee par juge-carte.js). Les tournees reelles (tournees.js) ne se calculent que sur les plans finalistes.
'use strict';
const fs = require('fs');
const { spawn } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const RAYON = arg('rayon', 700), RU = arg('ru', 4500), CU = arg('uranium', 0.1), BELT = arg('belt', 0.5), TRAIN = arg('train', 0.05);
const QUAI = arg('quai', 500000), GARE = arg('gare', 3000000), MANQUE = arg('manque', 1e9), MAILLE = arg('maille', 350);
const PENTES = arg('pentes', 300), CPSAT = arg('cpsat', 300), NOM = arg('nom', 'plan-actuel'), SOL = arg('solution', ''), GRILLE = arg('grille', 800);
// --calages N (defaut 6 ; essais du 21/11/2026) : le choix glouton des zones et l'ajustement des prix sont tres sensibles a
// un rien (le meme plan decale de 8 m : 524 a 580 M sur un calage, 464 a 469 M pour le meilleur de 6). Le juge lance donc N
// ajustements des prix en parallele, chacun avec un autre calage du maillage des emplacements (processus enfants
// juge-<nom>-c<k>, sans CP-SAT), garde le meilleur et poursuit avec lui (--etat : reprise de l'etat de la partie lineaire).
const CALAGES = arg('calages', 6), ETAT = arg('etat', ''), ENFANT = arg('enfant', 0), CALAGE = arg('calage', 0), REPRISE = arg('reprise', 0);

function principal() {
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe.json'), 'utf8')); // --donnees une-passe-ns.json : nucleaire separe
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const FL = new Set(D.fluides), SANS = new Set(D.sansTrain), QCAP = D.quais;
const M = (v) => (v / 1e6).toFixed(1) + ' M';
// heures pour la page de suivi (suivi-juge.js ; utilisateur, 21/11/2026 : « dans le suivi il manque le temps »)
const T_DEBUT = Date.now();
console.log('debut :', new Date(T_DEBUT).toISOString());

// --- 1. positions et etalement
const pos = D.exemplaires.map((e) => ({ x: e.x, y: e.y, actif: !e.facultatif || !!e.actif0 }));
// modules a charge partielle (utilisateur, 21/11/2026 : « ok pour les modules a charge partielle ») : --charge 1 (defaut), la
// charge de chaque module est libre entre 0 et son debit, ses intrants suivent sa production ; le plan doit sortir les memes
// produits nets que le plan d'origine a pleine charge (lignes net_<objet>). Un plan peut ajouter des modules (liste
// « partiels » de la solution : type, position, debit nominal) : un module de plus qui tourne a 40 % supprime une liaison de
// train. --charge 0 : comme avant, tous les modules a pleine charge.
const CHARGE = arg('charge', 1), N_ORIGINE = D.exemplaires.length;
if (SOL) {
  const R = JSON.parse(fs.readFileSync(S + SOL, 'utf8')); let k = 0;
  for (const e of R.entites) if (e.k === 'ex') { pos[k] = { x: e.x, y: e.y, actif: e.actif }; k++; }
  for (const e of R.partiels || []) { D.exemplaires.push({ type: e.type, x: e.x, y: e.y, debit: e.debit, extra: true }); pos.push({ x: e.x, y: e.y, actif: true }); }
}
// test de stabilite : tous les modules decales de DEC cases (voir l'en-tete)
const DEC = String(arg('decalage', '0,0')).split(',').map(Number);
if (DEC[0] || DEC[1]) for (const p of pos) { p.x += DEC[0] * GRILLE; p.y += DEC[1] * GRILLE; }
// HARDCODE (estimation, comme une_passe_cpsat.py) : 400 m2 par pile de 6 machines ; a remplacer par l'emprise des montages releves.
// --emprise m2 (par pile de 6 machines) la change ; --emprise 0 : pas d'etalement, les modules d'un meme point y restent
// (utilisateur, 21/11/2026 : « on s'en fou de la place on construit en hauteur si il faut »)
const EMPRISE = arg('emprise', 400);
const cote = (t) => Math.max(2, Math.ceil(Math.sqrt((t.machines || 6) / 6 * EMPRISE) / (GRILLE / 100)));
let deplaces = 0;
if (EMPRISE > 0) {
  const xs = [...pos.map((p) => p.x), ...D.gisements.map((g) => g.x)], ys = [...pos.map((p) => p.y), ...D.gisements.map((g) => g.y)];
  const X0 = Math.min(...xs) - 200000, Y0 = Math.min(...ys) - 200000;
  const W = Math.ceil((Math.max(...xs) + 200000 - X0) / GRILLE), H = Math.ceil((Math.max(...ys) + 200000 - Y0) / GRILLE);
  const occ = new Uint8Array(W * H);
  const libre = (cx, cy, w, h) => { if (cx < 0 || cy < 0 || cx + w > W || cy + h > H) return false; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (occ[(cy + j) * W + cx + i]) return false; return true; };
  D.exemplaires.forEach((e, k) => {
    const p = pos[k]; if (!p.actif) return;
    const c = cote(D.types[e.type]);
    const cx = Math.round((p.x - X0) / GRILLE), cy = Math.round((p.y - Y0) / GRILLE);
    let t = null;
    for (let r = 0; !t && r < Math.max(W, H); r++) {
      const pts = r === 0 ? [[cx, cy]] : [];
      if (r) { for (let i = -r; i <= r; i++) pts.push([cx + i, cy - r], [cx + i, cy + r]); for (let j = -r + 1; j < r; j++) pts.push([cx - r, cy + j], [cx + r, cy + j]); }
      for (const [px, py] of pts) if (libre(px, py, c, c)) { t = [px, py]; break; }
    }
    if (t[0] !== cx || t[1] !== cy) deplaces++;
    for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) occ[(t[1] + j) * W + t[0] + i] = 1;
    p.x = X0 + (t[0] + c / 2) * GRILLE; p.y = Y0 + (t[1] + c / 2) * GRILLE; // centre de l'emprise
  });
}

// --- sources et intrants (un par module et par objet, apres etalement)
const src = [], dem = [];
for (const g of D.gisements) if (g.q > 0) src.push({ x: g.x, y: g.y, i: g.res, q: g.q, quoi: 'gisement' });
D.exemplaires.forEach((e, k) => {
  if (!pos[k].actif) return;
  const t = D.types[e.type], p = pos[k];
  src.push({ x: p.x, y: p.y, i: t.sortie, q: e.debit, quoi: t.nom, ex: k });
  for (const [i, c] of Object.entries(t.coproduits)) if (c * e.debit > 1e-6) src.push({ x: p.x, y: p.y, i, q: c * e.debit, quoi: t.nom, ex: k });
  for (const [i, a] of Object.entries(t.par)) if (a * e.debit > 1e-6) dem.push({ x: p.x, y: p.y, i, q: a * e.debit, quoi: t.nom, ex: k });
});
for (const f of D.fixes) { for (const [i, q] of Object.entries(f.offres)) if (q > 1e-6) src.push({ x: f.x, y: f.y, i, q, quoi: f.nom }); for (const [i, q] of Object.entries(f.demandes)) if (q > 1e-6) dem.push({ x: f.x, y: f.y, i, q, quoi: f.nom }); }
src.forEach((s, k) => { s.k = k; }); dem.forEach((d, k) => { d.k = k; });
const demTot = {}; for (const d of dem) demTot[d.i] = (demTot[d.i] || 0) + d.q;
// arrondis du plan (agent Fable, 21/11/2026 : « sortir le manque de la note ») : un objet dont l'offre totale est sous la
// demande de moins de --tolerance (0,5 %) voit ses intrants reduits au prorata ; ce deficit vient des arrondis des bilans du
// plan (ex. cables 21 671 produits pour 21 680 demandes), pas du transport. Au-dela, le deficit reste : le plan est elimine
// (il ne produit pas ce qu'il consomme). Tout manque restant apres resolution elimine aussi le plan.
const TOL = arg('tolerance', 0.005), rognes = [], deficits = [];
// Bilans du plan DE REFERENCE (tous les modules de une-passe.json, facultatifs tels qu'actifs au depart, a pleine charge) : ils
// ne dependent pas du plan note, qui peut arreter des modules d'origine et en ajouter a charge partielle. On en tire le
// rognage des arrondis (ci-dessus) et la production nette que tout plan doit sortir (sites fixes + surplus) : lignes net_<objet>.
const NET = {};
{
  const offTot = {}, demRef = {}, plus = (o, i, q) => { o[i] = (o[i] || 0) + q; };
  for (const g of D.gisements) plus(offTot, g.res, g.q);
  for (const f of D.fixes) { for (const [i, q] of Object.entries(f.offres)) plus(offTot, i, q); for (const [i, q] of Object.entries(f.demandes)) plus(demRef, i, q); }
  const ref = D.exemplaires.slice(0, N_ORIGINE).filter((e) => !e.facultatif || e.actif0);
  for (const e of ref) { const t = D.types[e.type]; plus(offTot, t.sortie, e.debit); plus(NET, t.sortie, e.debit); for (const [i, c] of Object.entries(t.coproduits)) { plus(offTot, i, c * e.debit); plus(NET, i, c * e.debit); } for (const [i, q] of Object.entries(t.par)) plus(demRef, i, q * e.debit); }
  const fr = {};
  for (const i of Object.keys(demRef)) {
    const o = offTot[i] || 0; if (o >= demRef[i]) continue;
    const r = o / demRef[i];
    if (1 - r > TOL) { deficits.push({ i, offre: o, demande: demRef[i] }); continue; }
    fr[i] = r * (1 - 1e-6); // 1e-6 : marge sur les arrondis du programme lineaire (quantites ecrites a 6 decimales)
    rognes.push({ i, offre: o, demande: demRef[i] });
  }
  for (const d of dem) if (fr[d.i]) d.q *= fr[d.i];
  for (const k of Object.keys(demTot)) demTot[k] = 0; for (const d of dem) demTot[d.i] += d.q;
  for (const e of ref) for (const [i, q] of Object.entries(D.types[e.type].par)) if (NET[i] != null) NET[i] -= q * e.debit * (fr[i] || 1);
  if (rognes.length) console.log('arrondis du plan : intrants reduits au prorata pour', rognes.map((r) => r.i + ' (' + (r.offre - r.demande).toFixed(2) + ' sur ' + Math.round(r.demande) + ')').join(', '));
  if (deficits.length) console.log('DEFICIT de production du plan de reference (plan elimine) :', deficits.map((r) => r.i + ' ' + Math.round(r.offre) + ' / ' + Math.round(r.demande)).join(', '));
}
const nExtras = D.exemplaires.length - N_ORIGINE;
if (nExtras) console.log('modules supplementaires a charge partielle :', nExtras);

// --- 2. zones de gare : couverture gloutonne des sources et intrants qui peuvent prendre le train
// --origine ox,oy (m) : calage du maillage des emplacements ; un autre calage donne d'autres emplacements, donc un autre choix
// glouton des zones (essai du 21/11/2026 : noter le plan avec plusieurs calages et garder le meilleur)
// etat de la partie lineaire : repris du meilleur calage (--etat) ou, en --reprise, de la notation precedente de ce nom
const FE = S + 'juge-' + NOM + '-etat.json';
const etatRepris = ETAT ? S + ETAT : (REPRISE && fs.existsSync(FE) ? FE : '');
const E0 = etatRepris ? JSON.parse(fs.readFileSync(etatRepris, 'utf8')) : null;
const ORI = E0 ? E0.origine : String(arg('origine', '0,0')).split(',').map(Number);
const mailles = new Map();
for (const p of [...src, ...dem]) { const k = Math.floor((p.x - ORI[0] * 100) / (MAILLE * 100)) + ',' + Math.floor((p.y - ORI[1] * 100) / (MAILLE * 100)); const m = mailles.get(k) || { sx: 0, sy: 0, n: 0 }; m.sx += p.x; m.sy += p.y; m.n++; mailles.set(k, m); }
const cands = [...mailles.values()].map((m) => ({ x: m.sx / m.n, y: m.sy / m.n }));
const aCouvrir = [...src.filter((s) => !SANS.has(s.i) && demTot[s.i] > 0), ...dem.filter((d) => !SANS.has(d.i))];
const zones = [];
// --zones grille (test de stabilite du 21/11/2026 : le meme plan decale de 8 m changeait de 4,3 % avec le choix glouton, plus
// que l'ecart entre graines ; remede de l'agent Fable : « une grille fixe de centres commune a tous les plans ») : centres
// des cases d'une grille carree de --pas m calee sur l'origine de la carte ; un centre est garde s'il a une source ou un
// intrant a moins de --garde x pas (0,75 : un peu plus que la demi-diagonale, tout point a donc un centre garde a portee).
// Une zone sans gare ne coute rien : la grille ne fait qu'offrir des emplacements.
const ZONES = arg('zones', 'glouton'), PAS = arg('pas', 700), GARDE = arg('garde', 0.75);
if (ZONES === 'grille') {
  if (PAS * Math.SQRT1_2 > RAYON) { console.error('pas de grille trop grand pour la portee', RAYON, 'm'); process.exit(1); }
  const p = PAS * 100, cases = new Map();
  for (const q of aCouvrir) {
    const i0 = Math.floor(q.x / p), j0 = Math.floor(q.y / p);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      const c = { x: (i + 0.5) * p, y: (j + 0.5) * p, i, j };
      if (!cases.has(i + ',' + j) && dist(q, c) <= GARDE * PAS) cases.set(i + ',' + j, c);
    }
  }
  for (const c of [...cases.values()].sort((a, b) => a.j - b.j || a.i - b.i)) zones.push({ z: zones.length, x: c.x, y: c.y });
} else {
  const couvert = new Uint8Array(aCouvrir.length);
  const voisins = cands.map((c) => aCouvrir.map((p, n) => (dist(c, p) <= RAYON ? n : -1)).filter((n) => n >= 0));
  for (;;) {
    let best = -1, bn = 0;
    voisins.forEach((v, c) => { const n = v.reduce((a, x) => a + (couvert[x] ? 0 : 1), 0); if (n > bn) { bn = n; best = c; } });
    if (best < 0) break;
    zones.push({ z: zones.length, x: cands[best].x, y: cands[best].y });
    for (const x of voisins[best]) couvert[x] = 1;
  }
}
console.log('plan :', NOM, '| modules etales', deplaces, '| sources', src.length, '| intrants', dem.length, '| zones de gare', zones.length, ZONES === 'grille' ? '(grille fixe de ' + PAS + ' m)' : '(couverture a ' + RAYON + ' m parmi ' + cands.length + ' emplacements)');

// --- 3. liens
const lim = (i) => (SANS.has(i) ? RU : RAYON); // radioactif (uranium, barres, dechets) : convoyeur seul, long
const cb = (i, d) => BELT * d * (SANS.has(i) ? CU : 1);
const parI = (L) => { const m = {}; for (const x of L) (m[x.i] = m[x.i] || []).push(x); return m; };
const srcI = parI(src);
const BL = [], CH = [], DE = [];
for (const d of dem) for (const s of srcI[d.i] || []) { if (s.ex != null && s.ex === d.ex) continue; const m = dist(s, d); if (m <= lim(d.i)) BL.push({ v: 'b_' + s.k + '_' + d.k, s, d, m }); }
for (const s of src) if (!SANS.has(s.i) && demTot[s.i] > 0) for (const z of zones) { const m = dist(s, z); if (m <= RAYON) CH.push({ v: 'l_' + s.k + '_' + z.z, s, z, m }); }
for (const d of dem) if (!SANS.has(d.i)) for (const z of zones) { const m = dist(z, d); if (m <= RAYON) DE.push({ v: 'u_' + z.z + '_' + d.k, d, z, m }); }
const zL = {}, zU = {}; // objet -> zones de chargement / dechargement possibles
for (const c of CH) (zL[c.s.i] = zL[c.s.i] || new Set()).add(c.z.z);
for (const c of DE) (zU[c.d.i] = zU[c.d.i] || new Set()).add(c.z.z);
const OD = []; // flux entre zones
for (const i of Object.keys(zL)) if (zU[i]) for (const a of zL[i]) for (const b of zU[i]) if (a !== b) OD.push({ v: 'y_' + a + '_' + b + '_' + i, a, b, i, m: dist(zones[a], zones[b]) });
console.log('convoyeurs directs possibles', BL.length, '| vers zones', CH.length, '| depuis zones', DE.length, '| flux entre zones possibles', OD.length);

// --- relaxation / slope scaling : wagons et gares au prix rho par objet sur chaque flux entre zones
function ecrire(rho) {
  const L = ['Minimize', ' obj:' + BL.map((b) => T(cb(b.d.i, b.m), b.v)).join('') + CH.map((c) => T(cb(c.s.i, c.m), c.v)).join('') + DE.map((c) => T(cb(c.d.i, c.m), c.v)).join('')
    + OD.map((o) => T(TRAIN * o.m + rho[o.v], o.v)).join('') + dem.map((d) => T(MANQUE, 'm_' + d.k)).join(''), 'Subject To'];
  const parS = {}, parD = {};
  for (const x of [...BL, ...CH]) (parS[x.s.k] = parS[x.s.k] || []).push(x.v);
  for (const x of [...BL, ...DE]) (parD[x.d.k] = parD[x.d.k] || []).push(x.v);
  // charge x_<module> entre 0 et 1 : l'offre et les intrants d'un module suivent sa charge
  const libre = (x) => CHARGE && x.ex != null;
  for (const s of src) if (parS[s.k]) L.push(' cap_' + s.k + ':' + parS[s.k].map((v) => T(1, v)).join('') + (libre(s) ? T(-s.q, 'x_' + s.ex) + ' <= 0' : ' <= ' + s.q.toFixed(6)));
  for (const d of dem) L.push(' dem_' + d.k + ':' + (parD[d.k] || []).map((v) => T(1, v)).join('') + ' + 1 m_' + d.k + (libre(d) ? T(-d.q, 'x_' + d.ex) + ' >= 0' : ' >= ' + d.q.toFixed(6)));
  // production nette imposee, sans variable d'ecart : avec une variable de manque, le programme preferait ne pas produire
  // 13 objets/min de produits finis (240 modules a l'arret) plutot que de payer des flux au prix plafonne (essai du 21/11/2026) ;
  // un intrant introuvable reste couvert par le manque m_<intrant> des lignes de demande
  if (CHARGE) for (const i of Object.keys(NET)) {
    if (!(NET[i] > 1e-6)) continue;
    L.push(' net_' + i + ':' + src.filter((s) => s.i === i && s.ex != null).map((s) => T(s.q, 'x_' + s.ex)).join('') + dem.filter((d) => d.i === i && d.ex != null).map((d) => T(-d.q, 'x_' + d.ex)).join('') + ' >= ' + Math.max(0, NET[i] * (1 - 1e-6) - 1e-3).toFixed(6)); // marge : coefficients ecrits a 6 decimales
  }
  // conservation par (zone, objet) : charge = parti vers les autres zones ; arrive = decharge
  const ch = {}, de = {}, yo = {}, yi = {};
  for (const c of CH) (ch[c.z.z + '|' + c.s.i] = ch[c.z.z + '|' + c.s.i] || []).push(c.v);
  for (const c of DE) (de[c.z.z + '|' + c.d.i] = de[c.z.z + '|' + c.d.i] || []).push(c.v);
  for (const o of OD) { (yo[o.a + '|' + o.i] = yo[o.a + '|' + o.i] || []).push(o.v); (yi[o.b + '|' + o.i] = yi[o.b + '|' + o.i] || []).push(o.v); }
  for (const k of new Set([...Object.keys(ch), ...Object.keys(yo)])) L.push(' zl_' + k.replace('|', '_') + ':' + (ch[k] || []).map((v) => T(1, v)).join('') + (yo[k] || []).map((v) => T(-1, v)).join('') + ' = 0');
  for (const k of new Set([...Object.keys(de), ...Object.keys(yi)])) L.push(' zu_' + k.replace('|', '_') + ':' + (de[k] || []).map((v) => T(1, v)).join('') + (yi[k] || []).map((v) => T(-1, v)).join('') + ' = 0');
  if (CHARGE) { L.push('Bounds'); const vus = new Set(); for (const x of [...src, ...dem]) if (x.ex != null && !vus.has(x.ex)) { vus.add(x.ex); L.push(' x_' + x.ex + ' <= 1'); } }
  L.push('End');
  const f = S + 'juge-' + NOM + '.lp';
  fs.writeFileSync(f, L.join('\n'));
  return f;
}
// programme lineaire garde en memoire (juge_pentes.py ; 21/11/2026 : 0,4 a 1,1 s par tour au lieu de 6,7 s en le relisant
// et en le resolvant de zero a chaque tour) : resolu une fois a l'ouverture, puis a chaque demande apres changement de couts
function ouvrirLp(f) {
  const p = spawn('python', ['-u', '-I', S + 'juge_pentes.py', f], { stdio: ['pipe', 'pipe', 'inherit'] });
  const attente = [];
  require('readline').createInterface({ input: p.stdout }).on('line', (l) => { if (l[0] === '{' && attente.length) attente.shift()(JSON.parse(l.replace(/\b-?Infinity\b|\bNaN\b/g, 'null'))); });
  p.on('exit', (code) => { if (attente.length) { console.error('juge_pentes.py arrete (code ' + code + ')'); process.exit(1); } });
  const reponse = () => new Promise((ok) => attente.push(ok)).then((r) => { if (r.status !== 'Optimal') { console.error('programme lineaire :', r.status); process.exit(1); } return r; });
  return { premiere: reponse(), demande: (couts) => { const r = reponse(); p.stdin.write(JSON.stringify({ couts }) + '\n'); return r; }, fin: () => p.stdin.end() };
}
// wagons PARTAGES (regle tranchee le 21/11/2026 : « wagons partages » ; correction apres l'avis de l'agent Fable : le premier
// juge comptait un wagon par objet) : par paire de zones, les SOLIDES partagent leurs wagons (somme des debits / plafond du
// quai de chaque objet, au-dessus) ; un wagon de FLUIDE ne porte qu'un fluide (utilisateur, 21/11/2026 : « les wagons fluid
// peuvent pas etre partages ») : wagons par paire de zones et par fluide ; gares mixtes au-dessus par zone (4 quais)
const sorte = (i) => (FL.has(i) ? 'f' + i : 's');
const pk = (o) => o.a + '_' + o.b + '_' + sorte(o.i);
function arrondir(cols) {
  const R = (v) => cols[v] || 0, U = {}, w = {}, quaisZ = {};
  for (const o of OD) { const y = R(o.v); if (y <= 1e-6) continue; U[pk(o)] = (U[pk(o)] || 0) + y / QCAP[o.i]; }
  for (const [k, u] of Object.entries(U)) { w[k] = Math.ceil(u - 1e-6); const [a, b] = k.split('_'); quaisZ[a] = (quaisZ[a] || 0) + w[k]; quaisZ[b] = (quaisZ[b] || 0) + w[k]; }
  const g = {}; for (const [z, q] of Object.entries(quaisZ)) g[z] = Math.ceil(q / 4 - 1e-9);
  const cv = BL.reduce((a, b) => a + cb(b.d.i, b.m) * R(b.v), 0), cvz = CH.reduce((a, c) => a + cb(c.s.i, c.m) * R(c.v), 0) + DE.reduce((a, c) => a + cb(c.d.i, c.m) * R(c.v), 0);
  const tr = OD.reduce((a, o) => a + TRAIN * o.m * R(o.v), 0), nw = Object.values(w).reduce((a, x) => a + x, 0), ng = Object.values(g).reduce((a, x) => a + x, 0);
  const mq = dem.reduce((a, d) => a + R('m_' + d.k), 0);
  return { cols, U, w, g, quaisZ, cv, cvz, tr, nw, ng, mq, cout: cv + cvz + tr + nw * QUAI + ng * GARE + MANQUE * mq };
}
// relaxation (borne) : wagons et gares au prorata, soit le prix de pleine charge (une paire de quais + 2 quais de gare / plafond)
// slope scaling corrige (agent Fable, 21/11/2026 : un flux jamais utilise gardait son prix de pleine charge et attirait le debit
// au tour suivant) : prix de depart = cout d'un wagon et de ses quais de gare / debit maximal possible du flux (offre a portee
// de la zone d'origine, demande a portee de la zone de destination, plafond du quai) ; ensuite, pour une paire de zones
// utilisee, cout reel de ses wagons et de sa part des gares / son remplissage, amorti de moitie d'un tour a l'autre.
// Nombre de tours (21/11/2026) : a 12 tours la note baissait encore (554 M ; 484 M a 40 tours, mieux que 12 tours + CP-SAT) ;
// --pentes tours au plus, arret quand la meilleure note n'a pas baisse depuis --patience tours.
const PATIENCE = arg('patience', 60);
// prix plafond d'un flux entre zones, et prix du manque tres au-dessus (--manque 1e9) : a charge libre, un intrant « manquant »
// evite toute la chaine en amont ; a 1e7 le programme preferait declarer 6 objets/min manquants et arreter 29 modules
// plutot que de payer plusieurs flux au prix plafond (essai du 21/11/2026)
const PRIX_MAX = arg('prix-max', 1e6);
let rel, borne, meilleur, relMqV;
async function lineaire() {
  if (E0) {
    if (E0.zones !== zones.length || E0.liens !== OD.length) { console.error('etat de la partie lineaire incompatible avec ce plan :', etatRepris); process.exit(1); }
    borne = E0.borne; meilleur = E0.meilleur; relMqV = E0.relMq;
    if (etatRepris !== FE) fs.copyFileSync(etatRepris, FE);
    console.log('borne (relaxation : wagons et gares au prorata) :', M(borne));
    console.log('slope scaling :', M(meilleur.cout), '(repris' + (CALAGE ? ' du calage ' + CALAGE : '') + ' : ' + E0.tours + ' tours en ' + E0.duree + ' s)');
    return;
  }
  const rho = {}; for (const o of OD) rho[o.v] = (QUAI + 2 * GARE / 4) / QCAP[o.i];
  const t0 = Date.now();
  const L = ouvrirLp(ecrire(rho));
  rel = await L.premiere;
  borne = rel.objective;
  meilleur = arrondir(rel.columns);
  console.log('borne (relaxation : wagons et gares au prorata) :', M(borne), '| arrondi :', M(meilleur.cout));
  // n'envoie que les couts qui ont change
  const envoye = {}; for (const o of OD) envoye[o.v] = TRAIN * o.m + rho[o.v];
  const resoudre = async () => { const c = {}; for (const o of OD) { const v = TRAIN * o.m + rho[o.v]; if (v !== envoye[o.v]) { c[o.v] = v; envoye[o.v] = v; } } return arrondir((await L.demande(c)).columns); };
  {
    const offZ = {}, demZ = {};
    for (const c of CH) offZ[c.z.z + '|' + c.s.i] = (offZ[c.z.z + '|' + c.s.i] || 0) + c.s.q;
    for (const c of DE) demZ[c.z.z + '|' + c.d.i] = (demZ[c.z.z + '|' + c.d.i] || 0) + c.d.q;
    for (const o of OD) rho[o.v] = (QUAI + 2 * GARE / 4) / Math.max(1, Math.min(QCAP[o.i], offZ[o.a + '|' + o.i] || 0, demZ[o.b + '|' + o.i] || 0));
  }
  let derniere = await resoudre();
  if (derniere.cout < meilleur.cout - 1) meilleur = derniere;
  console.log('   pente 0 (prix de depart corriges) :', M(derniere.cout), derniere === meilleur ? '(meilleur)' : '');
  let sans = 0, k = 1;
  for (; k <= PENTES; k++) {
    let change = 0;
    for (const o of OD) {
      const u = derniere.U[pk(o)]; if (!(u > 1e-6)) continue;
      const pq = (z) => GARE * derniere.g[z] / derniere.quaisZ[z];
      const n = derniere.w[pk(o)] * (QUAI + pq(o.a) + pq(o.b)) / u / QCAP[o.i];
      // prix plafonne sous celui du manque (essai a 300 tours du 21/11/2026 : le prix d'une miette montait au-dessus de
      // --manque, et le programme lineaire preferait ne pas servir 0,1 a 0,3 objet/min plutot que de garder son wagon)
      const nv = Math.min(0.5 * rho[o.v] + 0.5 * n, PRIX_MAX);
      if (Math.abs(nv - rho[o.v]) > 1e-4 * rho[o.v]) change++;
      rho[o.v] = nv;
    }
    derniere = await resoudre();
    const mieux = derniere.cout < meilleur.cout - 1;
    if (mieux) { meilleur = derniere; sans = 0; } else sans++;
    if (mieux || k % 10 === 0) console.log('   pente', k, ':', M(derniere.cout), mieux ? '(meilleur)' : '');
    if (!change || sans >= PATIENCE) break;
  }
  L.fin();
  const duree = Math.round((Date.now() - t0) / 1000), tours = Math.min(k, PENTES);
  relMqV = dem.reduce((a, d) => a + (rel.columns['m_' + d.k] || 0), 0);
  fs.writeFileSync(FE, JSON.stringify({ origine: ORI, decalage: DEC, zones: zones.length, liens: OD.length, borne, relMq: relMqV, tours, duree, meilleur }));
  console.log('slope scaling :', M(meilleur.cout), 'en', duree, 's (' + tours + ' tours)');
}

// --- 5. CP-SAT : partie entiere, ce qui part en train fixe (meilleure solution) ; correctifs du 21/11/2026 (agent Fable,
// « go pour les correctifs 1 a 5 ») : un morceau par lien source -> zone ou zone -> intrant de la meilleure solution (decoupe
// a un quai), charge arrondi au-dessus et decharge en dessous (en 1/UNITE d'objet/min), debits entre zones du depart en
// entiers (planchers du programme lineaire, completes par transport au plus pres), --graines processus CP-SAT a un fil en
// parallele (graines 1 a N) : la note est la meilleure, l'etendue des notes est la dispersion du juge
// 21/11/2026 : sur un fil (recherche entrelacee deterministe), CP-SAT ne lancait aucun voisinage et n'ameliorait rien ;
// avec plusieurs fils il descend de 484,7 a 438,1 M en 120 s. Defaut : --graines 4 processus de --fils 4 fils, --cpsat s
// d'horloge chacun ; non reproductible a l'identique, d'ou la dispersion mesuree sur les graines
// --reprise 1 : ne relance pas CP-SAT, relit les resultats des graines deja ecrits pour ce nom (la partie lineaire est
// deterministe : memes morceaux) ; sert a refaire la carte ou le bilan d'une notation sans refaire la recherche
const UNITE = 100, GRAINES = arg('graines', 2), FILS = arg('fils', 8);
let finale;
(async () => {
  await lineaire();
  finale = { ...meilleur, statut: 'slope scaling' };
  if (CPSAT > 0) {
    const C = meilleur.cols, R = (v) => C[v] || 0, morceaux = [];
    const parS = {}, parD = {};
    for (const c of CH) (parS[c.s.k] = parS[c.s.k] || []).push(c);
    for (const c of DE) (parD[c.d.k] = parD[c.d.k] || []).push(c);
    // morceaux entiers d'un lien : n morceaux d'un quai au plus, total arrondi au-dessus (charge) ou en dessous (decharge)
    const decoupe = (sens, x, lien) => {
      const F = R(lien.v); if (!(F > 1e-6)) return;
      const tot = sens === 'L' ? Math.ceil(F * UNITE - 1e-6) : Math.floor(F * UNITE + 1e-6); if (tot <= 0) return;
      const n = Math.max(1, Math.ceil(tot / (QCAP[x.i] * UNITE) - 1e-9)), base = Math.floor(tot / n), reste = tot - base * n;
      const cand = (sens === 'L' ? parS[x.k] : parD[x.k]);
      for (let k = 0; k < n; k++) { const a = base + (k < reste ? 1 : 0); morceaux.push({ sens, i: x.i, x: x.k, a, depart: lien.z.z, cand: cand.map((c) => ({ z: c.z.z, cout: Math.round(cb(x.i, c.m) * a / UNITE) })) }); }
    };
    for (const c of CH) decoupe('L', c.s, c);
    for (const c of DE) decoupe('U', c.d, c);
    // debits entiers du depart : par objet, planchers du programme lineaire, ramenes au decharge de chaque zone, puis
    // completes depuis les zones de chargement qui ont du reste (d'abord celles qui envoyaient deja, puis les plus proches)
    const Lz = {}, Uz = {};
    for (const p of morceaux) { const t = p.sens === 'L' ? Lz : Uz; t[p.depart + '|' + p.i] = (t[p.depart + '|' + p.i] || 0) + p.a; }
    const y0 = {};
    for (const o of OD) { const y = Math.floor(R(o.v) * UNITE + 1e-6); if (y > 0) y0[o.a + '|' + o.b + '|' + o.i] = y; }
    const parB = {}; for (const k of Object.keys(y0)) { const [a, b, i] = k.split('|'); (parB[b + '|' + i] = parB[b + '|' + i] || []).push(k); }
    let nonCouvert = 0;
    const items = new Set(morceaux.map((p) => p.i));
    for (const i of items) {
      const zb = Object.keys(Uz).filter((k) => k.endsWith('|' + i)).map((k) => +k.split('|')[0]);
      const za = Object.keys(Lz).filter((k) => k.endsWith('|' + i)).map((k) => +k.split('|')[0]);
      // trop arrive : retrait sur les plus gros debits
      for (const b of zb) {
        const ks = (parB[b + '|' + i] || []).sort((p, q) => y0[q] - y0[p]);
        let exces = ks.reduce((s, k) => s + y0[k], 0) - Uz[b + '|' + i];
        for (const k of ks) { if (exces <= 0) break; const r = Math.min(exces, y0[k]); y0[k] -= r; exces -= r; }
      }
      // trop parti d'une zone de chargement : retrait (le manque d'arrivee est complete ensuite)
      for (const a of za) {
        const ks = Object.keys(y0).filter((k) => k.startsWith(a + '|') && k.endsWith('|' + i)).sort((p, q) => y0[q] - y0[p]);
        let exces = ks.reduce((s, k) => s + y0[k], 0) - Lz[a + '|' + i];
        for (const k of ks) { if (exces <= 0) break; const r = Math.min(exces, y0[k]); y0[k] -= r; exces -= r; }
      }
      const reste = {}; for (const a of za) reste[a] = Lz[a + '|' + i] - Object.keys(y0).filter((k) => k.startsWith(a + '|') && k.endsWith('|' + i)).reduce((s, k) => s + y0[k], 0);
      for (const b of zb) {
        let manque = Uz[b + '|' + i] - Object.keys(y0).filter((k) => k.split('|')[1] === String(b) && k.endsWith('|' + i)).reduce((s, k) => s + y0[k], 0);
        const ordre = za.filter((a) => a !== b && reste[a] > 0).sort((p, q) => (y0[q + '|' + b + '|' + i] ? 1 : 0) - (y0[p + '|' + b + '|' + i] ? 1 : 0) || dist(zones[p], zones[b]) - dist(zones[q], zones[b]));
        for (const a of ordre) { if (manque <= 0) break; const r = Math.min(manque, reste[a]); const k = a + '|' + b + '|' + i; y0[k] = (y0[k] || 0) + r; reste[a] -= r; manque -= r; }
        nonCouvert += Math.max(0, manque);
      }
    }
    const odDepart = Object.entries(y0).filter(([, y]) => y > 0).map(([k, y]) => { const [a, b, i] = k.split('|'); return { a: +a, b: +b, i, y }; });
    if (nonCouvert) console.log('depart : decharge non couvert', nonCouvert / UNITE, 'objets/min (le controle de juge_cpsat.py le signalera)');
    const caps = {}; for (const i of Object.keys(QCAP)) caps[i] = Math.floor(QCAP[i] * UNITE);
    const fi = S + 'juge-' + NOM + '-cpsat.json';
    fs.writeFileSync(fi, JSON.stringify({ morceaux, caps, unite: UNITE, fluides: [...FL], quai: QUAI, gare: GARE, train: TRAIN, zones: zones.map((z) => ({ x: z.x, y: z.y })), odDepart, temps: CPSAT, fils: FILS }));
    // constante hors CP-SAT (convoyeurs directs + manque), pour la page de suivi (cout total = sous-probleme + constante)
    console.log('hors CP-SAT :', (meilleur.cv + MANQUE * meilleur.mq).toFixed(0));
    console.log('CP-SAT :', GRAINES, 'processus de', FILS, 'fil(s),', FILS > 1 ? CPSAT + ' s chacun' : 'temps deterministe ' + CPSAT, '| morceaux', morceaux.length);
    const t1 = Date.now();
    console.log('CP-SAT lance :', new Date(t1).toISOString());
    const lance = (g) => new Promise((ok) => {
      const fd = fs.openSync(S + 'juge-' + NOM + '-cpsat-g' + g + '.log', 'w');
      const p = spawn('python', ['-u', S + 'juge_cpsat.py', fi, S + 'juge-' + NOM + '-cpsat-g' + g + '.json', String(g)], { stdio: ['ignore', fd, fd] });
      p.on('exit', (code) => { fs.closeSync(fd); ok(code); });
    });
    const codes = REPRISE ? Array.from({ length: GRAINES }, () => 0) : await Promise.all(Array.from({ length: GRAINES }, (_, k) => lance(k + 1)));
    const notes = [];
    codes.forEach((code, k) => {
      const f = S + 'juge-' + NOM + '-cpsat-g' + (k + 1) + '.json';
      if (code !== 0 || !fs.existsSync(f)) { console.log('   graine', k + 1, ': echec (code ' + code + ', juge-' + NOM + '-cpsat-g' + (k + 1) + '.log)'); return; }
      const o = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (o.choix.length !== morceaux.length) { console.log('   graine', k + 1, ': resultat d\'une autre notation (' + o.choix.length + ' morceaux, ' + morceaux.length + ' attendus), ecarte'); return; }
      const cout = meilleur.cv + o.cout.convoyeurs + o.cout.train + o.nWagons * QUAI + o.nGares * GARE + MANQUE * meilleur.mq;
      notes.push({ g: k + 1, cout, o });
    });
    if (notes.length) {
      notes.sort((a, b) => a.cout - b.cout);
      const v = notes.map((n) => n.cout), med = v[Math.floor(v.length / 2)];
      console.log('CP-SAT :', notes.length, 'graines en', Math.round((Date.now() - t1) / 1000), 's | depart', M(meilleur.cv + MANQUE * meilleur.mq + notes[0].o.depart), '| meilleure', M(v[0]), '(graine ' + notes[0].g + ') | mediane', M(med), '| pire', M(v[v.length - 1]), '| dispersion', (100 * (v[v.length - 1] - v[0]) / v[0]).toFixed(1) + ' %');
      const b = notes[0];
      if (b.cout < finale.cout - 1) finale = { cv: meilleur.cv, cvz: b.o.cout.convoyeurs, tr: b.o.cout.train, nw: b.o.nWagons, ng: b.o.nGares, mq: meilleur.mq, cout: b.cout, statut: 'CP-SAT ' + b.o.statut + ' (graine ' + b.g + ')', cpsat: { graine: b.g, notes: notes.map((n) => ({ g: n.g, cout: n.cout })) }, sol: { o: b.o, morceaux } };
    }
  }
  // --- bilan
  const transport = finale.cout - MANQUE * finale.mq;
  const res = {
    plan: NOM, solution: SOL || null, date: new Date().toISOString(), regle: 'tournees de 4 poles au plus, wagons partages a rang fixe (solides), un fluide par wagon, gares mixtes',
    parametres: { RAYON, RU, CU, BELT, TRAIN, QUAI, GARE, MANQUE, MAILLE, GRILLE, EMPRISE, CPSAT, PENTES, PATIENCE, GRAINES, FILS, DECALAGE: DEC, ZONES, PAS, GARDE, ORIGINE: ORI, CALAGE, TOL, CHARGE }, etales: deplaces, zones: zones.length,
    borne, transport, cout: finale.cout, statut: finale.statut, slopeScaling: meilleur.cout,
    detail: { convoyeursDirects: finale.cv, convoyeursGares: finale.cvz, train: finale.tr, wagons: finale.nw, wagonsCout: finale.nw * QUAI, gares: finale.ng, garesCout: finale.ng * GARE, manque: finale.mq },
    dispersion: finale.cpsat ? finale.cpsat.notes : null,
    charges: CHARGE ? (() => { const X = D.exemplaires.map((e, k) => (pos[k].actif ? (meilleur.cols['x_' + k] || 0) : null)), a = X.filter((v) => v != null), ex = X.slice(N_ORIGINE); return { modules: a.length, pleins: a.filter((v) => v > 0.99).length, partiels: a.filter((v) => v > 0.01 && v <= 0.99).length, arretes: a.filter((v) => v <= 0.01).length, supplementaires: ex.length, chargeDesSupplementaires: ex.length ? ex.reduce((p, v) => p + v, 0) / ex.length : null }; })() : null,
    // plan elimine : il ne produit pas ce qu'il consomme (deficit hors tolerance) ou un intrant reste non servi
    elimine: deficits.length > 0 || finale.mq > 0.01, arrondis: rognes, deficits,
  };
  fs.writeFileSync(S + 'juge-' + NOM + '.json', JSON.stringify(res, null, 1));
  // --- donnees de la carte (utilisateur, 21/11/2026 : « y'a moyen de voir a quoi ca ressemble ») : juge-<nom>-carte.json,
  // lu par juge-carte.js. Positions en uu (100 uu = 1 m), debits en objets/min, longueurs m en metres. sources / intrants :
  // un par module (ou gisement, site fixe) et par objet ; directs : convoyeur source s -> intrant d ; chargements : source s
  // -> zone de gare z ; dechargements : zone z -> intrant d ; trains : debit de l'objet i de la zone a vers la zone b ; wagons :
  // n paires de quais de la zone a vers la zone b, sorte 's' (solides, partages) ou 'f<objet>' (un fluide) ; zones : gares
  // = nombre de gares de 4 quais. Solution de CP-SAT (meilleure graine) si elle est retenue, sinon celle du slope scaling.
  if (!ENFANT) {
    const R0 = (v) => meilleur.cols[v] || 0, r2 = (v) => Math.round(v * 100) / 100, ent = (v) => Math.round(v);
    const carte = {
      plan: NOM, date: res.date, decalage: DEC, rayon: RAYON, statut: finale.statut, radioactifs: [...SANS],
      bilan: { transport, borne: borne - MANQUE * relMq(), slopeScaling: meilleur.cout - MANQUE * meilleur.mq, ...res.detail },
      modules: D.exemplaires.map((e, k) => ({ e, k })).filter(({ k }) => pos[k].actif).map(({ e, k }) => { const t = D.types[e.type]; return { x: ent(pos[k].x), y: ent(pos[k].y), nom: t.nom, passe: t.passe, sortie: t.sortie, debit: e.debit, machines: t.machines, ...(CHARGE ? { charge: r2(meilleur.cols['x_' + k] || 0) } : {}), ...(e.extra ? { supplementaire: true } : {}) }; }),
      gisements: D.gisements.filter((g) => g.q > 0).map((g) => ({ x: ent(g.x), y: ent(g.y), res: g.res, q: g.q })),
      fixes: D.fixes.map((f) => ({ x: ent(f.x), y: ent(f.y), nom: f.nom })),
      sources: src.map((s) => ({ x: ent(s.x), y: ent(s.y), i: s.i, q: r2(s.q), quoi: s.quoi })),
      intrants: dem.map((d) => ({ x: ent(d.x), y: ent(d.y), i: d.i, q: r2(d.q), quoi: d.quoi })),
      directs: BL.filter((b) => R0(b.v) > 1e-6).map((b) => ({ s: b.s.k, d: b.d.k, i: b.d.i, q: r2(R0(b.v)), m: ent(b.m) })),
      manques: dem.filter((d) => R0('m_' + d.k) > 1e-6).map((d) => ({ d: d.k, q: r2(R0('m_' + d.k)) })),
      chargements: [], dechargements: [],
    };
    if (finale.sol) {
      const { o, morceaux } = finale.sol, ag = {};
      morceaux.forEach((p, k) => { const c = p.sens + '|' + p.x + '|' + o.choix[k]; ag[c] = (ag[c] || 0) + p.a / UNITE; });
      for (const [c, q] of Object.entries(ag)) {
        const [sens, x, z] = c.split('|'), pt = sens === 'L' ? src[+x] : dem[+x], l = { z: +z, i: pt.i, q: r2(q), m: ent(dist(pt, zones[+z])) };
        if (sens === 'L') carte.chargements.push({ s: +x, ...l }); else carte.dechargements.push({ d: +x, ...l });
      }
      carte.trains = o.flux.map((f) => ({ a: f.a, b: f.b, i: f.i, q: r2(f.q), m: ent(dist(zones[f.a], zones[f.b])) }));
      carte.wagons = o.wagons;
      carte.zones = zones.map((z) => ({ z: z.z, x: ent(z.x), y: ent(z.y), gares: o.gares[z.z] || 0 }));
    } else {
      carte.chargements = CH.filter((c) => R0(c.v) > 1e-6).map((c) => ({ s: c.s.k, z: c.z.z, i: c.s.i, q: r2(R0(c.v)), m: ent(c.m) }));
      carte.dechargements = DE.filter((c) => R0(c.v) > 1e-6).map((c) => ({ d: c.d.k, z: c.z.z, i: c.d.i, q: r2(R0(c.v)), m: ent(c.m) }));
      carte.trains = OD.filter((o) => R0(o.v) > 1e-6).map((o) => ({ a: o.a, b: o.b, i: o.i, q: r2(R0(o.v)), m: ent(o.m) }));
      carte.wagons = Object.entries(meilleur.w).filter(([, n]) => n > 0).map(([k, n]) => { const t = k.split('_'); return { a: +t[0], b: +t[1], sorte: t.slice(2).join('_'), n }; });
      carte.zones = zones.map((z) => ({ z: z.z, x: ent(z.x), y: ent(z.y), gares: meilleur.g[z.z] || 0 }));
    }
    fs.writeFileSync(S + 'juge-' + NOM + '-carte.json', JSON.stringify(carte));
  }
  console.log('== juge', NOM, ': transport', M(transport), '| borne', M(borne - MANQUE * relMq()), '| slope scaling', M(meilleur.cout - MANQUE * meilleur.mq), '| statut', finale.statut);
  console.log('   convoyeurs directs', M(finale.cv), '| convoyeurs des gares', M(finale.cvz), '| train', M(finale.tr));
  console.log('   wagons (paires de quais)', finale.nw, ':', M(finale.nw * QUAI), '| gares (mixtes)', finale.ng, ':', M(finale.ng * GARE));
  console.log('   manque', Math.round(finale.mq * 10) / 10, 'objets/min (compte a part)' + (res.elimine ? ' -> PLAN ELIMINE' : ''));
  if (res.charges) console.log('   charge des modules :', res.charges.pleins, 'pleins,', res.charges.partiels, 'partiels,', res.charges.arretes, 'a l\'arret' + (res.charges.supplementaires ? ' | ' + res.charges.supplementaires + ' supplementaires, charge moyenne ' + Math.round(100 * res.charges.chargeDesSupplementaires) + ' %' : ''));
  console.log('duree :', Math.round((Date.now() - T_DEBUT) / 1000), 's');
  console.log('ecrit juge-' + NOM + '.json');
})();
function relMq() { return relMqV; }
}

// --- plusieurs calages : N ajustements des prix en parallele, puis la suite (CP-SAT, bilan, carte) sur le meilleur
async function orchestrer() {
  const Mo = (v) => (v / 1e6).toFixed(1) + ' M', t0 = Date.now();
  console.log('debut :', new Date(t0).toISOString());
  const retire = new Set(['--nom', '--origine', '--calages', '--cpsat', '--etat', '--enfant', '--calage']);
  const reste = []; for (let i = 2; i < process.argv.length; i++) { if (retire.has(process.argv[i])) { i++; continue; } reste.push(process.argv[i]); }
  // calages : maillage des emplacements decale de fractions de maille
  const FR = [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
  const n = Math.min(CALAGES, FR.length);
  const ori = FR.slice(0, n).map(([a, b]) => Math.round(a * MAILLE) + ',' + Math.round(b * MAILLE));
  console.log('calages :', n, 'ajustements des prix en parallele (maillage des emplacements decale de', ori.join(' ; '), 'm)');
  const lance = (k) => new Promise((ok) => {
    const fd = fs.openSync(S + 'juge-' + NOM + '-c' + k + '.log', 'w');
    const p = spawn(process.execPath, [__filename, ...reste, '--nom', NOM + '-c' + k, '--origine', ori[k - 1], '--calages', '1', '--cpsat', '0', '--enfant', '1'], { stdio: ['ignore', fd, fd] });
    p.on('exit', (code) => { fs.closeSync(fd); ok(code); });
  });
  const codes = await Promise.all(ori.map((_, k) => lance(k + 1)));
  const R = [];
  codes.forEach((code, k) => {
    const f = S + 'juge-' + NOM + '-c' + (k + 1) + '-etat.json';
    if (code !== 0 || !fs.existsSync(f)) { console.log('   calage', k + 1, ': echec (code ' + code + ', juge-' + NOM + '-c' + (k + 1) + '.log)'); return; }
    const e = JSON.parse(fs.readFileSync(f, 'utf8'));
    R.push({ k: k + 1, origine: ori[k], zones: e.zones, borne: e.borne, cout: e.meilleur.cout, tours: e.tours, duree: e.duree });
    console.log('   calage', k + 1, '(' + ori[k] + ') :', e.zones, 'zones | borne', Mo(e.borne), '| ajustement des prix', Mo(e.meilleur.cout), '(' + e.tours + ' tours, ' + e.duree + ' s)');
  });
  if (!R.length) { console.error('aucun calage n a abouti'); process.exit(1); }
  R.sort((a, b) => a.cout - b.cout);
  console.log('meilleur calage :', R[0].k, '(' + Mo(R[0].cout) + ') | mediane', Mo(R[Math.floor(R.length / 2)].cout), '| pire', Mo(R[R.length - 1].cout), '| en', Math.round((Date.now() - t0) / 1000), 's');
  const p = spawn(process.execPath, [__filename, ...reste, '--nom', NOM, '--calages', '1', '--cpsat', String(CPSAT), '--etat', 'juge-' + NOM + '-c' + R[0].k + '-etat.json', '--calage', String(R[0].k)], { stdio: 'inherit' });
  p.on('exit', (code) => {
    // les calages dans le resultat ; menage des modeles et des etats des calages (journaux et resultats gardes)
    const fr = S + 'juge-' + NOM + '.json';
    if (code === 0 && fs.existsSync(fr)) { const r = JSON.parse(fs.readFileSync(fr, 'utf8')); r.calages = R; r.duree = Math.round((Date.now() - t0) / 1000); fs.writeFileSync(fr, JSON.stringify(r, null, 1)); }
    for (let k = 1; k <= n; k++) for (const x of ['.lp', '-etat.json']) { try { fs.unlinkSync(S + 'juge-' + NOM + '-c' + k + x); } catch (e) { /* absent */ } }
    process.exit(code);
  });
}
if (CALAGES > 1 && !ETAT && !ENFANT && !(REPRISE && fs.existsSync(S + 'juge-' + NOM + '-etat.json'))) orchestrer(); else principal();
