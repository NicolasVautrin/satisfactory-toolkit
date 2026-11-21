// Besoin en eau des amas d'un plan note par le juge, et ou aller la chercher (utilisateur, 21/11/2026 : « tu peux aussi
// recenser le besoin en eau de chaque amas et voir ou on va pouvoir aller la chercher »).
//   - besoin d'un module : machines de son type (libelle des donnees du plan) x eau de leur recette (TABLE ci-dessous,
//     recettes du jeu a 100 %), a la charge du module (debit / debit nominal du type x charge) ; le plan ne porte pas
//     l'eau dans les intrants des types, elle est reconstituee ici ;
//   - amas : modules a moins de 100 m de proche en proche (comme juge-flux.js) ; hors amas : sites nucleaires (centrales sur
//     l'eau avec leurs extracteurs) ;
//   - eau : masque de l'eau reelle (eau-masque.json, carte-eau.js), decoupe en bassins de 200 m ; capacite d'un bassin =
//     surface d'eau / 400 m2 par extracteur (un extracteur ≈ 20 x 20 m, comme carte-eau-regions.js) x 120 m3/min ;
//   - attribution : amas du plus gros besoin au plus petit, chacun prend l'eau des bassins les moins chers (distance a plat
//     + 5 m par m a remonter), dans la limite de leur capacite restante ; un tuyau Mk2 porte 600 m3/min.
// Altitudes : sol median des modules (juge-terrain-<nom>.json, s'il existe), niveau de l'eau du masque.
//   node juge-eau.js <nom> [--donnees une-passe.json]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = process.argv[2];
if (!NOM || NOM.startsWith('--')) { console.error('usage : node juge-eau.js <nom> [--donnees une-passe.json]'); process.exit(1); }
const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
const C = lit('juge-' + NOM + '-carte.json'), D = lit(arg('donnees', 'une-passe.json')), TER = lit('juge-terrain-' + NOM + '.json');
if (!C || !D) { console.error('il faut juge-' + NOM + '-carte.json et le fichier de donnees'); process.exit(1); }
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const EXTRACTEUR = arg('extracteur', 120), BASSIN = arg('bassin', 200) * 100, PAR_EXTRACTEUR = 400, MK2 = 600, LIFT = arg('remontee', 5);

// --- besoin : eau-besoins.js (eau de chaque type depuis ses machines, amas de modules)
const { amasEau } = require('./eau-besoins');
const { eauType, mods, amas: tousAmas, nAmas } = amasEau(C, D, TER);
const amasM = { size: nAmas };
const AM = tousAmas.filter((a) => a.q > 0.5);

// --- bassins : cases d'eau du masque regroupees en carres de BASSIN
const EAU = lit('eau-masque.json');
const SORTES = [null, 'lac', 'mer', 'riviere'];
const bassins = new Map();
EAU.cases.forEach((c, k) => {
  const i = c % EAU.W, j = Math.floor(c / EAU.W), x = EAU.X0 + (i + 0.5) * EAU.SC, y = EAU.Y0 + (j + 0.5) * EAU.SC;
  const bk = Math.floor(x / BASSIN) + ',' + Math.floor(y / BASSIN);
  let b = bassins.get(bk); if (!b) { b = { n: 0, sx: 0, sy: 0, sz: 0, sortes: {}, pts: [] }; bassins.set(bk, b); }
  b.n++; b.sx += x; b.sy += y; b.sz += EAU.niveaux[k]; const s = SORTES[EAU.sortes[k]] || '?'; b.sortes[s] = (b.sortes[s] || 0) + 1;
  if (b.pts.length < 400 || k % 7 === 0) b.pts.push([x, y]);
});
const B = [...bassins.values()].map((b) => {
  const surf = b.n * EAU.SC * EAU.SC / 1e4; // m2
  return { x: b.sx / b.n, y: b.sy / b.n, niveau: b.sz / b.n, sorte: Object.entries(b.sortes).sort((p, q) => q[1] - p[1])[0][0], cap: Math.floor(surf / PAR_EXTRACTEUR) * EXTRACTEUR, pts: b.pts };
}).filter((b) => b.cap > 0);
B.forEach((b) => { b.reste = b.cap; });
// distance d'un amas a un bassin : de son module le plus proche a la case d'eau la plus proche (echantillon de cases)
const distAB = (a, b) => { let best = Infinity; for (const m of a.L) for (const [x, y] of b.pts) { const d = Math.hypot(m.x - x, m.y - y); if (d < best) best = d; } return best / 100; };

// --- attribution
const RMAX = arg('rmax', 3000); // m : au-dela, bassin ignore
for (const a of AM) {
  const cand = B.filter((b) => Math.hypot(b.x - a.x, b.y - a.y) / 100 <= RMAX + BASSIN / 100).map((b) => { const d = distAB(a, b), up = a.z != null ? Math.max(0, a.z - b.niveau / 100) : 0; return { b, d, up, cout: d + LIFT * up }; }).sort((p, q) => p.cout - q.cout);
  let reste = a.q; a.sources = [];
  for (const c of cand) { if (reste <= 0.5) break; const q = Math.min(reste, c.b.reste); if (q <= 0) continue; c.b.reste -= q; reste -= q; a.sources.push({ ...c, q }); }
  a.manque = Math.max(0, reste);
  a.plusProche = cand[0] || null;
}

// --- rapport
const total = AM.reduce((s, a) => s + a.q, 0);
console.log('== EAU du plan', NOM, ':', fr(total), 'm3/min pour', AM.length, 'amas qui en consomment (sur', amasM.size, ') ;', fr(Math.ceil(total / EXTRACTEUR)), 'extracteurs a 100 % (' + EXTRACTEUR + ' m3/min)');
const parTypeTot = new Map(); for (const m of mods) if (m.eau > 0.5) parTypeTot.set(m.nom, (parTypeTot.get(m.nom) || 0) + m.eau);
console.log('   principaux consommateurs :', [...parTypeTot.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n, q]) => n + ' ' + fr(q)).join(' · '));
const sites = C.fixes.length; if (sites) console.log('   hors amas : ' + sites + ' sites nucleaires (centrales et extracteurs sur l\'eau, besoin couvert sur place)');
console.log('\n   amas (du plus gros besoin au plus petit) : besoin, eau la plus proche, sources retenues (distance a plat, hauteur a remonter)');
const rows = AM.map((a) => {
  const pp = a.plusProche, src = a.sources;
  const loin = src.length ? Math.max(...src.map((s) => s.d)) : Infinity, haut = src.length ? Math.max(...src.map((s) => s.up)) : 0;
  const pb = a.manque > 0.5 ? 'SANS EAU A ' + RMAX + ' m' : loin > 1000 ? 'loin' : haut > 100 ? 'haut' : loin > 500 || haut > 50 ? 'a voir' : '';
  return { a, pb, txt: card(a.x, a.y) + ' : ' + a.L.length + ' modules, ' + fr(a.q) + ' m3/min (' + Math.ceil(a.q / EXTRACTEUR) + ' extracteurs, ' + Math.ceil(a.q / MK2) + ' tuyau(x) Mk2)'
    + (a.z != null ? ', sol vers ' + fr(a.z) + ' m' : '') + ' | ' + a.gros.map(([n, q]) => n + ' ' + fr(q)).join(', ')
    + '\n        -> ' + (src.length ? src.map((s) => s.b.sorte + ' ' + card(s.b.x, s.b.y) + ' (' + fr(s.q) + ' m3/min, ' + fr(s.d) + ' m, ' + (s.up > 0 ? 'remonter ' + fr(s.up) + ' m' : 'en descente') + ')').join(' + ') : 'aucune source')
    + (a.manque > 0.5 ? ' | MANQUE ' + fr(a.manque) + ' m3/min' : '') + (pb ? '   [' + pb + ']' : '') };
});
for (const r of rows) console.log('   ' + (r.pb && r.pb !== 'a voir' ? '! ' : '  ') + r.txt);
const nb = (p) => rows.filter((r) => r.pb === p).length;
console.log('\n   a probleme : ' + nb('SANS EAU A ' + RMAX + ' m') + ' sans eau a ' + RMAX + ' m, ' + nb('loin') + ' a plus de 1 km de leur eau, ' + nb('haut') + ' a plus de 100 m au-dessus, ' + nb('a voir') + ' a voir (500 m a 1 km, ou 50 a 100 m de remontee)');
const sat = B.filter((b) => b.reste < 0.5 && b.cap > 0);
console.log('   bassins pris en entier :', sat.length, sat.length ? '(' + sat.slice(0, 8).map((b) => b.sorte + ' ' + card(b.x, b.y) + ' ' + fr(b.cap) + ' m3/min').join(', ') + ')' : '');
fs.writeFileSync(S + 'juge-eau-' + NOM + '.json', JSON.stringify({ plan: NOM, total, amas: AM.map((a) => ({ x: Math.round(a.x), y: Math.round(a.y), modules: a.L.length, q: Math.round(a.q), z: a.z, manque: Math.round(a.manque), sources: a.sources.map((s) => ({ x: Math.round(s.b.x), y: Math.round(s.b.y), sorte: s.b.sorte, q: Math.round(s.q), d: Math.round(s.d), remontee: Math.round(s.up) })) })), types: [...eauType.entries()].filter(([, e]) => e.parModule).map(([n, e]) => ({ nom: n, parModule: e.parModule, detail: e.detail })) }));
console.log('\necrit juge-eau-' + NOM + '.json');
if (process.argv.includes('--types')) for (const [n, e] of eauType) if (e.parModule) console.log('   type', n, ':', fr(e.parModule), 'm3/min par module de', fr(e.debit, 1), '|', e.detail.join(' ; '));
