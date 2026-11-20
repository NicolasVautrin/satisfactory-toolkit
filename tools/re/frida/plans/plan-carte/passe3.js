// Passe 3 du plan par niveaux (utilisateur, 18/11/2026 : « go ») : produits qui consomment ceux de la passe 2 (et la
// silice / le beton restants de la passe 1), modules a procede unique en piles de 6, places aux poles des passes 1-2
// (HiGHS natif). Un intrant du meme pole ne coute rien ; d'un autre pole il voyage en train (TRAIN x distance par objet
// + cout fixe par liaison).
//   node passe3.js [--train 0.05] [--liaison 1000000] [--temps 300]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const TOT = require(S + 'plan-totaux.js'); console.log('besoins :', TOT.source); // redimensionnement (utilisateur, 20/11/2026 : « go avec le redimensionnement »)
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const TRAIN = arg('train', 0.05), LIAISON = arg('liaison', 1000000), TEMPS = arg('temps', 300);
// cout d'un quai et d'une paire de gares de 4 quais (gares.js, rationalisation du 18/11/2026 ; avant : 2 000 000 par quai)
const QUAI = arg('quai', 500000), GARE = arg('gare', 6000000);
// trains (utilisateur, 18/11/2026 : « on ne peut pas transporter par train les matieres qui necessitent trop de debit »,
// « quartz c'est faisable, mais quickwire / vis pas question », « fil non plus ») : fil, vis, quickwire ne voyagent
// jamais ; les autres par quais entiers, 4 au plus par liaison (gare de 4 quais) ; plafond d'un quai selon la pile (lue en
// jeu, piles.json) : 2 convoyeurs Mk6 (2 400/min), wagon de 32 piles, blocage de 27 s
const PILES = JSON.parse(fs.readFileSync(S + 'piles.json', 'utf8'));
const DESC = { mqz: 'Desc_RawQuartz_C', cal: 'Desc_Stone_C', mfe: 'Desc_OreIron_C', mcu: 'Desc_OreCopper_C', lfe: 'Desc_IronIngot_C', lcu: 'Desc_CopperIngot_C', lca: 'Desc_GoldIngot_C', aco: 'Desc_SteelIngot_C', bet: 'Desc_Cement_C', fil: 'Desc_Wire_C', tuy: 'Desc_SteelPipe_C', pla: 'Desc_IronPlate_C', vis: 'Desc_IronScrew_C', tol: 'Desc_CopperSheet_C', qwi: 'Desc_HighSpeedWire_C', sil: 'Desc_Silica_C' };
const INTERDIT = new Set(['fil', 'vis', 'qwi']);
const CAP = (i) => { const C = 32 * (PILES[DESC[i]] || 100); return Math.min(1600, 2400 * C / (C + 2400 * 0.4513)); }; // 1 600 /min au plus par quai, pur ou partage (utilisateur, 20/11/2026 : « on a dit 1600/min max »)
// intrants par unite produite (recettes du plan), module, besoin du plan, priorite (nucleaire d'abord)
// fer (utilisateur, 19/11/2026 : « pour tous les modules qui consomment des lingots de fer, il vaut mieux compter les intrants
// en minerai de fer plutot qu'en lingots ») : le minerai voyage (35 minerai -> 65 lingots purs : 1,86 fois moins d'objets), les
// raffineries de lingots purs (65 / min) sont dans le module consommateur ; MF = minerai par lingot
const MF = 35 / 65;
// tailles de modules (utilisateur, 19/11/2026 : « revoir la taille des modules », « on doit inclure les raffineries de
// transformation des minerais dans les modules qui consomment du minerai ») : raffineries de lingots purs (65 / min) en nombre
// entier dans le module, plus petite taille ou tout tombe juste (raffineries arrondies au-dessus, 4 % de marge au plus)
// toles et plaques faites chez leurs consommateurs, a partir du minerai (utilisateur, 19/11/2026 : « ce qui consomme de la tole
// on pourrait utiliser le minerai aussi », « go pour les deux ») : une tole = 1 lingot = 0,4 minerai de cuivre (2,5 fois moins
// d'objets que la tole), une plaque = 1,5 lingot = 0,81 minerai de fer ; raffineries de tole (22,5 / min), de lingots de cuivre
// (37,5 / min) et constructeurs de plaques (20 / min) dans le module consommateur ; MC = minerai de cuivre par tole
const MC = 0.4;
const PRODUITS = [
  // modules composes (fil, vis, tuyaux internes, quickwire faits dans le module ; rapports exacts) :
  //   cables 3 constructeurs + 8 de fil (100 lingots de fer -> 90 cables) ; stators 5 assembleuses + 3 constructeurs de
  //   tuyaux + 9 de fil (412,5 lingots -> 25, montage de l'utilisateur) ; rotors 1 assembleuse + 4 constructeurs de vis
  //   (50 lingots + 22,5 toles -> 11,25, montage de l'utilisateur) ; limiteurs IA 9 assembleuses + 10 de quickwire (225 toles
  //   + 75 caterium + 375 cuivre -> 45)
  { id: 'cab', prio: 3, nom: 'cables', par: { mfe: 100 / 90 * MF }, module: 270, besoin: TOT('Cable'), machines: '9 constructeurs + 24 de fil + 5 raffineries de lingots purs' }, // raffineries a 92 % (19/11 : « go pour 9 + 24 + 5 »)
  { id: 'sta', prio: 8, nom: 'stators', par: { mfe: 412.5 / 25 * MF }, module: 25, besoin: TOT('Stator'), machines: '5 assembleuses + 3 constructeurs de tuyaux + 9 de fil + 7 raffineries de lingots purs' }, // raffineries a 90 % (19/11 : « stators /3 aussi »)
  { id: 'rot', prio: 10, nom: 'rotors', par: { mfe: 50 / 11.25 * MF, mcu: 2 * MC }, module: 11.25, besoin: TOT('Rotor'), machines: '1 assembleuse + 4 constructeurs de vis + 1 raffinerie de lingots purs + 1 raffinerie de toles + 1 de lingots de cuivre' }, // raffinerie a 75 % (19/11 : « rotors par 4 »)
  { id: 'lia', prio: 10, nom: 'limiteurs IA', par: { lca: 75 / 45, mcu: 150 / 45 + 5 * MC }, module: 45, besoin: TOT('AI Limiter'), machines: '9 assembleuses + 10 de quickwire + 10 raffineries de toles + 16 de lingots de cuivre' }, // cuivre en minerai (19/11)
  { id: 'pcb', prio: 3, nom: 'cartes de circuits', par: { mcu: 2.2 * MC, mqz: 2.2 * 22.5 / 52.5, cal: 2.2 * 37.5 / 52.5 }, module: 150, besoin: TOT('Circuit Board'), machines: '12 assembleuses + 7 assembleuses de silice + 15 raffineries de toles + 9 de lingots de cuivre' }, // silice faite dans le module (90 %), quartz + calcaire en intrants (19/11)
  { id: 'pen', prio: 3, nom: 'poutres enrobees', par: { tuy: 6, cal: 5 * 1.5 }, module: 24, besoin: TOT('Encased Industrial Beam'), machines: '6 assembleuses + 2 raffineries de beton' }, // beton fait dans le module (75 %), calcaire en intrant (19/11)
  // plaques renforcees : 3 assembleuses + 5 constructeurs de fil (56,25 plaques + 62,5 lingots de fer -> 16,875)
  { id: 'rip', prio: 3, nom: 'plaques renforcees', par: { mfe: (56.25 * 1.5 + 62.5) / 16.875 * MF }, module: 16.875, besoin: TOT('Reinforced Iron Plate'), machines: '3 assembleuses + 3 constructeurs de plaques + 5 de fil + 3 raffineries de lingots purs' },
  { id: 'can', prio: 2, nom: 'canisters', par: { mfe: 0.5 * 1.5 * MF, mcu: 0.25 * MC }, module: 360, besoin: TOT('Empty Canister'), machines: '6 assembleuses + 9 constructeurs de plaques + 5 raffineries de lingots purs + 4 raffineries de toles + 3 de lingots de cuivre' },
];
const ITEMS = { mqz: 'quartz', cal: 'calcaire', mfe: 'minerai de fer', mcu: 'minerai de cuivre', tuy: 'tuyaux en fer', pla: 'plaques de fer', tol: 'toles a la vapeur', sil: 'silice bon marche', lfe: 'lingots de fer', lcu: 'lingots de cuivre', lca: 'lingots de caterium' }; // beton : fabrique sur place (beton-local.js)
const NOM = Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [v, k]));
// offre par pole : passe 2 (modules), plus silice et beton de la passe 1 moins ce que la passe 2 en a pris
const p1 = JSON.parse(fs.readFileSync(S + 'passe1.json', 'utf8')), p2 = JSON.parse(fs.readFileSync(S + 'passe2.json', 'utf8'));
const sol2 = JSON.parse(fs.readFileSync(S + 'passe2-sol.json', 'utf8')).columns;
const poles = []; const key = (e) => e.x + ',' + e.y; const poleDe = (e) => { let p = poles.find((q) => key(q) === key(e)); if (!p) { p = { j: poles.length, x: e.x, y: e.y, offre: {} }; poles.push(p); } return p; };
// les poles de la passe 2 sont indexes comme en passe 2 (ordre de passe1.json) : on reconstruit la meme liste d'abord
for (const e of p1) poleDe(e);
for (const e of [...p1, ...p2.modules]) { const i = NOM[e.produit]; if (!i || (i === 'bet' && false)) continue; const p = poleDe(e); if (['sil', 'bet', 'tol', 'mqz'].includes(i) || p2.modules.includes(e)) /* toles : passe 1 depuis le 19/11 */ p.offre[i] = (p.offre[i] || 0) + e.prod; }
// beton pris en passe 2 (variables g_bet_s_t, s = indice du pole dans passe1.json)
for (const [k, v] of Object.entries(sol2)) { const m = /^g_bet_(\d+)_(\d+)$/.exec(k); if (m) poles[Number(m[1])].offre.bet = Math.max(0, (poles[Number(m[1])].offre.bet || 0) - v); }
// lingots restants de la passe 2 (reste2.json), entrees des modules composes
for (const r of JSON.parse(fs.readFileSync(S + 'reste2.json', 'utf8'))) { const p = poleDe(r); for (const i of ['cal', 'mcu', 'mfe', 'lfe', 'lcu', 'lca']) if ((r.offre[i] || 0) > 0.5) p.offre[i] = (p.offre[i] || 0) + r.offre[i]; }
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const gv = (i, s, t) => 'g_' + i + '_' + s + '_' + t, yv = (i, s, t) => 'y_' + i + '_' + s + '_' + t, xv = (p, t) => 'x_' + p.id + '_' + t, kv = (p, t) => 'k_' + p.id + '_' + t;
if (process.env.PLAN_POLES) { fs.writeFileSync(S + 'poles-passe3.json', JSON.stringify(poles.map((p) => ({ j: p.j, x: p.x, y: p.y, source: !!p.source })))); process.exit(0); }
// sources les plus proches seulement (utilisateur, 19/11/2026 : « y'a moyen de reduire la duree des passes, c'est super long ») :
// pour chaque objet et chaque destination, les KSRC poles sources les plus proches (plus le pole lui-meme) ; --ksrc 0 = toutes
const KSRC = arg('ksrc', 6);
const flux = []; for (const i of Object.keys(ITEMS)) { const srcs = poles.filter((s) => (s.offre[i] || 0) > 0.5); for (const t of poles) { const ok = KSRC > 0 ? new Set(srcs.filter((s) => s.j !== t.j).map((s) => ({ j: s.j, d: dist(s, t) })).sort((a, b) => a.d - b.d).slice(0, KSRC).map((x) => x.j)) : null; for (const s of srcs) if (s.j === t.j || (!INTERDIT.has(i) && (!ok || ok.has(s.j)))) flux.push({ i, s: s.j, t: t.j, d: dist(s, t) }); } }
const fluxDe = new Map(); for (const f of flux) { const k = f.i + '|' + f.s; if (!fluxDe.has(k)) fluxDe.set(k, []); fluxDe.get(k).push(f); }
// poles de gare (gares.js) : convoyeur jusqu'au pole de gare, train entre poles de gare ; meme pole de gare : convoyeur seul
const BELT = arg('belt', 0.5), GT = require(S + 'gares.js').trajet;
for (const f of flux) if (f.s !== f.t) Object.assign(f, GT(S, poles[f.s], poles[f.t]));
const train = (f) => f.s !== f.t && !f.meme;
const offreTot = {}; for (const p of poles) for (const [i, q] of Object.entries(p.offre)) offreTot[i] = (offreTot[i] || 0) + q;
const dem = {}; for (const p of PRODUITS) for (const [i, a] of Object.entries(p.par)) dem[i] = (dem[i] || 0) + p.besoin * a;
console.log('poles', poles.length, '| intrants demandes / offerts :', Object.keys(ITEMS).map((i) => ITEMS[i] + ' ' + Math.round(dem[i] || 0) + '/' + Math.round(offreTot[i] || 0)).join(', '));
const kmax = (p) => Math.ceil(p.besoin / p.module);
const L = ['Minimize', ' obj:' + flux.filter((f) => f.s !== f.t).map((f) => T(TRAIN * f.dt + BELT * f.db, gv(f.i, f.s, f.t)) + '').join('') + PRODUITS.flatMap((p) => poles.map((t) => T(50, kv(p, t.j)))).join('') + PRODUITS.map((p) => T(100000 * p.prio * Object.values(p.par).reduce((a, b) => a + b, 0), 'm_' + p.id)).join(''), 'Subject To'];
for (const s of poles) for (const i of Object.keys(s.offre)) if (s.offre[i] > 0.5) { const fs_ = fluxDe.get(i + '|' + s.j) || []; if (fs_.length) L.push(' off_' + i + '_' + s.j + ':' + fs_.map((f) => T(1, gv(f.i, f.s, f.t))).join('') + ' <= ' + s.offre[i].toFixed(3)); }
for (const t of poles) for (const i of Object.keys(ITEMS)) { const ps = PRODUITS.filter((p) => p.par[i]); if (!ps.length) continue; const fs_ = flux.filter((f) => f.i === i && f.t === t.j); L.push(' bal_' + i + '_' + t.j + ':' + fs_.map((f) => T(1, gv(f.i, f.s, f.t))).join('') + ps.map((p) => T(-p.par[i], xv(p, t.j))).join('') + ' >= 0' /* sans arrivee : - a x >= 0, donc x = 0 (le signe <= laissait consommer sans source : corrige le 18/11) */); }
for (const p of PRODUITS) L.push(' dem_' + p.id + ':' + poles.map((t) => T(1, xv(p, t.j))).join('') + ' + 1 m_' + p.id + ' >= ' + p.besoin.toFixed(3));
for (const p of PRODUITS) for (const t of poles) L.push(' cap_' + p.id + '_' + t.j + ': 1 ' + xv(p, t.j) + T(-p.module, kv(p, t.j)) + ' <= 0');
// lingots de caterium du nucleaire (utilisateur, 19/11/2026 : « go » sur « le caterium du nucleaire en lingots faits sur la
// mine », 24 minerai -> 12 lingots) : 75 / min par module, livres a chaque site nucleaire au prorata de ses modules
const NKS = fs.existsSync(S + 'passe-nuke.json') ? JSON.parse(fs.readFileSync(S + 'passe-nuke.json', 'utf8')).sites : [];
const LCA_NK = 75;
const hl = []; NKS.forEach((N, z) => { for (const s of poles) if ((s.offre.lca || 0) > 0.5) hl.push({ s: s.j, z, v: 'hl_' + s.j + '_' + z, ...GT(S, s, N) }); });
L[1] += hl.map((h) => T(TRAIN * h.dt + BELT * h.db, h.v)).join('') + NKS.map((N, z) => T(2e7, 'ml_' + z)).join('');
for (const h of hl) { const k = L.findIndex((l) => l.startsWith(' off_lca_' + h.s + ':')); if (k >= 0) L[k] = L[k].replace(' <= ', T(1, h.v) + ' <= '); else L.push(' off_lca_' + h.s + ':' + T(1, h.v) + ' <= ' + poles[h.s].offre.lca.toFixed(3)); }
NKS.forEach((N, z) => L.push(' dnl_' + z + ':' + hl.filter((h) => h.z === z).map((h) => T(1, h.v)).join('') + ' + 1 ml_' + z + ' >= ' + (LCA_NK * N.modules).toFixed(3)));
// quais : par objet et par couple de poles de gare (Q, gares.quais)
L.push('Bounds', ...PRODUITS.flatMap((p) => poles.map((t) => ' 0 <= ' + kv(p, t.j) + ' <= ' + kmax(p))));
L.push('General', ...PRODUITS.flatMap((p) => poles.map((t) => ' ' + kv(p, t.j))), 'End');
const BL = require(S + 'beton-local.js')({ S, poles, PRODUITS, xv, T, entree: 'calcaire-reste2.json', sortie: 'calcaire-reste3.json' });
L[1] += BL.objectif;
L.splice(L.indexOf('Bounds'), 0, ...BL.contraintes);
L.splice(L.indexOf('Bounds') + 1, 0, ...BL.bornes);
L.splice(L.indexOf('General') + 1, 0, ...BL.entiers);
const Q = require(S + 'gares.js').quais({ S, nom: '3', QUAI, flux: [...flux.filter(train).map((f) => ({ g: gv(f.i, f.s, f.t), item: ITEMS[f.i], a: poles[f.s], b: poles[f.t], cap: CAP(f.i), u: Math.min(poles[f.s].offre[f.i] || Infinity, dem[f.i] || Infinity) })), ...hl.filter((h) => !h.meme).map((h) => ({ g: h.v, item: 'lingots de caterium (nucleaire)', a: poles[h.s], b: NKS[h.z], cap: CAP('lca'), u: LCA_NK * NKS[h.z].modules }))] });
const G = require(S + 'gares.js')({ S, nom: '3', GARE, liens: Q.liens });
L[1] += G.objectif + Q.objectif;
L.splice(L.indexOf('Bounds'), 0, ...G.contraintes, ...Q.contraintes);
L.splice(L.indexOf('Bounds') + 1, 0, ...G.bornes, ...Q.bornes);
L.splice(L.indexOf('General') + 1, 0, ...G.entiers, ...Q.entiers);
fs.writeFileSync(S + 'passe3.lp', L.join('\n'));
const t0 = Date.now();
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe3.lp', S + 'passe3-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = JSON.parse(fs.readFileSync(S + 'passe3-sol.json', 'utf8'));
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
for (const h of hl) if (h.meme && val(h.v) > 0.5) convoyeurs.push({ item: 'lingots de caterium (nucleaire)', de: { x: poles[h.s].x, y: poles[h.s].y }, vers: { x: NKS[h.z].x, y: NKS[h.z].y }, q: Math.round(val(h.v)), m: Math.round(h.db) });
if (NKS.length) console.log('== lingots de caterium livres au nucleaire :', Math.round(hl.reduce((a, h) => a + val(h.v), 0)), '/', LCA_NK * NKS.reduce((a, N) => a + N.modules, 0), '| manque', Math.round(NKS.reduce((a, N, z) => a + val('ml_' + z), 0)));
console.log('== convoyeurs entre poles d\'un meme pole de gare :', convoyeurs.length, convoyeurs.map((c) => c.item + ' ' + c.q + ' sur ' + c.m + ' m').join(' | '));
const trains = Q.trains(val);
const acces = flux.filter((f) => train(f) && val(gv(f.i, f.s, f.t)) > 0.5).flatMap((f) => { const q = Math.round(val(gv(f.i, f.s, f.t))); return [{ item: ITEMS[f.i], sens: 'depart', site: { x: poles[f.s].x, y: poles[f.s].y }, pole: { x: f.ha.x, y: f.ha.y }, q }, { item: ITEMS[f.i], sens: 'arrivee', site: { x: poles[f.t].x, y: poles[f.t].y }, pole: { x: f.hb.x, y: f.hb.y }, q }]; });
for (const h of hl) if (!h.meme && val(h.v) > 0.5) acces.push({ item: 'lingots de caterium (nucleaire)', sens: 'depart', site: { x: poles[h.s].x, y: poles[h.s].y }, pole: { x: h.ha.x, y: h.ha.y }, q: Math.round(val(h.v)) });
console.log('== liaisons par train :', trains.length, '| paires de gares :', JSON.stringify(G.enregistre(val, (l) => l.q.reduce((s, v) => s + val(v), 0))));
for (const l of trains.sort((a, b) => b.q - a.q)) console.log('  ', l.item.padEnd(20), card(l.de.x, l.de.y).padEnd(11), '->', card(l.vers.x, l.vers.y).padEnd(11), String(Math.round(l.q)).padStart(6), '/min,', l.quais, 'quai(s), plafond', Math.round(l.quais * CAP(Object.keys(ITEMS).find((k) => ITEMS[k] === l.item))), '/min,', (l.d / 1000).toFixed(1), 'km');
// reste par pole apres la passe 3 (offre - flux sortants, sur place compris), pour la passe 4
// (le flux sur place ne coute rien : le solveur peut y inscrire plus que la consommation ; le reste se calcule donc par la
// consommation : pris sur place = consomme au pole - recu des autres poles)
{
  const conso = (i, t) => PRODUITS.reduce((a, p) => a + (p.par[i] || 0) * val(xv(p, t)), 0);
  const recu = (i, t) => poles.reduce((a, s) => a + (s.j !== t ? val(gv(i, s.j, t)) : 0), 0);
  const envoye = (i, s) => poles.reduce((a, t) => a + (t.j !== s ? val(gv(i, s, t.j)) : 0), 0) + (i === 'lca' ? hl.filter((h) => h.s === s).reduce((a, h) => a + val(h.v), 0) : 0);
  fs.writeFileSync(S + 'reste3.json', JSON.stringify(poles.map((s) => ({ x: s.x, y: s.y, offre: Object.fromEntries(Object.entries(s.offre).map(([i, q]) => [i, Math.max(0, q - Math.max(0, conso(i, s.j) - recu(i, s.j)) - envoye(i, s.j))])) }))));
}
fs.writeFileSync(S + 'passe3.json', JSON.stringify({ modules: out, convoyeurs, acces, trains: trains.map((l) => ({ item: l.item, de: { x: l.de.x, y: l.de.y }, vers: { x: l.vers.x, y: l.vers.y }, q: Math.round(l.q), quais: l.quais })) }));
