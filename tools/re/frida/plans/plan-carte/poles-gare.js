// Poles de gare du plan (utilisateur, 18/11/2026 : « les gares ne sont pas forcement la ou on produit, les ressources
// peuvent y etre amenees en belt ») : sites du plan (poles de la passe 1, petrochimie, aluminium, carburant, nucleaire)
// regroupes autour de poles de gare ; chaque site est a moins de R de son pole de gare et y envoie ses produits par
// convoyeur. Choix des poles de gare : couverture par programme lineaire en nombres entiers (HiGHS natif), parmi les
// sites eux-memes, cout fixe par pole de gare + convoyeur (distance) ; carburant et nucleaire sont des gares imposees.
//   node poles-gare.js [--R 1200] [--hub 3000000] [--belt 1000] [--essai]   (--essai : nombre de poles pour plusieurs R)
'use strict';
const fs = require('fs');
const { spawnSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const HUB = arg('hub', 3000000), BELT = arg('belt', 1000);
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const CARBURANT = { x: 64000, y: -282800, fixe: 'carburant' }, NUKE = { x: -142200, y: -211500, fixe: 'nucleaire' };
// sites candidats : bouts possibles d'une liaison dans les passes
const sites = [];
const ajoute = (p, k) => { if (sites.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 50000)) return; sites.push({ x: p.x, y: p.y, k, fixe: p.fixe || null }); };
// carburant : poles de passe-carburant.js (19/11/2026, 7,5 modules places par le solveur) et leurs sources expediees ;
// sans ce fichier, l'ancien complexe
const CARB = fs.existsSync(S + 'passe-carburant.json') ? J('passe-carburant.json') : null;
for (const c of CARB ? CARB.poles.map((p) => ({ x: p.x, y: p.y, fixe: 'carburant' })) : [CARBURANT]) ajoute(c, 'carburant');
// nucleaire : sites de passe-nuke.json (19/11/2026, 7 modules places par passe-modules.js), sinon le nucleaire actuel
const NKS = fs.existsSync(S + 'passe-nuke.json') ? J('passe-nuke.json').sites.map((s) => ({ x: s.x, y: s.y, fixe: 'nucleaire' })) : [NUKE];
for (const n of NKS) ajoute(n, 'nucleaire');
if (CARB) for (const e of CARB.expeditions || []) ajoute(e.de, 'appro carburant');
for (const e of J('passe1.json')) ajoute(e, 'passe 1');
for (const e of J('passe-petrole.json')) ajoute(e, 'petrochimie');
// poles aluminium : meme regroupement que passe-alu.js (bauxite libre a moins de 400 m de proche en proche)
{
  const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
  const bx = J('carte-sites.json').sites.flatMap((s) => s.noeuds).filter((n) => n.res === 'Bauxite').map((n) => ({ x: n.x, y: n.y, q: RATE[n.purity] || 0 }));
  const vu = new Set();
  for (const p of bx) { if (vu.has(p)) continue; const g = [p]; vu.add(p); for (let i = 0; i < g.length; i++) for (const q of bx) if (!vu.has(q) && Math.hypot(q.x - g[i].x, q.y - g[i].y) < 40000) { vu.add(q); g.push(q); } const q = g.reduce((a, b) => a + b.q, 0); ajoute({ x: g.reduce((a, b) => a + b.x * b.q, 0) / q, y: g.reduce((a, b) => a + b.y * b.q, 0) / q }, 'aluminium'); }
}
// haut du plan (passe 5, utilisateur 20/11/2026 : « tu veux pas recalculer les poles avant de relancer le solveur ? ») :
// sites de ses modules (poles de collecte compris) et ses flux, comme ceux des passes 2 a 4 ; --sans-haut : sans eux
const HAUT = process.argv.includes('--sans-haut') ? [] : [1, 2, 3, 4, 5, 6, 7].map((k) => 'passe5-' + k + '.json').filter((f) => fs.existsSync(S + f));
for (const f of HAUT) for (const e of J(f).modules) ajoute(e, 'haut');
// flux entre sites de la passe precedente (utilisateur, 19/11/2026 : « go pour les poles de gare ponderes par les flux ») :
// separer dans deux poles de gare deux sites qui s'echangent F objets/min coute SPLIT_FIX + SPLIT_VAR x F (une paire de gares
// et ses quais) ; flux lus dans passe-modules.json (expeditions), passes 2 a 4 et alu (convoyeurs entre sites ; trains entre poles
// de gare repartis sur les sites de depart et d'arrivee de l'objet). --sans-flux : ancien calcul
const SPLIT_FIX = arg('split', 1000000), SPLIT_VAR = arg('splitq', 300);
const paires = new Map();
if (!process.argv.includes('--sans-flux')) {
  const site = (p) => { let b = -1, bd = 50000; sites.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; b = i; } }); return b; };
  const ajouteFlux = (a, b, q) => { const i = site(a), k = site(b); if (i < 0 || k < 0 || i === k || !(q > 0)) return; const key = Math.min(i, k) + '|' + Math.max(i, k); paires.set(key, (paires.get(key) || 0) + q); };
  if (fs.existsSync(S + 'passe-modules.json')) for (const e of J('passe-modules.json').expeditions || []) ajouteFlux(e.de, e.vers, e.q);
  for (const f of ['passe2.json', 'passe3.json', 'passe4.json', 'passe-alu.json', ...HAUT]) {
    if (!fs.existsSync(S + f)) continue; const d = J(f);
    for (const c of d.convoyeurs || []) ajouteFlux(c.de, c.vers, c.q);
    const acc = d.acces || [];
    for (const t of d.trains || []) {
      const item = String(t.item).replace(/ \(nucleaire\)$/, '');
      const dep = acc.filter((a) => a.sens === 'depart' && a.item.replace(/ \(nucleaire\)$/, '') === item && Math.hypot(a.pole.x - t.de.x, a.pole.y - t.de.y) < 50000);
      const arr = acc.filter((a) => a.sens === 'arrivee' && a.item.replace(/ \(nucleaire\)$/, '') === item && Math.hypot(a.pole.x - t.vers.x, a.pole.y - t.vers.y) < 50000);
      const qd = dep.reduce((x, a) => x + a.q, 0), qa = arr.reduce((x, a) => x + a.q, 0);
      if (dep.length && arr.length) for (const a of dep) for (const b of arr) ajouteFlux(a.site, b.site, t.q * (a.q / qd) * (b.q / qa));
      else ajouteFlux(t.de, t.vers, t.q);
    }
  }
  for (const [k, q] of [...paires]) if (q < 50) paires.delete(k);
  console.log('flux entre sites (passe precedente) :', paires.size, 'paires, total', Math.round([...paires.values()].reduce((a, b) => a + b, 0)), 'objets/min', HAUT.length ? '(haut du plan compris : ' + HAUT.length + ' niveaux)' : '');
}
const resoudre = (R) => {
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const T = (k, v) => (k >= 0 ? ' + ' : ' - ') + Math.abs(+k.toFixed(6)) + ' ' + v;
  const arcs = []; sites.forEach((s, i) => sites.forEach((h, j) => { if (d(s, h) <= R * 100) arcs.push({ i, j, m: d(s, h) / 100 }); }));
  const L = ['Minimize', ' obj:' + sites.map((h, j) => T(HUB, 'h_' + j)).join('') + arcs.map((a) => T(BELT * a.m, 'a_' + a.i + '_' + a.j)).join(''), 'Subject To'];
  sites.forEach((s, i) => L.push(' un_' + i + ':' + arcs.filter((a) => a.i === i).map((a) => T(1, 'a_' + a.i + '_' + a.j)).join('') + ' = 1'));
  for (const a of arcs) L.push(' ou_' + a.i + '_' + a.j + ': 1 a_' + a.i + '_' + a.j + ' - 1 h_' + a.j + ' <= 0');
  // gares imposees : carburant et nucleaire sont des poles de gare, et chacun reste le sien
  // carburant et nucleaire n'imposent plus leur propre pole de gare quand ils sont places par passe-modules.js (19/11/2026 :
  // plusieurs sites, a regrouper entre eux et avec leurs sources) ; --fixes pour l'ancien comportement
  if (process.argv.includes('--fixes') || !fs.existsSync(S + 'passe-nuke.json')) sites.forEach((s, i) => { if (s.fixe) L.push(' fx_' + i + ': 1 a_' + i + '_' + i + ' = 1'); });
  // separation des sites qui echangent : y >= a_ij - a_kj pour chaque pole de gare j possible de l'un ou de l'autre
  const ex = new Set(arcs.map((a) => a.i + '_' + a.j)); const av = (i, j) => (ex.has(i + '_' + j) ? 'a_' + i + '_' + j : null);
  const yv = [];
  for (const [key, q] of paires) {
    const [i, k] = key.split('|').map(Number); const y = 'y_' + i + '_' + k; yv.push(y);
    L[1] += T(SPLIT_FIX + SPLIT_VAR * q, y);
    const js = new Set(arcs.filter((a) => a.i === i || a.i === k).map((a) => a.j));
    for (const j of js) { const ai = av(i, j), ak = av(k, j); if (ai) L.push(' sp_' + i + '_' + k + '_' + j + ': 1 ' + ai + (ak ? ' - 1 ' + ak : '') + ' - 1 ' + y + ' <= 0'); if (ak) L.push(' sq_' + i + '_' + k + '_' + j + ': 1 ' + ak + (ai ? ' - 1 ' + ai : '') + ' - 1 ' + y + ' <= 0'); }
  }
  L.push('Bounds', ...yv.map((y) => ' 0 <= ' + y + ' <= 1'), ...sites.map((h, j) => ' 0 <= h_' + j + ' <= 1'), ...arcs.map((a) => ' 0 <= a_' + a.i + '_' + a.j + ' <= 1'), 'General', ...sites.map((h, j) => ' h_' + j), ...arcs.map((a) => ' a_' + a.i + '_' + a.j), 'End');
  fs.writeFileSync(S + 'poles-gare.lp', L.join('\n'));
  const run = spawnSync('python', ['-I', S + 'resoudre_lp.py', S + 'poles-gare.lp', S + 'poles-gare-sol.json', '60', '0.001'], { encoding: 'utf8' });
  if (run.status !== 0) throw new Error(run.stderr);
  const sol = J('poles-gare-sol.json'); const val = (v) => sol.columns[v] || 0;
  const hubs = sites.map((h, j) => ({ ...h, j, membres: arcs.filter((a) => a.j === j && val('a_' + a.i + '_' + a.j) > 0.5).map((a) => ({ x: sites[a.i].x, y: sites[a.i].y, k: sites[a.i].k, m: Math.round(a.m) })) })).filter((h) => val('h_' + h.j) > 0.5);
  return { R, hubs, convoyeur: hubs.reduce((s, h) => s + h.membres.reduce((t, m) => t + m.m, 0), 0) };
};
if (process.argv.includes('--essai')) {
  console.log('sites candidats :', sites.length);
  for (const R of [0, 600, 900, 1200, 1500, 2000]) { const r = resoudre(R); console.log('R', String(R).padStart(4), 'm ->', String(r.hubs.length).padStart(2), 'poles de gare | convoyeurs', (r.convoyeur / 1000).toFixed(1), 'km | sites par pole', r.hubs.map((h) => h.membres.length).sort((a, b) => b - a).join(' ')); }
} else {
  const r = resoudre(arg('R', 1200));
  { const i = process.argv.indexOf('--sortie'); fs.writeFileSync(S + (i < 0 ? 'poles-gare.json' : process.argv[i + 1]), JSON.stringify(r)); }
  console.log('R', r.R, 'm :', sites.length, 'sites ->', r.hubs.length, 'poles de gare | convoyeurs', (r.convoyeur / 1000).toFixed(1), 'km');
  for (const h of r.hubs) console.log('  ', card(h.x, h.y).padEnd(11), (h.fixe || h.k).padEnd(12), h.membres.length, 'site(s) :', h.membres.map((m) => card(m.x, m.y) + ' ' + m.k + (m.m ? ' a ' + m.m + ' m' : '')).join(', '));
}
