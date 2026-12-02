// Tour de prises au centre geometrique de la carte (utilisateur, 14/11/2026 : « ou est ce que tu situerais le centre de la
// carte ? », « pour avoir la meilleure vue sur la carte en prenant de la hauteur », « creer une beam electrifiee au centre
// geometrique et amene moi », « c'est une beam a laquelle on greffe des outlets comme les observatoires du nuke », « elles
// sont pas forcement optimisees, longueur des beams et espacement entre outlets »).
// Centre geometrique : milieu des bornes de la carte (calage SCIM, skill satisfactory map.md) : x 50 302, y 0 ; sol a
// 131-133 m (base geographique).
// Dimensions lues en jeu (14/11/2026) : poutre peinte 40 m au plus (Default__Build_Beam_Painted_C.mMaxLength = 4 000) ;
// cable 100 m au plus (Build_PowerLine_C.mMaxLength = 10 000) ; le hoverpack se raccroche a une prise a moins de 62 m
// (mPowerConnectionSearchRadius = 6 200, prises-couloir.js). D'ou : poutres de 40 m du sommet vers le sol (la derniere,
// plus courte, part du sol) ; prises tous les 97 m depuis le sommet (sous les 100 m d'un cable, le point le plus eloigne
// d'une prise a 48,5 m : ~38 m de marge sur le cote) ; prise basse a 150 m, cablee au poteau alimente le plus proche.
// Montage des prises comme prises-couloir.js : 20 cm a l'ouest de l'axe des poutres, tournees a l'ouest.
// node tour-centre.js [--dry]   etat : tour-centre-state.json (non versionne) ; etiquettes circuit:hoverpack-centre
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const FILE = path.join(__dirname, 'tour-centre-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable|pas face a face/.test(e.message)) throw e; await sleep(1500); } } }

const BEAM = 'Recipe_Beam_Painted_C', OUTLET = 'Recipe_PowerPoleWall_C';
const X = 50302, Y = 0;                  // centre geometrique de la carte
const Z_SOL = 13150;                     // sol (131,5 m)
const Z_HAUT = 100000;                   // sommet : 1 000 m
const L = 4000;                          // poutre de 40 m (le maximum)
const PAS_PRISES = 9700;                 // 97 m entre deux prises (cable de 100 m au plus)
const Z_PRISE_BASSE = 15000;             // 150 m : cable court vers le reseau
const AIR = { ignore: ['FGCDInvalidFloor'] };
const PRISE = { ignore: ['FGCDInvalidFloor', 'FGCDMustSnapWall'] };
const SOFT = 'FGCDEncroachingSoftClearance';
const RESEAU_MAX = 10000;                // cable vers le reseau : poteau ou prise alimente a 100 m au plus

async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  let r = await rpc('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts, { ignore: [...(opts.ignore || []), SOFT] });
    const t = await rpc('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) r = DRY ? t : await rpc('build', recipe, at, yaw, o);
  }
  console.log(key.padEnd(28), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key] || (DRY ? 'PLAN:' + key : null);
}
async function cable(key, a, b) {
  if (st.links[key]) return st.links[key];
  if (!a || !b || String(a).startsWith('PLAN:') || String(b).startsWith('PLAN:')) { console.log(key.padEnd(28), 'a construire'); return null; }
  const r = await rpc('wire', a, b, { dryRun: DRY });
  console.log(key.padEnd(28), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai ' + JSON.stringify(r.blocking || []) : 'NON construit ' + JSON.stringify(r.blocking || []));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
  if (r.built) { st.links[key] = r.actor; save(); }
  return st.links[key];
}
// poteau ou prise alimente le plus proche (fils libres), hors pieces de cette tour
async function reseau(at) {
  const mine = new Set(Object.values(st.actors));
  const items = (await rpc('scan', 'FGBuildablePowerPole', at, RESEAU_MAX, 60, {})).items.filter((i) => !mine.has(i.path));
  for (const it of items) {
    const p = await rpc('power', it.path);
    if (p.circuitId >= 0 && p.wires < p.maxWires) return { path: it.path, d: Math.round(it.distance / 100) };
  }
  return null;
}

(async () => {
  // poutres du sommet vers le sol : bases a 960 m, 920 m... ; la derniere part du sol (plus courte)
  const bases = [];
  for (let z = Z_HAUT - L; z + L > Z_SOL; z -= L) bases.push(z);
  console.log('tour au centre (' + X / 100 + ' ; ' + Y / 100 + ') : sol', Z_SOL / 100, 'm, sommet', Z_HAUT / 100, 'm,', bases.length, 'poutres');
  etiquettes('circuit:hoverpack-centre', 'role:tour');
  for (const [i, zb] of bases.slice().reverse().entries()) {
    const base = Math.max(zb, Z_SOL), len = zb + L - base;
    await build('poutre ' + i, BEAM, { x: X, y: Y, z: base }, 180, Object.assign({ pitch: 90, holoFields: { mCurrentLength: len } }, AIR));
  }
  // prises : sommet, puis tous les 97 m vers le bas tant qu'on reste au-dessus de la prise basse + 20 m ; prise basse
  const zs = [];
  for (let z = Z_HAUT; z > Z_PRISE_BASSE + 2000; z -= PAS_PRISES) zs.push(z);
  zs.push(Z_PRISE_BASSE);
  etiquettes('circuit:hoverpack-centre', 'role:prise');
  const prises = [];
  for (const z of zs) prises.push(await build('prise ' + Math.round(z / 100), OUTLET, { x: X - 20, y: Y, z }, 180, PRISE));
  etiquettes('circuit:hoverpack-centre', 'role:cable');
  for (let i = 0; i + 1 < prises.length; i++) await cable('cable ' + Math.round(zs[i] / 100) + ' > ' + Math.round(zs[i + 1] / 100), prises[i], prises[i + 1]);
  const bas = prises[prises.length - 1];
  if (DRY && String(bas).startsWith('PLAN:')) { const n = await reseau({ x: X, y: Y, z: Z_PRISE_BASSE }); console.log('reseau'.padEnd(28), n ? short(n.path) + ' a ' + n.d + ' m' : 'AUCUN poteau alimente a moins de 100 m'); return; }
  const n = await reseau({ x: X, y: Y, z: Z_PRISE_BASSE });
  if (!n) throw new Error('aucun poteau alimente a moins de 100 m de la prise basse');
  console.log('reseau'.padEnd(28), 'par', short(n.path), 'a', n.d, 'm');
  await cable('cable reseau', bas, n.path);
  if (!DRY) { const p = await rpc('power', prises[0]); console.log('prise du sommet'.padEnd(28), 'circuit', p.circuitId, p.circuitId >= 0 ? '(alimentee)' : 'NON ALIMENTEE'); }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; }).finally(() => etiquettes());
