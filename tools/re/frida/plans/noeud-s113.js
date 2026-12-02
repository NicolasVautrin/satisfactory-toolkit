// Couloirs du noeud S113 O160 du plan s-site1-cop-rf (utilisateur, 28/11/2026 : « go pour les couloirs du noeud S113 »).
// Troncs du plan au noeud : S113 -> S165 (uranium 600, quartz brut 616,8, toles alclad 360, oscillateurs 28,8) ; S126 ->
// S113 (caoutchouc 20,5, limiteurs IA 28,8) ; S82 <-> S113 (uranium et quartz vers S113, cuivre 552 vers S82) ; S109 ->
// S113 (cuivre 300). Le couloir S90 <-> S113 (s90.js couloir) arrive par l'ouest le long de y 108 799.
// Un seul tronc nord-sud sur poteaux empilables poses en l'air (pile-convoyeurs.js, layouts/pile-s113.json), le long de
// x -159 389, de y 93 799 (c0, relief sous 192 m ; au nord, le plateau de S82 monte a 216 m) a y 163 799 (c14, abords du
// bout est du tronc de S165), 15 colonnes au pas de 50 m, pied a 200 m (au-dessus de l'atelier S126, 191 m au plus) ;
// etages des lignes du couloir de S90 (203 / 207 / 211 / 215 m) et entre eux uranium 205, quartz 209, cuivre 213 :
//  - oscillateurs (e1) et alclad (e3) : relais du couloir de S90 (bouts S113) -> c3 (noeud) -> c14 -> bouts libres ;
//  - uranium (e2) et quartz (e4) : tetes libres au nord de c0 (cote S82) -> c14 -> bouts libres (S165 : uranium au dernier
//    moment ; alclad, oscillateurs et quartz descendront vers les tetes est du tronc de S165 et leurs transits) ;
//  - limiteurs (e5) et caoutchouc (e7) : tetes libres a l'est de c10 (atelier S126) -> c3 -> relais du couloir de S90 ;
//  - cuivre (e6) : tete a l'est de c3 (arrivee de S109 et du surplus de g360) -> c0 -> bout libre (vers S82).
// Relais d'extremite : sur l'axe au nord de c0 et au sud de c14, decales de 5 m par ligne (la plus haute la plus loin) ;
// lateraux 10 m a l'est de c3 et c10, decales de 5 m vers le sud (amont des lignes qui montent vers le nord).
// Usage : node noeud-s113.js relais [--dry]   puis node pile-convoyeurs.js layouts/pile-s113.json axe|colonnes|convoyeurs|
//   verifie ; node noeud-s113.js sud [--dry] (descentes vers les tetes est du tronc de S165). Etat : noeud-s113-state.json
//   (non versionne). Etiquettes : module:noeud-s113, circuit:noeud-s113. Pose le 28/11/2026 (tronc, relais, descentes).
// Restent : S109 -> S113 (foreuse du cuivre S109 et surplus de g360 vers la tete cuivre, a l'est de c3) avec S82 ; les
// couloirs vers S82 (plateau a 216 m au nord de c0) et depuis S126 (tetes a l'est de c10) quand leurs sources existeront.
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'noeud-s113-state.json'), dry: DRY, nom: 'noeud S113 O160', appel: call });
const TAG = 'module:noeud-s113', CIRC = 'circuit:noeud-s113';

const X = -159389, Y0 = 93799, PAS = 5000, N = 15, BASE = 20000;
const yc = (i) => Y0 + PAS * i;
const zE = (e) => BASE + 300 + 200 * (e - 1);
const NOEUD = 3, S126 = 10, FIN = N - 1;
const S90 = () => require('./s90-state.json').actors;
// id, etage, colonne d'entree, de sortie, depart, arrivee ('nord <rang>' / 'sud <rang>' : relais sur l'axe ; 'est <rang>' :
// relais lateral ; 'couloir <id>' : relais du couloir de S90)
const LIGNES = [
  ['osc', 1, NOEUD, FIN, 'couloir osc', 'sud 0'],
  ['uranium', 2, 0, FIN, 'nord 0', 'sud 1'],
  ['alclad', 3, NOEUD, FIN, 'couloir alclad', 'sud 2'],
  ['quartz', 4, 0, FIN, 'nord 1', 'sud 3'],
  ['limiteurs', 5, S126, NOEUD, 'est 0', 'couloir limiteurs'],
  ['cuivre', 6, NOEUD, 0, 'est 0', 'nord 2'],
  ['caoutchouc', 7, S126, NOEUD, 'est 1', 'couloir caoutchouc'],
];
// relais d'un bout : position, cap (sens de sortie), role (depart : sortie vers la pile ; arrivee : entree depuis la pile)
function relais(id, e, bout, col, depart) {
  const [cote, r] = bout.split(' '), rang = +r, z = zE(e);
  if (cote === 'nord') return { at: { x: X, y: yc(0) - 1000 - 500 * rang, z }, cap: depart ? 90 : -90 };
  // bout sud : sortie a l'est (la suite part vers les tetes de S165 ; vers le sud, chaque bout tombait sur le suivant, 5 m
  // plus loin et 2 m plus haut), arrivee de la pile par l'entree nord (Input3)
  if (cote === 'sud') return { at: { x: X, y: yc(FIN) + 1000 + 500 * rang, z }, cap: depart ? -90 : 0, entree: 'Input3' };
  // lateral est : sortie a l'ouest (vers la pile) ; decale vers le sud (amont des lignes qui montent)
  return { at: { x: X + 1000, y: yc(col) + 500 * (rang + 1), z }, cap: 180 };
}

const PHASES = {
  async relais() {
    etiquettes(TAG, CIRC, 'role:couloir');
    const lignes = [];
    for (const [id, e, ent, sor, dep, arr] of LIGNES) {
      const bout = async (spec, col, depart) => {
        if (spec.startsWith('couloir ')) {
          const a = S90()['couloir S113 ' + spec.split(' ')[1]];
          if (!a) throw new Error('relais du couloir de S90 absent : ' + spec);
          return a;
        }
        const R = relais(id, e, spec, col, depart);
        entree[id] = R.entree || 'Input1';
        return P.build((depart ? 'tete ' : 'bout ') + id, REC.merger, R.at, R.cap);
      };
      const entree = {};
      const de = await bout(dep, ent, true), a = await bout(arr, sor, false);
      lignes.push({ id, etage: e, entree: ent, sortie: sor, de: short(String(de)) + '.Output1', a: short(String(a)) + '.' + (entree[id] || 'Input1') });
    }
    const plan = { nom: 's113', colonnes: [...Array(N).keys()].map((i) => ({ x: X, y: yc(i), base: BASE })), lignes };
    if (DRY) { console.log(JSON.stringify(plan.lignes, null, 1)); return; }
    fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-s113.json'), JSON.stringify(plan, null, 1) + '\n');
    console.log('plan de pile : layouts/pile-s113.json (' + N + ' colonnes, ' + lignes.length + ' lignes)');
  },
};

// --- bout sud : descentes vers les tetes est du tronc de S165 (nuke-s165-couloir.js) -------------------------------------
// Tetes d'ouest en est, de plus en plus hautes : alclad 47 m, quartz-transit 61, alclad-transit 63, oscillateurs 65,
// oscillateurs-transit 69, quartz 75 ; chaque ligne y arrive par le nord, en parallele des autres. Depuis les bouts sud
// (sortie a l'est) : le long de y 164 799 (osc, 203 m), 165 799 (alclad, 207), 166 299 (quartz, 209) jusqu'au droit de la
// tete la plus haute de la paire, colonne d'ascenseurs bras contre bras jusqu'a sa hauteur, repartiteur (sortie droite
// vers cette tete) ; l'autre sortie : ascenseur jusqu'a la tete basse (alclad 16 m, quartz 14 m) ; oscillateurs : la tete
// basse (65) est atteinte par un convoyeur qui descend de 4 m, la haute (69) par un relais a l'est. Partage du plan :
// alclad 180 + 180 (transit S181), oscillateurs 14,4 + 14,4 (transit S222), quartz pour S165 + transit.
const TS = () => require('./nuke-s165-couloir-state.json').actors;
const W = (x, y, zm) => ({ x, y, z: Math.round(zm * 100) });
PHASES.sud = async () => {
  etiquettes(TAG, CIRC, 'role:descente-s165');
  const T = require('./trajet-lib')({ P, call, REC }), t = TS(), A = (k) => P.A(k);
  const spl = (p) => Object.assign(p, { spl: true });
  await T.trajet('quartz S165', A('bout quartz'), 'E', [W(-155489, 166299, 209), W(-151616, 166299, 209), W(-151616, 166299, 75), spl(W(-151616, 167437, 75))], t['tete quartz'], 'N');
  await T.trajet('quartz transit', A('quartz S165 3'), 'O', [W(-153470, 167437, 75), W(-153470, 167437, 61)], t['tete quartz-transit'], 'N');
  await T.trajet('alclad S165', A('bout alclad'), 'E', [W(-156189, 165799, 207), W(-153006, 165799, 207), W(-153006, 165799, 63), spl(W(-153006, 166999, 63))], t['tete alclad-transit'], 'N');
  await T.trajet('alclad branche', A('alclad S165 3'), 'O', [W(-154397, 166999, 63), W(-154397, 166999, 47)], t['tete alclad'], 'N');
  await T.trajet('osc S165', A('bout osc'), 'E', [W(-155989, 164799, 203), W(-152543, 164799, 203), W(-152543, 164799, 69), spl(W(-152543, 166624, 69))], t['tete osc'], 'N');
  await T.trajet('osc transit', A('osc S165 3'), 'E', [W(-151679, 166624, 69)], t['tete osc-transit'], 'N');
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node noeud-s113.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
