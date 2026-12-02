// Besoin en eau des modules d'un plan (partage par juge-eau.js et passe-eau.js ; utilisateur, 21/11/2026 : « tu peux aussi
// recenser le besoin en eau de chaque amas »). Les donnees du plan ne portent pas l'eau dans les intrants des types : elle est
// reconstituee depuis les machines de chaque type (libelle) et l'eau de leur recette, a la charge de chaque module.
'use strict';
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
// --- eau par machine (m3/min a 100 %), recettes du jeu ; negatif : eau rendue par la recette
//   lingots purs : Pure Iron Ingot 20 (fer) / Pure Copper Ingot 10 (cuivre) ; Pure Caterium Ingot 24 ; Pure Quartz Crystal
//   37,5 ; Steamed Copper Sheet 22,5 ; Wet Concrete 100 ; Sloppy Alumina 200 ; Electrode Aluminum Scrap -105 (avec coke) ou
//   Aluminum Scrap -120 ; Sulfuric Acid 50 ; Diluted Fuel 100 ; Residual Rubber 40 ; Nitric Acid 150
const TABLE = [
  [/lingots purs/, (t) => (t.par.Copper && !t.par.Iron ? 10 : 20)],
  [/lingots de cuivre|raffineries? de cuivre/, () => 10],
  [/toles/, () => 22.5],
  [/beton/, () => 100],
  [/alumine/, () => 200],
  [/chutes/, (t) => (t.par.coke ? -105 : -120)],
  [/acide sulfurique/, () => 50],
  [/carburant dilue/, () => 100],
  [/caoutchouc residuel/, () => 40],
  // melangeurs d'acide nitrique nommes dans un libelle (demi-module de carburant pour fusees) : Nitric Acid, 30 d'eau par
  // machine (recette du jeu, data/gameData.json : 120 azote + 30 eau + 10 plaques -> 30 acide)
  [/acide nitrique/, () => 30],
];
// machines sans precision dans le libelle : selon ce que sort le type
const NUS = { lca: [/raffineries?/, 24], cqz: [/raffineries?/, 37.5], nit: [/melangeurs?/, 150] };
// HARDCODE (passe-modules.js, EAU_RF) : demi-module de carburant pour fusees, machines non relevees, 200 m3/min (2 melangeurs
// de carburant dilue). Ne vaut que pour les donnees d'avant le 25/11/2026, dont le libelle dit « machines non relevees » :
// depuis, le libelle nomme toutes les machines du demi-module (machines-carburant.js) et leur eau est comptee par la table.
const EN_PLUS = { rf: 200 };
// eau d'un module de chaque type, a son debit nominal (nom du type -> { parModule, debit, detail })
function eauParType(D) {
  const out = new Map();
  for (const t of Object.values(D.types)) {
    let tot = /machines non relevees/.test(t.libelle || '') ? EN_PLUS[t.sortie] || 0 : 0, nomPrec = '';
    const detail = [];
    for (const p of String(t.libelle || '').split(' + ')) {
      const mm = /^(\d+(?:[.,]\d+)?)\s+(.*)$/.exec(p.trim()); if (!mm) continue;
      let n = Number(mm[1].replace(',', '.')), phr = mm[2];
      const der = /derniere a (\d+) %/.exec(phr); if (der) n = n - 1 + Number(der[1]) / 100;
      if (/^de |^d'/.test(phr)) phr = nomPrec + ' ' + phr; else nomPrec = phr.split(' ')[0];
      let e = null;
      for (const [re, f] of TABLE) if (re.test(phr)) { e = f(t); break; }
      if (e == null && NUS[t.sortie] && NUS[t.sortie][0].test(phr) && !/ de /.test(phr)) e = NUS[t.sortie][1];
      if (e) { tot += n * e; detail.push(fr(n, 2) + ' ' + phr.replace(/\s*\(.*\)/, '') + ' : ' + fr(n * e) + ' m3/min'); }
    }
    out.set(t.nom, { parModule: tot, debit: t.module, detail });
  }
  return out;
}
// amas de modules (moins de 100 m de proche en proche, comme juge-flux.js) et leur besoin en eau ; sol median des modules
// depuis le releve du terrain (juge-terrain-<nom>.json) s'il est donne
function amasEau(C, D, TER) {
  const eauType = eauParType(D);
  const mods = C.modules.map((m, k) => ({ ...m, k, eau: (() => { const e = eauType.get(m.nom); return e ? e.parModule * (m.debit / e.debit) * (m.charge == null ? 1 : m.charge) : 0; })(), z: TER && TER.modules[k] ? TER.modules[k].med : null }));
  const par = mods.map((_, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  const grille = new Map(), G = 10000, key = (x, y) => Math.floor(x / G) + ',' + Math.floor(y / G);
  mods.forEach((m, i) => { const k = key(m.x, m.y); if (!grille.has(k)) grille.set(k, []); grille.get(k).push(i); });
  mods.forEach((m, i) => { const gx = Math.floor(m.x / G), gy = Math.floor(m.y / G); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of grille.get((gx + a) + ',' + (gy + b)) || []) if (j > i && Math.hypot(mods[j].x - m.x, mods[j].y - m.y) <= 10000) par[find(j)] = find(i); });
  const amasM = new Map(); mods.forEach((m, i) => { const r = find(i); if (!amasM.has(r)) amasM.set(r, []); amasM.get(r).push(m); });
  const AM = [...amasM.values()].map((L) => {
    const q = L.reduce((s, m) => s + m.eau, 0), cx = L.reduce((s, m) => s + m.x, 0) / L.length, cy = L.reduce((s, m) => s + m.y, 0) / L.length;
    const zs = L.map((m) => m.z).filter((z) => z != null).sort((a, b) => a - b);
    const parType = new Map(); for (const m of L) if (m.eau > 0.5) parType.set(m.nom, (parType.get(m.nom) || 0) + m.eau);
    return { L, q, x: cx, y: cy, z: zs.length ? zs[zs.length >> 1] : null, gros: [...parType.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3) };
  }).sort((a, b) => b.q - a.q);
  return { eauType, mods, amas: AM, nAmas: amasM.size };
}
module.exports = { eauParType, amasEau, TABLE };
