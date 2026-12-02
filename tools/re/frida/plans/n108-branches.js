// Branches de l'epine de N108 O195 (couloirs-n108 v1 ; utilisateur, 29/11/2026 : « go » apres l'epine et g122), repere de
// n108-plan.js (u vers le nord, v vers l'est, m depuis le point du plan) :
//  - sud-est (N80 O178 = gisement de caterium g304, u -282 / v 160, butte a 33-34 m) : pile en l'air le long de u -282 (entre
//    les 3e et 4e rangees de bandes, 47 m libres), pied 90 m, de v 40 a v 130, lignes reliees aux relais de la jonction
//    sud-est de l'epine (c18) a leurs etages : e4 quartz brut et e20 SAM (de l'epine vers N80), e14 fer, e16 or, e18 charbon
//    compacte (de N80 vers l'epine) ; bouts / tetes lateraux au nord de l'axe (u -272) au-dela de la derniere colonne.
//    Etages impairs reserves aux lignes internes du couloir (stators, fer 1 082,9, calcaire 1 800, SAM reanimee), tracees
//    avec le montage des modules.
//  - g304 : foreuse Mk3 a 250 % (caterium pur, 1 200 : 290 vers N140 par l'epine, 910 vers N46 plus tard), sortie au nord,
//    colonne jusqu'a 123 m (e16), tete de l'or par le nord.
// Phases : sudest | g304 ; pile : node pile-convoyeurs.js layouts/pile-n108-sudest.json axe|colonnes|convoyeurs|verifie.
// Etat : n108-branches-state.json (non versionne). Etiquettes : module:n108, circuit:n108-branches.
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'n108-branches-state.json'), dry: DRY, nom: 'branches N108', appel: call });
const TAG = 'module:n108', CIRC = 'circuit:n108-branches';
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const F0 = { x: -194509, y: -107947 };
const W = (u, v, zm) => ({ x: Math.round(F0.x + 100 * v), y: Math.round(F0.y - 100 * u), z: Math.round(zm * 100) });
const BASE = 90, zE = (e) => BASE + 3 + 2 * (e - 1);
const EP = () => require('./n108-epine-state.json').actors;

// --- sud-est ---------------------------------------------------------------------------------------------------------------
const VS = [40, 85, 130], U_SE = -282, U_LAT = -272, FIN_SE = VS.length - 1;
// id, etage, sens ('E' : de l'epine vers N80 ; 'O' : de N80 vers l'epine), relais lateral au bout est (v)
const LIGNES_SE = [['quartz-n80', 4, 'E', 140], ['sam', 20, 'E', 145], ['or', 16, 'O', 150], ['fer', 14, 'O', 155], ['charbon-compacte', 18, 'O', 160]];

const PHASES = {
  async sudest() {
    etiquettes(TAG, CIRC, 'role:sud-est');
    const ep = EP(), lignes = [];
    for (const [id, e, sens, v] of LIGNES_SE) {
      // bout est : lateral nord ; arrivee (sens E) : entree par le sud, sortie au nord ; depart (sens O) : sortie au sud
      const r = await P.build((sens === 'E' ? 'bout ' : 'tete ') + id, REC.merger, W(U_LAT, v, zE(e)), sens === 'E' ? CAP.N : CAP.S);
      if (sens === 'E') lignes.push({ id, etage: e, entree: 0, sortie: FIN_SE, de: short(String(ep['bout ' + id])) + '.Output1', a: short(String(r)) + '.Input1' });
      else lignes.push({ id, etage: e, entree: FIN_SE, sortie: 0, de: short(String(r)) + '.Output1', a: short(String(ep['tete ' + id])) + '.Input1' });
    }
    const plan = { nom: 'n108-sudest', colonnes: VS.map((v) => { const p = W(U_SE, v, 0); return { x: p.x, y: p.y, base: BASE * 100 }; }), lignes };
    if (DRY) { console.log(JSON.stringify(lignes, null, 1)); return; }
    fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-n108-sudest.json'), JSON.stringify(plan, null, 1) + '\n');
    console.log('plan de pile : layouts/pile-n108-sudest.json (' + VS.length + ' colonnes, ' + lignes.length + ' lignes)');
  },
  // g304 : sortie de la foreuse (nord, u -274,5) -> relais en u -266 -> colonne jusqu'a 123 m (u -262 : 8 m des futures
  // lignes sud de la bande est de la 3e rangee, u -254) -> relais en u -262 / v 150 -> entree nord de la tete de l'or
  // (laterale u -272 / v 150)
  async g304() {
    const T = require('./trajet-lib')({ P, call, REC });
    const F = (JSON.parse(fs.readFileSync(path.join(__dirname, 'foreuses-n108-state.json'), 'utf8'))[process.env.G304 || ''] || {}).foreuse;
    if (!F && !DRY) throw new Error('foreuse de g304 absente (node foreuses.js <noeud>@270 --nom n108 ; G304=<noeud>)');
    etiquettes(TAG, CIRC, 'role:or-g304');
    const o = F ? (await call('connections', F)).find((c) => c.direction === 'output') : { location: W(-274.5, 160, 35) };
    const x = Math.round(o.location.x), y0 = Math.round(o.location.y), zo = Math.round(o.location.z);
    console.log('sortie foreuse :', x, y0, (zo / 100).toFixed(1), 'm');
    const R0y = W(-266, 0, 0).y;
    await T.trajet('or g304', F, 'N', [{ x, y: R0y, z: zo }, { x, y: R0y, z: zE(16) * 100 }, W(-262, 150, zE(16))], P.A('tete or'), 'N');
  },
};

// courant de la foreuse de g304 : chaine de Mk3 en l'air depuis le poteau 5 de N61 (Mk3 2145911684, circuit 58), a l'est au
// nord de N61, puis vers le nord a 16 m a l'est du bout des bandes est (x -1722), au-dessus de la butte (50 m), et a l'ouest
// dans l'intervalle des 3e et 4e rangees jusqu'a la foreuse ; cables de 60 m environ
const N61_P5 = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.Build_PowerPoleMk3_C_2145911684';
const POTEAUX_G304 = [[-189500, -61500, 3000], [-184000, -61000, 4000], [-178500, -61000, 4500], [-173000, -62000, 5000], [-172200, -68000, 5000], [-172200, -74000, 5000], [-173000, -79500, 5000]];
PHASES.courant = async () => {
  etiquettes(TAG, CIRC, 'role:courant-g304');
  const F = (JSON.parse(fs.readFileSync(path.join(__dirname, 'foreuses-n108-state.json'), 'utf8'))[process.env.G304 || ''] || {}).foreuse;
  if (!F && !DRY) throw new Error('foreuse de g304 absente (G304=<noeud>)');
  const Q = [];
  for (const [i, [x, y, z]] of POTEAUX_G304.entries()) Q.push(await P.build('poteau g304 ' + i, REC.pole, { x, y, z }, 0));
  const ch = [N61_P5, ...Q, F];
  await P.cables(ch.slice(1).map((b, i) => [ch[i], b]), (a) => 'chaine g304 ' + short(String(a)));
};

// --- nord-est (N142 O182 = gisement de SAM g123, BP_ResourceNode135, -17 m dans la cavite de g122 ; N146 O167 = g500,
// quartz pur, BP_ResourceNode588) : pile en l'air sur le plateau (65-77 m), pied 90 m, le long de u 344 de v 30 a v 122 (au
// droit de g123), puis vers g500 (u 377, v 271) ; lignes reliees aux tetes de la jonction nord-est de l'epine (c4) : e20 SAM
// (tete laterale nord au droit de g123 : la ligne de la foreuse, sortie de la cavite par le nord, y arrivera par le nord),
// e12 ptf (tete laterale nord au bout est, arrivees de N146). Etages impairs reserves (calcaire 600 et ptf 385,2 de N146
// vers les cristaux temporels, internes). Foreuse de g123 : avec le premier consommateur de la SAM (S25 E16 par N80).
const PTS_NE = [[344, 30], [344, 76], [344, 122], [352, 160], [360, 198], [368, 235], [377, 271]];
const LIGNES_NE = [['sam', 20, 2, [354, 127]], ['ptf', 12, PTS_NE.length - 1, [387, 276]]];
PHASES.nordest = async () => {
  etiquettes(TAG, CIRC, 'role:nord-est');
  const ep = EP(), lignes = [];
  for (const [id, e, ent, [u, v]] of LIGNES_NE) {
    const t = await P.build('tete ' + id + ' ne', REC.merger, W(u, v, zE(e)), CAP.S);
    lignes.push({ id, etage: e, entree: ent, sortie: 0, de: short(String(t)) + '.Output1', a: short(String(ep['tete ' + id])) + '.Input1' });
  }
  const plan = { nom: 'n108-nordest', colonnes: PTS_NE.map(([u, v]) => { const p = W(u, v, 0); return { x: p.x, y: p.y, base: BASE * 100 }; }), lignes };
  if (DRY) { console.log(JSON.stringify(lignes, null, 1)); return; }
  fs.writeFileSync(path.join(__dirname, 'layouts', 'pile-n108-nordest.json'), JSON.stringify(plan, null, 1) + '\n');
  console.log('plan de pile : layouts/pile-n108-nordest.json (' + PTS_NE.length + ' colonnes, ' + lignes.length + ' lignes)');
};

const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node n108-branches.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
