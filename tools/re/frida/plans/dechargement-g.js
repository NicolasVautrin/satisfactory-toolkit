// Dechargement du fret du terminus g (utilisateur, 11/11/2026 : « oui fais les tampons ») : gare N266 E53 h3 <- S150 O169,
// a l'etage 1 au-dessus de N266 E53 (etat anneau-vbd-e1-est1 : quais q1 fer, q2 cuivre, q3 soufre en fret, q4 acide
// nitrique en fluide, dechargement). Tampons comme ceux de N266 E53 (releves en jeu le 11/11/2026, apres son avancee de 6 m) :
// au niveau du quai, au nord, sur le x des sorties du quai (3 m avant son centre, vers la gare : sorties face aux entrees) ; conteneur (cap 180, 23 m au nord de l'axe) sur les deux sorties d'un
// quai de fret, reservoir industriel (cap 0, 27 m au nord, connexion sud face a la sortie du quai) pour l'acide.
// Lignes vers les modules : phases a venir.
// usage : node dechargement-g.js <tampons|verifie> [--dry]        etat : dechargement-g-state.json (non versionne)
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const AIR = { ignore: ['FGCDInvalidFloor'] };
const REC = { tank: 'Recipe_IndustrialTank_C', container: 'Recipe_StorageContainerMk2_C', belt: 'Recipe_ConveyorBeltMk6_C', pipe: 'Recipe_PipelineMK2_C' };
const GARE = require('./anneau-vbd-e1-est1-state.json');
const QUAIS = GARE.platforms; // q1 fer, q2 cuivre, q3 soufre, q4 acide nitrique
const O = GARE.frame.origin; // sortie de la gare ; quais vers -x (axe 180)
const Y_CONT = O.y - 2300, Y_TANK = O.y - 2700; // 23 m / 27 m au nord de l'axe (comme N266 E53)
const centre = (k) => O.x - 100 * (16 * (k + 1) + 8); // centre du quai k (0..3) : gare de 16 m puis quais de 16 m

const FILE = path.join(__dirname, 'dechargement-g-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  const extra = (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : '') + (r.snapped ? ' accroches=' + JSON.stringify(r.snapped) : '');
  console.log(key.padEnd(30), what + extra);
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, AIR));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function link(key, recipe, from, fromName, to, toName) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(30), 'saute (bout absent)'); return null; }
  const r = await call('belt', recipe, from, fromName, { path: to, name: toName }, { dryRun: DRY });
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}

const NOMS = ['fer', 'cuivre', 'soufre'];
const PHASES = {
  async tampons() {
    etiquettes('circuit:terminus-g', 'role:tampon');
    for (const [k, nom] of NOMS.entries()) {
      const C = await build('tampon ' + nom, REC.container, { x: centre(k) - 300, y: Y_CONT, z: O.z }, 180);
      await link('q' + (k + 1) + ' > tampon ' + nom + ' (bas)', REC.belt, QUAIS[k], 'Output0', C, 'Input0');
      await link('q' + (k + 1) + ' > tampon ' + nom + ' (haut)', REC.belt, QUAIS[k], 'Output1', C, 'Input1');
    }
    const T = await build('tampon acide', REC.tank, { x: centre(3) - 300, y: Y_TANK, z: O.z }, 0);
    await link('q4 > tampon acide', REC.pipe, QUAIS[3], 'PipeFactoryOutput0', T, 'ConnectionAny0');
  },
  async verifie() {
    for (const [k, v] of Object.entries(st.actors)) {
      const cx = (await call('connections', v)).map((c) => c.name + (c.connected ? '+' : '-')).join(' ');
      console.log(k.padEnd(20), short(v), cx);
    }
    for (const q of QUAIS) console.log(short(q), (await call('connections', q)).filter((c) => /Output/.test(c.name)).map((c) => c.name + (c.connected ? '+' : '-')).join(' '));
  },
};

(async () => {
  const phase = process.argv[2];
  if (!PHASES[phase]) throw new Error('phase : ' + Object.keys(PHASES).join(' | '));
  await PHASES[phase]();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
