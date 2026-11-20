// Passe des modules (utilisateur, 19/11/2026) : carburant pour fusees ET nucleaire places ensemble par le solveur sur les
// gisements libres + tous ceux que les deux complexes rendent (liberes-modules.js) ; ils se partagent soufre et azote.
//  - carburant : « integrer les 7.5 modules de rocket fuel », « 15 modules plutot que 7.5, comme on raisonne en entier » :
//    module de 500 m3/min (moitie d'un module actuel), 15 modules (module lu en jeu : petrole 390,
//    soufre 410, charbon 100, azote 150, acide nitrique 70 ; sort 120 charbon compacte, 260 resine) ; a moins de 300 m de l'eau.
//  - nucleaire : « faire la meme chose avec les 3.5 modules du nuke », « il faut 7 modules, 1/2 module correspond a un
//    nouveau module », « il faut vraiment que ca soit construit sur l'eau » : module = moitie d'un module actuel, bilan des
//    zones du nucleaire au regime nominal (bilan-nuke.js --nominal, / 7) : uranium 300 (convoyeur seulement, ni train ni
//    stock : regle du radioactif), soufre 420 (cellules + acide sulfurique), acide nitrique 120, quartz 163 et calcaire 631
//    (silice + beton), minerais de cuivre 150 et de caterium 150 (filactif) ; fabriques communes sur place ; site SUR l'eau ;
//    le plan lui livre 1/7 des barres EM, oscillateurs, rotors, dissipateurs et poutres par module (passes 2 a 4, alu).
// Acide nitrique : fait la ou est l'azote (120 -> 30) puis expedie, ou azote expedie : le solveur choisit.
// Appro : lignes locales (gisement -> pole a moins de RMAX ; uranium a moins de RU) ou train entre poles de gare (gares.js).
//   node passe-modules.js [--carburant 15] [--nucleaire 7] [--rmax 700] [--ru 4500] [--temps 900] [--essai]
// --essai : ni registre de gares remis a zero ni fichiers de sortie du plan (ecrit passe-modules-essai.json)
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const ESSAI = process.argv.includes('--essai');
// derogation uranium (utilisateur, 19/11/2026 : « une derogation pour les belts d'uranium, cout 0, on s'en fout de la taille
// des belts ») : convoyeurs d'uranium gratuits et sans limite de longueur ; candidats nucleaire = eau a moins de RMAX d'un gisement
// utile au nucleaire (blocs de 300 m), puisque l'uranium ne les borne plus
const URA_LIBRE = process.argv.includes('--uranium-libre');
// puis (19/11) : « il faut un cout quand meme, faible par contre, sinon le solveur fait n'importe quoi » : convoyeur d'uranium
// a CU fois le cout d'un convoyeur ordinaire (objet x m et ligne x m), sans limite de longueur
const CU = arg('cout-uranium', 0.1);
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const RMAX = arg('rmax', 700) * 100, RU = arg('ru', 4500) * 100, F = arg('F', 2000000), TEMPS = arg('temps', 900), LIGNE = arg('ligne', 500);
// site de module : pas de cout d'ouverture (utilisateur, 19/11/2026 : « je m'en fous du nombre de sites, c'est surtout les
// intrants qui doivent guider le nombre de modules par site ») ; --Fmod pour en remettre un
const FMOD = arg('Fmod', 0);
const BELT = arg('belt', 0.5), TRAIN = arg('train', 0.05), QUAI = arg('quai', 500000), GARE = arg('gare', 6000000);
// eau du carburant et des ateliers d'acide amenee par tuyau (utilisateur, 19/11/2026 : « les modules carburant ne necessitent
// pas d'eau, pourquoi cette contrainte ? » ; regle du 18/11 : l'eau va la ou on en a besoin) : plus de distance maximale a
// l'eau (--eau m pour en remettre une) ; le solveur paie un tuyau Mk2 par 600 m3/min jusqu'a l'eau la plus proche, au tarif
// d'une ligne de minerai. Eau : 200 par module de carburant (2 melangeurs de carburant dilue), 1 par acide nitrique.
const EAU_MAX = arg('eau', Infinity) * 100, EAU_RF = 200, EAU_ACIDE = 1;
// HARDCODE (estimation) : surface d'eau par module nucleaire (~15 centrales a 250 % au-dessus de ~75 extracteurs d'eau)
const AIRE_NK = arg('aire', 30000) * 1e4; // m2 -> UU2
const N_PAR_ACIDE = 4;
// HARDCODE (estimation) : plaques de fer de l'acide nitrique (10 pour 30 acide) non comptees, negligeables
const PROD = {
  RF: { nom: 'carburant', unite: 500, n: Math.round(arg('carburant', 15)), manque: 1e7, par: { Oil: 195, Sulfur: 205, Coal: 50, Nitrogen: 75, Acide: 35 }, sorties: { cc: 60, resine: 130 } },
  NK: { nom: 'nucleaire', unite: 1, n: Math.round(arg('nucleaire', 7)), manque: 3e7, par: { Uranium: 300, Sulfur: 420, Acide: 120, RawQuartz: 163, Stone: 631, Copper: 150 } }, // caterium : 75 lingots / module livres par la passe 3 (19/11)
};
const RES = ['Oil', 'Sulfur', 'Coal', 'Nitrogen', 'Acide', 'Uranium', 'Stone', 'RawQuartz', 'Copper', 'Gold'];
const NOM = { Oil: 'petrole', Sulfur: 'soufre', Coal: 'charbon', Nitrogen: 'azote', Acide: 'acide nitrique', Uranium: 'uranium', Stone: 'calcaire', RawQuartz: 'quartz', Copper: 'minerai de cuivre', Gold: 'minerai de caterium' };
const FLUIDE = { Oil: true, Nitrogen: true, Acide: true };
const piles = fs.existsSync(S + 'piles.json') ? J('piles.json') : {};
// HARDCODE (estimation) : pile absente de piles.json supposee 100 (minerais) ; a relire en jeu par stackSize
const capSolide = (desc) => { const p = piles[desc] || 100; return Math.min(1600, 2400 / (1 + 2400 * 0.4513 / (32 * p))); }; // 1 600 /min au plus par quai (utilisateur, 20/11/2026)
const CAP = { Oil: 896.5, Nitrogen: 896.5, Acide: 896.5, Sulfur: capSolide('Desc_Sulfur_C'), Coal: capSolide('Desc_Coal_C'), Stone: capSolide('Desc_Stone_C'), RawQuartz: capSolide('Desc_RawQuartz_C'), Copper: capSolide('Desc_OreCopper_C'), Gold: capSolide('Desc_OreGold_C') };
const CARBURANT = { x: 64000, y: -282800 }, NUCLEAIRE = { x: -104000, y: -289000 }; // emplacements actuels : candidats comme les autres
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const court = (p) => String(p).split('.').pop();
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
// --- points d'appro : gisements libres, satellites libres, gisements rendus
const MINE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 }, POMPE = { RP_Pure: 600, RP_Normal: 300, RP_Inpure: 150, RP_Impure: 150 }, SAT = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
const pts = [];
for (const n of J('carte-sites.json').sites.flatMap((s) => s.noeuds)) if (RES.includes(n.res) && n.res !== 'Nitrogen' && n.res !== 'Acide') pts.push({ res: n.res, x: n.x, y: n.y, q: (n.res === 'Oil' ? POMPE : MINE)[n.purity] || 0, path: court(n.path), sorte: 'gisement' });
const db = new DatabaseSync('C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite', { readOnly: true });
const ext = db.prepare("select x, y from piece where retire_t is null and classe like '%FrackingExtractor%'").all();
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
for (const w of find(require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options.find((t) => t.tabId === 'resource_wells'))) {
  if (w.core === true || String(w.pathName).includes('Core')) continue;
  const res = /Nitrogen/.test(w.type || '') ? 'Nitrogen' : /LiquidOil/.test(w.type || '') ? 'Oil' : null; if (!res) continue;
  if (ext.some((e) => Math.hypot(e.x - w.x, e.y - w.y) < 3000)) continue; // satellite equipe (rendu par liberes-modules s'il sert les modules)
  pts.push({ res, x: w.x, y: w.y, q: SAT[w.purity] || 0, path: court(w.pathName), sorte: 'puits' });
}
const LIB = process.argv.includes('--carburant-seul') ? 'liberes-carburant.json' : 'liberes-modules.json';
const lib = J(LIB);
for (const e of lib) if (RES.includes(e.res)) pts.push({ res: e.res, x: e.x, y: e.y, q: e.q, path: e.path, sorte: e.sorte, libere: true });
pts.forEach((p, i) => { p.i = i; });
// --- eau : masque reel (eau-masque.json, cases de ~4 m)
const M = J('eau-masque.json'); const estEau = new Uint8Array(M.W * M.H); for (const g of M.cases) estEau[g] = 1;
function eau(x, y) {
  const ci = Math.floor((x - M.X0) / M.SC), cj = Math.floor((y - M.Y0) / M.SC);
  for (let r = 0; r < 600; r++) { let best = null; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const ii = ci + i, jj = cj + j; if (ii < 0 || jj < 0 || ii >= M.W || jj >= M.H) continue; if (!estEau[jj * M.W + ii]) continue; const dd = Math.hypot(i, j) * M.SC; if (best == null || dd < best) best = dd; } if (best != null) return best; }
  return Infinity;
}
// --- poles de collecte (carres de 500 m), candidats carburant (tout pole de collecte ; eau par tuyau)
// poles de collecte : un par carre de 500 m qui contient des points (19/11/2026 : le lien simple a 400 m enchainait les
// sites sur des km, 14 poles pour 359 points, et des gisements restaient a plus de RMAX de tout pole)
const poles = []; { const cel = new Map(); for (const p of pts) { const k = Math.floor(p.x / 50000) + ',' + Math.floor(p.y / 50000); if (!cel.has(k)) cel.set(k, []); cel.get(k).push(p); } for (const g of cel.values()) { const w = g.reduce((s, b) => s + Math.max(1, b.q), 0); poles.push({ x: g.reduce((s, b) => s + b.x * Math.max(1, b.q), 0) / w, y: g.reduce((s, b) => s + b.y * Math.max(1, b.q), 0) / w, k: 'collecte' }); } }
poles.push({ ...CARBURANT, k: 'carburant actuel' });
// --- candidats nucleaire : blocs de 300 m couverts d'eau a moitie au moins, a moins de RU d'un gisement d'uranium ; capacite
// = surface d'eau a moins de 400 m / AIRE_NK
const URA = pts.filter((p) => p.res === 'Uranium');
{
  const G = 30000, blocs = new Map();
  for (const g of M.cases) { const x = M.X0 + (g % M.W + 0.5) * M.SC, y = M.Y0 + (Math.floor(g / M.W) + 0.5) * M.SC; const k = Math.floor(x / G) + ',' + Math.floor(y / G); const b = blocs.get(k) || { n: 0, x: 0, y: 0, bx: Math.floor(x / G), by: Math.floor(y / G) }; b.n++; b.x += x; b.y += y; blocs.set(k, b); }
  const aire = (x, y) => { let n = 0; const bx = Math.floor(x / G), by = Math.floor(y / G); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const b = blocs.get((bx + i) + ',' + (by + j)); if (b && Math.hypot(b.x / b.n - x, b.y / b.n - y) <= 40000) n += b.n; } return n * M.SC * M.SC; };
  const utiles = pts.filter((p) => p.res !== 'Uranium' && PROD.NK.par[p.res] || p.res === 'Nitrogen');
  const cands = [...blocs.values()].filter((b) => b.n * M.SC * M.SC >= 0.5 * G * G).map((b) => ({ x: b.x / b.n, y: b.y / b.n })).filter((b) => URA_LIBRE ? utiles.some((h) => Math.hypot(h.x - b.x, h.y - b.y) <= RMAX) : URA.some((u) => Math.hypot(u.x - b.x, u.y - b.y) <= RU));
  cands.push({ ...NUCLEAIRE, actuel: true });
  for (const c of cands) { const cap = Math.min(PROD.NK.n, Math.floor(aire(c.x, c.y) / AIRE_NK)); if (cap >= 1) poles.push({ x: c.x, y: c.y, k: c.actuel ? 'nucleaire actuel' : 'eau', nkCap: cap, surEau: true }); }
}
poles.forEach((h, j) => { h.j = j; h.eau = h.surEau || h.k === 'carburant actuel' ? 0 : eau(h.x, h.y); h.RF = h.k !== 'eau' && h.k !== 'nucleaire actuel' && isFinite(h.eau) && h.eau <= EAU_MAX; h.NK = !!h.nkCap; });
// --- arcs gisement -> pole : uranium seulement vers les candidats nucleaire (a moins de RU) ; le reste a moins de RMAX
const arcs = [], parPole = poles.map(() => []), arcsDe = pts.map(() => []);
for (const n of pts) for (const h of poles) { const d = Math.hypot(n.x - h.x, n.y - h.y); if (n.res === 'Uranium' ? h.NK && (URA_LIBRE || d <= RU) : d <= RMAX) { const a = { n: n.i, h: h.j, d: d / 100, r: n.res }; arcs.push(a); parPole[h.j].push(a); arcsDe[n.i].push(a); } }
const dispo = poles.map((h) => { const o = {}; for (const a of parPole[h.j]) o[a.r] = (o[a.r] || 0) + pts[a.n].q; return o; });
const acideOk = (j) => (dispo[j].Nitrogen || 0) > 0;
const offre = (j, r) => (r === 'Acide' ? (dispo[j].Acide || 0) + (dispo[j].Nitrogen || 0) / N_PAR_ACIDE : dispo[j][r] || 0);
const tot = {}; for (const p of pts) tot[p.res] = (tot[p.res] || 0) + p.q;
console.log('points d\'appro :', pts.length, '|', Object.entries(tot).map(([k, v]) => k + ' ' + Math.round(v)).join(', '), '| dont rendus :', lib.length, '(' + LIB + ')');
console.log('poles :', poles.length, '| candidats carburant :', poles.filter((h) => h.RF).length, URA_LIBRE ? '| candidats nucleaire (sur l\'eau, a moins de ' + RMAX / 100 + ' m d\'un gisement utile ; uranium gratuit, sans limite) :' : '| candidats nucleaire (sur l\'eau, uranium a moins de ' + RU / 100 + ' m) :', poles.filter((h) => h.NK).length, '| arcs :', arcs.length);
for (const [p, d] of Object.entries(PROD)) console.log('besoin', d.nom, d.n, 'modules :', Object.entries(d.par).map(([r, q]) => NOM[r] + ' ' + Math.round(q * d.n)).join(', '));
// --- expeditions (pas d'uranium : ni train ni stock)
const G = require(S + 'gares.js');
if (!ESSAI) G.raz(S); // registre repris par la passe 1 (qui le remet a zero puis y remet ces liaisons)
const ships = [];
for (const b of poles) for (const r of RES) {
  if (r === 'Uranium') continue;
  const usage = (b.RF ? PROD.RF.par[r] || 0 : 0) + (b.NK ? PROD.NK.par[r] || 0 : 0); if (!usage) continue;
  const src = poles.filter((a) => a.j !== b.j && a.k === 'collecte' && offre(a.j, r) > 0).map((a) => ({ a, d: Math.hypot(a.x - b.x, a.y - b.y) })).sort((u, v) => u.d - v.d).slice(0, b.NK && !b.RF ? 5 : 8);
  const besoinMax = (b.RF ? (PROD.RF.par[r] || 0) * PROD.RF.n : 0) + (b.NK ? (PROD.NK.par[r] || 0) * b.nkCap : 0);
  for (const { a } of src) { const t = G.trajet(S, a, b); ships.push({ r, a: a.j, b: b.j, v: 's_' + RES.indexOf(r) + '_' + a.j + '_' + b.j, cout: t.meme ? BELT * t.db : BELT * t.db + TRAIN * t.dt, u: Math.min(offre(a.j, r), besoinMax) }); }
}
console.log('expeditions possibles :', ships.length);
const Q = G.quais({ S, nom: 'm', QUAI, flux: ships.map((s) => ({ g: s.v, item: NOM[s.r], a: poles[s.a], b: poles[s.b], cap: CAP[s.r], u: s.u })) });
const Gp = G({ S, nom: 'm', GARE, liens: Q.liens });
// --- programme lineaire
const fv = (a) => 'f_' + a.n + '_' + a.h, lv = (a) => 'nl_' + a.n + '_' + a.h, av = (j) => 'a_' + j;
const kv = (p, h) => 'k' + p + '_' + h.j, ov = (p, h) => 'o' + p + '_' + h.j;
const cand = (p) => poles.filter((h) => h[p]);
const kmax = (p, h) => (p === 'NK' ? h.nkCap : PROD[p].n);
const gratuit = (a) => URA_LIBRE && a.r === 'Uranium' && CU === 0;
const facteur = (a) => (URA_LIBRE && a.r === 'Uranium' ? CU : 1);
const obj = [arcs.map((a) => (gratuit(a) ? '' : T(facteur(a) * (a.d + 1), fv(a)) + T(facteur(a) * LIGNE * a.d, lv(a)))).join(''), ...Object.keys(PROD).map((p) => cand(p).map((h) => (FMOD ? T(FMOD, ov(p, h)) : '') + T(50, kv(p, h))).join('')), ships.map((s) => T(s.cout, s.v)).join(''), Q.objectif, Gp.objectif, ...Object.keys(PROD).map((p) => T(PROD[p].manque, 'm_' + p))].join('');
const L = ['Minimize', ' obj:' + obj, 'Subject To'];
for (const n of pts) if (arcsDe[n.i].length) L.push(' sup_' + n.i + ':' + arcsDe[n.i].map((a) => T(1, fv(a))).join('') + ' <= ' + n.q);
for (const a of arcs) L.push(' li_' + a.n + '_' + a.h + ': 1 ' + fv(a) + T(-(FLUIDE[a.r] ? 600 : 1200), lv(a)) + ' <= 0');
const parS = new Map(); for (const s of ships) { const k1 = s.b + '|' + s.r, k2 = s.a + '|' + s.r; (parS.get('in' + k1) || parS.set('in' + k1, []).get('in' + k1)).push(s); (parS.get('out' + k2) || parS.set('out' + k2, []).get('out' + k2)).push(s); }
for (const h of poles) for (const r of RES) {
  let e = parPole[h.j].filter((a) => a.r === r).map((a) => T(1, fv(a))).join('') + (parS.get('in' + h.j + '|' + r) || []).map((s) => T(1, s.v)).join('') + (parS.get('out' + h.j + '|' + r) || []).map((s) => T(-1, s.v)).join('');
  for (const p of Object.keys(PROD)) if (h[p] && PROD[p].par[r]) e += T(-PROD[p].par[r], kv(p, h));
  if (r === 'Nitrogen' && acideOk(h.j)) e += T(-N_PAR_ACIDE, av(h.j));
  if (r === 'Acide' && acideOk(h.j)) e += T(1, av(h.j));
  if (e) L.push(' bal_' + h.j + '_' + RES.indexOf(r) + ':' + e + ' >= 0');
}
for (const p of Object.keys(PROD)) {
  L.push(' dem' + p + ':' + cand(p).map((h) => T(1, kv(p, h))).join('') + ' + 1 m_' + p + ' >= ' + PROD[p].n);
  for (const h of cand(p)) L.push(' ouv' + p + '_' + h.j + ': 1 ' + kv(p, h) + T(-kmax(p, h), ov(p, h)) + ' <= 0');
}
// renforcement (19/11/2026, ecart de 39 % : borne faible des couts fixes) : un candidat nucleaire sur l'eau ne sert que son
// module ; rien n'y arrive s'il n'est pas ouvert (f <= debit x o, s <= u x o)
const besoinNK = (r) => (r === 'Nitrogen' ? PROD.NK.par.Acide * N_PAR_ACIDE : PROD.NK.par[r] || 0); // azote : acide fait sur place
for (const h of poles.filter((x) => x.NK && !x.RF && x.k !== 'collecte')) {
  for (const a of parPole[h.j]) L.push(' fo_' + a.n + '_' + h.j + ': 1 ' + fv(a) + T(-Math.min(pts[a.n].q, besoinNK(a.r) * h.nkCap), ov('NK', h)) + ' <= 0');
  for (const x of ships.filter((x) => x.b === h.j)) L.push(' so_' + x.v + ': 1 ' + x.v + T(-Math.min(x.u, besoinNK(x.r) * h.nkCap), ov('NK', h)) + ' <= 0');
}
L.push(...Q.contraintes, ...Gp.contraintes);
// tuyaux d'eau : poles hors de l'eau qui portent du carburant ou un atelier d'acide
const wv = (h) => 'wp_' + h.j;
const EAUP = poles.filter((h) => h.eau > 0 && isFinite(h.eau) && (h.RF || acideOk(h.j)));
for (const h of EAUP) { L.push(' weau_' + h.j + ':' + (h.RF ? T(EAU_RF, kv('RF', h)) : '') + (acideOk(h.j) ? T(EAU_ACIDE, av(h.j)) : '') + T(-600, wv(h)) + ' <= 0'); L[1] += T(LIGNE * h.eau / 100, wv(h)) + (h.RF ? T(EAU_RF * h.eau / 100, kv('RF', h)) : '') + (acideOk(h.j) ? T(EAU_ACIDE * h.eau / 100, av(h.j)) : ''); }
// --fixer <journal> : impose le placement des modules d'un tour precedent (lignes « == <site> | carburant N modules » et
// « nucleaire N module(s) »), pour en mesurer le cout avec les poles de gare actuels (test d'injection, 19/11/2026)
const FIX = (() => { const i = process.argv.indexOf('--fixer'); if (i < 0) return null; const f = {}; for (const l of fs.readFileSync(process.argv[i + 1], 'utf8').split(/\r?\n/)) { const m = /^== (\S+ \S+) (\((\w[^)]*)\) )?\|\s*(carburant (\d+) modules)?.*?(nucleaire (\d+) module)?/.exec(l); if (!m) continue; if (m[5]) f['RF|' + m[1]] = Number(m[5]); if (m[7]) f['NK|' + m[1]] = Number(m[7]); } return f; })();
const borneK = (p, h) => { if (!FIX) return ' 0 <= ' + kv(p, h) + ' <= ' + kmax(p, h); const q = FIX[p + '|' + card(h.x, h.y)] || 0; return ' ' + q + ' <= ' + kv(p, h) + ' <= ' + q; };
if (FIX) console.log('placement impose :', JSON.stringify(FIX));
L.push('Bounds', ...EAUP.map((h) => ' 0 <= ' + wv(h) + ' <= 20'), ...Object.keys(PROD).flatMap((p) => cand(p).flatMap((h) => [borneK(p, h), ' 0 <= ' + ov(p, h) + ' <= 1'])), ...arcs.map((a) => ' 0 <= ' + lv(a) + ' <= 10'), ...Q.bornes, ...Gp.bornes);
L.push('General', ...EAUP.map((h) => ' ' + wv(h)), ...Object.keys(PROD).flatMap((p) => cand(p).flatMap((h) => [' ' + kv(p, h), ' ' + ov(p, h)])), ...arcs.map((a) => ' ' + lv(a)), ...Q.entiers, ...Gp.entiers, 'End');
fs.writeFileSync(S + 'passe-modules.lp', L.join('\n'));
const t0 = Date.now();
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'passe-modules.lp', S + 'passe-modules-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = J('passe-modules-sol.json'); const val = (v) => sol.columns[v] || 0;
console.log('statut', sol.status, '| objectif', Math.round(sol.objective || 0), '| ecart', sol.gap != null ? (100 * sol.gap).toFixed(2) + ' %' : '-', '| en', Math.round((Date.now() - t0) / 1000), 's | manque : carburant', Math.round(val('m_RF')), 'modules, nucleaire', Math.round(val('m_NK')), 'modules');
// --- resultats
const bilanPole = (h) => { const local = {}, recu = {}; for (const r of RES) { local[r] = Math.round(parPole[h.j].filter((a) => a.r === r).reduce((s, a) => s + val(fv(a)), 0)); recu[r] = Math.round((parS.get('in' + h.j + '|' + r) || []).reduce((s, x) => s + val(x.v), 0)); } return { local, recu }; };
const out = { carburant: [], nucleaire: [], acide: [], pris: [], lignes: [], trains: [], expeditions: [] };
for (const h of poles) {
  const kr = Math.round(val(kv('RF', h))), kn = Math.round(val(kv('NK', h))); if (!kr && !kn) continue;
  const { local, recu } = bilanPole(h); const ac = Math.round(val(av(h.j)));
  if (kr) { const rf = kr * PROD.RF.unite; out.carburant.push({ x: h.x, y: h.y, modules: kr, demi: kr, rf, cc: kr * PROD.RF.sorties.cc, resine: kr * PROD.RF.sorties.resine, eau: Math.round(h.eau / 100), tuyauxEau: Math.round(val(wv(h)) || 0), actuel: h.k === 'carburant actuel' }); }
  if (kn) out.nucleaire.push({ x: h.x, y: h.y, modules: kn, part: kn / PROD.NK.n, actuel: h.k === 'nucleaire actuel', cap: h.nkCap });
  console.log('==', card(h.x, h.y), (h.k !== 'collecte' ? '(' + h.k + ') ' : '') + '|', kr ? 'carburant ' + kr + ' modules (' + kr * PROD.RF.unite + ' m3/min)' : '', kn ? 'nucleaire ' + kn + ' module(s) sur ' + h.nkCap + ' possibles' : '', '| eau a', Math.round(h.eau / 100), 'm');
  console.log('   local :', RES.filter((r) => local[r]).map((r) => NOM[r] + ' ' + local[r]).join(', ') || '-', '| apporte d\'un autre pole :', RES.filter((r) => recu[r]).map((r) => NOM[r] + ' ' + recu[r]).join(', ') || '-', ac ? '| acide fait sur place ' + ac : '');
}
for (const h of poles.filter((x) => acideOk(x.j))) { const q = val(av(h.j)); if (q > 0.5 && !val(kv('RF', h)) && !val(kv('NK', h))) { out.acide.push({ x: h.x, y: h.y, q: Math.round(q), azote: Math.round(N_PAR_ACIDE * q) }); console.log('   atelier d\'acide', card(h.x, h.y), Math.round(q), 'acide /min (azote', Math.round(N_PAR_ACIDE * q) + ')'); } }
for (const n of pts) { const q = arcsDe[n.i].reduce((s, a) => s + val(fv(a)), 0); if (q > 0.5) out.pris.push({ res: n.res, x: n.x, y: n.y, q: Math.round(q), path: n.path, sorte: n.sorte, libere: !!n.libere }); }
for (const a of arcs) { const q = val(fv(a)); if (q > 0.5) out.lignes.push({ res: a.r, de: { x: pts[a.n].x, y: pts[a.n].y }, vers: { x: poles[a.h].x, y: poles[a.h].y }, q: Math.round(q), m: Math.round(a.d), lignes: gratuit(a) ? Math.ceil(q / 1200 - 1e-9) : Math.round(val(lv(a))) }); } // uranium gratuit : une ligne par 1 200/min (le solveur ne regle pas les lignes gratuites)
for (const h of EAUP) { const n = Math.round(val(wv(h))); if (n > 0) out.lignes.push({ res: 'Eau', de: { x: h.x, y: h.y }, vers: { x: h.x, y: h.y }, q: Math.round((h.RF ? EAU_RF * val(kv('RF', h)) : 0) + (acideOk(h.j) ? EAU_ACIDE * val(av(h.j)) : 0)), m: Math.round(h.eau / 100), lignes: n }); }
out.trains = Q.trains(val).map((t) => ({ ...t, q: Math.round(t.q), d: Math.round(t.d) }));
out.expeditions = ships.filter((s) => val(s.v) > 0.5).map((s) => { const t = G.trajet(S, poles[s.a], poles[s.b]); return { res: s.r, item: NOM[s.r], de: { x: poles[s.a].x, y: poles[s.a].y }, vers: { x: poles[s.b].x, y: poles[s.b].y }, q: Math.round(val(s.v)), train: !t.meme, m: Math.round(t.meme ? t.db : t.dt) }; });
for (const t of out.trains) console.log('   train', t.item.padEnd(20), card(t.de.x, t.de.y), '->', card(t.vers.x, t.vers.y), String(t.q).padStart(5), '/min,', t.quais, 'quai(s),', t.d, 'm');
const pris = {}; for (const p of out.pris) pris[p.res] = (pris[p.res] || 0) + p.q;
console.log('appro pris :', Object.entries(pris).map(([k, v]) => NOM[k] + ' ' + v).join(', '), '| dont gisements rendus :', out.pris.filter((p) => p.libere).length, '/', lib.length);
const ura = out.lignes.filter((l) => l.res === 'Uranium');
console.log('lignes locales :', out.lignes.reduce((s, l) => s + l.lignes, 0), 'lignes,', (out.lignes.reduce((s, l) => s + l.lignes * l.m, 0) / 1000).toFixed(1), 'km, dont uranium', ura.reduce((s, l) => s + l.lignes, 0), 'lignes,', (ura.reduce((s, l) => s + l.lignes * l.m, 0) / 1000).toFixed(1), 'km (plus longue', Math.max(0, ...ura.map((l) => l.m)), 'm) | trains :', out.trains.length, 'liaisons,', out.trains.reduce((s, t) => s + t.quais, 0), 'quais');
if (ESSAI) { fs.writeFileSync(S + 'passe-modules-essai.json', JSON.stringify(out)); process.exit(0); }
const r = Gp.enregistre(val); console.log('paires de gares des modules :', r.paires, '| gares', r.gareTot);
fs.writeFileSync(S + 'passe-modules.json', JSON.stringify(out));
// compatibilite avec passe1 / passe-petrole / poles-gare (passe-carburant.json) et sites du nucleaire (passe-nuke.json)
fs.writeFileSync(S + 'passe-carburant.json', JSON.stringify({ poles: out.carburant, pris: out.pris, trains: out.trains, expeditions: out.expeditions, acide: out.acide }));
fs.writeFileSync(S + 'passe-nuke.json', JSON.stringify({ modules: PROD.NK.n, sites: out.nucleaire }));
fs.writeFileSync(S + 'minerai-carburant.json', JSON.stringify(out.lignes));
