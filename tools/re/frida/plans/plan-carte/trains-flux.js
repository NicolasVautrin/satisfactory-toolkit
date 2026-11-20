// Ce qui prend le train et a quel debit (utilisateur, 19/11/2026 : « qu'est-ce qui prend le train et dans quel niveau de
// flux ? ») : lit un registre des gares (gares-plan.json) et donne, par objet, le nombre de liaisons, le debit total, le
// debit par liaison (min / mediane / max) et les quais ; puis la repartition des liaisons par tranche de debit et le
// remplissage des paires de gares.
//   node trains-flux.js [registre=gares-plan.json]
'use strict';
const f = process.argv[2] || __dirname + '/gares-plan.json';
const { paires } = JSON.parse(require('fs').readFileSync(f, 'utf8'));
const par = {};
for (const p of paires) for (const it of p.items) { (par[it.item] = par[it.item] || []).push(it); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
const lignes = Object.entries(par).map(([item, l]) => ({ item, n: l.length, tot: l.reduce((s, x) => s + x.q, 0), q: l.map((x) => x.q), quais: l.reduce((s, x) => s + (x.quais || 0), 0) })).sort((a, b) => b.tot - a.tot);
const pad = (s, n) => String(s).padEnd(n), num = (v, n) => String(typeof v === 'number' ? Math.round(v) : v).padStart(n);
console.log(pad('objet', 32) + num('liaisons', 9) + num('total /min', 11) + num('min', 7) + num('mediane', 9) + num('max', 7) + num('quais', 7));
for (const r of lignes) console.log(pad(r.item, 32) + num(r.n, 9) + num(r.tot, 11) + num(Math.min(...r.q), 7) + num(med(r.q), 9) + num(Math.max(...r.q), 7) + num(r.quais, 7));
const toutes = lignes.flatMap((r) => r.q);
console.log('\ntotal :', toutes.length, 'liaisons,', Math.round(toutes.reduce((s, v) => s + v, 0)), '/min,', paires.length, 'paires de gares,', paires.reduce((s, p) => s + p.gares, 0), 'gares,', paires.reduce((s, p) => s + p.quais, 0), 'quais');
const tranches = [[0, 100], [100, 300], [300, 600], [600, 1200], [1200, Infinity]];
console.log('liaisons par tranche de debit :', tranches.map(([a, b]) => `${a}-${isFinite(b) ? b : '+'} : ${toutes.filter((v) => v >= a && v < b).length}`).join(' | '));
const remp = paires.map((p) => p.quais / (4 * Math.max(1, p.gares)));
console.log('remplissage des paires de gares (quais / 4 par gare) :', [[0, 0.26, 1], [0.26, 0.51, 2], [0.51, 0.76, 3], [0.76, 1.01, 4]].map(([a, b, k]) => `${k}/4 : ${remp.filter((v) => v >= a && v < b).length}`).join(' | '));
