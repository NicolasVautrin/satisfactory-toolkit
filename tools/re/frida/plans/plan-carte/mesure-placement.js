// Mesure de la regle de placement (utilisateur, 18/11/2026 : « oui mesure ») sur la passe 3 : un module ne s'installe que
// sur un pole dont le pole de gare produit sur place un de ses intrants (souple) ou son intrant le plus lourd (stricte) ;
// combien de variables de flux et de modules disparaissent. Reconstruit poles et offres comme passe3.js.
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const G = require(S + 'gares.js');
const ITEMS = { tuy: 'tuyaux en fer', pla: 'plaques de fer', tol: 'toles a la vapeur', sil: 'silice bon marche', lfe: 'lingots de fer', lcu: 'lingots de cuivre', lca: 'lingots de caterium', bet: 'beton' };
const NOM = Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [v, k]));
const PRODUITS = [
  { id: 'cab', par: { lfe: 100 / 90 } }, { id: 'sta', par: { lfe: 16.5 } }, { id: 'rot', par: { lfe: 4.444, tol: 2 } },
  { id: 'lia', par: { tol: 5, lca: 1.667, lcu: 8.333 } }, { id: 'pcb', par: { tol: 2.2, sil: 2.2 } }, { id: 'pen', par: { tuy: 6, bet: 5 } },
  { id: 'rip', par: { pla: 3.333, lfe: 3.704 } }, { id: 'can', par: { pla: 0.5, tol: 0.25 } },
];
const p1 = J('passe1.json'), p2 = J('passe2.json');
const poles = []; const key = (e) => e.x + ',' + e.y; const poleDe = (e) => { let p = poles.find((q) => key(q) === key(e)); if (!p) { p = { j: poles.length, x: e.x, y: e.y, offre: {} }; poles.push(p); } return p; };
for (const e of p1) poleDe(e);
for (const e of [...p1, ...p2.modules]) { const i = NOM[e.produit]; if (!i) continue; const p = poleDe(e); if (['sil'].includes(i) || p2.modules.includes(e)) p.offre[i] = (p.offre[i] || 0) + e.prod; }
for (const r of J('reste2.json')) { const p = poleDe(r); for (const i of ['lfe', 'lcu', 'lca']) if ((r.offre[i] || 0) > 0.5) p.offre[i] = (p.offre[i] || 0) + r.offre[i]; }
// offre par pole de gare (somme des poles du meme pole de gare)
const hub = poles.map((p) => G.hubDe(S, p));
const offreHub = (t, i) => poles.reduce((a, q, k) => a + (hub[k] === hub[t] ? q.offre[i] || 0 : 0), 0);
const voyage = (i) => i !== 'bet';
const regles = {
  'actuelle (partout)': () => true,
  souple: (p, t) => Object.keys(p.par).filter(voyage).some((i) => offreHub(t, i) > 0.5),
  stricte: (p, t) => { const lourd = Object.entries(p.par).filter(([i]) => voyage(i)).sort((a, b) => b[1] - a[1])[0][0]; return offreHub(t, lourd) > 0.5; },
};
const items = Object.keys(ITEMS).filter(voyage);
for (const [nom, permis] of Object.entries(regles)) {
  const ok = PRODUITS.map((p) => poles.map((t, k) => permis(p, k)));
  const modules = ok.reduce((a, r) => a + r.filter(Boolean).length, 0);
  let flux = 0;
  for (const i of items) for (const s of poles) if ((s.offre[i] || 0) > 0.5) for (const t of poles) {
    if (s.j === t.j) { flux++; continue; }
    if (PRODUITS.some((p, n) => p.par[i] && ok[n][t.j])) flux++;
  }
  const parProduit = PRODUITS.map((p, n) => p.id + ' ' + ok[n].filter(Boolean).length).join(', ');
  console.log(nom.padEnd(20), '| modules possibles', String(modules).padStart(4), '| flux', String(flux).padStart(5), '|', parProduit);
}
console.log('poles :', poles.length, '| poles de gare :', new Set(hub).size);
