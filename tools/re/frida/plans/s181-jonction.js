// Jonction de S181 (30/11/2026, utilisateur : « non maintenant tu t'occupes de ce bordel », puis « go on verra apres ») :
// raccords entre le tronc de S165 (axe u 175, colonnes c4 v 250, c5 v 210, c6 v 170, etages 33-81 m), la pile
// s181-s227 (axe v 205, prolongee par une colonne N en (152 ; 205)), la pile s181-s113 (u 160, 211-215 m) et le couloir
// des arrivees (u 139,5, 97-113 m). Regles du jour : le moins de pieces possible, lignes chainees de pile en pile, un
// relais seulement pour porter un ascenseur qui n'a rien d'autre ou s'accrocher ou pour une vraie fusion.
// Plan controle hors jeu (scratchpad jonction-plan.js) : pas de croisement entre pieces neuves ni avec l'existant garde.
// Phases (chacune reprend ou elle s'est arretee ; --dry : essai a blanc quand c'est possible) :
//   fer             : deux convoyeurs a la place de deux relais avant la tete du fer du tronc (refait ensuite par
//                     l'utilisateur : ligne de fer du tronc prolongee jusqu'a c2, fusionneurs poses sur ses troncons)
//   rotors          : premiere version, avec relais porteur (remplacee par rotors-seul)
//   rotors-seul     : relais de depart (125 ; 260 ; 80 m) -> ascenseur pose seul (165 ; 260) 80 -> 59 m -> tronc c4
//   caterium-reste  : relais mort de l'ancienne route du caterium (montage de l'utilisateur garde)
//   calcaire        : relais de bout de s181-s227 -> fusionneur pose sur le tronc entre c5 et c6 (79 m)
//   sorties-s227    : limiteurs de S222 et caoutchouc directement aux pieces qui portent leurs colonnes vers s181-s113
//   alclad          : ascenseur accroche a l'entree de la tete alclad des arrivees, convoyeur depuis c4
//   osc-quartz      : colonne N de s181-s227, chainage depuis c5 (--etape plans | raccords)
//   limiteurs-tronc : fusionneur pose sur s181-s113, colonne de 4 ascenseurs descendue jusqu'a 55 m, convoyeur depuis c4
//   poutres         : sortie des arrivees a 397, ascenseur seul + ascenseur, fusionneur sur le tronc entre c0 et c1
//                     (--etape tronc | arrivees | descente, puis pile-convoyeurs arrivees convoyeurs --ligne poutres)
// Repere du bloc S181 : u nord, v est (L(u, v, z m)). Etat : s181-jonction-state.json. Etiquettes : module:s181,
// circuit:s181-jonction, role:<ligne>, et les etiquettes ligne:<cle> des pieces remplacees.
'use strict';
const fs = require('fs');
const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur, REC } = require('./pose-lib');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const phase = argv.find((a) => !a.startsWith('--'));
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? undefined : argv[i + 1]; };
const R = repere({ centre: { x: -186319.6251195969, y: 201332.79810252093 }, axe: 338, origine: { x: -86200, y: -254500 }, dz: 1700 });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, 's181-jonction-state.json'), dry: DRY, nom: 'jonction S181', appel: call });
const T = require('./trajet-lib')({ P, call, REC });
const TAG = 'module:s181', CIRC = 'circuit:s181-jonction';
const L = (u, v, zm) => ({ x: Math.round(-86200 + 100 * v), y: Math.round(-254500 - 100 * u), z: Math.round(zm * 100 - 1700) });
const CAP = { E: 0, S: 90, O: 180, N: -90 };
const SOFT = 'FGCDEncroachingSoftClearance';
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const full = (a) => (String(a).includes('/') ? a : PRE + (String(a).startsWith('Build_') ? a : a));
const B = (id) => full(id);
const J = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const W = (f, o) => { if (!DRY) fs.writeFileSync(path.join(__dirname, f), JSON.stringify(o, null, 1) + (f.startsWith('layouts/') ? '\n' : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const st = P.st;
st.fait = st.fait || {};

// etiquettes ligne:<cle> des pieces a remplacer (relues avant le demontage)
async function lignesDe(ids) {
  const out = new Set();
  for (const id of ids) {
    try { for (const t of ((await call('tags', full(id))) || {}).tags || []) if (t.startsWith('ligne:')) out.add(t); } catch (e) { /* introuvable */ }
  }
  return [...out];
}
// demontage d'un lot (client.js : reseau avant les batiments), pieces deja absentes comptees a part
async function demonter(cle, ids) {
  if (st.fait[cle]) return;
  const vivants = [];
  for (const id of ids) {
    try { await call('pose', full(id)); vivants.push(full(id)); } catch (e) { console.log('  introuvable', short(id)); }
  }
  console.log(cle.padEnd(44), DRY ? 'demonterait' : 'demonte', vivants.length, '/', ids.length);
  if (DRY || !vivants.length) { if (!DRY) { st.fait[cle] = true; P.save(); } return; }
  await call('dismantleMany', vivants, true);
  st.fait[cle] = true; P.save();
  await sleep(1000);
}
// convoyeur entre deux connecteurs, degagement souple accepte apres un essai a blanc sans autre refus
async function lien(cle, de, nde, a, na, opts = {}) {
  if (st.links[cle]) return st.links[cle];
  const pre = await call('belt', REC.belt, de, nde, { path: a, name: na }, Object.assign({ dryRun: true }, opts));
  const autres = (pre.blocking || []).filter((d) => d !== SOFT);
  if (autres.length) throw new Error(cle + ' : refuse ' + JSON.stringify(autres));
  if (DRY) { console.log(cle.padEnd(44), 'essai', JSON.stringify(pre.blocking || [])); return null; }
  const r = await call('belt', REC.belt, de, nde, { path: a, name: na }, Object.assign({ ignore: [SOFT] }, opts));
  if (!r.built) throw new Error(cle + ' : non construit ' + JSON.stringify(r.blocking || r));
  if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(cle + ' : bout non accroche ' + JSON.stringify(r.snapped));
  console.log(cle.padEnd(44), 'construit', short(r.actor), JSON.stringify(pre.blocking || []));
  st.links[cle] = r.actor; P.save();
  return r.actor;
}
// convoyeur d'un connecteur jusqu'a un etage d'une colonne de pile (comme pile-convoyeurs.js : point d'accroche vise
// 30 cm avant, du cote d'arrivee ; s = sens de la ligne dans sa pile)
async function versPile(cle, de, nde, pole, s) {
  if (st.links[cle]) return st.links[cle];
  const sn = (await call('connections', pole)).find((c) => c.name === 'SnapOnly0');
  const to = { x: sn.location.x - s * sn.normal.x * 30, y: sn.location.y - s * sn.normal.y * 30, z: sn.location.z };
  const pre = await call('belt', REC.belt, de, nde, to, { dryRun: true, endOnActor: pole });
  const autres = (pre.blocking || []).filter((d) => d !== SOFT);
  if (autres.length) throw new Error(cle + ' : refuse ' + JSON.stringify(autres));
  if (DRY) { console.log(cle.padEnd(44), 'essai', JSON.stringify(pre.blocking || [])); return null; }
  const r = await call('belt', REC.belt, de, nde, to, { ignore: [SOFT], endOnActor: pole });
  if (!r.built) throw new Error(cle + ' : non construit ' + JSON.stringify(r.blocking || r));
  console.log(cle.padEnd(44), 'construit', short(r.actor), JSON.stringify(pre.blocking || []));
  st.links[cle] = r.actor; P.save();
  return r.actor;
}
// fusionneur pose sur un convoyeur existant (pile ou ligne), comme l'utilisateur (30/11/2026) : le jeu coupe le convoyeur en
// deux ; les deux moities recoivent les etiquettes du convoyeur coupe et le remplacent dans l'etat de la pile (sp, ligne)
async function inserer(key, belt, at, sp, ligne, recette = REC.merger) {
  if (st.actors[key]) return st.actors[key];
  const tags = ((await call('tags', belt)) || {}).tags || [];
  const vise = { x: at.x, y: at.y, z: at.z + 300 };
  const pre = await call('buildAim', recette, vise, at, { onActor: belt, dryRun: true });
  const autres = (pre.blocking || []).filter((d) => d !== SOFT);
  if (autres.length) throw new Error(key + ' : refuse ' + JSON.stringify(autres));
  if (DRY) { console.log(key.padEnd(44), 'essai', JSON.stringify(pre.blocking || [])); return null; }
  const r = await call('buildAim', recette, vise, at, { onActor: belt, ignore: [SOFT] });
  if (!r.built) throw new Error(key + ' : non construit ' + JSON.stringify(r.blocking || r));
  st.actors[key] = r.actor; P.save();
  const cs = await call('connections', r.actor), cut = (n) => { const c = cs.find((x) => x.name === n); return c && c.connected ? full(c.to.slice(0, c.to.lastIndexOf('.'))) : null; };
  const h1 = cut('Input1'), h2 = cut('Output1');
  for (const h of [h1, h2]) if (h && tags.length) await call('tags', h, tags);
  if (sp && ligne && h1 && h2) {
    const segs = sp.lignes[ligne], i = segs.findIndex((s) => full(s) === full(belt));
    if (i >= 0) segs.splice(i, 1, h1, h2);
  }
  console.log(key.padEnd(44), 'construit', short(r.actor), '| moities', short(h1 || '?'), short(h2 || '?'), JSON.stringify(pre.blocking || []));
  return r.actor;
}
// ascenseur accroche a l'entree d'une piece (il la nourrit par son haut ou son bas), jusqu'a la hauteur zm (m), bras libre
// tourne vers bras (N, S, E, O) ; molettes essayees comme colonne() de trajet-lib
const DIRS = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
async function ascenseurSous(key, actor, entree, zm, bras) {
  if (st.links[key]) return st.links[key];
  const at = (await call('connections', actor)).find((c) => c.name === entree).location, z = L(0, 0, zm).z;
  const why = [];
  for (const es of [0, 180, 90, 270]) {
    let r;
    try { r = await call('belt', REC.lift, actor, entree, { x: at.x, y: at.y, z }, { endZ: z, snapTolerance: 400, endScroll: es }); } catch (e) { why.push(es + ' : ' + e.message.slice(0, 120)); continue; }
    if (!r.built) { why.push(es + ' : ' + JSON.stringify(r.blocking || r).slice(0, 120)); continue; }
    const f = (await call('connections', r.actor)).find((c) => !c.connected);
    const d = f ? f.normal.x * DIRS[bras].x + f.normal.y * DIRS[bras].y : -1;
    if (f && d > 0.9 && Math.abs(f.location.z - z) < 150) {
      st.links[key] = r.actor; P.save();
      console.log(key.padEnd(44), 'construit', short(r.actor), 'bras libre', f.name, 'a', ((f.location.z + 1700) / 100).toFixed(1), 'm');
      return r.actor;
    }
    why.push(es + ' : bras vers (' + (f ? f.normal.x.toFixed(2) + ', ' + f.normal.y.toFixed(2) + ') a ' + ((f.location.z + 1700) / 100).toFixed(1) + ' m' : 'aucun bout libre'));
    await call('dismantle', r.actor, true);
    await sleep(1500);
  }
  throw new Error(key + ' non pose (' + why.join(' ; ') + ')');
}
// colonne d'ascenseurs qui descend d'une entree (accroche au haut) jusqu'a zm, bras contre bras (zigzag dans 4 m), le bras
// libre du dernier tourne vers bras ; chaque ascenseur est accroche a l'entree libre du precedent
async function colonneSous(key, actor, entree, zm, bras) {
  const z0 = (await call('connections', actor)).find((c) => c.name === entree).location.z, z1 = L(0, 0, zm).z;
  const n = Math.max(1, Math.ceil(Math.abs(z0 - z1) / 4800)), h = (z0 - z1) / n;
  let prev = actor, pin = entree;
  for (let k = 0; k < n; k++) {
    const kk = key + ' ' + (k + 1) + '/' + n, last = k === n - 1, zEnd = Math.round(z0 - h * (k + 1));
    if (st.links[kk]) { prev = st.links[kk]; pin = (await call('connections', prev)).find((c) => c.direction === 'input' && !c.connected || (c.direction === 'input' && k < n - 1)).name; continue; }
    const at = (await call('connections', prev)).find((c) => c.name === pin).location;
    const why = [];
    let ok = null;
    for (const es of last ? [0, 180, 90, 270] : [0]) {
      let r;
      try { r = await call('belt', REC.lift, prev, pin, { x: at.x, y: at.y, z: zEnd }, { endZ: zEnd, snapTolerance: k ? 1000 : 400, endScroll: es }); } catch (e) { why.push(es + ' : ' + e.message.slice(0, 120)); continue; }
      if (!r.built) { why.push(es + ' : ' + JSON.stringify(r.blocking || r).slice(0, 120)); continue; }
      const f = (await call('connections', r.actor)).find((c) => !c.connected);
      const d = f && last ? f.normal.x * DIRS[bras].x + f.normal.y * DIRS[bras].y : 1;
      if (f && d > 0.9 && Math.abs(f.location.z - zEnd) < 150) { ok = r.actor; break; }
      why.push(es + ' : bras ' + (f ? '(' + f.normal.x.toFixed(2) + ', ' + f.normal.y.toFixed(2) + ') a ' + ((f.location.z + 1700) / 100).toFixed(1) + ' m' : 'aucun bout libre'));
      await call('dismantle', r.actor, true);
      await sleep(1500);
    }
    if (!ok) throw new Error(kk + ' non pose (' + why.join(' ; ') + ')');
    st.links[kk] = ok; P.save();
    prev = ok; pin = (await call('connections', ok)).find((c) => !c.connected).name;
    console.log(kk.padEnd(44), 'construit', short(ok), 'jusqu\'a', ((zEnd + 1700) / 100).toFixed(1), 'm, bout libre', pin);
    await sleep(800);
  }
  return prev;
}
// ascenseur pose seul (agent : liftFree, 30/11/2026) en (u ; v), de zBas a zHaut (m) ; down : la ligne descend (entree en
// haut) ; bras du haut et du bas tournes vers N, S, E ou O du repere. Le pied suit les axes du monde : bras a 0 deg du monde,
// soit 360 - axe dans le repere ; molette du pied = cap voulu du bras du bas - (360 - axe), molette du haut = ecart entre
// les deux bras (releve sur l'ascenseur des poutres le 30/11/2026)
const ANG = { E: 0, S: 90, O: 180, N: 270 };
// cap d'un bras : lettre (N, S, E, O) ou angle en degres dans le repere (E 0, S 90, O 180, N 270)
const ang = (b) => (typeof b === 'number' ? b : ANG[b]);
const dirOf = (b) => (typeof b === 'number' ? { x: Math.cos((b * Math.PI) / 180), y: Math.sin((b * Math.PI) / 180) } : DIRS[b]);
// cap (repere) du point (u ; v) vers le point (u2 ; v2)
const capVers = (u, v, u2, v2) => (((Math.atan2(-(u2 - u), v2 - v) * 180) / Math.PI) + 360) % 360;
async function ascenseurSeul(key, u, v, zBas, zHaut, down, brasHaut, brasBas) {
  if (st.links[key]) return st.links[key];
  const base = 360 - R.axe, m = (x) => ((x % 360) + 360) % 360;
  // la molette du haut ne tourne le bras du haut que par quarts de tour par rapport au bras du bas (releve le 30/11/2026 :
  // 212 demande, 180 obtenu) : le bras du haut prend le quart de tour le plus proche du cap demande
  const es = m(Math.round((ang(brasHaut) - ang(brasBas)) / 90) * 90), ss = m(ang(brasBas) - base);
  if (typeof brasHaut === 'number') brasHaut = m(ang(brasBas) + es);
  const pre = await call('liftFree', REC.lift, L(u, v, zBas), { topZ: L(0, 0, zHaut).z, down, startScroll: ss, endScroll: es, ignore: ['FGCDInvalidFloor'], dryRun: true });
  const autres = (pre.blocking || []).filter((d) => d !== SOFT);
  if (autres.length) throw new Error(key + ' : refuse ' + JSON.stringify(autres));
  if (DRY) { console.log(key.padEnd(44), 'essai', JSON.stringify(pre.blocking || [])); return null; }
  const r = await call('liftFree', REC.lift, L(u, v, zBas), { topZ: L(0, 0, zHaut).z, down, startScroll: ss, endScroll: es, ignore: ['FGCDInvalidFloor', SOFT] });
  if (!r.built) throw new Error(key + ' : non construit ' + JSON.stringify(r.blocking || r));
  const cs = await call('connections', r.actor), hz = Math.max(...cs.map((c) => c.location.z));
  const haut = cs.find((c) => c.location.z === hz), bas = cs.find((c) => c !== haut);
  const ok = (c, b) => c.normal.x * dirOf(b).x + c.normal.y * dirOf(b).y > 0.9;
  if (!ok(haut, brasHaut) || !ok(bas, brasBas) || haut.direction !== (down ? 'input' : 'output')) {
    await call('dismantle', r.actor, true);
    throw new Error(key + ' : bras ou sens faux (haut ' + haut.direction + ' ' + JSON.stringify(haut.normal) + ', bas ' + JSON.stringify(bas.normal) + '), demonte');
  }
  st.links[key] = r.actor; P.save();
  console.log(key.padEnd(44), 'construit', short(r.actor), 'de', zBas, 'a', zHaut, 'm', down ? '(descend)' : '(monte)');
  return r.actor;
}
const libre = async (a, dir) => ((await call('connections', a)).find((c) => c.direction === dir && !c.connected) || {}).name;
const TRONC = 'layouts/pile-s165-tronc.json', TRONC_ST = 'pile-s165-tronc-state.json';
const poteau = (stp, j, etage) => full(stp.colonnes[j][etage - 1]);

(async () => {
  if (phase === 'fer') {
    // branche A (montee du sol en (151 ; 255)) : relais (147 ; 250) -> [relais droit (155 ; 250)] -> tete ; branche B
    // (montee en (160 ; 240)) : relais (160 ; 244) -> [relais d'angle (165 ; 244)] -> tete. Les deux relais entre crochets
    // ne portent rien : un convoyeur direct chacun.
    const vieux = ['Build_ConveyorBeltMk6_C_2146214305', 'Build_ConveyorBeltMk6_C_2146214212', 'Build_ConveyorBeltMk6_C_2146202636', 'Build_ConveyorBeltMk6_C_2146202594', 'Build_ConveyorAttachmentMerger_C_2146214358', 'Build_ConveyorAttachmentMerger_C_2146202692'];
    st.tags = st.tags || {};
    if (!st.tags.fer) { st.tags.fer = await lignesDe(vieux); P.save(); }
    etiquettes(TAG, CIRC, 'role:fer', ...st.tags.fer);
    await demonter('fer : relais inutiles', vieux);
    const tete = B('Build_ConveyorAttachmentMerger_C_2146476121');
    await lien('fer A > tete', B('Build_ConveyorAttachmentMerger_C_2146214461'), 'Output1', tete, 'Input1');
    await lien('fer B > tete', B('Build_ConveyorAttachmentMerger_C_2146202804'), 'Output1', tete, 'Input3');
  } else if (phase === 'rotors') {
    // relais de depart des rotors (125 ; 260 ; 80 m) -> nord -> relais (161 ; 260 ; 80 m) qui porte l'ascenseur
    // (165 ; 260) 80 -> 59 m, bras au nord -> tronc c4 etage 14
    const vieux = ['Build_ConveyorBeltMk6_C_2146271310', 'Build_ConveyorBeltMk6_C_2146270977', 'Build_ConveyorBeltMk6_C_2146270882', 'Build_ConveyorBeltMk6_C_2146435625', 'Build_ConveyorLiftMk6_C_2146271151', 'Build_ConveyorAttachmentMerger_C_2146271378', 'Build_ConveyorAttachmentMerger_C_2146271203', 'Build_ConveyorAttachmentMerger_C_2146271035', 'Build_ConveyorAttachmentMerger_C_2146476009'];
    st.tags = st.tags || {};
    if (!st.tags.rotors) { st.tags.rotors = await lignesDe(vieux); P.save(); }
    etiquettes(TAG, CIRC, 'role:rotors', ...st.tags.rotors);
    const depart = B('Build_ConveyorAttachmentMerger_C_2146271584');
    if (DRY) { await P.build('rotors relais', REC.merger, L(161, 260, 80), CAP.N); return; }
    await demonter('rotors : ancienne route', vieux);
    const rel = await P.build('rotors relais', REC.merger, L(161, 260, 80), CAP.N);
    await lien('rotors depart > relais', depart, 'Output1', rel, 'Input1');
    const lift = await T.colonne('rotors', rel, 'N', L(0, 0, 80).z, L(0, 0, 59).z, 'N');
    st.actors['rotors ascenseur'] = lift; P.save();
    // tronc : depart neuf (ascenseur -> c4), devant les troncons gardes
    const lay = J(TRONC), sp = J(TRONC_ST), ln = lay.lignes.find((l) => l.id === 'rotors');
    const out = await libre(lift, 'output');
    const d = await versPile('rotors ascenseur > tronc c4', lift, out, poteau(sp, ln.entree, ln.etage), 1);
    const segs = sp.lignes.rotors;
    if (segs[0] !== d) {
      if (/2146435625/.test(segs[0])) segs.shift();
      segs.unshift(d);
      ln.de = short(lift) + '.' + out;
      W(TRONC_ST, sp); W(TRONC, lay);
    }
    console.log('tronc rotors : de =', ln.de, '| troncons', segs.length);
  } else if (phase === 'rotors-seul') {
    // rotors sans relais (ascenseur pose seul, 30/11/2026) : relais de depart (125 ; 260 ; 80 m) -> un convoyeur droit vers
    // le nord -> ascenseur seul (165 ; 260) de 80 a 59 m, entree en haut au sud, bras du bas au nord -> tronc c4. Partent
    // le relais (161 ; 260), son convoyeur, l'ancien ascenseur et son convoyeur vers c4.
    const sp = J(TRONC_ST), lay = J(TRONC), ln = lay.lignes.find((l) => l.id === 'rotors');
    etiquettes(TAG, CIRC, 'role:rotors', ...(st.tags.rotors || []));
    const vieux = [st.links['rotors depart > relais'], st.actors['rotors relais'], st.links['rotors ascenseur 1/1'], st.links['rotors ascenseur > tronc c4']].filter(Boolean);
    if (DRY) { console.log('demonterait', vieux.map(short).join(' ')); return; }
    await demonter('rotors : relais et ancienne descente', vieux);
    const A = await ascenseurSeul('rotors ascenseur seul', 165, 260, 59, 80, true, 'S', 'N');
    const cs = await call('connections', A), entree = cs.find((c) => c.direction === 'input').name, sortie = cs.find((c) => c.direction === 'output').name;
    await lien('rotors depart > ascenseur seul', B('Build_ConveyorAttachmentMerger_C_2146271584'), 'Output1', A, entree);
    const d = await versPile('rotors ascenseur seul > tronc c4', A, sortie, poteau(sp, ln.entree, ln.etage), 1);
    const segs = sp.lignes.rotors;
    if (full(segs[0]) !== full(d)) {
      if (vieux.some((x) => full(x) === full(segs[0]))) segs.shift();
      segs.unshift(d); ln.de = short(A) + '.' + sortie;
      W(TRONC_ST, sp); W(TRONC, lay);
    }
  } else if (phase === 's113-bout') {
    // bout de s113 (30/11/2026, choix de l'utilisateur : « partage sur le tronc ») : une seule ligne du tronc par produit.
    // Oscillateurs, alclad, quartz et uranium descendent du bout de s113 (c14) par 4 colonnes d'ascenseurs alignees (le haut
    // de chacune pose seul, bras tourne vers c14), puis un convoyeur droit vers le sud jusqu'a un fusionneur pose sur leur
    // ligne du tronc entre c0 et c1 (lignes parties a vide de c0). Le transit se separe sur le tronc par un repartiteur :
    // oscillateurs et quartz entre c5 et c6 (vers la colonne N de s181-s227), alclad entre c4 et c5 (vers les arrivees). Les
    // lignes de transit du tronc entre c0 et c5 disparaissent, avec les relais, repartiteurs et tetes du bout de s113.
    // Etapes : --etape demontage | colonnes | sorties | partages
    const etape = opt('etape');
    const S113L = 'layouts/pile-s113.json', S113S = 'pile-s113-state.json', A = 'layouts/pile-s181-s227.json', AS = 'pile-s181-s227-state.json';
    const C14 = [247.1, 390.3];
    // colonnes : u, v, haut (m, etage de s113), bas (m, etage du tronc), ligne du tronc, cles du plan
    const COL = {
      osc: { u: 225.2, v: 385.8, haut: 203, bas: 65, tronc: 'osc', plan: ['osc:S90O198>S165O195', 'osc:S90O198>S222O139'] },
      uranium: { u: 221.2, v: 395.8, haut: 205, bas: 81, tronc: 'uranium', plan: ['Uranium:S52O76>S165O195'] },
      alclad: { u: 226.7, v: 382.1, haut: 207, bas: 47, tronc: 'alclad', plan: ['alc:S90O198>S165O195', 'alc:S90O198>S181O168'] },
      quartz: { u: 228.2, v: 378.4, haut: 209, bas: 75, tronc: 'quartz', plan: ['RawQuartz:N144O172>S165O195', 'RawQuartz:N144O172>S222O139'] },
    };
    if (etape === 'demontage') {
      const sp = J(TRONC_ST), s113 = J(S113S);
      const ids = (s) => s.split(' ').map((n) => n);
      const pieces = [
        // sorties de s113 a c14, relais de bout, relais intermediaires, relais porteurs et leurs convoyeurs
        ...['osc', 'uranium', 'alclad', 'quartz'].map((l) => s113.lignes[l].slice(-1)[0]),
        ...ids('Build_ConveyorAttachmentMerger_C_2145998949 Build_ConveyorAttachmentMerger_C_2145998933 Build_ConveyorAttachmentMerger_C_2145998915 Build_ConveyorAttachmentMerger_C_2145998895'),
        ...ids('Build_ConveyorBeltMk6_C_2145990896 Build_ConveyorBeltMk6_C_2147437624 Build_ConveyorBeltMk6_C_2145994802 Build_ConveyorBeltMk6_C_2145997993'),
        ...ids('Build_ConveyorAttachmentMerger_C_2145991004 Build_ConveyorAttachmentMerger_C_2145994868 Build_ConveyorAttachmentMerger_C_2145998043 Build_ConveyorBeltMk6_C_2145990649 Build_ConveyorBeltMk6_C_2145994637 Build_ConveyorBeltMk6_C_2145997831'),
        ...ids('Build_ConveyorAttachmentMerger_C_2145990747 Build_ConveyorAttachmentMerger_C_2147437658 Build_ConveyorAttachmentMerger_C_2145994697 Build_ConveyorAttachmentMerger_C_2145997890'),
        // colonnes d'ascenseurs et leurs convoyeurs du bas
        ...ids('Build_ConveyorLiftMk6_C_2145990433 Build_ConveyorLiftMk6_C_2145990217 Build_ConveyorLiftMk6_C_2145988507 Build_ConveyorLiftMk6_C_2147437567 Build_ConveyorLiftMk6_C_2147437435 Build_ConveyorLiftMk6_C_2147436163'),
        ...ids('Build_ConveyorLiftMk6_C_2145994503 Build_ConveyorLiftMk6_C_2145994319 Build_ConveyorLiftMk6_C_2145992881 Build_ConveyorLiftMk6_C_2145997674 Build_ConveyorLiftMk6_C_2145997469 Build_ConveyorLiftMk6_C_2145996179'),
        ...ids('Build_ConveyorBeltMk6_C_2145988108 Build_ConveyorBeltMk6_C_2146907232 Build_ConveyorBeltMk6_C_2145992605 Build_ConveyorBeltMk6_C_2145995864'),
        // repartiteurs du bas et leurs branches
        ...ids('Build_ConveyorAttachmentSplitter_C_2145988266 Build_ConveyorAttachmentSplitter_C_2145992709 Build_ConveyorAttachmentSplitter_C_2145995981'),
        ...ids('Build_ConveyorBeltMk6_C_2145987867 Build_ConveyorBeltMk6_C_2145987652 Build_ConveyorAttachmentMerger_C_2145987720 Build_ConveyorBeltMk6_C_2145987547'),
        ...ids('Build_ConveyorBeltMk6_C_2145992387 Build_ConveyorBeltMk6_C_2145992080 Build_ConveyorAttachmentMerger_C_2145992217 Build_ConveyorLiftMk6_C_2145991316 Build_ConveyorBeltMk6_C_2145991163'),
        ...ids('Build_ConveyorBeltMk6_C_2145995698 Build_ConveyorBeltMk6_C_2145995524 Build_ConveyorAttachmentMerger_C_2145995595 Build_ConveyorLiftMk6_C_2145995053 Build_ConveyorBeltMk6_C_2145994951'),
        // tetes du tronc et departs des lignes principales
        ...ids('Build_ConveyorAttachmentMerger_C_2146475941 Build_ConveyorAttachmentMerger_C_2146476081 Build_ConveyorAttachmentMerger_C_2146475901 Build_ConveyorAttachmentMerger_C_2146475923 Build_ConveyorAttachmentMerger_C_2146475967 Build_ConveyorAttachmentMerger_C_2146475989'),
        sp.lignes.osc[0], sp.lignes.alclad[0], sp.lignes.quartz[0],
        // lignes de transit du tronc (c0 -> c5) et ascenseur de l'alclad vers les arrivees
        ...sp.lignes['osc-transit'], ...sp.lignes['quartz-transit'], ...sp.lignes['alclad-transit'],
        'Build_ConveyorLiftMk6_C_2146964286',
      ];
      // garde : les departs a enlever sont bien ceux des tetes
      for (const [l, re] of [['osc', /2146429087/], ['alclad', /2146442681/], ['quartz', /2146425861/]]) if (!re.test(sp.lignes[l][0])) throw new Error('depart de ' + l + ' inattendu : ' + short(sp.lignes[l][0]));
      console.log(pieces.length, 'pieces a demonter');
      if (DRY) return;
      await demonter('s113-bout : demontage', pieces);
      for (const l of ['osc', 'alclad', 'quartz']) sp.lignes[l].shift();
      for (const l of ['osc-transit', 'quartz-transit', 'alclad-transit']) delete sp.lignes[l];
      for (const l of ['osc', 'uranium', 'alclad', 'quartz']) s113.lignes[l].pop();
      const lay = J(TRONC);
      lay.lignes = lay.lignes.filter((l) => !['osc-transit', 'quartz-transit', 'alclad-transit'].includes(l.id));
      for (const l of lay.lignes) if (['osc', 'alclad', 'quartz'].includes(l.id)) { l.de = 'vide'; l.plan = COL[l.id].plan; }
      W(TRONC_ST, sp); W(TRONC, lay); W(S113S, s113);
      console.log('plans : lignes de transit retirees du tronc ; osc, alclad, quartz partent a vide de c0');
    } else if (etape === 'colonnes') {
      const sp = J(TRONC_ST);
      for (const [id, c] of Object.entries(COL)) {
        if (st.links[id + ' colonne > tronc']) continue;
        etiquettes(TAG, CIRC, 'role:' + id, ...c.plan.map((k) => 'ligne:' + k));
        // fusionneur sur le troncon c0 -> c1 de la ligne (l'uranium a deja le sien, en v 395,8)
        const M = id === 'uranium' ? st.actors['uranium fusionneur tronc'] : await inserer(id + ' fusionneur tronc c0-c1', full(sp.lignes[c.tronc][0]), L(175, c.v, c.bas), sp, c.tronc);
        if (DRY) continue;
        W(TRONC_ST, sp);
        // haut de la colonne pose seul (au plus 48 m), bras du haut vers c14, bras du bas au sud
        const zMid = Math.max(c.bas, c.haut - Math.ceil((c.haut - c.bas) / Math.ceil((c.haut - c.bas) / 48)));
        const top = await ascenseurSeul(id + ' colonne haut', c.u, c.v, zMid, c.haut, true, capVers(c.u, c.v, C14[0], C14[1]), 'S');
        const bas = zMid > c.bas ? await T.colonne(id + ' colonne', top, 'S', L(0, 0, zMid).z, L(0, 0, c.bas).z, 'S') : top;
        await lien(id + ' colonne > tronc', bas, await libre(bas, 'output'), M, await T.port(M, 'input', 'N'));
      }
    } else if (etape === 'sorties') {
      // sorties de s113 a c14 : chacune jusqu'a l'entree du haut de sa colonne (pile-convoyeurs, apres mise a jour du plan)
      const la = J(S113L);
      for (const id of Object.keys(COL)) {
        const top = st.links[id + ' colonne haut'];
        const e = (await call('connections', top)).find((c) => c.direction === 'input').name;
        la.lignes.find((l) => l.id === id).a = short(top) + '.' + e;
      }
      W(S113L, la);
      console.log('plan de s113 a jour ; reste : node pile-convoyeurs.js layouts/pile-s113.json convoyeurs --ligne <osc|uranium|alclad|quartz>');
    } else if (etape === 'partages') {
      // repartiteurs sur le tronc : oscillateurs (65 m) et quartz (75 m) entre c5 et c6, en v 205, sortie sud vers la colonne
      // N de s181-s227 (oscillateurs a l'etage 1, 67 m ; quartz a l'etage 3, 71 m : aucun croisement) ; alclad (47 m) entre
      // c4 et c5, en v 238, sortie sud vers le pied de la colonne refaite sous la tete alclad des arrivees
      const sp = J(TRONC_ST), la = J(A), sa = J(AS);
      const troncon = async (ligne, v0, v1) => {
        for (const s of sp.lignes[ligne]) {
          const cs = await call('connections', full(s)), a = cs.find((c) => c.name === 'ConveyorAny0'), b = cs.find((c) => c.name === 'ConveyorAny1');
          const va = (a.location.x + 86200) / 100, vb = (b.location.x + 86200) / 100;
          if (Math.abs(va - v0) < 3 && Math.abs(vb - v1) < 3) return full(s);
        }
        throw new Error(ligne + ' : troncon ' + v0 + ' -> ' + v1 + ' introuvable');
      };
      // s181-s227 : la ligne de l'etage 1 recoit les oscillateurs, celle de l'etage 3 le quartz (noms et etiquettes echanges)
      if (la.lignes.find((l) => l.etage === 1).id !== 'osc-transit') {
        const ren = { 1: { id: 'osc-transit', plan: ['osc:S90O198>S222O139'] }, 3: { id: 'quartz-transit', plan: ['RawQuartz:N144O172>S222O139'] } };
        const nouv = {};
        for (const [et, r] of Object.entries(ren)) {
          const l = la.lignes.find((x) => x.etage === Number(et)), segs = sa.lignes[l.id];
          for (const p of [...segs, l.a.replace(/\.[A-Za-z0-9]+$/, '')]) {
            const t = ((await call('tags', full(p))) || {}).tags || [];
            await call('tags', full(p), t.filter((x) => !/^circuit:|^ligne:/.test(x)).concat(['circuit:' + r.id], r.plan.map((k) => 'ligne:' + k)));
          }
          nouv[r.id] = segs;
          Object.assign(l, { id: r.id, plan: r.plan, de: 'vide' });
        }
        delete sa.lignes['osc-transit']; delete sa.lignes['quartz-transit'];
        Object.assign(sa.lignes, nouv);
        W(A, la); W(AS, sa);
      }
      for (const [id, niv, et] of [['osc', 65, 1], ['quartz', 75, 3]]) {
        etiquettes(TAG, CIRC, 'role:' + id, ...COL[id].plan.map((k) => 'ligne:' + k));
        const R0 = await inserer(id + ' repartiteur tronc c5-c6', await troncon(id, 210, 170), L(175, 205, niv), sp, id, REC.splitter);
        W(TRONC_ST, sp);
        await versPile(id + ' repartiteur > s227 N', R0, await T.port(R0, 'output', 'S'), full(sa.colonnes[0][et - 1]), 1);
      }
      etiquettes(TAG, CIRC, 'role:alclad', ...COL.alclad.plan.map((k) => 'ligne:' + k));
      const Ra = await inserer('alclad repartiteur tronc c4-c5', await troncon('alclad', 250, 210), L(175, 238, 47), sp, 'alclad', REC.splitter);
      W(TRONC_ST, sp);
      const bas = await colonneSous('alclad arrivees colonne', B('Build_ConveyorAttachmentMerger_C_2147202961'), 'Input3', 47, 'N');
      const e = (await call('connections', bas)).find((c) => c.direction === 'input' && !c.connected).name;
      await lien('alclad repartiteur > arrivees', Ra, await T.port(Ra, 'output', 'S'), bas, e);
    } else throw new Error('--etape demontage | colonnes | sorties | partages');
  } else if (phase === 'uranium') {
    // uranium de S52 (utilisateur, 30/11/2026 : « corrige l'approche de cette ligne aussi ») : la colonne d'ascenseurs qui
    // descend du bout de s113 (228,7 ; 395,8) reste ; de son pied (81 m), un convoyeur droit vers le sud jusqu'a un
    // fusionneur pose sur le troncon c0 -> c1 du tronc. Partent deux relais d'angle, la tete du tronc et leurs convoyeurs ;
    // la ligne d'uranium du tronc part a vide de c0
    const sp = J(TRONC_ST), lay = J(TRONC), ln = lay.lignes.find((l) => l.id === 'uranium');
    etiquettes(TAG, CIRC, 'role:uranium', 'ligne:Uranium:S52O76>S165O195');
    const pied = B('Build_ConveyorLiftMk6_C_2147436163');
    const vieux = ['Build_ConveyorBeltMk6_C_2147435931', 'Build_ConveyorBeltMk6_C_2147435639', 'Build_ConveyorBeltMk6_C_2147435413', 'Build_ConveyorBeltMk6_C_2147441810',
      'Build_ConveyorAttachmentMerger_C_2147436025', 'Build_ConveyorAttachmentMerger_C_2147435768', 'Build_ConveyorAttachmentMerger_C_2147443121'];
    const M0 = await inserer('uranium fusionneur tronc', full(sp.lignes.uranium[1]), L(175, 395.8, 81), DRY ? null : sp, 'uranium');
    if (DRY) return;
    await demonter('uranium : relais d\'angle et tete du tronc', vieux);
    const segs = sp.lignes.uranium;
    if (/2147441810/.test(segs[0])) segs.shift();
    ln.de = 'vide';
    W(TRONC_ST, sp); W(TRONC, lay);
    const sortie = (await call('connections', pied)).find((c) => c.direction === 'output').name;
    await lien('uranium colonne > tronc', pied, sortie, M0, await T.port(M0, 'input', 'N'));
  } else if (phase === 'caterium-reste') {
    // montage de l'utilisateur (repartiteur sur la ligne, ascenseur 75 -> 47 m, fusionneur sur le tronc) : la sortie avant
    // du repartiteur menait encore a l'ancien relais (160 ; 205 ; 75 m), qui ne debouche plus nulle part
    await demonter('caterium : relais mort', ['Build_ConveyorBeltMk6_C_2147071327', 'Build_ConveyorAttachmentMerger_C_2145954770']);
  } else if (phase === 'calcaire') {
    // calcaire de S153 : relais de bout de s181-s227 (150 ; 205 ; 87 m) -> un convoyeur droit vers le nord -> fusionneur
    // pose sur le troncon c5 -> c6 du tronc (79 m) ; la tete du tronc et son depart partent, la ligne du tronc part vide de c4
    const sp = J(TRONC_ST), lay = J(TRONC), ln = lay.lignes.find((l) => l.id === 'calcaire-B');
    etiquettes(TAG, CIRC, 'role:calcaire', 'ligne:Stone:S153O89>S165O195');
    const M = await inserer('calcaire fusionneur tronc', full(sp.lignes['calcaire-B'][2]), L(175, 205, 79), sp, 'calcaire-B');
    if (DRY) return;
    await lien('calcaire s227 > tronc', B('Build_ConveyorAttachmentMerger_C_2145985951'), 'Output1', M, await T.port(M, 'input', 'S'));
    await demonter('calcaire : tete et depart du tronc', ['Build_ConveyorBeltMk6_C_2146417371', 'Build_ConveyorAttachmentMerger_C_2146475853']);
    const segs = sp.lignes['calcaire-B'];
    if (/2146417371/.test(segs[0])) segs.shift();
    ln.de = 'vide';
    W(TRONC_ST, sp); W(TRONC, lay);
  } else if (phase === 'sorties-s227') {
    // limiteurs de S222 et caoutchouc : du relais de bout de s181-s227 directement a la piece qui porte leur colonne
    // d'ascenseurs (fusionneur (156 ; 186 ; 79 m), relais (164 ; 182 ; 83 m)), sans les relais d'angle intermediaires
    st.tags = st.tags || {};
    const vLia = ['Build_ConveyorBeltMk6_C_2145947377', 'Build_ConveyorBeltMk6_C_2145927806', 'Build_ConveyorAttachmentMerger_C_2145947412'];
    const vCao = ['Build_ConveyorBeltMk6_C_2145945479', 'Build_ConveyorBeltMk6_C_2145927214', 'Build_ConveyorAttachmentMerger_C_2145945544'];
    if (!st.tags.lia) { st.tags.lia = await lignesDe(vLia); st.tags.cao = await lignesDe(vCao); P.save(); }
    if (DRY) { console.log('demonterait', vLia.length + vCao.length, 'pieces'); return; }
    await demonter('limiteurs S222 : relais d\'angle', vLia);
    etiquettes(TAG, CIRC, 'role:limiteurs', ...st.tags.lia);
    await lien('limiteurs s227 > colonne s113', B('Build_ConveyorAttachmentMerger_C_2145986033'), 'Output1', B('Build_ConveyorAttachmentMerger_C_2145927846'), 'Input1');
    await demonter('caoutchouc : relais d\'angle', vCao);
    etiquettes(TAG, CIRC, 'role:caoutchouc', ...st.tags.cao);
    await lien('caoutchouc s227 > colonne s113', B('Build_ConveyorAttachmentMerger_C_2145985995'), 'Output1', B('Build_ConveyorAttachmentMerger_C_2145927283'), 'Input1');
  } else if (phase === 'alclad') {
    // alclad du tronc vers les arrivees : ascenseur accroche a l'entree nord de la tete alclad (143,5 ; 238 ; 105 m),
    // jusqu'a 63 m, bras du bas au nord ; un convoyeur depuis le bout de la ligne du tronc a c4
    const sp = J(TRONC_ST), lay = J(TRONC), ln = lay.lignes.find((l) => l.id === 'alclad-transit');
    const segs = sp.lignes['alclad-transit'];
    etiquettes(TAG, CIRC, 'role:alclad', 'ligne:alc:S90O198>S181O168');
    if (DRY) { console.log('alclad : sortie actuelle', short(segs[segs.length - 1])); return; }
    await demonter('alclad : sortie et relais du tronc', [segs[segs.length - 1], 'Build_ConveyorAttachmentMerger_C_2146475703']);
    if (st.fait['alclad : sortie et relais du tronc'] && /2146430826/.test(segs[segs.length - 1])) { segs.pop(); W(TRONC_ST, sp); }
    const lift = await ascenseurSous('alclad ascenseur', B('Build_ConveyorAttachmentMerger_C_2147202961'), 'Input3', 63, 'N');
    const entree = (await call('connections', lift)).find((c) => c.direction === 'input' && !c.connected).name;
    const last = segs[segs.length - 1];
    const s = await lien('alclad tronc c4 > ascenseur', full(last), (await call('connections', full(last))).find((c) => /ConveyorAny1/.test(c.name)).name, lift, entree);
    if (segs[segs.length - 1] !== s) { segs.push(s); ln.a = short(lift) + '.' + entree; W(TRONC_ST, sp); W(TRONC, lay); }
  } else if (phase === 'limiteurs-tronc') {
    // limiteurs de S165 : fusionneur pose sur le troncon c1 -> c2 de s181-s113 (u 160, 211 m) en v 266 ; colonne de 4
    // ascenseurs accrochee a son entree sud, jusqu'a 55 m, bras du bas au nord ; un convoyeur depuis le bout de la ligne du
    // tronc a c4 (le detour par trois relais et un ascenseur a ete demonte par l'utilisateur)
    const B113 = 'layouts/pile-s181-s113.json', S113 = 'pile-s181-s113-state.json';
    const s113 = J(S113), sp = J(TRONC_ST), lay = J(TRONC), ln = lay.lignes.find((l) => l.id === 'limiteurs');
    etiquettes(TAG, CIRC, 'role:limiteurs', 'ligne:lia:S165O195>S90O198');
    const M = await inserer('limiteurs fusionneur s113', full(s113.lignes.limiteurs[2]), L(160, 266, 211), s113, 'limiteurs');
    if (DRY) return;
    W(S113, s113);
    const sud = await T.port(M, 'input', 'S');
    const bas = await colonneSous('limiteurs colonne', M, sud, 55, 'N');
    const entree = (await call('connections', bas)).find((c) => c.direction === 'input' && !c.connected).name;
    const fin = full(sp.lignes.limiteurs.slice(-1)[0]);
    const s = await lien('limiteurs tronc c4 > colonne', fin, (await call('connections', fin)).find((c) => /ConveyorAny1/.test(c.name)).name, bas, entree);
    if (full(sp.lignes.limiteurs.slice(-1)[0]) !== full(s)) { sp.lignes.limiteurs.push(s); ln.a = short(bas) + '.' + entree; W(TRONC_ST, sp); W(TRONC, lay); }
  } else if (phase === 'poutres') {
    // poutres : elles quittent le couloir des arrivees a la colonne 397 ; ascenseur pose seul en (147,5 ; 389) de 113 a
    // 65 m (entree en haut, bras vers le sud), ascenseur accroche dessous jusqu'a 53 m, bras au nord ; un convoyeur droit
    // jusqu'a un fusionneur pose sur le troncon c0 -> c1 du tronc ; la ligne des poutres du tronc part a vide de c0
    // (prolongee de c4 a c0). Partent : troncons 397 -> 216 et relais de sortie des arrivees, poteaux devenus inutiles,
    // tete et depart du tronc. Etapes : --etape tronc | arrivees | descente
    const etape = opt('etape');
    const AR = 'layouts/pile-s181-arrivees.json', ARS = 'pile-s181-arrivees-state.json';
    etiquettes(TAG, CIRC, 'role:poutres', 'ligne:pmo:S181O168>S165O195');
    if (etape === 'tronc') {
      const sp = J(TRONC_ST), lay = J(TRONC), ln = lay.lignes.find((l) => l.id === 'poutres');
      if (DRY) { console.log('troncons a poser c0 -> c4, etage', ln.etage); return; }
      await demonter('poutres : tete et depart du tronc', ['Build_ConveyorBeltMk6_C_2146440699', 'Build_ConveyorAttachmentMerger_C_2146476055']);
      let segs = sp.lignes.poutres;
      if (/2146440699/.test(segs[0])) { segs.shift(); W(TRONC_ST, sp); }
      // troncons c0 -> c4 (poses ici puis places en tete de la ligne)
      const neufs = st.poutresTronc = st.poutresTronc || [];
      for (let j = neufs.length; j < 4; j++) {
        const from = j === 0 ? { path: full(sp.colonnes[0][ln.etage - 1]), name: 'SnapOnly0' } : { path: full(neufs[j - 1]), name: 'ConveyorAny1' };
        etiquettes('pile:' + lay.nom, 'circuit:poutres', 'role:pile', 'ligne:pmo:S181O168>S165O195');
        const b = await versPile('poutres tronc c' + j + ' > c' + (j + 1), from.path, from.name, full(sp.colonnes[j + 1][ln.etage - 1]), 1);
        neufs.push(b); P.save();
      }
      etiquettes(TAG, CIRC, 'role:poutres', 'ligne:pmo:S181O168>S165O195');
      if (full(segs[0]) !== full(neufs[0])) { sp.lignes.poutres = segs = neufs.concat(segs); ln.entree = 0; ln.de = 'vide'; W(TRONC_ST, sp); W(TRONC, lay); }
      const M = await inserer('poutres fusionneur tronc', full(segs[0]), L(175, 389, 53), sp, 'poutres');
      W(TRONC_ST, sp);
      console.log('tronc poutres : entree c0 a vide, fusionneur', short(M));
    } else if (etape === 'arrivees') {
      // couloir des arrivees : la ligne des poutres sort a la colonne 397 (rang 6) ; troncons 397 -> 216, sortie et relais
      // (143,5 ; 208) demontes ; poteaux au-dessus de l'etage le plus haut qui reste a chaque colonne demontes
      const la = J(AR), sa = J(ARS), lp = la.lignes.find((l) => l.id === 'poutres');
      const segs = sa.lignes.poutres;
      const vieux = segs.slice(2).concat(['Build_ConveyorAttachmentMerger_C_2147202782']);
      lp.sortie = 6;
      const haut = (j) => Math.max(0, ...la.lignes.filter((l) => Math.min(l.entree, l.sortie) <= j && j <= Math.max(l.entree, l.sortie)).map((l) => l.etage));
      const poteaux = [];
      sa.colonnes.forEach((col, j) => { for (let i = haut(j); i < col.length; i++) poteaux.push([j, col[i]]); });
      console.log('troncons et relais :', vieux.length, '| poteaux :', poteaux.map(([j]) => la.colonnes[j] ? 'c' + j : '?').join(' '));
      if (DRY) return;
      await demonter('poutres : troncons et relais des arrivees', vieux);
      sa.lignes.poutres = segs.slice(0, 2);
      // poteaux du haut vers le bas : un poteau ne porte que les poteaux au-dessus de lui
      for (const [j, p] of poteaux.reverse()) {
        try { await call('dismantle', full(p), true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; }
        sa.colonnes[j] = sa.colonnes[j].filter((x) => x !== p);
        await sleep(200);
      }
      W(AR, la); W(ARS, sa);
      console.log('arrivees : poutres sortent a la colonne 397 ;', poteaux.length, 'poteaux demontes');
    } else if (etape === 'descente') {
      const la = J(AR), sp = J(TRONC_ST), lp = la.lignes.find((l) => l.id === 'poutres');
      // ascenseur seul, entree en haut tournee vers le sud (le troncon de sortie arrive de la colonne 397 en quart de tour),
      // bras du bas au nord
      let A = st.links['poutres ascenseur haut'];
      if (!A) {
        const why = [];
        // molettes : le pied de l'ascenseur seul suit les axes du monde (bras a 0 deg du monde, soit 360 - axe dans le repere) ;
        // bras du bas au nord (270 deg dans le repere), bras du haut au sud (90 deg) : molette du pied = 270 - (360 - axe),
        // molette du haut = ecart entre les deux bras (releve le 30/11/2026 : bras du haut = pied + molette du haut)
        const base = 360 - R.axe, ss = ((270 - base) % 360 + 360) % 360;
        for (const [, es] of [[ss, 180], [ss, -180]]) {
          const r = await call('liftFree', REC.lift, L(147.5, 389, 65), { topZ: L(0, 0, 113).z, down: true, startScroll: ss, endScroll: es, ignore: ['FGCDInvalidFloor'] });
          if (!r.built) { why.push(ss + '/' + es + ' ' + JSON.stringify(r.blocking)); continue; }
          const cs = await call('connections', r.actor), hautC = cs.find((c) => c.direction === 'input'), basC = cs.find((c) => c.direction === 'output');
          const okH = hautC && hautC.normal.y > 0.9 && Math.abs(hautC.location.z - L(0, 0, 113).z) < 150, okB = basC && basC.normal.y < -0.9;
          if (okH && okB) { A = r.actor; break; }
          why.push(ss + '/' + es + ' haut ' + JSON.stringify(hautC && { n: hautC.normal, z: hautC.location.z }) + ' bas ' + JSON.stringify(basC && { n: basC.normal, z: basC.location.z }));
          await call('dismantle', r.actor, true); await sleep(1500);
        }
        if (!A) throw new Error('ascenseur haut non pose : ' + why.join(' ; '));
        st.links['poutres ascenseur haut'] = A; P.save();
        console.log('poutres ascenseur haut'.padEnd(44), 'construit', short(A));
      }
      const hautC = (await call('connections', A)).find((c) => c.direction === 'input');
      if (lp.a !== short(A) + '.' + hautC.name) { lp.a = short(A) + '.' + hautC.name; W(AR, la); }
      const Bl = await T.colonne('poutres', A, 'N', L(0, 0, 65).z, L(0, 0, 53).z, 'N');
      const M = st.actors['poutres fusionneur tronc'];
      await lien('poutres ascenseur > tronc', Bl, await libre(Bl, 'output'), M, await T.port(M, 'input', 'S'));
      console.log('reste : node pile-convoyeurs.js layouts/pile-s181-arrivees.json convoyeurs --ligne poutres');
    } else throw new Error('--etape tronc | arrivees | descente');
  } else if (phase === 'osc-quartz') {
    // oscillateurs et quartz du tronc vers s181-s227 : le couloir s181-s227 est prolonge d'une colonne N en (145 ; 205)
    // (3 poteaux, base 64 m) ; les deux lignes du tronc vont jusqu'a c5 puis se chainent dans N ; dans s181-s227 les deux
    // lignes vides echangent leur nom (le quartz, plus bas dans le tronc, prend l'etage 1 : aucun croisement), et prennent
    // les noms du tronc (osc-transit, quartz-transit) pour le chainage. Etapes : --etape plans | (pile-convoyeurs colonnes
    // et convoyeurs) | --etape raccords
    const etape = opt('etape');
    const A = 'layouts/pile-s181-s227.json', AS = 'pile-s181-s227-state.json';
    if (etape === 'plans') {
      const sp = J(TRONC_ST), lay = J(TRONC), la = J(A), sa = J(AS);
      const vieux = [sp.lignes['osc-transit'].slice(-1)[0], 'Build_ConveyorAttachmentMerger_C_2146475685', sp.lignes['quartz-transit'].slice(-1)[0], 'Build_ConveyorAttachmentMerger_C_2146475725',
        sa.lignes.osc[0], 'Build_ConveyorAttachmentMerger_C_2145986159', sa.lignes.quartz[0], 'Build_ConveyorAttachmentMerger_C_2145986119'];
      if (DRY) { console.log('demonterait', vieux.map(short).join(' ')); return; }
      if (la.colonnes.length !== 10) throw new Error('s181-s227 deja prolonge (' + la.colonnes.length + ' colonnes)');
      await demonter('osc-quartz : relais de sortie et de depart', vieux);
      for (const id of ['osc-transit', 'quartz-transit']) { sp.lignes[id].pop(); const l = lay.lignes.find((x) => x.id === id); l.sortie = 5; l.a = 'pile:pile-s181-s227.json'; }
      const n = R.monde(L(145, 205, 0));
      la.colonnes.unshift({ x: Math.round(n.x), y: Math.round(n.y), base: 6400 });
      sa.colonnes.unshift([]);
      for (const l of la.lignes) { l.entree += 1; l.sortie += 1; }
      const ren = { osc: { id: 'quartz-transit', plan: ['RawQuartz:N144O172>S222O139'] }, quartz: { id: 'osc-transit', plan: ['osc:S90O198>S222O139'] } };
      const nouv = {};
      for (const [old, r] of Object.entries(ren)) {
        const l = la.lignes.find((x) => x.id === old), segs = sa.lignes[old].slice(1);
        // etiquettes des troncons et du relais d'arrivee (c9) : circuit et ligne du nouveau nom
        for (const p of [...segs, l.a.replace(/\.[A-Za-z0-9]+$/, '')]) {
          const t = ((await call('tags', full(p))) || {}).tags || [];
          await call('tags', full(p), t.filter((x) => !/^circuit:|^ligne:/.test(x)).concat(['circuit:' + r.id], r.plan.map((k) => 'ligne:' + k)));
        }
        nouv[r.id] = segs;
        Object.assign(l, { id: r.id, plan: r.plan, entree: 0, de: 'pile:pile-s165-tronc.json' });
      }
      delete sa.lignes.osc; delete sa.lignes.quartz;
      Object.assign(sa.lignes, nouv);
      W(TRONC_ST, sp); W(TRONC, lay); W(A, la); W(AS, sa);
      console.log('plans mis a jour : s181-s227 a 11 colonnes, N en', JSON.stringify(la.colonnes[0]));
    } else if (etape === 'raccords') {
      // troncon N -> c0 de chaque ligne, depuis le bout du chainage pose par le tronc, place en tete de la ligne
      const sp = J(TRONC_ST), la = J(A), sa = J(AS);
      for (const id of ['quartz-transit', 'osc-transit']) {
        const l = la.lignes.find((x) => x.id === id), segs = sa.lignes[id];
        const ch = full(sp.lignes[id].slice(-1)[0]);
        etiquettes('pile:' + la.nom, 'circuit:' + id, 'role:pile', ...l.plan.map((k) => 'ligne:' + k));
        const d = await versPile(id + ' N > c0', ch, (await call('connections', ch)).find((c) => /ConveyorAny1/.test(c.name)).name, full(sa.colonnes[1][l.etage - 1]), 1);
        if (d && full(segs[0]) !== full(d)) { segs.unshift(d); W(AS, sa); }
      }
    } else throw new Error('--etape plans | raccords');
  } else {
    throw new Error('phase inconnue : ' + phase);
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); }).finally(() => etiquettes());
