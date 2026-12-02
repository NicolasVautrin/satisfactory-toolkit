// Uranium des modules de combustible nucleaire de l'amas S236 E71 (plan up-ns1c ; utilisateur, 22/11/2026 : « on ramene
// l'uranium la ou est prevu le module d'uranium au sud ouest », « go », puis « non stop les foreuses on les allumera au
// dernier moment ») : deux lignes droites en l'air, seules (matiere radioactive bien visible, flux tendu, sans tampon),
// dessinees dans plan-carte/couloirs-ne.js (couloirs uranium-1 et uranium-2) :
//   U1 : gisement S52 O76 (BP_ResourceNode598_0, normal, 191 m) -> modules S236 E50 et E57 ; ligne a 255 m (relief le plus
//        haut 247 m, abime traverse) ;
//   U2 : gisement S92 E38 (BP_ResourceNode576, normal, -48 m, sous un surplomb de 179 m) -> modules S236 E85 et E92 ; ligne
//        a 185 m.
// Sans foreuse pour l'instant : la colonne part d'un fusionneur pose 3 m devant la sortie qu'aura la foreuse Mk3 (sortie a
// 8 m du gisement dans le cap choisi, 2,7 m au-dessus : relevee sur la foreuse de S163 E210), entree arriere libre ; au
// dernier moment : node foreuses.js <gisement>@<cap> --nom uranium-s236, puis un convoyeur sortie -> Input1 du pied.
// Fusionneurs empiles a pas egaux (nombre pair d'ascenseurs : le haut sort dans le cap de la foreuse), relais en l'air tous
// les 50 m au plus le long de la droite, repartiteur 1 -> 2 au bout (cap 90 : entree au nord, sorties laterales est et
// ouest vers les deux modules, laissees libres).
//   node uranium-s236.js lignes [--dry] | controle | verifie
'use strict';
const path = require('path');
const { call, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');
const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'uranium-s236-state.json'), dry: DRY, nom: 'uranium S236' });
const { st, save, A } = P;
const TAG = 'module:combustible-s236';
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const LIGNES = [
  { nom: 'U1', node: 'BP_ResourceNode598_0', cap: 45, z: 25500, lifts: 2, fin: { x: 53439, y: 233000 } },
  { nom: 'U2', node: 'BP_ResourceNode576', cap: 90, z: 18500, lifts: 6, fin: { x: 88639, y: 233000 } },
];
const SORTIE = { avant: 800, haut: 272 }, PIED = 300, PAS = 5000;

async function ligne(L) {
  const pre = 'uranium ' + L.nom + ' ';
  const g = (await call('pose', PRE + L.node)).location, a = (L.cap * Math.PI) / 180, d = { x: Math.cos(a), y: Math.sin(a) };
  const pied = { x: Math.round(g.x + (SORTIE.avant + PIED) * d.x), y: Math.round(g.y + (SORTIE.avant + PIED) * d.y), z: Math.round(g.z + SORTIE.haut) };
  etiquettes(TAG, 'circuit:uranium-' + L.nom, 'role:colonne');
  const capI = (i) => (i % 2 === 0 ? L.cap : L.cap - 180);
  const col = [];
  for (let i = 0; i <= L.lifts; i++) col.push(await P.build(pre + 'colonne ' + i, REC.merger, { x: pied.x, y: pied.y, z: Math.round(pied.z + (i * (L.z - pied.z)) / L.lifts) }, capI(i)));
  for (let i = 1; i <= L.lifts; i++) await P.link(pre + 'colonne ' + (i - 1) + ' > ' + i, REC.lift, col[i - 1], 'Output1', col[i], 'Input1', { snapTolerance: 400 });
  // ligne droite du haut de la colonne au repartiteur de bout ; relais a pas egaux (50 m au plus)
  etiquettes(TAG, 'circuit:uranium-' + L.nom, 'role:ligne');
  const dx = L.fin.x - pied.x, dy = L.fin.y - pied.y, lg = Math.hypot(dx, dy), n = Math.ceil(lg / PAS);
  const cap = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
  let prev = col[col.length - 1];
  for (let k = 1; k < n; k++) {
    const R = await P.build(pre + 'relais ' + k, REC.merger, { x: Math.round(pied.x + (dx * k) / n), y: Math.round(pied.y + (dy * k) / n), z: L.z }, cap);
    await P.link(pre + 'ligne ' + k, REC.belt, prev, 'Output1', R, 'Input1');
    prev = R;
  }
  const F = await P.build(pre + 'repartiteur', REC.splitter, { x: L.fin.x, y: L.fin.y, z: L.z }, 90);
  await P.link(pre + 'ligne ' + n, REC.belt, prev, 'Output1', F, 'Input1');
  console.log(L.nom, ': pied', JSON.stringify(pied), '| ligne', Math.round(lg / 100), 'm au cap', cap, ',', n - 1, 'relais');
}

const PHASES = {
  async lignes() {
    for (const L of LIGNES) {
      const g = (await call('pose', PRE + L.node)).location;
      const src = await require('./tracer').loadArea({ x0: Math.min(g.x, L.fin.x) - 2000, y0: Math.min(g.y, L.fin.y) - 2000, x1: Math.max(g.x, L.fin.x) + 2000, y1: Math.max(g.y, L.fin.y) + 2000 });
      try { await ligne(L); } finally { await call('streamingSourceRemove', src); }
    }
    if (DRY) await P.controle();
  },
  async controle() { await P.controle(); },
  async verifie() {
    let libres = 0;
    for (const [key, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
      libres += free.length;
      if (free.length && !/relais|colonne [1-9]/.test(key)) console.log(key.padEnd(30), 'libres :', free.join(' '));
    }
    console.log(Object.keys(st.actors).length, 'acteurs,', Object.keys(st.links).length, 'liaisons,', libres, 'connecteurs libres');
  },
};
const phase = process.argv[2];
if (!PHASES[phase]) { console.error('usage : node uranium-s236.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[phase]().then(() => save()).catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
