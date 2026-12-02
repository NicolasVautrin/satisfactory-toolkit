// Donnees du modele en une passe (utilisateur, 21/11/2026 : « mon idee est de tout optimise en une passe », « go, grille de
// 8 m et 16 directions ») : tout le plan a placer d'un coup, sans sites ni poles. Ecrit une-passe.json :
//   - types : modules fixes (intrants par unite produite, debit d'un module, machines), lus dans les definitions des passes
//     (PRODUITS de passe1 a passe4, catalogue du haut haut-modules.js, modules aluminium de passe-alu.js) ;
//   - exemplaires : un par module du plan actuel (passe1 a 4, haut, aluminium), position de depart = celle du plan, debit =
//     production du groupe / nombre de modules (les proportions entre modules sont celles des bilans du plan) ;
//   - gisements : noeuds de carte-sites.json + satellites libres (mapObjects) + gisements rendus (liberes-modules.json),
//     debits a 250 % des tables de passe-modules.js ;
//   - complexes fixes a leur position du plan (premiere version) : petrochimie (passe-petrole.json), carburant et nucleaire
//     (passe-modules.json), avec leurs intrants et leurs sorties.
// Controle : offre et demande de chaque objet (sortie en fin de script).
//   node une-passe-donnees.js
// Variante --nucleaire separe (utilisateur, 21/11/2026 : « sortir du module nucleaire la chaine uranium et plutonium », « on ne
// garderait dans le module nuke que les centrales et les extracteur d'eau, les intrants ca serait barre uranium et extrant
// wastes », « le module de retraitement prendrait en intrant de l'acide nitrique plutot que de l'azote », « barres de
// plutonium au broyeur », « un module combustible et un module retraitement separe ») : ecrit une-passe-ns.json, ou le site
// nucleaire ne demande plus que des barres d'uranium et rend des dechets, et ou deux types de modules libres apparaissent
// (combustible, retraitement) ; l'acide nitrique vient des modules d'acide du plan.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const src = (f) => fs.readFileSync(S + f, 'utf8');

// --- objets : identifiants du catalogue du haut ; minerais des passes 1 a 4 ramenes aux memes noms
const H = require(S + 'haut-modules.js');
const ALIAS = { mfe: 'Iron', mcu: 'Copper', cal: 'Stone', mqz: 'RawQuartz' };
const objet = (i) => ALIAS[i] || i;
const FLUIDES = new Set(['Oil', 'Nitrogen', ...Object.entries(H.OBJETS).filter(([, v]) => v[1]).map(([k]) => k)]);

// --- definitions des modules des passes 1 a 4 : lignes « { id: '...', ... par: {...}, module: ..., machines: '...' } » des
// tableaux PRODUITS, evaluees avec les constantes du fichier (MF, MC, MINE)
function produits(f) {
  const t = src(f);
  const c = {};
  for (const n of ['MF', 'MC']) { const m = t.match(new RegExp('const ' + n + ' = ([^;]+);')); if (m) c[n] = Function('"use strict"; return (' + m[1] + ');')(); }
  const mine = t.match(/const MINE = arg\('mine', (\d+)\)/); if (mine) c.MINE = +mine[1];
  const debut = t.indexOf('const PRODUITS = ['), fin = t.indexOf('\n];', debut);
  const out = [];
  for (const l of t.slice(debut, fin).split('\n')) {
    const m = l.match(/\{ id: '(\w+)',.*?nom: '([^']+)',.*?par: (\{[^}]*\}), module: ([^,]+),.*?machines: '((?:[^'\\]|\\.)*)'/);
    if (!m) continue;
    const ev = (e) => Function(...Object.keys(c), '"use strict"; return (' + e + ');')(...Object.values(c));
    const par = {}; for (const [k, v] of Object.entries(ev(m[3]))) par[objet(k)] = v;
    out.push({ id: m[1], nom: m[2], par, module: ev(m[4]), machines: m[5].replace(/\\'/g, "'"), passe: f.replace('.js', '') });
  }
  return out;
}
const nbMachines = (s) => s.replace(/\([^()]*\)/g, '').split(' + ').reduce((a, x) => { const k = x.trim().match(/^(\d+)/); return a + (k ? +k[1] : 0); }, 0);

const TYPES = {};
// par : intrants par unite de la sortie ; coproduits : autres sorties par unite de la sortie (residu lourd -> resine, carburant
// pour fusees -> charbon compacte et resine) ; module : sortie d'un module a plein regime
const ajType = (t, cle) => { TYPES[cle] = { cle, id: t.id, nom: t.nom, sortie: t.sortie || t.id, par: t.par, coproduits: t.coproduits || {}, module: t.module, machines: nbMachines(t.machines || ''), libelle: t.machines || '', passe: t.passe }; };
const DEF = {};
for (const f of ['passe1.js', 'passe2.js', 'passe3.js', 'passe4.js']) for (const t of produits(f)) DEF[f.replace('.js', '') + '|' + t.nom] = t;
// sortie = objet produit (champ sort : les variantes d'un meme produit, ex. cristaux temporels du charbon converti, ont leur id)
for (const m of H.MODULES) DEF['haut|' + m.id] = { ...m, sortie: m.sort || m.id, passe: 'haut', par: Object.fromEntries(Object.entries(m.par).map(([k, v]) => [objet(k), v])) };
// aluminium (passe-alu.js) : module de lingots = alclad (600/min : 1 bauxite et 0,4 coke par lingot, 0,4/3 minerai de cuivre
// par alclad) et module de dissipateurs (45/min : 5 alclad et 1,2 minerai de cuivre par dissipateur). Coefficients relus
// dans les contraintes de passe-alu.js (cok_, dst_) et les recettes de son en-tete.
{
  const t = src('passe-alu.js');
  const mod = Function('return (' + t.match(/const MOD = (\{[^}]*\});/)[1] + ');')();
  const coke = +t.match(/T\(-([\d.]+), 'I_' \+ a\) \+ ' >= 0'\); *\n?/)?.[1] || +t.match(/cok_.*?T\(-([\d.]+), 'I_'/)[1];
  const m = t.match(/dst_.*?T\(-([\d.]+), 'H_' \+ a\) \+ T\(-([\d.]+) \/ (\d+), 'A_' \+ a\)/);
  const cuDs = +m[1], cuAlc = +m[2] / +m[3];
  const alcDs = 37.5 / 7.5; // en-tete de passe-alu.js : « dissipateur (37,5 alclad + 22,5 toles -> 7,5) »
  DEF['alu|mal'] = { id: 'alc', nom: 'toles alclad', sortie: 'alc', par: { Bauxite: 1, coke, Copper: cuAlc }, module: mod.mal, machines: '3 raffineries d\'alumine + 4 de chutes + 20 fonderies + 20 assembleuses + 6 raffineries de lingots de cuivre', passe: 'alu' };
  DEF['alu|ds'] = { id: 'ds', nom: 'dissipateurs', sortie: 'ds', par: { alc: alcDs, Copper: cuDs }, module: mod.ds, machines: '6 assembleuses + 6 raffineries de toles + 4 de lingots de cuivre', passe: 'alu' };
}
// --- exemplaires (un par module du plan)
const EXEMPLAIRES = [];
const ajoute = (cle, e, n, prod) => {
  const d = DEF[cle]; if (!d) throw new Error('module sans definition : ' + cle);
  if (!TYPES[cle]) ajType(d, cle);
  for (let k = 0; k < n; k++) EXEMPLAIRES.push({ type: cle, x: e.x, y: e.y, debit: prod / n });
};
for (const e of J('passe1.json')) if (e.modules > 0 && !/foreuses/.test(DEF['passe1|' + e.produit]?.machines || 'foreuses')) ajoute('passe1|' + e.produit, e, e.modules, e.prod);
for (const p of ['passe2', 'passe3', 'passe4']) for (const e of J(p + '.json').modules) if (e.modules > 0) ajoute(p + '|' + e.produit, e, e.modules, e.prod);
for (let k = 1; k <= 7; k++) for (const e of J('passe5-' + k + '.json').modules) if (e.modules > 0) ajoute('haut|' + e.id, e, e.modules, e.prod);
for (const g of J('passe-alu.json').poles) {
  if (g.modules.mal > 0) ajoute('alu|mal', g, g.modules.mal, g.alclad);
  if (g.modules.ds > 0) ajoute('alu|ds', g, g.modules.ds, g.dissipateurs);
}
for (const e of EXEMPLAIRES) e.type = TYPES[e.type].cle;

// --- gisements (tables de debit de passe-modules.js, a 250 %)
const tpm = src('passe-modules.js');
const table = (n) => Function('return (' + tpm.match(new RegExp('\\b' + n + ' = (\\{[^}]*\\})'))[1] + ');')();
const MINE = table('MINE'), POMPE = table('POMPE'), SAT = table('SAT');
const court = (p) => String(p).split('.').pop();
const GIS = [];
for (const n of J('carte-sites.json').sites.flatMap((s) => s.noeuds)) GIS.push({ res: n.res, x: n.x, y: n.y, q: (n.res === 'Oil' ? POMPE : MINE)[n.purity] || 0, path: court(n.path), sorte: 'gisement' });
{
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
  const ext = db.prepare("select x, y from piece where retire_t is null and classe like '%FrackingExtractor%'").all();
  const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
  for (const w of find(require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options.find((t) => t.tabId === 'resource_wells'))) {
    if (w.core === true || String(w.pathName).includes('Core')) continue;
    const res = /Nitrogen/.test(w.type || '') ? 'Nitrogen' : /LiquidOil/.test(w.type || '') ? 'Oil' : null; if (!res) continue;
    if (ext.some((e) => Math.hypot(e.x - w.x, e.y - w.y) < 3000)) continue; // satellite equipe : rendu par liberes-modules s'il sert
    GIS.push({ res, x: w.x, y: w.y, q: SAT[w.purity] || 0, path: court(w.pathName), sorte: 'puits' });
  }
}
{
  const vus = new Set(GIS.map((g) => g.path));
  for (const e of J('liberes-modules.json')) if (!vus.has(court(e.path))) GIS.push({ res: e.res, x: e.x, y: e.y, q: e.q, path: court(e.path), sorte: e.sorte, rendu: true });
}

// --- complexe fixe (premiere version : nucleaire a sa position du plan, sur l'eau)
const FIXES = [];
const PROD = Function('arg', '"use strict"; return (' + tpm.slice(tpm.indexOf('const PROD = {') + 13, tpm.indexOf('\n};', tpm.indexOf('const PROD = {')) + 2) + ');')((n, d) => d);
const N_ACIDE = +tpm.match(/const N_PAR_ACIDE = (\d+)/)[1];
// acide nitrique fait dans un module (carburant pour fusees, nucleaire d'un bloc) : son azote (N_PAR_ACIDE par acide) ET son
// minerai de fer (plaques faites sur place, H.FER_PAR_PLAQUE par plaque, 1 plaque pour 3 acides : recette Nitric Acid,
// 12 azote + 3 eau + 1 plaque -> 3 acide). Avant le 22/11/2026 le fer etait oublie (utilisateur : « comment ca se fait que
// le plan ne donne pas de source ? », « le module acide doit utiliser le minerai de fer en intrant »). Eau : passe de l'eau.
const FER_ACIDE = H.FER_PAR_PLAQUE / 3;
const intrants = (par, n) => {
  const d = {}, plus = (i, q) => { d[i] = (d[i] || 0) + q; };
  for (const [k, v] of Object.entries(par)) {
    if (k === 'Acide') { plus('Nitrogen', v * n * N_ACIDE); plus('Iron', v * n * FER_ACIDE); } else plus(k, v * n);
  }
  return d;
};
const pm = J('passe-modules.json');
// nucleaire : intrants par module (passe-modules.js) + livraisons du plan au prorata des modules : barres EM, oscillateurs, rotors
// (BESOIN_NUKE de passe4.js), lingots de caterium (LCA_NK de passe3.js), dissipateurs (BESOIN.nuke de passe-alu.js), poutres
// moulees (inventaire-poutres-nuke.js)
{
  const bn = Function('return (' + src('passe4.js').match(/const BESOIN_NUKE = (\{[^}]*\})/)[1] + ');')();
  const lcaNk = +src('passe3.js').match(/const LCA_NK = (\d+)/)[1];
  const dsNk = +src('passe-alu.js').match(/nuke: (\d+) \}/)[1];
  const pmoNk = +src('inventaire-poutres-nuke.js').match(/const q = (\d+) \* s\.part/)[1];
  const tot = pm.nucleaire.reduce((a, g) => a + g.modules, 0);
  for (const g of pm.nucleaire) {
    const p = g.modules / tot;
    const d = intrants(PROD.NK.par, g.modules);
    Object.assign(d, { lca: lcaNk * g.modules, em: bn.em * p, osc: bn.osc * p, rot: bn.rot * p, ds: dsNk * p, pmo: pmoNk * p });
    FIXES.push({ nom: 'nucleaire', x: g.x, y: g.y, modules: g.modules, demandes: d, offres: {}, convoyeurSeul: ['Uranium'] });
  }
}
const SEPARE = process.argv.includes('--nucleaire') && process.argv[process.argv.indexOf('--nucleaire') + 1] === 'separe';

// --- recettes de la petrochimie (passe-petrole.js) : contraintes res_ (resine par petrole) et hor_ (residu par carburant, par
// coke, par petrole) ; debit d'une machine = MOD (module de 6 machines) / 6 ; caoutchouc residuel : 2 resine par caoutchouc
// (contrainte res_) ; plastique et caoutchouc recycles : 30 + 30 -> 60 (en-tete)
const PET = (() => {
  const t = src('passe-petrole.js');
  const res = +t.match(/res_' \+ s \+ ': 2 r1_' \+ s \+ ' - ([\d.]+) c_'/)[1];
  const h = t.match(/hor_' \+ s \+ ': ([\d.]+) f_' \+ s \+ ' \+ ([\d.]+) pc_' \+ s \+ ' - ([\d.]+) c_'/);
  const m6 = Function('return (' + t.match(/Object\.entries\((\{ kh: [^}]*\})\)/)[1] + ');')();
  const mach = Object.fromEntries(Object.entries(m6).map(([k, v]) => [k, v / 6]));
  return { res, hf: +h[1], hc: +h[2], hp: +h[3], mach }; // mach : petrole / resid. / carburant / plastique / caoutchouc / coke par machine
})();
// liste « n nom (dernier a p %) » d'une recette qui doit faire q avec des machines de debit m
// (tolerance 1e-4 : coefficients arrondis a 6 decimales dans passe-petrole.js, ex. 0.333333)
const recette = (nom, q, m) => { const n = q / m, k = Math.ceil(n - 1e-4), r = Math.round((n - (k - 1)) * 100); return { k, txt: k + ' ' + nom + (k > 0 && r < 100 ? ' (derniere a ' + r + ' %)' : '') }; };

// --- carburant pour fusees (utilisateur, 21/11/2026 : « carburant aussi ») : demi-modules de passe-modules.js (PROD.RF), places
// librement ; sortie principale le carburant pour fusees (brule sur place par ses generateurs) ; coproduits charbon compacte et
// caoutchouc : la resine est transformee sur place (raffineries de caoutchouc residuel, comme le faisait le plan sur le site du
// carburant) ; l'acide nitrique est fait sur place depuis l'azote (N_PAR_ACIDE azote par acide). Eau non modelisee.
// Machines (25/11/2026) : deduites des debits du demi-module et des recettes du jeu par machines-carburant.js (avant : seules
// les raffineries de caoutchouc residuel etaient comptees, le reste du demi-module etait « non releve »).
{
  const u = PROD.RF.unite;
  const par = {}; for (const [i, q] of Object.entries(intrants(PROD.RF.par, 1))) par[i] = q / u;
  DEF['carb|rf'] = { id: 'rf', nom: 'carburant pour fusees', sortie: 'rf', par, coproduits: { cc: PROD.RF.sorties.cc / u, cao: PROD.RF.sorties.resine / 2 / u }, module: u, machines: require(S + 'machines-carburant.js').composition(PROD.RF).libelle, passe: 'carburant' };
  for (const g of pm.carburant) ajoute('carb|rf', g, g.modules, u * g.modules);
}

// --- petrochimie (utilisateur, 21/11/2026 : « non la petrochimie doit trouver sa place », « ou module mixte », « go pour la
// 2 ») : modules composes sur PETROLE_MODULE de petrole (gisement impur a 250 %), toute la chaine dedans (residu, resine,
// carburant, boucle plastique-caoutchouc) ; seuls sortent caoutchouc, plastique, coke. Sortes : caoutchouc, plastique, mixte
// (proportion plastique / caoutchouc des besoins) et coke. Caoutchouc, plastique et mixte sont FACULTATIFS (le solveur active
// ceux dont il a besoin) ; coke : nombre fixe, au prorata du besoin.
const PETROLE_MODULE = POMPE.RP_Impure;
{
  const O = PETROLE_MODULE, P = PET;
  const resine = P.res * O, residu = P.hp * O, r1 = resine / 2;
  const compose = (cle, nom, s) => { // s : part du plastique dans la sortie (0 caoutchouc, 1 plastique)
    const f = residu / P.hf, tot = r1 + f, pl = s * tot, ca = tot - pl, u = (pl + f) / 3, v = f - u;
    const m = [recette('raffineries de residu lourd', O, P.mach.kh), recette('raffineries de caoutchouc residuel', r1, P.mach.kr), recette('melangeurs de carburant dilue', f, P.mach.kf), recette('raffineries de plastique recycle', 2 * u, P.mach.kp), recette('raffineries de caoutchouc recycle', 2 * v, P.mach.krr)].filter((x) => x.k > 0);
    const sortie = ca >= pl ? 'cao' : 'plas', q = Math.max(ca, pl);
    DEF[cle] = { id: cle.split('|')[1], nom, sortie, par: { Oil: O / q }, coproduits: sortie === 'cao' ? (pl > 0.5 ? { plas: pl / q } : {}) : (ca > 0.5 ? { cao: ca / q } : {}), module: q, machines: m.map((x) => x.txt).join(' + '), passe: 'petrochimie' };
  };
  // besoins hors petrochimie : demandes des autres modules et du nucleaire, moins ce que donnent deja les autres sources
  const brut = (i) => { let d = 0, o = 0; for (const e of EXEMPLAIRES) { const t = DEF[e.type]; if (t.par[i]) d += t.par[i] * e.debit; if (t.sortie === i) o += e.debit; if (t.coproduits?.[i]) o += t.coproduits[i] * e.debit; } for (const f of FIXES) d += f.demandes[i] || 0; return d - o; };
  const needCoke = brut('coke');
  // coke : residu -> coke, resine -> caoutchouc residuel
  {
    const pc = residu / P.hc, m = [recette('raffineries de residu lourd', O, P.mach.kh), recette('raffineries de coke', pc, P.mach.kc), recette('raffineries de caoutchouc residuel', r1, P.mach.kr)];
    DEF['petro|coke'] = { id: 'coke', nom: 'coke (petrochimie)', sortie: 'coke', par: { Oil: O / pc }, coproduits: { cao: r1 / pc }, module: pc, machines: m.map((x) => x.txt).join(' + '), passe: 'petrochimie' };
  }
  const nCoke = Math.ceil(needCoke / DEF['petro|coke'].module - 1e-9);
  const needCao = brut('cao') - needCoke * DEF['petro|coke'].coproduits.cao, needPla = brut('plas');
  compose('petro|cao', 'caoutchouc (petrochimie)', 0);
  compose('petro|pla', 'plastique (petrochimie)', 1);
  compose('petro|mix', 'mixte caoutchouc + plastique (petrochimie)', needPla / (needPla + needCao));
  // depart : sites de petrochimie du plan, au prorata de leur petrole ; mixtes actifs, caoutchouc et plastique inactifs
  const sites = J('passe-petrole.json').filter((g) => g.petrole > 0);
  const totO = sites.reduce((a, g) => a + g.petrole, 0);
  const place = (k, n) => { const out = []; let acc = 0; for (const g of sites) { acc += g.petrole / totO * n; while (out.length < Math.round(acc)) out.push(g); } while (out.length < n) out.push(sites[0]); return out[k]; };
  const facultatifs = (cle, n, actif) => { if (!TYPES[cle]) ajType(DEF[cle], cle); for (let k = 0; k < n; k++) { const g = place(k, n); EXEMPLAIRES.push({ type: cle, x: g.x, y: g.y, debit: DEF[cle].module, facultatif: true, actif0: actif }); } };
  if (nCoke > 0) { const g0 = place(0, 1); ajoute('petro|coke', g0, nCoke, needCoke); EXEMPLAIRES.filter((e) => e.type === 'petro|coke').forEach((e, k) => { const g = place(k, nCoke); e.x = g.x; e.y = g.y; }); }
  const mix = DEF['petro|mix'], caoMix = mix.sortie === 'cao' ? mix.module : mix.module * mix.coproduits.cao, plaMix = mix.sortie === 'plas' ? mix.module : mix.module * mix.coproduits.plas;
  facultatifs('petro|mix', Math.ceil(Math.max(needCao / caoMix, needPla / plaMix) - 1e-9), true);
  facultatifs('petro|cao', Math.ceil(needCao / DEF['petro|cao'].module - 1e-9), false);
  facultatifs('petro|pla', Math.ceil(needPla / DEF['petro|pla'].module - 1e-9), false);
  console.log('petrochimie : besoins caoutchouc', Math.round(needCao), '| plastique', Math.round(needPla), '| coke', Math.round(needCoke), '(modules de', O, 'petrole)');
  for (const k of ['petro|cao', 'petro|pla', 'petro|mix', 'petro|coke']) { const d = DEF[k]; console.log('  ', d.nom, ':', Math.round(d.module), d.sortie, Object.entries(d.coproduits).map(([i, q]) => '+ ' + Math.round(q * d.module) + ' ' + i).join(' '), '|', nbMachines(d.machines), 'machines :', d.machines, '|', EXEMPLAIRES.filter((e) => e.type === k).length, k === 'petro|coke' ? 'modules' : 'facultatifs'); }
}

// --- nucleaire separe : centrales (fixes) / combustible / retraitement
// Source : machines d'un module nucleaire actuel au regime nominal (fabriques-nuke.js, sortie du 21/11/2026) : 12 faconneuses
// Infused Uranium Cell, 12 Uranium Fuel Unit, 10 assembleuses Fused Quickwire, 10 raffineries Pure Copper Ingot ; 8 melangeurs
// Non-Fissile Uranium, 4 accelerateurs Plutonium Pellet, 12 assembleuses Encased Plutonium Cell, 8 faconneuses Plutonium Fuel
// Rod, 2,4 raffineries d'acide sulfurique, 3 de beton, 7,2 assembleuses de silice (Cheap Silica, partagees : 180 pour les
// cellules d'uranium, 200 pour l'uranium non fissile), 4 melangeurs d'acide nitrique. Debits par minute et par module :
//   combustible : 7,2 barres d'uranium <- uranium 300, soufre 300, minerai de cuivre 150, lingots de caterium 75, quartz 77,1,
//     calcaire 128,6, barres de controle 24, oscillateurs 7,2, rotors 24 ;
//   centrales : 7,2 barres -> 360 dechets (50 par barre) ;
//   retraitement, limite par les 360 dechets (90 % du nominal de 400) : 1,8 barre de plutonium <- dechets 360, acide nitrique
//     108, soufre 108, quartz 77,1, calcaire 452,6, barres de controle 10,8, dissipateurs 18, poutres 32,4.
if (SEPARE) {
  const BU = 7.2, DN = 360, BPU = 1.8, ACIDE = 108;
  DEF['nuke|combustible'] = { id: 'bu', nom: 'combustible nucleaire (barres d\'uranium)', sortie: 'bu', passe: 'nucleaire', module: BU,
    par: { Uranium: 300 / BU, Sulfur: 300 / BU, Copper: 150 / BU, lca: 75 / BU, RawQuartz: 77.1 / BU, Stone: 128.6 / BU, em: 24 / BU, osc: 7.2 / BU, rot: 24 / BU },
    machines: '12 faconneuses de cellules + 12 faconneuses de barres + 10 assembleuses de quickwire + 10 raffineries de cuivre + 4 assembleuses de silice' };
  DEF['nuke|retraitement'] = { id: 'bpu', nom: 'retraitement (barres de plutonium)', sortie: 'bpu', passe: 'nucleaire', module: BPU,
    par: { dn: DN / BPU, nit: ACIDE / BPU, Sulfur: 108 / BPU, RawQuartz: 77.1 / BPU, Stone: 452.6 / BPU, em: 10.8 / BPU, ds: 18 / BPU, pmo: 32.4 / BPU },
    machines: '8 melangeurs + 4 accelerateurs + 12 assembleuses + 8 faconneuses + 3 raffineries d\'acide sulfurique + 3 raffineries de beton + 4 assembleuses de silice' };
  for (const k of ['nuke|combustible', 'nuke|retraitement']) ajType(DEF[k], k);
  const cleNit = Object.keys(TYPES).find((k) => TYPES[k].sortie === 'nit');
  for (const f of FIXES) {
    if (f.nom !== 'nucleaire') continue;
    const m = f.modules;
    f.demandes = { bu: BU * m }; f.offres = { dn: DN * m }; f.convoyeurSeul = ['bu', 'dn'];
    for (let k = 0; k < m; k++) { EXEMPLAIRES.push({ type: 'nuke|combustible', x: f.x, y: f.y, debit: BU }); EXEMPLAIRES.push({ type: 'nuke|retraitement', x: f.x, y: f.y, debit: BPU }); }
    // acide nitrique du retraitement : modules d'acide du plan, au pied du site dans le plan de reference
    const n = Math.ceil(ACIDE * m / TYPES[cleNit].module - 1e-9);
    for (let k = 0; k < n; k++) EXEMPLAIRES.push({ type: cleNit, x: f.x, y: f.y, debit: ACIDE * m / n });
  }
  // (jusqu'au 22/11/2026 : un module de plaques de plus pour cet acide ; les modules d'acide prennent maintenant du minerai)
  console.log('nucleaire separe : combustible et retraitement', FIXES.reduce((a, f) => a + (f.nom === 'nucleaire' ? f.modules : 0), 0), 'modules chacun | acide nitrique', EXEMPLAIRES.filter((e) => e.type === cleNit).length, 'modules en tout');
}

// --- controle des bilans : offre (gisements + sorties des modules + complexes) et demande (intrants) ; modules facultatifs
// comptes s'ils sont actifs au depart
const offre = {}, dem = {};
const plus = (o, i, q) => { o[i] = (o[i] || 0) + q; };
for (const g of GIS) plus(offre, g.res, g.q);
for (const e of EXEMPLAIRES) { if (e.facultatif && !e.actif0) continue; const t = TYPES[e.type]; plus(offre, t.sortie, e.debit); for (const [i, c] of Object.entries(t.coproduits)) plus(offre, i, c * e.debit); for (const [i, a] of Object.entries(t.par)) plus(dem, i, a * e.debit); }
for (const f of FIXES) { for (const [i, q] of Object.entries(f.offres)) plus(offre, i, q); for (const [i, q] of Object.entries(f.demandes)) plus(dem, i, q); }
const items = [...new Set([...Object.keys(offre), ...Object.keys(dem)])].sort();
const manques = items.filter((i) => (dem[i] || 0) > (offre[i] || 0) + 0.5);
console.log('types', Object.keys(TYPES).length, '| exemplaires', EXEMPLAIRES.length, '| machines', Math.round(EXEMPLAIRES.reduce((a, e) => a + TYPES[e.type].machines, 0)), '| gisements', GIS.length, '| complexes fixes', FIXES.length);
console.log('objets demandes', items.filter((i) => dem[i] > 0.5).length, '| fluides', items.filter((i) => FLUIDES.has(i) && dem[i] > 0.5).join(' '));
console.log('offre < demande :', manques.length ? manques.map((i) => i + ' ' + Math.round(offre[i] || 0) + '/' + Math.round(dem[i])).join(', ') : 'aucun');
console.log('bilans (offre/demande) :', items.filter((i) => dem[i] > 0.5).map((i) => i + ' ' + Math.round(offre[i] || 0) + '/' + Math.round(dem[i])).join(' | '));
// plafond d'un quai par objet : fonction CAP de passe-haut.js (fluide, ou 32 piles par wagon sur le temps de chargement,
// 1 600/min au plus) ; piles : piles.json par Desc (DESC de passe2 a 4, catalogue du haut), PILES_HAUT, sinon 100 comme le
// fait passe-haut.js
const QUAIS = {};
{
  const l = src('passe-haut.js').match(/const CAP = \(i\) => \{ if \(OBJETS\[i\]\[1\]\) return ([\d.]+); const C = (\d+) \* .*?Math\.min\((\d+), (\d+) \* C \/ \(C \+ (\d+) \* ([\d.]+)\)\)/);
  const [qf, wag, max, a, b, t] = l.slice(1).map(Number);
  const PILES = J('piles.json'), DESC = {};
  for (const f of ['passe2.js', 'passe3.js', 'passe4.js']) { const m = src(f).match(/const DESC = (\{[^}]*\})/); if (m) for (const [k, v] of Object.entries(Function('return (' + m[1] + ');')())) DESC[objet(k)] = v; }
  for (const [k, v] of Object.entries(H.OBJETS)) if (v[2]) DESC[k] = v[2];
  for (const i of items) QUAIS[i] = FLUIDES.has(i) ? qf : (() => { const C = wag * (PILES[DESC[i]] || H.PILES_HAUT[i] || 100); return Math.min(max, a * C / (C + b * t)); })();
}
// uranium : convoyeur seulement (regle du radioactif, passe-modules.js : « ni train ni stock »)
const SANS_TRAIN = SEPARE ? ['Uranium', 'bu', 'dn'] : ['Uranium']; // barres et dechets : meme regle que l'uranium
const SORTIE = SEPARE ? 'une-passe-ns.json' : 'une-passe.json';
fs.writeFileSync(S + SORTIE, JSON.stringify({ date: new Date().toISOString(), fluides: [...FLUIDES], quais: QUAIS, sansTrain: SANS_TRAIN, types: TYPES, exemplaires: EXEMPLAIRES, gisements: GIS, fixes: FIXES }));
console.log('ecrit', SORTIE);
