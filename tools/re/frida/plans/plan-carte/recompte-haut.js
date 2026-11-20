// Recompte des modules et des points de la passe 5 depuis les solutions (passe5-<n>-sol.json), sans solveur : le seuil
// d'affichage de passe-haut.js (0,5 /min) ecartait des productions reelles du bloc quantique (20/11/2026). Les poles
// sont ceux du niveau precedent (reste5-<n-1>.json), dans l'ordre des variables x_<module>_<pole>.
'use strict';
const fs = require('fs');
const S = __dirname + '/';
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const { MODULES } = require(S + 'haut-modules.js');
let tot = 0;
for (let k = 1; k <= 7; k++) {
  const poles = J('reste5-' + (k - 1) + '.json'), sol = J('passe5-' + k + '-sol.json').columns, P = J('passe5-' + k + '.json');
  const out = []; let points = 0;
  for (const [c, v] of Object.entries(sol)) {
    const m = /^x_([a-z0-9]+)_(\d+)$/i.exec(c); if (!m || !(v > 0.01)) continue;
    const mod = MODULES.find((x) => x.id === m[1]), pl = poles[+m[2]];
    out.push({ produit: mod.nom, id: mod.id, niveau: k, modules: Math.round(sol['k_' + m[1] + '_' + m[2]] || 0), x: pl.x, y: pl.y, prod: Math.round(v * 100) / 100 });
    if (mod.points) points += v * Object.values(mod.points).reduce((a, b) => a + b, 0);
  }
  const avant = P.modules.length; P.modules = out; P.points = points; tot += points;
  fs.writeFileSync(S + 'passe5-' + k + '.json', JSON.stringify(P));
  console.log('niveau', k, ':', avant, '->', out.length, 'poles-modules' + (points ? ', points ' + (points / 1e6).toFixed(2) + ' M' : ''));
}
console.log('points au broyeur :', (tot / 1e6).toFixed(2), 'M /min');
