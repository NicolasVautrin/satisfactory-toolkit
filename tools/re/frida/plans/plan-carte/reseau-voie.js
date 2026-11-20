// Reseau ferre physique (utilisateur, 18/11/2026 : « je comprends toujours pas les voies ferrees, certaines sont
// paralleles ! au final il faudra qu'une double voie ») : une seule double voie (une voie par sens) commune a toutes les
// tournees. Troncons candidats = graphe de Gabriel des poles de gare des tournees (pas de troncon qui passe au ras d'un
// autre pole) ; chaque tronçon d'une tournee (arret -> arret suivant) est route sur le reseau ; capacite par sens CAP
// trains/min. Cout : VOIE par km de double voie + TRAIN par train/min et par km parcouru. HiGHS natif.
//   node reseau-voie.js <R> [--cap 2.5] [--voie 1000000] [--train 1000000] [--temps 120]
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const R = process.argv[2] || '700';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
// HARDCODE (estimation) : capacite d'une voie a sens unique 2,5 trains/min (blocs de 200 m, trains de 4 wagons) — a mesurer
// en jeu (trainRecorder) ; parametre --cap
const CAP = arg('cap', 2.5), VOIE = arg('voie', 1000000), TRAIN = arg('train', 1000000), TEMPS = arg('temps', 120);
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const tj = JSON.parse(fs.readFileSync(S + 'tournees-' + R + '.json', 'utf8'));
const dd = tj.res.find((r) => r.nom.startsWith('(d)'));
const H = tj.hubs; const km = (a, b) => Math.hypot(H[a].x - H[b].x, H[a].y - H[b].y) / 100000;
// troncons des tournees : arret -> arret suivant, frequence = lignes x trains/min
const legs = [];
dd.lignes.forEach((l, n) => l.cyc.forEach((h, i) => { const o = h, d = l.cyc[(i + 1) % l.cyc.length]; legs.push({ k: legs.length, ligne: n, o, d, f: l.x * l.tpm }); }));
const actifs = [...new Set(legs.flatMap((g) => [g.o, g.d]))];
// graphe de Gabriel : (a, b) si aucun autre pole dans le cercle de diametre ab
const aretes = [];
for (let i = 0; i < actifs.length; i++) for (let j = i + 1; j < actifs.length; j++) {
  const a = actifs[i], b = actifs[j], mx = (H[a].x + H[b].x) / 2, my = (H[a].y + H[b].y) / 2, r2 = ((H[a].x - H[b].x) ** 2 + (H[a].y - H[b].y) ** 2) / 4;
  if (actifs.some((c) => c !== a && c !== b && (H[c].x - mx) ** 2 + (H[c].y - my) ** 2 < r2)) continue;
  aretes.push({ e: aretes.length, a, b, km: km(a, b) });
}
const arcs = aretes.flatMap((e) => [{ e: e.e, u: e.a, v: e.b, km: e.km, s: 0 }, { e: e.e, u: e.b, v: e.a, km: e.km, s: 1 }]);
const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
const pv = (g, a) => 'p_' + g.k + '_' + a.e + '_' + a.s, xv = (e) => 'x_' + e.e;
// capacite souple (20/11/2026, haut du plan : 17 trains/min ne tiennent plus sur une seule double voie, modele
// infaisable) : un depassement o >= 0 par sens, tres penalise (SUR par train/min et par km), puis signale troncon par
// troncon ; la regle reste une seule double voie (x <= 1)
const SUR = arg('surcharge', 100000000), ov = (a) => 'o_' + a.e + '_' + a.s;
const L = ['Minimize', ' obj:' + aretes.map((e) => T(VOIE * e.km, xv(e))).join('') + legs.flatMap((g) => arcs.map((a) => T(TRAIN * g.f * a.km, pv(g, a)))).join('') + arcs.map((a) => T(SUR * a.km, ov(a))).join(''), 'Subject To'];
for (const g of legs) for (const n of actifs) {
  const out = arcs.filter((a) => a.u === n), inn = arcs.filter((a) => a.v === n);
  L.push(' c_' + g.k + '_' + n + ':' + out.map((a) => T(1, pv(g, a))).join('') + inn.map((a) => T(-1, pv(g, a))).join('') + ' = ' + (n === g.o ? 1 : n === g.d ? -1 : 0));
}
for (const a of arcs) L.push(' k_' + a.e + '_' + a.s + ':' + legs.map((g) => T(g.f, pv(g, a))).join('') + T(-CAP, xv(aretes[a.e])) + T(-1, ov(a)) + ' <= 0');
for (const g of legs) for (const a of arcs) L.push(' l_' + g.k + '_' + a.e + '_' + a.s + ': 1 ' + pv(g, a) + ' - 1 ' + xv(aretes[a.e]) + ' <= 0');
L.push('Bounds', ...aretes.map((e) => ' 0 <= ' + xv(e) + ' <= 1'), 'General', ...aretes.map((e) => ' ' + xv(e)), 'End');
fs.writeFileSync(S + 'reseau-voie.lp', L.join('\n'));
const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'reseau-voie.lp', S + 'reseau-voie-sol.json', String(TEMPS), '0.005'], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }
const sol = JSON.parse(fs.readFileSync(S + 'reseau-voie-sol.json', 'utf8').replace(/-?Infinity/g, 'null')); const val = (v) => sol.columns[v] || 0;
if (!Object.keys(sol.columns || {}).length) { console.error('reseau-voie : pas de solution (' + sol.status + ')'); process.exit(1); }
const faits = aretes.filter((e) => val(xv(e)) > 0.5);
const charge = (a) => legs.reduce((s, g) => s + g.f * val(pv(g, a)), 0);
const totKm = faits.reduce((s, e) => s + e.km, 0);
const trainKm = legs.reduce((s, g) => s + g.f * arcs.reduce((t, a) => t + a.km * val(pv(g, a)), 0), 0);
const direct = legs.reduce((s, g) => s + g.f * km(g.o, g.d), 0);
console.log('statut', sol.status, '|', actifs.length, 'poles de gare,', aretes.length, 'troncons candidats ->', faits.length, 'construits,', totKm.toFixed(1), 'km de double voie | trains-km/min', trainKm.toFixed(1), '(a vol d oiseau', direct.toFixed(1) + ')');
const satures = faits.filter((e) => Math.max(charge(arcs[2 * e.e]), charge(arcs[2 * e.e + 1])) > CAP + 0.01);
console.log('capacite', CAP, 'trains/min par sens :', satures.length ? satures.length + ' troncon(s) au-dela, ' + satures.reduce((s, e) => s + e.km, 0).toFixed(1) + ' km, charge max ' + Math.max(...satures.map((e) => Math.max(charge(arcs[2 * e.e]), charge(arcs[2 * e.e + 1])))).toFixed(2) + ' trains/min' : 'aucun troncon au-dela');
for (const e of faits.sort((p, q) => Math.max(charge(arcs[2 * q.e]), charge(arcs[2 * q.e + 1])) - Math.max(charge(arcs[2 * p.e]), charge(arcs[2 * p.e + 1])))) console.log('  ', card(H[e.a].x, H[e.a].y).padEnd(11), '=', card(H[e.b].x, H[e.b].y).padEnd(11), e.km.toFixed(1).padStart(4), 'km | trains/min', charge(arcs[2 * e.e]).toFixed(2), '/', charge(arcs[2 * e.e + 1]).toFixed(2));
// itineraire de chaque tournee : suite de poles parcourus (arc de plus grande part a chaque pas)
const routes = dd.lignes.map((l, n) => { const pts = [l.cyc[0]]; for (const g of legs.filter((x) => x.ligne === n)) { let u = g.o, garde = 0; while (u !== g.d && garde++ < 50) { const a = arcs.filter((x) => x.u === u).sort((p, q) => val(pv(g, q)) - val(pv(g, p)))[0]; u = a.v; pts.push(u); } } return pts; });
fs.writeFileSync(S + 'reseau-voie-' + R + '.json', JSON.stringify({ hubs: H, aretes: faits.map((e) => ({ a: e.a, b: e.b, km: e.km, charge: [charge(arcs[2 * e.e]), charge(arcs[2 * e.e + 1])] })), routes, km: totKm, cap: CAP }));
