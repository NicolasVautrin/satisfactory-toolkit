// Chaine du nucleaire DANS le plan global (utilisateur, 18/11/2026 : « faut que tu raisonnes a partir de ce que le solveur
// donne », « il a deja tout planifie ») : on part des cinq livraisons au nucleaire de la solution (passe 4 : barres EM,
// oscillateurs, rotors ; passe 2 : poutres ; aluminium : dissipateurs) et on remonte les flux du solveur, au prorata,
// jusqu'au minerai : modules utiles par pole, flux (convoyeurs / trains), gisements. Rien n'est recalcule.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const G = require(S + 'gares.js');
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const NUKE = { x: -142200, y: -211500 };
const k = (p) => Math.round(p.x) + ',' + Math.round(p.y);
// recettes du plan (par unite) et modules (debit, machines), comme dans les passes
const PAR = {
  2: { tuy: { lfe: 4 }, pla: { lfe: 1.5 }, tol: { lcu: 1 }, pou: { lcu: 6 }, pmo: { aco: 120 / 45, bet: 80 / 45 } },
  3: { cab: { lfe: 100 / 90 }, sta: { lfe: 412.5 / 25 }, rot: { lfe: 50 / 11.25, tol: 2 }, lia: { tol: 5, lca: 75 / 45, lcu: 375 / 45 }, pcb: { tol: 2.2, sil: 2.2 }, pen: { tuy: 6, bet: 5 }, rip: { pla: 56.25 / 16.875, lfe: 62.5 / 16.875 }, can: { pla: 0.5, tol: 0.25 } },
  4: { em: { sta: 1.5, lia: 1 }, osc: { cqz: 10, cao: 7, lia: 1 }, caw: { sta: 1, cab: 20 }, cmo: { rip: 2 / 3, tuy: 10 / 3 }, pin: { rip: 1, rot: 1 }, mot: { rot: 2, sta: 2 }, ord: { pcb: 4, cao: 6, lca: 52.5 / 45, lcu: 262.5 / 45 } },
};
const MOD = { lfe: [2229, '35 raffineries'], lcu: [3000, '80 raffineries'], lca: [600, '50 raffineries'], cqz: [933, '18 raffineries'], aco: [120, '12 fonderies'], sil: [1680, '64 assembleuses'],
  tuy: [300, '12 constructeurs'], pla: [720, '36 constructeurs'], tol: [1080, '48 raffineries'], pou: [200, '4 constructeurs'], pmo: [90, '2 fonderies'],
  cab: [90, '3 + 8 fil'], sta: [25, '5 assembleuses + 3 tuyaux + 9 fil'], rot: [11.25, '1 assembleuse + 4 vis'], lia: [45, '9 assembleuses + 10 quickwire'], pcb: [150, '12 assembleuses'], pen: [24, '6 assembleuses'], rip: [16.875, '3 + 5 fil'], can: [360, '6 assembleuses'],
  em: [24, '6 assembleuses'], osc: [11.25, '6 faconneuses'], ord: [45, '12 faconneuses + 7 quickwire'], ds: [45, '6 assembleuses (dissipateurs)'], alc: [180, '6 assembleuses (alclad)'], lin: [180, '6 raffineries (lingots alu)'] };
const NOMS = { lfe: 'lingots de fer', lcu: 'lingots de cuivre', lca: 'lingots de caterium', cqz: 'cristaux de quartz', aco: 'acier compacte', sil: 'silice', tuy: 'tuyaux', pla: 'plaques', tol: 'toles', pou: 'poudre de cuivre', pmo: 'poutres moulees', cab: 'cables', sta: 'stators', rot: 'rotors', lia: 'limiteurs IA', pcb: 'cartes', em: 'barres EM', osc: 'oscillateurs', ds: 'dissipateurs', alc: 'toles alclad', lin: 'lingots d\'aluminium', cao: 'caoutchouc', coke: 'coke', bet: 'beton', cc: 'charbon compacte', bx: 'bauxite' };
const ORIGINE = { sta: 3, rot: 3, lia: 3, pcb: 3, rip: 3, cab: 3, pen: 3, can: 3, tuy: 2, pla: 2, tol: 2, pou: 2, pmo: 2, lfe: 1, lcu: 1, lca: 1, cqz: 1, aco: 1, sil: 1 };
const SOL = { 2: J('passe2-sol.json').columns, 3: J('passe3-sol.json').columns, 4: J('passe4-sol.json').columns };
const POLES = { 2: J('poles-passe2.json'), 3: J('poles-passe3.json'), 4: J('poles-passe4.json') };
const idx = {}; for (const n of [2, 3, 4]) { idx[n] = new Map(POLES[n].map((p) => [k(p), p.j])); }
const val = (n, v) => SOL[n][v] || 0;
// cumuls
const modules = new Map(); // passe|produit|pole -> q
const flux = []; // { item, de, vers, q }
const feuilles = new Map(); // ressource|lieu -> q
const ajouteMod = (n, p, pos, q) => { const key = n + '|' + p + '|' + k(pos); const e = modules.get(key) || { n, p, pos, q: 0 }; e.q += q; modules.set(key, e); };
const ajouteFeuille = (r, pos, q) => { const key = r + '|' + k(pos); const e = feuilles.get(key) || { r, pos, q: 0 }; e.q += q; feuilles.set(key, e); };
const minerai = J('minerai.json');
const RES = { lfe: 'Iron', aco: 'Iron', lcu: 'Copper', lca: 'Gold', cqz: 'RawQuartz' };
const ORE = { lfe: 35 / 65, aco: 0.5, lcu: 0.4, lca: 2, cqz: 67.5 / 52.5 };
function passe1(item, pos, q) {
  ajouteMod(1, item, pos, q);
  if (item === 'aco') ajouteFeuille('cc', { x: 64000, y: -282800 }, 0.25 * q); // charbon compacte du carburant
  const arcs = minerai.filter((a) => a.res === RES[item] && k(a.vers) === k(pos)); const tot = arcs.reduce((s, a) => s + a.q, 0);
  for (const a of arcs) ajouteFeuille('ore:' + a.res, a.de, q * ORE[item] * a.q / tot);
}
function demande(n, p, pos, q) {
  if (n === 1) return passe1(p, pos, q);
  ajouteMod(n, p, pos, q);
  const t = idx[n].get(k(pos)); if (t == null) { console.log('pole introuvable en passe', n, p, card(pos)); return; }
  for (const [i, a] of Object.entries(PAR[n][p])) {
    const besoin = q * a;
    if (i === 'bet') { ajouteFeuille('bet', pos, besoin); continue; }
    if (i === 'cao') { // caoutchouc : sources de la passe 4 (petrochimie, carburant)
      const srcs = POLES[n].map((s) => ({ s, g: val(n, 'g_cao_' + s.j + '_' + t) })).filter((x) => x.g > 0.01); const tot = srcs.reduce((a2, x) => a2 + x.g, 0);
      for (const x of srcs) { ajouteFeuille('cao', x.s, besoin * x.g / tot); if (x.s.j !== t) flux.push({ item: 'cao', de: x.s, vers: pos, q: besoin * x.g / tot }); }
      continue;
    }
    // consommation de i au pole t (toutes productions de la passe), recu des autres poles, pris sur place
    const C = Object.entries(PAR[n]).reduce((s, [pp, par]) => s + (par[i] || 0) * val(n, 'x_' + pp + '_' + t), 0);
    const recus = POLES[n].filter((s) => s.j !== t).map((s) => ({ s, g: val(n, 'g_' + i + '_' + s.j + '_' + t) })).filter((x) => x.g > 0.01);
    const R = recus.reduce((s, x) => s + x.g, 0), local = Math.max(0, C - R), tot = Math.max(C, R) || 1;
    if (local > 0.01) demande(ORIGINE[i], i, pos, besoin * local / tot);
    for (const x of recus) { const part = besoin * x.g / tot; flux.push({ item: i, de: x.s, vers: pos, q: part }); demande(ORIGINE[i], i, x.s, part); }
  }
}
const livraisons = [];
// 1. passe 4 : barres EM, oscillateurs, rotors livres au nucleaire (variables h)
for (const [v, h] of Object.entries(SOL[4])) { const m = /^h_(\w+)_(\d+)$/.exec(v); if (!m || h < 0.01) continue; const i = m[1], s = POLES[4][Number(m[2])]; livraisons.push({ item: i, de: s, q: h }); flux.push({ item: i, de: s, vers: NUKE, q: h }); if (i === 'rot') demande(3, 'rot', s, h); else demande(4, i, s, h); }
// 2. poutres (passe 2)
{ const t = J('passe2.json').trains.find((x) => /poutres moulees \(nucleaire\)/.test(x.item)); if (t) { livraisons.push({ item: 'pmo', de: t.de, q: t.q }); flux.push({ item: 'pmo', de: t.de, vers: NUKE, q: t.q }); demande(2, 'pmo', t.de, t.q); } }
// 3. dissipateurs (aluminium) : poles et sources reconstruits comme passe-alu.js
{
  const SA = J('passe-alu-sol.json').columns; const va = (v) => SA[v] || 0;
  const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
  const bx = J('carte-sites.json').sites.flatMap((s) => s.noeuds).filter((n) => n.res === 'Bauxite').map((n) => ({ x: n.x, y: n.y, q: RATE[n.purity] || 0 }));
  const alu = []; { const vu = new Set(); for (const p of bx) { if (vu.has(p)) continue; const g = [p]; vu.add(p); for (let i = 0; i < g.length; i++) for (const q of bx) if (!vu.has(q) && Math.hypot(q.x - g[i].x, q.y - g[i].y) < 40000) { vu.add(q); g.push(q); } const q = g.reduce((a, b) => a + b.q, 0); alu.push({ x: g.reduce((a, b) => a + b.x * b.q, 0) / q, y: g.reduce((a, b) => a + b.y * b.q, 0) / q }); } }
  const coke = J('passe-petrole.json').filter((e) => e.coke > 0.5), cu = J('reste4.json').filter((e) => (e.offre.lcu || 0) > 0.5), tol = J('reste3.json').filter((e) => (e.offre.tol || 0) > 0.5);
  alu.forEach((g, a) => {
    const hn = va('hn_' + a); if (hn < 0.01) return;
    livraisons.push({ item: 'ds', de: g, q: hn }); flux.push({ item: 'ds', de: g, vers: NUKE, q: hn });
    const H = va('H_' + a), A = va('A_' + a), I = va('I_' + a);
    ajouteMod('A', 'ds', g, hn); ajouteMod('A', 'alc', g, 5 * hn); ajouteMod('A', 'lin', g, 5 * hn); ajouteFeuille('bx', g, 5 * hn);
    const part = (srcs, nom, besoin, item, suite) => { const fl = srcs.map((s, i) => ({ s, q: va(nom + '_' + i + '_' + a) })).filter((x) => x.q > 0.01); const tot = fl.reduce((s, x) => s + x.q, 0); for (const x of fl) { const b = besoin * x.q / tot; if (k(x.s) !== k(g)) flux.push({ item, de: x.s, vers: g, q: b }); suite(x.s, b); } };
    part(tol, 'qt', 3 * hn, 'tol', (s, b) => demande(2, 'tol', s, b));
    part(cu, 'qu', 5 * hn / 3, 'lcu', (s, b) => demande(1, 'lcu', s, b));
    part(coke, 'qc', 0.4 * 5 * hn, 'coke', (s, b) => ajouteFeuille('coke', s, b));
    void H; void A; void I;
  });
}
// ---- rapport
console.log('== livraisons au nucleaire :', livraisons.map((l) => NOMS[l.item] + ' ' + Math.round(l.q) + ' de ' + card(l.de)).join(' | '));
const parPole = new Map(); for (const m of modules.values()) { const key = k(m.pos); (parPole.get(key) || parPole.set(key, { pos: m.pos, mods: [] }).get(key)).mods.push(m); }
console.log('== modules utiles par pole (debit pour le nucleaire / modules a construire) :');
let machines = 0;
for (const p of [...parPole.values()].sort((a, b) => b.mods.length - a.mods.length)) console.log('  ', card(p.pos).padEnd(11), p.mods.map((m) => { const [d, txt] = MOD[m.p] || [1, '?']; const nb = Math.ceil(m.q / d - 1e-6); machines += nb; return NOMS[m.p] + ' ' + Math.round(m.q) + ' (' + nb + ' x ' + txt + ')'; }).join(' | '));
// flux : convoyeur (meme pole de gare) ou train (couple de poles de gare)
const tr = new Map(), cv = [];
for (const f of flux) { if (f.q < 0.5 || k(f.de) === k(f.vers)) continue; const t = G.trajet(S, f.de, f.vers); if (t.meme) cv.push(f); else { const key = k(t.ha) + '>' + k(t.hb) + '|' + f.item; const e = tr.get(key) || { ha: t.ha, hb: t.hb, item: f.item, q: 0 }; e.q += f.q; tr.set(key, e); } }
console.log('== trains (couple de poles de gare, objet, debit) :'); for (const e of [...tr.values()].sort((a, b) => b.q - a.q)) console.log('  ', card(e.ha).padEnd(11), '->', card(e.hb).padEnd(11), NOMS[e.item].padEnd(18), Math.round(e.q));
console.log('== convoyeurs entre sites d\'un meme pole de gare :', cv.length, cv.map((f) => NOMS[f.item] + ' ' + Math.round(f.q) + ' ' + card(f.de) + '>' + card(f.vers)).join(' | '));
const parRes = {}; for (const f of feuilles.values()) parRes[f.r] = (parRes[f.r] || 0) + f.q;
console.log('== matieres premieres :', Object.entries(parRes).map(([r, q]) => (NOMS[r] || r.replace('ore:', 'minerai ')) + ' ' + Math.round(q)).join(' | '));
console.log('== gisements de minerai utilises :', [...feuilles.values()].filter((f) => f.r.startsWith('ore:') && f.q > 1).length, '| poles :', parPole.size);
fs.writeFileSync(S + 'chaine-nuke.json', JSON.stringify({ livraisons, modules: [...modules.values()], flux: flux.filter((f) => f.q >= 0.5), feuilles: [...feuilles.values()] }));
