// Couloirs de transit du site S181 O168 (plan s-site1-cop-rf ; utilisateur, 28/11/2026 : « tu respecte le plan », « je
// parle surtout des couloirs et des sites »). Troncs du plan a S181 : S227 O132 -> S181 (or 580, calcaire 135,2, charbon
// compacte 43,2, caoutchouc 20,5, limiteurs IA 14,4) ; S181 -> S165 O195 (or 580, calcaire 135,2) ; S165 -> S181 (quartz
// brut 308,4, oscillateurs 14,4, limiteurs 14,4, alclad 180 : deja raccorde) ; S181 -> S222 O139 (quartz brut 308,4,
// oscillateurs 14,4) ; S181 -> S126 O146 (caoutchouc 20,5, limiteurs 28,8). S222 (site nucleaire a venir, sur la mer) est a
// 86 m du noeud S227 (gisement d'or g302, BP_ResourceNode70_3132, a -8 m dans la mer) : un seul couloir S181 <-> S222/S227.
// Repere du bloc S165 (x = 100 v - 86 200, y = -100 u - 254 500 ; hauteurs : monde - 17 m) ; S181 = bande u 110, v 253-433.
// Couloir S227 : pile de poteaux empilables en l'air (pile-convoyeurs.js, layouts/pile-s181-s227.json), a plat a 67-91 m
// (rocher de 55 m et conduite d'eau de 60 m a l'ouest de S181 ; crete de 66-79 m au sud, contournee par la mer a l'ouest) :
// le long de v 205 (a l'ouest de la bande et de ses piles, qui montent a 175 m) de u 115 a u -135, puis en diagonale vers
// S222 jusqu'a u -299, v 317 (40 m avant le point de S222) ; 10 colonnes ; 7 lignes a 4 m d'ecart (une ligne tous les deux
// etages : les relais d'un bout se suivent sur l'axe, 5 m et 4 m plus haut chacun) :
//   e1 oscillateurs (S165 -> S222), e3 quartz brut (S165 -> S222), e5 or (S227 -> tete or du tronc de S165),
//   e7 limiteurs (S227 -> S126, + 14,4 de S165), e9 caoutchouc (S227 -> S126), e11 calcaire (S227 -> tete calcaire-B du
//   tronc de S165), e13 charbon compacte (S227 -> arrivee 1 de la pile d'acier de S181, 90 m).
// Bouts : sur l'axe au nord de la colonne 0 (u 125 + 5 r, v 205), au sud-est de la colonne 9 (10 + 5 r m dans l'axe) ;
// tetes des lignes qui partent du bout, bouts libres des lignes qui y arrivent ; caps cardinaux (trajet-lib).
// Phases : relais | or [--dry] ; pile : node pile-convoyeurs.js layouts/pile-s181-s227.json axe|colonnes|convoyeurs|verifie.
// Etat : s181-couloirs-state.json (non versionne). Etiquettes : module:s181, circuit:s181-couloirs.
'use strict';

const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 's181-couloirs-state.json'), dry: DRY, nom: 'couloirs S181', appel: call });
const TAG = 'module:s181', CIRC = 'circuit:s181-couloirs';
const CAP = { E: 0, S: 90, O: 180, N: -90 };
// point (u, v, hauteur monde en m) -> repere du bloc
const L = (u, v, zm) => ({ x: Math.round(-86200 + 100 * v), y: Math.round(-254500 - 100 * u), z: Math.round(zm * 100 - 1700) });

// --- couloir S227 -------------------------------------------------------------------------------------------------------
const COLS = [[115, 205], [65, 205], [15, 205], [-35, 210], [-85, 215], [-135, 222], [-185, 232], [-225, 259], [-262, 288], [-299, 317]];
const BASE = 64;                                          // pied des colonnes (m, monde)
const zE = (e) => BASE + 3 + 2 * (e - 1);
const FIN = COLS.length - 1;
// id, etage, sens ('S' : S181 -> S222 ; 'N' : S227 -> S181) ; rang des bouts = (etage - 1) / 2
const LIGNES = [['osc', 1, 'S'], ['quartz', 3, 'S'], ['or', 5, 'N'], ['limiteurs', 7, 'N'], ['caoutchouc', 9, 'N'], ['calcaire', 11, 'N'], ['cc', 13, 'N']];
const DSUD = (() => { const [a, b] = [COLS[FIN - 1], COLS[FIN]], n = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / n, (b[1] - a[1]) / n]; })();
// bout nord (sur l'axe, au nord de c0) et bout sud (dans l'axe, au-dela de c9) d'une ligne
function bouts(id, e) {
  const r = (e - 1) / 2, z = zE(e);
  const nord = L(COLS[0][0] + 10 + 5 * r, COLS[0][1], z);
  const k = 10 + 5 * r, sud = L(COLS[FIN][0] + k * DSUD[0], COLS[FIN][1] + k * DSUD[1], z);
  return { nord, sud };
}

const PHASES = {
  async relais() {
    etiquettes(TAG, CIRC, 'role:couloir-s227');
    const lignes = [];
    for (const [id, e, sens] of LIGNES) {
      const b = bouts(id, e);
      // S : tete au nord (sortie au sud, vers c0), bout au sud (sortie au sud, entree par le nord) ;
      // N : tete au sud (sortie au nord, entree par le sud), bout au nord (sortie au nord)
      const n = await P.build((sens === 'S' ? 'S181 tete ' : 'S181 bout ') + id, REC.merger, b.nord, sens === 'S' ? CAP.S : CAP.N);
      const s = await P.build((sens === 'S' ? 'S227 bout ' : 'S227 tete ') + id, REC.merger, b.sud, sens === 'S' ? CAP.S : CAP.N);
      lignes.push(sens === 'S'
        ? { id, etage: e, entree: 0, sortie: FIN, de: short(String(n)) + '.Output1', a: short(String(s)) + '.Input1' }
        : { id, etage: e, entree: FIN, sortie: 0, de: short(String(s)) + '.Output1', a: short(String(n)) + '.Input1' });
    }
    const plan = { nom: 's181-s227', colonnes: COLS.map(([u, v]) => { const m = R.monde(L(u, v, 0)); return { x: Math.round(m.x), y: Math.round(m.y), base: BASE * 100 }; }), lignes };
    if (DRY) { console.log(JSON.stringify(plan, null, 1)); return; }
    fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-s181-s227.json'), JSON.stringify(plan, null, 1) + '\n');
    console.log('plan de pile : layouts/pile-s181-s227.json (' + COLS.length + ' colonnes, ' + lignes.length + ' lignes)');
  },
};

// --- or : gisement g302 -> tete or (bout sud) ; bout or (nord) -> tete or du tronc de S165 --------------------------------
// foreuse Mk3 a 250 % (foreuses.js 70_3132@248 --nom s181-couloirs : sortie au nord du repere) ; ligne : relais devant la
// sortie, colonne d'ascenseurs jusqu'a 75 m, a plat vers l'ouest puis vers le nord le long de v 329,3, entree sud de la tete
// (sous les tetes plus hautes du bout sud, 4 m au moins). Bout nord : vers le nord le long de l'axe (sous les bouts plus
// hauts), colonne a 90 m en u 160 (au-dessus des raccords de S181 vers le tronc, 80 m au plus a cet endroit), le long de
// u 160 jusqu'a v 275, colonne jusqu'a 45 m, entree est de la tete or (u 165, v 255, 45 m ; arrivee par le sud prise par la
// ligne de cuivre a 43 m, par l'ouest par la tete fer). Courant : chaine de Mk3 en l'air a 40 m, 10 m a l'ouest / au
// sud-ouest de la pile, depuis le Mk2 2147301915 (circuit 58), cables de 65 m au plus.
const FOREUSE = () => (require('./foreuses-s181-couloirs-state.json')['70_3132'] || {}).foreuse;
const S165 = () => require('./nuke-s165-couloir-state.json').actors;
const MK2 = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk2_C_2147301915';
const POTEAUX_OR = [[60, 196, 40], [-2, 198, 40], [-62, 203, 40], [-122, 210, 40], [-180, 222, 40], [-228, 249, 40], [-270, 278, 40], [-310, 306, 40], [-355, 340, 30], [-400, 374, 20]];
PHASES.or = async () => {
  const T = require('./trajet-lib')({ P, call, REC });
  const F = FOREUSE();
  if (!F && !DRY) throw new Error('foreuse 70_3132 non posee (node foreuses.js 70_3132@248 --nom s181-couloirs)');
  etiquettes(TAG, CIRC, 'role:or');
  // sortie de la foreuse (repere du bloc) : relais 6 m au nord, colonne jusqu'a 75 m
  const o = F ? (await call('connections', F)).find((c) => c.direction === 'output') : { location: L(-438, 410, 0) };
  const uo = (-o.location.y - 254500) / 100, vo = (o.location.x + 86200) / 100, zo = (o.location.z + 1700) / 100;
  console.log('sortie foreuse : u', uo.toFixed(1), 'v', vo.toFixed(1), 'z', zo.toFixed(1));
  const u1 = Math.round(uo + 6), u2 = u1 + 3, vt = 329.3;
  const tete = P.A('S227 tete or');
  await T.trajet('or S227', F, 'N', [L(u1, vo, zo), L(u1, vo, 75), L(u2, vt, 75), L(-325, vt, 75)], tete, 'S');
  // pied de la colonne a 42 m (ascenseur de 48 m, le plus haut : 90 -> 42), relais dans son axe 8 m au nord, puis 3 m de
  // montee sur 22 m jusqu'a la tete (45 m)
  await T.trajet('or S165', P.A('S181 bout or'), 'N', [L(160, 205, 75), L(160, 205, 90), L(160, 250, 90), L(160, 275, 90), L(160, 275, 42), L(168, 279, 42)], S165()['tete or'], 'E');
  etiquettes(TAG, CIRC, 'role:courant');
  const Q = [];
  for (const [i, [u, v, z]] of POTEAUX_OR.entries()) Q.push(await P.build('poteau or ' + i, REC.pole, L(u, v, z), 0));
  const ch = [MK2, ...Q, F];
  await P.cables(ch.slice(1).map((b, i) => [ch[i], b]), (a) => 'chaine or ' + short(String(a)));
};

// --- couloir S181 -> S126 -> S113 (limiteurs 28,8 et caoutchouc 20,5) -----------------------------------------------------
// Tetes d'arrivee a S113 : relais lateraux est de la colonne c10 de la pile du noeud (noeud-s113.js), 211 / 215 m, posees
// pour l'arrivee de S126 (son atelier est a 15-25 m a l'est). Depuis les bouts nord limiteurs / caoutchouc du couloir S227
// (79 / 83 m) : colonnes d'ascenseurs jusqu'a 211 / 215 m a l'ouest de l'axe (v 191 / 193), puis pile en l'air a plat
// (pied 208 m : 4 m au-dessus des cheminees des raffineries de S126, 207 m ; piles de S181 a 175 m au plus) le long de u 160
// (au-dessus de S181, du tronc de S165 et du plateau) jusqu'a v 471,6, puis le long de v 471,6 (11 a 25 m a l'est de la pile
// de S113, a l'ouest de l'atelier de S126) jusqu'a u 410 ; arrivee par l'entree sud (Input3) des deux tetes, a leur hauteur.
// Les limiteurs de S165 (relais limiteurs S181 du tronc, 55 m) entrent par le cote est du bout nord des limiteurs (79 m).
const S113 = () => require('./noeud-s113-state.json').actors;
const COLS_B = [...[0, 1, 2, 3, 4, 5, 6].map((k) => [160, 192 + (471.6 - 192) * k / 6]), [205, 471.6], [250, 471.6], [295, 471.6], [340, 471.6], [385, 471.6], [410, 471.6]];
const BASE_B = 208;
PHASES.b = async () => {
  const T = require('./trajet-lib')({ P, call, REC });
  etiquettes(TAG, CIRC, 'role:couloir-s113');
  // colonnes derriere la colonne c0 de la pile (v 182 / 178, 4 m de part et d'autre de son axe u 160), bras du haut tourne
  // vers l'est, dans le sens de la pile : entree a peine en biais (une premiere pose, bras au nord a cote de c0, faisait un
  // quart de tour serre et une boucle, capture de l'utilisateur du 28/11/2026)
  await T.trajet('limiteurs B', P.A('S181 bout limiteurs'), 'N', [L(150, 205, 79), L(156, 186, 79), L(156, 186, 211)], null, 'O');
  await T.trajet('caoutchouc B', P.A('S181 bout caoutchouc'), 'N', [L(155, 205, 83), L(164, 182, 83), L(164, 182, 215)], null, 'O');
  const haut = (k) => { const n = Object.keys(P.st.links).filter((x) => x.startsWith(k + ' 2 ascenseur ')).sort().pop(); return n && P.st.links[n]; };
  const t = S113(), lignes = [];
  for (const [id, e, tete, k] of [['limiteurs', 1, 'tete limiteurs', 'limiteurs B'], ['caoutchouc', 3, 'tete caoutchouc', 'caoutchouc B']]) {
    const de = haut(k);
    if (!de && !DRY) throw new Error('colonne ' + k + ' absente');
    lignes.push({ id, etage: e, entree: 0, sortie: COLS_B.length - 1, de: short(String(de)) + '.ConveyorAny1', a: short(String(t[tete])) + '.Input3' });
  }
  const plan = { nom: 's181-s113', colonnes: COLS_B.map(([u, v]) => { const m = R.monde(L(u, v, 0)); return { x: Math.round(m.x), y: Math.round(m.y), base: BASE_B * 100 }; }), lignes };
  if (DRY) { console.log(JSON.stringify(plan, null, 1)); return; }
  fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-s181-s113.json'), JSON.stringify(plan, null, 1) + '\n');
  console.log('plan de pile : layouts/pile-s181-s113.json (' + COLS_B.length + ' colonnes, ' + lignes.length + ' lignes)');
};
// limiteurs de S165 (relais limiteurs S181 du tronc, sortie au sud, 55 m) -> entree est du bout nord des limiteurs (79 m)
PHASES.limiteurs = async () => {
  const T = require('./trajet-lib')({ P, call, REC });
  etiquettes(TAG, CIRC, 'role:couloir-s113');
  await T.trajet('limiteurs S165', S165()['relais limiteurs S181'], 'S', [L(148, 260, 55), L(148, 228, 55), L(148, 228, 79), L(140, 224, 79)], P.A('S181 bout limiteurs'), 'E');
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node s181-couloirs.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
