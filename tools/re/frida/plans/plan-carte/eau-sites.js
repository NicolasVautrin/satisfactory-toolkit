// Eau d'un plan de sites (utilisateur, 24/11/2026 : « positionne l'eau aussi ») : passe de l'eau a positions fixees, le meme
// programme que passe-eau.js (qui lit une note du juge), applique aux sites de sites.js. Les sites ne bougent pas pour l'eau.
//   - besoins : donnes par l'appelant (sites.js : eau des machines de chaque type, eau-besoins.js, a la production du site ;
//     sites nucleaires : CENTRALES centrales par module nucleaire, EAU_CENTRALE m3/min chacune) ;
//   - sources : plans d'eau decoupes en cases de 350 m et puits d'eau, avec leur capacite (eau-capacite.json : 300 m3/min
//     par extracteur a 250 %) ;
//   - transport : tuyau seulement, jusqu'a rmax m ; cout = debit x longueur a plat, du centre du site au centre de la source.
//     Les hauteurs de ces sites ne sont pas relevees : ni remontee ni pompes (passe-eau.js les compte, avec le releve du
//     terrain du juge). Programme lineaire de transport (HiGHS), eau manquante tres penalisee.
// Module utilise par sites.js. eauSites(dem, { nom, rmax }) :
//   dem : [{ id, x, y, q }] (m3/min) -> { total, manque, km, tuyaux, extracteurs, liens, sources, manqueDe }
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const MK2 = 600;
// HARDCODE (estimation reprise de passe-eau.js, source : fabriques-nuke.js) : 14,6 centrales par module nucleaire, a 250 %,
// 600 m3/min chacune ; a remplacer par le compte des centrales du plan quand il sera dans les donnees
const CENTRALES = 14.6, EAU_CENTRALE = 600;
function eauSites(dem, opts = {}) {
  const CAP = JSON.parse(fs.readFileSync(S + 'eau-capacite.json', 'utf8')), EXT = CAP.regle.debitExtracteur, RMAX = opts.rmax || 3000, nom = opts.nom || 'sites';
  const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
  const D = dem.filter((d) => d.q > 0.5), src = CAP.sources.map((s, k) => ({ ...s, id: 's' + k }));
  const vide = { total: 0, manque: 0, km: 0, tuyaux: 0, extracteurs: 0, liens: [], sources: [], manqueDe: new Map(), rmax: RMAX };
  if (!D.length) return vide;
  const liens = [];
  for (const d of D) for (const s of src) { const dist = Math.hypot(d.x - s.x, d.y - s.y) / 100; if (dist <= RMAX) liens.push({ v: 'q_' + d.id + '_' + s.id, d, s, dist }); }
  const L = ['Minimize', ' obj:' + liens.map((l) => T(l.dist, l.v)).join('') + D.map((d) => T(1e7, 'm_' + d.id)).join(''), 'Subject To'];
  for (const d of D) L.push(' d_' + d.id + ':' + liens.filter((l) => l.d === d).map((l) => T(1, l.v)).join('') + ' + 1 m_' + d.id + ' = ' + d.q.toFixed(4));
  for (const s of src) { const ls = liens.filter((l) => l.s === s); if (ls.length) L.push(' c_' + s.id + ':' + ls.map((l) => T(1, l.v)).join('') + ' <= ' + s.q); }
  L.push('End');
  const f = S + 'sites-eau-' + nom + '.lp', so = S + 'sites-eau-' + nom + '-sol.json';
  fs.writeFileSync(f, L.join('\n'));
  const r = spawnSync('python', ['-I', S + 'resoudre_lp.py', f, so, '600', '0'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('eau des sites : le solveur a echoue\n' + r.stdout + r.stderr);
  const sol = JSON.parse(fs.readFileSync(so, 'utf8').replace(/\b-?Infinity\b|\bNaN\b/g, 'null'));
  const V = (v) => sol.columns[v] || 0;
  const pris = liens.filter((l) => V(l.v) > 0.5).map((l) => { const q = V(l.v); return { ...l, q, tuyaux: Math.ceil(q / MK2 - 1e-9) }; });
  const parSrc = new Map(); for (const l of pris) parSrc.set(l.s, (parSrc.get(l.s) || 0) + l.q);
  // puits d'eau : extracteurs de puits pris du plus riche au plus pauvre jusqu'au debit pris ; plan d'eau : debit / EXT
  const nExt = (s, q) => { if (!s.unites) return Math.ceil(q / EXT - 1e-9); let n = 0, t = 0; for (const u of s.unites) { if (t >= q - 1e-6) break; t += u; n++; } return n; };
  const manqueDe = new Map(D.map((d) => [d.id, V('m_' + d.id)]).filter((x) => x[1] > 0.5));
  return {
    statut: sol.status, rmax: RMAX, total: D.reduce((a, d) => a + d.q, 0), manque: [...manqueDe.values()].reduce((a, m) => a + m, 0), manqueDe,
    km: pris.reduce((a, l) => a + l.tuyaux * l.dist, 0) / 1000, tuyaux: pris.reduce((a, l) => a + l.tuyaux, 0),
    extracteurs: [...parSrc.entries()].reduce((a, [s, q]) => a + nExt(s, q), 0),
    liens: pris.map((l) => ({ de: { x: l.s.x, y: l.s.y, sorte: l.s.sorte, niveau: l.s.niveau }, vers: l.d, q: l.q, m: l.dist, tuyaux: l.tuyaux })),
    sources: [...parSrc.entries()].map(([s, q]) => ({ x: s.x, y: s.y, sorte: s.sorte, niveau: s.niveau, q, extracteurs: nExt(s, q), capacite: s.q, ...(s.noyau ? { noyau: s.noyau } : {}) })),
  };
}
module.exports = { eauSites, CENTRALES, EAU_CENTRALE, MK2 };
