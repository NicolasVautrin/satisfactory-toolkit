// Optimiseur du plan en une passe, sur maillage (utilisateur, 21/11/2026 : « go l'optimiseur en une passe » ; objectif donne le
// meme jour : « faire baisser le flux inter-gare par rapport aux flux inter-modules », « minimiser ce rapport »). Les
// gisements sont la seule donnee ; aucun site ni pole impose. Le programme choisit quelle production de chaque type de module
// va dans chaque maille de --maille m, et ne paie presque que ce qui part en train :
//   - production totale de chaque type imposee (« il faut respecter la proportion entre modules ») ; modules de petrochimie
//     facultatifs : nombre de modules de chaque type impose par --facultatifs mix=15,cao=13,pla=5 (defaut : ceux du plan
//     actuel, 33 mixtes). Essai du 21/11/2026 : le petrole est pris a 99,9 % (12 587 sur 12 600), la relaxation voulait 23,8
//     modules de caoutchouc et 9,2 de plastique, et l'arrondi a 24 + 10 manquait de 290 m3/min de petrole ; en modules
//     entiers seules deux compositions tiennent : 33 mixtes, ou 15 mixtes + 13 caoutchouc + 5 plastique ;
//   - pas de limite de place dans une maille (utilisateur, 21/11/2026 : « on s'en fou de la place on construit en hauteur si
//     il faut ») ;
//   - un produit va de son producteur a son consommateur : dans la meme maille (convoyeur de --local m), vers une maille
//     voisine a moins de --portee m (convoyeur), ou en train (prix par objet, quelle que soit la distance) ;
//   - une matiere premiere va du gisement a une maille a moins de --portee-gisement m (convoyeur) ou en train ;
//   - les sites fixes (nucleaire) sont des points de demande (et d'offre : dechets, avec --donnees une-passe-ns.json) ; le
//     radioactif (sansTrain des donnees : uranium, barres, dechets) ne prend jamais le train : convoyeur seul, jusqu'a --ru m,
//     au cout x --uranium (comme le juge).
// Prix du train par objet/min : --wagon / plafond du quai + --bouts + --trajet, cales sur la notation du juge (voir plus bas) :
// le cout du programme se compare donc a la note du juge. C'est le juge (juge.js --solution) qui note le plan obtenu.
// Amelioration du placement entier (apres l'arrondi, qui coute cher : 78 M en fractions, 160 M en modules entiers au premier
// essai) : a placement fixe, les valeurs duales du programme disent ce que vaut un objet de plus dans chaque maille ; on en
// deduit le gain estime du deplacement de chaque module vers chaque maille, on fait les --lot meilleurs deplacements, on
// recalcule le cout exact, et on garde s'il baisse (sinon on defait et on divise le lot par deux). --ameliore tours au plus.
// Modules a charge partielle (utilisateur, 21/11/2026 : « ok pour les modules a charge partielle ») : a placement fixe, la
// production de chaque module est libre entre 0 et son debit et ses intrants suivent ; le plan doit sortir la production
// nette du plan de reference (lignes net_<objet>). L'amelioration peut AJOUTER un module la ou il supprime une arrivee en
// train (il tourne a la charge qu'il faut) ; a la fin, les modules restes a l'arret sont retires. Le cout suivi par
// l'amelioration ajoute au cout du modele --arrivee par arrivee en train (objet x maille) et --prix-module par module ajoute.
// Resolution : relaxation (productions fractionnaires) par points interieurs sans croisement (le simplexe dual met plus de
// 20 min sur ce programme de 200 000 colonnes ; les points interieurs 4 min), puis arrondi en modules entiers (chaque module,
// gros debits d'abord, va dans la maille ou il reste le plus de production a placer), puis cout exact du placement entier.
//   node une-passe-lp.js --mode evalue                 cout du plan actuel dans ce modele (calage)
//   node une-passe-lp.js [--nom essai] [--maille 350] [--temps 1500] > une-passe-lp-<nom>.log     (suivi : suivi-une-passe.js)
// Ecrit une-passe-lp-<nom>.lp, -sol.json (HiGHS), et une-passe-sol-<nom>.json (positions, lu par juge.js --solution).
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const MAILLE = arg('maille', 350), MARGE = arg('marge', 550), PORTEE = arg('portee', 500), PORTEE_G = arg('portee-gisement', 700), RAYON = arg('rayon', 700);
const BELT = arg('belt', 0.5), LLOC = arg('local', 126), MANQUE = arg('manque', 1e7), RU = arg('ru', 4500), CU = arg('uranium', 0.1);
// HARDCODE (calage sur la notation juge-final-0 du 21/11/2026, plan actuel : 157 wagons et 85 gares = 333,5 M pour 79,8 wagons
// pleins equivalents ; convoyeurs des gares 48,2 M et train 15,4 M pour 121 919 objets/min ; convoyeur local moyen 126 m) : a
// recaler quand le juge change. Avec ces valeurs le plan actuel coute 450,6 M ici, 440 M pour le juge.
const WAGON = arg('wagon', 4.18e6), BOUTS = arg('bouts', 395), TRAJET = arg('trajet', 126);
const MODE = arg('mode', 'relaxe'), NOM = arg('nom', 'essai'), TEMPS = arg('temps', 1500), TOL = arg('tolerance', 0.005);
// options de HiGHS pour la relaxation (resoudre_lp.py, OPTIONS_HIGHS) : points interieurs, sans croisement
const OPTIONS = arg('options', 'solver=ipm;run_crossover=off');
const AMELIORE = arg('ameliore', 400), LOT = arg('lot', 40), TEMPS_AMELIORE = arg('temps-ameliore', 1500);
// HARDCODE (calage sur le juge, plan en une passe ameliore du 21/11/2026 : 144 wagons et 79 gares = 309 M pour 456 arrivees
// en train, objet x maille) : ce que coute une arrivee en train de plus, quel que soit son debit
const ARRIVEE = arg('arrivee', 0.7e6);
// HARDCODE (pas un cout mesure : sert a ne pas ajouter un module pour rien) ; plafond des modules ajoutes en part du plan
const PRIX_MODULE = arg('prix-module', 0.3e6), EXTRAS_MAX = arg('extras-max', 0.15);
const FACULTATIFS = Object.fromEntries(String(arg('facultatifs', '')).split(',').filter(Boolean).map((x) => { const [k, v] = x.split('='); return [k.trim(), +v]; }));
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe.json'), 'utf8'));
const QCAP = D.quais, P = MAILLE * 100;
const M = (v) => (v / 1e6).toFixed(1) + ' M', E = (v) => Math.round(v).toLocaleString('fr');
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;

// --- classes de modules (type, debit, facultatif), regroupees par type
const classes = [], parCle = new Map(), types = [], parType = new Map();
D.exemplaires.forEach((e, idx) => {
  const cle = e.type + '|' + e.debit + '|' + (e.facultatif ? 1 : 0);
  let c = parCle.get(cle);
  if (!c) {
    const t = D.types[e.type];
    c = { k: classes.length, type: e.type, t, q: e.debit, opt: !!e.facultatif, ex: [], sorties: { [t.sortie]: 1, ...t.coproduits } };
    classes.push(c); parCle.set(cle, c);
    const ct = e.type + '|' + (c.opt ? 1 : 0);
    if (!parType.has(ct)) { parType.set(ct, { ti: types.length, type: e.type, t, opt: c.opt, total: 0, actifs: 0, classes: [], sorties: c.sorties }); types.push(parType.get(ct)); }
    c.ty = parType.get(ct); c.ty.classes.push(c);
  }
  c.ex.push(idx); c.ty.total += e.debit; if (e.actif0) c.ty.actifs++;
});
// types facultatifs : nombre de modules impose (--facultatifs, sinon ceux du plan actuel) ; leur production totale en decoule
for (const t of types) if (t.opt) {
  const court = t.type.split('|').pop();
  t.compte = FACULTATIFS[court] != null ? FACULTATIFS[court] : t.actifs;
  if (t.compte > t.classes[0].ex.length) throw new Error('trop de modules facultatifs demandes : ' + t.type);
  t.total = t.compte * t.classes[0].q;
}
const produits = new Set(); for (const c of classes) for (const i of Object.keys(c.sorties)) produits.add(i);
const bruts = new Set(D.gisements.filter((g) => g.q > 0).map((g) => g.res));
for (const i of produits) if (bruts.has(i)) throw new Error('objet a la fois brut et produit : ' + i);
const sans = new Set(D.sansTrain); // radioactif : convoyeur seul

// --- arrondis du plan : comme le juge, les intrants d'un objet en deficit de moins de --tolerance sont reduits au prorata
const F = {};
{
  const offre = {}, demande = {}, offreOpt = new Set(), plus = (o, i, q) => { o[i] = (o[i] || 0) + q; };
  for (const g of D.gisements) plus(offre, g.res, g.q);
  for (const c of classes) {
    for (const [i, s] of Object.entries(c.sorties)) { if (c.opt) offreOpt.add(i); else plus(offre, i, s * c.q * c.ex.length); }
    if (!c.opt) for (const [i, a] of Object.entries(c.t.par)) plus(demande, i, a * c.q * c.ex.length);
  }
  for (const f of D.fixes) { for (const [i, q] of Object.entries(f.demandes)) plus(demande, i, q); for (const [i, q] of Object.entries(f.offres || {})) plus(offre, i, q); }
  const rognes = [];
  for (const i of Object.keys(demande)) {
    const o = offre[i] || 0;
    if (offreOpt.has(i) || o >= demande[i]) { F[i] = 1; continue; }
    if (1 - o / demande[i] > TOL) throw new Error('deficit de production : ' + i + ' ' + Math.round(o) + ' / ' + Math.round(demande[i]));
    F[i] = o / demande[i] * (1 - 1e-6); rognes.push(i);
  }
  if (rognes.length) console.log('arrondis du plan : intrants reduits au prorata pour', rognes.join(', '));
}
const fi = (i) => (F[i] == null ? 1 : F[i]);
// production nette de chaque produit par le plan de reference a pleine charge (ce que tout plan doit sortir)
const NET = {};
for (const c of classes) { const nb = c.opt ? c.ty.compte : c.ex.length; for (const [i, k] of Object.entries(c.sorties)) NET[i] = (NET[i] || 0) + k * c.q * nb; }
for (const c of classes) { const nb = c.opt ? c.ty.compte : c.ex.length; for (const [i, a] of Object.entries(c.t.par)) if (NET[i] != null) NET[i] -= a * c.q * fi(i) * nb; }

// --- mailles candidates : a moins de --marge d'un gisement ou d'un site fixe, plus celles du plan actuel
const mailles = new Map();
const maille = (i, j) => { const k = i + ',' + j; if (!mailles.has(k)) mailles.set(k, { i, j, x: (i + 0.5) * P, y: (j + 0.5) * P }); return mailles.get(k); };
{
  const r = Math.ceil(MARGE / MAILLE) + 1;
  for (const g of [...D.gisements, ...D.fixes]) {
    const i0 = Math.floor(g.x / P), j0 = Math.floor(g.y / P);
    for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) if (Math.hypot(g.x - (i + 0.5) * P, g.y - (j + 0.5) * P) <= MARGE * 100) maille(i, j);
  }
  for (const e of D.exemplaires) maille(Math.floor(e.x / P), Math.floor(e.y / P));
}
const C = [...mailles.values()].sort((a, b) => a.j - b.j || a.i - b.i); C.forEach((c, k) => { c.id = k; });
const sites = D.fixes.map((f, j) => ({ id: 's' + j, x: f.x, y: f.y, dem: f.demandes, off: f.offres || {}, nom: f.nom }));
const deSites = [...new Set(sites.flatMap((st) => Object.keys(st.off)))].filter((i) => !produits.has(i) && !bruts.has(i)); // objets rendus par les sites seulement
{
  const r = Math.ceil(PORTEE / MAILLE);
  for (const c of C) {
    c.voisines = [];
    for (let i = c.i - r; i <= c.i + r; i++) for (let j = c.j - r; j <= c.j + r; j++) { const v = mailles.get(i + ',' + j); if (v && v !== c && dist(c, v) <= PORTEE) c.voisines.push(v); }
    c.sites = sites.filter((s) => dist(c, s) <= PORTEE); c.sitesLoin = sites.filter((s) => dist(c, s) <= RU);
  }
}
const gis = D.gisements.filter((g) => g.q > 0).map((g, k) => ({ ...g, id: k }));
for (const g of gis) { const loin = sans.has(g.res); g.mailles = C.filter((c) => dist(g, c) <= (loin ? RU : PORTEE_G)); g.sites = sites.filter((s) => dist(g, s) <= (loin ? RU : RAYON)); }

// --- plan actuel par maille (calage)
const actuel = classes.map(() => new Map());
for (const c of classes) for (const idx of c.ex) {
  const e = D.exemplaires[idx]; if (e.facultatif && !e.actif0) continue;
  const m = maille(Math.floor(e.x / P), Math.floor(e.y / P)).id; actuel[c.k].set(m, (actuel[c.k].get(m) || 0) + 1);
}

// --- programme : placement fixe (n : par classe, Map maille -> nombre de modules) ou libre (n = null : variables p_<type>_<maille>,
// production du type dans la maille en objets/min de sa sortie principale)
function ecrire(fichier, n) {
  const obj = [], lignes = [];
  const libre = !n;
  // production et consommation d'un objet dans une maille : termes en p (libre) ou constante (fixe)
  const prod = {}, cons = {}, pousse = (o, i, x) => { (o[i] = o[i] || []).push(x); };
  if (libre) for (const t of types) {
    for (const [i, s] of Object.entries(t.sorties)) if (s > 1e-12) pousse(prod, i, { v: 'p_' + t.ti, k: s });
    for (const [i, a] of Object.entries(t.t.par)) if (a > 1e-12) pousse(cons, i, { v: 'p_' + t.ti, k: a * fi(i) });
  } else for (const c of classes) { // placement fixe : production y_<classe>_<maille> de la classe dans la maille, de 0 a nombre x debit
    for (const [i, s] of Object.entries(c.sorties)) if (s > 1e-12) pousse(prod, i, { c, v: 'y_' + c.k, k: s });
    for (const [i, a] of Object.entries(c.t.par)) if (a > 1e-12) pousse(cons, i, { c, v: 'y_' + c.k, k: a * fi(i) });
  }
  const somme = (L, m) => ((L || []).some((x) => (n[x.c.k].get(m) || 0) > 0) ? 1 : 0); // un module de la classe est-il dans la maille
  const termes = (L, m) => (L || []).filter((x) => libre || (n[x.c.k].get(m) || 0) > 0).map((x) => T(-x.k, x.v + '_' + m)).join('');
  if (libre) for (const t of types) lignes.push(' typ_' + t.ti + ':' + C.map((m) => ' + p_' + t.ti + '_' + m.id).join('') + ' = ' + t.total.toFixed(6));
  const prixTrain = (i) => WAGON / QCAP[i] + BOUTS + TRAJET;
  const demSite = (s, i) => (s.dem[i] || 0) * fi(i);
  const fc = (i) => (sans.has(i) ? CU : 1);                           // radioactif : convoyeur a cout reduit
  const sitesDe = (m, i) => (sans.has(i) ? m.sitesLoin : m.sites);    // ... et sur de longues distances
  const offSite = (st, i) => st.off[i] || 0;
  // produits des modules, et objets rendus par les sites fixes
  for (const i of [...produits, ...deSites]) {
    const tr = !sans.has(i); // peut prendre le train
    const S_ = (m) => (libre ? (prod[i] ? 1 : 0) : somme(prod[i], m.id)), D_ = (m) => (libre ? (cons[i] ? 1 : 0) : somme(cons[i], m.id));
    const sup = C.map(() => []), dem = C.map(() => []), demS = sites.map(() => []), offS = sites.map(() => []), bal = [];
    for (const m of C) {
      const s = S_(m) > 1e-9, d = D_(m) > 1e-9;
      if (s && d) { const v = 'l_' + i + '_' + m.id; obj.push(T(BELT * LLOC * fc(i), v)); sup[m.id].push(' + ' + v); dem[m.id].push(' + ' + v); }
      if (s) {
        for (const v2 of m.voisines) if (D_(v2) > 1e-9) { const v = 'b_' + i + '_' + m.id + '_' + v2.id; obj.push(T(BELT * fc(i) * dist(m, v2), v)); sup[m.id].push(' + ' + v); dem[v2.id].push(' + ' + v); }
        for (const st of sitesDe(m, i)) if (demSite(st, i) > 1e-9) { const v = 'b_' + i + '_' + m.id + '_' + st.id; obj.push(T(BELT * fc(i) * dist(m, st), v)); sup[m.id].push(' + ' + v); demS[sites.indexOf(st)].push(' + ' + v); }
        if (tr) { const v = 'o_' + i + '_' + m.id; sup[m.id].push(' + ' + v); bal.push(' + ' + v); }
      }
      if (d) {
        for (const st of sitesDe(m, i)) if (offSite(st, i) > 1e-9) { const v = 'a_' + i + '_' + st.id + '_' + m.id; obj.push(T(BELT * fc(i) * dist(m, st), v)); offS[sites.indexOf(st)].push(' + ' + v); dem[m.id].push(' + ' + v); }
        if (tr) { const v = 'e_' + i + '_' + m.id; obj.push(T(prixTrain(i), v)); dem[m.id].push(' + ' + v); bal.push(' - ' + v); }
        if (!libre) { obj.push(T(MANQUE, 'm_' + i + '_' + m.id)); dem[m.id].push(' + m_' + i + '_' + m.id); }
      }
    }
    sites.forEach((st, k) => {
      if (demSite(st, i) > 1e-9) {
        if (tr) { const v = 'e_' + i + '_' + st.id; obj.push(T(prixTrain(i), v)); demS[k].push(' + ' + v); bal.push(' - ' + v); }
        if (!libre) { obj.push(T(MANQUE, 'm_' + i + '_' + st.id)); demS[k].push(' + m_' + i + '_' + st.id); }
        lignes.push(' ds_' + i + '_' + st.id + ':' + demS[k].join('') + ' = ' + demSite(st, i).toFixed(6));
      }
      if (offSite(st, i) > 1e-9 && offS[k].length) lignes.push(' os_' + i + '_' + st.id + ':' + offS[k].join('') + ' <= ' + offSite(st, i).toFixed(6));
    });
    for (const m of C) {
      if (sup[m.id].length) lignes.push(' su_' + i + '_' + m.id + ':' + sup[m.id].join('') + termes(prod[i], m.id) + ' <= 0');
      if (dem[m.id].length) lignes.push(' de_' + i + '_' + m.id + ':' + dem[m.id].join('') + termes(cons[i], m.id) + ' = 0');
    }
    if (bal.length) lignes.push(' ba_' + i + ':' + bal.join('') + ' = 0');
  }
  // matieres premieres
  for (const i of bruts) {
    const tr = !sans.has(i);
    const D_ = (m) => (libre ? (cons[i] ? 1 : 0) : somme(cons[i], m.id));
    const dem = C.map(() => []), demS = sites.map(() => []), bal = [];
    for (const g of gis) {
      if (g.res !== i) continue;
      const L = [];
      for (const m of g.mailles) if (D_(m) > 1e-9) { const v = 'r_' + g.id + '_' + m.id; obj.push(T(BELT * fc(i) * dist(g, m), v)); L.push(' + ' + v); dem[m.id].push(' + ' + v); }
      for (const st of g.sites) if (demSite(st, i) > 1e-9) { const v = 'r_' + g.id + '_' + st.id; obj.push(T(BELT * fc(i) * dist(g, st), v)); L.push(' + ' + v); demS[sites.indexOf(st)].push(' + ' + v); }
      if (tr) { const v = 't_' + g.id; L.push(' + ' + v); bal.push(' + ' + v); }
      if (L.length) lignes.push(' gi_' + g.id + ':' + L.join('') + ' <= ' + g.q.toFixed(6));
    }
    for (const m of C) if (D_(m) > 1e-9) {
      if (tr) { const v = 'e_' + i + '_' + m.id; obj.push(T(prixTrain(i), v)); dem[m.id].push(' + ' + v); bal.push(' - ' + v); }
      if (!libre) { obj.push(T(MANQUE, 'm_' + i + '_' + m.id)); dem[m.id].push(' + m_' + i + '_' + m.id); }
      lignes.push(' de_' + i + '_' + m.id + ':' + dem[m.id].join('') + termes(cons[i], m.id) + ' = 0');
    }
    sites.forEach((st, k) => {
      if (!(demSite(st, i) > 1e-9)) return;
      if (tr) { const v = 'e_' + i + '_' + st.id; obj.push(T(prixTrain(i), v)); demS[k].push(' + ' + v); bal.push(' - ' + v); }
      if (!libre) { obj.push(T(MANQUE, 'm_' + i + '_' + st.id)); demS[k].push(' + m_' + i + '_' + st.id); }
      lignes.push(' ds_' + i + '_' + st.id + ':' + demS[k].join('') + ' = ' + demSite(st, i).toFixed(6));
    });
    if (bal.length) lignes.push(' ba_' + i + ':' + bal.join('') + ' = 0');
  }
  const bornes = [];
  if (!libre) {
    for (const i of Object.keys(NET)) {
      if (!(NET[i] > 1e-6)) continue;
      const tm = [];
      for (const x of prod[i] || []) for (const [m, nb] of n[x.c.k]) if (nb > 0) tm.push(T(x.k, x.v + '_' + m));
      for (const x of cons[i] || []) for (const [m, nb] of n[x.c.k]) if (nb > 0) tm.push(T(-x.k, x.v + '_' + m));
      if (tm.length) lignes.push(' net_' + i + ':' + tm.join('') + ' >= ' + Math.max(0, NET[i] * (1 - 1e-6) - 1e-3).toFixed(6)); // marge : coefficients a 6 decimales
    }
    for (const c of classes) for (const [m, nb] of n[c.k]) if (nb > 0) bornes.push(' y_' + c.k + '_' + m + ' <= ' + (nb * c.q).toFixed(6));
  }
  fs.writeFileSync(fichier, ['Minimize', ' obj:' + obj.join(''), 'Subject To', ...lignes, ...(bornes.length ? ['Bounds', ...bornes] : []), 'End'].join('\n'));
  return { colonnes: obj.length, lignes: lignes.length };
}
function resoudre(fichier, temps, options, reprise) {
  const so = fichier.replace(/\.lp$/, '-sol.json');
  if (!reprise) { try { fs.unlinkSync(so + '.log'); } catch (e) { /* pas de journal precedent */ } } // le journal de HiGHS s'ajoute, on repart de zero
  const r = spawnSync('python', ['-I', S + 'resoudre_lp.py', fichier, so, String(temps), '0'], { encoding: 'utf8', env: { ...process.env, OPTIONS_HIGHS: options || '', REUTILISER_SOL: reprise ? '1' : '' } });
  if (r.status !== 0) { console.error(r.stdout, r.stderr); process.exit(1); }
  const sol = JSON.parse(fs.readFileSync(so, 'utf8').replace(/\b-?Infinity\b|\bNaN\b/g, 'null'));
  // « Unknown » : points interieurs arretes tout pres de l'optimum sans croisement ; la solution sert a placer les modules,
  // le cout qui compte est recalcule ensuite a placement fixe
  if (!/Optimal|Unknown|Time limit|Interrupt/i.test(sol.status) || sol.objective == null) { console.error('HiGHS :', sol.status); process.exit(1); }
  return sol;
}
// bilan d'une solution du programme a placement fixe : debits par voie et cout
function bilan(sol) {
  const b = { local: 0, voisin: 0, trainProduits: 0, brutDirect: 0, trainBruts: 0, wagons: 0, cLocal: 0, cVoisin: 0, cBrut: 0, cTrain: 0, manque: 0, manques: {}, arrivees: 0, prod: {} };
  for (const [v, q] of Object.entries(sol.columns)) {
    const t = v.split('_');
    const fc = (i) => (sans.has(i) ? CU : 1);
    if (t[0] === 'l') { b.local += q; b.cLocal += BELT * LLOC * fc(t[1]) * q; }
    else if (t[0] === 'b') { const m = C[+t[2]], d = t[3][0] === 's' ? sites[+t[3].slice(1)] : C[+t[3]]; b.voisin += q; b.cVoisin += BELT * fc(t[1]) * dist(m, d) * q; }
    else if (t[0] === 'a') { b.voisin += q; b.cVoisin += BELT * fc(t[1]) * dist(sites[+t[2].slice(1)], C[+t[3]]) * q; }
    else if (t[0] === 'r') { const g = gis[+t[1]], d = t[2][0] === 's' ? sites[+t[2].slice(1)] : C[+t[2]]; b.brutDirect += q; b.cBrut += BELT * fc(g.res) * dist(g, d) * q; }
    else if (t[0] === 'm') { if (q > 1e-6) { b.manque += q; b.manques[t[1]] = (b.manques[t[1]] || 0) + q; } }
    else if (t[0] === 'y') { (b.prod[t[1]] = b.prod[t[1]] || {})[t[2]] = q; }
    else if (t[0] === 'e') { const i = t[1]; if (q > 0.01) b.arrivees++; if (bruts.has(i)) b.trainBruts += q; else b.trainProduits += q; b.wagons += q / QCAP[i]; b.cTrain += (WAGON / QCAP[i] + BOUTS + TRAJET) * q; }
  }
  b.cout = b.cLocal + b.cVoisin + b.cBrut + b.cTrain;
  return b;
}
function afficher(titre, b) {
  console.log('== ' + titre + ' : cout ' + M(b.cout) + ' | train ' + M(b.cTrain) + ' (' + b.wagons.toFixed(1) + ' wagons pleins, ' + b.arrivees + ' arrivees) | convoyeurs ' + M(b.cLocal + b.cVoisin + b.cBrut));
  console.log('   produits : ' + E(b.local) + ' /min dans la maille, ' + E(b.voisin) + ' vers une maille voisine, ' + E(b.trainProduits) + ' en train -> rapport train / local ' + (b.trainProduits / Math.max(1, b.local + b.voisin)).toFixed(2));
  console.log('   matieres premieres : ' + E(b.brutDirect) + ' /min par convoyeur, ' + E(b.trainBruts) + ' en train');
  if (b.manque > 0.01) console.log('   MANQUE (non compte dans le cout) : ' + b.manque.toFixed(1) + ' /min -> ' + Object.entries(b.manques).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([i, q]) => i + ' ' + q.toFixed(1)).join(', '));
}
// positions pour le juge : les modules d'une maille en son centre (le juge les etale)
function positions(n, fichier) {
  const ent = D.exemplaires.map((e) => ({ k: 'ex', x: e.x, y: e.y, actif: false })), partiels = [];
  for (const c of classes) {
    let p = 0;
    for (const [m, nb] of [...n[c.k].entries()].sort((a, b) => a[0] - b[0])) for (let q = 0; q < nb; q++) {
      if (p < c.ex.length) { const idx = c.ex[p++]; ent[idx] = { k: 'ex', x: C[m].x, y: C[m].y, actif: true }; }
      else partiels.push({ type: c.type, x: C[m].x, y: C[m].y, debit: c.q }); // module ajoute (au-dela de ceux du plan)
    }
  }
  fs.writeFileSync(fichier, JSON.stringify({ date: new Date().toISOString(), maille: MAILLE, entites: ent, partiels }));
  return partiels.length;
}

// --- amelioration du placement entier par les valeurs duales
function duales(fichier) {
  const so = fichier.replace(/\.lp$/, '-duales.json');
  const r = spawnSync('python', ['-I', S + 'lp_duales.py', fichier, so], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stdout, r.stderr); process.exit(1); }
  const sol = JSON.parse(fs.readFileSync(so, 'utf8').replace(/\b-?Infinity\b|\bNaN\b/g, 'null'));
  if (sol.status !== 'Optimal') { console.error('HiGHS (placement fixe) :', sol.status); process.exit(1); }
  return sol;
}
function ameliorer(n, fichier) {
  // Coups : DEPLACER un module de la maille A vers la maille B, ou AJOUTER un module en B (charge partielle). Gain estime en
  // quantites (premiere version, 21/11/2026 : le prix dual d'un objet suppose valable pour tout le debit du module, aucun
  // deplacement « rentable » ne l'etait vraiment) :
  //   - des sorties posees en B remplacent ce qui arrive en train en B et autour (jusqu'a epuisement de ces arrivees) ;
  //     retirees de A, elles ne coutent rien tant qu'elles partaient en train ou restaient inutilisees, sinon ce qu'elles
  //     servaient autour de A passe en train ;
  //   - des intrants retires de A economisent d'abord ce qui y arrivait en train ; poses en B, ils prennent ce qui est
  //     disponible autour (capacite inutilisee ou partant en train, gisement a portee), le reste arrive en train ;
  //   - une arrivee en train supprimee rapporte --arrivee, une arrivee creee le coute ; un module ajoute coute --prix-module
  //     et ne produit que ce qu'il remplace (sa charge), ses intrants a proportion.
  // Les coups d'un lot sont choisis l'un apres l'autre en tenant ces quantites a jour, puis le cout exact tranche.
  const prixTrain = (i) => WAGON / QCAP[i] + BOUTS + TRAJET;
  const nbModules = () => n.reduce((a, m) => { for (const v of m.values()) a += v; return a; }, 0);
  const N0 = nbModules(), extrasMax = Math.round(EXTRAS_MAX * N0);
  const total = (sol) => { const b = bilan(sol); return b.cout + MANQUE * b.manque + ARRIVEE * b.arrivees + PRIX_MODULE * Math.max(0, nbModules() - N0); };
  const flux = classes.map((c) => ({
    out: Object.entries(c.sorties).filter(([i]) => !sans.has(i)).map(([i, k]) => [i, k * c.q]).filter((x) => x[1] > 1e-9),
    inp: Object.entries(c.t.par).filter(([i]) => !sans.has(i)).map(([i, a]) => [i, a * c.q * fi(i)]).filter((x) => x[1] > 1e-9),
  }));
  // classe type de chaque type (la plus nombreuse) : celle des modules ajoutes ; producteurs de chaque produit (sortie principale)
  const producteurs = {};
  for (const t of types) { const c = t.classes.slice().sort((x, y) => y.ex.length - x.ex.length)[0]; (producteurs[t.t.sortie] = producteurs[t.t.sortie] || []).push(c); }
  const LOC = BELT * LLOC, EPS = 0.01;
  // voisinages tries par cout de convoyeur : mailles a portee (proches), plus les sites fixes (cibles) ; gisements a portee
  for (const m of C) {
    m.proches = [[m.id, LOC], ...m.voisines.map((d) => [d.id, BELT * dist(m, d)])].sort((x, y) => x[1] - y[1]);
    m.cibles = [...m.proches, ...m.sites.map((st) => [st.id, BELT * dist(m, st)])].sort((x, y) => x[1] - y[1]);
  }
  const gisDe = {}; for (const g of gis) { if (sans.has(g.res)) continue; gisDe[g.res] = gisDe[g.res] || C.map(() => []); for (const m of g.mailles) gisDe[g.res][m.id].push([g.id, BELT * dist(g, m)]); }
  for (const i of Object.keys(gisDe)) for (const L of gisDe[i]) L.sort((x, y) => x[1] - y[1]);
  // etat des quantites, relu de la solution : e = arrive en train (maille ou site), o = part en train, libre = capacite inutilisee
  const etat = (sol) => {
    const e = {}, o = {}, util = {}, rg = {}, add = (t, i, k, q) => { (t[i] = t[i] || {})[k] = ((t[i] || {})[k] || 0) + q; };
    for (const [v, q] of Object.entries(sol.columns)) {
      const t = v.split('_');
      if (t[0] === 'e') { if (q > EPS) add(e, t[1], t[2], q); }
      else if (t[0] === 'o') { add(o, t[1], t[2], q); add(util, t[1], t[2], q); }
      else if (t[0] === 'l' || t[0] === 'b') add(util, t[1], t[2], q);
      else if (t[0] === 'r') rg[t[1]] = (rg[t[1]] || 0) + q;
    }
    const libre = {};
    for (const c of classes) for (const [m, nb] of n[c.k]) for (const [i, r] of flux[c.k].out) add(libre, i, m, r * nb);
    for (const i of Object.keys(libre)) for (const m of Object.keys(libre[i])) libre[i][m] = Math.max(0, libre[i][m] - ((util[i] || {})[m] || 0));
    const dispoG = gis.map((g) => Math.max(0, g.q - (rg[g.id] || 0)));
    return { e, o, libre, dispoG };
  };
  const G = (t, i, k) => (t[i] && t[i][k]) || 0;
  // des sorties (objet i, debit r) posees en B : gain, et quantite servie
  const poseSortie = (E, i, r, B, applique) => {
    let g = 0, dispo = r;
    for (const [d, cout] of C[B].cibles) {
      if (dispo <= 1e-9) break;
      const arr = G(E.e, i, d), q = Math.min(dispo, arr); if (q <= 0 || prixTrain(i) <= cout) continue;
      g += q * (prixTrain(i) - cout) + (q >= arr - EPS ? ARRIVEE : 0); dispo -= q;
      if (applique) E.e[i][d] -= q;
    }
    return [g, r - dispo];
  };
  // des intrants (objet j, debit a) poses en B : cout (positif)
  const poseIntrant = (E, j, a, B, applique) => {
    let c = 0, besoin = a;
    if (bruts.has(j)) {
      for (const [x, cout] of (gisDe[j] || [])[B] || []) { if (besoin <= 1e-9) break; const q = Math.min(besoin, E.dispoG[x]); if (q <= 0) continue; c += q * cout; besoin -= q; if (applique) E.dispoG[x] -= q; }
    } else {
      for (const [d, cout] of C[B].proches) {
        if (besoin <= 1e-9) break;
        const lib = Math.min(besoin, G(E.libre, j, d)); besoin -= lib;
        const tro = Math.min(besoin, G(E.o, j, d)); besoin -= tro;
        c += (lib + tro) * cout;
        if (applique) { if (lib) E.libre[j][d] -= lib; if (tro) E.o[j][d] -= tro; }
      }
    }
    if (besoin > EPS) { c += besoin * prixTrain(j) + (G(E.e, j, B) <= EPS ? ARRIVEE : 0); if (applique) { E.e[j] = E.e[j] || {}; E.e[j][B] = (E.e[j][B] || 0) + besoin; } }
    return c;
  };
  // gain du deplacement d'un module de la classe c de A vers B
  const gain = (E, c, A, B, applique) => {
    const fl = flux[c.k];
    let g = 0;
    for (const [i, r] of fl.out) {
      let reste = r;
      const lib = Math.min(reste, G(E.libre, i, A)); reste -= lib;
      const tr = Math.min(reste, G(E.o, i, A)); reste -= tr;
      if (reste > EPS) g -= reste * (prixTrain(i) - LOC) + (G(E.e, i, A) <= EPS ? ARRIVEE : 0);
      if (applique) { if (lib) E.libre[i][A] -= lib; if (tr) E.o[i][A] -= tr; if (reste > EPS) { E.e[i] = E.e[i] || {}; E.e[i][A] = (E.e[i][A] || 0) + reste; } } // ce qu'il servait autour arrive desormais en train
      const [gs, servi] = poseSortie(E, i, r, B, applique);
      g += gs;
      if (applique && r - servi > 0) { E.libre[i] = E.libre[i] || {}; E.libre[i][B] = (E.libre[i][B] || 0) + r - servi; }
    }
    for (const [j, a] of fl.inp) {
      const arr = G(E.e, j, A), tr = Math.min(a, arr);
      g += tr * prixTrain(j) + (a - tr) * LOC + (tr > 0 && tr >= arr - EPS ? ARRIVEE : 0);
      if (applique) { if (tr) E.e[j][A] -= tr; if (a - tr > 0 && !bruts.has(j)) { E.libre[j] = E.libre[j] || {}; E.libre[j][A] = (E.libre[j][A] || 0) + a - tr; } } // l'offre locale qu'il prenait redevient libre
      g -= poseIntrant(E, j, a, B, applique);
    }
    return g;
  };
  // gain de l'ajout d'un module de la classe c en B, a la charge que sa sortie principale peut remplacer
  const ajout = (E, c, B, applique) => {
    const fl = flux[c.k]; if (!fl.out.length) return -Infinity;
    const [i0, r0] = fl.out[0];
    const charge = Math.min(1, poseSortie(E, i0, r0, B, false)[1] / r0);
    if (charge <= 1e-4) return -Infinity;
    let g = -PRIX_MODULE;
    for (const [i, r] of fl.out) {
      const [gs, servi] = poseSortie(E, i, r * charge, B, applique);
      g += gs;
      if (applique) { E.libre[i] = E.libre[i] || {}; E.libre[i][B] = (E.libre[i][B] || 0) + r - servi; } // capacite restante du module ajoute
    }
    for (const [j, a] of fl.inp) g -= poseIntrant(E, j, a * charge, B, applique);
    return g;
  };
  const bouge = (k, a, b) => { const m = n[k]; if (a != null) { m.set(a, m.get(a) - 1); if (!m.get(a)) m.delete(a); } if (b != null) m.set(b, (m.get(b) || 0) + 1); };
  const fait1 = (x, E, applique) => (x.A == null ? ajout(E, x.c, x.B, applique) : gain(E, x.c, x.A, x.B, applique));
  ecrire(fichier, n);
  let sol = duales(fichier), cout = total(sol), lot = LOT, faits = 0, ajoutes = 0;
  const t1 = Date.now(), depart = cout;
  console.log('amelioration : depart', M(cout), '(cout du modele + ' + (ARRIVEE / 1e6) + ' M par arrivee en train + ' + (PRIX_MODULE / 1e6) + ' M par module ajoute)');
  for (let tour = 1; tour <= AMELIORE && (Date.now() - t1) / 1000 < TEMPS_AMELIORE; tour++) {
    const E0 = etat(sol), coups = [];
    // meilleur deplacement de chaque (classe, maille occupee)
    for (const c of classes) for (const [A, nb] of n[c.k]) {
      if (!(nb > 0)) continue;
      let best = null;
      for (const B of C) { if (B.id === A) continue; const g = gain(E0, c, A, B.id, false); if (!best || g > best.g) best = { c, A, B: B.id, g }; }
      if (best && best.g > 1) coups.push(best);
    }
    // ajouts : un producteur la ou un produit arrive en train (pour un site fixe : dans la maille la plus proche)
    if (nbModules() - N0 < extrasMax) for (const i of Object.keys(E0.e)) for (const d of Object.keys(E0.e[i])) {
      if (!(E0.e[i][d] > EPS) || !producteurs[i]) continue;
      const B = d[0] === 's' ? (C.filter((m) => m.sites.some((st) => st.id === d)).sort((x, y) => dist(x, sites[+d.slice(1)]) - dist(y, sites[+d.slice(1)]))[0] || {}).id : +d;
      if (B == null) continue;
      for (const c of producteurs[i]) { const g = ajout(E0, c, B, false); if (g > 1) coups.push({ c, A: null, B, g }); }
    }
    if (!coups.length) { console.log('   amelioration : plus aucun coup rentable au tour', tour); break; }
    coups.sort((x, y) => y.g - x.g);
    // lot : dans l'ordre, chaque coup reevalue dans l'etat mis a jour par les precedents
    const fait = [], max = Math.max(1, Math.floor(lot));
    let nouveaux = 0;
    for (const x of coups) {
      if (fait.length >= max) break;
      if (x.A == null && nbModules() - N0 + nouveaux >= extrasMax) continue;
      if (fait1(x, E0, false) <= 1) continue;
      fait1(x, E0, true); fait.push(x); if (x.A == null) nouveaux++;
    }
    for (const x of fait) bouge(x.c.k, x.A, x.B);
    ecrire(fichier, n);
    const sol2 = duales(fichier), cout2 = total(sol2);
    if (cout2 < cout - 1) {
      sol = sol2; cout = cout2; faits += fait.length - nouveaux; ajoutes += nouveaux; lot = Math.min(300, lot * 1.3);
      const b = bilan(sol);
      console.log('   amelioration', tour, ':', M(cout), '| modele', M(b.cout), '| arrivees', b.arrivees, '| ' + (fait.length - nouveaux) + ' deplacements, ' + nouveaux + ' ajouts (' + faits + ' et ' + ajoutes + ' en tout)');
    } else {
      for (const x of fait) bouge(x.c.k, x.B, x.A);
      if (max <= 1) { console.log('   amelioration : le meilleur coup ne gagne plus rien au tour', tour, '(' + coups.length + ' candidats)'); break; }
      lot = max / 2;
    }
  }
  // modules restes a l'arret : retires (la production d'une classe dans une maille demande moins de modules qu'il n'y en a)
  ecrire(fichier, n);
  sol = duales(fichier);
  const prod = bilan(sol).prod;
  let retires = 0;
  for (const c of classes) for (const [m, nb] of [...n[c.k]]) {
    const faut = Math.ceil(((prod[c.k] || {})[m] || 0) / c.q - 1e-6);
    if (faut < nb) { retires += nb - faut; if (faut > 0) n[c.k].set(m, faut); else n[c.k].delete(m); }
  }
  ecrire(fichier, n);
  const bf = bilan(duales(fichier));
  console.log('amelioration :', M(depart), '->', M(cout), '| ' + faits + ' deplacements, ' + ajoutes + ' modules ajoutes, ' + retires + ' modules a l\'arret retires | modules', N0, '->', nbModules(), '| en', Math.round((Date.now() - t1) / 1000), 's');
  return bf;
}

console.log('debut :', new Date().toISOString());
console.log('modules facultatifs :', types.filter((t) => t.opt).map((t) => t.type.split('|').pop() + ' ' + t.compte).join(', '));
console.log('types de modules', types.length, '(' + classes.length + ' sortes par debit) | modules', D.exemplaires.length, '| produits', produits.size, '| matieres premieres', bruts.size, '| mailles', C.length, '(' + MAILLE + ' m) | gisements', gis.length, '| sites fixes', sites.length);
const t0 = Date.now();
// calage : le plan actuel dans ce modele
{
  const f = S + 'une-passe-lp-' + NOM + '-actuel.lp', t = ecrire(f, actuel);
  afficher('plan actuel dans ce modele (' + t.colonnes + ' colonnes)', bilan(resoudre(f, 600)));
}
if (MODE !== 'evalue') {
  const f = S + 'une-passe-lp-' + NOM + '.lp', t = ecrire(f, null);
  console.log('programme :', t.colonnes, 'colonnes de flux,', types.length * C.length, 'de placement,', t.lignes, 'lignes | resolution (' + TEMPS + ' s au plus)...');
  const sol = resoudre(f, TEMPS, OPTIONS, arg('reprise', 0)); // --reprise 1 : reprend la relaxation deja resolue pour ce nom
  console.log('HiGHS :', sol.status, '| objectif (borne, productions fractionnaires)', M(sol.objective), '| en', Math.round((Date.now() - t0) / 1000), 's');
  // arrondi en modules entiers : par type, chaque module (gros debits d'abord) va dans la maille ou il reste le plus de
  // production a placer ; type facultatif : le nombre de modules impose
  const n = classes.map(() => new Map());
  for (const t of types) {
    const reste = C.map((m) => { const v = sol.columns['p_' + t.ti + '_' + m.id] || 0; return v > 1e-3 ? v : 0; }); // sous 0,001 /min : poussiere des points interieurs
    let places = 0;
    const ex = t.classes.flatMap((c) => c.ex.map(() => c)).sort((a, b) => b.q - a.q);
    for (const c of ex) {
      if (t.opt && places >= t.compte) break;
      let best = 0; for (let m = 1; m < reste.length; m++) if (reste[m] > reste[best]) best = m;
      n[c.k].set(best, (n[c.k].get(best) || 0) + 1); reste[best] -= c.q; places++;
    }
  }
  const parMaille = C.map(() => 0); for (const m of n) for (const [k, v] of m) parMaille[k] += v;
  console.log('placement :', parMaille.reduce((a, x) => a + x, 0), 'modules dans', parMaille.filter((x) => x > 0).length, 'mailles | la plus chargee :', Math.max(...parMaille), 'modules | mediane', parMaille.filter((x) => x > 0).sort((a, b) => a - b)[Math.floor(parMaille.filter((x) => x > 0).length / 2)]);
  // cout du placement entier, a placement fixe
  const ff = S + 'une-passe-lp-' + NOM + '-fixe.lp'; ecrire(ff, n);
  afficher('plan en une passe (modules entiers, apres arrondi)', bilan(resoudre(ff, 600)));
  if (AMELIORE > 0) afficher('plan en une passe (apres amelioration)', ameliorer(n, ff));
  const nPartiels = positions(n, S + 'une-passe-sol-' + NOM + '.json');
  if (nPartiels) console.log('modules ajoutes au-dela du plan (liste « partiels ») :', nPartiels);
  console.log('ecrit', 'une-passe-sol-' + NOM + '.json', '-> node juge.js --nom ' + NOM + ' --solution une-passe-sol-' + NOM + '.json');
}
