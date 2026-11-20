// Trop-plein du quai de quartz (q4 de N211 O96) vers l'atelier de silice du sud, prioritaire (utilisateur, 15/11/2026 :
// « on va envoyer le trop plein du quai quartz vers les assembleurs de silice au sud », « en prioritaire », « envoie le au
// sud »). Repartiteur intelligent TQ pose sur la ligne du quai, en haut de la montee du tampon (x -1 020, y -2 168, 55 m) :
// avant (nord, vers les raffineries de cristal de quartz) = tout, est = debordement ; relais Q0 (x -1 000) puis tout droit
// vers le sud a 55 m le long de x -1 000 (relais tous les 40 m) jusqu'a y -1 488, l'est le long de y -1 488 jusqu'a
// x -909, montee de 12 m, et entree nord du relais (-909 ; -1 469 ; 67 m) de la ligne de quartz de la foreuse de l'atelier,
// remplace ensuite par un fusionneur prioritaire (node fusionneur-prioritaire.js Build_ConveyorAttachmentMerger_C_2144787334
// N, priorite au nord) : le quartz du train passe d'abord, celui de la foreuse reflue.
// usage : node quartz-sud.js pose [--dry] | verifie        etat : quartz-sud-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'quartz-sud-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'rules']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche|refuse/.test(e.message)) throw e; await sleep(1500); } } }
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const MRG = 'Recipe_ConveyorAttachmentMerger_C', SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C';
const BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };

// --- Geometrie (uu) ----------------------------------------------------------------------------------------------------
const Z = 5500, ZA = 6700, XC = -100000, YD = -216800, YF = -148800, XA = -90900;
const BELT_TQ = PRE + 'Build_ConveyorBeltMk6_C_2143825284';   // ligne du quai, (-1 020 ; -2 151) -> (-1 020 ; -2 185), 55 m
const RELAIS_ARRIVEE = PRE + 'Build_ConveyorAttachmentMerger_C_2144787334'; // (-909 ; -1 469 ; 67 m), ligne de la foreuse
// relais : Q0 (tournant au sud) puis tous les 40 m le long de x -1 000 ; QF (tournant a l'est) ; QE (intermediaire) ;
// QB (pied de la montee) et QH (haut, sortie au sud vers le fusionneur prioritaire)
const RELAIS = [['Q0', XC, YD, Z, 'S']];
for (let i = 1, y = YD + 4000; y < YF; i++, y += 4000) RELAIS.push(['Q' + i, XC, y, Z, 'S']);
RELAIS.push(['QF', XC, YF, Z, 'E'], ['QE', -95500, YF, Z, 'E'], ['QB', XA, YF, Z, 'E'], ['QH', XA, YF, ZA, 'S']);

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
async function lien(key, from, fromDir, to, toDir, lift) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(14), 'a construire'); return null; }
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  const recipe = lift ? LIFT : BELT, base = lift ? { snapTolerance: 400 } : {};
  let r = await rpc('belt', recipe, from, a, { path: to, name: b }, Object.assign({ dryRun: DRY }, base));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, base, { ignore: [SOFT] });
    const t = await rpc('belt', recipe, from, a, { path: to, name: b }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(14), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('belt', recipe, from, a, { path: to, name: b }, o); }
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

async function pose() {
  // arrivee : entree nord du relais de la ligne de la foreuse ; il est remplace ensuite par un fusionneur prioritaire
  // (node fusionneur-prioritaire.js <relais> N : l'outil veut l'entree prioritaire deja raccordee)
  const PM = RELAIS_ARRIVEE;
  const src = await require('./tracer').loadArea({ x0: -102600, y0: -217600, x1: -90000, y1: -146400 });
  try {
    etiquettes('circuit:quartz-sud', 'role:trop-plein');
    for (const [k, x, y, z, cap] of RELAIS) await build(k, MRG, { x, y, z }, CAP[cap], AIR);
    const TQ = await inserer('TQ', SMART, BELT_TQ, { x: -102000, y: YD, z: Z });
    if (TQ && !st.rules.TQ) {
      const est = await port(TQ, 'output', 'E');
      const r = await rpc('smartRules', TQ, [{ item: 'any', output: 0 }, { item: 'overflow', output: est === 'Output2' ? 1 : 2 }]);
      st.rules.TQ = est; save();
      console.log('regles TQ'.padEnd(14), 'avant = tout, est (' + est + ') = debordement', JSON.stringify(r.rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
    }
    if (DRY) { console.log('raccords : apres la pose des relais (essai a blanc impossible avant)'); return; }
    const A = (k) => st.actors[k], col = RELAIS.filter(([k]) => /^Q\d+$/.test(k)).map(([k]) => k);
    await lien('TQ > Q0', TQ, 'E', A('Q0'), 'O');
    for (let i = 1; i < col.length; i++) await lien(col[i - 1] + ' > ' + col[i], A(col[i - 1]), 'S', A(col[i]), 'N');
    await lien(col[col.length - 1] + ' > QF', A(col[col.length - 1]), 'S', A('QF'), 'N');
    await lien('QF > QE', A('QF'), 'E', A('QE'), 'O');
    await lien('QE > QB', A('QE'), 'E', A('QB'), 'O');
    await lien('QB > QH', A('QB'), 'E', A('QH'), 'E', true);
    await lien('QH > fusionneur', A('QH'), 'S', PM, 'N');
  } finally { etiquettes(); await rpc('streamingSourceRemove', src); }
}

async function verifie() {
  for (const [k, a] of Object.entries(st.actors)) {
    const l = (await rpc('connections', a)).filter((c) => !c.connected).map((c) => c.name);
    console.log(k.padEnd(5), short(a).padEnd(52), l.length ? 'libres : ' + l.join(', ') : 'tout raccorde');
  }
  if (st.actors.TQ) console.log('regles TQ', JSON.stringify((await rpc('smartRules', st.actors.TQ)).rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
}

(async () => {
  const ph = { pose, verifie }[phase];
  if (!ph) throw new Error('usage : node quartz-sud.js pose [--dry] | verifie');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
