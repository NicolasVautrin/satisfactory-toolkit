// Epine nord-sud du site N108 O195 (couloirs-n108 v1 ; utilisateur, 29/11/2026 : « go pour l'epine et g122 ») : pile de
// poteaux empilables en l'air, a plat, pied 90 m (plateau de 65-77 m au nord), le long de v +6 du repere de n108-plan.js
// (u vers le nord, v vers l'est ; l'observatoire est au point du plan, sur v 0), de la plaine au nord du plateau (u 520,
// y -1600) a N61 (u -430), 23 colonnes. 18 lignes du plan, chacune entre ses jonctions :
//   bout nord (N140 / g122) ; nord-est (c4, u 344 : N142 / N146) ; cristaux temporels (c8, u 185 : arrivee du calcaire,
//   depart des cristaux temporels, a l'est vers le bloc) ; sud-est (c18, u -282 : N80 / g304, entre les 3e et 4e rangees) ;
//   bout sud (N61).
// Etages impairs (lignes de la jonction des cristaux temporels, 4 m d'ecart) : e1-e5 calcaire de N140 (3 lignes), e7-e11
// calcaire de N61 (3 lignes), e13 cristaux temporels. Etages pairs : e2 quartz brut (g122 -> N61 ; 277,7 pour les cristaux
// de quartz de N108 pris plus tard au sud-est), e4 quartz brut vers N80 (transit 616,8), e6 limiteurs (transit vers N61),
// e8 alclad et e10 oscillateurs (de N61, transits vers N140), e12 ptf (de N146, vers N140), e14 fer, e16 or, e18 charbon
// compacte (de N80, vers N140), e20 SAM (de N142, vers N80), e22 cristaux de quartz (de N108, vers N61).
// Relais d'extremite et de jonction : lateraux a 10 m de l'axe (est v 16 : etages impairs, jonctions ; ouest v -4 : etages
// pairs aux bouts), decales de 5 m le long de l'axe (aval des lignes qui arrivent, amont de celles qui partent) ; caps
// cardinaux. Toutes les tetes et tous les bouts sont libres sauf le quartz brut (phase g122) et les raccords de N61
// (phase sud). Phases : relais | g122 | sud ; pile : node pile-convoyeurs.js layouts/pile-n108-epine.json
// axe|colonnes|convoyeurs|verifie. Etat : n108-epine-state.json (non versionne). Etiquettes : module:n108, circuit:n108-epine.
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'n108-epine-state.json'), dry: DRY, nom: 'epine N108', appel: call });
const TAG = 'module:n108', CIRC = 'circuit:n108-epine';
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const F0 = { x: -194509, y: -107947 };
const W = (u, v, zm) => ({ x: Math.round(F0.x + 100 * v), y: Math.round(F0.y - 100 * u), z: Math.round(zm * 100) });
const BASE = 90, zE = (e) => BASE + 3 + 2 * (e - 1);
const AXE = 6, EST = 16, OUEST = -4;
// colonnes (u, du nord au sud = sens de marche) : jonctions c4 (344), c8 (185), c18 (-282)
const US = [520, 476, 432, 388, 344, 304.25, 264.5, 224.75, 185, 138.3, 91.6, 44.9, -1.8, -48.5, -95.2, -141.9, -188.6, -235.3, -282, -319, -356, -393, -430];
const FIN = US.length - 1;
// id, etage, colonne d'entree, de sortie, relais de depart [u, v, cap], relais d'arrivee [u, v, cap]
// (depart : sortie vers la pile ; arrivee : entree depuis la pile, sortie vers l'exterieur)
const LIGNES = [
  ['calcaire-n1', 1, 0, 8, [530, EST, 'O'], [180, EST, 'E']],
  ['calcaire-n2', 3, 0, 8, [535, EST, 'O'], [175, EST, 'E']],
  ['calcaire-n3', 5, 0, 8, [540, EST, 'O'], [170, EST, 'E']],
  ['calcaire-s1', 7, FIN, 8, [-440, EST, 'O'], [190, EST, 'E']],
  ['calcaire-s2', 9, FIN, 8, [-445, EST, 'O'], [195, EST, 'E']],
  ['calcaire-s3', 11, FIN, 8, [-450, EST, 'O'], [200, EST, 'E']],
  ['cristaux-temporels', 13, 8, 0, [165, EST, 'O'], [545, EST, 'E']],
  ['quartz', 2, 0, FIN, [530, OUEST, 'E'], [-440, OUEST, 'O']],
  ['quartz-n80', 4, 0, 18, [535, OUEST, 'E'], [-287, EST, 'E']],
  ['limiteurs', 6, 0, FIN, [540, OUEST, 'E'], [-445, OUEST, 'O']],
  ['alclad', 8, FIN, 0, [-450, OUEST, 'E'], [545, OUEST, 'O']],
  ['oscillateurs', 10, FIN, 0, [-455, OUEST, 'E'], [550, OUEST, 'O']],
  ['ptf', 12, 4, 0, [339, EST, 'O'], [555, OUEST, 'O']],
  ['fer', 14, 18, 0, [-292, EST, 'O'], [560, OUEST, 'O']],
  ['or', 16, 18, 0, [-297, EST, 'O'], [565, OUEST, 'O']],
  ['charbon-compacte', 18, 18, 0, [-302, EST, 'O'], [570, OUEST, 'O']],
  ['sam', 20, 4, 18, [349, EST, 'O'], [-307, EST, 'E']],
  ['cristaux-quartz', 22, 18, FIN, [-277, EST, 'O'], [-460, OUEST, 'O']],
];

const PHASES = {
  async relais() {
    etiquettes(TAG, CIRC, 'role:epine');
    const lignes = [];
    for (const [id, e, ent, sor, dep, arr] of LIGNES) {
      const t = await P.build('tete ' + id, REC.merger, W(dep[0], dep[1], zE(e)), CAP[dep[2]]);
      const b = await P.build('bout ' + id, REC.merger, W(arr[0], arr[1], zE(e)), CAP[arr[2]]);
      lignes.push({ id, etage: e, entree: ent, sortie: sor, de: short(String(t)) + '.Output1', a: short(String(b)) + '.Input1' });
    }
    const plan = { nom: 'n108-epine', colonnes: US.map((u) => { const p = W(u, AXE, 0); return { x: p.x, y: p.y, base: BASE * 100 }; }), lignes };
    if (DRY) { console.log(lignes.length, 'lignes,', US.length, 'colonnes'); return; }
    fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-n108-epine.json'), JSON.stringify(plan, null, 1) + '\n');
    console.log('plan de pile : layouts/pile-n108-epine.json (' + US.length + ' colonnes, ' + lignes.length + ' lignes)');
  },
};

// --- g122 : quartz brut (BP_ResourceNode552, -12 m, dans une cavite sous le plateau, ouverte au nord vers y -1600) ---------
// foreuse Mk3 a 250 % sortie au nord (node foreuses.js 552@270 --nom n108) ; ligne : relais devant la sortie, colonne jusqu'a
// 13 m (3 m au-dessus de la crete de la cavite, fond a +10 m a 120-140 m au nord), a plat vers le nord le long de la
// sortie jusqu'a l'ouverture (y -1598), colonne jusqu'a 95 m (etage 2 de l'epine), relais 10 m a l'ouest de la tete du
// quartz brut, entree par l'arriere (ouest). Courant : poteau a l'ouverture, relie au relais 1 de l'observatoire (phase).
const FOREUSE = () => (require('./foreuses-n108-state.json')['552'] || {}).foreuse;
PHASES.g122 = async () => {
  const T = require('./trajet-lib')({ P, call, REC });
  const F = FOREUSE();
  if (!F && !DRY) throw new Error('foreuse 552 non posee (node foreuses.js 552@270 --nom n108)');
  etiquettes(TAG, CIRC, 'role:quartz-g122');
  const o = F ? (await call('connections', F)).find((c) => c.direction === 'output') : { location: { x: -194230, y: -141200, z: -1000 } };
  const x = Math.round(o.location.x), y0 = Math.round(o.location.y), zo = Math.round(o.location.z);
  console.log('sortie foreuse :', x, y0, (zo / 100).toFixed(1), 'm');
  // la tete du quartz brut (laterale ouest, u 530 / v -4, sortie vers l'est) se prend par l'arriere (ouest) ; la colonne
  // monte a l'est de la tete (u 522,5 / v 2,8) : tour par le sud, relais a u 521 / v -22 puis u 530 / v -22 (sortie est)
  const t = P.A('tete quartz'), tz = zE(2) * 100;
  await T.trajet('quartz g122', F, 'N', [{ x, y: y0 - 800, z: zo }, { x, y: y0 - 800, z: 1300 }, { x, y: -159800, z: 1300 }, { x, y: -159800, z: tz }, W(521, -22, zE(2)), W(530, -22, zE(2))], t, 'O');
};

// --- sud : raccords de N61 -------------------------------------------------------------------------------------------------
// quartz brut : bout de l'epine (lateral ouest u -440 / v -4, 95 m, sortie a l'ouest) -> relais 10 m a l'ouest -> colonne
// jusqu'a 1 m -> relais 8,5 m au nord de la tete du quartz de N61 (u -445,5 / v 1,1, 1 m) -> entree nord de la tete.
// Limiteurs, alclad, oscillateurs, calcaire : raccords aux relais du couloir N61 -> S90 quand leurs sources existeront.
PHASES.sud = async () => {
  const T = require('./trajet-lib')({ P, call, REC });
  etiquettes(TAG, CIRC, 'role:quartz-n61');
  const tete = require('./n61-state.json').actors['quartz tete'];
  await T.trajet('quartz N61', P.A('bout quartz'), 'O', [W(-440, -14, zE(2)), W(-440, -14, 1), W(-437, 1.1, 1)], tete, 'N');
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node n108-epine.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
