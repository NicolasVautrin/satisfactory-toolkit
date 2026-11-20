// Minerai de fer libre non consomme par la passe 1 : reconstruit les gisements libres comme passe1.js (sites de
// carte-sites.json moins ce que prennent les modules carburant / nucleaire, gisements rendus, fer de l'acier compacte),
// puis retire ce que minerai.json envoie aux poles. Usage : node fer-reste.js [Iron|Copper|Stone|...]
const fs = require('fs');
const S = __dirname + '/';
const RES = process.argv[2] || 'Iron';
const RMAX = 700 * 100;
const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const CARB = JSON.parse(fs.readFileSync(S + 'passe-carburant.json', 'utf8'));
const PRIS_MOD = CARB.pris || [];
const prisDe = (n) => PRIS_MOD.filter((p) => p.res === n.res && Math.hypot(p.x - n.x, p.y - n.y) < 100).reduce((s, p) => s + p.q, 0);
const { sites } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const noeuds = [];
for (const s of sites) {
  let g = null;
  for (const n of s.noeuds) if (n.res === RES) { g = g || { debit: 0, x: 0, y: 0, k: 0, purs: [] }; g.debit += Math.max(0, (RATE[n.purity] || 0) - prisDe(n)); g.x += n.x; g.y += n.y; g.k++; g.purs.push(n.purity); }
  if (g) noeuds.push({ debit: g.debit, x: g.x / g.k, y: g.y / g.k, gis: g.k, purs: g.purs, src: 'site' });
}
for (const e of JSON.parse(fs.readFileSync(S + 'liberes-modules.json', 'utf8'))) { if (e.res !== RES) continue; const q = Math.max(0, e.q - prisDe(e)); if (q > 0) noeuds.push({ debit: q, x: e.x, y: e.y, gis: 1, src: 'rendu' }); }
if (RES === 'Iron') {
  const aval = require(S + 'aval-extracteurs.json');
  const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
  const tous = find(require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json').options.find((t) => t.tabId === 'resource_nodes'));
  for (const o of aval) {
    if (!/OreIron/.test(o.ressource || '') || !Object.keys(o.feuilles).some((k) => /IngotSteel/.test(k))) continue;
    const n = tous.find((m) => String(m.pathName).split('.').pop() === String(o.gisement).split('.').pop()); if (!n) continue;
    noeuds.push({ debit: RATE[n.purity] || 0, x: n.x, y: n.y, gis: 1, src: 'acier' });
  }
}
const poles = []; for (const s of [...sites].sort((a, b) => Object.values(b.tot).reduce((x, y) => x + y, 0) - Object.values(a.tot).reduce((x, y) => x + y, 0))) if (!poles.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 40000)) poles.push({ x: s.x, y: s.y });
const m = JSON.parse(fs.readFileSync(S + 'minerai.json', 'utf8')).filter((a) => a.res === RES);
const p1 = JSON.parse(fs.readFileSync(S + 'passe1.json', 'utf8'));
const ouverts = p1.map((o) => ({ x: o.x, y: o.y }));
for (const n of noeuds) {
  n.pris = m.filter((a) => Math.hypot(a.de.x - n.x, a.de.y - n.y) < 1).reduce((s, a) => s + a.q, 0);
  n.reste = Math.max(0, n.debit - n.pris);
  n.atteignable = poles.some((h) => Math.hypot(n.x - h.x, n.y - h.y) <= RMAX);
  const d = ouverts.map((h) => Math.hypot(n.x - h.x, n.y - h.y) / 100);
  n.dPole = Math.round(Math.min(...d));
}
const libre = noeuds.reduce((s, n) => s + n.debit, 0), pris = noeuds.reduce((s, n) => s + n.pris, 0);
console.log(RES, ': libre', libre, '| pris par la passe 1', pris, '| reste', Math.round(libre - pris), '| minerai.json total', m.reduce((s, a) => s + a.q, 0));
const restes = noeuds.filter((n) => n.reste > 0.5).sort((a, b) => b.reste - a.reste);
for (const n of restes) console.log(card(n.x, n.y).padEnd(11), String(Math.round(n.reste)).padStart(6), '/min sur', String(n.debit).padStart(5), '|', n.gis, 'gisement(s)', (n.purs || []).join(' '), '|', n.src, '| pole ouvert le plus proche', n.dPole, 'm', n.atteignable ? '' : '| hors de portee (> 700 m de tout pole candidat)');
