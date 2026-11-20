// Reseau ferre du plan (utilisateur, 18/11/2026 : « est-ce qu'il y a moyen de rationaliser le reseau ferre ») :
// liaisons des passes (2, 3, 4, aluminium + charbon compacte de la passe 1), regroupees par sites (bouts a moins de
// 500 m), par couple de sites (gares de 4 quais), et routees sur un arbre couvrant minimal des sites (tronc commun)
// au lieu de lignes directes : longueur de voie, detour, charge par troncon.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const km = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100000;
const liens = [];
for (const [f, passe] of [['passe2.json', 2], ['passe3.json', 3], ['passe4.json', 4], ['passe-alu.json', 'A']]) for (const t of J(f).trains) liens.push({ ...t, passe });
const aco = J('passe1.json').filter((e) => e.produit === 'acier compacte');
for (const e of aco) liens.push({ item: 'charbon compacte', de: { x: 64000, y: -282800 }, vers: { x: e.x, y: e.y }, q: Math.round(e.prod / 4), quais: 1, passe: 1 });
// sites : bouts regroupes a moins de 500 m
const sites = []; const site = (p) => { let s = sites.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 50000); if (!s) { s = { i: sites.length, x: p.x, y: p.y, envoie: 0, recoit: 0, items: new Set() }; sites.push(s); } return s; };
// bouts d'une liaison par train : poles de gare (poles-gare.json) quand ils existent
const HUB = fs.existsSync(S + 'poles-gare.json') ? (p) => require(S + 'gares.js').hubDe(S, p) : (p) => p;
for (const l of liens) { l.a = site(HUB(l.de)); l.b = site(HUB(l.vers)); l.a.envoie += l.quais; l.b.recoit += l.quais; l.a.items.add(l.item); l.b.items.add(l.item); }
const direct = liens.reduce((s, l) => s + km(l.a, l.b), 0);
console.log('liaisons', liens.length, '| quais', liens.reduce((s, l) => s + l.quais, 0) * 2, '(chargement + dechargement) | sites', sites.length, '| voie si chaque liaison a sa ligne :', Math.round(direct), 'km (aller simple)');
// couples de sites (sens compris) : une paire de gares de 4 quais par tranche de 4 quais
const couples = new Map(); for (const l of liens) { const k = l.a.i + '>' + l.b.i; const c = couples.get(k) || { a: l.a, b: l.b, quais: 0, items: [] }; c.quais += l.quais; c.items.push(l.item + ' ' + l.q); couples.set(k, c); }
const paires = [...couples.values()].reduce((s, c) => s + Math.ceil(c.quais / 4), 0);
console.log('couples de sites', couples.size, '-> paires de gares (4 quais)', paires, 'au lieu de', liens.length, '| gares', 2 * paires, 'au lieu de', 2 * liens.length);
// arbre couvrant minimal des sites (Prim)
const n = sites.length, dans = new Array(n).fill(false), cout = new Array(n).fill(Infinity), pere = new Array(n).fill(-1); cout[0] = 0;
const adj = sites.map(() => []);
for (let k = 0; k < n; k++) { let u = -1; for (let v = 0; v < n; v++) if (!dans[v] && (u < 0 || cout[v] < cout[u])) u = v; dans[u] = true; if (pere[u] >= 0) { adj[u].push(pere[u]); adj[pere[u]].push(u); } for (let v = 0; v < n; v++) if (!dans[v]) { const d = km(sites[u], sites[v]); if (d < cout[v]) { cout[v] = d; pere[v] = u; } } }
const arbre = sites.reduce((s, x, v) => s + (pere[v] >= 0 ? km(x, sites[pere[v]]) : 0), 0);
// routage de chaque liaison sur l'arbre : longueur parcourue, charge (quais) par troncon
const chemin = (a, b) => { const p = new Array(n).fill(-2); p[a] = -1; const f = [a]; while (f.length) { const u = f.shift(); if (u === b) break; for (const v of adj[u]) if (p[v] === -2) { p[v] = u; f.push(v); } } const out = []; for (let v = b; p[v] !== -1; v = p[v]) out.push([p[v], v]); return out; };
const charge = new Map(); let parcouru = 0;
for (const l of liens) for (const [u, v] of chemin(l.a.i, l.b.i)) { const k = Math.min(u, v) + '-' + Math.max(u, v); charge.set(k, (charge.get(k) || 0) + l.quais); parcouru += km(sites[u], sites[v]); }
console.log('tronc commun (arbre couvrant des', n, 'sites) :', Math.round(arbre), 'km de voie | trajets', Math.round(parcouru), 'km au lieu de', Math.round(direct), '(detour', Math.round(100 * (parcouru / direct - 1)) + ' %)');
const tr = [...charge].map(([k, q]) => { const [u, v] = k.split('-').map(Number); return { u, v, q, d: km(sites[u], sites[v]) }; }).sort((a, b) => b.q - a.q);
// trains par minute : un wagon par quai de la liaison, 32 piles par wagon (piles lues en jeu, piles.json)
const PILES = J('piles.json');
// HARDCODE (estimation) : pile du charbon compacte absente de piles.json (lue avant qu'il voyage) -> 100 supposee, a relire
// en jeu par stackSize(['Desc_CompactedCoal_C'])
const DESC = { 'lingots de caterium': 'Desc_GoldIngot_C', 'poutres moulees': 'Desc_SteelPlate_C', 'toles a la vapeur': 'Desc_CopperSheet_C', 'tuyaux en fer': 'Desc_SteelPipe_C', 'plaques de fer': 'Desc_IronPlate_C', 'silice bon marche': 'Desc_Silica_C', caoutchouc: 'Desc_Rubber_C', 'cristaux de quartz': 'Desc_QuartzCrystal_C', 'cartes de circuits': 'Desc_CircuitBoard_C', 'plaques renforcees': 'Desc_IronPlateReinforced_C', rotors: 'Desc_Rotor_C', 'limiteurs IA': 'Desc_CircuitBoardHighSpeed_C', 'barres EM': 'Desc_ElectromagneticControlRod_C', oscillateurs: 'Desc_CrystalOscillator_C', coke: 'Desc_PetroleumCoke_C', 'lingots de cuivre': 'Desc_CopperIngot_C', dissipateurs: 'Desc_AluminumPlateReinforced_C', 'charbon compacte': 'Desc_CompactedCoal_C' };
const pile1 = (item) => PILES[DESC[item.replace(/ \(nucleaire\)$/, '')]] || 100;
// quai mixte « quai mixte (coke 1443 + lingots de cuivre 1453) » : objets par wagon = 32 cases au prorata des debits,
// soit une pile equivalente = somme q / somme (q / pile)
const pile = (item) => {
  const m = /^quai mixte \((.*)\)$/.exec(item); if (!m) return pile1(item);
  const parts = m[1].split(' + ').map((s) => { const k = s.lastIndexOf(' '); return { item: s.slice(0, k), q: Number(s.slice(k + 1)) }; }).filter((p) => p.q > 0);
  return parts.length ? parts.reduce((a, p) => a + p.q, 0) / parts.reduce((a, p) => a + p.q / pile1(p.item), 0) : 100;
};
for (const l of liens) l.tpm = l.q / (l.quais * 32 * pile(l.item));
const sens = new Map(); // troncon oriente u>v : trains/min (aller charge ; le retour a vide passe dans l'autre sens)
for (const l of liens) for (const [u, v] of chemin(l.a.i, l.b.i)) { sens.set(u + '>' + v, (sens.get(u + '>' + v) || 0) + l.tpm); sens.set(v + '>' + u, (sens.get(v + '>' + u) || 0) + l.tpm); }
for (const t of tr) t.tpm = Math.max(sens.get(t.u + '>' + t.v) || 0, sens.get(t.v + '>' + t.u) || 0);
console.log('trains en tout :', liens.reduce((s, l) => s + l.tpm, 0).toFixed(1), 'departs charges par minute');
console.log('troncons les plus charges (quais servis ; trains/min dans le sens le plus charge, retours a vide compris) :');
for (const t of [...tr].sort((a, b) => b.tpm - a.tpm).slice(0, 10)) console.log('  ', card(sites[t.u].x, sites[t.u].y).padEnd(11), '-', card(sites[t.v].x, sites[t.v].y).padEnd(11), t.d.toFixed(1).padStart(5), 'km |', String(t.q).padStart(3), 'quais |', t.tpm.toFixed(2), 'trains/min');
// paires de gares du registre (gares.js) : un train par paire dessert tous ses quais ; sa frequence est celle du quai le
// plus demande (les autres quais attendent avec leur tampon)
if (fs.existsSync(S + 'gares-plan.json')) {
  const { paires } = J('gares-plan.json');
  for (const p of paires) { p.sa = site(p.a); p.sb = site(p.b); p.tpm = Math.max(...p.items.map((x) => x.q / (x.quais * 32 * pile(x.item)))); }
  const gares = paires.reduce((s, p) => s + p.gares, 0), quais = paires.reduce((s, p) => s + p.quais, 0);
  const multi = paires.filter((p) => new Set(p.items.map((x) => x.item)).size > 1).length;
  console.log('== registre des paires de gares :', paires.length, 'paires,', 2 * gares, 'gares,', quais, 'quais pris sur', 4 * gares, '|', multi, 'paires a plusieurs objets | trains :', paires.reduce((s, p) => s + p.tpm, 0).toFixed(1), 'departs charges par minute');
  const sens2 = new Map();
  const horsArbre = paires.filter((p) => p.sa.i >= n || p.sb.i >= n).length; if (horsArbre) console.log('   ATTENTION :', horsArbre, 'paire(s) du registre sans site dans les liaisons des passes');
  for (const p of paires) if (p.sa.i !== p.sb.i && p.sa.i < n && p.sb.i < n) for (const [u, v] of chemin(p.sa.i, p.sb.i)) { sens2.set(u + '>' + v, (sens2.get(u + '>' + v) || 0) + p.tpm); sens2.set(v + '>' + u, (sens2.get(v + '>' + u) || 0) + p.tpm); }
  const t2 = [...new Set([...sens2.keys()].map((k) => k.split('>').map(Number).sort((a, b) => a - b).join('-')))].map((k) => { const [u, v] = k.split('-').map(Number); return { u, v, tpm: Math.max(sens2.get(u + '>' + v) || 0, sens2.get(v + '>' + u) || 0), d: km(sites[u], sites[v]) }; }).sort((a, b) => b.tpm - a.tpm);
  console.log('   troncons les plus charges (trains/min dans le sens le plus charge) :', t2.slice(0, 6).map((t) => card(sites[t.u].x, sites[t.u].y) + ' - ' + card(sites[t.v].x, sites[t.v].y) + ' ' + t.tpm.toFixed(2)).join(' | '));
  console.log('   paires a plusieurs objets :');
  for (const p of paires.filter((p) => p.items.length > 1).sort((a, b) => b.quais - a.quais)) console.log('     ', card(p.a.x, p.a.y).padEnd(11), '->', card(p.b.x, p.b.y).padEnd(11), p.gares + ' paire(s), ' + p.quais + ' quais :', p.items.map((x) => x.item + ' ' + x.q + (x.quais > 1 ? ' (' + x.quais + ' q)' : '')).join(', '), '|', p.tpm.toFixed(2), 'trains/min');
}
console.log('sites (quais envoyes / recus) :');
for (const s of [...sites].sort((a, b) => b.envoie + b.recoit - a.envoie - a.recoit)) console.log('  ', card(s.x, s.y).padEnd(11), String(s.envoie).padStart(3), '/', String(s.recoit).padEnd(3), [...s.items].slice(0, 6).join(', '));
fs.writeFileSync(S + 'reseau-plan.json', JSON.stringify({ sites: sites.map((s) => ({ x: s.x, y: s.y, envoie: s.envoie, recoit: s.recoit, items: [...s.items] })), arbre: sites.map((s, v) => (pere[v] >= 0 ? [v, pere[v]] : null)).filter(Boolean), charge: tr, liens: liens.map((l) => ({ item: l.item, a: l.a.i, b: l.b.i, q: l.q, quais: l.quais, passe: l.passe })) }));
