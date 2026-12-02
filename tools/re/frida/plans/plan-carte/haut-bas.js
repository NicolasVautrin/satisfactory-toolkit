// Placement « du haut vers le bas » (utilisateur, 23/11/2026 : « et si on convertissait les intrants pour chaque module en
// ressources brutes, puis qu'on inverse l'ordre de placement, on commence par les plus elabores, puis le niveau de dessous se
// positionnerait en fonction de ses intrants et du debouche de ses extrants. chaque module ne reserve des gisements que ce que
// sa recette consomme » ; « on est d'accord que tu n'ecrases pas ce qui a ete fait, c'est vraiment une autre approche »).
// Autre approche que une-passe-lp.js : aucun fichier existant n'est modifie, les resultats sortent sous --nom (defaut hb1).
//
// Constat qui la motive (up-ns1c-cj) : le plan paie des liaisons, pas du transport (88 wagons de solides pour 15 wagons pleins,
// 95 paires de poles reliees pour 31 poles, une gare par wagon). Le critere de placement est donc le nombre de wagons crees
// entre poles, pas la distance x le debit (qui recolle chaque etape a son gisement et redonne le plan actuel).
//
// Methode (gloutonne, sans solveur ; sert aussi de depart a un programme en nombres entiers par niveau) :
//   1. modules : ceux du plan de reference (--modules, exemplaires actifs + partiels), a leur charge dans la note --charges ;
//      seules les positions changent, la comparaison porte donc sur le transport ;
//   2. empreinte : chaque objet converti en ressources brutes (objets sortis par plusieurs types : au prorata de leur
//      production ; un coproduit ne porte rien) ;
//   3. ordre : un type se place apres tous ses consommateurs (hauteur = plus long chemin jusqu'a un produit final) ; a hauteur
//      egale, la plus grosse empreinte d'abord ;
//   4. placement d'un module dans une maille de --maille m (candidates : a moins de --marge d'un gisement ou d'un site fixe) :
//      cout = debouche de ses sorties (demandes deja posees, les plus proches d'abord : convoyeur jusqu'a --rayon, sinon wagon
//      entre poles) + ressources brutes de SA recette (gisements les plus proches ayant du reste ; il ne reserve que cela)
//      + prevision pour ses intrants fabriques : chaque ressource de leur empreinte absente a moins de --portee-empreinte
//      coute une liaison (--partage x une liaison si le pole l'attend deja : la liaison sera partagee) ;
//   5. pole = mailles a moins de --pole m d'un centre ; un wagon de plus entre deux poles coute --lien (gare + wagon), compte
//      par (origine, destination, solides | un fluide) au plafond du quai ; radioactif (sansTrain) : convoyeur seul jusqu'a --ru.
// HARDCODE (estimations, pas des mesures) : --lien 3,5 M = une gare (3 M) + un wagon (0,5 M) du juge, puisque les tournees
// donnent une gare par wagon ; --partage 0,2 ; --portee-empreinte 1 000 m ; bouts de convoyeur d'un flux en train 150 m ;
// capacite d'une maille --machines 1 800 (350 x 350 m a 400 m2 par pile de 6 machines, l'etalement du juge).
//   node haut-bas.js [--nom hb1] [--donnees une-passe-ns-fer.json] [--modules une-passe-sol-ns1.json] [--charges up-ns1c-cj]
// Ecrit une-passe-sol-<nom>.json (positions, lu par juge.js --solution) et haut-bas-<nom>.json (poles, liaisons prevues).
// Le plan obtenu se note comme les autres : juge.js --nom <nom> --solution une-passe-sol-<nom>.json, puis tournees.js.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = arg('nom', 'hb1');
const MAILLE = arg('maille', 350), MARGE = arg('marge', 550), RAYON = arg('rayon', 700), RU = arg('ru', 4500), CU = arg('uranium', 0.1);
const BELT = arg('belt', 0.5), TRAIN = arg('train', 0.05), LLOC = arg('local', 126), BOUT = arg('bout', 150);
const LIEN = arg('lien', 3.5e6), PARTAGE = arg('partage', 0.2), RE = arg('portee-empreinte', 1000), DPOLE = arg('pole', 350);
const CAPM = arg('machines', 1800), CHARGE_MIN = arg('charge-min', 0.02), MANQ = arg('manque', 1e5);
const FICHIER = S + 'une-passe-sol-' + NOM + '.json';
// ne jamais ecraser une solution venue d'une autre methode
if (fs.existsSync(FICHIER) && JSON.parse(fs.readFileSync(FICHIER, 'utf8')).methode !== 'haut-bas') { console.error('refus :', FICHIER, 'existe et ne vient pas de haut-bas.js ; choisir un autre --nom'); process.exit(1); }
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe-ns-fer.json'), 'utf8'));
// --affectation bassins-<nom>.json (bassins-lp.js) : le nombre de modules de chaque type dans chaque bassin est deja decide ;
// ce programme ne fait plus que poser chaque module dans une maille de son bassin (a moins de --rayon-pose m du centre : deux
// modules d'un bassin restent a portee de convoyeur l'un de l'autre), dans le meme ordre du sink vers les gisements. Tous les
// modules sortent alors en « partiels » (type, position, debit du module), les exemplaires du plan de reference sont eteints.
const AFFECT = arg('affectation', ''), AFF = AFFECT ? JSON.parse(fs.readFileSync(S + AFFECT, 'utf8')) : null, DB = arg('rayon-pose', 350);
const REF = AFF ? null : JSON.parse(fs.readFileSync(S + arg('modules', 'une-passe-sol-ns1.json'), 'utf8'));
const CH = arg('charges', 'up-ns1c-cj');
const ETAT = !AFF && CH && CH !== '0' ? JSON.parse(fs.readFileSync(S + 'juge-' + CH + '-etat.json', 'utf8')) : null;
const P = MAILLE * 100, M = (v) => (v / 1e6).toFixed(1) + ' M', E = (v) => Math.round(v).toLocaleString('fr');
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const dm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100; // metres
const QCAP = D.quais, FLUIDE = new Set(D.fluides), SANS = new Set(D.sansTrain);
const PRODUITS = new Set(); for (const t of Object.values(D.types)) { PRODUITS.add(t.sortie); for (const c of Object.keys(t.coproduits || {})) PRODUITS.add(c); }
const sorties = (t) => [[t.sortie, 1], ...Object.entries(t.coproduits || {})];

// --- 1. modules du plan de reference, a leur charge
const N0 = D.exemplaires.length, mods = [];
if (AFF) {
  for (const x of AFF.modules) for (let j = 0; j < x.n; j++) mods.push({ type: x.type, debit: x.debit, t: D.types[x.type], charge: x.charge, p: x.debit * Math.max(x.charge, CHARGE_MIN), bassin: x.bassin });
} else {
  let k = 0;
  for (const e of REF.entites) { if (e.k !== 'ex') continue; const idx = k++; if (e.actif) mods.push({ idx, type: D.exemplaires[idx].type, debit: D.exemplaires[idx].debit }); }
  (REF.partiels || []).forEach((e, j) => mods.push({ idx: N0 + j, partiel: j, type: e.type, debit: e.debit }));
  for (const m of mods) { m.t = D.types[m.type]; m.charge = ETAT ? (ETAT.meilleur.cols['x_' + m.idx] || 0) : 1; m.p = m.debit * Math.max(m.charge, CHARGE_MIN); }
}
const typesUtil = [...new Set(mods.map((m) => m.type))];

// --- 2. empreinte en ressources brutes par unite d'objet (point fixe ; prorata des productions)
const EMP = {};
{
  const sources = {};
  for (const m of mods) {
    (sources[m.t.sortie] = sources[m.t.sortie] || []).push({ t: m.t, q: m.p, principal: true });
    for (const [c, r] of Object.entries(m.t.coproduits || {})) (sources[c] = sources[c] || []).push({ t: m.t, q: m.p * r, principal: false });
  }
  for (const i of PRODUITS) EMP[i] = {};
  for (let tour = 0; tour < 60; tour++) {
    const N = {};
    for (const i of PRODUITS) {
      const L = sources[i] || [], tot = L.reduce((s, x) => s + x.q, 0) || 1, e = {};
      for (const x of L) if (x.principal) for (const [k, v] of Object.entries(x.t.par)) {
        const w = x.q / tot * v;
        if (!PRODUITS.has(k)) e[k] = (e[k] || 0) + w; else for (const [r, u] of Object.entries(EMP[k])) e[r] = (e[r] || 0) + w * u;
      }
      N[i] = e;
    }
    for (const i of PRODUITS) EMP[i] = N[i];
  }
}
const empType = (t) => { const e = {}; for (const [k, v] of Object.entries(t.par)) { if (!PRODUITS.has(k)) e[k] = (e[k] || 0) + v; else for (const [r, u] of Object.entries(EMP[k])) e[r] = (e[r] || 0) + v * u; } return e; };

// --- 3. ordre : un type apres tous ses consommateurs
const haut = {};
{
  const cons = {};
  for (const a of typesUtil) { const outs = new Set(sorties(D.types[a]).map((x) => x[0])); cons[a] = typesUtil.filter((b) => b !== a && Object.keys(D.types[b].par).some((i) => outs.has(i))); }
  const boucles = [];
  const H = (a, pile) => {
    if (haut[a] != null) return haut[a];
    if (pile.has(a)) { boucles.push(a); return 0; }
    pile.add(a); const h = cons[a].length ? 1 + Math.max(...cons[a].map((b) => H(b, pile))) : 0; pile.delete(a);
    return (haut[a] = h);
  };
  for (const a of typesUtil) H(a, new Set());
  if (boucles.length) console.log('boucles entre types (ordre approche) :', [...new Set(boucles)].map((a) => D.types[a].nom).join(', '));
}
const poids = {}; for (const a of typesUtil) { const t = D.types[a]; poids[a] = Object.values(empType(t)).reduce((s, v) => s + v, 0) * t.module; }
mods.sort((a, b) => haut[a.type] - haut[b.type] || poids[b.type] - poids[a.type] || (a.type < b.type ? -1 : a.type > b.type ? 1 : 0) || b.p - a.p);

// --- 4. mailles candidates, gisements, sites fixes
const cells = [];
{
  const vus = new Map(), r = Math.ceil(MARGE / MAILLE) + 1;
  for (const g of [...D.gisements, ...D.fixes]) {
    const i0 = Math.floor(g.x / P), j0 = Math.floor(g.y / P);
    for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) {
      const x = (i + 0.5) * P, y = (j + 0.5) * P;
      if (Math.hypot(g.x - x, g.y - y) <= MARGE * 100 && !vus.has(i + ',' + j)) { vus.set(i + ',' + j, 1); cells.push({ id: cells.length, i, j, x, y, machines: 0, modules: 0, proches: {} }); }
    }
  }
  // mailles autour du centre de chaque bassin (--affectation), meme hors de la marge des gisements
  if (AFF) for (const b of AFF.bassins) {
    const i0 = Math.floor(b.x / P), j0 = Math.floor(b.y / P), rb = Math.ceil(DB / MAILLE) + 1;
    for (let i = i0 - rb; i <= i0 + rb; i++) for (let j = j0 - rb; j <= j0 + rb; j++) {
      const x = (i + 0.5) * P, y = (j + 0.5) * P;
      if (Math.hypot(b.x - x, b.y - y) <= DB * 100 + 1 && !vus.has(i + ',' + j)) { vus.set(i + ',' + j, 1); cells.push({ id: cells.length, i, j, x, y, machines: 0, modules: 0, proches: {} }); }
    }
  }
}
// mailles permises a un module d'un bassin : de la plus proche du centre a la plus lointaine
const maillesDe = AFF ? AFF.bassins.map((b) => cells.map((c) => ({ c, d: dm(c, b) })).sort((x, y) => x.d - y.d)) : null;
const gis = D.gisements.filter((g) => g.q > 0).map((g) => ({ res: g.res, x: g.x, y: g.y, q: g.q, rem: g.q }));
for (const f of D.fixes) for (const [i, q] of Object.entries(f.offres || {})) if (q > 1e-9) gis.push({ res: i, x: f.x, y: f.y, q, rem: q, site: f.nom });
gis.forEach((g, k) => { g.id = k; g.pv = -1; });
const gisPar = {}; for (const g of gis) (gisPar[g.res] = gisPar[g.res] || []).push(g);
const proches = (c, r) => c.proches[r] || (c.proches[r] = (gisPar[r] || []).map((g) => ({ g, dist: dm(g, c) })).sort((a, b) => a.dist - b.dist));
// demandes posees (par objet) : sites fixes au depart, puis les intrants fabriques de chaque module place
const dem = {};
for (const f of D.fixes) for (const [i, q] of Object.entries(f.demandes || {})) if (q > 1e-9) (dem[i] = dem[i] || []).push({ x: f.x, y: f.y, q, q0: q, pole: -1, quoi: f.nom });

// --- 5. poles et liaisons
const poles = []; let version = 0;
// (--affectation : les poles sont les bassins, un point appartient au plus proche)
const poleDe = (x, y, R) => { let b = -1, bd = AFF ? Infinity : R; for (let k = 0; k < poles.length; k++) { const d = Math.hypot(poles[k].x - x, poles[k].y - y) / 100; if (d <= bd) { bd = d; b = k; } } return b; };
const creerPole = (x, y) => { poles.push({ x, y, attendu: new Set(), modules: 0, machines: 0 }); version++; return poles.length - 1; };
const centreMaille = (p) => ({ x: (Math.floor(p.x / P) + 0.5) * P, y: (Math.floor(p.y / P) + 0.5) * P });
const poleGis = (g) => { if (g.pv !== version) { g.pv = version; g.pole = poleDe(g.x, g.y, RAYON); } return g.pole; };
if (AFF) for (const b of AFF.bassins) creerPole(b.x, b.y);
const liens = new Map(); // « a>b|sorte » -> wagons (fraction), a et b = numeros de pole
const bilan = { belt: 0, train: 0, manque: 0, cBelt: 0, cTrain: 0 };

function evaluer(m, c, commit) {
  const t = m.t, tmp = new Map();
  let pc = poleDe(c.x, c.y, DPOLE);
  if (commit && pc < 0) pc = creerPole(c.x, c.y);
  const kc = pc >= 0 ? 'p' + pc : 'c' + c.id, posC = pc >= 0 ? poles[pc] : c;
  let cout = pc >= 0 ? dm(c, poles[pc]) : 0; // a cout egal, la maille la plus proche du centre du pole
  const wagon = (ka, pa, kb, pb, i, q) => { // cout marginal de q objets/min de plus du pole a vers le pole b
    const key = ka + '>' + kb + '|' + (FLUIDE.has(i) ? 'f' + i : 's'), cap = QCAP[i] || 1600;
    const F0 = (liens.get(key) || 0) + (tmp.get(key) || 0), F1 = F0 + q / cap;
    tmp.set(key, (tmp.get(key) || 0) + q / cap);
    if (commit) { liens.set(key, (liens.get(key) || 0) + q / cap); bilan.train += q; }
    const v = LIEN * (0.5 * (Math.ceil(F1 - 1e-9) - Math.ceil(F0 - 1e-9)) + 0.5 * (F1 - F0)) + TRAIN * q * dm(pa, pb) + BELT * q * 2 * BOUT;
    if (commit) bilan.cTrain += v;
    return v;
  };
  const convoyeur = (i, d, q) => { const v = BELT * (SANS.has(i) ? CU : 1) * Math.max(d, LLOC) * q; if (commit) { bilan.belt += q; bilan.cBelt += v; } return v; };
  // debouche des sorties : demandes les plus proches d'abord
  for (const [o, taux] of sorties(t)) {
    let q = m.p * taux; const L = dem[o]; if (!L) continue;
    const ordre = []; for (const d of L) if (d.q > 1e-9) ordre.push({ d, dist: dm(d, c) });
    ordre.sort((a, b) => a.dist - b.dist);
    for (const { d, dist } of ordre) {
      if (q <= 1e-9) break;
      const x = Math.min(q, d.q);
      if (SANS.has(o)) { if (dist > RU) break; cout += convoyeur(o, dist, x); }
      else if (dist <= RAYON || d.pole < 0 || (pc >= 0 && d.pole === pc)) cout += convoyeur(o, dist, x);
      else cout += wagon(kc, posC, 'p' + d.pole, poles[d.pole], o, x);
      q -= x; if (commit) d.q -= x;
    }
  }
  // ressources brutes de la recette : gisements les plus proches ayant du reste (seule reservation du module)
  for (const [r, a] of Object.entries(t.par)) {
    if (PRODUITS.has(r)) continue;
    let q = a * m.p; if (q <= 1e-9) continue;
    for (const { g, dist } of proches(c, r)) {
      if (q <= 1e-9) break; if (g.rem <= 1e-9) continue;
      const x = Math.min(q, g.rem);
      if (SANS.has(r)) { if (dist > RU) break; cout += convoyeur(r, dist, x); }
      else if (dist <= RAYON) cout += convoyeur(r, dist, x);
      else {
        let pg = poleGis(g);
        if (commit && pg < 0) { const p = centreMaille(g); pg = creerPole(p.x, p.y); }
        if (pg >= 0 && pg === pc) cout += convoyeur(r, dist, x);
        else cout += wagon(pg >= 0 ? 'p' + pg : 'g' + Math.floor(g.x / P) + ',' + Math.floor(g.y / P), pg >= 0 ? poles[pg] : g, kc, posC, r, x);
      }
      q -= x; if (commit) g.rem -= x;
    }
    if (q > 1e-9) { cout += MANQ * q; if (commit) bilan.manque += q; }
  }
  // prevision pour les intrants fabriques : ressources de leur empreinte absentes sur place
  const besoin = {};
  if (!AFF) for (const [k, a] of Object.entries(t.par)) if (PRODUITS.has(k)) for (const [r, u] of Object.entries(EMP[k])) if (!SANS.has(r)) besoin[r] = (besoin[r] || 0) + a * m.p * u;
  for (const [r, q] of Object.entries(besoin)) {
    let dispo = 0; for (const { g, dist } of proches(c, r)) { if (dist > RE) break; dispo += g.rem; }
    if (dispo >= q) continue;
    cout += (1 - dispo / q) * (pc >= 0 && poles[pc].attendu.has(r) ? PARTAGE : 1) * LIEN;
    if (commit) poles[pc].attendu.add(r);
  }
  if (commit) {
    for (const [k, a] of Object.entries(t.par)) if (PRODUITS.has(k) && a * m.p > 1e-9) (dem[k] = dem[k] || []).push({ x: c.x, y: c.y, q: a * m.p, q0: a * m.p, pole: pc, quoi: t.nom });
    c.machines += t.machines || 6; c.modules++; poles[pc].modules++; poles[pc].machines += t.machines || 6;
    m.x = c.x; m.y = c.y; m.pole = pc;
  }
  return cout;
}

// --- 6. placement
const t0 = Date.now(); let estime = 0, courant = null, nType = 0, debordes = 0;
const finType = () => { if (courant) console.log('  h' + haut[courant.type], courant.t.nom.padEnd(46).slice(0, 46), String(nType).padStart(4), 'modules | poles', String(poles.length).padStart(3), '| wagons prevus', [...liens.values()].reduce((s, f) => s + Math.ceil(f - 1e-9), 0)); };
for (const m of mods) {
  if (!courant || courant.type !== m.type) { finType(); courant = m; nType = 0; }
  nType++;
  let best = null, bc = Infinity;
  if (AFF) {
    // mailles du bassin a moins de --rayon-pose ; si elles sont pleines, on elargit maille par maille
    const L = maillesDe[m.bassin]; let rayon = DB + 1;
    for (;;) {
      for (const { c, d } of L) { if (d > rayon) break; if (c.machines + (m.t.machines || 6) > CAPM) continue; const v = evaluer(m, c, false); if (v < bc) { bc = v; best = c; } }
      if (best || rayon > 5000) break;
      rayon += MAILLE;
    }
    if (best && dm(best, AFF.bassins[m.bassin]) > DB + 1) debordes++;
  } else for (const c of cells) {
    if (c.machines + (m.t.machines || 6) > CAPM) continue;
    const v = evaluer(m, c, false);
    if (v < bc) { bc = v; best = c; }
  }
  if (!best) { console.error('aucune maille libre pour', m.t.nom); process.exit(1); }
  estime += evaluer(m, best, true);
}
finType();

// --- 7. bilan et fichiers
const wagons = [...liens.entries()].map(([k, f]) => { const [ab, sorte] = k.split('|'), [a, b] = ab.split('>').map((x) => +x.slice(1)); return { a, b, sorte, f, n: Math.ceil(f - 1e-9) }; });
const nW = wagons.reduce((s, w) => s + w.n, 0), paires = new Set(wagons.map((w) => [w.a, w.b].sort((x, y) => x - y).join('-')));
const actifs = poles.map((p, k) => ({ k, ...p })).filter((p) => p.modules > 0);
const reste = {}; for (const [o, L] of Object.entries(dem)) { const q = L.reduce((s, d) => s + d.q, 0); if (q > 1) reste[o] = Math.round(q); }
console.log('\nplan', NOM, ':', mods.length, 'modules places en', Math.round((Date.now() - t0) / 1000), 's |', cells.filter((c) => c.modules).length, 'mailles occupees sur', cells.length);
console.log('poles', poles.length, '(' + actifs.length + ' avec des modules, ' + (poles.length - actifs.length) + ' de gisements seuls) | paires de poles reliees', paires.size, '| wagons prevus', nW, '(' + wagons.filter((w) => w.sorte !== 's').reduce((s, w) => s + w.n, 0) + ' de fluide) | remplissage moyen', Math.round(100 * wagons.reduce((s, w) => s + w.f, 0) / Math.max(1, nW)) + ' %');
console.log('flux prevus :', E(bilan.belt), '/min par convoyeur (' + M(bilan.cBelt) + '),', E(bilan.train), '/min en train (' + M(bilan.cTrain) + ') | ressources brutes introuvables', E(bilan.manque), '/min | cout estime', M(estime));
console.log('demandes restees sans fournisseur (objets/min) :', Object.keys(reste).length ? JSON.stringify(reste) : 'aucune');
console.log('plus gros poles :'); for (const p of actifs.sort((a, b) => b.machines - a.machines).slice(0, 12)) console.log('  ', card(p).padEnd(10), String(p.modules).padStart(4), 'modules', String(p.machines).padStart(6), 'machines | arrivees prevues :', [...p.attendu].join(', ') || '-');
const ent = D.exemplaires.map((e) => ({ k: 'ex', x: e.x, y: e.y, actif: false }));
const partiels = AFF ? mods.map((m) => ({ type: m.type, x: m.x, y: m.y, debit: m.debit })) : (REF.partiels || []).map((e) => ({ type: e.type, x: e.x, y: e.y, debit: e.debit }));
if (AFF) console.log('affectation', AFFECT, ':', mods.length, 'modules poses dans leur bassin |', debordes, 'poses au-dela de', DB, 'm du centre (mailles pleines)');
else for (const m of mods) { if (m.partiel != null) { partiels[m.partiel].x = m.x; partiels[m.partiel].y = m.y; } else ent[m.idx] = { k: 'ex', x: m.x, y: m.y, actif: true }; }
fs.writeFileSync(FICHIER, JSON.stringify({ date: new Date().toISOString(), methode: 'haut-bas', affectation: AFFECT || null, maille: MAILLE, entites: ent, partiels }));
fs.writeFileSync(S + 'haut-bas-' + NOM + '.json', JSON.stringify({
  plan: NOM, date: new Date().toISOString(), parametres: { MAILLE, MARGE, RAYON, RU, CU, BELT, TRAIN, LLOC, BOUT, LIEN, PARTAGE, RE, DPOLE, CAPM, CHARGE_MIN }, modules: mods.length,
  poles: poles.map((p, k) => ({ k, x: p.x, y: p.y, modules: p.modules, machines: p.machines, attendu: [...p.attendu] })), wagons, estime, bilan, reste,
  ordre: typesUtil.map((a) => ({ type: a, nom: D.types[a].nom, hauteur: haut[a], empreinte: Math.round(poids[a]) })).sort((x, y) => x.hauteur - y.hauteur || y.empreinte - x.empreinte),
}));
console.log('ecrit une-passe-sol-' + NOM + '.json et haut-bas-' + NOM + '.json');
