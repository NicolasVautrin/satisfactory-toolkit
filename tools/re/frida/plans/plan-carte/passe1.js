// Passe 1 du plan par niveaux (utilisateur, 18/11/2026 : « peut-etre faire des passes par lvl, d'abord les lvl 1, puis
// les lvl 2 », « on a peut-etre eu tort d'integrer trop de process dans un module », « go ») : produits de niveau 1 (du
// sol au premier produit), modules a procede unique de la taille d'une ligne de minerai (1 200/min), places sur les
// gisements libres par programme lineaire en nombres entiers (HiGHS natif, resoudre_lp.py).
// Besoins = totaux du plan moins ce que fabriquent deja les complexes gardes (silice, beton, quickwire du nucleaire).
// Variables : f[n,h] minerai du gisement n vers le pole h (distance <= RMAX) ; x[p,h] production ; k[p,h] modules entiers
// (x <= module x k) ; o[h] pole ouvert ; m[p] manque. Objectif : distance x minerai + F par pole + 50 par module + manque.
//   node passe1.js [--rmax 1200] [--F 2000000] [--temps 300]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const TOT = require(S + 'plan-totaux.js'); console.log('besoins :', TOT.source); // redimensionnement (utilisateur, 20/11/2026 : « go avec le redimensionnement »)
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
// portee du minerai : 700 m (avant 1 200 m ; portee retenue pour les convoyeurs, utilisateur 18/11/2026)
const RMAX = arg('rmax', 700) * 100, F = arg('F', 2000000), TEMPS = arg('temps', 300);
// produits de niveau 1 : minerai par unite produite, debit d'un module, besoin (plan - complexes gardes)
// toles de cuivre (utilisateur, 19/11/2026 : « un module tole de cuivre a distinguer du module lingot de cuivre », « un mixte de
// raffineries lingot & toles a la bonne proportion ») : module de 3 raffineries de lingots purs (37,5 /min) + 5 raffineries de
// toles a la vapeur (22,5 /min) = 112,5 toles/min pour 45 minerai ; besoin des toles du plan (24 504) retire des lingots
// toles : faites chez les consommateurs depuis le minerai (19/11, « ce qui consomme de la tole on pourrait utiliser le
// minerai ») ; --toles-mine : module de toles sur la mine (3 + 5)
const TOLES_P1 = process.argv.includes('--toles-mine') ? TOT('Copper Sheet') : 0, TOLES_CONSO = TOT('Copper Sheet') - TOLES_P1;
// cuivre du filactif (utilisateur, 19/11/2026 : « go » sur « le train porte l'etape qui compte le moins d'objets ») : le
// minerai de cuivre voyage (15 minerai -> 37,5 lingots : 2,5 fois moins d'objets), les lingots se font dans les modules qui
// font le filactif (limiteurs IA : 375 lingots / 45 ; ordinateurs : 262,5 / 45) ; le caterium reste en lingots (24 -> 12)
// fer (utilisateur, 19/11/2026 : « pour tous les modules qui consomment des lingots de fer, il vaut mieux compter les intrants
// en minerai de fer plutot qu'en lingots ») : le minerai voyage (35 minerai -> 65 lingots purs : 1,86 fois moins d'objets), les
// raffineries de lingots purs (65 / min) sont dans le module consommateur ; MF = minerai par lingot
const FE_MIN = process.argv.includes('--sans-minerai-fer') ? 0 : 1;
// lingots de fer des modules des passes 2 et 3 : tuyaux, plaques, cables, stators, rotors (vis), plaques renforcees (fil)
const LINGOTS_FER_MODULES = FE_MIN * ((TOT('Steel Pipe') - 3 * TOT('Stator')) * 4 + TOT('Iron Plate') * 1.5 + TOT('Cable') * 100 / 90 + TOT('Stator') * 412.5 / 25 + TOT('Rotor') * 50 / 11.25 + TOT('Reinforced Iron Plate') * 62.5 / 16.875);
const CU_FIL = process.argv.includes('--sans-minerai-cuivre') ? 0 : 1;
// regle generale (utilisateur, 19/11/2026 : « tous les modules qui consomment des lingots de cuivre, fer ou des toles doivent
// consommer du minerai plutot ») : poudre de cuivre en minerai (6 lingots = 2,4 minerai par poudre) ; les reserves du haut du
// plan (lingots de fer du fil des batteries / supercalculateurs, lingots de cuivre des boitiers d'alclad) ne sont consommees
// par aucun module des passes 1 a 4 (le plan s'arrete a la passe 4) : retirees, sauf --reserve-haut
const RESERVE_HAUT = process.argv.includes('--reserve-haut') ? 1 : 0, POUDRE = TOT('Copper Powder') * 6;
// acier compacte fait dans le module de poutres moulees (utilisateur, 19/11/2026 : « l'acier c'est charbon et minerai de fer
// c'est ca ? », « oui fait le ») : 0,5 minerai + 0,25 charbon compacte par acier (0,75 objet) ; plus d'acier en passe 1, son
// minerai de fer est expedie avec le reste (--acier-passe1 pour revenir en arriere)
const ACIER_P1 = process.argv.includes('--acier-passe1') ? 1 : 0, MINERAI_ACIER = (1 - ACIER_P1) * TOT('Steel Ingot') * 0.5;
// beton fait dans les modules qui le consomment, a partir du calcaire (utilisateur, 19/11/2026 : « y'a du calcaire sur toute la
// carte, utilise le calcaire en intrant ») : Wet Concrete, 1,5 calcaire par beton ; poutres moulees 80 / 45, poutres enrobees 5
const CALCAIRE_BETON = TOT('Steel Beam') * 80 / 45 * 1.5 + TOT('Encased Industrial Beam') * 5 * 1.5;
// silice faite dans les modules qui la consomment (utilisateur, 19/11/2026 : « les modules qui consomment de la silice, il faut
// utiliser le quartz et le calcaire en intrant ») : cartes de circuits, 2,2 silice par carte ; Cheap Silica : 22,5 quartz + 37,5
// calcaire -> 52,5 silice ; plus de silice en passe 1 (--silice-passe1 pour revenir en arriere)
const SIL_P1 = process.argv.includes('--silice-passe1') ? 1 : 0, SILICE_CARTES = (1 - SIL_P1) * TOT('Circuit Board') * 2.2;
const LINGOTS_FIL = CU_FIL * (TOT('AI Limiter') * 375 / 45 + TOT('recette:Alternate: Caterium Computer') * 262.5 / 45);
// module de mine (minerai de fer et de cuivre, calcaire, quartz expedies) : 300 /min = un gisement impur a 250 %, un normal
// en vaut 2, un pur 4 (utilisateur, 20/11/2026 : « pour les mines tu utilise des modules de 1200, c'est pas la bonne
// taille, il faudrait plutot des modules de 300 ») ; avant : 1 200 (une ligne Mk6). --mine 1200 pour revenir en arriere
const MINE = arg('mine', 300);
const PRODUITS = [
  { id: 'lfe', nom: 'lingots de fer', par: { Iron: 35 / 65 }, module: 1200 * 65 / 35, besoin: RESERVE_HAUT * (TOT('Iron Ingot') - LINGOTS_FER_MODULES - 403), machines: '35 raffineries' }, // 403 : lingots de l'acier massif du plan (Solid Steel), remplace par l'acier compacte (19/11)
  { id: 'cal', nom: 'calcaire', par: { Stone: 1 }, module: MINE, besoin: CALCAIRE_BETON + SILICE_CARTES * 37.5 / 52.5, machines: 'foreuses, calcaire expedie tel quel' },
  ...(SILICE_CARTES ? [{ id: 'mqz', nom: 'quartz', par: { RawQuartz: 1 }, module: MINE, besoin: SILICE_CARTES * 22.5 / 52.5, machines: 'foreuses, quartz expedie tel quel' }] : []),
  ...(FE_MIN ? [{ id: 'mfe', nom: 'minerai de fer', par: { Iron: 1 }, module: MINE, besoin: LINGOTS_FER_MODULES * 35 / 65 + MINERAI_ACIER, machines: 'foreuses, minerai expedie tel quel' }] : []),
  { id: 'lcu', nom: 'lingots de cuivre', par: { Copper: 15 / 37.5 }, module: 1200 * 37.5 / 15, besoin: RESERVE_HAUT * (TOT('Copper Ingot') - 2625 - TOT('Copper Sheet') - LINGOTS_FIL - TOT('Alclad Aluminum Sheet') / 3 - POUDRE), machines: '80 raffineries' }, // alclad : cuivre en minerai dans le module aluminium (19/11)
  ...(CU_FIL || TOLES_CONSO ? [{ id: 'mcu', nom: 'minerai de cuivre', par: { Copper: 1 }, module: MINE, besoin: (LINGOTS_FIL + TOLES_CONSO + TOT('Alclad Aluminum Sheet') / 3 + POUDRE) * 0.4, machines: 'foreuses, minerai expedie tel quel' }] : []),
  ...(TOLES_P1 ? [{ id: 'tcu', nom: 'toles a la vapeur', par: { Copper: 0.4 }, module: 112.5, besoin: TOLES_P1, machines: '3 raffineries de lingots + 5 de toles' }] : []),
  { id: 'lca', nom: 'lingots de caterium', par: { Gold: 2 }, module: 600, besoin: TOT('Caterium Ingot') - (fs.existsSync(S + 'passe-nuke.json') ? 0 : 525), machines: '50 raffineries' }, // nucleaire place (passe-nuke.json) : ses 525 lingots de caterium viennent d'ici (19/11)
  { id: 'cqz', nom: 'cristaux de quartz', par: { RawQuartz: 67.5 / 52.5 }, module: 18 * 52.5, besoin: TOT('Quartz Crystal'), machines: '18 raffineries' }, // 18 raffineries entieres : 945 cristaux pour 1 215 quartz (19/11)
  // beton : fabrique chez son consommateur (passes 2 et suivantes, beton-local.js) ; plus en passe 1
  // acier compacte (recette lue en jeu : 5 minerai de fer + 2,5 charbon compacte -> 10 acier par fonderie) : module de 12
  // fonderies = 120 acier = une fonderie de poutres moulees ; charbon compacte importe du complexe carburant par train.
  // Besoin : tout l'acier des poutres moulees du plan (21,73 fonderies x 120 = 2 608 : 2 004 compacte + 604 massif) ; la
  // quantite reellement faite est bornee par le charbon compacte du carburant (contrainte cc ci-dessous), le reste en manque
  { id: 'aco', prio: 5, nom: 'acier compacte', par: { Iron: 0.5 }, module: 120, besoin: ACIER_P1 * TOT('Steel Ingot'), machines: '12 fonderies', importe: 0.25 },
  { id: 'sil', nom: 'silice bon marche', par: { RawQuartz: 11.25 / 26.25, Stone: 18.75 / 26.25 }, module: 1680, besoin: SIL_P1 * (TOT('Silica') - 2520), machines: '32 assembleuses' }, // Cheap Silica : 52,5 / min par assembleuse (libelle corrige le 19/11, etait 64)
];
const RES = [...new Set(PRODUITS.flatMap((p) => Object.keys(p.par)))];
const TRAIN = arg('train', 0.05), CARBURANT = { x: 64000, y: -282800 }; // melangeurs de carburant pour fusees (charbon compacte)
// charbon compacte reellement produit par le complexe carburant (lu en jeu le 18/11/2026) : 35 melangeurs Recipe_RocketFuel
// x 10 + 10 melangeurs Recipe_Alternate_RocketFuel_Nitro x 25 = 600/min, tous a cadence 100 % ; aucun consommateur sur place
// autre que les fonderies d'acier compacte (le turbocarburant du complexe prend du coke, pas du charbon compacte)
const CHARBON_COMPACTE = arg('charbon', 600);
// Depuis le 19/11/2026 (« integrer les 7.5 modules de rocket fuel ») : le carburant est place par passe-carburant.js ; le
// charbon compacte vient de ses poles (0,12 par m3 de carburant), chacun plafonne a sa production. Sans ce fichier :
// l'ancien complexe (CARBURANT, CHARBON_COMPACTE).
const CARB = fs.existsSync(S + 'passe-carburant.json') && !process.argv.includes('--ancien-carburant') ? JSON.parse(fs.readFileSync(S + 'passe-carburant.json', 'utf8')) : null;
const SOURCES_CC = CARB ? CARB.poles.filter((p) => p.cc > 0).map((p) => ({ x: p.x, y: p.y, cc: p.cc })) : [{ x: CARBURANT.x, y: CARBURANT.y, cc: CHARBON_COMPACTE }];
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
const { sites } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
// gisements libres regroupes par site et par ressource ; poles candidats : un site par tranche de 400 m
const noeuds = [];
// minerai deja pris par la passe des modules (carburant + nucleaire, passe-carburant.json .pris), retire des gisements
const PRIS_MOD = CARB ? CARB.pris || [] : [];
const prisDe = (n) => PRIS_MOD.filter((p) => p.res === n.res && Math.hypot(p.x - n.x, p.y - n.y) < 100).reduce((s, p) => s + p.q, 0);
for (const s of sites) { const par = {}; for (const n of s.noeuds) if (RES.includes(n.res)) { const g = par[n.res] || (par[n.res] = { res: n.res, debit: 0, x: 0, y: 0, k: 0 }); g.debit += Math.max(0, (RATE[n.purity] || 0) - prisDe(n)); g.x += n.x; g.y += n.y; g.k++; } for (const g of Object.values(par)) noeuds.push({ res: g.res, debit: g.debit, x: g.x / g.k, y: g.y / g.k, gis: g.k, i: noeuds.length }); }
// nucleaire libere (passe-nuke.json, 19/11/2026 : « on libere vraiment toutes les ressources ») : gisements rendus par le
// nucleaire et le carburant (liberes-modules.json) pour les minerais de la passe 1, moins ce que les modules en prennent
if (CARB && fs.existsSync(S + 'passe-nuke.json')) {
  let n0 = 0;
  for (const e of JSON.parse(fs.readFileSync(S + 'liberes-modules.json', 'utf8'))) { if (!RES.includes(e.res)) continue; const q = Math.max(0, e.q - prisDe(e)); if (q > 0) { noeuds.push({ res: e.res, debit: q, x: e.x, y: e.y, gis: 1, i: noeuds.length, exploite: true }); n0 += q; } }
  console.log('gisements rendus par le nucleaire et le carburant, apres les modules :', Math.round(n0), '/min de minerai');
}
if (PRIS_MOD.length) console.log('minerai de la passe 1 pris par les modules :', RES.map((r) => r + ' ' + PRIS_MOD.filter((p) => p.res === r).reduce((s, p) => s + p.q, 0)).filter((x) => !/ 0$/.test(x)).join(', ') || 'aucun');
// fer des 2 foreuses de N85 E78 qui nourrissent aujourd'hui l'acier compacte : rendu au modele (l'acier compacte y est place)
{
  const aval = require(S + 'aval-extracteurs.json');
  const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
  const tous = find(require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options.find((t) => t.tabId === 'resource_nodes'));
  for (const o of aval) {
    if (!/OreIron/.test(o.ressource || '') || !Object.keys(o.feuilles).some((k) => /IngotSteel/.test(k))) continue;
    const n = tous.find((m) => String(m.pathName).split('.').pop() === String(o.gisement).split('.').pop()); if (!n) continue;
    noeuds.push({ res: 'Iron', debit: RATE[n.purity] || 0, x: n.x, y: n.y, gis: 1, i: noeuds.length, exploite: true });
    console.log('fer de l\'acier compacte rendu au modele :', card(n.x, n.y), n.purity);
  }
}
const poles = []; for (const s of [...sites].sort((a, b) => Object.values(b.tot).reduce((x, y) => x + y, 0) - Object.values(a.tot).reduce((x, y) => x + y, 0))) if (!poles.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 40000)) poles.push({ j: poles.length, x: s.x, y: s.y });

const arcs = [], parPole = poles.map(() => []);
for (const n of noeuds) for (const h of poles) { const d = Math.hypot(n.x - h.x, n.y - h.y); if (d <= RMAX) { const a = { n: n.i, h: h.j, d: d / 100, r: n.res }; arcs.push(a); parPole[h.j].push(a); } }
const couples = [];
for (const p of PRODUITS) for (const h of poles) { const dispo = {}; for (const a of parPole[h.j]) dispo[a.r] = (dispo[a.r] || 0) + noeuds[a.n].debit; if (Object.keys(p.par).every((r) => dispo[r] > 0)) couples.push({ p, h: h.j }); }
const libre = {}; for (const n of noeuds) libre[n.res] = (libre[n.res] || 0) + n.debit;
const demande = {}; for (const p of PRODUITS) for (const [r, k] of Object.entries(p.par)) demande[r] = (demande[r] || 0) + p.besoin * k;
console.log('minerai demande / libre :', Object.keys(demande).map((r) => r + ' ' + Math.round(demande[r]) + '/' + libre[r]).join(', '));
console.log('gisements', noeuds.length, '| poles candidats', poles.length, '| arcs', arcs.length, '| couples', couples.length);
const fv = (a) => 'f_' + a.n + '_' + a.h, xv = (c) => 'x_' + c.p.id + '_' + c.h, kv = (c) => 'k_' + c.p.id + '_' + c.h, ov = (h) => 'o_' + h;
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const ouverts = [...new Set(couples.map((c) => c.h))];
// manque : penalise par minerai non transforme (100 000 par minerai : passe avant le cout d'ouverture d'un pole ;
// a 1 000, le solveur preferait laisser 1 027 cristaux de cote plutot qu'ouvrir un pole de 2 millions)
const L = ['Minimize', ' obj: ' + arcs.map((a) => T(a.d, fv(a))).join('') + ouverts.map((h) => T(F, ov(h))).join('') + couples.map((c) => T(50, kv(c))).join('') + couples.filter((c) => c.p.importe).flatMap((c) => SOURCES_CC.map((s, k) => T(TRAIN * Math.hypot(poles[c.h].x - s.x, poles[c.h].y - s.y) / 100, 'cc_' + k + '_' + c.p.id + '_' + c.h))).join('') + PRODUITS.map((p) => T(100000 * (p.prio || 1) * Object.values(p.par).reduce((a, b) => a + b, 0), 'm_' + p.id)).join(''), 'Subject To'];
const arcsDe = noeuds.map(() => []); for (const a of arcs) arcsDe[a.n].push(a);
for (const n of noeuds) if (arcsDe[n.i].length) L.push(' sup_' + n.i + ':' + arcsDe[n.i].map((a) => T(1, fv(a))).join('') + ' <= ' + n.debit);
for (const h of poles) for (const r of RES) { const cs = couples.filter((c) => c.h === h.j && c.p.par[r]); if (!cs.length) continue; L.push(' bal_' + h.j + '_' + r + ':' + parPole[h.j].filter((a) => a.r === r).map((a) => T(1, fv(a))).join('') + cs.map((c) => T(-c.p.par[r], xv(c))).join('') + ' >= 0'); }
for (const p of PRODUITS) L.push(' dem_' + p.id + ':' + couples.filter((c) => c.p === p).map((c) => T(1, xv(c))).join('') + ' + 1 m_' + p.id + ' >= ' + p.besoin.toFixed(3));
// import plafonne : charbon compacte du carburant
{
  const ci = couples.filter((c) => c.p.importe);
  for (const c of ci) L.push(' cci_' + c.p.id + '_' + c.h + ':' + SOURCES_CC.map((s, k) => T(1, 'cc_' + k + '_' + c.p.id + '_' + c.h)).join('') + T(-c.p.importe, xv(c)) + ' = 0');
  SOURCES_CC.forEach((s, k) => { if (ci.length) L.push(' ccs_' + k + ':' + ci.map((c) => T(1, 'cc_' + k + '_' + c.p.id + '_' + c.h)).join('') + ' <= ' + s.cc); });
}
// convoyeurs de minerai : une ligne Mk6 par tranche de 1 200/min et par gisement (nl entier), LIGNE par ligne et par m
const LIGNE = arg('ligne', 500), lv = (a) => 'nl_' + a.n + '_' + a.h;
for (const a of arcs) L.push(' li_' + a.n + '_' + a.h + ': 1 ' + fv(a) + ' - 1200 ' + lv(a) + ' <= 0');
L[1] += arcs.map((a) => T(LIGNE * a.d, lv(a))).join('');
const kmax = (p) => Math.ceil(p.besoin / p.module);
for (const c of couples) { L.push(' cap_' + c.p.id + '_' + c.h + ': 1 ' + xv(c) + T(-c.p.module, kv(c)) + ' <= 0'); L.push(' ouv_' + c.p.id + '_' + c.h + ': 1 ' + kv(c) + ' - ' + kmax(c.p) + ' ' + ov(c.h) + ' <= 0'); }
L.push('Bounds', ...couples.map((c) => ' 0 <= ' + kv(c) + ' <= ' + kmax(c.p)), ...ouverts.map((h) => ' 0 <= ' + ov(h) + ' <= 1'), ...arcs.map((a) => ' 0 <= ' + lv(a) + ' <= 10'));
L.push('General', ...couples.map((c) => ' ' + kv(c)), ...ouverts.map((h) => ' ' + ov(h)), ...arcs.map((a) => ' ' + lv(a)), 'End');
fs.writeFileSync(S + 'passe1.lp', L.join('\n'));
const t0 = Date.now();
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe1.lp', S + 'passe1-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = JSON.parse(fs.readFileSync(S + 'passe1-sol.json', 'utf8'));
const val = (v) => sol.columns[v] || 0;
console.log('statut', sol.status, '| ecart', sol.gap != null ? (100 * sol.gap).toFixed(2) + ' %' : '-', '| en', Math.round((Date.now() - t0) / 1000), 's');
const out = [];
for (const p of PRODUITS) {
  const cs = couples.filter((c) => val(xv(c)) > 0.5 && c.p === p);
  const mods = cs.reduce((a, c) => a + Math.round(val(kv(c))), 0), prod = cs.reduce((a, c) => a + val(xv(c)), 0);
  console.log('==', p.nom, '(module :', p.machines + ',', Math.round(p.module), '/min) : besoin', Math.round(p.besoin), '| produit', Math.round(prod), '|', mods, 'modules |', cs.length, 'poles | manque', Math.round(val('m_' + p.id)));
  for (const c of cs.sort((a, b) => val(xv(b)) - val(xv(a)))) {
    const h = poles[c.h]; const k = Math.round(val(kv(c)));
    out.push({ produit: p.nom, modules: k, x: h.x, y: h.y, prod: Math.round(val(xv(c))), pris: {}, gisements: 0, rayon: 0, eau: null, eauM3: 0 });
  }
  console.log('   ', cs.sort((a, b) => val(xv(b)) - val(xv(a))).map((c) => card(poles[c.h].x, poles[c.h].y) + ' ' + Math.round(val(kv(c)))).join(' | '));
}
// rayon de chaque pole : gisement le plus loin qui lui envoie du minerai
for (const o of out) { const h = poles.find((q) => q.x === o.x && q.y === o.y); const as = parPole[h.j].filter((a) => val(fv(a)) > 0.5); o.rayon = Math.round(Math.max(0, ...as.map((a) => a.d))); o.gisements = as.reduce((s, a) => s + noeuds[a.n].gis, 0); }
const usage = {}; for (const a of arcs) usage[a.r] = (usage[a.r] || 0) + val(fv(a));
console.log('minerai utilise / libre :', RES.map((r) => r + ' ' + Math.round(usage[r] || 0) + '/' + libre[r]).join(', '));
console.log('poles ouverts :', ouverts.filter((h) => val(ov(h)) > 0.5).length);
console.log('charbon compacte importe :', Math.round(couples.filter((c) => c.p.importe).reduce((a, c) => a + c.p.importe * val(xv(c)), 0)), '/', SOURCES_CC.reduce((s, x) => s + x.cc, 0), CARB ? '(poles de passe-carburant.json)' : '(ancien complexe)');
fs.writeFileSync(S + 'passe1.json', JSON.stringify(out));
// convoyeurs de minerai retenus (gisement -> pole), pour le metre
{ const m = arcs.filter((a) => val(fv(a)) > 0.5).map((a) => ({ res: a.r, de: { x: noeuds[a.n].x, y: noeuds[a.n].y }, vers: { x: poles[a.h].x, y: poles[a.h].y }, q: Math.round(val(fv(a))), m: Math.round(a.d), lignes: Math.round(val(lv(a))) })); fs.writeFileSync(S + 'minerai.json', JSON.stringify(m)); console.log('convoyeurs de minerai :', m.reduce((s, x) => s + x.lignes, 0), 'lignes,', (m.reduce((s, x) => s + x.lignes * x.m, 0) / 1000).toFixed(1), 'km, plus long', Math.max(0, ...m.map((x) => x.m)), 'm'); }
// registre des paires de gares (gares.js) : remis a zero, puis le charbon compacte du carburant vers chaque pole d'acier
// HARDCODE (estimation) : pile du charbon compacte supposee 100 (absente de piles.json) -> plafond d'un quai 1 793/min ;
// a relire en jeu par stackSize(['Desc_CompactedCoal_C'])
{
  const G = require(S + 'gares.js'); G.raz(S);
  const CAPCC = 2400 * 3200 / (3200 + 2400 * 0.4513);
  // liaisons du carburant (passe-carburant.js, resolue avant) remises dans le registre
  if (CARB) for (const t of CARB.trains) G.ajoute(S, t.de, t.vers, t.quais, t.item, t.q);
  const n0 = G.registre(S).paires.length;
  for (const c of couples.filter((c) => c.p.importe && val(xv(c)) > 0.5)) SOURCES_CC.forEach((s, k) => { const q = val('cc_' + k + '_' + c.p.id + '_' + c.h); if (q > 0.5) G.ajoute(S, s, poles[c.h], Math.ceil(q / CAPCC), 'charbon compacte', q); });
  console.log('paires de gares : registre remis a zero,', n0, 'paire(s) du carburant,', G.registre(S).paires.length - n0, 'de plus pour le charbon compacte');
}
// calcaire restant par gisement apres la silice, pour le beton des passes suivantes
fs.writeFileSync(S + 'calcaire-reste1.json', JSON.stringify(noeuds.filter((n) => n.res === 'Stone').map((n) => ({ x: n.x, y: n.y, debit: n.debit, reste: Math.max(0, n.debit - arcs.filter((a) => a.n === n.i).reduce((s, a) => s + val(fv(a)), 0)) }))));
