// Couloir N61 O195 -> N26 O195 -> S11 O217 -> S63 O232 -> S90 O198 du plan s-site1-cop-rf (cristaux de quartz des
// oscillateurs de S90 ; utilisateur, 28/11/2026 : « tu respecte le plan », sites et couloirs). Troncs du plan :
//  - N61 -> N26 (348 m) : cristaux 360, cuivre 12, limiteurs 7,2 vers le sud ; calcaire 600 (g343, N26), alclad 90 et
//    oscillateurs 7,2 (S10 O219, par le tronc S10 -> N26) vers le nord, vers N61 puis N108 ;
//  - N26 -> S11 (431 m), S11 -> S63 (543 m) : cristaux, cuivre, limiteurs ; S63 -> S90 (440 m) : les memes, et caoutchouc
//    4,1 de S90 vers S63 (puis S10).
// Trace bas (le plateau de 100-223 m entre N26 et S11 est contourne par l'ouest, plaine et mer ; S10 / S11 sont au bord
// nord d'un plateau a 177 m, le couloir passe a son pied) : une pile de poteaux empilables en l'air, a plat, pied 10 m
// (lignes 13-33 m, sous la ligne de bauxite de S90 a 58,75 m), 56 colonnes :
//   x -1905 de N61 (y -556) au sud jusqu'a y -290 ; le long de y -290 (30 m au nord de N26) jusqu'a x -2225 ; le long de
//   x -2225 (a 23 m de la tour radar (-2248 ; 5)) jusqu'a y 30 ; le long de y 30 (pied de S10 / S11) jusqu'a x -2450 ; le
//   long de la cote, x -2450, jusqu'a y 620 ; le long de y 620 (par S63) jusqu'a x -2080 ; le long de x -2080 (a l'est de la
//   bande de S90) jusqu'a y 1000.
// Lignes (4 m d'ecart) : e1 cristaux, e3 cuivre, e5 limiteurs (N61 -> S90) ; e7 calcaire (tete laterale au droit de N26 ->
// N61), e9 alclad et e11 oscillateurs (tetes laterales au pied de S10 -> N61) ; e7 caoutchouc (S90 -> bout lateral au droit
// de S63). Bouts sur l'axe au nord de c0 (N61) et au sud de la derniere colonne (S90). Cristaux de N61 : bout du collecteur
// -> relais -> colonne d'ascenseurs jusqu'a 13 m, bras vers la pile.
// Phases : relais | cristaux (entree des cristaux de N61) ; pile : node pile-convoyeurs.js layouts/pile-n61-s90.json
// axe|colonnes|convoyeurs|verifie. Etat : n61-couloir-state.json (non versionne). Etiquettes : module:n61, circuit:n61-couloir.
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'n61-couloir-state.json'), dry: DRY, nom: 'couloir N61 S90', appel: call });
const TAG = 'module:n61', CIRC = 'circuit:n61-couloir';
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const N61 = () => require('./n61-state.json').actors;
const BASE = 10, zE = (e) => Math.round((BASE + 3 + 2 * (e - 1)) * 100);

// colonnes : jambes du trace (m, monde), coupees en portees de 48 m au plus
const JAMBES = [[-1905, -556], [-1905, -290], [-2225, -290], [-2225, 30], [-2450, 30], [-2450, 620], [-2080, 620], [-2080, 1000]];
const COLS = (() => {
  const out = [JAMBES[0]];
  for (let i = 1; i < JAMBES.length; i++) {
    const [a, b] = [JAMBES[i - 1], JAMBES[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 48);
    for (let k = 1; k <= n; k++) out.push([Math.round((a[0] + (b[0] - a[0]) * k / n) * 10) / 10, Math.round((a[1] + (b[1] - a[1]) * k / n) * 10) / 10]);
  }
  return out;
})();
const FIN = COLS.length - 1;
const col = (x, y) => COLS.findIndex(([cx, cy]) => Math.abs(cx - x) < 1 && Math.abs(cy - y) < 1);
const proche = (x, y) => COLS.reduce((b, c, i) => (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(COLS[b][0] - x, COLS[b][1] - y) ? i : b), 0);
const C_N26 = proche(-1949, -290), C_S10 = proche(-2225, -14), C_S63 = proche(-2325, 620);
const W = (x, y, e) => ({ x: Math.round(x * 100), y: Math.round(y * 100), z: zE(e) });
// id, etage, colonne d'entree, de sortie, depart, arrivee
//   'nord <r>' / 'sud <r>' : relais sur l'axe au nord de c0 / au sud de la derniere colonne (10 + 5 r m) ;
//   'lat <x> <y> <cap>' : relais lateral ; 'cristaux' : colonne d'ascenseurs depuis le collecteur de N61 (phase cristaux)
const LIGNES = [
  ['cristaux', 1, 0, FIN, 'cristaux', 'sud 0'],
  ['cuivre', 3, 0, FIN, 'nord 0', 'sud 1'],
  ['limiteurs', 5, 0, FIN, 'nord 1', 'sud 2'],
  ['calcaire', 7, C_N26, 0, 'lat -1951 -280 N', 'nord 2'],
  ['alclad', 9, C_S10, 0, 'lat -2215 -9 O', 'nord 3'],
  ['oscillateurs', 11, C_S10, 0, 'lat -2215 -4 O', 'nord 4'],
  ['caoutchouc', 7, FIN, C_S63, 'sud 3', 'lat ' + COLS[C_S63][0] + ' 610 N'],
];
// relais d'un bout ; depart : sortie vers la pile ; arrivee : entree depuis la pile
function relais(spec, e, depart) {
  const [cote, a, b, c] = spec.split(' ');
  if (cote === 'nord') { const r = +a; return { at: W(COLS[0][0], COLS[0][1] - 10 - 5 * r, e), cap: depart ? CAP.S : CAP.N }; }
  if (cote === 'sud') { const r = +a; return { at: W(COLS[FIN][0], COLS[FIN][1] + 10 + 5 * r, e), cap: depart ? CAP.N : CAP.S }; }
  return { at: W(+a, +b, e), cap: CAP[c] };
}

const PHASES = {
  async relais() {
    etiquettes(TAG, CIRC, 'role:couloir');
    const lignes = [];
    for (const [id, e, ent, sor, dep, arr] of LIGNES) {
      let de;
      if (dep === 'cristaux') {
        const k = Object.keys(P.st.links).filter((x) => x.startsWith('cristaux N61 1 ascenseur ')).sort().pop();
        de = k ? short(String(P.st.links[k])) + '.ConveyorAny1' : (DRY ? 'PLAN:cristaux.ConveyorAny1' : null);
        if (!de) throw new Error('colonne des cristaux de N61 absente (phase cristaux)');
      } else { const R = relais(dep, e, true); de = short(String(await P.build('tete ' + id, REC.merger, R.at, R.cap))) + '.Output1'; }
      const R = relais(arr, e, false), a = short(String(await P.build('bout ' + id, REC.merger, R.at, R.cap))) + '.Input1';
      lignes.push({ id, etage: e, entree: ent, sortie: sor, de, a });
    }
    const plan = { nom: 'n61-s90', colonnes: COLS.map(([x, y]) => ({ x: Math.round(x * 100), y: Math.round(y * 100), base: BASE * 100 })), lignes };
    console.log(COLS.length, 'colonnes ; N26 c' + C_N26, '; S10 c' + C_S10, '; S63 c' + C_S63);
    if (DRY) { console.log(JSON.stringify(lignes, null, 1)); return; }
    fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-n61-s90.json'), JSON.stringify(plan, null, 1) + '\n');
    console.log('plan de pile : layouts/pile-n61-s90.json');
  },
  // cristaux de N61 : bout du collecteur (sortie au sud, 1 m) -> relais 10 m au sud -> colonne jusqu'a 13 m, bras au sud
  // (vers c0)
  async cristaux() {
    const T = require('./trajet-lib')({ P, call, REC });
    etiquettes(TAG, CIRC, 'role:couloir');
    await T.trajet('cristaux N61', N61()['cristaux bout'], 'S', [{ x: -191600, y: -57600, z: 100 }, { x: -191600, y: -57600, z: zE(1) }], null, 'N');
  },
  // cristaux -> arrivee 1 de la pile des faconneuses de S90 (repartiteur (-2112,8 ; 980), 54 m, entree par le sud) : bout
  // sud -> vers le sud sous les autres bouts -> ouest le long de y 1033 -> colonne d'ascenseurs jusqu'a 54 m (x -2117) ->
  // convoyeur de 52 m vers le nord : 3 m au-dessus des raffineries du haut (51 m), 4 m sous la ligne de caoutchouc (58 m)
  async s90() {
    const T = require('./trajet-lib')({ P, call, REC });
    etiquettes(TAG, CIRC, 'role:couloir');
    const fac = require('./s90-faconneuses-pile-state.json').parts['arrivee 1 pile 1'];
    await T.trajet('cristaux S90', P.A('bout cristaux'), 'S', [W(-2080, 1033, 1), W(-2113, 1033, 1), { x: -211300, y: 103300, z: 5400 }], null, 'S');
    // dernier convoyeur (52 m, du bras de l'ascenseur a l'entree de l'arrivee) : seul refus, le degagement souple (4 m sous
    // la ligne de caoutchouc et l'arrivee 0) ; accepte seul, comme les troncons de pile-convoyeurs.js
    const k = Object.keys(P.st.links).filter((x) => x.startsWith('cristaux S90 2 ascenseur ')).sort().pop();
    if (k) await P.link('cristaux S90 > fin', REC.belt, P.st.links[k], 'ConveyorAny1', fac, 'Input1', { ignore: ['FGCDEncroachingSoftClearance'] });
  },
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node n61-couloir.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
