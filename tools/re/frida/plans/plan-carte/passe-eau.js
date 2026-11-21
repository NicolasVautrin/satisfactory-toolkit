// Passe de l'eau a positions fixees (utilisateur, 21/11/2026 : « je veux pas que l'optimiseur casse tout a cause de l'eau,
// est-ce que c'est possible de faire une passe sur l'eau sans modifier la position des modules ») : les modules restent ou
// le plan les a mis ; on choisit seulement d'ou vient l'eau de chaque amas.
//   - besoins : amas de modules et leur eau (eau-besoins.js) ; sites nucleaires : centrales a 250 %, 600 m3/min chacune
//     (HARDCODE estimation : 14,6 centrales par module nucleaire, fabriques-nuke.js) ;
//   - sources : plans d'eau decoupes en cases de 350 m, avec leur nombre d'emplacements d'extracteurs (eau-capacite.json :
//     300 m3/min par extracteur a 250 %) ;
//   - transport : tuyau seulement, jusqu'a --rmax m ; cout = debit x (longueur a plat + --remontee m par m a remonter),
//     comme une ligne de convoyeur ; programme lineaire de transport (HiGHS), eau manquante tres penalisee ;
//   - ensuite : tuyaux Mk2 (600 m3/min) par liaison, pompes Mk2 (--pompe m de hauteur chacune) sur ceux qui montent,
//     extracteurs par source.
// Ecrit passe-eau-<nom>.json (pour la carte du juge) et un rapport.
//   node passe-eau.js <nom> [--donnees une-passe.json] [--rmax 3000] [--remontee 5] [--pompe 50]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = process.argv[2];
if (!NOM || NOM.startsWith('--')) { console.error('usage : node passe-eau.js <nom> [--donnees une-passe.json]'); process.exit(1); }
const lit = (f) => (fs.existsSync(S + f) ? JSON.parse(fs.readFileSync(S + f, 'utf8')) : null);
const C = lit('juge-' + NOM + '-carte.json'), D = lit(arg('donnees', 'une-passe.json')), TER = lit('juge-terrain-' + NOM + '.json'), CAP = lit('eau-capacite.json');
if (!C || !D || !CAP) { console.error('il faut juge-' + NOM + '-carte.json, le fichier de donnees et eau-capacite.json (node eau-capacite.js)'); process.exit(1); }
if (!TER) console.log('(pas de releve du terrain juge-terrain-' + NOM + '.json : hauteurs a remonter inconnues, comptees nulles)');
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const RMAX = arg('rmax', 3000), LIFT = arg('remontee', 5), POMPE = arg('pompe', 50), MK2 = 600, EXT = CAP.regle.debitExtracteur;
const CENTRALES = 14.6, EAU_CENTRALE = 600;
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;

// --- besoins
const { amas } = require('./eau-besoins').amasEau(C, D, TER);
const dem = amas.filter((a) => a.q > 0.5).map((a, k) => ({ id: 'a' + k, x: a.x, y: a.y, z: a.z, q: a.q, pts: a.L.map((m) => [m.x, m.y]), n: a.L.length, gros: a.gros }));
for (const [j, f] of C.fixes.entries()) { const md = (D.fixes[j] && D.fixes[j].modules) || 1; dem.push({ id: 'n' + j, x: f.x, y: f.y, z: null, q: md * CENTRALES * EAU_CENTRALE, pts: [[f.x, f.y]], n: 0, nuke: md }); }
// --- sources
const src = CAP.sources.map((s, k) => ({ ...s, id: 's' + k, z: s.niveau / 100 }));
// --- liaisons a moins de RMAX (du module le plus proche au centre de la source)
const liens = [];
for (const d of dem) for (const s of src) {
  let dist = Infinity; for (const [x, y] of d.pts) { const v = Math.hypot(x - s.x, y - s.y); if (v < dist) dist = v; }
  dist /= 100; if (dist > RMAX) continue;
  const up = d.z == null ? 0 : Math.max(0, d.z - s.z);
  liens.push({ v: 'q_' + d.id + '_' + s.id, d, s, dist, up, cout: dist + LIFT * up });
}
const L = ['Minimize', ' obj:' + liens.map((l) => T(l.cout, l.v)).join('') + dem.map((d) => T(1e7, 'm_' + d.id)).join(''), 'Subject To'];
for (const d of dem) L.push(' d_' + d.id + ':' + liens.filter((l) => l.d === d).map((l) => T(1, l.v)).join('') + ' + 1 m_' + d.id + ' = ' + d.q.toFixed(4));
for (const s of src) { const ls = liens.filter((l) => l.s === s); if (ls.length) L.push(' c_' + s.id + ':' + ls.map((l) => T(1, l.v)).join('') + ' <= ' + s.q); }
L.push('End');
const f = S + 'passe-eau-' + NOM + '.lp', so = S + 'passe-eau-' + NOM + '-sol.json';
fs.writeFileSync(f, L.join('\n'));
const r = spawnSync('python', ['-I', S + 'resoudre_lp.py', f, so, '600', '0'], { encoding: 'utf8' });
if (r.status !== 0) { console.error(r.stdout, r.stderr); process.exit(1); }
const sol = JSON.parse(fs.readFileSync(so, 'utf8').replace(/\b-?Infinity\b|\bNaN\b/g, 'null'));
const V = (v) => sol.columns[v] || 0;

// --- resultat : tuyaux, pompes, extracteurs
const pris = liens.filter((l) => V(l.v) > 0.5).map((l) => { const q = V(l.v), tuy = Math.ceil(q / MK2 - 1e-9); return { ...l, q, tuyaux: tuy, pompes: l.up > 0 ? tuy * Math.ceil(l.up / POMPE) : 0 }; });
const parSrc = new Map(); for (const l of pris) parSrc.set(l.s, (parSrc.get(l.s) || 0) + l.q);
// puits d'eau : extracteurs de puits pris du plus riche au plus pauvre jusqu'au debit pris ; plan d'eau : debit / EXT
const nExt = (s, q) => { if (!s.unites) return Math.ceil(q / EXT - 1e-9); let n = 0, t = 0; for (const u of s.unites) { if (t >= q - 1e-6) break; t += u; n++; } return n; };
const extracteurs = [...parSrc.entries()].filter(([s]) => s.sorte !== 'puits').reduce((a, [s, q]) => a + nExt(s, q), 0);
const puitsPris = [...parSrc.entries()].filter(([s]) => s.sorte === 'puits');
const tot = dem.reduce((a, d) => a + d.q, 0), manque = dem.reduce((a, d) => a + V('m_' + d.id), 0);
const km = pris.reduce((a, l) => a + l.tuyaux * l.dist, 0) / 1000, pompes = pris.reduce((a, l) => a + l.pompes, 0);
console.log('== PASSE DE L\'EAU, plan', NOM, '(modules a leur place) :', fr(tot), 'm3/min a fournir (' + dem.filter((d) => !d.nuke).length + ' amas, ' + dem.filter((d) => d.nuke).length + ' sites nucleaires) | HiGHS', sol.status);
console.log('   ' + fr(extracteurs) + ' extracteurs a ' + fr(EXT) + ' m3/min sur ' + (parSrc.size - puitsPris.length) + ' plans d\'eau' + (puitsPris.length ? ', ' + puitsPris.length + ' puits d\'eau (' + puitsPris.reduce((a, [s, q]) => a + nExt(s, q), 0) + ' extracteurs de puits, ' + fr(puitsPris.reduce((a, [, q]) => a + q, 0)) + ' m3/min)' : '') + ' | ' + fr(pris.reduce((a, l) => a + l.tuyaux, 0)) + ' tuyaux Mk2, ' + fr(km, 1) + ' km | ' + fr(pompes) + ' pompes Mk2 (' + POMPE + ' m chacune)' + (manque > 0.5 ? ' | MANQUE ' + fr(manque) + ' m3/min' : ' | aucun manque'));
const parAmas = dem.map((d) => {
  const ls = pris.filter((l) => l.d === d).sort((a, b) => b.q - a.q), m = V('m_' + d.id);
  const loin = ls.length ? Math.max(...ls.map((l) => l.dist)) : 0, haut = ls.length ? Math.max(...ls.map((l) => l.up)) : 0;
  const grav = (m > 0.5 ? 1e6 : 0) + loin / 100 + haut / 10;
  const txt = (d.nuke ? 'site nucleaire ' + card(d.x, d.y) + ' (' + d.nuke + ' module(s), ~' + fr(d.nuke * CENTRALES) + ' centrales)' : card(d.x, d.y) + ' : ' + d.n + ' modules' + (d.z != null ? ', sol vers ' + fr(d.z) + ' m' : '')) + ', ' + fr(d.q) + ' m3/min'
    + '\n        <- ' + (ls.length ? ls.map((l) => l.s.sorte + ' ' + card(l.s.x, l.s.y) + ' ' + fr(l.q) + ' m3/min, ' + fr(l.dist) + ' m' + (l.up > 0 ? ', +' + fr(l.up) + ' m (' + l.pompes + ' pompe' + (l.pompes > 1 ? 's' : '') + ')' : '') + ', ' + l.tuyaux + ' tuyau' + (l.tuyaux > 1 ? 'x' : '')).join(' ; ') : 'rien') + (m > 0.5 ? ' | MANQUE ' + fr(m) + ' m3/min' : '');
  return { d, ls, loin, haut, grav, txt };
}).sort((a, b) => b.grav - a.grav);
const flag = (x) => (x.d.nuke ? '' : x.loin > 1000 || x.haut > 100 ? '! ' : x.loin > 500 || x.haut > 50 ? '~ ' : '');
console.log('\n   du plus difficile au plus simple (! : plus de 1 km ou plus de 100 m a remonter ; ~ : plus de 500 m ou plus de 50 m) :');
for (const x of parAmas) console.log('   ' + (flag(x) || '  ') + x.txt);
const nb = (p) => parAmas.filter((x) => flag(x) === p).length;
console.log('\n   amas : ' + nb('! ') + ' difficiles, ' + nb('~ ') + ' a voir, ' + nb('') + ' simples (eau a moins de 500 m, moins de 50 m a remonter)');
const pleines = [...parSrc.entries()].filter(([s, q]) => q >= s.q - EXT / 2);
console.log('   sources prises en entier :', pleines.length, 'sur', parSrc.size, pleines.length ? '(' + pleines.sort((a, b) => b[1] - a[1]).slice(0, 10).map(([s]) => s.sorte + ' ' + card(s.x, s.y) + ' ' + fr(s.q)).join(', ') + ')' : '');
fs.writeFileSync(S + 'passe-eau-' + NOM + '.json', JSON.stringify({ plan: NOM, total: tot, manque, extracteurs, km, pompes,
  liens: pris.map((l) => ({ de: { x: l.s.x, y: l.s.y, sorte: l.s.sorte, niveau: l.s.niveau }, vers: { x: Math.round(l.d.x), y: Math.round(l.d.y), nuke: !!l.d.nuke, z: l.d.z }, q: Math.round(l.q), m: Math.round(l.dist), up: Math.round(l.up), tuyaux: l.tuyaux, pompes: l.pompes })),
  sources: [...parSrc.entries()].map(([s, q]) => ({ cle: s.cle, x: s.x, y: s.y, sorte: s.sorte, niveau: s.niveau, q: Math.round(q), extracteurs: nExt(s, q), capacite: s.q, ...(s.noyau ? { noyau: s.noyau, satellites: s.extracteurs } : {}) })) }));
console.log('\necrit passe-eau-' + NOM + '.json');
