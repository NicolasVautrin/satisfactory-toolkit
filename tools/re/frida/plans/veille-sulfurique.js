// Veille de l'acide sulfurique (utilisateur, 13/11/2026 : « surveille l'acide sulfurique », apres le retour des foreuses
// d'uranium a 250 % : plus de cellules, donc plus de dechets a passer en non fissile, qui prend de l'acide). Machines lues
// dans la base (recettes), etat en jeu : consommateurs (non fissile, cellules d'uranium) : stock d'acide en entree,
// productivite ; producteurs (raffineries d'acide) : soufre en entree, acide en sortie, productivite. Groupes par recette
// et par module (etiquette module:N).
// Une ligne ALERTE quand un consommateur est a sec d'acide (< 1 m3 en entree) ou qu'une raffinerie n'a plus de soufre,
// et a chaque changement du nombre de machines en defaut d'un groupe ; un BILAN au depart, puis tous les 5 releves.
// usage : node veille-sulfurique.js [periode_min=3] [duree_min=120]
'use strict';
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const { call } = require('./client');
const [PERIODE, DUREE] = [Number(process.argv[2] || 3), Number(process.argv[3] || 120)];
const db = new DatabaseSync(path.join(__dirname, 'cache/usine.sqlite'), { readOnly: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(2000); } } }
const heure = () => new Date().toTimeString().slice(0, 5);
const RECETTES = { NonFissileUranium: 'non fissile', UraniumCell: 'cellules', SulfuricAcid: 'raffineries' };
const rows = db.prepare("select path, recette, etiquettes from piece where retire_t is null and (recette like '%Recipe_SulfuricAcid.%' or recette like '%Recipe_NonFissileUranium.%' or recette like '%Recipe_UraniumCell.%')").all();
const groupe = (r) => RECETTES[(String(r.recette).match(/Recipe_(\w+?)\.|$/) || [])[1]] + ' m' + ((String(r.etiquettes || '').match(/module:(\d)/) || [])[1] || '?');
async function stock(p, champ, motif) {
  const d = await rpc('dump', p, 1, 5, [champ]); const ip = d[champ] && (d[champ].path || d[champ]);
  if (!ip) return 0;
  const s = (await rpc('dump', ip, 3, 20, ['mInventoryStacks'])).mInventoryStacks || [];
  return s.filter((x) => x.Item && motif.test(String(x.Item.ItemClass))).reduce((t, x) => t + x.NumItems, 0);
}
async function releve() {
  const g = {};
  for (const r of rows) {
    const k = groupe(r), prod = /raffineries/.test(k);
    const e = (g[k] = g[k] || { n: 0, prod: 0, defaut: [], acide: 0 });
    try {
      const m = await rpc('machine', r.path);
      e.n++; e.prod += m.productivity || 0;
      if (prod) {
        const s = await stock(r.path, 'mInputInventory', /Desc_Sulfur\./), a = await stock(r.path, 'mOutputInventory', /SulfuricAcid/);
        e.acide += a / 1000;
        if (s === 0 && !m.paused) e.defaut.push(r.path.split('_').pop());
      } else {
        const a = await stock(r.path, 'mInputInventory', /SulfuricAcid/) / 1000;
        e.acide += a;
        if (a < 1 && !m.paused) e.defaut.push(r.path.split('_').pop());
      }
    } catch (err) { e.erreur = (e.erreur || 0) + 1; }
  }
  return g;
}
const ligne = (k, e) => k.padEnd(18) + String(e.n).padStart(3) + ' machines, prod ' + Math.round(100 * e.prod / Math.max(1, e.n)) + ' %, ' +
  (/raffineries/.test(k) ? 'acide en sortie ' + Math.round(e.acide) + ' m3, sans soufre ' : 'acide en entree ' + Math.round(e.acide) + ' m3, a sec ') + e.defaut.length + (e.erreur ? ' (' + e.erreur + ' illisibles)' : '');
(async () => {
  const fin = Date.now() + DUREE * 60e3;
  let avant = {}, tour = 0;
  while (Date.now() < fin) {
    const g = await releve();
    for (const [k, e] of Object.entries(g).sort()) {
      const n0 = avant[k] ? avant[k].defaut.length : 0;
      if (e.defaut.length !== n0) console.log(heure(), (e.defaut.length > n0 ? 'ALERTE ' : 'mieux  ') + ligne(k, e) + (e.defaut.length ? ' : ' + e.defaut.slice(0, 6).join(' ') + (e.defaut.length > 6 ? '...' : '') : ''));
    }
    if (tour % 5 === 0) console.log(heure(), 'BILAN ' + Object.entries(g).sort().map(([k, e]) => ligne(k, e)).join(' | '));
    avant = g; tour++;
    const reste = fin - Date.now();
    if (reste <= 0) break;
    await sleep(Math.min(PERIODE * 60e3, reste));
  }
  console.log(heure(), 'FIN de la veille');
})().catch((e) => console.log(heure(), 'ERREUR veille :', e.message));
