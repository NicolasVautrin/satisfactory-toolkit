// Ou fabriquer selon les intrants (utilisateur, 18/11/2026 : « pour les rotors il faut une region avec du fer et du
// cuivre, pour les modules IA il faut du cuivre et du cat pour le quickwire, pour les circuits il faut du cuivre / quartz
// & calcaire, tu peux essayer de voir ou on va fabriquer en fonction des intrants »).
// Minerai par unite (recettes du plan) : rotor (Copper Rotor : toles a la vapeur + vis coulees) 2,333 fer + 0,8 cuivre ;
// limiteur IA (toles + Fused Quickwire, caterium pur) 5,333 cuivre + 3,333 caterium ; carte de circuits (Silicon Circuit
// Board : toles + Cheap Silica) 0,88 cuivre + 0,943 quartz + 1,571 calcaire.
// Repartition gloutonne : pour chaque produit (ordre : limiteurs IA, cartes, rotors), on choisit le gisement-centre dont
// les gisements libres a moins de R m permettent la plus forte production, on y affecte la production (jusqu'au besoin du
// plan), on consomme les gisements les plus proches, et on recommence. Eau : lingots purs, toles a la vapeur, quartz :
// pas d'eau pour la silice bon marche.
//   node poles-produits.js [R_m=1000]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const R = Number(process.argv[2] || 1000) * 100;
const { sites } = JSON.parse(fs.readFileSync(S + 'carte-sites.json', 'utf8'));
const RATE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
const noeuds = sites.flatMap((s) => s.noeuds).map((n) => ({ ...n, reste: RATE[n.purity] || 0 }));
// Ordre par rarete (utilisateur, meme jour : « commence par les ressources les plus rares et donne la priorite aux
// composants qui en ont besoin », « il faut aller jusqu'aux EM rods et oscillateurs ») : chaque produit est classe par
// le rapport demande / libre de sa ressource la plus tendue. Les limiteurs IA sont fabriques dans les poles des barres
// EM et des oscillateurs (tous les limiteurs du plan y passent : 826 + 520).
// barre EM : 1,5 stator (8,85 fer chacun) + 1 limiteur IA ; oscillateur (Insulated Crystal Oscillator) : 10 cristaux
// (Pure Quartz Crystal : 1,286 quartz chacun) + 7 caoutchouc importe + 1 limiteur IA
const IA = { Copper: 5.333, Gold: 3.333 }, EAU_IA = 5 + 5.333 * 0.667 + 3.333;
let PRODUITS = [
  { nom: 'barres EM', besoin: 826, par: { Iron: 13.28, ...IA }, eau: 13.28 * 0.571 + EAU_IA },
  { nom: 'oscillateurs', besoin: 520, par: { RawQuartz: 12.857, ...IA }, eau: 10 * 37.5 / 52.5 + EAU_IA },
  { nom: 'cartes de circuits', besoin: 6077, par: { Copper: 0.88, RawQuartz: 0.943, Stone: 1.571 }, eau: 2.2 + 0.88 * 0.667 },
  { nom: 'rotors', besoin: 1069, par: { Iron: 2.333, Copper: 0.8 }, eau: 2 + 0.8 * 0.667 + 2.333 * 0.571 },
];
{
  const libre = {}; for (const n of noeuds) libre[n.res] = (libre[n.res] || 0) + n.reste;
  const dem = {}; for (const P of PRODUITS) for (const [r, k] of Object.entries(P.par)) dem[r] = (dem[r] || 0) + P.besoin * k;
  const tension = Object.fromEntries(Object.keys(dem).map((r) => [r, dem[r] / (libre[r] || 1)]));
  console.log('tension (demande de ces composants / minerai libre) :', Object.entries(tension).sort((a, b) => b[1] - a[1]).map(([r, t]) => r + ' ' + Math.round(dem[r]) + '/' + libre[r] + ' = ' + Math.round(100 * t) + ' %').join(', '));
  PRODUITS.forEach((P) => { P.tension = Math.max(...Object.keys(P.par).map((r) => tension[r])); });
  PRODUITS.sort((a, b) => b.tension - a.tension);
  console.log('ordre :', PRODUITS.map((P) => P.nom + ' (' + Math.round(100 * P.tension) + ' %)').join(' > '));
}
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const poles = [];
for (const P of PRODUITS) {
  let reste = P.besoin;
  for (let tour = 0; tour < 40 && reste > 1; tour++) {
    let best = null;
    for (const c of noeuds) {
      if (!(c.res in P.par)) continue;
      const pres = noeuds.filter((n) => n.reste > 0 && (n.res in P.par) && Math.hypot(n.x - c.x, n.y - c.y) < R);
      const dispo = {}; for (const n of pres) dispo[n.res] = (dispo[n.res] || 0) + n.reste;
      const cap = Math.min(...Object.entries(P.par).map(([r, k]) => (dispo[r] || 0) / k));
      if (!best || cap > best.cap) best = { c, cap, pres };
    }
    if (!best || best.cap < P.besoin * 0.02) break;
    const prod = Math.min(best.cap, reste);
    // consomme les gisements les plus proches du centre, ressource par ressource
    const pris = {}; const utilises = [];
    for (const [r, k] of Object.entries(P.par)) {
      let besoin = prod * k;
      for (const n of best.pres.filter((n) => n.res === r).sort((a, b) => Math.hypot(a.x - best.c.x, a.y - best.c.y) - Math.hypot(b.x - best.c.x, b.y - best.c.y))) {
        if (besoin <= 0) break; const q = Math.min(n.reste, besoin); n.reste -= q; besoin -= q; pris[r] = (pris[r] || 0) + q; utilises.push(n);
      }
    }
    const xs = utilises.map((n) => n.x), ys = utilises.map((n) => n.y);
    const cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length;
    const ext = Math.max(...utilises.map((n) => Math.hypot(n.x - cx, n.y - cy)));
    const eau = utilises.map((n) => n.eau).filter(Boolean).reduce((b, e) => (!b || e.d < b.d ? e : b), null);
    poles.push({ produit: P.nom, x: cx, y: cy, prod: Math.round(prod), pris, gisements: utilises.length, rayon: Math.round(ext / 100), eau, eauM3: Math.round(prod * P.eau) });
    reste -= prod;
  }
  const faits = poles.filter((p) => p.produit === P.nom);
  console.log('==', P.nom, ': besoin du plan', P.besoin, '/min ->', faits.reduce((a, p) => a + p.prod, 0), 'places en', faits.length, 'poles', reste > 1 ? '(manque ' + Math.round(reste) + ')' : '');
  for (const p of faits) console.log('  ', card(p.x, p.y).padEnd(11), String(p.prod).padStart(5), '/min |', Object.entries(p.pris).map(([r, q]) => Math.round(q) + ' ' + r).join(', ').padEnd(40), '|', p.gisements, 'gisements dans', p.rayon, 'm | eau', p.eauM3, 'm3/min, la plus proche', p.eau ? p.eau.k + ' ' + p.eau.d + ' m' : '?');
}
const reste = {}; for (const n of noeuds) reste[n.res] = (reste[n.res] || 0) + n.reste;
console.log('minerai libre restant :', Object.entries(reste).sort((a, b) => b[1] - a[1]).map(([r, q]) => r + ' ' + Math.round(q)).join(', '));
fs.writeFileSync(S + 'poles-produits.json', JSON.stringify(poles));
