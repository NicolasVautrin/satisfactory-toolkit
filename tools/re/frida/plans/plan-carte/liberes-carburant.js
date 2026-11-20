// Gisements rendus au plan par les 5 modules de carburant actuels (utilisateur, 19/11/2026 : « le relancer en integrant
// les 7.5 modules de rocket fuel et en liberant les gisements que nos 5 modules consomment actuellement ») : extracteurs
// dont l'aval (aval-extracteurs.json, trains compris) n'aboutit qu'au carburant. Le fer de l'acier compacte est deja rendu
// par la passe 1. Ecrit liberes-carburant.json : [{ res, x, y, q, path, sorte, note }].
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const card = (p) => (p.y <= 0 ? 'N' : 'S') + Math.round(Math.abs(p.y) / 1000) + ' ' + (p.x >= 0 ? 'E' : 'O') + Math.round(Math.abs(p.x) / 1000);
const find = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
const M = require('C:/Users/nicolasv/satisfactory-toolkit/data/mapObjects.json');
const noeuds = find(M.options.find((t) => t.tabId === 'resource_nodes')), puits = find(M.options.find((t) => t.tabId === 'resource_wells'));
const court = (p) => String(p).split('.').pop();
// debits a 250 % : foreuse Mk3, pompe a petrole, satellite de puits (pressuriseur a 250 %)
const MINE = { RP_Pure: 1200, RP_Normal: 600, RP_Inpure: 300, RP_Impure: 300 };
const POMPE = { RP_Pure: 600, RP_Normal: 300, RP_Inpure: 150, RP_Impure: 150 };
const SAT = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
const RES = { Desc_LiquidOil_C: 'Oil', Desc_Sulfur_C: 'Sulfur', Desc_Coal_C: 'Coal', Desc_NitrogenGas_C: 'Nitrogen' };
// HARDCODE (estimation) : foreuse de soufre de N247 E188 partagee avec le nucleaire ; part du carburant 727/min, mesuree
// le 13/11/2026 au haut de la montee des modules 1 et 2 (memoire project-petrole-fuel-3-5) ; a relire en jeu (reseau.js)
const PARTAGE = { BP_ResourceNode71_UAID_40B076DF2F7912DC01_2042985647: 727 };
const out = [];
for (const o of require(S + 'aval-extracteurs.json')) {
  const f = Object.keys(o.feuilles || {}); if (!f.some((k) => /^carburant : /.test(k))) continue;
  const res = RES[o.ressource]; if (!res) continue; // fer de l'acier compacte : rendu par la passe 1
  const g = court(o.gisement); const nuke = f.some((k) => /^nucleaire : /.test(k));
  const n = noeuds.find((m) => court(m.pathName) === g) || puits.find((m) => court(m.pathName) === g);
  if (!n) { console.log('gisement introuvable :', g); continue; }
  const sorte = /Fracking/.test(o.classe) ? 'puits' : 'gisement';
  let q = (sorte === 'puits' ? SAT : res === 'Oil' ? POMPE : MINE)[n.purity] || 0, note = '';
  if (nuke) { if (!(g in PARTAGE)) { console.log('partage avec le nucleaire, garde :', g, card(n)); continue; } note = 'part du carburant (estimation), le reste au nucleaire'; q = PARTAGE[g]; }
  out.push({ res, x: n.x, y: n.y, q, path: g, sorte, purete: n.purity, note });
}
// acide nitrique de l'atelier g6 (S136 O149, 18 melangeurs, 540/min) : 350 vont au carburant (memoire 13/11/2026), le
// reste au nucleaire ; la part du carburant est rendue au plan comme une production d'acide a l'atelier
// HARDCODE (estimation) : 350/min, a relire en jeu (quai q4 de h3)
out.push({ res: 'Acide', x: -149000, y: 136000, q: 350, path: 'atelier acide g6', sorte: 'acide', note: 'part du carburant de l\'atelier g6 (estimation)' });
for (const e of out) console.log('  ', e.res.padEnd(8), card(e).padEnd(11), String(e.q).padStart(5), e.sorte.padEnd(8), e.path, e.note ? '(' + e.note + ')' : '');
const tot = {}; for (const e of out) tot[e.res] = (tot[e.res] || 0) + e.q;
console.log('rendu au plan :', Object.entries(tot).map(([k, v]) => k + ' ' + v).join(', '));
fs.writeFileSync(S + 'liberes-carburant.json', JSON.stringify(out, null, 1));
