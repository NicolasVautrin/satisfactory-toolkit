// Arrivee de la silice du train (quai q3 de N211 O96) dans silice-1, et trop-plein vers silice-2 et silice-3 (utilisateur,
// 15/11/2026 : « je voudrais que l'overflow de la ligne pointee alimente les 2 autres lignes de maniere prioritaire »,
// « revois aussi le trajet des convoyeurs qui alimentent cette ligne bcp trop complique », « c'est tout droit les lignes
// de silice 2 et 3 sont en face a l'est », « go »).
// Trajet (calcule par routeur-air.js sur la base, tout est groupe a l'entree sud du couloir) :
//  - depuis le relais au pied du tampon (-1 004 ; -2 148 ; 4 m) : nord jusqu'a R0 (y -2 171), ascenseur jusqu'a R1 (34 m),
//    est jusqu'a R2 (x -960), ascenseur jusqu'a TP (80 m), nord le long de x -960 (R4, R5), est dans le fusionneur Mn pose
//    sur silice-1 au-dessus du champ de raffineries (x -941, y -2 259, 80 m). Remplace l'ancien trajet (montee a 90 m,
//    detour par x -927, redescente a 80 m, entree « entree silice-1 2 »), demonte, ainsi que le bout de tronc devenu mort.
//  - TP, repartiteur intelligent en haut de la montee : avant (nord) = tout, vers le tronc ; est = debordement, tout droit
//    vers l'est a 80 m le long de y -2 171 (O1, O2) jusqu'au repartiteur SPx (x -870) : nord -> A1 (y -2 195), ascenseur
//    jusqu'a A2 (110 m) -> fusionneur prioritaire P2 pose sur silice-2 (x -840) ; avant -> B0, B1 (y -2 185), ascenseur
//    jusqu'a B2 (105 m) -> fusionneur prioritaire P3 pose sur silice-3 (x -840). Priorite 1 a l'entree ouest de P2 et P3 :
//    la silice du train passe d'abord, l'atelier de silice de l'ouest reflue.
// usage : node silice-train.js pose [--dry] | verifie        etat : silice-train-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

// --arrivee : l'arrivee seule (utilisateur : « commence par revoir l'approche de la ligne 1 de silice ») ; TP pose avec sa
// sortie est libre, le trop-plein (relais O1 .. B2, fusionneurs P2 et P3) a poser ensuite sans --arrivee
const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry'), ARRIVEE = argv.includes('--arrivee');
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const FILE = path.join(__dirname, 'silice-train-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'rules', 'demontes']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const CP = path.join(__dirname, 'couloir-principal-state.json'), PS = path.join(__dirname, 'pile-couloir-tronc-state.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche|refuse/.test(e.message)) throw e; await sleep(1500); } } }
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const MRG = 'Recipe_ConveyorAttachmentMerger_C', SPL = 'Recipe_ConveyorAttachmentSplitter_C', SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C';
const PRIO = 'Recipe_ConveyorAttachmentMergerPriority_C', BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };

// --- Geometrie (uu) ----------------------------------------------------------------------------------------------------
const Z1 = 3400, Z2 = 8000, ZS3 = 10550, ZS2 = 11000;
const PIECES = {
  // arrivee
  R0: [MRG, -100400, -217100, 400, 'N'], R1: [MRG, -100400, -217100, Z1, 'E'], R2: [MRG, -96000, -217100, Z1, 'S'],
  TP: [SMART, -96000, -217100, Z2, 'N'], R4: [MRG, -96000, -221500, Z2, 'N'], R5: [MRG, -96000, -225900, Z2, 'E'],
  // trop-plein
  O1: [MRG, -92400, -217100, Z2, 'E'], O2: [MRG, -89600, -217100, Z2, 'E'], SPx: [SPL, -87000, -217100, Z2, 'E'],
  A1: [MRG, -87000, -219500, Z2, 'N'], A2: [MRG, -87000, -219500, ZS2, 'E'],
  B0: [MRG, -85800, -217100, Z2, 'N'], B1: [MRG, -85800, -218500, Z2, 'N'], B2: [MRG, -85800, -218500, ZS3, 'E'],
};
const ROLE = (k) => (/^(R\d|TP)$/.test(k) ? 'role:entree' : 'role:trop-plein');
// liaisons : [cle, de, sortie, vers, entree, ascenseur]
const LIENS_ARRIVEE = [['D0 > R0', 'D0', 'N', 'R0', 'S'], ['R0 > R1', 'R0', 'N', 'R1', 'N', true], ['R1 > R2', 'R1', 'E', 'R2', 'O'],
  ['R2 > TP', 'R2', 'S', 'TP', 'S', true], ['TP > R4', 'TP', 'N', 'R4', 'S'], ['R4 > R5', 'R4', 'N', 'R5', 'S'], ['R5 > Mn', 'R5', 'E', 'Mn', 'O']];
const LIENS_TP = [['TP > O1', 'TP', 'E', 'O1', 'O'], ['O1 > O2', 'O1', 'E', 'O2', 'O'], ['O2 > SPx', 'O2', 'E', 'SPx', 'O'],
  ['SPx > A1', 'SPx', 'N', 'A1', 'S'], ['A1 > A2', 'A1', 'N', 'A2', 'N', true], ['A2 > P2', 'A2', 'E', 'P2', 'O'],
  ['SPx > B0', 'SPx', 'E', 'B0', 'O'], ['B0 > B1', 'B0', 'N', 'B1', 'S'], ['B1 > B2', 'B1', 'N', 'B2', 'N', true], ['B2 > P3', 'B2', 'E', 'P3', 'O']];
// insertions : [cle, recette, ligne (pour l'etat de la pile), point, convoyeur porteur trouve par sa position]
const INSERTIONS = [['Mn', MRG, 'silice-1>1', { x: -94100, y: -225900, z: Z2 }], ['P3', PRIO, null, { x: -84000, y: -218500, z: ZS3 }],
  ['P2', PRIO, null, { x: -84000, y: -219500, z: ZS2 }]];

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(18), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  let r = await rpc('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || AIR); o.ignore = [...(o.ignore || []), SOFT];
    const t = await rpc('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(18), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('build', recipe, at, yaw, o); }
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
  if (!from || !to) { console.log(key.padEnd(18), 'a construire'); return null; }
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  const recipe = lift ? LIFT : BELT, base = lift ? { snapTolerance: 400 } : {};
  let r = await rpc('belt', recipe, from, a, { path: to, name: b }, Object.assign({ dryRun: DRY }, base));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, base, { ignore: [SOFT] });
    const t = await rpc('belt', recipe, from, a, { path: to, name: b }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(18), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('belt', recipe, from, a, { path: to, name: b }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
// convoyeur Mk6 qui passe au point (x, y a 1 m pres sur sa droite, z a 1,5 m pres)
async function porteur(at) {
  const items = (await rpc('scan', 'Build_ConveyorBeltMk6_C', at, 4000, 200)).items;
  for (const it of items) {
    const cs = (await rpc('connections', it.path)).filter((c) => /ConveyorAny/.test(c.name));
    if (cs.length !== 2) continue;
    const [a, b] = cs.map((c) => c.location);
    const sur = (u, v, w) => Math.min(u, v) - 100 < w && w < Math.max(u, v) + 100;
    if (sur(a.x, b.x, at.x) && sur(a.y, b.y, at.y) && Math.abs((a.z + b.z) / 2 - at.z) < 150 && (Math.abs(a.x - b.x) < 150 || Math.abs(a.y - b.y) < 150)) return it.path;
  }
  throw new Error('aucun convoyeur au point ' + JSON.stringify(at));
}
async function inserer(key, recipe, at) {
  if (st.actors[key]) return st.actors[key];
  const belt = await porteur(at);
  const vise = { x: at.x, y: at.y, z: at.z + 300 };
  const pre = await rpc('buildAim', recipe, vise, at, { onActor: belt, dryRun: true });
  if (DRY) { report(key + ' (sur ' + short(belt) + ')', pre); return null; }
  const souple = pre.blocking && pre.blocking.length === 1 && pre.blocking[0] === SOFT;
  if (pre.blocking && pre.blocking.length && !souple) throw new Error(key + ' : refuse ' + JSON.stringify(pre.blocking));
  const r = await rpc('buildAim', recipe, vise, at, souple ? { onActor: belt, ignore: [SOFT] } : { onActor: belt });
  report(key, r);
  st.actors[key] = r.actor; st.porteurs = st.porteurs || {}; st.porteurs[key] = belt; save();
  return r.actor;
}
const cc = async (conn) => String((await rpc('dump', conn, 1, 3, ['mConnectedComponent'])).mConnectedComponent || '');
const own = (c) => c.slice(0, c.lastIndexOf('.'));

// ancien trajet : du premier ascenseur apres D0 au convoyeur qui entre dans « entree silice-1 2 » (exclu)
async function ancienTrajet() {
  const cp = JSON.parse(fs.readFileSync(CP, 'utf8')), E2 = cp.actors['entree silice-1 2'];
  const out = [];
  let conn = await cc(st.actors.D0 + '.' + (await rpc('connections', st.actors.D0)).find((c) => c.direction === 'output').name);
  for (let k = 0; k < 60 && conn; k++) {
    const o = own(conn);
    if (o === E2) return { pieces: out, E2 };
    out.push(o);
    if (/ConveyorBelt|ConveyorLift/.test(o)) conn = await cc(o + '.ConveyorAny1');
    else { const s = (await rpc('connections', o)).filter((c) => c.direction === 'output' && c.connected); if (s.length !== 1) throw new Error('ancien trajet : ' + short(o) + ' a ' + s.length + ' sorties'); conn = s[0].to; }
  }
  throw new Error('ancien trajet : entree silice-1 2 pas atteinte');
}

async function pose() {
  // depart : relais au pied du tampon (premier relais apres le tampon du q3 de N211 O96)
  if (!st.actors.D0) {
    const near = (await rpc('scan', 'Build_ConveyorAttachmentMerger_C', { x: -100400, y: -214800, z: 400 }, 150, 2)).items;
    if (!near.length) throw new Error('relais de depart introuvable');
    st.actors.D0 = near[0].path; save();
  }
  const src = await require('./tracer').loadArea({ x0: -101200, y0: -227000, x1: -83400, y1: -213600 });
  try {
    // 1. pieces seules (aucun raccord : rien ne change pour les lignes)
    for (const [k, [rec, x, y, z, cap]] of Object.entries(PIECES)) {
      if (ARRIVEE && ROLE(k) !== 'role:entree') continue;
      etiquettes('circuit:silice-1', ROLE(k));
      await build(k, rec, { x, y, z }, CAP[cap], AIR);
    }
    if (st.actors.TP && !st.rules.TP && !DRY) {
      const est = await port(st.actors.TP, 'output', 'E');
      const r = await rpc('smartRules', st.actors.TP, [{ item: 'any', output: 0 }, { item: 'overflow', output: est === 'Output2' ? 1 : 2 }]);
      st.rules.TP = est; save();
      console.log('regles TP'.padEnd(18), 'avant = tout, est (' + est + ') = debordement', JSON.stringify(r.rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
    }
    // 2. insertions sur les lignes (le jeu coupe le convoyeur ; la ligne continue de passer)
    for (const [k, rec, , at] of INSERTIONS) {
      if (ARRIVEE && k !== 'Mn') continue;
      etiquettes(k === 'Mn' ? 'circuit:silice-1' : k === 'P2' ? 'circuit:silice-2' : 'circuit:silice-3', k === 'Mn' ? 'role:entree' : 'role:appoint');
      await inserer(k, rec, at);
    }
    for (const k of ['P2', 'P3']) {
      const PM = st.actors[k];
      if (!PM || st.rules[k] || DRY) continue;
      const ins = (await rpc('connections', PM)).filter((c) => c.direction === 'input');
      const prios = Object.fromEntries(ins.map((c) => [c.name, c.normal.x < -0.7 ? 1 : 0]));
      const r = await rpc('mergerPriorities', PM, prios);
      st.rules[k] = prios; save();
      console.log(('priorites ' + k).padEnd(18), JSON.stringify(r.priorities), '(ouest : ' + ins.find((c) => c.normal.x < -0.7).name + ')');
    }
    if (DRY) { const a = await ancienTrajet(); console.log('ancien trajet a demonter :', a.pieces.length, 'pieces'); return; }
    // 3. ancien trajet demonte (la silice du train ne passe plus jusqu'au raccord suivant)
    if (!st.ancien) { const a = await ancienTrajet(); st.ancien = a.pieces; st.E2 = a.E2; save(); }
    for (const p of st.ancien) {
      if (st.demontes[p]) continue;
      const r = await rpc('dismantle', p, true).catch((e) => ({ err: e.message }));
      st.demontes[p] = r.err ? 'ERREUR ' + r.err : true; save();
    }
    console.log('ancien trajet demonte :', Object.keys(st.demontes).length, 'pieces');
    await sleep(3000);
    // 4. raccords de l'arrivee, puis du trop-plein
    const A = (k) => st.actors[k];
    for (const [key, de, s, vers, e, l] of LIENS_ARRIVEE) { etiquettes('circuit:silice-1', 'role:entree'); await lien(key, A(de), s, A(vers), e, l); }
    if (!ARRIVEE) for (const [key, de, s, vers, e, l] of LIENS_TP) { etiquettes('circuit:silice-1', 'role:trop-plein'); await lien(key, A(de), s, A(vers), e, l); }
    // 5. bout de tronc mort : « entree silice-1 2 » et les convoyeurs jusqu'a Mn ; etats du couloir et de la pile mis a jour
    await boutMort();
  } finally { etiquettes(); await rpc('streamingSourceRemove', src); }
}

async function boutMort() {
  if (st.boutMort) return;
  const Mn = st.actors.Mn, morts = [st.E2];
  let conn = await cc(st.E2 + '.' + (await rpc('connections', st.E2)).find((c) => c.direction === 'output').name);
  for (let k = 0; k < 20 && conn && own(conn) !== Mn; k++) { const o = own(conn); morts.push(o); conn = await cc(o + '.ConveyorAny1'); }
  if (!conn || own(conn) !== Mn) throw new Error('bout mort : Mn pas atteint depuis entree silice-1 2');
  for (const p of morts) { const r = await rpc('dismantle', p, true).catch((e) => ({ err: e.message })); console.log('demonte (bout mort)', short(p), r.err || ''); }
  const ps = JSON.parse(fs.readFileSync(PS, 'utf8')), segs = ps.lignes['silice-1>1'];
  ps.lignes['silice-1>1'] = segs.filter((s) => !morts.includes(s));
  // moitie aval du convoyeur coupe par Mn : nouveau premier troncon de la ligne
  const aval = own(await cc(Mn + '.Output1'));
  if (!ps.lignes['silice-1>1'].includes(aval)) ps.lignes['silice-1>1'].unshift(aval);
  fs.writeFileSync(PS, JSON.stringify(ps, null, 1));
  const cp = JSON.parse(fs.readFileSync(CP, 'utf8')), retires = new Set([...st.ancien, ...morts]);
  for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(cp[t])) if (retires.has(String(v))) delete cp[t][k];
  fs.writeFileSync(CP, JSON.stringify(cp, null, 1) + '\n');
  st.boutMort = morts; save();
  console.log('bout mort demonte :', morts.length, 'pieces ; etats du couloir et de la pile mis a jour');
}

async function verifie() {
  let libres = 0;
  for (const [k, a] of Object.entries(st.actors)) {
    const cs = await rpc('connections', a), l = cs.filter((c) => !c.connected).map((c) => c.name);
    libres += l.length;
    console.log(k.padEnd(5), short(a).padEnd(52), l.length ? 'libres : ' + l.join(', ') : 'tout raccorde');
  }
  console.log('regles TP', JSON.stringify((await rpc('smartRules', st.actors.TP)).rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
  for (const k of ['P2', 'P3']) if (st.actors[k]) console.log('priorites', k, JSON.stringify((await rpc('mergerPriorities', st.actors[k])).priorities));
}

(async () => {
  const ph = { pose, verifie }[phase];
  if (!ph) throw new Error('usage : node silice-train.js pose [--dry] | verifie');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
