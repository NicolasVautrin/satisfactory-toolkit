// Donnees d'un plan corrigees pour le fer de l'acide nitrique, SANS regenerer le reste (utilisateur, 22/11/2026 : « le module
// acide doit utiliser le minerai de fer en intrant », « est-ce qu'il faut relancer le plan depuis le debut ou seul le juge
// suffit ? », « go » pour le juge seul) : une-passe-donnees.js relirait l'usine actuelle (gisements et puits exploites depuis,
// pris pour occupes) ; ici on ne touche qu'a ce que la correction change, positions et exemplaires gardes (la solution du plan
// les designe par leur rang) :
//   - module d'acide nitrique (sortie nit) : minerai de fer (FER_PAR_PLAQUE / 3 par acide) au lieu de plaques ; nombre de
//     machines garde (l'etalement du juge en depend : les modules ne doivent pas bouger) ;
//   - carburant pour fusees (carb|rf) : + minerai de l'acide fait dans le module (0,07 acide par carburant, 35 pour 500) ;
//   - modules de plaques : le module ajoute pour l'acide du nucleaire (le dernier, au site nucleaire) devient facultatif
//     (hors bilans de reference, encore utilisable a charge partielle) ; les autres sont ramenes au prorata pour que le
//     surplus de plaques reste celui du plan d'origine (le juge exige les produits nets du plan de reference).
//   node une-passe-fer.js [--de une-passe-ns.json] [--vers une-passe-ns-fer.json]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const { FER_PAR_PLAQUE } = require(S + 'haut-modules.js');
const DE = arg('de', 'une-passe-ns.json'), VERS = arg('vers', 'une-passe-ns-fer.json');
const D = JSON.parse(fs.readFileSync(S + DE, 'utf8'));
const FER_ACIDE = FER_PAR_PLAQUE / 3, ACIDE_RF = 35 / 500;
const bilan = (i) => {
  let off = 0, dem = 0;
  for (const g of D.gisements) if (g.res === i) off += g.q;
  for (const e of D.exemplaires) {
    if (e.facultatif && !e.actif0) continue;
    const t = D.types[e.type];
    if (t.sortie === i) off += e.debit;
    if (t.coproduits && t.coproduits[i]) off += t.coproduits[i] * e.debit;
    if (t.par[i]) dem += t.par[i] * e.debit;
  }
  for (const f of D.fixes) { off += (f.offres || {})[i] || 0; dem += (f.demandes || {})[i] || 0; }
  return { off, dem, net: off - dem };
};
const avant = { pla: bilan('pla'), Iron: bilan('Iron') };
// types
const kNit = Object.keys(D.types).filter((k) => D.types[k].sortie === 'nit'), kRf = Object.keys(D.types).filter((k) => D.types[k].sortie === 'rf');
for (const k of kNit) {
  const t = D.types[k];
  if (!t.par.pla) throw new Error(k + ' : deja corrige ? ' + JSON.stringify(t.par));
  t.par = { Nitrogen: t.par.Nitrogen, Iron: 3 * t.par.pla * FER_ACIDE };      // 1 plaque pour 3 acides
  t.libelle = (t.libelle || '') + ' + 2 constructeurs de plaques + 1 raffinerie de lingots purs (fer en minerai, machines non comptees dans l\'emprise)';
}
for (const k of kRf) { const t = D.types[k]; if (t.par.Iron) throw new Error(k + ' : deja corrige'); t.par.Iron = ACIDE_RF * FER_ACIDE; }
// modules de plaques
const kPla = Object.keys(D.types).find((k) => D.types[k].sortie === 'pla' && /passe2/.test(k));
const pla = D.exemplaires.map((e, i) => ({ e, i })).filter(({ e }) => e.type === kPla);
const nuke = pla[pla.length - 1];
const site = D.fixes.find((f) => f.nom === 'nucleaire' && Math.abs(f.x - nuke.e.x) < 1 && Math.abs(f.y - nuke.e.y) < 1);
if (!site || nuke.i !== D.exemplaires.length - 1) throw new Error('module de plaques du nucleaire introuvable (dernier exemplaire au site nucleaire)');
nuke.e.facultatif = true; nuke.e.actif0 = false;
const apres0 = bilan('pla');
const autres = pla.slice(0, -1), prod = autres.reduce((a, { e }) => a + e.debit, 0);
const cible = prod - (apres0.net - avant.pla.net), f = cible / prod;
for (const { e } of autres) e.debit *= f;
const apres = { pla: bilan('pla'), Iron: bilan('Iron') };
fs.writeFileSync(S + VERS, JSON.stringify(D) + '\n');
const r = (v) => Math.round(v);
console.log('ecrit', VERS, '| acide :', kNit.join(', '), '| carburant :', kRf.join(', '));
console.log('plaques : demande', r(avant.pla.dem), '->', r(apres.pla.dem), '| module du nucleaire (#' + nuke.i + ', ' + r(nuke.e.debit) + ') facultatif | autres modules x', f.toFixed(4), '| surplus', r(avant.pla.net), '->', r(apres.pla.net));
console.log('minerai de fer : demande', r(avant.Iron.dem), '->', r(apres.Iron.dem), '| offre', r(apres.Iron.off));
