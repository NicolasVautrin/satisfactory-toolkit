// Atelier de silice des circuits imprimes, a l'est de l'atelier de silice du sud (utilisateur, 15/11/2026 : « on fait de la
// silice avec l'overflow de cette ligne », « c'est pour les circuits imprimes », « prevois qu'au final l'atelier remplira
// peut etre 2 mk6 de silice », « go »). Deux blocs de 3 piles de 7 etages (pile.js), 21 assembleuses et 1 102 silices/min
// chacun (un collecteur Mk6 par bloc) ; bloc A pose (configuration atelier-silice-ca-config-state.json, x -702 .. -670) ;
// bloc B a poser plus tard (x -654 .. -622 ; la double voie passe a 68 m en (-617 ; -1 558)).
// Alimentation du bloc A :
//  - quartz : repartiteur intelligent TQ2 pose sur la ligne de la foreuse de quartz de l'atelier, entre le haut de ses
//    ascenseurs et le fusionneur prioritaire (avant = tout, sud = debordement) ; relais vers le sud puis tout droit vers
//    l'est a 67 m le long de y -1 454 (trace routeur-air.js), et entree sud du fusionneur M pose entre la tete du quartz de
//    la 9e pile et celle du bloc A : le bloc A recoit le reste de la chaine de l'atelier et le trop-plein de la foreuse ;
//  - calcaire : tete du calcaire de la 9e pile (surplus du gisement 463) -> tete du calcaire du bloc A.
// Sortie du bloc A : libre (collecteur, sortie ouest), vers le quai q4 de N204 O100 (etape suivante).
// usage : node silice-circuits.js alim [--dry] | verifie         etat : silice-circuits-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'silice-circuits-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'rules']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche|refuse/.test(e.message)) throw e; await sleep(1500); } } }
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const MRG = 'Recipe_ConveyorAttachmentMerger_C', SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C', BELT = 'Recipe_ConveyorBeltMk6_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const P9 = JSON.parse(fs.readFileSync(path.join(__dirname, 'atelier-silice-p9-pile-state.json'), 'utf8')).parts;
const CA = PRE + 'Build_ConveyorAttachmentSplitter_C_'; // tetes du bloc A (pile.js verifie)
const TETES = { quartz: CA + '2145878525', calcaire: CA + '2145877842' };
const BELT_FOREUSE = PRE + 'Build_ConveyorBeltMk6_C_2146044332'; // (-938 ; -1 467) -> (-910 ; -1 469), 67 m
const Z = 6700;
// relais du trop-plein (trace routeur-air.js : 7 relais, 235 m, sans ascenseur)
const RELAIS = [['O1', -92600, -145400, 'E'], ['O2', -88200, -145400, 'E'], ['O3', -84200, -145400, 'E'], ['O4', -79800, -145400, 'E'],
  ['O5', -75800, -145400, 'E'], ['O6', -71200, -145400, 'N']];

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(14), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  let r = await rpc('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || AIR); o.ignore = [...(o.ignore || []), SOFT];
    const t = await rpc('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(14), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('build', recipe, at, yaw, o); }
  }
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function port(actor, direction, d) {
  const v = CARD[d];
  const list = (await rpc('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function lien(key, from, fromDir, to, toDir) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(14), 'a construire'); return null; }
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  let r = await rpc('belt', BELT, from, a, { path: to, name: b }, { dryRun: DRY });
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const t = await rpc('belt', BELT, from, a, { path: to, name: b }, { dryRun: true, ignore: [SOFT] });
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(14), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('belt', BELT, from, a, { path: to, name: b }, { ignore: [SOFT] }); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
async function inserer(key, recipe, belt, at) {
  if (st.actors[key]) return st.actors[key];
  const vise = { x: at.x, y: at.y, z: at.z + 300 };
  const pre = await rpc('buildAim', recipe, vise, at, { onActor: belt, dryRun: true });
  if (DRY) { report(key, pre); return null; }
  const souple = pre.blocking && pre.blocking.length === 1 && pre.blocking[0] === SOFT;
  if (pre.blocking && pre.blocking.length && !souple) throw new Error(key + ' : refuse ' + JSON.stringify(pre.blocking));
  const r = await rpc('buildAim', recipe, vise, at, souple ? { onActor: belt, ignore: [SOFT] } : { onActor: belt });
  report(key, r);
  st.actors[key] = r.actor; save();
  return r.actor;
}

async function alim() {
  const src = await require('./tracer').loadArea({ x0: -95000, y0: -149000, x1: -69000, y1: -144600 });
  try {
    // moniteur de l'utilisateur sur le convoyeur de la foreuse : position et fenetre relevees (a reposer s'il disparait)
    if (!st.moniteur) {
      const ms = (await rpc('scan', 'FGBuildableConveyorMonitor', { x: -92400, y: -146800, z: 6700 }, 2000, 10, {})).items;
      for (const m of ms) if (String((await rpc('dump', m.path, 1, 1, ['mConveyorBase'])).mConveyorBase) === BELT_FOREUSE) st.moniteur = { path: m.path, at: m.location };
      if (st.moniteur) { save(); console.log('moniteur sur la ligne de la foreuse :', short(st.moniteur.path)); }
    }
    etiquettes('circuit:silice-circuits', 'role:quartz');
    const TQ2 = await inserer('TQ2', SMART, BELT_FOREUSE, { x: -93000, y: -146760, z: Z });
    for (const [k, x, y, cap] of RELAIS) await build(k, MRG, { x, y, z: Z }, CAP[cap], AIR);
    const M = await build('M', MRG, { x: -71200, y: -147400, z: Z }, CAP.E, AIR);
    if (DRY) { console.log('raccords : apres la pose des pieces'); return; }
    if (TQ2 && !st.rules.TQ2) {
      const sud = await port(TQ2, 'output', 'S');
      const r = await rpc('smartRules', TQ2, [{ item: 'any', output: 0 }, { item: 'overflow', output: sud === 'Output2' ? 1 : 2 }]);
      st.rules.TQ2 = sud; save();
      console.log('regles TQ2'.padEnd(14), 'avant = tout, sud (' + sud + ') = debordement', JSON.stringify(r.rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
    }
    const A = (k) => st.actors[k];
    await lien('TQ2 > O1', TQ2, 'S', A('O1'), 'N');
    for (let i = 1; i < RELAIS.length; i++) await lien(RELAIS[i - 1][0] + ' > ' + RELAIS[i][0], A(RELAIS[i - 1][0]), 'E', A(RELAIS[i][0]), 'O');
    await lien('O6 > M', A('O6'), 'N', M, 'S');
    await lien('p9 quartz > M', P9['arrivee 0 pile 0'], 'E', M, 'O');
    await lien('M > A quartz', M, 'E', TETES.quartz, 'O');
    etiquettes('circuit:silice-circuits', 'role:calcaire');
    await lien('p9 calcaire > A calcaire', P9['arrivee 1 pile 0'], 'E', TETES.calcaire, 'O');
    // moniteur : encore la ? sinon repose sur la moitie aval (vers le fusionneur prioritaire), fenetre 20 min a regler
    if (st.moniteur) {
      const ok = await rpc('pose', st.moniteur.path).then(() => true).catch(() => false);
      console.log('moniteur', short(st.moniteur.path), ok ? 'toujours la' : 'DISPARU : a reposer');
    }
  } finally { etiquettes(); await rpc('streamingSourceRemove', src); }
}

async function verifie() {
  for (const [k, a] of Object.entries(st.actors)) {
    const l = (await rpc('connections', a)).filter((c) => !c.connected).map((c) => c.name);
    console.log(k.padEnd(5), short(a).padEnd(52), l.length ? 'libres : ' + l.join(', ') : 'tout raccorde');
  }
  if (st.actors.TQ2) console.log('regles TQ2', JSON.stringify((await rpc('smartRules', st.actors.TQ2)).rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
}

(async () => {
  const ph = { alim, verifie }[phase];
  if (!ph) throw new Error('usage : node silice-circuits.js alim [--dry] | verifie');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
