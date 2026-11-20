// Metre des convoyeurs du plan (utilisateur, 18/11/2026 : « t'as les km total de convoyeur a 700 m et 900 m ? ») :
// acces site <-> pole de gare (passes 2, 3, 4, aluminium ; charbon compacte et poutres du nucleaire ajoutes) et
// convoyeurs internes d'un pole de gare ; un convoyeur Mk6 par tranche de 1 200/min, par objet et par sens, longueur a vol
// d'oiseau (le trace reel est plus long).
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const G = require(S + 'gares.js');
const J = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const MK6 = 1200;
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 100; // m
const acces = new Map(); // site|pole|objet|sens -> debit
const ajoute = (site, pole, item, sens, q) => { if (d(site, pole) < 1) return; const k = [Math.round(site.x), Math.round(site.y), Math.round(pole.x), Math.round(pole.y), item.replace(/ \(nucleaire\)$/, ''), sens].join('|'); const e = acces.get(k) || { site, pole, item, sens, q: 0 }; e.q += q; acces.set(k, e); };
for (const f of ['passe2.json', 'passe3.json', 'passe4.json', 'passe-alu.json']) for (const a of J(f).acces || []) ajoute(a.site, a.pole, a.item, a.sens, a.q);
// charbon compacte : carburant (son propre pole de gare) -> pole de gare de l'acier -> site de l'acier
for (const e of J('passe1.json')) if (e.produit === 'acier compacte') ajoute(e, G.hubDe(S, e), 'charbon compacte', 'arrivee', e.prod / 4);
// poutres du nucleaire : site des poutres -> son pole de gare
{ const p = J('passe2.json').trains.find((t) => /poutres moulees \(nucleaire\)/.test(t.item)); if (p) ajoute(p.de, G.hubDe(S, p.de), 'poutres moulees', 'depart', p.q); }
let kmA = 0, lignesA = 0;
for (const e of acces.values()) { const n = Math.ceil(e.q / MK6 - 1e-9); lignesA += n; kmA += n * d(e.site, e.pole) / 1000; }
let kmI = 0, lignesI = 0, plusLong = 0;
for (const f of ['passe2.json', 'passe3.json', 'passe4.json', 'passe-alu.json']) for (const c of J(f).convoyeurs || []) { const n = Math.ceil(c.q / MK6 - 1e-9); lignesI += n; kmI += n * c.m / 1000; plusLong = Math.max(plusLong, c.m); }
const plusLongA = Math.max(0, ...[...acces.values()].map((e) => d(e.site, e.pole)));
// minerai (passe 1, minerai.json) : lignes par gisement
let kmM = 0, lignesM = 0, plusLongM = 0; if (fs.existsSync(S + 'minerai.json')) for (const x of J('minerai.json')) { lignesM += x.lignes; kmM += x.lignes * x.m / 1000; plusLongM = Math.max(plusLongM, x.m); }
console.log('minerai :', lignesM, 'convoyeurs,', kmM.toFixed(1), 'km (plus long', plusLongM, 'm) | total avec le minerai', (kmA + kmI + kmM).toFixed(1), 'km');
// carburant (passe-carburant.js, 19/11/2026) : lignes locales (convoyeurs de soufre / charbon, tuyaux de petrole / azote /
// acide) et expeditions sans train (meme pole de gare)
if (fs.existsSync(S + 'minerai-carburant.json')) {
  let kmC = 0, nC = 0, kmT = 0, nT = 0;
  for (const x of J('minerai-carburant.json')) { if (/Oil|Nitrogen|Acide|Eau/.test(x.res)) { nT += x.lignes; kmT += x.lignes * x.m / 1000; } else { nC += x.lignes; kmC += x.lignes * x.m / 1000; } }
  const ex = fs.existsSync(S + 'passe-carburant.json') ? (J('passe-carburant.json').expeditions || []).filter((e) => !e.train) : [];
  for (const e of ex) { const n = Math.ceil(e.q / (/Oil|Nitrogen|Acide|Eau/.test(e.res) ? 600 : MK6) - 1e-9); if (/Oil|Nitrogen|Acide|Eau/.test(e.res)) { nT += n; kmT += n * e.m / 1000; } else { nC += n; kmC += n * e.m / 1000; } }
  console.log('carburant :', nC, 'convoyeurs,', kmC.toFixed(1), 'km | tuyaux :', nT, ',', kmT.toFixed(1), 'km | total convoyeurs avec le carburant', (kmA + kmI + kmM + kmC).toFixed(1), 'km');
}
console.log('acces :', acces.size, 'liaisons,', lignesA, 'convoyeurs,', kmA.toFixed(1), 'km (plus long', Math.round(plusLongA), 'm) | internes :', lignesI, 'convoyeurs,', kmI.toFixed(1), 'km (plus long', plusLong, 'm) | total', (kmA + kmI).toFixed(1), 'km');
