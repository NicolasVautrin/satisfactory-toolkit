// Catalogue des modules du haut du plan (passe 5, utilisateur 20/11/2026 : « go »). Recettes de l'optimiseur seulement
// (usine.sqlite, plan_*). Chaque module : intrants QUI VOYAGENT par unite produite (par), debit d'un module (module),
// machines. Ce qui ne voyage pas est fait dans le module (fil, beton, lingots, toles, boitiers, residu lourd, matiere
// photonique, matiere noire et son residu) : regle « le moins d'objets voyage ». Niveau = 1 + niveau max des intrants
// (calcule par niveaux()). Objets : ids des passes 1-4 (tuy, pla, pcb...) + ressources brutes (Iron, Oil...) + nouveaux.
'use strict';
const FER_PAR_FIL = (12.5 / 22.5) * (35 / 65); // minerai de fer par fil : Iron Wire (12,5 lingots -> 22,5 fil), Pure Iron Ingot (35 -> 65)
// minerai de fer par plaque : Iron Plate (3 lingots -> 2 plaques), Pure Iron Ingot (35 -> 65). L'acide nitrique prend son
// fer en minerai et fait ses plaques sur place (utilisateur, 22/11/2026 : « le module acide doit utiliser le minerai de fer
// en intrant » ; il prenait des plaques venues des modules de plaques)
const FER_PAR_PLAQUE = 1.5 * (35 / 65);
const MODULES = [
  // --- niveau 1 : ressources libres et reserves des passes 1 a 4
  { id: 'rsam', sort: 'rsam', nom: 'SAM reanimee', par: { SAM: 4 }, module: 180, machines: '6 constructeurs' },
  { id: 'coke', sort: 'coke', nom: 'coke de petrole', par: { Oil: 0.25 }, module: 360, machines: '3 raffineries de residu lourd + 3 de coke (resine au broyeur)' },
  { id: 'ptf', sort: 'ptf', nom: 'turbocarburant emballe', par: { Oil: 0.75, Sulfur: 0.5, can: 1 }, module: 120, machines: '6 emballeuses + 3 melangeurs turbo + 1 de carburant dilue + 3 raffineries de residu + 1 de coke (resine au broyeur)' },
  { id: 'fuel', sort: 'fuel', nom: 'carburant', par: { Oil: 0.375 }, module: 100, machines: '1 melangeur de carburant dilue + 2 raffineries de residu (resine au broyeur)' },
  { id: 'nit', sort: 'nit', nom: 'acide nitrique', par: { Nitrogen: 4, Iron: FER_PAR_PLAQUE / 3 }, module: 90, machines: '3 melangeurs + 2 constructeurs de plaques + 1 raffinerie de lingots purs' },
  { id: 'mel', sort: 'mot', nom: 'moteurs electriques', par: { em: 0.5, rot: 1 }, module: 45, machines: '6 assembleuses' },
  { id: 'orc', sort: 'ord', nom: 'ordinateurs a cristaux', par: { pcb: 1.5, osc: 0.5 }, module: 20, machines: '6 assembleuses' },
  { id: 'bat', sort: 'bat', nom: 'batteries', par: { Sulfur: 1.5, alc: 1.75, plas: 2, Iron: 3 * FER_PAR_FIL }, module: 180, machines: '6 faconneuses + 24 constructeurs de fil + 5 raffineries de lingots purs' },
  { id: 'hmf', sort: 'hmf', nom: 'cadres lourds', par: { cmo: 8 / 3, pen: 10 / 3, tuy: 12, Stone: 11 }, module: 16.875, machines: '6 faconneuses + 2 raffineries de beton' },
  { id: 'vfw', sort: 'vfw', nom: 'cadres polyvalents', par: { cmo: 0.5, pmo: 3, cao: 4 }, module: 45, machines: '6 faconneuses' },
  // --- niveau 2
  { id: 'men', sort: 'men', nom: 'moteurs modulaires', par: { mot: 2, cao: 15, pin: 2 }, module: 6, machines: '6 faconneuses' },
  { id: 'cool', sort: 'cool', nom: 'systemes de refroidissement', par: { ds: 2, mot: 0.5, Nitrogen: 12 }, module: 30, machines: '6 melangeurs' },
  { id: 'tcr', sort: 'tcr', nom: 'cristaux temporels', par: { Coal: 20, ptf: 4 / 3 }, module: 30, machines: '1 collisionneur de diamants + 5 convertisseurs' },
  // charbon converti du calcaire (utilisateur, 20/11/2026 : « go pour 1 » : le convertisseur du plan, ecarte au premier
  // essai, rend 4 M points/min) : Coal (Limestone) 360 calcaire + 10 SAM reanimee -> 120 charbon par convertisseur
  { id: 'tcrc', sort: 'tcr', nom: 'cristaux temporels (charbon converti du calcaire)', par: { Stone: 60, rsam: 5 / 3, ptf: 4 / 3 }, module: 30, machines: '5 convertisseurs de charbon + 1 collisionneur de diamants + 5 convertisseurs' },
  { id: 'sup', sort: 'sup', nom: 'supercalculateurs', par: { ord: 3, em: 1, bat: 10, Iron: 25 * FER_PAR_FIL }, module: 14.4, machines: '6 faconneuses + 16 constructeurs de fil + 4 raffineries de lingots purs' },
  { id: 'acu', sort: 'acu', nom: 'unites de controle adaptatives', par: { caw: 5, pcb: 5, hmf: 1, ord: 2 }, module: 6, machines: '6 faconneuses' },
  { id: 'mfg', sort: 'mfg', nom: 'generateurs de champ magnetique', par: { vfw: 2.5, em: 1 }, module: 6, machines: '6 assembleuses' },
  { id: 'alu', sort: 'alu', nom: 'lingots d\'aluminium', par: { Bauxite: 1, coke: 0.4 }, module: 600, machines: '3 raffineries d\'alumine + 4 de chutes + 20 fonderies' },
  { id: 'aluc', sort: 'alu', nom: 'lingots d\'aluminium (bauxite convertie du caterium)', par: { Gold: 1.25, rsam: 1 / 12, coke: 0.4 }, module: 600, machines: '5 convertisseurs + 3 raffineries d\'alumine + 4 de chutes + 20 fonderies' },
  // --- niveau 3
  { id: 'ads', sort: 'ads', nom: 'systemes directeurs d\'assemblage', par: { acu: 2, sup: 1 }, module: 4.5, machines: '6 assembleuses + broyeur', points: { ads: 500176 } },
  { id: 'rcu', sort: 'rcu', nom: 'unites de controle radio', par: { alu: 64 / 3, Copper: 64 / 15, osc: 0.5, ord: 1 }, module: 15, machines: '6 faconneuses + 3 assembleuses de boitiers + 5 raffineries de lingots de cuivre' },
  { id: 'ffr', sort: 'ffr', nom: 'cadres fusionnes', par: { hmf: 1, alu: 50, nit: 8, fuel: 10 }, module: 18, machines: '6 melangeurs' },
  { id: 'pn2', sort: 'pn2', nom: 'azote emballe', par: { alu: 1, Nitrogen: 4 }, module: 60, machines: '1 constructeur de reservoirs + 1 emballeuse' },
  { id: 'fic', sort: 'fic', nom: 'trigons de ficsite', par: { alu: 4 / 3, rsam: 2 / 3 }, module: 90, machines: '1 convertisseur + 3 constructeurs' },
  // --- niveaux 4 a 6
  { id: 'pcc', sort: 'pcc', nom: 'cubes de conversion de pression', par: { ffr: 1, rcu: 2 }, module: 6, machines: '6 assembleuses' },
  { id: 'tme', sort: 'tmo', nom: 'moteurs turbo (electriques)', par: { mot: 7 / 3, rcu: 3, em: 5 / 3, rot: 7 / 3 }, module: 16.875, machines: '6 faconneuses' },
  { id: 'tmp', sort: 'tmo', nom: 'moteurs turbo (a pression)', par: { mot: 2, pcc: 0.5, pn2: 12, sta: 4 }, module: 11.25, machines: '3 faconneuses' },
  { id: 'tpr', sort: 'tpr', nom: 'fusees a propulsion thermique', par: { men: 2.5, tmo: 1, cool: 3, ffr: 1 }, module: 6, machines: '6 faconneuses' },
  // --- bloc quantique (un propulseur balistique + 1,75 serveur IA par unite : le residu de matiere noire des encodeurs
  // nourrit les pieges a matiere noire, boucle fermee seulement a ce rapport, celui du plan) ; pieces de projet au broyeur
  { id: 'qua', sort: 'qua', nom: 'bloc quantique (propulseurs balistiques + serveurs IA)', par: { tcr: 45, sup: 1.75, fic: 26.25, mfg: 1.75, osc: 3.75, alc: 33.75, pla: 50, Stone: 150, pou: 100, pcc: 0.5, tpr: 1 }, module: 4,
    machines: '4 faconneuses de propulseurs + 2 encodeurs de serveurs + 3 de processeurs + 3 d\'oscillateurs de superposition + 5 collisionneurs de matiere noire + 4 de pate nucleaire + 4 convertisseurs de matiere photonique + 2 faconneuses de cellules de singularite + 5 raffineries de beton + broyeur',
    points: { bwd: 2895334, aies: 1.75 * 597652 } },
];
// objets : nom affiche, fluide (quai fluide 896,5 m3/min), Desc du jeu pour la pile (piles.json)
const OBJETS = {
  Iron: ['minerai de fer', 0, 'Desc_OreIron_C'], Copper: ['minerai de cuivre', 0, 'Desc_OreCopper_C'], Gold: ['minerai de caterium', 0, 'Desc_OreGold_C'],
  Stone: ['calcaire', 0, 'Desc_Stone_C'], Coal: ['charbon', 0, 'Desc_Coal_C'], SAM: ['SAM', 0, 'Desc_SAMOre_C'], Bauxite: ['bauxite', 0, 'Desc_OreBauxite_C'],
  Sulfur: ['soufre', 0, 'Desc_Sulfur_C'], Oil: ['petrole', 1], Nitrogen: ['azote', 1],
  tuy: ['tuyaux en fer', 0, 'Desc_SteelPipe_C'], pla: ['plaques de fer', 0, 'Desc_IronPlate_C'], pcb: ['cartes de circuits', 0, 'Desc_CircuitBoard_C'],
  pen: ['poutres enrobees', 0, 'Desc_SteelPlateReinforced_C'], rot: ['rotors', 0, 'Desc_Rotor_C'], sta: ['stators', 0, 'Desc_Stator_C'],
  can: ['canisters', 0, 'Desc_FluidCanister_C'], cao: ['caoutchouc', 0, 'Desc_Rubber_C'], rip: ['plaques renforcees', 0, 'Desc_IronPlateReinforced_C'],
  cal: ['calcaire', 0, 'Desc_Stone_C'], mcu: ['minerai de cuivre', 0, 'Desc_OreCopper_C'],
  em: ['barres EM', 0, 'Desc_ElectromagneticControlRod_C'], osc: ['oscillateurs', 0, 'Desc_CrystalOscillator_C'], caw: ['cablage automatise', 0, 'Desc_SpaceElevatorPart_3_C'],
  cmo: ['cadres modulaires', 0, 'Desc_ModularFrame_C'], pin: ['plaquage intelligent', 0, 'Desc_SpaceElevatorPart_1_C'], mot: ['moteurs', 0, 'Desc_Motor_C'],
  ord: ['ordinateurs', 0, 'Desc_Computer_C'], alc: ['toles alclad', 0, 'Desc_AluminumPlate_C'], ds: ['dissipateurs', 0, 'Desc_AluminumPlateReinforced_C'],
  plas: ['plastique', 0, 'Desc_Plastic_C'], pou: ['poudre de cuivre', 0, 'Desc_CopperDust_C'], pmo: ['poutres moulees', 0, 'Desc_SteelPlate_C'],
  rsam: ['SAM reanimee', 0], coke: ['coke de petrole', 0, 'Desc_PetroleumCoke_C'], ptf: ['turbocarburant emballe', 0], fuel: ['carburant', 1], nit: ['acide nitrique', 1],
  bat: ['batteries', 0], hmf: ['cadres lourds', 0], vfw: ['cadres polyvalents', 0], men: ['moteurs modulaires', 0], cool: ['systemes de refroidissement', 0],
  tcr: ['cristaux temporels', 0], sup: ['supercalculateurs', 0], acu: ['unites de controle adaptatives', 0], mfg: ['generateurs de champ magnetique', 0],
  alu: ['lingots d\'aluminium', 0, 'Desc_AluminumIngot_C'], ads: ['systemes directeurs d\'assemblage', 0], rcu: ['unites de controle radio', 0], ffr: ['cadres fusionnes', 0],
  pn2: ['azote emballe', 0], fic: ['trigons de ficsite', 0], pcc: ['cubes de conversion de pression', 0], tmo: ['moteurs turbo', 0], tpr: ['fusees a propulsion thermique', 0],
  qua: ['pieces de projet (bloc quantique)', 0],
};
// piles des objets absents de piles.json : HARDCODE (estimation) des tailles de pile du jeu 1.0, a relire en jeu
// (fg.js dump d'un Desc) avant de compter les quais au plus juste ; seules comptent celles < 100 (plafond du quai < 1 600)
const PILES_HAUT = { bat: 100, hmf: 50, vfw: 50, men: 50, cool: 100, tcr: 100, sup: 50, acu: 50, mfg: 50, ads: 50, rcu: 50, ffr: 50, pn2: 100, fic: 500, pcc: 50, tmo: 50, tpr: 50, rsam: 100, ptf: 100 };
// modules lies a un gisement (intrant brut lourd sur place : SAM, petrole, azote, charbon, calcaire converti, bauxite,
// caterium) : exemptes de l'ouverture de poles industriels du haut (passe-haut.js, regroupement des chaines, 20/11/2026)
const BRUTS = new Set(['rsam', 'coke', 'ptf', 'fuel', 'nit', 'cool', 'pn2', 'tcr', 'tcrc', 'alu', 'aluc']);
for (const m of MODULES) m.brut = BRUTS.has(m.id);
function niveaux() {
  const prodPar = {}; for (const m of MODULES) (prodPar[m.sort] = prodPar[m.sort] || []).push(m);
  const nm = {}; const ni = (i, pile = new Set()) => { if (!prodPar[i]) return 0; if (pile.has(i)) throw new Error('boucle ' + i); pile.add(i); const v = Math.max(...prodPar[i].map((m) => nivM(m, pile))); pile.delete(i); return v; };
  const nivM = (m, pile = new Set()) => { if (nm[m.id] == null) nm[m.id] = 1 + Math.max(0, ...Object.keys(m.par).map((i) => ni(i, pile))); return nm[m.id]; };
  for (const m of MODULES) m.niveau = nivM(m);
  return MODULES;
}
module.exports = { MODULES: niveaux(), OBJETS, PILES_HAUT, FER_PAR_FIL, FER_PAR_PLAQUE };
if (require.main === module) for (const m of MODULES) console.log(m.niveau, m.id.padEnd(5), m.nom, JSON.stringify(m.par));
