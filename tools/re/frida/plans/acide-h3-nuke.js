// Conduite d'acide nitrique de N266 E53 h3 au nucleaire (utilisateur, 12/11/2026 : « je voudrais que tu ammene un pipe
// d'acide nitrique au ras de l'eau en suivant la ligne de fondation que je pointe », puis « il peut raccorde au circuit
// d'acide nitrique du nuke, la ou c'est le plus direct »).
// Depart : jonction posee sur le tuyau de sortie du tampon de h3 (a plat a -11,3 m, entre le pilier d'angle et la
// conduite du couloir ouest du carburant), par la methode du jeu : le jeu coupe le tuyau en deux
// (AFGBuildablePipeline::Split). Son raccord sud est le depart de la pile de tuyaux layouts/pile-tuyaux-acide-h3-nuke.json :
// supports empilables sur la ligne de fondations a -17 m (y -2 625, 2,5 m au sud de son axe : poteau electrique sur
// l'axe en x 445), arrivee au raccord est libre de la jonction 2141363813 du circuit d'acide nitrique du module 2
// (x -818 m, -8 m), dans l'axe de la ligne.
// node acide-h3-nuke.js jonction [--dry]
// puis node pile-tuyaux.js layouts/pile-tuyaux-acide-h3-nuke.json axe | colonnes | tuyaux | verifie [--dry]
// Etat : acide-h3-nuke-state.json ; etiquettes plan:acide-h3-nuke circuit:acide-h3-nuke (client.js).
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const argv = process.argv.slice(2);
const phase = argv[0];
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'acide-h3-nuke-state.json');
const PLAN = path.join(__dirname, 'layouts', 'pile-tuyaux-acide-h3-nuke.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };

const JUNCTION = 'Recipe_PipelineJunction_Cross_C';
// sortie du tampon de h3 : tampon (ConnectionAny1, 30 m) -> 2146813520 (descente) -> pilier d'angle (473 ; -2 712 ;
// -11,3 m) -> 2146813254 (a plat vers l'est, jusqu'a 505 ; -2 712) -> couloir ouest du carburant (couloir-ouest-state.json,
// liens « acide h3 > angle h3 », « acide angle h3 > relais »)
const SORTIE = PRE + 'Build_PipelineMK2_C_2146813254';
const AT = { x: 48100, y: -271245, z: -1130 }; // sur 2146813254, 8 m a l'est du pilier, entre la descente et les convoyeurs de h0 (x 489)

async function jonction() {
  etiquettes('plan:acide-h3-nuke', 'circuit:acide-h3-nuke', 'role:jonction');
  if (!st.actors.jonction) {
    const vise = { x: AT.x, y: AT.y, z: AT.z + 300 };
    const pre = await call('buildAim', JUNCTION, vise, AT, { onActor: SORTIE, dryRun: true });
    console.log('jonction (essai)', JSON.stringify(pre).slice(0, 600));
    if (DRY) return;
    if ((pre.blocking || []).length) throw new Error('jonction refusee ' + JSON.stringify(pre.blocking));
    const r = await call('buildAim', JUNCTION, vise, AT, { onActor: SORTIE });
    console.log('jonction', r.built ? 'construite ' + short(r.actor) : 'NON construite', JSON.stringify(r).slice(0, 300));
    if (!r.built) throw new Error('jonction non construite');
    st.actors.jonction = r.actor; save();
  }
  // le jeu a coupe le tuyau : deux raccords pris (amont, aval), deux libres ; depart de la pile = le libre tourne au sud
  const cs = await call('connections', st.actors.jonction);
  for (const c of cs) console.log('  ', c.name, c.connected ? '-> ' + String(c.to).split('.').slice(-2).join('.') : 'libre', 'normale', [c.normal.x, c.normal.y, c.normal.z].map((v) => v.toFixed(2)).join(','));
  const pris = cs.filter((c) => c.connected), libres = cs.filter((c) => !c.connected);
  if (pris.length !== 2) throw new Error('jonction : ' + pris.length + ' raccord(s) pris au lieu de 2 (le tuyau n\'a pas ete coupe ?)');
  const sud = libres.sort((a, b) => b.normal.y - a.normal.y)[0];
  if (!sud || sud.normal.y < 0.9) throw new Error('jonction : pas de raccord libre tourne au sud');
  const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
  const de = short(st.actors.jonction) + '.' + sud.name;
  if (plan.lignes[0].de !== de && !DRY) {
    fs.writeFileSync(PLAN, fs.readFileSync(PLAN, 'utf8').replace(JSON.stringify(plan.lignes[0].de), JSON.stringify(de)));
    console.log('plan : depart', de);
  }
}

(async () => {
  const ph = { jonction }[phase];
  if (!ph) throw new Error('phase : jonction');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
