// Beton fabrique chez son consommateur (utilisateur, 18/11/2026 : « go » sur « le beton se fabrique chez celui qui le
// consomme ») : morceaux de modele LP pour les passes 2 et 3. Au pole t : beton xb_t <= 800 kb_t (module de beton humide :
// 10 raffineries, 1 200 calcaire -> 800 beton), calcaire recu des gisements a moins de RMAX (fc_n_t) >= 1,5 xb_t,
// beton >= ce que consomment les produits du pole ; le beton ne voyage pas. Le calcaire restant passe d'une passe a
// l'autre (fichier reste -> fichier sortie).
'use strict';
const fs = require('fs');
module.exports = function betonLocal({ S, poles, PRODUITS, xv, T, RMAX = 120000, entree, sortie }) {
  const reste = JSON.parse(fs.readFileSync(S + entree, 'utf8'));
  const arcs = [];
  reste.forEach((n, i) => { if (n.reste > 0.5) for (const t of poles) { const d = Math.hypot(n.x - t.x, n.y - t.y); if (d <= RMAX) arcs.push({ n: i, t: t.j, d: d / 100 }); } });
  const fc = (a) => 'fc_' + a.n + '_' + a.t, xb = (t) => 'xb_' + t, kb = (t) => 'kb_' + t;
  const consos = PRODUITS.filter((p) => p.par.bet);
  const deN = reste.map(() => []), deT = poles.map(() => []); for (const a of arcs) { deN[a.n].push(a); deT[a.t].push(a); }
  return {
    objectif: arcs.map((a) => T(a.d, fc(a))).join('') + poles.map((t) => T(50, kb(t.j))).join(''),
    contraintes: [
      ...reste.map((n, i) => (deN[i].length ? ' cr_' + i + ':' + deN[i].map((a) => T(1, fc(a))).join('') + ' <= ' + n.reste.toFixed(3) : null)).filter(Boolean),
      ...poles.map((t) => ' cb_' + t.j + ':' + deT[t.j].map((a) => T(1, fc(a))).join('') + T(-1.5, xb(t.j)) + ' >= 0'),
      ...poles.map((t) => ' kbc_' + t.j + ': 1 ' + xb(t.j) + T(-800, kb(t.j)) + ' <= 0'),
      ...poles.map((t) => ' bl_' + t.j + ': 1 ' + xb(t.j) + consos.map((p) => T(-p.par.bet, xv(p, t.j))).join('') + ' >= 0'),
    ],
    bornes: poles.map((t) => ' 0 <= ' + kb(t.j) + ' <= 200'),
    entiers: poles.map((t) => ' ' + kb(t.j)),
    lire(val) {
      const modules = poles.filter((t) => val(xb(t.j)) > 0.5).map((t) => ({ produit: 'beton humide (sur place)', modules: Math.round(val(kb(t.j))), x: t.x, y: t.y, prod: Math.round(val(xb(t.j))) }));
      const apres = reste.map((n, i) => ({ ...n, reste: Math.max(0, n.reste - deN[i].reduce((s, a) => s + val(fc(a)), 0)) }));
      fs.writeFileSync(S + sortie, JSON.stringify(apres));
      return { modules, calcaire: reste.reduce((s, n) => s + n.reste, 0) - apres.reduce((s, n) => s + n.reste, 0) };
    },
  };
};
