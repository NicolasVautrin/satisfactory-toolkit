// Veille des debits du couloir principal (utilisateur, 31/10/2026 : « go fais le bilan dans les veilles ») : pour chaque
// arrivee (33 tetes, 11 par module), debit mesure par son moniteur (moniteurs-couloir.js) compare a ce que les machines
// de la tete peuvent consommer (recettes lues en jeu, x vitesse de chaque machine) et a leur stock de ce produit.
//  - OK : le debit suit, ou les machines sont pleines de ce produit (elles attendent un autre ingredient : debit nul
//    normal, constate le 31/10/2026 sur les fabricants de barres de plutonium, freines par les cellules) ;
//  - MANQUE : une machine n'a plus de quoi lancer un cycle avec ce produit et le debit est sous le besoin : ligne
//    coupee, source a l'arret ou partage insuffisant.
// Bilan complet au demarrage puis toutes les 30 min ; entre deux, une ligne a chaque changement d'etat d'une arrivee.
// L'hote ne traite qu'un appel a la fois : un appel refuse est repris.
// usage : node veille-debits.js [periode_s=120] [duree_max_h=6] [--une-fois]
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const PERIODE = Number(args[0] || 120) * 1000, MAX = Number(args[1] || 6) * 3600e3, UNE = process.argv.includes('--une-fois');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6) throw e; await sleep(2000); } } }
const heure = () => new Date().toTimeString().slice(0, 8);
const mon = JSON.parse(fs.readFileSync(path.join(__dirname, 'moniteurs-couloir-state.json'), 'utf8')).actors;
const plan = JSON.parse(fs.readFileSync(path.join(__dirname, 'couloir-principal-state.json'), 'utf8')).plan;
// produit de chaque circuit (classe du jeu)
const PRODUIT = { 'filactif-a': 'Desc_HighSpeedWire_C', 'filactif-b': 'Desc_HighSpeedWire_C', silice: 'Desc_Silica_C', soufre: 'Desc_Sulfur_C',
  'em-u': 'Desc_ElectromagneticControlRod_C', 'em-pu': 'Desc_ElectromagneticControlRod_C', oscillateurs: 'Desc_CrystalOscillator_C',
  rotors: 'Desc_Rotor_C', beton: 'Desc_Cement_C', poutres: 'Desc_SteelPlate_C', dissipateurs: 'Desc_AluminumPlateReinforced_C' };
// arrivees : cle du moniteur (m<n> <tete>) -> circuit
const ARR = { U1c0: 'filactif-a', U1c1: 'silice', U1c2: 'soufre', U1b0: 'em-u', U1b1: 'oscillateurs', U1b2: 'rotors', U2c0: 'filactif-b', PuC0: 'beton', PuB0: 'poutres', PuB1: 'em-pu', PuB2: 'dissipateurs' };

// machines de chaque tete qui consomment son produit : recette lue en jeu, par machine (cache des recettes)
const recettes = {};
async function machines(n, tete, produit) {
  const h = plan.modules[n - 1][tete];
  const items = (await rpc('scan', 'FGBuildableManufacturer', { x: h.x, y: h.y, z: h.z }, 6000, 80, { machine: true })).items;
  const out = [];
  for (const it of items) {
    const rec = it.machine && it.machine.recipe;
    if (!rec) continue;
    recettes[rec] = recettes[rec] || (await rpc('recipe', rec));
    const ing = recettes[rec].ingredients.find((x) => x.item === produit);
    if (ing) out.push({ path: it.path, ing });
  }
  return out;
}
async function stock(machine, produit) {
  const d = await rpc('dump', machine, 1, 1, ['mInputInventory']);
  const s = await rpc('dump', d.mInputInventory, 4, 30, ['mInventoryStacks']);
  return (s.mInventoryStacks || []).filter((x) => String(x.Item && x.Item.ItemClass).endsWith('.' + produit)).reduce((a, x) => a + x.NumItems, 0);
}

async function releve(M) {
  const res = [];
  for (const a of M) {
    const d = await rpc('dump', a.moniteur, 1, 1, ['mCalculatedItemsPerMinute']);
    const debit = d.mCalculatedItemsPerMinute || 0;
    let besoin = 0, aCourt = 0;
    for (const m of a.machines) {
      const st = await rpc('machine', m.path);
      if (!st.paused) besoin += m.ing.perMinute * (st.currentPotential || 1);
      if ((await stock(m.path, a.produit)) < m.ing.amount) aCourt++;
    }
    const etat = aCourt && debit < besoin * 0.9 ? 'MANQUE' : 'OK';
    res.push({ k: a.k, circuit: a.circuit, debit, besoin: Math.round(besoin), n: a.machines.length, aCourt, etat });
  }
  return res;
}
const ligne = (r) => r.k.padEnd(8) + ' ' + r.circuit.padEnd(13) + String(r.debit).padStart(5) + '/min, besoin ' + String(r.besoin).padStart(5)
  + ' (' + r.n + ' machines' + (r.aCourt ? ', ' + r.aCourt + ' a court' : '') + ') ' + r.etat;

(async () => {
  // arrivees, produits et machines (une fois)
  const M = [];
  for (const n of [1, 2, 3]) for (const [tete, circuit] of Object.entries(ARR)) {
    const k = 'm' + n + ' ' + tete, produit = PRODUIT[circuit];
    if (!mon[k]) { console.log(k, ': pas de moniteur'); continue; }
    const ms = await machines(n, tete, produit);
    if (!ms.length) console.log(k, ': aucune machine ne consomme', produit, 'pres de la tete');
    M.push({ k, circuit, produit, moniteur: mon[k], machines: ms });
  }
  const t0 = Date.now(), prec = {};
  let bilan = 0;
  for (;;) {
    const res = await releve(M);
    if (Date.now() - bilan >= 30 * 60e3 || UNE) {
      bilan = Date.now();
      console.log(heure(), 'bilan des arrivees :', res.filter((r) => r.etat === 'MANQUE').length, 'en manque sur', res.length);
      for (const r of res) console.log('   ' + ligne(r));
    } else {
      for (const r of res) if (prec[r.k] !== undefined && prec[r.k] !== r.etat) console.log(heure(), ligne(r));
    }
    for (const r of res) prec[r.k] = r.etat;
    if (UNE || Date.now() - t0 >= MAX) break;
    await sleep(PERIODE);
  }
  console.log(heure(), 'fin de la veille des debits');
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
