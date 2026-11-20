// Passe aluminium a l'echelle du plan (utilisateur, 18/11/2026 : « il y a les dissipateurs thermiques aussi », « aluminium
// a l'echelle ») : toles alclad 8 394/min (dissipateurs, batteries, oscillateurs de superposition) et dissipateurs 469/min
// dont 126 livres au nucleaire (barres de plutonium, gare N211 O143). Recettes du plan : alumine baveuse (200 bauxite ->
// 240 alumine), chutes par electrode (180 alumine + 60 coke -> 300 chutes), lingot pur (60 chutes -> 30 lingots), tole
// alclad (30 alu + 10 cuivre -> 30), dissipateur (37,5 alclad + 22,5 toles -> 7,5). Par lingot : 1 bauxite, 0,4 coke.
// Chaine de l'aluminium sur les gisements de bauxite libres ; coke (petrochimie), lingots de cuivre (reste de la passe 2)
// et toles (reste de la passe 3) arrivent par train ; quais entiers (4 au plus par liaison, plafond selon la pile).
//   node passe-alu.js [--train 0.05] [--quai 2000000] [--F 3000000] [--temps 300]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const TOT = require(S + 'plan-totaux.js'); console.log('besoins :', TOT.source); // redimensionnement (utilisateur, 20/11/2026 : « go avec le redimensionnement »)
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
// quai et paire de gares de 4 quais : gares.js (rationalisation du 18/11/2026 ; avant : 2 000 000 par quai)
const TRAIN = arg('train', 0.05), QUAI = arg('quai', 500000), GARE = arg('gare', 6000000), F = arg('F', 3000000), TEMPS = arg('temps', 300);
const FLUX = []; // flux par train : quais par objet et par couple de poles de gare (gares.quais)
const NOMS_L = { qc: 'coke', qu: 'lingots de cuivre', qt: 'minerai de cuivre' };
const BESOIN = { alclad: TOT('Alclad Aluminum Sheet'), ds: TOT('Heat Sink'), nuke: 126 };
// sites du nucleaire : passe-nuke.json (19/11/2026, 7 modules places par passe-modules.js), dissipateurs livres au prorata des
// modules de chaque site ; sans ce fichier, la gare N211 O143 du nucleaire actuel
const NUKES = fs.existsSync(S + 'passe-nuke.json') ? JSON.parse(fs.readFileSync(S + 'passe-nuke.json', 'utf8')).sites.map((s) => ({ x: s.x, y: s.y, part: s.part })) : [{ x: -142200, y: -211500, part: 1 }];
const PILES = JSON.parse(fs.readFileSync(S + 'piles.json', 'utf8'));
const CAP = (desc) => { const C = 32 * (PILES[desc] || 100); return Math.min(1600, 2400 * C / (C + 2400 * 0.4513)); }; // 1 600 /min au plus par quai, pur ou partage (utilisateur, 20/11/2026 : « on a dit 1600/min max »)
const CAPS = { coke: CAP('Desc_PetroleumCoke_C'), cu: CAP('Desc_CopperIngot_C'), tol: CAP('Desc_OreCopper_C'), ds: CAP('Desc_AluminumPlateReinforced_C') };
const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100;
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
// poles aluminium : bauxite libre regroupee a moins de 400 m de proche en proche
const { sites } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const bx = sites.flatMap((s) => s.noeuds).filter((n) => n.res === 'Bauxite').map((n) => ({ x: n.x, y: n.y, q: RATE[n.purity] || 0 }));
const alu = []; { const vu = new Set(); for (const p of bx) { if (vu.has(p)) continue; const g = [p]; vu.add(p); for (let i = 0; i < g.length; i++) for (const q of bx) if (!vu.has(q) && Math.hypot(q.x - g[i].x, q.y - g[i].y) < 40000) { vu.add(q); g.push(q); } const q = g.reduce((a, b) => a + b.q, 0); alu.push({ x: g.reduce((a, b) => a + b.x * b.q, 0) / q, y: g.reduce((a, b) => a + b.y * b.q, 0) / q, q, n: g.length }); } }
// sources
const coke = JSON.parse(fs.readFileSync(S + 'passe-petrole.json', 'utf8')).filter((e) => e.coke > 0.5).map((e) => ({ x: e.x, y: e.y, q: e.coke }));
// cuivre restant apres la passe 4 (les limiteurs IA et les ordinateurs composes en prennent pour leur quickwire)
// cuivre de l'alclad en minerai (19/11/2026 : « go » sur le module aluminium unique) : il vient de la meme offre de minerai que
// les toles des dissipateurs (tol, ci-dessous) ; plus de lingots de cuivre importes
const cu = [];
// dissipateurs : toles faites dans le module depuis le minerai de cuivre (19/11/2026 : 6 raffineries de toles + 4 de lingots de
// cuivre par module de 6 assembleuses ; 3 toles = 1,2 minerai par dissipateur) ; minerai restant apres la passe 4
const tol = JSON.parse(fs.readFileSync(S + 'reste4.json', 'utf8')).filter((e) => (e.offre.mcu || 0) > 0.5).map((e) => ({ x: e.x, y: e.y, q: e.offre.mcu }));
console.log('bauxite libre', bx.reduce((a, b) => a + b.q, 0), 'en', alu.length, 'poles | coke', Math.round(coke.reduce((a, b) => a + b.q, 0)), '| minerai de cuivre', Math.round(tol.reduce((a, b) => a + b.q, 0)));
// modules (6 machines) : capacite par module, exprimee dans l'unite de la variable de la chaine
// module aluminium unique en proportion juste (utilisateur, 19/11/2026 : « regarde les extrants du module aluminium par rapport
// aux intrants », « go ») : 3 raffineries d'alumine (Sloppy Alumina) + 4 de chutes (Electrode Aluminum Scrap) + 20 fonderies
// (Pure Aluminum Ingot) + 20 assembleuses d'alclad + 6 raffineries de lingots de cuivre (89 %) = 600 alclad/min pour 600
// bauxite, 240 coke, 80 minerai de cuivre ; l'eau des chutes (420) repart vers l'alumine (600) : 180 d'eau neuve.
// Dissipateurs : 6 assembleuses + 6 raffineries de toles + 4 de lingots de cuivre = 45 / min.
const MOD = { mal: 600, ds: 45 }; // lingots (= alclad) / dissipateurs
const L = ['Minimize', ' obj:', 'Subject To'];
const obj = []; const C = []; const B = []; const G = [];
// poles de gare (gares.js) : convoyeur jusqu'au pole de gare (BELT par objet et par m), train entre poles de gare ; meme
// pole de gare : convoyeur seul, sans quai
const BELT = arg('belt', 0.5), GT = require(S + 'gares.js').trajet, TRAJ = {};
const liaison = (nom, srcs, cap, a, lien) => srcs.forEach((s, i) => {
  const v = nom + '_' + i + '_' + a, y = 'y' + v, t = (TRAJ[v] = GT(S, s, alu[a]));
  obj.push(T(TRAIN * t.dt + BELT * t.db, v)); lien.push(v);
  if (t.meme) return;
  FLUX.push({ g: v, item: NOMS_L[nom], a: s, b: alu[a], cap, u: s.q });
});
const parSource = { coke: coke.map(() => []), cu: cu.map(() => []), tol: tol.map(() => []) };
alu.forEach((g, a) => {
  obj.push(T(F, 'o_' + a), ...Object.keys(MOD).map((m) => T(50, 'k' + m + '_' + a)));
  C.push(' bx_' + a + ': 1 I_' + a + ' <= ' + g.q, ' ouv_' + a + ': 1 I_' + a + ' - ' + g.q + ' o_' + a + ' <= 0');
  for (const [m, cap] of Object.entries(MOD)) C.push(' m' + m + '_' + a + ': 1 ' + (m === 'ds' ? 'H' : 'I') + '_' + a + T(-cap, 'k' + m + '_' + a) + ' <= 0');
  const lc = [], lu = [], lt = [];
  liaison('qc', coke, CAPS.coke, a, lc); liaison('qu', cu, CAPS.cu, a, lu); liaison('qt', tol, CAPS.tol, a, lt);
  lc.forEach((v, i) => parSource.coke[i].push(v)); lu.forEach((v, i) => parSource.cu[i].push(v)); lt.forEach((v, i) => parSource.tol[i].push(v));
  C.push(' cok_' + a + ':' + lc.map((v) => T(1, v)).join('') + T(-0.4, 'I_' + a) + ' >= 0');
  C.push(' alc_' + a + ': 1 A_' + a + ' - 1 I_' + a + ' <= 0');
  C.push(' dsa_' + a + ': 5 H_' + a + ' - 1 A_' + a + ' <= 0');
  C.push(' dst_' + a + ':' + lt.map((v) => T(1, v)).join('') + T(-1.2, 'H_' + a) + T(-0.4 / 3, 'A_' + a) + ' >= 0'); // minerai de cuivre : toles des dissipateurs + cuivre de l'alclad
  NUKES.forEach((N, z) => { const v = 'hn_' + a + '_' + z; const tn = (TRAJ[v] = GT(S, g, N)); obj.push(T(TRAIN * tn.dt + BELT * tn.db, v)); if (!tn.meme) FLUX.push({ g: v, item: 'dissipateurs (nucleaire)', a: g, b: N, cap: CAPS.ds }); });
  C.push(' hn_' + a + ':' + NUKES.map((N, z) => T(1, 'hn_' + a + '_' + z)).join('') + ' - 1 H_' + a + ' <= 0');
  B.push(' 0 <= o_' + a + ' <= 1', ' 0 <= yhn_' + a + ' <= 4', ...Object.keys(MOD).map((m) => ' 0 <= k' + m + '_' + a + ' <= 200'));
  G.push(' o_' + a, ' yhn_' + a, ...Object.keys(MOD).map((m) => ' k' + m + '_' + a));
});
for (const [k, srcs] of Object.entries({ coke, cu, tol })) srcs.forEach((s, i) => C.push(' off' + k + '_' + i + ':' + parSource[k][i].map((v) => T(1, v)).join('') + ' <= ' + s.q.toFixed(3)));
C.push(' dalc:' + alu.map((g, a) => T(1, 'A_' + a)).join('') + ' + 1 m_alc >= ' + BESOIN.alclad, ' dds:' + alu.map((g, a) => T(1, 'H_' + a)).join('') + ' + 1 m_ds >= ' + BESOIN.ds, ...NUKES.map((N, z) => ' dnuk_' + z + ':' + alu.map((g, a) => T(1, 'hn_' + a + '_' + z)).join('') + ' + 1 m_nuk_' + z + ' >= ' + (BESOIN.nuke * N.part).toFixed(3)));
// penalites ramenees a 2e7 au plus (HiGHS : probleme mal mis a l'echelle avec 1e9, 18/11/2026)
obj.push(T(1e6, 'm_alc'), T(5e6, 'm_ds'), ...NUKES.map((N, z) => T(2e7, 'm_nuk_' + z)));
const QA = require(S + 'gares.js').quais({ S, nom: 'A', QUAI, flux: FLUX });
const GR = require(S + 'gares.js')({ S, nom: 'A', GARE, liens: QA.liens });
L[1] += obj.join('') + GR.objectif + QA.objectif;
L.push(...C, ...GR.contraintes, ...QA.contraintes, 'Bounds', ...B, ...GR.bornes, ...QA.bornes, 'General', ...G, ...GR.entiers, ...QA.entiers, 'End');
fs.writeFileSync(S + 'passe-alu.lp', L.join('\n'));
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe-alu.lp', S + 'passe-alu-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = JSON.parse(fs.readFileSync(S + 'passe-alu-sol.json', 'utf8')); const val = (v) => sol.columns[v] || 0;
console.log('statut', sol.status, '| manque alclad', Math.round(val('m_alc')), '| dissipateurs', Math.round(val('m_ds')), '| livraison nucleaire', Math.round(NUKES.reduce((s, N, z) => s + val('m_nuk_' + z), 0)), '(' + NUKES.length + ' site(s))');
const out = { poles: [], trains: [], convoyeurs: [] };
alu.forEach((g, a) => {
  if (val('o_' + a) < 0.5) return;
  const k = Object.fromEntries(Object.keys(MOD).map((m) => [m, Math.round(val('k' + m + '_' + a))]));
  const e = { x: g.x, y: g.y, bauxite: Math.round(val('I_' + a)), dispo: g.q, alclad: Math.round(val('A_' + a)), dissipateurs: Math.round(val('H_' + a)), alcladLibre: Math.round(val('A_' + a) - 5 * val('H_' + a)), modules: k };
  out.poles.push(e);
  console.log('  ', card(g.x, g.y).padEnd(11), 'bauxite', e.bauxite + '/' + g.q, '| modules : aluminium', k.mal, '(600 alclad), dissipateurs', k.ds, '| alclad', e.alclad, '(dont', e.alcladLibre, 'pour la suite), dissipateurs', e.dissipateurs);
  for (const [nom, srcs, item] of [['qc', coke, 'coke'], ['qu', cu, 'lingots de cuivre'], ['qt', tol, 'minerai de cuivre']]) srcs.forEach((s, i) => { const v = nom + '_' + i + '_' + a, q = val(v); if (q <= 0.5) return; if (TRAJ[v].meme) out.convoyeurs.push({ item, de: { x: s.x, y: s.y }, vers: { x: g.x, y: g.y }, q: Math.round(q), m: Math.round(TRAJ[v].db) }); });
  NUKES.forEach((N, z) => { const v = 'hn_' + a + '_' + z, h = val(v); if (h > 0.5 && TRAJ[v].meme) out.convoyeurs.push({ item: 'dissipateurs (nucleaire)', de: { x: g.x, y: g.y }, vers: { x: N.x, y: N.y }, q: Math.round(h), m: Math.round(TRAJ[v].db) }); });
});
out.acces = [];
alu.forEach((g, a) => {
  for (const [nom, srcs, item] of [['qc', coke, 'coke'], ['qu', cu, 'lingots de cuivre'], ['qt', tol, 'minerai de cuivre']]) srcs.forEach((s, i) => { const v = nom + '_' + i + '_' + a, q = val(v), t = TRAJ[v]; if (q > 0.5 && !t.meme) out.acces.push({ item, sens: 'depart', site: { x: s.x, y: s.y }, pole: { x: t.ha.x, y: t.ha.y }, q: Math.round(q) }, { item, sens: 'arrivee', site: { x: g.x, y: g.y }, pole: { x: t.hb.x, y: t.hb.y }, q: Math.round(q) }); });
  NUKES.forEach((N, z) => { const v = 'hn_' + a + '_' + z, h = val(v), t = TRAJ[v]; if (h > 0.5 && !t.meme) out.acces.push({ item: 'dissipateurs (nucleaire)', sens: 'depart', site: { x: g.x, y: g.y }, pole: { x: t.ha.x, y: t.ha.y }, q: Math.round(h) }); });
});
out.trains = QA.trains(val).map((t) => ({ item: t.item, de: { x: t.de.x, y: t.de.y }, vers: { x: t.vers.x, y: t.vers.y }, q: Math.round(t.q), quais: t.quais }));
console.log('== liaisons par train :', out.trains.length, '| paires de gares :', JSON.stringify(GR.enregistre(val, (l) => l.q.reduce((s, v) => s + val(v), 0))));
for (const t of out.trains) console.log('  ', t.item.padEnd(26), card(t.de.x, t.de.y).padEnd(11), '->', card(t.vers.x, t.vers.y).padEnd(11), String(t.q).padStart(5), '/min,', t.quais, 'quai(s),', (dist(t.de, t.vers) / 1000).toFixed(1), 'km');
fs.writeFileSync(S + 'passe-alu.json', JSON.stringify(out));
