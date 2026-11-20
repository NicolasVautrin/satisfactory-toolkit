// Totaux qui dimensionnent les passes 1 a 4, la petrochimie et l'aluminium (utilisateur, 20/11/2026 : « go avec le
// redimensionnement ») : debits du BILAN GLOBAL (python bilan-haut.py --global -> totaux-plan.json : maximum de points de
// tout le plan sous les modules carburant et nucleaire), au lieu des totaux du plan de l'optimiseur, qui laissaient des
// reserves sans emploi au haut (canisters, tuyaux) et manquer le fer du fil. Repli sur les totaux du plan : TOTAUX=plan
// (variable d'environnement) ou fichier absent.
//   const T = require(S + 'plan-totaux.js'); T('Steel Pipe') ; T('recette:Motor') ; T('net:Rubber')
'use strict';
const fs = require('fs');
const S = __dirname + '/';
// totaux du plan de l'optimiseur (sinkAnalysis_163330, usine.sqlite) : valeurs utilisees jusqu'au 20/11/2026
const PLAN = {
  'Steel Pipe': 24322, Stator: 2874, 'Iron Plate': 8716, Cable: 26997, Rotor: 1069, 'Reinforced Iron Plate': 1034,
  'Empty Canister': 3434, 'Copper Powder': 5724, 'Steel Beam': 978, 'Encased Industrial Beam': 1246, 'AI Limiter': 1346,
  'Circuit Board': 6077, 'Copper Sheet': 24504, 'Alclad Aluminum Sheet': 8394, 'Caterium Ingot': 3993, 'Quartz Crystal': 5204,
  'Electromagnetic Control Rod': 826, 'Crystal Oscillator': 520, 'Automated Wiring': 1350, 'Modular Frame': 1122,
  'Smart Plating': 286, 'Heat Sink': 469, 'Iron Ingot': 169182, 'Copper Ingot': 83283, 'Steel Ingot': 2608, Silica: 15889,
  'recette:Alternate: Caterium Computer': 1049, 'recette:Motor': 71, 'net:Rubber': 13086, 'net:Plastic': 4703,
};
const F = S + 'totaux-plan.json';
const G = process.env.TOTAUX !== 'plan' && fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : null;
function T(k) {
  if (!(k in PLAN)) throw new Error('total inconnu : ' + k);
  return G ? G[k] || 0 : PLAN[k];
}
T.source = G ? 'bilan global (totaux-plan.json)' : 'plan de l\'optimiseur';
T.PLAN = PLAN;
module.exports = T;
if (require.main === module) for (const k of Object.keys(PLAN)) console.log(k.padEnd(40), String(PLAN[k]).padStart(8), '->', String(Math.round(T(k))).padStart(8));
