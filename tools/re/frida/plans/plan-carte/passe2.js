// Passe 2 du plan par niveaux (utilisateur, 18/11/2026 : « go ») : produits de niveau 2 (consomment les lingots de la
// passe 1), modules a procede unique en piles de 6, places aux poles de la passe 1 par programme lineaire en nombres
// entiers (HiGHS natif). Un lingot transforme sur son pole ne coute rien ; envoye a un autre pole, il voyage en train :
// cout par lingot = TRAIN x distance (m) + ouverture de la liaison (cout fixe par liaison objet / depart / arrivee).
//   node passe2.js [--train 0.05] [--liaison 1000000] [--temps 300]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const TOT = require(S + 'plan-totaux.js'); console.log('besoins :', TOT.source); // redimensionnement (utilisateur, 20/11/2026 : « go avec le redimensionnement »)
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const TRAIN = arg('train', 0.05), LIAISON = arg('liaison', 1000000), TEMPS = arg('temps', 300);
// cout d'un quai (wagon et ligne de quai) et d'une paire de gares de 4 quais (gares.js, rationalisation du 18/11/2026) :
// avant, 2 000 000 par quai et pas de gare ; une liaison d'un quai coute maintenant 6 500 000, quatre objets dans la meme
// paire 8 000 000 au lieu de 26 000 000 en quatre paires
const QUAI = arg('quai', 500000), GARE = arg('gare', 6000000);
// trains (utilisateur, 18/11/2026 : « on ne peut pas transporter par train les matieres qui necessitent trop de debit »,
// « quartz c'est faisable, mais quickwire / vis pas question », « fil non plus ») : fil, vis, quickwire ne voyagent
// jamais ; les autres par quais entiers, 4 au plus par liaison (gare de 4 quais) ; plafond d'un quai selon la pile (lue en
// jeu, piles.json) : 2 convoyeurs Mk6 (2 400/min), wagon de 32 piles, blocage de 27 s
const PILES = JSON.parse(fs.readFileSync(S + 'piles.json', 'utf8'));
const DESC = { cal: 'Desc_Stone_C', cc: 'Desc_CompactedCoal_C', mcu: 'Desc_OreCopper_C', mfe: 'Desc_OreIron_C', lfe: 'Desc_IronIngot_C', lcu: 'Desc_CopperIngot_C', lca: 'Desc_GoldIngot_C', aco: 'Desc_SteelIngot_C', bet: 'Desc_Cement_C', fil: 'Desc_Wire_C', tuy: 'Desc_SteelPipe_C', pla: 'Desc_IronPlate_C', vis: 'Desc_IronScrew_C', tol: 'Desc_CopperSheet_C', qwi: 'Desc_HighSpeedWire_C', sil: 'Desc_Silica_C' };
const INTERDIT = new Set(['fil', 'vis', 'qwi']);
const CAP = (i) => { const C = 32 * (PILES[DESC[i]] || 100); return Math.min(1600, 2400 * C / (C + 2400 * 0.4513)); }; // 1 600 /min au plus par quai, pur ou partage (utilisateur, 20/11/2026 : « on a dit 1600/min max »)
// intrants de niveau 1 par unite produite ; module ; besoin du plan (quickwire : hors celle du nucleaire)
// fer (utilisateur, 19/11/2026 : « pour tous les modules qui consomment des lingots de fer, il vaut mieux compter les intrants
// en minerai de fer plutot qu'en lingots ») : le minerai voyage (35 minerai -> 65 lingots purs : 1,86 fois moins d'objets), les
// raffineries de lingots purs (65 / min) sont dans le module consommateur ; MF = minerai par lingot
const MF = 35 / 65;
// tailles de modules (utilisateur, 19/11/2026 : « revoir la taille des modules », « on doit inclure les raffineries de
// transformation des minerais dans les modules qui consomment du minerai ») : raffineries de lingots purs (65 / min) en nombre
// entier dans le module, plus petite taille ou tout tombe juste (raffineries arrondies au-dessus, 4 % de marge au plus)
const PRODUITS = [
  // fil, vis, quickwire : plus de modules a part, fabriques dans les modules qui les consomment (modules composes, passes 3-4)
  // tuyaux : besoin du plan (24 322) moins ceux que les modules stators composes font eux-memes (3 par stator x 2 874)
  { id: 'tuy', prio: 5, nom: 'tuyaux en fer', par: { mfe: 4 * MF }, module: 325, besoin: TOT('Steel Pipe') - 3 * TOT('Stator'), machines: '13 constructeurs + 20 raffineries de lingots purs' },
  { id: 'pla', prio: 3, nom: 'plaques de fer', par: { mfe: 1.5 * MF }, module: 260, besoin: TOT('Iron Plate') - (process.argv.includes('--plaques-passe2') ? 0 : TOT('Reinforced Iron Plate') * 56.25 / 16.875 + TOT('Empty Canister') * 0.5), machines: '13 constructeurs + 6 raffineries de lingots purs' }, // plaques des plaques renforcees et des canisters faites dans ces modules (19/11)
  { id: 'tol', prio: 5, nom: 'toles a la vapeur', par: { lcu: 1 }, module: 1080, besoin: TOT('Copper Sheet'), machines: '48 raffineries' },
  { id: 'pou', prio: 1, nom: 'poudre de cuivre', par: { mcu: 6 * 0.4 }, module: 200, besoin: TOT('Copper Powder'), machines: '4 constructeurs + 32 raffineries de lingots purs' }, // cuivre en minerai (19/11)
  // poutres moulees (recette lue en jeu : 120 acier + 80 beton -> 45 poutres par fonderie) : module de 2 fonderies
  // poutres moulees avec leur acier compacte (19/11/2026 : « l'acier c'est charbon et minerai de fer », « oui fait le ») : 2 fonderies
  // de poutres + 24 fonderies d'acier compacte (5 minerai + 2,5 charbon compacte -> 10 acier) ; 240 acier = 120 minerai + 60 charbon
  // compacte pour 90 poutres ; le charbon compacte vient des modules de carburant (passe-carburant.json)
  { id: 'pmo', prio: 8, nom: 'poutres moulees', par: { mfe: 120 / 45 * 0.5, cc: 120 / 45 * 0.25, cal: 80 / 45 * 1.5 }, module: 90, besoin: TOT('Steel Beam'), machines: '2 fonderies de poutres + 24 fonderies d\'acier compacte + 2 raffineries de beton' }, // beton fait dans le module, calcaire en intrant (19/11)
  // toles de cuivre faites en passe 1 (utilisateur, 19/11/2026 : « un module tole de cuivre a distinguer du module lingot de
  // cuivre », « un mixte de raffineries lingot & toles a la bonne proportion ») : plus de module de toles ici quand passe1.json
  // en contient (le module 'tol' ci-dessus est retire juste apres la liste)
];
if (!process.argv.includes('--toles-passe2')) { PRODUITS.splice(PRODUITS.findIndex((p) => p.id === 'tol'), 1); console.log('toles de cuivre : faites chez leurs consommateurs depuis le minerai, pas de module de toles en passe 2'); }
const ITEMS = { cal: 'calcaire', cc: 'charbon compacte', mcu: 'minerai de cuivre', mfe: 'minerai de fer', lfe: 'lingots de fer', lcu: 'lingots de cuivre', lca: 'lingots de caterium', aco: 'acier compacte' }; // beton : fabrique sur place (beton-local.js)
const NOM1 = { 'calcaire': 'cal', 'minerai de cuivre': 'mcu', 'minerai de fer': 'mfe', 'lingots de fer': 'lfe', 'lingots de cuivre': 'lcu', 'lingots de caterium': 'lca', 'acier compacte': 'aco' };
const p1 = JSON.parse(fs.readFileSync(S + 'passe1.json', 'utf8'));
const poles = []; const key = (e) => e.x + ',' + e.y;
for (const e of p1) if (!poles.some((p) => key(p) === key(e))) poles.push({ j: poles.length, x: e.x, y: e.y, offre: {} });
for (const e of p1) if (NOM1[e.produit]) { const p = poles.find((q) => key(q) === key(e)); p.offre[NOM1[e.produit]] = (p.offre[NOM1[e.produit]] || 0) + e.prod; }
// charbon compacte des modules de carburant (poles ajoutes apres ceux de la passe 1 : leurs indices restent ceux de passe1.json)
if (fs.existsSync(S + 'passe-carburant.json')) for (const c of JSON.parse(fs.readFileSync(S + 'passe-carburant.json', 'utf8')).poles || []) { if (!(c.cc > 0)) continue; let p = poles.find((q) => key(q) === key(c)); if (!p) { p = { j: poles.length, x: c.x, y: c.y, offre: {} }; poles.push(p); } p.offre.cc = (p.offre.cc || 0) + c.cc; }
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const gv = (i, s, t) => 'g_' + i + '_' + s + '_' + t, yv = (i, s, t) => 'y_' + i + '_' + s + '_' + t, xv = (p, t) => 'x_' + p.id + '_' + t, kv = (p, t) => 'k_' + p.id + '_' + t;
if (process.env.PLAN_POLES) { fs.writeFileSync(S + 'poles-passe2.json', JSON.stringify(poles.map((p) => ({ j: p.j, x: p.x, y: p.y, source: !!p.source })))); process.exit(0); }
// sources les plus proches seulement (utilisateur, 19/11/2026 : « y'a moyen de reduire la duree des passes, c'est super long ») :
// pour chaque objet et chaque destination, les KSRC poles sources les plus proches (plus le pole lui-meme) ; --ksrc 0 = toutes
const KSRC = arg('ksrc', 6);
const flux = []; for (const i of Object.keys(ITEMS)) { const srcs = poles.filter((s) => (s.offre[i] || 0) > 0); for (const t of poles) { const ok = KSRC > 0 ? new Set(srcs.filter((s) => s.j !== t.j).map((s) => ({ j: s.j, d: dist(s, t) })).sort((a, b) => a.d - b.d).slice(0, KSRC).map((x) => x.j)) : null; for (const s of srcs) if (s.j === t.j || (!INTERDIT.has(i) && (!ok || ok.has(s.j)))) flux.push({ i, s: s.j, t: t.j, d: dist(s, t) }); } }
const fluxDe = new Map(); for (const f of flux) { const k = f.i + '|' + f.s; if (!fluxDe.has(k)) fluxDe.set(k, []); fluxDe.get(k).push(f); }
// poles de gare (gares.js) : convoyeur jusqu'au pole de gare (BELT par objet et par m), train entre poles de gare ; deux
// poles du meme pole de gare : convoyeur seul, sans quai
const BELT = arg('belt', 0.5), GT = require(S + 'gares.js').trajet;
for (const f of flux) if (f.s !== f.t) Object.assign(f, GT(S, poles[f.s], poles[f.t]));
const train = (f) => f.s !== f.t && !f.meme;
const offreTot = {}; for (const p of poles) for (const [i, q] of Object.entries(p.offre)) offreTot[i] = (offreTot[i] || 0) + q;
const dem = {}; for (const p of PRODUITS) for (const [i, a] of Object.entries(p.par)) dem[i] = (dem[i] || 0) + p.besoin * a;
console.log('poles', poles.length, '| lingots demandes / produits en passe 1 :', Object.keys(ITEMS).map((i) => ITEMS[i] + ' ' + Math.round(dem[i]) + '/' + Math.round(offreTot[i] || 0)).join(', '));
const kmax = (p) => Math.ceil(p.besoin / p.module);
const L = ['Minimize', ' obj:' + flux.filter((f) => f.s !== f.t).map((f) => T(TRAIN * f.dt + BELT * f.db, gv(f.i, f.s, f.t)) + '').join('') + PRODUITS.flatMap((p) => poles.map((t) => T(50, kv(p, t.j)))).join('') + PRODUITS.map((p) => T(100000 * (p.prio || 1) * Object.values(p.par).reduce((a, b) => a + b, 0), 'm_' + p.id)).join(''), 'Subject To'];
for (const s of poles) for (const i of Object.keys(s.offre)) { const fs_ = fluxDe.get(i + '|' + s.j) || []; if (fs_.length) L.push(' off_' + i + '_' + s.j + ':' + fs_.map((f) => T(1, gv(f.i, f.s, f.t))).join('') + ' <= ' + s.offre[i].toFixed(3)); }
for (const t of poles) for (const i of Object.keys(ITEMS)) { const fs_ = flux.filter((f) => f.i === i && f.t === t.j); const ps = PRODUITS.filter((p) => p.par[i]); if (!fs_.length) { L.push(' bal_' + i + '_' + t.j + ':' + ps.map((p) => T(p.par[i], xv(p, t.j))).join('') + ' <= 0'); continue; } L.push(' bal_' + i + '_' + t.j + ':' + fs_.map((f) => T(1, gv(f.i, f.s, f.t))).join('') + ps.map((p) => T(-p.par[i], xv(p, t.j))).join('') + ' >= 0'); }
for (const p of PRODUITS) L.push(' dem_' + p.id + ':' + poles.map((t) => T(1, xv(p, t.j))).join('') + ' + 1 m_' + p.id + ' >= ' + p.besoin.toFixed(3));
for (const p of PRODUITS) for (const t of poles) L.push(' cap_' + p.id + '_' + t.j + ': 1 ' + xv(p, t.j) + T(-p.module, kv(p, t.j)) + ' <= 0');
// quais : par objet et par couple de poles de gare (Q, gares.quais)
L.push('Bounds', ...PRODUITS.flatMap((p) => poles.map((t) => ' 0 <= ' + kv(p, t.j) + ' <= ' + kmax(p))));
L.push('General', ...PRODUITS.flatMap((p) => poles.map((t) => ' ' + kv(p, t.j))), 'End');
const BL = require(S + 'beton-local.js')({ S, poles, PRODUITS, xv, T, entree: 'calcaire-reste1.json', sortie: 'calcaire-reste2.json' });
L[1] += BL.objectif;
L.splice(L.indexOf('Bounds'), 0, ...BL.contraintes);
L.splice(L.indexOf('Bounds') + 1, 0, ...BL.bornes);
L.splice(L.indexOf('General') + 1, 0, ...BL.entiers);
const Q = require(S + 'gares.js').quais({ S, nom: '2', QUAI, flux: flux.filter(train).map((f) => ({ g: gv(f.i, f.s, f.t), item: ITEMS[f.i], a: poles[f.s], b: poles[f.t], cap: CAP(f.i), u: Math.min(poles[f.s].offre[f.i] || Infinity, dem[f.i] || Infinity) })) });
const G = require(S + 'gares.js')({ S, nom: '2', GARE, liens: Q.liens });
L[1] += G.objectif + Q.objectif;
L.splice(L.indexOf('Bounds'), 0, ...G.contraintes, ...Q.contraintes);
L.splice(L.indexOf('Bounds') + 1, 0, ...G.bornes, ...Q.bornes);
L.splice(L.indexOf('General') + 1, 0, ...G.entiers, ...Q.entiers);
fs.writeFileSync(S + 'passe2.lp', L.join('\n'));
const t0 = Date.now();
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe2.lp', S + 'passe2-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = JSON.parse(fs.readFileSync(S + 'passe2-sol.json', 'utf8'));
const val = (v) => sol.columns[v] || 0;
console.log('statut', sol.status, '| ecart', sol.gap != null ? (100 * sol.gap).toFixed(2) + ' %' : '-', '| en', Math.round((Date.now() - t0) / 1000), 's');
const out = [];
for (const p of PRODUITS) {
  const ts = poles.filter((t) => val(xv(p, t.j)) > 0.5);
  const mods = ts.reduce((a, t) => a + Math.round(val(kv(p, t.j))), 0), prod = ts.reduce((a, t) => a + val(xv(p, t.j)), 0);
  console.log('==', p.nom, '(' + p.machines + ',', p.module, '/min) : besoin', Math.round(p.besoin), '| produit', Math.round(prod), '|', mods, 'modules |', ts.length, 'poles | manque', Math.round(val('m_' + p.id)));
  console.log('   ', ts.sort((a, b) => val(kv(p, b.j)) - val(kv(p, a.j))).map((t) => card(t.x, t.y) + ' ' + Math.round(val(kv(p, t.j)))).join(' | '));
  for (const t of ts) out.push({ produit: p.nom, modules: Math.round(val(kv(p, t.j))), x: t.x, y: t.y, prod: Math.round(val(xv(p, t.j))) });
}
{ const b = BL.lire(val); out.push(...b.modules); console.log('== beton humide sur place (10 raffineries, 800 /min) :', b.modules.reduce((s, m) => s + m.modules, 0), 'modules,', b.modules.length, 'poles |', b.modules.map((m) => card(m.x, m.y) + ' ' + m.modules).join(' | '), '| calcaire pris', Math.round(b.calcaire)); }
const convoyeurs = flux.filter((f) => f.s !== f.t && f.meme && val(gv(f.i, f.s, f.t)) > 0.5).map((f) => ({ item: ITEMS[f.i], de: { x: poles[f.s].x, y: poles[f.s].y }, vers: { x: poles[f.t].x, y: poles[f.t].y }, q: Math.round(val(gv(f.i, f.s, f.t))), m: Math.round(f.db) }));
console.log('== convoyeurs entre poles d\'un meme pole de gare :', convoyeurs.length, convoyeurs.map((c) => c.item + ' ' + c.q + ' sur ' + c.m + ' m').join(' | '));
const trains = Q.trains(val);
const acces = flux.filter((f) => train(f) && val(gv(f.i, f.s, f.t)) > 0.5).flatMap((f) => { const q = Math.round(val(gv(f.i, f.s, f.t))); return [{ item: ITEMS[f.i], sens: 'depart', site: { x: poles[f.s].x, y: poles[f.s].y }, pole: { x: f.ha.x, y: f.ha.y }, q }, { item: ITEMS[f.i], sens: 'arrivee', site: { x: poles[f.t].x, y: poles[f.t].y }, pole: { x: f.hb.x, y: f.hb.y }, q }]; });
console.log('== liaisons par train :', trains.length, '| paires de gares :', JSON.stringify(G.enregistre(val, (l) => l.q.reduce((s, v) => s + val(v), 0))));
for (const l of trains.sort((a, b) => b.q - a.q)) console.log('  ', l.item.padEnd(20), card(l.de.x, l.de.y).padEnd(11), '->', card(l.vers.x, l.vers.y).padEnd(11), String(Math.round(l.q)).padStart(6), '/min,', l.quais, 'quai(s), plafond', Math.round(l.quais * CAP(Object.keys(ITEMS).find((k) => ITEMS[k] === l.item))), '/min,', (l.d / 1000).toFixed(1), 'km');
// lingots et acier restants par pole, pour les modules composes des passes 3 et 4
// reste par pole (offre - flux sortants, sur place compris), calcule par la consommation (le flux sur place ne coute rien)
{
  const conso = (i, t) => PRODUITS.reduce((a, p) => a + (p.par[i] || 0) * val(xv(p, t)), 0);
  const recu = (i, t) => poles.reduce((a, s) => a + (s.j !== t ? val(gv(i, s.j, t)) : 0), 0);
  const envoye = (i, s) => poles.reduce((a, t) => a + (t.j !== s ? val(gv(i, s, t.j)) : 0), 0);
  fs.writeFileSync(S + 'reste2.json', JSON.stringify(poles.map((s) => ({ x: s.x, y: s.y, offre: Object.fromEntries(Object.entries(s.offre).map(([i, q]) => [i, Math.max(0, q - Math.max(0, conso(i, s.j) - recu(i, s.j)) - envoye(i, s.j))])) }))));
}
fs.writeFileSync(S + 'passe2.json', JSON.stringify({ modules: out, convoyeurs, acces, trains: trains.map((l) => ({ item: l.item, de: { x: l.de.x, y: l.de.y }, vers: { x: l.vers.x, y: l.vers.y }, q: Math.round(l.q), quais: l.quais })) }));
