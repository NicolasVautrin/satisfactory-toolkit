// Couloir du site nucleaire S165 O195 (couloir est du plan, plan-carte/couloirs-nuke-s165.js, valide le 27/11/2026 ;
// modules de la plaine poses sur la mer au nord : leurs lignes passent par une pile le long des bouts est des bandes).
// Utilisateur, 28/11/2026 : « go pour le couloir ». Trois piles de convoyeurs sur poteaux empilables (pile-convoyeurs.js,
// une ligne par etage, etages de 2 m), poteaux poses en l'air :
//  - tronc : le long de u 175 (y -272 000 du repere du bloc), de v 400 m (x -46 200, pied du plateau) au bout ouest de la
//    bande commune (x -99 600), sens de marche vers l'ouest ; premier etage a +33 m ;
//  - plaine : le long de x -74 700 (v 115 m, a l'est des bandes de la mer), de B4 (y -305 400) au tronc, vers le sud ;
//  - entree : axe central du bloc (x -86 950), du tronc a travers l'ecart de la bande commune jusqu'aux barres de
//    plutonium (y -243 000), vers le sud ; premier etage a +41 m (au-dessus des lignes de la bande a +37 m).
// Les lignes des sources pas encore construites (plateau, gisements et site voisin de la plaine cotiere) partent de tetes
// (fusionneurs, entrees libres) au droit de leur piquage : sud du tronc pour les sources au sud, bout est pour le plateau.
// Sorties : relais poses par ce script, puis lignes jusqu'aux tetes des machines (phase raccords).
// Usage : node nuke-s165-couloir.js <tetes|plans|raccords> [--dry]   puis node pile-convoyeurs.js layouts/pile-s165-<pile>.json
//   axe|colonnes|convoyeurs|verifie. Etat : nuke-s165-couloir-state.json (non versionne). Etiquettes : module:nuke-s165,
//   circuit:nuke-s165-couloir.
'use strict';

const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 'nuke-s165-couloir-state.json'), dry: DRY, nom: 'couloir S165', appel: call });
const { st, save } = P;
const TAG = 'module:nuke-s165';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';

// --- piles (repere du bloc ; z : monde - 17 m) -----------------------------------------------------------------------
// etage e d'une pile de pied b (repere local) : b + 300 + 200 (e - 1)
// tronc c7 (x -73 200) : jonction avec la pile plaine ; c11 (x -84 300) : depart vers la pile entree (26,5 m avant son
// axe : un quart de tour demande de la longueur) ; etages de chaque ligne choisis sur la hauteur de son arrivee (bande a
// +33 / +1 m, tetes des piles a +66 / +70 m, bloc sous ses tetes), memes etages dans les trois piles
const PILES = {
  tronc: { y: -272000, base: 1300, xs: [-46200, -50600, -54800, -58000, -61200, -65200, -69200, -73200, -76400, -79600, -82600, -84300, -86950, -89600, -92300, -94650, -97000, -99600] },
  plaine: { x: -73200, base: 1300, ys: [-304000, -300000, -296000, -292000, -288000, -284300, -280500, -276800, -273400] },
  // ecart de la bande commune a x -86 950, puis x -88 350 entre les accelerateurs A et B (cheminees a +55 m : les lignes du
  // bloc a +57 / +69 m, sous les chainages des tetes U a +71 m)
  entree: { base: 1300, pts: [[-86950, -270600], [-86950, -267000], [-86950, -263400], [-88350, -259800], [-88350, -254800], [-88350, -251000], [-88350, -249000], [-88350, -245200], [-88350, -243000]] },
};
const zEt = (pile, e) => PILES[pile].base + 300 + 200 * (e - 1);
const colLocal = (pile) => { const p = PILES[pile]; return p.pts ? p.pts.map(([x, y]) => ({ x, y })) : p.xs ? p.xs.map((x) => ({ x, y: p.y })) : p.ys.map((y) => ({ x: p.x, y })); };

// --- lignes -------------------------------------------------------------------------------------------------------------
// tronc (colonnes c0 a l'est -> c17 a l'ouest) : id, etage, colonne d'entree, de sortie ; depart : 'tete <cote>' (tete
// posee ici : sud / nord du tronc a la colonne d'entree, ou est du bout est), 'plaine' (venue de la pile plaine) ;
// arrivee : 'relais <cle>' (relais pose ici), 'plaine' / 'entree' (vers cette pile)
// Etages (communs aux trois piles) : bande (+33 / +1 m) en bas ; lignes du bloc vers PuB a +49 / +53 m (sous la ligne des
// granules B a +62 m, x -83 000), vers U1 a +57 / +59 m et +65 / +67 m (au-dessus des accelerateurs, +55 m, a 3 m au
// moins des granules A, x -90 000) ; lignes qui ne vont pas au bloc aux etages restants ; tetes des piles en haut.
const TRONC = [
  ['cuivre-ouest', 1, 6, 17, 'tete sud', 'relais cuivre ouest'],
  ['cuivre-est', 2, 6, 7, 'tete sud', 'relais cuivre est'],
  ['soufre-bande', 3, 0, 7, 'tete est', 'relais soufre bande'],
  ['calcaire', 4, 0, 17, 'tete sud', 'relais calcaire'],
  ['cuivre-plaine', 5, 6, 6, 'tete sud', 'plaine'],
  ['fer', 6, 4, 6, 'tete sud', 'plaine'],
  ['or', 7, 4, 6, 'tete sud', 'plaine'],
  ['alclad', 8, 0, 6, 'tete est', 'plaine'],
  ['ds', 9, 8, 11, 'plaine', 'entree'],
  ['poutres', 11, 4, 11, 'tete sud', 'entree'],
  ['limiteurs', 12, 6, 4, 'plaine', 'relais limiteurs S181'],
  ['soufre-cellules', 13, 0, 11, 'tete est', 'entree'],
  ['rotors', 14, 4, 11, 'tete sud', 'entree'],
  ['quartz-transit', 15, 0, 4, 'tete est', 'relais quartz S181'],
  ['alclad-transit', 16, 0, 4, 'tete est', 'relais alclad S181'],
  ['osc', 17, 0, 11, 'tete est', 'entree'],
  ['em', 18, 8, 11, 'plaine', 'entree'],
  ['osc-transit', 19, 0, 4, 'tete est', 'relais osc S181'],
  ['lca-1', 20, 8, 10, 'plaine', 'relais lca Q1'],
  ['lca-2', 21, 8, 14, 'plaine', 'relais lca Q2'],
  ['quartz', 22, 0, 16, 'tete est', 'relais quartz'],
  ['silice-calcaire', 23, 0, 16, 'tete sud', 'relais silice calcaire'],
  ['calcaire-B', 24, 4, 16, 'tete sud', 'relais calcaire B'],
  // uranium (29/11/2026, utilisateur : « pourquoi tu n'utilises pas le couloir existant ? ») : etage 25 au sommet du
  // tronc (+64 m), tete au nord de c0 (descente du bout sud du tronc de S113), vers l'entree ; la place reservee sous le
  // tronc (couloir du 27/11) est prise par l'acide et les arrivees de la plaine
  ['uranium', 25, 0, 11, 'tete nord', 'entree'],
];
// plaine (c0 au nord, B4 -> c8 au sud, contre le tronc) : vers le nord (contre-sens) les intrants des bandes, vers le sud
// les produits ; depart 'tronc' / arrivee 'tronc' : ligne chainee au tronc
const PLAINE = [
  ['cuivre-plaine', 5, 8, 3, 'tronc', 'relais cuivre B3'],
  // fer : sortie par c7 (contre-sens, vers le nord). Entree et sortie par c8 : ligne sans sens, prise dans le sens de la
  // pile (vers le sud), arrivee du tronc et depart vers B1 en crochet (releve par courbes.js le 28/11/2026, refait)
  ['fer', 6, 8, 7, 'tronc', 'relais fer B1'],
  ['or', 7, 8, 1, 'tronc', 'relais or B4'],
  ['alclad', 8, 8, 5, 'tronc', 'relais alclad'],
  ['ds', 9, 6, 8, 'relais ds', 'tronc'],
  ['limiteurs', 12, 4, 8, 'relais limiteurs', 'tronc'],
  ['em', 18, 6, 8, 'relais em', 'tronc'],
  ['lca-1', 20, 2, 8, 'relais lca 1', 'tronc'],
  ['lca-2', 21, 2, 8, 'relais lca 2', 'tronc'],
];
// entree (c0 au nord, contre le tronc -> c8 au sud) : tetes du bloc, par un relais a cote de l'axe puis une ligne jusque
// sous la tete et un ascenseur
const ENTREE = [
  ['ds', 9, 0, 7, 'tronc', 'relais ds PuB'],
  ['poutres', 11, 0, 7, 'tronc', 'relais poutres PuB'],
  ['soufre-cellules', 13, 0, 3, 'tronc', 'relais soufre U1c'],
  ['rotors', 14, 0, 4, 'tronc', 'relais rotors U1b'],
  ['osc', 17, 0, 4, 'tronc', 'relais osc U1b'],
  ['em', 18, 0, 4, 'tronc', 'relais em U1b'],
  // uranium : etage 25 jusqu'a c2, relais a l'est de la racine de l'arbre (uranium-s165.js racine : relais sous la racine,
  // ascenseur de 36 m dans son entree arriere)
  ['uranium', 25, 0, 2, 'tronc', 'relais uranium'],
];
// --- tetes et relais (repere du bloc) -------------------------------------------------------------------------------
// tete d'une ligne du tronc : fusionneur a l'etage de la ligne, sortie vers la colonne d'entree ; sud : 10 m au sud, sortie
// au nord ; nord : 10 m au nord ; est : sur l'axe a l'est du bout est, decalees de 5 m par ligne (etages differents)
function teteTronc(l, rang) {
  const [id, e, ent, , dep] = l, c = colLocal('tronc')[ent], z = zEt('tronc', e);
  // tetes d'une meme colonne decalees de 5 m vers l'est (etages a 2 m : les boites souples se recouvriraient)
  if (dep === 'tete sud') return { key: 'tete ' + id, at: { x: c.x + 500 * rang, y: c.y + 1000, z }, cap: CAP.N, out: 'N' };
  if (dep === 'tete nord') return { key: 'tete ' + id, at: { x: c.x + 500 * rang, y: c.y - 1000, z }, cap: CAP.S, out: 'S' };
  return { key: 'tete ' + id, at: { x: c.x + 1000 + 500 * rang, y: c.y, z }, cap: CAP.O, out: 'O' };
}
// relais d'arrivee (cle -> position, cap = sens de sortie ; l'entree par un cote ou par l'arriere)
// spl : repartiteur (un intrant partage entre les deux etages d'une bande)
const RELAIS = {
  // tronc
  'relais cuivre ouest': { at: { x: -100600, y: -268400, z: 1600 }, cap: CAP.E },
  'relais cuivre est': { at: { x: -74000, y: -270400, z: 1800 }, cap: CAP.S },
  // x -75 000 : a 6 m de l'ascenseur du cuivre de Q1 (x -75 600, y -269 700, de +1 a +48 m)
  'relais soufre bande': { at: { x: -75000, y: -270400, z: 2000 }, cap: CAP.S },
  'relais calcaire': { at: { x: -101000, y: -270000, z: 2200 }, cap: CAP.S },
  'relais limiteurs S181': { at: { x: -60200, y: -270400, z: 3800 }, cap: CAP.S },
  'relais quartz S181': { at: { x: -62200, y: -270400, z: 4400 }, cap: CAP.S },
  'relais alclad S181': { at: { x: -63000, y: -270400, z: 4600 }, cap: CAP.S },
  'relais osc S181': { at: { x: -63800, y: -270400, z: 5200 }, cap: CAP.S },
  'relais quartz': { at: { x: -98000, y: -269600, z: 4900 }, cap: CAP.E },
  'relais silice calcaire': { at: { x: -98400, y: -269600, z: 5300 }, cap: CAP.E },
  'relais calcaire B': { at: { x: -99400, y: -269600, z: 5300 }, cap: CAP.E },
  'relais lca Q1': { at: { x: -83600, y: -269600, z: 5300 }, cap: CAP.E },
  'relais lca Q2': { at: { x: -93300, y: -269600, z: 5300 }, cap: CAP.E },
  // plaine : intrants (sorties de la pile, entree par l'est) et produits (departs vers la pile, sortie a l'est)
  'relais cuivre B3': { at: { x: -74400, y: -295000, z: 2400 }, cap: CAP.O, spl: true },
  'relais fer B1': { at: { x: -76800, y: -277000, z: 2600 }, cap: CAP.O, spl: true },
  'relais or B4': { at: { x: -74400, y: -304000, z: 2800 }, cap: CAP.O, spl: true },
  'relais alclad': { at: { x: -76000, y: -288600, z: 3000 }, cap: CAP.O },
  // (limiteurs et dissipateurs : relais au pied d'un ascenseur vertical depuis leur ligne a +65 / +71 m)
  'relais limiteurs': { at: { x: -75600, y: -289600, z: 3800 }, cap: CAP.E },
  'relais ds': { at: { x: -75600, y: -284300, z: 3200 }, cap: CAP.E },
  'relais em': { at: { x: -74400, y: -283400, z: 5000 }, cap: CAP.E },
  'relais lca 1': { at: { x: -74400, y: -297600, z: 5400 }, cap: CAP.E },
  'relais lca 2': { at: { x: -74400, y: -298400, z: 5600 }, cap: CAP.E },
  // entree : relais d'ou partent les lignes vers les tetes du bloc (ascenseur sous la tete)
  'relais soufre U1c': { at: { x: -89300, y: -257005, z: 4000 }, cap: CAP.O },
  'relais rotors U1b': { at: { x: -89300, y: -253305, z: 4200 }, cap: CAP.O },
  'relais osc U1b': { at: { x: -89300, y: -251800, z: 4000 }, cap: CAP.O },
  'relais em U1b': { at: { x: -89300, y: -252605, z: 5000 }, cap: CAP.O, spl: true },
  'relais ds PuB': { at: { x: -86400, y: -242995, z: 3200 }, cap: CAP.E },
  'relais poutres PuB': { at: { x: -86400, y: -243695, z: 3600 }, cap: CAP.E },
  // racine de l'arbre de l'uranium en (-86 300 ; -261 000 ; +100 m), entree arriere au nord : relais a l'aplomb de son
  // entree, a l'etage 25, sortie au nord (ascenseur de 36 m dans l'entree de la racine) ; la ligne de l'entree y arrive
  // directement par son cote ouest (utilisateur, 29/11/2026 : « je comprends pas le decrochage que tu effectues avant
  // d'arriver sur le lift final » : un relais intermediaire a l'est faisait un aller-retour)
  'relais uranium': { at: { x: -86300, y: -261100, z: 6400 }, cap: CAP.N },};
// lignes du plan de la carte portees (champ « plan » des plans de pile, plan.js) : reprises des plans ecrits, et lignes
// neuves
const DECL = { uranium: ['Uranium:S52O76>S165O195'] };

module.exports = { PILES, TRONC, PLAINE, ENTREE, RELAIS, zEt, colLocal, teteTronc };

// --- raccords : relais des piles <-> tetes des machines -----------------------------------------------------------------
const lireEtat = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const pileState = (nom) => lireEtat('nuke-s165-' + nom + '-pile-state.json');
const tete = (nom, f, der) => { const s = pileState(nom), n = Object.keys(s.parts).filter((k) => k.startsWith('arrivee ' + f + ' pile ')).length; return s.parts['arrivee ' + f + ' pile ' + (der ? n - 1 : 0)]; };
async function sortiePile(nom) {
  const s = pileState(nom);
  for (const k of Object.keys(s.parts).filter((x) => x.startsWith('collecteur'))) if ((await call('connections', s.parts[k])).some((c) => c.direction === 'output' && !c.connected)) return s.parts[k];
  throw new Error(nom + ' : aucune sortie libre au collecteur');
}
const COM = () => lireEtat('nuke-s165-communes-state.json').actors, PLA = () => lireEtat('nuke-s165-plaine-state.json').actors;
// Lignes (repere du bloc) :
//  - produits de la plaine -> relais de la pile plaine : barres EM (sortie est du collecteur, quart de tour vers y -283 400,
//    9 m au sud des collecteurs de B2, +65 m), dissipateurs (+65 m -> ascenseur -> +49 m), quickwire B en bout d'arrivee 1
//    (caterium) -> repartiteur -> deux lignes vers Q1 et Q2, limiteurs IA en bout d'arrivee 1 des barres EM (+71 m ->
//    ascenseur -> +55 m) ;
//  - relais de la pile plaine -> tetes de minerai des bandes : un repartiteur par bande, etage haut par une courte
//    descente, etage bas par un ascenseur ; toles alclad -> sous l'arrivee 0 des dissipateurs ;
//  - relais du tronc -> tetes de la bande commune, des piles de silice et de quickwire ;
//  - relais de la pile entree -> sous les tetes du bloc (U1c, U1b par l'est ; PuB par l'ouest), ascenseur ; barres EM :
//    repartiteur, branche vers PuB le long de x -89 300 a +67 m puis vers l'est a 8 m au nord des tetes de PuB.
function raccords(T) {
  const { trajet, lien } = T, Rl = (k) => P.A(k);
  return {
    async plaine() {
      await trajet('em plaine', await sortiePile('barres-em'), 'E', [{ x: -81800, y: -283400, z: 4800 }, { x: -78000, y: -283400, z: 4900 }], Rl('relais em'), 'O', { dir0: 'S' });
      await trajet('ds plaine', await sortiePile('dissipateurs'), 'E', [{ x: -75600, y: -284300, z: 4800 }], Rl('relais ds'), 'N', { finLift: true });
      const SL = await P.build('lca SL', REC.splitter, { x: -84000, y: -297600, z: 5300 }, CAP.E, AIR);
      await lien('lca quickwire-B > SL', tete('quickwire-B', 1, true), 'E', SL, 'O');
      await trajet('lca 1', SL, 'E', [{ x: -79200, y: -297600, z: 5300 }], Rl('relais lca 1'), 'O');
      await trajet('lca 2', SL, 'N', [{ x: -84000, y: -298400, z: 5300 }, { x: -79200, y: -298400, z: 5400 }], Rl('relais lca 2'), 'O');
      await trajet('limiteurs plaine', tete('barres-em', 1, true), 'E', [{ x: -82600, y: -289600, z: 5300 }, { x: -75600, y: -289600, z: 5300 }], Rl('relais limiteurs'), 'N', { dir0: 'N', finLift: true });
    },
    async bandes() {
      const pl = PLA();
      for (const [cle, rel, b, nomTete, zh] of [['cuivre B3', 'relais cuivre B3', -293600, 'B3', 'cuivre'], ['fer B1', 'relais fer B1', -275600, 'B1', 'fer'], ['or B4', 'relais or B4', -302600, 'B4', 'caterium']]) {
        const S = Rl(rel), r = RELAIS[rel].at, ybas = b, yhaut = nomTete === 'B4' ? -305400 : nomTete === 'B3' ? -296400 : -278400;
        await trajet(cle + ' bas', S, 'S', [{ x: r.x, y: ybas, z: r.z }, { x: r.x, y: ybas, z: -1600 }], pl[nomTete + ' bas minerai ' + zh + ' tete'], 'E');
        const haut = [{ x: r.x, y: yhaut, z: r.z }, { x: r.x, y: yhaut, z: 1600 }].concat(nomTete === 'B4' ? [{ x: -79400, y: yhaut, z: 1600 }] : []);
        await trajet(cle + ' haut', S, 'N', haut, pl[nomTete + ' haut minerai ' + zh + ' tete'], 'E');
      }
      await trajet('alclad dissipateurs', Rl('relais alclad'), 'O', [{ x: -78200, y: -288600, z: 3000 }], tete('dissipateurs', 0), 'O', { finLift: true });
    },
    async communes() {
      const c = COM();
      await lien('cuivre ouest > tete', Rl('relais cuivre ouest'), 'E', c['haut minerai cuivre tete'], 'O');
      await trajet('cuivre est', Rl('relais cuivre est'), 'S', [{ x: -74000, y: -265600, z: 1800 }, { x: -74000, y: -265600, z: -1600 }], c['bas minerai cuivre tete'], 'E');
      await trajet('soufre bande', Rl('relais soufre bande'), 'S', [{ x: -75000, y: -268400, z: 2000 }], c['haut soufre tete'], 'E');
      await trajet('calcaire', Rl('relais calcaire'), 'S', [{ x: -101000, y: -265600, z: 2200 }, { x: -101000, y: -265600, z: -1600 }], c['bas calcaire tete'], 'O');
      await lien('quartz > silice', Rl('relais quartz'), 'E', tete('silice', 0), 'O');
      await lien('calcaire B > silice calcaire', Rl('relais calcaire B'), 'E', Rl('relais silice calcaire'), 'O');
      await lien('silice calcaire > silice', Rl('relais silice calcaire'), 'E', tete('silice', 1), 'O');
      await lien('lca Q1 > tete', Rl('relais lca Q1'), 'E', tete('quickwire-Q1', 1), 'O');
      await lien('lca Q2 > tete', Rl('relais lca Q2'), 'E', tete('quickwire-Q2', 1), 'O');
    },
    async bloc() {
      await trajet('soufre U1c', Rl('relais soufre U1c'), 'O', [{ x: -91400, y: -257005, z: 4000 }], tete('U1c', 2), 'O', { finLift: true });
      await trajet('rotors U1b', Rl('relais rotors U1b'), 'O', [{ x: -90800, y: -253305, z: 4200 }], tete('U1b', 2), 'O', { finLift: true });
      await trajet('osc U1b', Rl('relais osc U1b'), 'O', [{ x: -91600, y: -251800, z: 4000 }, { x: -91600, y: -252605, z: 4000 }], tete('U1b', 1), 'O', { finLift: true });
      await trajet('em U1b', Rl('relais em U1b'), 'O', [{ x: -90400, y: -252605, z: 5000 }], tete('U1b', 0), 'O', { finLift: true });
      await trajet('em PuB', Rl('relais em U1b'), 'S', [{ x: -89300, y: -248500, z: 5000 }, { x: -89300, y: -244500, z: 5000 }, { x: -79200, y: -244500, z: 5000 }, { x: -79200, y: -243695, z: 5000 }], tete('PuB', 1), 'E', { finLift: true });
      await trajet('poutres PuB', Rl('relais poutres PuB'), 'E', [{ x: -83400, y: -243695, z: 3600 }, { x: -80400, y: -243695, z: 3600 }], tete('PuB', 0), 'E', { finLift: true });
      await trajet('ds PuB', Rl('relais ds PuB'), 'E', [{ x: -82600, y: -242995, z: 3200 }, { x: -79600, y: -242995, z: 3200 }], tete('PuB', 2), 'E', { finLift: true });
    },
  };
}
// relais deplaces ou remplaces le 28/11/2026 (pieces posees par ce script, avant tout convoyeur) : demontes, la phase
// tetes les repose
const PERIMES = (process.argv[3] || '').split(',').filter(Boolean);

if (require.main === module) {
  const ph = process.argv[2];
  const PH = {
    // tetes du tronc et relais d'arrivee du tronc (le reste suit, pile par pile)
    async tetes() {
      etiquettes(TAG, 'circuit:nuke-s165-couloir', 'role:tete');
      const rangs = {};
      for (const l of TRONC) {
        if (!String(l[4]).startsWith('tete')) continue;
        const k = l[4] === 'tete est' ? 'est' : l[4] + ' ' + l[2];
        rangs[k] = (rangs[k] || 0) + 1;
        const t = teteTronc(l, rangs[k] - 1);
        await P.build(t.key, REC.merger, t.at, t.cap, AIR);
      }
      etiquettes(TAG, 'circuit:nuke-s165-couloir', 'role:relais');
      for (const [k, r] of Object.entries(RELAIS)) await P.build(k, r.spl ? REC.splitter : REC.merger, r.at, r.cap, AIR);
    },
    // plans de pile-convoyeurs (coordonnees monde) ; depart d'une tete : sa sortie Output1 ; arrivee d'un relais : son
    // entree tournee vers la colonne (arriere si elle est derriere, sinon le cote)
    async plans() {
      const conn = (k, nom) => { const a = st.actors[k]; if (!a && !DRY) throw new Error(k + ' : pas encore pose (phase tetes)'); return a ? short(a) + '.' + nom : 'PLAN:' + k + '.' + nom; };
      // entree libre du relais tournee vers la colonne de sortie de la ligne
      // ligne deja posee jusqu'au relais : connecteur repris du plan ecrit (son entree n'est plus libre)
      const ancien = (nom) => { const f = path.join(__dirname, 'layouts', 'pile-s165-' + nom + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).lignes : []; };
      const ANCIENS = { tronc: ancien('tronc'), plaine: ancien('plaine'), entree: ancien('entree') };
      const entreeRelais = async (k, col) => {
        const a = st.actors[k]; if (!a) return 'PLAN:' + k + '.Input1';
        const deja = Object.values(ANCIENS).flat().find((l) => typeof l.a === 'string' && l.a.startsWith(short(a) + '.'));
        if (deja) return deja.a;
        const r = RELAIS[k].at, d = { x: col.x - r.x, y: col.y - r.y }, n = Math.hypot(d.x, d.y) || 1;
        const cs = (await call('connections', a)).filter((c) => c.direction === 'input' && !c.connected);
        cs.sort((p, q) => (q.normal.x * d.x + q.normal.y * d.y) - (p.normal.x * d.x + p.normal.y * d.y));
        if (!cs.length || (cs[0].normal.x * d.x + cs[0].normal.y * d.y) / n < 0.15) throw new Error(k + ' : aucune entree libre tournee vers la colonne');
        return short(a) + '.' + cs[0].name;
      };
      const ecrire = async (nom, L, mk) => {
        const cols = colLocal(nom).map((c) => { const w = R.monde({ x: c.x, y: c.y, z: PILES[nom].base }); return { x: Math.round(w.x), y: Math.round(w.y), base: Math.round(w.z) }; });
        const lignes = [];
        for (const l of L) {
          const x = await mk(l), vieux = (ANCIENS[nom] || []).find((o) => o.id === x.id);
          const decl = vieux && vieux.plan ? vieux.plan : DECL[x.id];
          lignes.push(decl ? Object.assign(x, { plan: decl }) : x);
        }
        const plan = { nom: 's165-' + nom, colonnes: cols, lignes };
        const f = path.join(__dirname, 'layouts', 'pile-s165-' + nom + '.json');
        fs.writeFileSync(f, JSON.stringify(plan, null, 1) + '\n');
        console.log(path.basename(f), ':', cols.length, 'colonnes,', lignes.length, 'lignes');
      };
      const ref = async (nom, x, sortie) => (x === 'plaine' || x === 'entree' || x === 'tronc' ? 'pile:pile-s165-' + x + '.json'
        : await entreeRelais(x, colLocal(nom)[sortie]));
      await ecrire('tronc', TRONC, async ([id, etage, entree, sortie, dep, arr]) => ({ id, etage, entree, sortie,
        de: dep === 'plaine' ? 'pile:pile-s165-plaine.json' : conn('tete ' + id, 'Output1'), a: await ref('tronc', arr, sortie) }));
      await ecrire('plaine', PLAINE, async ([id, etage, entree, sortie, dep, arr]) => ({ id, etage, entree, sortie,
        de: dep === 'tronc' ? 'pile:pile-s165-tronc.json' : conn(dep, 'Output1'), a: await ref('plaine', arr, sortie) }));
      await ecrire('entree', ENTREE, async ([id, etage, entree, sortie, dep, arr]) => ({ id, etage, entree, sortie,
        de: 'pile:pile-s165-tronc.json', a: await ref('entree', arr, sortie) }));
    },
  };
  PH.perimes = async () => {
    const ks = PERIMES.filter((k) => st.actors[k]);
    console.log('a demonter :', ks.join(', ') || 'rien');
    if (DRY || !ks.length) return;
    const r = await call('dismantleMany', ks.map((k) => st.actors[k]), true);
    console.log(JSON.stringify(r).slice(0, 160));
    for (const k of ks) delete st.actors[k];
    save();
  };
  // raccords [plaine,bandes,communes,bloc]
  PH.raccords = async () => {
    const T = require('./trajet-lib')({ P, call, REC });
    const RC = raccords(T);
    const noms = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : Object.keys(RC);
    etiquettes(TAG, 'circuit:nuke-s165-couloir', 'role:raccord');
    for (const n of noms) { if (!RC[n]) throw new Error('raccord inconnu : ' + n); console.log('--- ' + n); await RC[n](); }
  };
  if (!PH[ph]) { console.error('usage : node nuke-s165-couloir.js <' + Object.keys(PH).join('|') + '> [--dry]'); process.exit(2); }
  PH[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
}
