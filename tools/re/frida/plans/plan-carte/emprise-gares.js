// Emprise des gares d'un plan et de leurs trieurs (utilisateur, 22/11/2026 : « attention j'ai l'impression que les trieurs
// vont etre balaise prevoir la place necessaire ») : lit tournees-<R>.json (regle d), une gare par arret de tournee, 4 quais
// (un rang de wagon par quai). A chaque arret : quai de dechargement = un flux qui finit la (trieur de k objets, compact :
// 5,5 m par objet + 15 m de broyeur, couloir de 16 m ; fluide : quai fluide, pas de trieur) ; quai de chargement = un flux
// qui part de la (tampon par objet, meme pas de 5,5 m, + 10 m). Gare : station + 4 quais + 2 bouts de 16 m le long de la
// voie (112 m) ; en travers : quai de 34 m (voie comprise ; tous ses connecteurs du meme cote), puis trieur ou chargement
// de chaque quai, le plus long des 4. Pole a plusieurs gares (utilisateur, 22/11/2026 : « quand plusieurs gares, on les
// stacks avec helices ») : gares empilees (une par etage, 24,9 m entre etages : helices R 17 m a 25 %), emprise au sol de
// la plus large + la paire d'helices (deux helices a voie unique de part et d'autre de la double voie).
// HARDCODE (estimation) : pas des trieurs et des chargements du trieur compact de trieur.js, paire d'helices 80 x 40 m
// (2 x 34 m de diametre + 7,5 m de double voie) ; a remplacer par l'emprise des gares posees.
//   node emprise-gares.js <R> [--json]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const R = process.argv[2];
if (!R) { console.error('usage : node emprise-gares.js <R>'); process.exit(1); }
const t = JSON.parse(fs.readFileSync(S + 'tournees-' + R + '.json', 'utf8'));
const d = t.res.find((r) => r.nom.startsWith('(d)'));
const H = t.hubs;
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const PAS = 5.5, BROYEUR = 15, CHARGE = 10, LONG = 112, QUAI = 34, HELICES = 80 * 40;
const poles = new Map();
for (const [n, l] of d.lignes.entries()) {
  for (const h of l.cyc) {
    const g = { ligne: n, dech: [], charge: [] };
    for (const f of l.w) {
      const k = f.fluide ? 0 : (f.objets ? f.objets.length : 1);
      const nom = f.objets ? f.objets.map((o) => o.item).join(' + ') : f.item;
      for (let r = 0; r < (f.w || 1); r++) {
        if (f.d === h) g.dech.push({ k, nom, fluide: !!f.fluide });
        if (f.o === h) g.charge.push({ k, nom, fluide: !!f.fluide });
      }
    }
    if (!poles.has(h)) poles.set(h, []);
    poles.get(h).push(g);
  }
}
const lignes = [];
let totT = 0, totK = 0, surf = 0;
for (const [h, gs] of poles) {
  let large = 0, kMax = 0, trieurs = 0, objets = 0;
  for (const g of gs) {
    // trieur : quai qui decharge un wagon partage (2 objets ou plus) ; un quai a un objet n'a qu'un tampon
    const dT = Math.max(0, ...g.dech.map((q) => (q.fluide || q.k < 2 ? 0 : PAS * q.k + BROYEUR)));
    const dC = Math.max(0, ...g.charge.map((q) => (q.fluide ? 0 : PAS * q.k + CHARGE)), ...g.dech.map((q) => (q.fluide || q.k >= 2 ? 0 : PAS + CHARGE)));
    large = Math.max(large, QUAI + Math.max(dT, dC));
    for (const q of g.dech) if (!q.fluide && q.k >= 2) { trieurs++; objets += q.k; kMax = Math.max(kMax, q.k); }
  }
  const sol = large * LONG + (gs.length > 1 ? HELICES : 0);
  totT += trieurs; totK += objets; surf += sol;
  lignes.push({ pole: card(H[h].x, H[h].y), x: Math.round(H[h].x), y: Math.round(H[h].y), gares: gs.length, etages: gs.length, trieurs, objets, kMax, largeur: Math.round(large), longueur: LONG, helices: gs.length > 1, sol: Math.round(sol) });
}
lignes.sort((a, b) => b.sol - a.sol);
if (process.argv.includes('--json')) { fs.writeFileSync(S + 'emprise-gares-' + R + '.json', JSON.stringify({ plan: R, hypotheses: { PAS, BROYEUR, CHARGE, LONG, QUAI, HELICES }, poles: lignes }, null, 1) + '\n'); }
console.log('plan ' + R + ' : ' + d.gares + ' gares sur ' + poles.size + ' poles | ' + totT + ' trieurs, ' + totK + ' objets a trier | emprise totale ~' + Math.round(surf / 10000) + ' ha');
console.log('pole'.padEnd(12), 'etages', 'trieurs', 'objets', 'trieur max', 'gare (m)', '+ helices');
for (const l of lignes) console.log(l.pole.padEnd(12), String(l.etages).padStart(6), String(l.trieurs).padStart(7), String(l.objets).padStart(6), String(l.kMax).padStart(10), ('  ' + l.largeur + ' x ' + l.longueur).padEnd(10), l.helices ? '  80 x 40' : '');
