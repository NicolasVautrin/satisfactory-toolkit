// Emprise et acces des sites du plan pas encore implantes (utilisateur, 29/11/2026 : « quand les lignes passent sur des
// troncs proches de gros sites non modelises, il faut modeliser les sites pour correctement placer le tronc/couloir » ;
// choix « emprise + acces » : la zone qu'occupera le site et ses points d'entree / de sortie de lignes, l'implantation
// detaillee venant a la construction du site).
//  - emprise : surface ~230 m2 par machine (densite de N108 : 930 machines sur ~450 x 500 m, de S90 : 142 machines sur
//    ~31 000 m2, bandes et piles comprises), carre centre au point du plan ; table emprise de la base (source estimee, ou
//    hologramme quand l'utilisateur l'a deplace et que `lire` l'a relu) ;
//  - acces : un par noeud voisin dont viennent ou vers lequel partent les lignes du plan du site (chemins), au bord de
//    l'emprise du cote de ce voisin, avec ses lignes ;
//  - sol : relief sous l'emprise (base geo, maille de 20 m ; mer sous -17 m) et pieces deja posees dedans ;
//  - hologramme « emprise-<site> » : dalle de l'emprise (du sol a +60 m) et une colonne de 4 m par acces.
// Usage : node emprise.js estimer <site...> [--pose] | lire <site> | liste      (TRACER_AGENT=geo pour le relief)
'use strict';
const path = require('path');
const U = require('./usine-db.js');
const db = U.open();
const argv = process.argv.slice(2), cmd = argv[0], sites = argv.slice(1).filter((a) => !a.startsWith('--'));
const lis = (n) => String(n).replace(/^([NS]\d+)([OE]\d+)/, '$1 $2');
const M2_PAR_MACHINE = 230;

function noeud(q) {
  const k = String(q).replace(/\s+/g, '').toUpperCase();
  const n = db.prepare('select * from carte_noeud where upper(nom) = ? or upper(id) = ?').get(k, k);
  if (!n) throw new Error('noeud ' + q + ' absent du plan (plan.js charger ?)');
  return n;
}
// acces : noeud voisin sur le chemin de chaque ligne qui touche le site -> lignes, sens
function acces(n) {
  const L = db.prepare('select distinct l.* from carte_ligne l join carte_etape e on e.ligne = l.cle where e.noeud = ?').all(n.id);
  const et = db.prepare('select noeud from carte_etape where ligne = ? order by rang');
  const A = new Map();
  for (const l of L) {
    const ch = et.all(l.cle).map((r) => r.noeud), i = ch.indexOf(n.id);
    for (const [j, sens] of [[i - 1, 'entre'], [i + 1, 'sort']]) {
      if (j < 0 || j >= ch.length) continue;
      const v = ch[j];
      if (!A.has(v)) A.set(v, { voisin: v, lignes: [] });
      A.get(v).lignes.push((sens === 'entre' ? '<- ' : '-> ') + l.objet + ' ' + Math.round(l.debit));
    }
  }
  return [...A.values()];
}
// point du bord d'un carre (demi-cote h, cap 0) dans la direction d
function bord(c, h, d) {
  const k = h / Math.max(Math.abs(d.x), Math.abs(d.y));
  return { x: Math.round(c.x + d.x * k), y: Math.round(c.y + d.y * k) };
}
// sol : relief de TOUS les points (v1 comptait en mer tout sol sous -17 m : la cuvette seche de S257 O72, a -38 m, sortait
// « mer 99 % », 29/11/2026) ; eau : emplacements d'extracteur juges en jeu dans l'emprise (table eau_emplacement, releve du
// 21/11), seule preuve d'un plan d'eau
async function sol(c, h) {
  const geo = require('./geo-agent.js'), pts = [];
  for (let u = -h; u <= h + 1; u += 2000) for (let v = -h; v <= h + 1; v += 2000) pts.push({ x: c.x + u, y: c.y + v });
  const z = (await geo.call('reliefPoints', pts, 90000, -60000)).z.map((v) => (v == null ? null : v / 100));
  const s = z.filter((v) => v != null).sort((a, b) => a - b);
  const q = (f) => (s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(f * s.length))]) : null);
  const eau = db.prepare('select count(*) n, sum(ok) ok, min(niveau) n0, max(niveau) n1 from eau_emplacement where x between ? and ? and y between ? and ?').get(c.x - h, c.x + h, c.y - h, c.y + h);
  return { points: z.length, sansSol: z.length - s.length, min: q(0), q10: q(0.1), med: q(0.5), q90: q(0.9), max: s.length ? Math.round(s[s.length - 1]) : null,
    extracteurs: eau.ok || 0, niveauEau: eau.ok ? Math.round(eau.n0 / 100) + (eau.n1 !== eau.n0 ? '..' + Math.round(eau.n1 / 100) : '') : null };
}
async function estimer(q, pose) {
  const n = noeud(q);
  if (n.genre !== 'site') throw new Error(lis(n.nom) + ' : pas un site du plan');
  const h = Math.max(5000, Math.round((Math.sqrt((n.machines || 0) * M2_PAR_MACHINE) * 100) / 2));
  const c = { x: n.x, y: n.y };
  const S = await sol(c, h);
  const pieces = db.prepare("select count(*) k from piece where retire_t is null and classe not like '%PowerLine%' and x between ? and ? and y between ? and ?").get(c.x - h, c.x + h, c.y - h, c.y + h).k;
  const A = acces(n).map((a) => { const v = db.prepare('select * from carte_noeud where id = ?').get(a.voisin), d = { x: v.x - c.x, y: v.y - c.y }, L = Math.hypot(d.x, d.y) || 1; return Object.assign(a, { nom: v.nom, at: bord(c, h, { x: d.x / L, y: d.y / L }) }); });
  db.prepare('insert into emprise(noeud, x, y, demi_u, demi_v, cap, sol, acces, source, t) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict(noeud) do update set x = excluded.x, y = excluded.y, demi_u = excluded.demi_u, demi_v = excluded.demi_v, cap = excluded.cap, sol = excluded.sol, acces = excluded.acces, source = excluded.source, t = excluded.t')
    .run(n.id, c.x, c.y, h, h, 0, JSON.stringify(Object.assign(S, { pieces })), JSON.stringify(A), 'estimee', Date.now());
  console.log(lis(n.nom), '(' + n.id + ')', n.modules, 'modules,', n.machines, 'machines -> emprise', Math.round((2 * h) / 100), 'x', Math.round((2 * h) / 100), 'm | sol', S.min + '..' + S.max, 'm (10 % sous', S.q10 + ', median', S.med + ', 90 % sous', S.q90 + ')',
    S.sansSol ? '| ' + S.sansSol + ' points sans sol' : '', '| eau :', S.extracteurs ? S.extracteurs + ' emplacements d\'extracteur (niveau ' + S.niveauEau + ' m)' : 'aucune', '| pieces deja dedans :', pieces);
  for (const a of A) console.log('   acces vers', lis(a.nom).padEnd(11), '(' + Math.round(a.at.x / 100) + ' ; ' + Math.round(a.at.y / 100) + ')', a.lignes.join(', '));
  if (pose) {
    const { call } = require('./client');
    const zb = (S.med == null ? 0 : S.med), FRAME = { x: c.x, y: c.y, z: 0, axis: 0 };
    const blocs = [{ u: 0, v: 0, z: zb + 30, lu: h / 100, lv: h / 100, lz: 30, yaw: 0 }];
    for (const a of A) blocs.push({ u: (a.at.x - c.x) / 100, v: (a.at.y - c.y) / 100, z: zb + 40, lu: 2, lv: 2, lz: 40, yaw: 0 });
    const r = await call('ghost', blocs, { name: 'emprise-' + n.nom, center: [0, 0], frame: FRAME });
    console.log('   hologramme emprise-' + n.nom + ' :', r.blocks, 'blocs');
  }
}
async function lire(q) {
  const n = noeud(q), { call } = require('./client');
  const g = await call('ghostGet', 'emprise-' + n.nom);
  console.log(JSON.stringify(g).slice(0, 600));
}
(async () => {
  if (cmd === 'estimer') { for (const s of sites) await estimer(s, argv.includes('--pose')); }
  else if (cmd === 'lire') await lire(sites[0]);
  else if (cmd === 'liste') for (const e of db.prepare('select e.*, n.nom from emprise e join carte_noeud n on n.id = e.noeud').all()) console.log(lis(e.nom).padEnd(12), Math.round((2 * e.demi_u) / 100) + ' x ' + Math.round((2 * e.demi_v) / 100) + ' m', e.source, e.sol);
  else { console.log('usage : node emprise.js estimer <site...> [--pose] | lire <site> | liste'); process.exitCode = 2; }
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
