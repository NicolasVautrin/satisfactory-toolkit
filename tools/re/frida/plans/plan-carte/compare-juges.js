// Compare les flux de deux notes du juge (juge-<a>-carte.json, juge-<b>-carte.json) pour les modules d'une zone : par intrant
// (position du module, objet), sources en convoyeur direct et arrivees par train (utilisateur, 22/11/2026 : relance du juge
// sur up-ns1 corrige pour le fer de l'acide, « go » ; verifier que les flux des modules deja construits ne changent pas).
//   node compare-juges.js <a> <b> --zone x0,y0,x1,y1 [--zone ...] [--seuil 1]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const [A, B] = process.argv.slice(2, 4);
const zones = [];
for (let i = 4; i < process.argv.length; i++) if (process.argv[i] === '--zone') zones.push(process.argv[++i].split(',').map(Number));
const si = process.argv.indexOf('--seuil'), SEUIL = si < 0 ? 1 : Number(process.argv[si + 1]);
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const dans = (p) => zones.some(([x0, y0, x1, y1]) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1);
function flux(nom) {
  const C = JSON.parse(fs.readFileSync(S + 'juge-' + nom + '-carte.json', 'utf8'));
  const out = new Map();   // cle intrant -> Map(origine -> q)
  const add = (m, origine, q) => {
    const k = card(m.x, m.y) + ' | ' + m.quoi + ' | ' + m.i;
    if (!out.has(k)) out.set(k, new Map());
    const o = out.get(k); o.set(origine, (o.get(origine) || 0) + q);
  };
  for (const d of C.directs) { const m = C.intrants[d.d]; if (dans(m)) { const s = C.sources[d.s]; add(m, 'convoyeur de ' + card(s.x, s.y) + ' (' + s.quoi + ')', d.q); } }
  // train : par la gare d'arrivee (numeros de zone propres a chaque note : on les designe par leur position)
  const zone = (z) => { const Z = (C.zones || []).find((q) => q.z === z); return Z ? card(Z.x, Z.y) : 'zone ' + z; };
  for (const d of C.dechargements || []) { const m = C.intrants[d.d]; if (m && dans(m)) add(m, 'train, gare ' + zone(d.z), d.q); }
  return out;
}
const fa = flux(A), fb = flux(B);
let ecarts = 0;
for (const k of [...new Set([...fa.keys(), ...fb.keys()])].sort()) {
  const a = fa.get(k) || new Map(), b = fb.get(k) || new Map(), lignes = [];
  for (const o of [...new Set([...a.keys(), ...b.keys()])]) {
    const qa = a.get(o) || 0, qb = b.get(o) || 0;
    if (Math.abs(qa - qb) >= SEUIL) lignes.push('    ' + o.padEnd(46) + String(Math.round(qa)).padStart(6) + ' -> ' + String(Math.round(qb)).padStart(6));
  }
  if (lignes.length) { ecarts++; console.log(k); console.log(lignes.join('\n')); }
}
console.log(ecarts ? ecarts + ' intrants changent' : 'aucun ecart (seuil ' + SEUIL + ')');
