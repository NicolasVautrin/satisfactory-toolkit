// Inventaire de depart du haut du plan (passe 5) : poles et offres = reserves des passes 1 a 4 et des modules
// (ce que personne ne consomme encore, livraisons au nucleaire retirees) + ressources libres (appro-haut.json, rattachees
// au pole le plus proche a moins de 700 m, sinon a un pole de collecte par carre de 500 m). Besoins de chaque module du
// catalogue (haut-modules.js), remontes depuis les cibles du bilan (bilan-haut.json) : pieces de projet, part des
// recettes doubles (aluminium converti, moteurs turbo a pression). Sorties : reste5-0.json, besoins-haut.json.
//   node inventaire-haut.js   (avant : node appro-haut.js ; python bilan-haut.py ; PLAN_POLES=1 node passe4.js)
'use strict';
const fs = require('fs');
const S = __dirname + '/';
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const { MODULES, OBJETS } = require(S + 'haut-modules.js');
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const poles = [];
const poleDe = (e) => { let p = poles.find((q) => Math.hypot(q.x - e.x, q.y - e.y) < 100); if (!p) { p = { x: e.x, y: e.y, offre: {} }; poles.push(p); } return p; };
const ajoute = (e, i, q) => { if (!(q > 0.5)) return; const p = poleDe(e); p.offre[i] = (p.offre[i] || 0) + q; };
const retire = (e, i, q, quoi) => { const p = poles.filter((x) => (x.offre[i] || 0) > 0.5).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0]; if (!p || Math.hypot(p.x - e.x, p.y - e.y) > 100) { console.log('  ! retrait sans offre :', quoi, OBJETS[i][0], card(e.x, e.y), Math.round(q)); return; } p.offre[i] -= q; if (p.offre[i] < -1) console.log('  ! offre negative', OBJETS[i][0], card(p.x, p.y), Math.round(p.offre[i])); };
// --- reste4 (ordre des poles de la passe 4 : poles-passe4.json, exporte par PLAN_POLES=1 node passe4.js)
const P4 = J('poles-passe4.json'), R4 = J('reste4.json');
if (P4.length !== R4.length || P4.some((p, j) => p.x !== R4[j].x || p.y !== R4[j].y)) throw new Error('poles-passe4.json ne correspond pas a reste4.json : relancer PLAN_POLES=1 node passe4.js');
const GARDE = ['tuy', 'pla', 'pcb', 'pen', 'rot', 'sta', 'can', 'cao', 'rip'];
for (const p of R4) for (const [i, q] of Object.entries(p.offre)) { if (GARDE.includes(i)) ajoute(p, i, q); else if (i === 'cal') ajoute(p, 'Stone', q); } // mcu : pris par l'aluminium ; lca / cqz / lia : restes < 5
// produits de la passe 4, moins les livraisons au nucleaire (h_<objet>_<pole>_<site> de passe4-sol.json)
const N4 = { 'barres EM': 'em', oscillateurs: 'osc', 'cablage automatise': 'caw', 'cadres modulaires': 'cmo', 'plaquage intelligent': 'pin', moteurs: 'mot', ordinateurs: 'ord' };
for (const m of J('passe4.json').modules) ajoute(m, N4[m.produit], m.prod);
const sol4 = J('passe4-sol.json').columns;
for (const [c, v] of Object.entries(sol4)) { const m = /^h_(em|osc|rot)_(\d+)_(\d+)$/.exec(c); if (m && v > 1e-6) retire(P4[+m[2]], m[1], v, 'nucleaire (passe 4)'); }
// aluminium : alclad libre, dissipateurs moins ceux livres (trains et convoyeurs partent des poles de l'aluminium)
const A = J('passe-alu.json');
for (const g of A.poles) { ajoute(g, 'alc', g.alcladLibre); ajoute(g, 'ds', g.dissipateurs); }
for (const t of [...A.trains, ...(A.convoyeurs || [])]) if (/dissipateurs/.test(t.item)) retire(t.de, 'ds', t.q, 'nucleaire (aluminium)');
// petrochimie : plastique (le caoutchouc est deja dans reste4, le coke part a l'aluminium)
for (const g of J('passe-petrole.json')) ajoute(g, 'plas', g.plastique);
// passe 2 : poudre de cuivre, poutres moulees moins celles du nucleaire
const D2 = J('passe2.json');
for (const m of D2.modules) { if (m.produit === 'poudre de cuivre') ajoute(m, 'pou', m.prod); if (m.produit === 'poutres moulees') ajoute(m, 'pmo', m.prod); }
for (const t of [...D2.trains, ...(D2.convoyeurs || [])]) if (/poutres moulees \(nucleaire\)/.test(t.item)) retire(t.de, 'pmo', t.q, 'nucleaire (passe 2)');
// --- ressources libres : pole existant a moins de 700 m, sinon pole de collecte (carre de 500 m)
const RMAX = 70000, CARRE = 50000;
const existants = poles.slice();
const carres = new Map();
const rattache = []; // gisement libre -> site qui le recoit (carte : gisements consommes, 20/11/2026)
for (const a of J('appro-haut.json')) {
  let best = null, bd = Infinity; for (const p of existants) { const d = Math.hypot(p.x - a.x, p.y - a.y); if (d < bd) { bd = d; best = p; } }
  if (best && bd <= RMAX) { best.offre[a.res] = (best.offre[a.res] || 0) + a.q; rattache.push({ res: a.res, x: a.x, y: a.y, q: a.q, pole: { x: best.x, y: best.y } }); continue; }
  const k = Math.floor(a.x / CARRE) + ',' + Math.floor(a.y / CARRE);
  if (!carres.has(k)) carres.set(k, { pts: [] }); carres.get(k).pts.push(a);
}
for (const { pts } of carres.values()) { const x = pts.reduce((s, a) => s + a.x, 0) / pts.length, y = pts.reduce((s, a) => s + a.y, 0) / pts.length; const p = { x, y, offre: {}, collecte: true }; for (const a of pts) { p.offre[a.res] = (p.offre[a.res] || 0) + a.q; rattache.push({ res: a.res, x: a.x, y: a.y, q: a.q, pole: { x, y } }); } poles.push(p); }
fs.writeFileSync(S + 'appro-haut-poles.json', JSON.stringify(rattache));
for (const p of poles) for (const i of Object.keys(p.offre)) { if (p.offre[i] < 0.5) delete p.offre[i]; else p.offre[i] = Math.round(p.offre[i] * 1000) / 1000; }
const pp = poles.filter((p) => Object.keys(p.offre).length);
fs.writeFileSync(S + 'reste5-0.json', JSON.stringify(pp));
const offreTot = {}; for (const p of pp) for (const [i, q] of Object.entries(p.offre)) offreTot[i] = (offreTot[i] || 0) + q;
console.log('poles', pp.length, '(dont', pp.filter((p) => p.collecte).length, 'de collecte) | offres :', Object.entries(offreTot).map(([i, q]) => OBJETS[i][0] + ' ' + Math.round(q)).join(', '));
// --- besoins des modules : cibles du bilan, remontees niveau par niveau (du plus haut au plus bas)
const B = J('bilan-haut.json');
const deb = (nomRecette) => (B.recettes.find((r) => r.nom === nomRecette) || { debit: 0 }).debit;
const besoin = {}; besoin.qua = B.final['Ballistic Warp Drive']; besoin.ads = B.final['Assembly Director System'];
// part des recettes doubles choisie par le bilan ; cristaux temporels sur charbon converti : charbon converti / 20 par cristal
const FIXE = { aluc: deb('Bauxite (Caterium)'), tmp: deb('Alternate: Turbo Pressure Motor'), tcrc: deb('Coal (Limestone)') / 20 };
const demande = (i) => MODULES.reduce((s, m) => s + (besoin[m.id] || 0) * (m.par[i] || 0), 0);
for (const nv of [...new Set(MODULES.map((m) => m.niveau))].sort((a, b) => b - a)) {
  const ms = MODULES.filter((m) => m.niveau === nv && besoin[m.id] == null);
  for (const m of ms) if (FIXE[m.id] != null) besoin[m.id] = FIXE[m.id];
  for (const m of ms.filter((m) => besoin[m.id] == null)) {
    const autres = MODULES.filter((x) => x.sort === m.sort && x.id !== m.id).reduce((s, x) => s + (besoin[x.id] || 0), 0);
    besoin[m.id] = Math.max(0, demande(m.sort) - (offreTot[m.sort] || 0) - autres);
  }
}
const lignes = MODULES.map((m) => ({ id: m.id, nom: m.nom, niveau: m.niveau, besoin: Math.round(besoin[m.id] * 1000) / 1000, modules: Math.ceil(besoin[m.id] / m.module - 1e-9) }));
fs.writeFileSync(S + 'besoins-haut.json', JSON.stringify(lignes));
for (const l of lignes) console.log('  niveau', l.niveau, l.id.padEnd(5), l.nom.padEnd(52), String(Math.round(l.besoin)).padStart(6), '/min |', l.modules, 'modules');
// controle : chaque objet consomme a une offre ou une production suffisante (bilan sans geographie)
let ko = 0;
for (const i of Object.keys(OBJETS)) { const d = demande(i); if (d < 0.5) continue; const prod = MODULES.filter((m) => m.sort === i).reduce((s, m) => s + besoin[m.id], 0); const o = (offreTot[i] || 0) + prod; if (d > o + 1) { ko++; console.log('  ! manque', OBJETS[i][0], Math.round(d), '>', Math.round(o)); } }
console.log('controle :', ko ? ko + ' manque(s)' : 'chaque intrant a sa source (offre ou module)');
