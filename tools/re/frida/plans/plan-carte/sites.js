// Sites par barycentres, du sink vers les gisements (utilisateur, 24/11/2026 : « dans un premier temps j'essayerais d'etablir
// une espece de barycentre des ressources primaires necessaires aux sites centraux », « pour le niveau inferieur [...] est-ce
// qu'on peut prolonger cette notion de barycentre sans imposer un site central ? », puis, apres mes essais module par module
// (proche.js : 253 petits sites, troncs vides a 79 %) : « pour moi il faut que tu reprennes l'idee des barycentres »).
// Suite de barycentres.js. Aucun fichier existant n'est modifie.
//
//   1. sites centraux : un par production qui part au sink (bloc quantique, systemes directeurs, carburant pour fusees), au
//      barycentre de ses ressources primaires (barycentres-<--bary>.json) ; nucleaire : aux centrales, fixe ;
//   2. sous chaque site central, un site secondaire par produit de sa chaine : il fabrique tout ce produit pour ce site
//      central (quantites deroulees depuis la production du plan de reference ; objets sortis par plusieurs types : au
//      prorata ; un coproduit fournit sa part depuis le 27/11/2026, --coproduits non : rien, approximation de
//      barycentres.js) ;
//   3. chaque site va au point qui minimise ses lignes : somme (lignes x distance) vers les sites qu'il sert, ceux qui le
//      servent et ses gisements. Poids d'un lien = nombre de lignes (convoyeur Mk6 1 200 /min, tuyau Mk2 600 m3/min) :
//      « un belt mk6 qui transporte 12/min doit couter tres cher », un lien mince tire autant qu'un lien plein
//      (--poids debit : au debit). Les gisements sont partages entre tous les sites, au plus proche d'abord ; on alterne
//      partage et deplacement jusqu'a ce que plus rien ne bouge ;
//   4. deux sites a moins de --groupe m n'en font qu'un ; modules d'un site = production / debit du module, arrondi au-dessus.
// Mesure : km de lignes = part utile (debit / capacite x distance) + part vide (le gap a l'optimum x distance), lignes
// mixtes entre sites pour les liens d'un saut (--saut 700 m), reseau de troncs (troncs.js) au-dela.
//   node sites.js [--nom s1] [--note up-ns1c-cj] [--bary b1] [--poids lignes|debit] [--groupe 150] [--troncs libre|prises|aucun]
//      [--coproduits oui|non] [--epingle "id=nom@x,y*poids;..."] [--sources sources-reservees.json]
// Ecrit une-passe-sol-<nom>.json (lu par juge.js --solution), sites-<nom>.json et la carte cache/carte/sites-<nom>.html.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const ROOT = 'C:/Users/nicolasv/satisfactory-toolkit/';
const OUT = ROOT + 'tools/re/frida/plans/cache/carte/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = arg('nom', 's1'), NOTE = arg('note', 'up-ns1c-cj'), BARY = arg('bary', 'b1'), POIDS = arg('poids', 'lignes'), GROUPE = arg('groupe', 150), SAUT = arg('saut', 700), TOURS = arg('tours', 200);
// --troncs libre|prises|aucun : regle de partage des convoyeurs des troncs (troncs.js, options.regle). libre : calcul
// d'origine ; prises (utilisateur, 25/11/2026) : un convoyeur ne se separe jamais, chaque site prend ses objets au passage
const TRONCS = arg('troncs', 'libre');
const FICHIER = S + 'une-passe-sol-' + NOM + '.json';
if (fs.existsSync(FICHIER) && JSON.parse(fs.readFileSync(FICHIER, 'utf8')).methode !== 'sites') { console.error('refus :', FICHIER, 'existe et ne vient pas de sites.js ; choisir un autre --nom'); process.exit(1); }
const D = JSON.parse(fs.readFileSync(S + arg('donnees', 'une-passe-ns-fer.json'), 'utf8'));
// objets qui ne partagent pas leur convoyeur sur les troncs (radioactif : liste sansTrain des donnees, « ni stockage ni
// train ») : a part des que la regle n'est plus celle d'origine, qui les melangeait aux autres
const SEULS = new Set(TRONCS === 'libre' ? [] : D.sansTrain || []);
const C = JSON.parse(fs.readFileSync(S + 'juge-' + NOTE + '-carte.json', 'utf8'));
const BY = JSON.parse(fs.readFileSync(S + 'barycentres-' + BARY + '.json', 'utf8'));
const { troncs, MK6, MK2 } = require('./troncs');
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const dm = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const FLUIDES = new Set(D.fluides), capDe = (i) => (FLUIDES.has(i) ? MK2 : MK6), lignes = (q, i) => Math.ceil(q / capDe(i) - 1e-9);
const RES = { Iron: 'fer', Copper: 'cuivre', Stone: 'calcaire', Coal: 'charbon', Oil: 'pétrole', Gold: 'caterium', RawQuartz: 'quartz', Bauxite: 'bauxite', Sulfur: 'soufre', SAM: 'SAM', Uranium: 'uranium', Nitrogen: 'azote' };

// --- recettes du plan de reference : production par type, producteurs de chaque objet (sortie principale) et leur part
const parNom = {}; for (const [cle, t] of Object.entries(D.types)) parNom[t.passe + '|' + t.nom] = { cle, t };
const prod = new Map(), cleDe = new Map();
for (const m of C.modules) { const { cle, t } = parNom[m.passe + '|' + m.nom]; cleDe.set(t, cle); prod.set(t, (prod.get(t) || 0) + m.debit * (m.charge == null ? 1 : m.charge)); }
const types = [...prod.keys()].filter((t) => prod.get(t) > 1e-6);
const PRODUITS = new Set(); for (const t of types) { PRODUITS.add(t.sortie); for (const c of Object.keys(t.coproduits || {})) PRODUITS.add(c); }
// --coproduits oui|non (utilisateur, 27/11/2026, « oui lance ») : un coproduit fournit sa part de l'objet. Sans lui (avant
// le 27/11, --coproduits non), le plastique des modules mixtes de petrochimie n'etait pas compte : tout le plastique etait
// redemande aux modules de plastique (405 -> 4 120 /min), et le petrole deroule (14 383 m3/min) depassait celui des puits
// (12 600) ; le manque tombait sans alerte sur les sites les plus loin des puits (coke de S125 O147, petrochimie des sites
// nucleaires...). Partage d'un objet entre ses producteurs : au prorata de ce que chacun en produit dans le plan de
// reference (sortie principale ou coproduit). La part d'un producteur par sa sortie principale le fait tourner (deroulee
// comme avant) ; la part d'un coproduit ne fait tourner aucune machine de plus : elle est prise, en seconde passe, sur les
// sites de ce type deja deroules, au prorata de leur production (un essai du 27/11 qui faisait tourner le producteur pour
// son coproduit gonflait le carburant pour fusees, 7 500 -> 8 787, et creait des manques de petrole, soufre et azote).
const COPROD = arg('coproduits', 'oui') !== 'non';
const taux = (t, i) => (t.sortie === i ? 1 : COPROD ? (t.coproduits || {})[i] || 0 : 0); // objet i par unite de t
const sorties = (t) => [t.sortie, ...(COPROD ? Object.keys(t.coproduits || {}).filter((i) => taux(t, i) > 0) : [])];
const producteurs = {}; for (const t of types) for (const i of sorties(t)) (producteurs[i] = producteurs[i] || []).push(t);
const part = (t, i) => (prod.get(t) * taux(t, i)) / producteurs[i].reduce((s, x) => s + prod.get(x) * taux(x, i), 0);
const gis = D.gisements.filter((g) => g.q > 0).map((g, k) => ({ k, res: g.res, x: g.x, y: g.y, q: g.q, fixe: true, gisement: true, nom: 'gisement ' + (RES[g.res] || g.res) }));
const aGisement = new Set(gis.map((g) => g.res));
// hauteur : un type apres tous ses consommateurs
const haut = new Map();
{
  const cons = new Map(types.map((a) => [a, types.filter((b) => b !== a && b.par[a.sortie] != null)]));
  const H = (a, pile) => { if (haut.has(a)) return haut.get(a); if (pile.has(a)) return 0; pile.add(a); const L = cons.get(a), h = L.length ? 1 + Math.max(...L.map((b) => H(b, pile))) : 0; pile.delete(a); haut.set(a, h); return h; };
  for (const a of types) H(a, new Set());
}
const consomme = new Set(types.flatMap((t) => Object.keys(t.par)));
const sink = types.filter((t) => !consomme.has(t.sortie));

// --- sites : racines (sites centraux), puis un site par (site central, type) de sa chaine
const N = [], liens = []; // liens entre sites : { a (fournisseur), b (client), i, q }
const PERDU = {}; // demande adressee a un fournisseur deja deroule (boucle de recettes), par objet : ignoree, signalee
const COP = []; // parts servies par des coproduits : { p (type producteur), b (client), i, q }, reparties apres le deroulement
const COUL = ['#ff6b6b', '#5aa9ff', '#f2c14e', '#c58bff', '#ff9f5a', '#58d6c9'];
// --epingle "id=nom@x,y*poids;..." (utilisateur, 27/11/2026 : « fixe le carburant aux tours et relance ») : site central deja
// construit, cloue a sa place (il ne bouge plus) ; plusieurs emplacements pour un meme id = sa production partagee au prorata
// des poids. Ex. carburant pour fusees : tour de 7 (centre de l'hologramme, 26/11) et tour de 8 (hologramme, 26/11),
// 7 et 8 modules : --epingle "rf=tour de 7@187410,177470*7;rf=tour de 8@186752,207244*8"
const EPINGLES = String(arg('epingle', '')).split(';').filter(Boolean).map((s) => {
  const m = s.match(/^(\w+)=([^@]+)@(-?[\d.]+),(-?[\d.]+)(?:\*([\d.]+))?$/);
  if (!m) throw new Error('--epingle : « id=nom@x,y*poids » attendu, pas « ' + s + ' »');
  return { id: m[1], nom: m[2], x: Number(m[3]), y: Number(m[4]), poids: m[5] ? Number(m[5]) : 1 };
});
const racines = [];
const NUC = /nucleaire|plutonium/;
for (const s of BY.sites) {
  if (s.fixe) { const j = racines.length; racines.push({ id: s.id, nom: s.nom, x: s.x, y: s.y, fixe: true, couleur: '#7bd389', types: sink.filter((t) => NUC.test(t.nom)), partDe: D.fixes[+s.id.slice(1)] ? (D.fixes[+s.id.slice(1)].modules || 1) / D.fixes.reduce((a, f) => a + (f.modules || 1), 0) : 0.25, j }); } else {
    const t = sink.find((x) => x.sortie === s.id.replace(/\d+$/, '')), k = BY.sites.filter((x) => !x.fixe && x.id.replace(/\d+$/, '') === t.sortie).length;
    const E = EPINGLES.filter((e) => e.id === s.id), W = E.reduce((a, e) => a + e.poids, 0);
    if (E.length) for (const e of E) racines.push({ id: s.id + (E.length > 1 ? '-' + e.nom : ''), nom: s.nom + ' (' + e.nom + ')', x: e.x, y: e.y, fixe: false, epingle: true, couleur: COUL[racines.filter((r) => !r.fixe).length % COUL.length], types: [t], partDe: e.poids / W / k });
    else racines.push({ id: s.id, nom: s.nom, x: s.x, y: s.y, fixe: false, couleur: COUL[racines.filter((r) => !r.fixe).length % COUL.length], types: [t], partDe: 1 / k });
  }
}
for (const e of EPINGLES) if (!BY.sites.some((s) => s.id === e.id && !s.fixe)) throw new Error('--epingle : site central inconnu ' + e.id + ' (' + BY.sites.filter((s) => !s.fixe).map((s) => s.id).join(', ') + ')');
for (const R of racines) {
  const noeuds = new Map(); // type -> site de ce site central
  const site = (t) => { if (!noeuds.has(t)) { const n = { k: N.length, racine: R, t, q: 0, x: R.x, y: R.y, fixe: false, brut: {}, nom: t.nom.replace(/ \(.*/, '') + ' → ' + R.nom }; noeuds.set(t, n); N.push(n); } return noeuds.get(t); };
  for (const t of R.types) { const n = site(t); n.q = prod.get(t) * R.partDe; n.centre = true; n.fixe = R.fixe || !!R.epingle; n.nom = t.nom.replace(/ \(.*/, '') + (R.fixe ? ' (' + R.nom + ')' : ''); }
  // deroule la chaine : les consommateurs avant leurs fournisseurs
  const vus = new Set();
  for (;;) {
    const t = [...noeuds.keys()].filter((x) => !vus.has(x)).sort((a, b) => haut.get(a) - haut.get(b))[0]; if (!t) break; vus.add(t);
    const n = noeuds.get(t);
    for (const [i, a] of Object.entries(t.par)) {
      const q = a * n.q; if (q < 1e-9) continue;
      if (aGisement.has(i)) { n.brut[i] = (n.brut[i] || 0) + q; continue; }
      for (const p of producteurs[i] || []) {
        const x = q * part(p, i);
        if (p.sortie !== i) { COP.push({ p, b: n, i, q: x }); continue; } // coproduit : seconde passe
        if (vus.has(p)) { PERDU[i] = (PERDU[i] || 0) + x; continue; }
        const c = site(p); c.q += x; liens.push({ a: c, b: n, i, q: x });
      } // (un fournisseur deja deroule : boucle de recettes, ignoree)
    }
  }
}
// seconde passe : parts des coproduits, prises sur les sites deja deroules du type producteur (leur coproduit : q x taux),
// d'abord ceux du meme site central, puis les plus proches (positions de depart : celles des sites centraux ; un essai au
// plus en reserve faisait des troncs de 6 km pour 16 /min) ; peu de liens, chacun le plus plein possible
{
  const reserve = new Map(); for (const m of N) for (const i of sorties(m.t)) if (i !== m.t.sortie && m.q > 1e-9) reserve.set(m.k + '|' + i, m.q * taux(m.t, i));
  for (const d of COP.sort((a, b) => b.q - a.q)) {
    let reste = d.q;
    const src = N.filter((m) => m.t === d.p && (reserve.get(m.k + '|' + d.i) || 0) > 1e-9)
      .sort((a, b) => (b.racine === d.b.racine) - (a.racine === d.b.racine) || dm(a, d.b) - dm(b, d.b));
    for (const m of src) {
      if (reste <= 1e-9) break;
      const k = m.k + '|' + d.i, x = Math.min(reste, reserve.get(k));
      reserve.set(k, reserve.get(k) - x); reste -= x;
      liens.push({ a: m, b: d.b, i: d.i, q: x });
    }
    if (reste > 1e-9) PERDU[d.i] = (PERDU[d.i] || 0) + reste;
  }
}
console.log('sites centraux :', racines.map((r) => r.nom).join(', '), '|', N.length, 'sites (un par produit et par site central) |', liens.length, 'liens entre sites', COPROD ? '| coproduits comptes' : '| coproduits NON comptes (--coproduits non)');
{
  const p = Object.entries(PERDU).filter(([, q]) => q > 1);
  if (p.length) console.log('ALERTE demande ignoree (fournisseur deja deroule : boucle de recettes) :', p.map(([i, q]) => i + ' ' + fr(q)).join(', '));
  const sur = types.filter((t) => { const s = N.filter((n) => n.t === t).reduce((a, n) => a + n.q, 0); return Math.abs(s - prod.get(t)) > Math.max(1, 0.02 * prod.get(t)); });
  if (sur.length) console.log('ALERTE production deroulee differente du plan de reference (> 2 %) :', sur.map((t) => t.nom + ' ' + fr(prod.get(t)) + ' -> ' + fr(N.filter((n) => n.t === t).reduce((a, n) => a + n.q, 0))).join(' ; '));
}

// --- sources reservees (--sources <fichier de plan-carte>, utilisateur 27/11/2026 : « regle la tour de 8 ») : gisements deja
// raccordes en jeu a un site central epingle, servis a ce site avant le partage au plus proche (sinon le partage les donne
// a d'autres et va chercher le reste au loin : 115 m3/min de petrole a 4,7 km pour la tour de 8). Fichier : { "<id du site
// central>": [{ res, nom, x, y, q? }] } ; gisement = celui de la ressource a moins de 50 m du point ; q : plafond (defaut :
// tout le gisement, dans la limite de la demande du site).
const RESERVES = [];
if (arg('sources', '')) {
  const F = JSON.parse(fs.readFileSync(S + arg('sources', ''), 'utf8'));
  for (const [site, L] of Object.entries(F)) {
    if (site.startsWith('_')) continue;
    if (!racines.some((R) => R.id === site)) throw new Error('--sources : site central inconnu « ' + site + ' » (' + racines.map((R) => R.id).join(', ') + ')');
    for (const v of L) {
      const g = gis.filter((x) => x.res === v.res).map((x) => [x, dm(x, v)]).sort((a, b) => a[1] - b[1])[0];
      if (!g || g[1] > 50) throw new Error('--sources : pas de gisement ' + v.res + ' a moins de 50 m de ' + (v.nom || v.x + ',' + v.y));
      RESERVES.push({ site, res: v.res, g: g[0], q: v.q != null ? v.q : Infinity, nom: v.nom });
    }
  }
  const par = {}; for (const v of RESERVES) { const k = v.site + ' ' + (RES[v.res] || v.res); par[k] = (par[k] || 0) + Math.min(v.q, v.g.q); }
  console.log('sources reservees :', Object.entries(par).map(([k, q]) => k + ' ' + fr(q)).join(' ; '));
}
const poids = (q, i) => (POIDS === 'debit' ? q / capDe(i) : lignes(q, i));
function partage() {
  const L = [];
  for (const r of aGisement) {
    const G = gis.filter((g) => g.res === r), Dm = N.filter((n) => n.brut[r] > 1e-9); if (!Dm.length) continue;
    const P = []; for (let a = 0; a < G.length; a++) for (let b = 0; b < Dm.length; b++) P.push([dm(G[a], Dm[b]), a, b]);
    P.sort((x, y) => x[0] - y[0]);
    const so = G.map((g) => g.q), de = Dm.map((n) => n.brut[r]);
    for (const v of RESERVES.filter((x) => x.res === r)) {
      const a = G.indexOf(v.g); let lim = v.q;
      for (let b = 0; b < Dm.length && lim > 1e-9; b++) {
        if (Dm[b].racine.id !== v.site || !Dm[b].centre) continue; // le site epingle lui-meme, pas sa chaine
        const q = Math.min(so[a], de[b], lim); if (q <= 1e-9) continue;
        so[a] -= q; de[b] -= q; lim -= q; L.push({ a: G[a], b: Dm[b], i: r, q });
      }
    }
    for (const [, a, b] of P) { const q = Math.min(so[a], de[b]); if (q <= 1e-9) continue; so[a] -= q; de[b] -= q; L.push({ a: G[a], b: Dm[b], i: r, q }); }
  }
  return L;
}
const cout = (L) => L.reduce((s, l) => s + lignes(l.q, l.i) * dm(l.a, l.b), 0) / 1000;
// --site km (utilisateur, 24/11/2026 : « les couts doivent inciter a pas trop eparpiller les sites ») : cout fixe d'un site,
// en km de ligne. Un site ne se dedouble que si les lignes economisees depassent ce cout ; deux sites voisins fusionnent
// (meme emplacement : l'un devient le « chef » de l'autre) tant que les lignes en plus coutent moins qu'un site.
// HARDCODE (estimation, a regler par l'utilisateur) : 5 km par defaut, l'equivalent d'une gare du juge (3 M a 600 par m).
const SITE = arg('site', 5), FUSION_MAX = arg('fusion-max', 1500);
const chef = (m) => { while (m.chef) m = m.chef; return m; };
let bruts = partage();
// deplace les sites pendant au plus n tours ; rend le cout (km de lignes, une serie de lignes par lien) du meilleur tour
function ajuster(n, trace) {
  let best = null;
  for (let tour = 1; tour <= n; tour++) {
    let mv = 0;
    for (let sw = 0; sw < 4; sw++) {
      const sx = new Float64Array(N.length), sy = new Float64Array(N.length), sw2 = new Float64Array(N.length);
      const tire = (m0, vers, w) => { const m = chef(m0); if (m.gisement || m.fixe || chef(vers) === m) return; const d = Math.max(dm(m, vers), 20), k = w / d; sx[m.k] += k * vers.x; sy[m.k] += k * vers.y; sw2[m.k] += k; };
      for (const l of liens) { const w = poids(l.q, l.i); tire(l.a, l.b, w); tire(l.b, l.a, w); }
      for (const l of bruts) { const w = poids(l.q, l.i); tire(l.b, l.a, w); }
      for (const m of N) { if (m.chef || m.fixe || !(sw2[m.k] > 0)) continue; const x = sx[m.k] / sw2[m.k], y = sy[m.k] / sw2[m.k]; mv = Math.max(mv, Math.hypot(x - m.x, y - m.y) / 100); m.x = x; m.y = y; }
      for (const m of N) if (m.chef) { const c = chef(m); m.x = c.x; m.y = c.y; }
    }
    bruts = partage();
    const c = cout(liens) + cout(bruts);
    if (!best || c < best.c - 1e-6) best = { c, tour, pos: N.map((m) => [m.x, m.y]) };
    if (trace && (tour === 1 || tour % 40 === 0 || mv < 2)) console.log('  tour', String(tour).padStart(3), ': lignes', fr(c), 'km (entre sites', fr(cout(liens)), '+ depuis les gisements', fr(cout(bruts)) + ') | deplacement max', fr(mv), 'm');
    if (mv < 2) break;
  }
  N.forEach((m, j) => { m.x = best.pos[j][0]; m.y = best.pos[j][1]; });
  bruts = partage();
  return cout(liens) + cout(bruts);
}
let total = ajuster(TOURS, true);
console.log('un site par produit et par site central :', N.length, 'sites,', fr(total), 'km de lignes');
// --- dedoublement (utilisateur, 24/11/2026 : « j'ai pas dit que les sites secondaires devaient etre uniques dans le bassin
// du site central ») : un site secondaire dont les gisements sont en deux groupes eloignes se coupe en deux sites du meme
// produit, chacun pres de son groupe, avec sa part de la production, de ses clients et de ses fournisseurs ; garde si le
// total des lignes baisse. Les sites aux lignes de minerai les plus longues d'abord ; --scinder essais au plus.
const SCINDER = arg('scinder', 150);
{
  let essais = 0, gardes = 0; const refuses = new Set();
  while (essais < SCINDER) {
    const km = new Map(); for (const l of bruts) km.set(l.b, (km.get(l.b) || 0) + lignes(l.q, l.i) * dm(l.a, l.b));
    const n = [...km.entries()].filter(([m]) => !m.centre && !m.fixe && !refuses.has(m.k + '|' + m.q.toFixed(3))).sort((x, y) => y[1] - x[1]).map((x) => x[0])[0];
    if (!n) break;
    essais++;
    const G = bruts.filter((l) => l.b === n); if (G.length < 2) { refuses.add(n.k + '|' + n.q.toFixed(3)); continue; }
    // deux groupes de gisements : les deux plus eloignes pour graines, puis 5 tours de moyennes ponderees par les lignes
    let ga = G[0].a, gb = G[1].a, dmax = -1; for (const x of G) for (const y of G) { const d = dm(x.a, y.a); if (d > dmax) { dmax = d; ga = x.a; gb = y.a; } }
    let ca = { x: ga.x, y: ga.y }, cb = { x: gb.x, y: gb.y }, cote = new Map();
    for (let t = 0; t < 5; t++) { let ax = 0, ay = 0, aw = 0, bx = 0, by = 0, bw = 0; for (const l of G) { const w = lignes(l.q, l.i), A = dm(l.a, ca) <= dm(l.a, cb); cote.set(l, A); if (A) { ax += w * l.a.x; ay += w * l.a.y; aw += w; } else { bx += w * l.a.x; by += w * l.a.y; bw += w; } } if (!aw || !bw) break; ca = { x: ax / aw, y: ay / aw }; cb = { x: bx / bw, y: by / bw }; }
    const qa = G.filter((l) => cote.get(l)).reduce((s, l) => s + l.q, 0), qt = G.reduce((s, l) => s + l.q, 0), s = qa / qt;
    if (!(s > 0.05 && s < 0.95)) { refuses.add(n.k + '|' + n.q.toFixed(3)); continue; }
    // etat avant
    const avant = { c: total, nN: N.length, nL: liens.length, pos: N.map((m) => [m.x, m.y]), q: n.q, brut: { ...n.brut }, lq: liens.map((l) => l.q) };
    const n2 = { k: N.length, racine: n.racine, t: n.t, q: n.q * (1 - s), x: cb.x, y: cb.y, fixe: false, brut: Object.fromEntries(Object.entries(n.brut).map(([r, q]) => [r, q * (1 - s)])), nom: n.nom };
    N.push(n2); n.q *= s; for (const r of Object.keys(n.brut)) n.brut[r] *= s; n.x = ca.x; n.y = ca.y;
    for (const l of liens.slice()) { if (l.a === n) { liens.push({ a: n2, b: l.b, i: l.i, q: l.q * (1 - s) }); l.q *= s; } else if (l.b === n) { liens.push({ a: l.a, b: n2, i: l.i, q: l.q * (1 - s) }); l.q *= s; } }
    bruts = partage();
    const c = ajuster(25, false);
    if (c < avant.c - Math.max(0.5, SITE)) { total = c; gardes++; } else { // defait
      N.length = avant.nN; liens.length = avant.nL; liens.forEach((l, j) => { l.q = avant.lq[j]; }); n.q = avant.q; n.brut = avant.brut; N.forEach((m, j) => { m.x = avant.pos[j][0]; m.y = avant.pos[j][1]; }); bruts = partage(); refuses.add(n.k + '|' + n.q.toFixed(3));
    }
  }
  total = ajuster(60, false);
  console.log('dedoublement : ' + gardes + ' sites dedoubles sur ' + essais + ' essais ->', N.length, 'sites,', fr(total), 'km de lignes');
}
// --- fusion : deux emplacements voisins n'en font qu'un si les lignes en plus coutent moins qu'un site
if (SITE > 0) {
  let fusions = 0, essais = 0; const refuses = new Set();
  for (;;) {
    const chefs = N.filter((m) => !m.chef), P = [];
    for (let i = 0; i < chefs.length; i++) for (let j = i + 1; j < chefs.length; j++) { const d = dm(chefs[i], chefs[j]); if (d <= FUSION_MAX && !(chefs[i].fixe && chefs[j].fixe) && !refuses.has(chefs[i].k + '-' + chefs[j].k)) P.push([d, chefs[i], chefs[j]]); }
    if (!P.length || essais >= arg('fusions', 600)) break;
    P.sort((x, y) => x[0] - y[0]);
    let fait = false;
    for (const [, a, b] of P.slice(0, 40)) {
      essais++;
      const garde = a.fixe ? a : b, perd = a.fixe ? b : a; // un site fixe reste le chef
      const avant = { c: total, pos: N.map((m) => [m.x, m.y]) };
      perd.chef = garde; for (const m of N) if (m.chef) { const c = chef(m); m.x = c.x; m.y = c.y; }
      bruts = partage(); const c = ajuster(8, false);
      if (c - avant.c < SITE) { total = c; fusions++; fait = true; break; }
      perd.chef = null; N.forEach((m, j) => { m.x = avant.pos[j][0]; m.y = avant.pos[j][1]; }); bruts = partage(); refuses.add(a.k + '-' + b.k);
    }
    if (!fait && P.length <= 40) break;
    if (!fait) continue;
  }
  total = ajuster(40, false);
  console.log('fusion (un site coute', SITE, 'km de ligne) :', fusions, 'fusions sur', essais, 'essais ->', N.filter((m) => !m.chef).length, 'emplacements,', fr(total), 'km de lignes');
}

// --- sites physiques : sites a moins de GROUPE m regroupes
const par = N.map((_, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) if (dm(N[i], N[j]) <= GROUPE) par[find(i)] = find(j);
const groupes = new Map(); N.forEach((n, i) => { const r = find(i); if (!groupes.has(r)) groupes.set(r, []); groupes.get(r).push(n); n.g = r; });
const sites = [...groupes.entries()].map(([r, L]) => {
  const w = L.reduce((s, n) => s + n.q / n.t.module * (n.t.machines || 6), 0) || 1;
  const parType = new Map(); for (const n of L) parType.set(n.t, (parType.get(n.t) || 0) + n.q);
  const mods = [...parType.entries()].map(([t, q]) => ({ t, q, n: Math.ceil(q / t.module - 1e-6) }));
  return { id: 's' + r, r, L, x: L.reduce((s, n) => s + n.x * n.q / n.t.module * (n.t.machines || 6), 0) / w, y: L.reduce((s, n) => s + n.y * n.q / n.t.module * (n.t.machines || 6), 0) / w, mods, modules: mods.reduce((s, m) => s + m.n, 0), machines: mods.reduce((s, m) => s + m.n * (m.t.machines || 6), 0), centre: L.filter((n) => n.centre) };
}).sort((a, b) => b.machines - a.machines);
const siteDe = new Map(); for (const s of sites) for (const n of s.L) siteDe.set(n, s);
// --- mesure en km de lignes : utile + vide ; lignes mixtes de site a site (un saut), troncs au-dela
// ressources brutes non servies par le partage (au plus proche d'abord : le manque tombe sur les sites les plus loin des
// gisements) : alerte (27/11/2026 ; avant, silencieux)
{
  const manque = [...aGisement].map((r) => [r, N.reduce((a, n) => a + (n.brut[r] || 0), 0) - bruts.filter((l) => l.i === r).reduce((a, l) => a + l.q, 0)]).filter(([, q]) => q > 0.5);
  if (manque.length) console.log('ALERTE ressources brutes non servies :', manque.map(([r, q]) => (RES[r] || r) + ' ' + fr(q) + ' /min').join(', '));
  else console.log('ressources brutes : toute la demande est servie');
}
const tous = [...liens, ...bruts].map((l) => ({ a: l.a.gisement ? { id: 'g' + l.a.k, x: l.a.x, y: l.a.y } : siteDe.get(l.a), b: siteDe.get(l.b), i: l.i, q: l.q })).filter((l) => l.a !== l.b);
const G = new Map(); for (const l of tous) { const k = l.a.id + '>' + l.b.id + '|' + (FLUIDES.has(l.i) ? l.i : 's'); let e = G.get(k); if (!e) G.set(k, (e = { a: l.a, b: l.b, i: l.i, fluide: FLUIDES.has(l.i), q: 0, objets: new Set() })); e.q += l.q; e.objets.add(l.i); }
let kmLoc = 0, utLoc = 0; const longs = [];
for (const e of G.values()) { const d = dm(e.a, e.b), cap = e.fluide ? MK2 : MK6; if (d <= SAUT) { kmLoc += Math.ceil(e.q / cap - 1e-9) * d / 1000; utLoc += e.q / cap * d / 1000; } else for (const i of e.objets) longs.push({ a: e.a, b: e.b, i, q: tous.filter((l) => l.a.id === e.a.id && l.b === e.b && l.i === i).reduce((s, l) => s + l.q, 0), fluide: e.fluide, seul: SEULS.has(i) }); }
const TR = longs.length ? troncs(longs, { voisins: arg('voisins', 6), passes: arg('passes', 6), regle: TRONCS }) : { km: 0, utile: 0, vide: 0, mk6: 0, mk2: 0, troncons: 0, maxLignes: 0, segments: [], echanges: 0, debit: 0, objetsATrier: 0, sitesTries: 0, depart: { km: 0 } };
const nMod = sites.reduce((s, x) => s + x.modules, 0);
console.log('\nplan', NOM, '(poids :', POIDS + ') :', N.length, 'sites par produit ->', sites.length, 'sites apres regroupement a', GROUPE, 'm |', nMod, 'modules (reference : 1 550),', fr(sites.reduce((s, x) => s + x.machines, 0)), 'machines');
console.log('sites centraux :', sites.filter((s) => s.centre.length).map((s) => s.centre.map((n) => n.t.nom.replace(/ \(.*/, '')).join(' + ') + ' ' + card(s) + ' (' + s.modules + ' modules, ' + s.machines + ' machines)').join(' ; '));
console.log('les plus gros sites :', sites.slice(0, 10).map((s) => card(s) + ' ' + s.modules + ' modules / ' + s.machines + ' machines').join(' ; '));
console.log('LIGNES ENTRE SITES ET DEPUIS LES GISEMENTS :', fr(TR.km + kmLoc), 'km = utile', fr(TR.utile + utLoc), '+ vide', fr(TR.km - TR.utile + kmLoc - utLoc), '| lignes d\'un saut', fr(kmLoc), 'km (remplies a', Math.round(100 * utLoc / Math.max(1e-9, kmLoc)) + ' %) | troncs', fr(TR.km), 'km (Mk6', fr(TR.mk6) + ', Mk2', fr(TR.mk2) + ', remplis a', Math.round(100 * TR.utile / Math.max(1e-9, TR.km)) + ' %,', TR.troncons, 'troncons, jusqu\'a', TR.maxLignes, 'lignes)');
console.log('   pour comparer (meme mesure, proche.js) : reference 809 km (utile 150, vide 659) ; bl1 581 (280, 301) ; p3 687 (110, 576)');
console.log('   liens de plus d\'un saut :', TR.echanges, 'pour', fr(TR.debit), '/min |', TR.objetsATrier, 'objets a trier a l\'arrivee des troncs, sur', TR.sitesTries, 'sites');
if (TR.prises) console.log('   troncs en prise au passage (un convoyeur ne se separe jamais) : calcul d\'origine', fr(TR.prises.origine.km), 'km ->', fr(TR.km), 'km |', TR.prises.familles, 'familles de lignes |', TR.prises.prises, 'prises sur', TR.prises.noeudsPrises, 'sites (au plus', TR.prises.repartiteurs, 'repartiteurs) |', TR.prises.bouts, 'bouts de ligne sur', TR.prises.noeudsBouts, 'sites,', TR.prises.objetsBouts, 'objets a ranger');
else if (TRONCS !== 'libre') console.log('   troncs : regle', TRONCS);
{ const bd = bruts.reduce((s, l) => s + l.q * dm(l.a, l.b), 0) / bruts.reduce((s, l) => s + l.q, 0); console.log('   ressources brutes : distance moyenne gisement -> site', fr(bd), 'm |', Math.round(100 * bruts.filter((l) => dm(l.a, l.b) <= SAUT).reduce((s, l) => s + l.q, 0) / bruts.reduce((s, l) => s + l.q, 0)) + ' % du debit a moins de', SAUT, 'm'); }

// --- eau (utilisateur, 24/11/2026 : « positionne l'eau aussi ») : passe de l'eau a positions fixees (eau-sites.js) : les
// sites ne bougent pas pour l'eau. Besoin d'un site = eau des machines de ses types (eau-besoins.js) a sa production, plus
// les centrales d'un site nucleaire ; --rmax-eau m : distance maximale d'une source
const { eauSites, CENTRALES, EAU_CENTRALE } = require('./eau-sites');
{
  const eauType = require('./eau-besoins').eauParType(D);
  for (const s of sites) {
    s.eauTypes = s.mods.map((m) => { const e = eauType.get(m.t.nom); return [m.t.nom, e && e.debit ? e.parModule * m.q / e.debit : 0]; }).filter((x) => Math.abs(x[1]) > 0.5).sort((a, b) => b[1] - a[1]);
    s.eauCentrales = [...new Set(s.L.filter((n) => n.centre && n.racine.fixe).map((n) => n.racine))].reduce((a, R) => a + ((D.fixes[+R.id.slice(1)] || {}).modules || 1) * CENTRALES * EAU_CENTRALE, 0);
    s.eau = Math.max(0, s.eauTypes.reduce((a, x) => a + x[1], 0)) + s.eauCentrales;
  }
}
const EAU = eauSites(sites.map((s) => ({ id: s.id, x: s.x, y: s.y, q: s.eau, site: s })), { nom: NOM, rmax: arg('rmax-eau', 3000) });
console.log('EAU (sites a leur place, sources a moins de', EAU.rmax, 'm) :', fr(EAU.total), 'm3/min pour', sites.filter((s) => s.eau > 0.5).length, 'sites |', fr(EAU.extracteurs), 'extracteurs sur', EAU.sources.length, 'sources |', fr(EAU.tuyaux), 'tuyaux,', fr(EAU.km, 1), 'km, en plus des lignes ci-dessus (hauteurs non relevees : pompes non comptees)' + (EAU.manque > 0.5 ? ' | MANQUE ' + fr(EAU.manque) + ' m3/min' : ' | aucun manque'));
for (const s of sites.filter((x) => x.eau > 0.5).sort((a, b) => b.eau - a.eau).slice(0, 12)) {
  const ls = EAU.liens.filter((l) => l.vers.site === s).sort((a, b) => b.q - a.q);
  console.log('   ' + card(s).padEnd(11), fr(s.eau).padStart(7), 'm3/min' + (s.eauCentrales ? ' (dont centrales ' + fr(s.eauCentrales) + ')' : '') + ' <- ' + (ls.length ? ls.slice(0, 4).map((l) => l.de.sorte + ' ' + card(l.de) + ' ' + fr(l.q) + ' a ' + fr(l.m) + ' m').join(' ; ') + (ls.length > 4 ? ' ; + ' + (ls.length - 4) + ' autres' : '') : 'rien') + (EAU.manqueDe.get(s.id) ? ' | MANQUE ' + fr(EAU.manqueDe.get(s.id)) : ''));
}

// --- fichiers
const ent = D.exemplaires.map((e) => ({ k: 'ex', x: e.x, y: e.y, actif: false })), partiels = [];
for (const s of sites) for (const m of s.mods) for (let j = 0; j < m.n; j++) partiels.push({ type: cleDe.get(m.t), x: Math.round(s.x), y: Math.round(s.y), debit: m.t.module, charge: m.q / (m.n * m.t.module) });
fs.writeFileSync(FICHIER, JSON.stringify({ date: new Date().toISOString(), methode: 'sites', poids: POIDS, entites: ent, partiels }));
// detailLignes.unSaut : fluides compris (fluide: true) depuis le 27/11/2026 ; avant, filtre !e.fluide, alors que ces lignes
// comptent dans les km et figurent sur la carte : l'acide nitrique S125 O147 -> S165 O195 (216 m3/min, 622 m) manquait au fichier.
// Debits par objet (ici et pour les troncs) : lignes reconnues par l'id du gisement (avant le 27/11, par l'objet du point,
// recree a chaque ligne : une seule des lignes d'un gisement vers un site comptait, ex. calcaire S184 O151 257 au lieu de 854)
fs.writeFileSync(S + 'sites-' + NOM + '.json', JSON.stringify({ plan: NOM, date: new Date().toISOString(), parametres: { NOTE, BARY, POIDS, GROUPE, SAUT, SITE, TRONCS, COPROD, EPINGLES, SOURCES: arg('sources', '') }, lignes: { total: TR.km + kmLoc, utile: TR.utile + utLoc, vide: TR.km - TR.utile + kmLoc - utLoc, unSaut: kmLoc, troncs: TR.km }, modules: nMod, detailLignes: { unSaut: [...G.values()].filter((e) => dm(e.a, e.b) <= SAUT).map((e) => ({ fluide: e.fluide || undefined, a: { id: e.a.id, x: Math.round(e.a.x), y: Math.round(e.a.y) }, b: { id: e.b.id, x: Math.round(e.b.x), y: Math.round(e.b.y) }, m: Math.round(dm(e.a, e.b)), objets: Object.fromEntries([...e.objets].map((i) => [i, tous.filter((l) => l.a.id === e.a.id && l.b === e.b && l.i === i).reduce((s, l) => s + l.q, 0)])) })), troncs: TR.segments.map((g) => ({ a: { x: Math.round(g.a.x), y: Math.round(g.a.y) }, b: { x: Math.round(g.b.x), y: Math.round(g.b.y) }, m: Math.round(g.len), mk6: g.mk6, mk2: g.mk2, solides: g.solides })), noeuds: (TR.noeudsListe || []).map((n) => ({ id: n.id, x: Math.round(n.x), y: Math.round(n.y) })), chemins: TR.chemins || [], prises: TR.prises ? { ...TR.prises, parNoeud: TR.prises.parNoeud.map((o) => ({ ...o, x: Math.round(o.x), y: Math.round(o.y) })) } : null }, eau: { total: EAU.total, manque: EAU.manque, km: EAU.km, tuyaux: EAU.tuyaux, extracteurs: EAU.extracteurs, rmax: EAU.rmax, sources: EAU.sources, liens: EAU.liens.map((l) => ({ de: l.de, vers: { x: Math.round(l.vers.x), y: Math.round(l.vers.y) }, q: Math.round(l.q), m: Math.round(l.m), tuyaux: l.tuyaux })) }, sites: sites.map((s) => ({ x: s.x, y: s.y, modules: s.modules, machines: s.machines, eau: Math.round(s.eau), centre: s.centre.map((n) => n.t.nom), types: s.mods.map((m) => ({ nom: m.t.nom, modules: m.n, production: m.q })) })) }));

// --- carte (cache/carte/sites-<nom>.html) : carte-sites.js, partagee avec retroncs.js
const couleurSite = (s) => { const c = new Map(); for (const n of s.L) c.set(n.racine.couleur, (c.get(n.racine.couleur) || 0) + n.q / n.t.module * (n.t.machines || 6)); return [...c.entries()].sort((a, b) => b[1] - a[1])[0][0]; };
// gisement -> site : une association par (gisement, site), au debit de ses lignes
const BG = new Map(); for (const l of bruts) { const s = siteDe.get(l.b), k = l.a.k + '>' + s.id; let e = BG.get(k); if (!e) BG.set(k, (e = { g: l.a, s, q: 0 })); e.q += l.q; }
require('./carte-sites').ecrireCarte({ NOM, sites, couleurSite, BG: [...BG.values()], G: [...G.values()], TR, EAU, gis, legendeRacines: racines.filter((r) => !r.fixe), ressources: Object.keys(RES).filter((r) => aGisement.has(r)), kmLoc, utLoc, nMod, TRONCS, SAUT, FLUIDES, RES, lignes });
console.log('ecrit une-passe-sol-' + NOM + '.json, sites-' + NOM + '.json | carte : http://127.0.0.1:8770/sites-' + NOM + '.html');
