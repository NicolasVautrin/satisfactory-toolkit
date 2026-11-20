// Historique de convergence d'une etape (utilisateur, 19/11/2026 : « on est jamais descendu en dessous de 20 % d'ecart en
// 20 et 40 min, pourquoi tu utilises 15 % ») : pour chaque resolution d'un journal HiGHS (resolutions ajoutees a la suite),
// duree, ecart a 5 / 10 / 15 / 20 / 30 / 40 min, gains de plus de 1 % de la solution (instant, ecart apres) et plus long
// palier sans gain avant le dernier gain.
//   node analyse-convergence.js <journal> [nombre de resolutions, les dernieres]
'use strict';
const { execFileSync } = require('child_process');
const [, , journal, n] = process.argv;
const runs = JSON.parse(execFileSync('node', [__dirname + '/ecart-temps.js', journal, n || '50'], { encoding: 'utf8', maxBuffer: 1 << 28 }));
const a = (p, t) => { let r = null; for (const x of p) if (x.t <= t) r = x; return r; };
runs.forEach((p, k) => {
  const fin = p[p.length - 1];
  const gains = []; let ref = null, tref = 0, palier = 0;
  for (const x of p) if (ref === null || x.s < ref * 0.99) { if (ref !== null) { palier = Math.max(palier, x.t - tref); gains.push(Math.round(x.t / 60 * 10) / 10 + ' min -> ' + x.g.toFixed(0) + ' %'); } ref = x.s; tref = x.t; }
  const marques = [5, 10, 15, 20, 30, 40].filter((m) => fin.t >= m * 60 - 30).map((m) => m + ' min ' + (a(p, m * 60) ? a(p, m * 60).g.toFixed(0) + ' %' : '-'));
  console.log(`#${k + 1} duree ${Math.round(fin.t / 60)} min, fin ${fin.g.toFixed(1)} % (sol ${fin.s}, borne ${fin.b}) | ${marques.join(' | ')}`);
  console.log(`    gains > 1 % : ${gains.join(', ') || 'aucun'} | plus long palier avant un gain : ${Math.round(palier / 60 * 10) / 10} min`);
});
