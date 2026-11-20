// Ecart du solveur au fil du temps (utilisateur, 18/11/2026 : « tu vois l'ecart au fil du temps ? ») : lit un journal
// HiGHS (plusieurs resolutions ajoutees a la suite) et rend, pour chaque resolution, les points (temps, borne, solution,
// ecart) en JSON.
//   node ecart-temps.js <journal> [nombre de resolutions, les dernieres]
'use strict';
const fs = require('fs');
const [, , journal, n] = process.argv;
const runs = []; let cur = null;
for (const l of fs.readFileSync(journal, 'utf8').split(/\r?\n/)) {
  if (/^MIP \S+ has \d+ rows/.test(l)) { cur = { pts: [], titre: l }; runs.push(cur); continue; }
  const m = /^\s*[A-Z]?\s+\d+\s+\d+\s+\d+\s+[\d.]+%\s+([-\d.e+]+|-inf)\s+([-\d.e+]+|inf)\s+([\d.]+|inf)%?\s.*\s([\d.]+)s\s*$/.exec(l);
  if (cur && m) { const t = Number(m[4]); const b = Number(m[1]), s = Number(m[2]); if (isFinite(b) && isFinite(s)) cur.pts.push({ t, b: Math.round(b / 1e4) / 100, s: Math.round(s / 1e4) / 100, g: Number(m[3]) }); }
}
const garde = runs.filter((r) => r.pts.length > 3).slice(-(Number(n) || 2));
console.log(JSON.stringify(garde.map((r) => { const p = r.pts; const out = []; let last = -1; for (const x of p) if (x.t - last >= 10 || x === p[p.length - 1]) { out.push(x); last = x.t; } return out; })));
