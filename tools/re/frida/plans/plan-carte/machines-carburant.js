// Machines du demi-module de carburant pour fusees (utilisateur, 25/11/2026 : « 15 modules de carburant c'est bcp plus que 60
// machines », « les modules sont bien determines, on a pas besoin du jeu pour ca »). Jusqu'ici le libelle du type disait
// « demi-module de carburant (machines non relevees) + n raffineries de caoutchouc residuel » : seules ces raffineries etaient
// comptees (4 machines par module). La chaine se deduit des debits du demi-module (PROD.RF de passe-modules.js) et des recettes
// du jeu (data/gameData.json, debit d'une machine a 100 %) :
//   - l'azote fixe le carburant nitro (Nitro Rocket Fuel) ; le reste du carburant pour fusees vient de Rocket Fuel
//     (turbocarburant + acide nitrique) ;
//   - turbocarburant : Turbo Blend Fuel ; carburant : Diluted Fuel ; coke : Petroleum Coke ; residu lourd et resine : Heavy Oil
//     Residue ; resine en caoutchouc : Residual Rubber ;
//   - acide nitrique fait sur place (une-passe-donnees.js) : Nitric Acid, plaques Iron Plate, lingots Pure Iron Ingot.
// Controle : petrole, soufre, charbon, acide, charbon compacte et resine retrouves = ceux de PROD.RF (1 % pres).
// Generateurs (a 250 %, carburant brule sur place) donnes entre parentheses : hors du compte des machines, comme pour les
// autres types, qui ne comptent que leurs machines de production.
//   require : composition(RF) -> { libelle, machines, generateurs, n }
//   node machines-carburant.js <donnees.json> [...]   remplace machines et libelle du type carb|rf, rien d'autre
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const GD = require('C:/Users/nicolasv/satisfactory-toolkit/data/gameData.json');
const liste = (x) => (Array.isArray(x) ? x : Object.values(x));
const RECETTE = new Map(liste(GD.recipes).map((r) => [r.className, r]));
const D = (c) => 'Desc_' + c + '_C';
// debit par minute d'un objet (entree ou sortie) d'une recette, pour une machine a 100 %
const parMin = (cls, c) => {
  const r = RECETTE.get(cls), x = r && [...r.ingredients, ...r.products].find((i) => i.item === D(c));
  if (!x) throw new Error('recette ' + cls + ' sans ' + c);
  return x.amount * 60 / r.time;
};
// « n nom (derniere a p %) » pour n machines (meme ecriture que recette() de une-passe-donnees.js)
const txt = (nom, n) => { const k = Math.ceil(n - 1e-4), r = Math.round((n - (k - 1)) * 100); return { k, txt: k + ' ' + nom + (k > 0 && r < 100 ? ' (derniere a ' + r + ' %)' : '') }; };
// HARDCODE (regle de l'utilisateur : generateurs toujours a 250 %) : surcadencage des generateurs
const SURCADENCE = 2.5;

function composition(RF) {
  const NI = 'Recipe_Alternate_RocketFuel_Nitro_C', RK = 'Recipe_RocketFuel_C', TB = 'Recipe_Alternate_TurboBlendFuel_C';
  const DF = 'Recipe_Alternate_DilutedFuel_C', PC = 'Recipe_PetroleumCoke_C', HR = 'Recipe_Alternate_HeavyOilResidue_C';
  const RR = 'Recipe_ResidualRubber_C', NA = 'Recipe_NitricAcid_C', IP = 'Recipe_IronPlate_C', PI = 'Recipe_Alternate_PureIronIngot_C';
  const u = RF.unite, P = RF.par;
  const n = {};
  n.nitro = P.Nitrogen / parMin(NI, 'NitrogenGas');
  n.fusee = (u - n.nitro * parMin(NI, 'RocketFuel')) / parMin(RK, 'RocketFuel');
  n.turbo = n.fusee * parMin(RK, 'LiquidTurboFuel') / parMin(TB, 'LiquidTurboFuel');
  n.dilue = (n.nitro * parMin(NI, 'LiquidFuel') + n.turbo * parMin(TB, 'LiquidFuel')) / parMin(DF, 'LiquidFuel');
  n.coke = n.turbo * parMin(TB, 'PetroleumCoke') / parMin(PC, 'PetroleumCoke');
  n.residu = (n.turbo * parMin(TB, 'HeavyOilResidue') + n.dilue * parMin(DF, 'HeavyOilResidue') + n.coke * parMin(PC, 'HeavyOilResidue')) / parMin(HR, 'HeavyOilResidue');
  const resine = n.residu * parMin(HR, 'PolymerResin');
  n.caoutchouc = resine / parMin(RR, 'PolymerResin');
  const acide = n.fusee * parMin(RK, 'NitricAcid');
  n.acide = acide / parMin(NA, 'NitricAcid');
  n.plaques = n.acide * parMin(NA, 'IronPlate') / parMin(IP, 'IronPlate');
  n.lingots = n.plaques * parMin(IP, 'IronIngot') / parMin(PI, 'IronIngot');
  const trouve = {
    Oil: n.residu * parMin(HR, 'LiquidOil'), Sulfur: n.nitro * parMin(NI, 'Sulfur') + n.turbo * parMin(TB, 'Sulfur'), Coal: n.nitro * parMin(NI, 'Coal'),
    Acide: acide, cc: n.nitro * parMin(NI, 'CompactedCoal') + n.fusee * parMin(RK, 'CompactedCoal'), resine,
  };
  const attendu = { Oil: P.Oil, Sulfur: P.Sulfur, Coal: P.Coal, Acide: P.Acide, cc: RF.sorties.cc, resine: RF.sorties.resine };
  for (const [k, v] of Object.entries(attendu)) if (Math.abs(trouve[k] - v) > 0.01 * v) throw new Error('demi-module de carburant : ' + k + ' ' + trouve[k].toFixed(2) + ' par les recettes, ' + v + ' dans PROD.RF');
  const gen = liste(GD.generators).find((g) => g.className === 'Desc_GeneratorFuel_C'), rf = liste(GD.items).find((i) => i.className === 'Desc_RocketFuel_C');
  const generateurs = Math.ceil(u / (gen.powerProduction / rf.energyValue * 60 * SURCADENCE) - 1e-6);
  const L = [
    txt('raffineries de residu lourd', n.residu), txt('raffineries de coke de petrole', n.coke), txt('melangeurs de carburant dilue', n.dilue),
    txt('melangeurs de turbocarburant', n.turbo), txt('melangeurs de carburant nitro', n.nitro), txt('melangeurs de carburant pour fusees', n.fusee),
    txt('raffineries de caoutchouc residuel', n.caoutchouc), txt('melangeurs d\'acide nitrique', n.acide), txt('constructeurs de plaques', n.plaques),
    txt('raffineries de lingots purs', n.lingots),
  ].filter((x) => x.k > 0);
  return { libelle: L.map((x) => x.txt).join(' + ') + ' (et ' + generateurs + ' generateurs a 250 %, hors compte)', machines: L.reduce((a, x) => a + x.k, 0), generateurs, n };
}

if (require.main === module) {
  const tpm = fs.readFileSync(S + 'passe-modules.js', 'utf8');
  const PROD = Function('arg', '"use strict"; return (' + tpm.slice(tpm.indexOf('const PROD = {') + 13, tpm.indexOf('\n};', tpm.indexOf('const PROD = {')) + 2) + ');')((n, d) => d);
  const c = composition(PROD.RF);
  console.log('demi-module de', PROD.RF.unite, 'm3/min :', c.machines, 'machines :', c.libelle);
  for (const f of process.argv.slice(2)) {
    const p = /[\\/]/.test(f) ? f : S + f, J = JSON.parse(fs.readFileSync(p, 'utf8')), t = J.types['carb|rf'];
    if (!t) { console.log(f, ': pas de type carb|rf'); continue; }
    // les donnees doivent venir du meme demi-module : debit et petrole, soufre, charbon par unite
    if (t.module !== PROD.RF.unite || ['Oil', 'Sulfur', 'Coal'].some((i) => Math.abs(t.par[i] * t.module - PROD.RF.par[i]) > 0.5)) throw new Error(f + ' : le type carb|rf ne correspond pas a PROD.RF');
    const avant = t.machines;
    t.machines = c.machines; t.libelle = c.libelle;
    fs.writeFileSync(p, JSON.stringify(J));
    console.log(f, ': carburant pour fusees', avant, '->', c.machines, 'machines par module');
  }
}
module.exports = { composition };
