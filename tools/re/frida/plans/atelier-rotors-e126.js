// Atelier de rotors au-dessus de la bande 1 du cuivre de N266 E126 (utilisateur, 17/11/2026 : « 11 modules de rotor sur le
// rang 1 cuivre », « ok donc un module de rotors c'est une assembleuse sur 2 x 2 constructor de vis »).
//
// Module : 50 lingots de fer + 22,5 toles de cuivre -> 11,25 rotors / min (vis moulees, rotor au cuivre).
//  - pile A (lx -5 m) et pile B (lx +5 m) : 2 constructeurs de vis chacune (etages 0 et 1, 10 m) ; assembleuse de rotors
//    au-dessus (+20 m), centree, tournee a l'oppose (entrees du cote des sorties des constructeurs) ; 30 m par module ;
//  - lingots : une colonne de repartiteurs derriere chaque pile, continue sur les 11 modules (quart de tour a chaque
//    relais, ascenseur de 20 m par-dessus l'assembleuse), comme les colonnes de atelier-stators-e126.js ;
//  - vis : colonnes montantes devant les piles, reunies en W (+11 m, au droit de l'entree 0), ascenseur direct dans
//    l'entree 0 ;
//  - toles : une colonne de repartiteurs Rp (+21 m) qui traverse la pile, un par assembleuse (entree 1) ;
//  - rotors : une colonne de fusionneurs derriere les assembleuses, qui descend au pied de la pile ; sortie libre en
//    attendant la gare de chargement.
// Pile : x 1 244 (bout ouest de la bande 1, k 1-2), axe de la bande (y -2 727), pied a +190 m, sommet a +520 m ; avant des
// constructeurs au sud.
// Alimentation :
//  - lingots : la ligne nord des stators (+191 m, 19 m au nord de l'axe, bout est libre apres la prise de P5) est
//    prolongee tout droit jusqu'aux deux colonnes ; le bout est de la ligne sud (+301 m, apres P4 haut) file vers l'est
//    jusqu'a x 1 226, traverse vers le nord a +301 m et descend (3 ascenseurs) dans un fusionneur de la ligne nord, J :
//    82,5 + 495 = 577,5 lingots / min pour 550 ;
//  - toles : montee a x 1 219, juste a l'ouest des sorties de la bande 1 (fusionneurs des toles a x 1 224, +1 m) : pied a
//    l'etage 3 (+65 m), sortie de l'etage 4 reprise au relais de +97 m, sommet a +211 m ; convoyeur vers l'est jusqu'a V
//    (27 m au sud de l'axe), puis tout droit vers le pied de la colonne des toles (450 toles / min offertes pour 247,5).
// usage : node atelier-rotors-e126.js <phase> [--dry]
//   phases : plan | machines | raccords | branches | ascenseurs | courant | recettes | alimentation | verifie | tout
// Etat : atelier-rotors-e126-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const AIR = { ignore: ['FGCDInvalidFloor'] };
const STACKED = { ignore: ['FGCDInvalidFloor', 'FGCDEncroachingSoftClearance'] };
const LIFT = { snapTolerance: 400 };
const REC = {
  constructor: 'Recipe_ConstructorMk1_C', assembler: 'Recipe_AssemblerMk1_C',
  splitter: 'Recipe_ConveyorAttachmentSplitter_C', merger: 'Recipe_ConveyorAttachmentMerger_C',
  belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', pole: 'Recipe_PowerPoleMk3_C',
  vis: 'Recipe_Alternate_Screw_C', rotor: 'Recipe_Alternate_CopperRotor_C',
};

// --- Geometrie --------------------------------------------------------------------------------------------
const XT = 124400, Y0 = -272700, Z0 = 19000, HM = 3000, N = 11;
const F = { x: 0, y: 1 }, X = { x: 1, y: 0 }, nF = { x: 0, y: -1 }, nX = { x: -1, y: 0 };
const D = { F, X, nF, nX };
const W = (m, lx, ly, dz) => ({ x: XT + X.x * lx + F.x * ly, y: Y0 + X.y * lx + F.y * ly, z: Z0 + HM * m + dz });
const yawOf = (v) => Math.round(Math.atan2(v.y, v.x) * 180 / Math.PI);
const COL = { A: -500, B: 500 };
// --module m : une seule tranche (0 = module du bas) pour les phases de pose
const MS = opt('module') != null ? [Number(opt('module'))] : [...Array(N).keys()];

function pieces(m) {
  const P = {}, cy = yawOf(F) - 90, ay = yawOf(nF) - 90;
  for (const s of ['A', 'B']) for (let f = 0; f < 2; f++) {
    const i = 2 * m + f;                                   // rang du relais dans la colonne de lingots
    P[s + ' ' + f] = { rec: REC.constructor, at: [COL[s], 0, 1000 * f], yaw: cy, opts: STACKED, recette: REC.vis, machine: true };
    P[s + ' ing ' + f] = { rec: REC.splitter, at: [COL[s], -800, 1000 * f + 100], fwd: i % 2 ? X : F };
  }
  // vis : A pair -X / impair F, B pair X / impair F ; reunion en W (+11 m), au droit de l'entree 0 de l'assembleuse, 7 m
  // devant elle : son ascenseur monte directement dans l'entree (un ascenseur se pose 3 m devant le connecteur ou il
  // s'accroche). Utilisateur, 18/11/2026, sur le montage precedent (W a 2 m de l'axe, 5 m devant les vis, relais Rw a
  // +21 m) : « ca c'est degueulasse » (S en boucle, 3 m de decalage sur 5 m), Rw : « celui la, il sert a rien », « le 2,
  // sans Rw ».
  // Montage retenu (utilisateur, 18/11/2026 : « tu places ce lift au sud, ca laisse la place pour un lift qui va direct a
  // l'entree de l'assembleuse », puis « ca va toujours pas, place ce lift a l'ouest et utilise un belt pour rejoindre
  // l'entree ») : vis de B descendues a l'etage 0 (ascenseur par l'est), convoyeur droit vers A vis 0 ; A vis 0 monte par
  // le sud a A vis 1, qui sort vers l'ouest dans un ascenseur (bout du haut tourne vers l'est, +21 m) ; un convoyeur en
  // quart de tour rejoint l'entree 0.
  P['A vis 0'] = { rec: REC.merger, at: [COL.A, 900, 100], fwd: F };
  P['A vis 1'] = { rec: REC.merger, at: [COL.A, 900, 1100], fwd: nX };
  // B monte par l'est a B vis 1, qui sort vers l'ouest dans l'arriere de A vis 1 (utilisateur, 18/11/2026, sur une descente
  // de B a l'etage 0 : « je comprends pas ce lift, tu descends pour remonter »)
  P['B vis 0'] = { rec: REC.merger, at: [COL.B, 900, 100], fwd: X };
  P['B vis 1'] = { rec: REC.merger, at: [COL.B, 900, 1100], fwd: nX };
  // toles : repartiteur pair avant -F (vers l'assembleuse), montee par +X ; impair avant -X, montee par l'avant (F)
  P['Rp'] = { rec: REC.splitter, at: [400, 1600, 2100], fwd: m % 2 ? nX : nF };
  P['R'] = { rec: REC.assembler, at: [0, 0, 2000], yaw: ay, opts: STACKED, recette: REC.rotor, machine: true };
  // rotors : descente, pair avant -F, impair avant -X (+x local de l'assembleuse)
  P['Rout'] = { rec: REC.merger, at: [0, -1500, 2100], fwd: m % 2 ? nX : nF };
  return P;
}

function liaisons(m) {
  const L = [], k = (mm, p) => 'm' + mm + ' ' + p;
  for (const s of ['A', 'B']) for (let f = 0; f < 2; f++) {
    const i = 2 * m + f;
    L.push([k(m, s + ' ing ' + f + ' > ' + s + ' ' + f), 'belt', k(m, s + ' ing ' + f), F, k(m, s + ' ' + f), 'Input0']);
    L.push([k(m, s + ' ' + f + ' > ' + s + ' vis ' + f), 'belt', k(m, s + ' ' + f), 'Output0', k(m, s + ' vis ' + f), nF]);
    // relais suivant de la colonne : etage 1 du meme module, ou etage 0 du module suivant (par-dessus l'assembleuse)
    const next = f === 0 ? k(m, s + ' ing 1') : m + 1 < N ? k(m + 1, s + ' ing 0') : null;
    if (next) L.push([k(m, s + ' ing ' + f + '>suivant'), 'lift', k(m, s + ' ing ' + f), i % 2 ? nF : nX, next, i % 2 ? nF : nX]);
  }
  L.push([k(m, 'B vis 0>1'), 'lift', k(m, 'B vis 0'), X, k(m, 'B vis 1'), X]);
  L.push([k(m, 'B vis 1 > A vis 1'), 'belt', k(m, 'B vis 1'), nX, k(m, 'A vis 1'), X]);
  L.push([k(m, 'A vis 0>1'), 'lift', k(m, 'A vis 0'), F, k(m, 'A vis 1'), F]);
  L.push([k(m, 'A vis 1 > montee'), 'liftlibre', k(m, 'A vis 1'), nX, null, { dz: 2100, dir: X }]);
  L.push([k(m, 'montee > R'), 'depuislift', k(m, 'A vis 1 > montee'), null, k(m, 'R'), 'Input0']);
  L.push([k(m, 'Rp > R'), 'belt', k(m, 'Rp'), nF, k(m, 'R'), 'Input1']);
  L.push([k(m, 'R > Rout'), 'belt', k(m, 'R'), 'Output0', k(m, 'Rout'), F]);
  if (m + 1 < N) {
    L.push([k(m, 'Rp>suivant'), 'lift', k(m, 'Rp'), m % 2 ? F : X, k(m + 1, 'Rp'), m % 2 ? F : X]);
    L.push([k(m + 1, 'Rout>' + m), 'lift', k(m + 1, 'Rout'), (m + 1) % 2 ? nX : nF, k(m, 'Rout'), (m + 1) % 2 ? nX : nF]);
  }
  return L;
}

// Courant : un poteau Mk3 par module, 12 m a l'ouest de l'axe de la pile, a +15 m ; chaine verticale ; pied relie au
// poteau pc1 du module du bas de P5 (atelier-stators-e126.js)
const POTEAU = [-1200, 0, 1500];

// Alimentation (repere monde, uu)
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const YN = Y0 - 1900, ZN = Z0 + 100;                      // ligne de lingots nord des stators
const YS = Y0 + 1900, ZS = Z0 + 11000 + 100;              // ligne sud
const XJ = 122600;                                        // jonction de la ligne sud
const XS = 121900, YSR = Y0 + 1400;                       // montee des toles (y des lignes de toles)
const ZT = Z0 + 2100;                                     // sommet de la montee des toles (+211 m)

// --- Etat -------------------------------------------------------------------------------------------------
const STATE = path.join(__dirname, 'atelier-rotors-e126-state.json');
const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(STATE, JSON.stringify(st, null, 1)); };
const stators = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'atelier-stators-e126-state.json'), 'utf8'));
const cuivre = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'module-circuits-e126-state.json'), 'utf8')).actors;

function report(label, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  const extra = (r.disqualifiers && r.disqualifiers.length ? ' disq=' + JSON.stringify(r.disqualifiers) : '') + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : '');
  console.log(label.padEnd(30), what + extra);
  if (!DRY && !r.built) throw new Error(label + ' : non construit');
}
async function conn(actor, direction, dir) {
  if (typeof dir === 'string') return dir;
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * dir.x + c.normal.y * dir.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + JSON.stringify(dir) + ' sur ' + short(actor));
  return list[0].name;
}
async function poser(key, rec, pos, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('build', rec, pos, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function relier(key, kind, A, da, B, db) {
  if (st.links[key]) return;
  if (!A || !B) { console.log(key.padEnd(30), 'en attente'); return; }
  if (DRY) { console.log(key.padEnd(30), 'a poser'); return; }
  const ca = await conn(A, 'output', da), cb = await conn(B, 'input', db);
  if (kind !== 'lift') {
    const r = await call('belt', REC.belt, A, ca, { path: B, name: cb }, {});
    report(key, r);
    if (r.built) { st.links[key] = r.actor; save(); }
    return;
  }
  // ascenseur : rotations du bras du haut (W > assembleuse : bras du bas vers le sud, du haut vers le nord) ; le garde face a
  // face de client.js demonte un raccord mal tourne (fusionneur-prioritaire.js, poserAscenseur)
  for (const scroll of [0, 180, 90, -90]) {
    try {
      const r = await call('belt', REC.lift, A, ca, { path: B, name: cb }, Object.assign({ endScroll: scroll }, LIFT));
      if (!r.built) { report(key, r); return; }
      report(key + ' (bras ' + scroll + ')', r);
      st.links[key] = r.actor; save();
      return;
    } catch (e) {
      if (!/face a face/.test(e.message)) throw e;
      console.log(key.padEnd(30), 'bras', scroll, ': pas face a face');
    }
  }
  throw new Error(key + ' : aucune rotation du bras ne raccorde face a face');
}
// Ascenseur d'un connecteur vers un bout libre a la hauteur z, tourne vers dir (couloir-eo.js, ascenseur)
async function ascenseurLibre(key, A, da, z, dir) {
  if (st.links[key]) return;
  if (!A) { console.log(key.padEnd(30), 'en attente'); return; }
  if (DRY) { console.log(key.padEnd(30), 'a poser'); return; }
  const nom = await conn(A, 'output', da);
  for (const scroll of [180, 90, -90, 0]) {
    const c = (await call('connections', A)).find((x) => x.name === nom);
    const o = { endZ: z, snapTolerance: 400, endScroll: scroll };
    const r = await call('belt', REC.lift, A, nom, { x: Math.round(c.location.x), y: Math.round(c.location.y), z }, o);
    if (!r.built) { report(key, r); return; }
    const libre = (await call('connections', r.actor)).find((x) => !x.connected);
    const ok = libre && Math.abs(libre.location.z - z) <= 50 && libre.normal.x * dir.x + libre.normal.y * dir.y > 0.9;
    console.log(key.padEnd(30), 'essai bras', scroll, ':', libre ? 'bout libre z ' + Math.round(libre.location.z) + ' n ' + [libre.normal.x, libre.normal.y].map((v) => Math.round(v * 10) / 10).join(',') : 'aucun');
    if (ok) { report(key, r); st.links[key] = r.actor; save(); return; }
    await call('dismantle', r.actor, true);
    await new Promise((res) => setTimeout(res, 1500));
  }
  throw new Error(key + ' : aucune rotation du bras ne tourne le bout libre vers ' + JSON.stringify(dir));
}
async function relierL(l) {
  const [key, kind] = l;
  if (kind === 'liftlibre') {
    const m = Number(key.match(/^m(\d+)/)[1]);
    return ascenseurLibre(key, st.actors[l[2]], l[3], Z0 + HM * m + l[5].dz, l[5].dir);
  }
  if (kind === 'depuislift') {
    if (st.links[key]) return;
    const lift = st.links[l[2]], B = st.actors[l[4]];
    if (!lift || !B) { console.log(key.padEnd(30), 'en attente'); return; }
    if (DRY) { console.log(key.padEnd(30), 'a poser'); return; }
    const libre = (await call('connections', lift)).find((x) => !x.connected);
    const r = await call('belt', REC.belt, lift, libre.name, { path: B, name: l[5] }, {});
    report(key, r);
    if (r.built) { st.links[key] = r.actor; save(); }
    return;
  }
  return relier(key, kind, st.actors[l[2]], l[3], st.actors[l[4]], l[5]);
}

// --- Phases -----------------------------------------------------------------------------------------------
const PHASES = {
  async plan() {
    console.log('pile x', XT, 'y', Y0, 'pied', Z0, 'sommet', Z0 + HM * N + 1000, ';', N, 'modules :', N * 50, 'lingots,', N * 22.5, 'toles ->', N * 11.25, 'rotors / min');
  },
  async machines() {
    etiquettes('circuit:rotors-e126', 'role:machine');
    for (const m of MS) for (const [key, p] of Object.entries(pieces(m))) if (p.machine) await poser('m' + m + ' ' + key, p.rec, W(m, ...p.at), p.yaw, p.opts);
  },
  async raccords() {
    etiquettes('circuit:rotors-e126', 'role:raccord');
    for (const m of MS) for (const [key, p] of Object.entries(pieces(m))) if (!p.machine) await poser('m' + m + ' ' + key, p.rec, W(m, ...p.at), yawOf(p.fwd), AIR);
  },
  async branches() {
    etiquettes('circuit:rotors-e126', 'role:convoyeur');
    for (const m of MS) for (const l of liaisons(m)) if (l[1] === 'belt') await relierL(l);
  },
  async ascenseurs() {
    etiquettes('circuit:rotors-e126', 'role:ascenseur');
    for (const m of MS) for (const l of liaisons(m)) if (['lift', 'liftlibre', 'depuislift'].includes(l[1])) await relierL(l);
  },
  async courant() {
    etiquettes('circuit:rotors-e126', 'role:courant');
    for (let m = 0; m < N; m++) await poser('m' + m + ' poteau', REC.pole, W(m, ...POTEAU), yawOf(F) - 90, AIR);
    if (DRY) return;
    const plan = [];
    for (let m = 0; m < N; m++) {
      const p = st.actors['m' + m + ' poteau'];
      for (const k of ['A 0', 'A 1', 'B 0', 'B 1', 'R']) plan.push([p, st.actors['m' + m + ' ' + k]]);
      plan.push([p, m ? st.actors['m' + (m - 1) + ' poteau'] : stators().actors['p5-bas pc1']]);
    }
    for (const [a, b] of plan) {
      const key = short(a) + '>' + short(b);
      if (st.wires[key] || !a || !b) continue;
      const r = await call('wire', a, b, { dryRun: DRY });
      report('cable ' + key, r);
      if (r.built) { st.wires[key] = r.actor; save(); }
    }
  },
  async recettes() {
    for (let m = 0; m < N; m++) for (const [key, p] of Object.entries(pieces(m))) {
      if (!p.machine) continue;
      const r = await call('setRecipe', st.actors['m' + m + ' ' + key], p.recette);
      console.log(('m' + m + ' ' + key).padEnd(10), r.recipe, 'courant', r.power && r.power.hasPower);
    }
  },

  async alimentation() {
    etiquettes('circuit:rotors-e126', 'role:alimentation');
    const s = stators().actors, cu = cuivre();
    const lastN = s['r1 lingots prise p5-bas B'], lastS = s['r1 lingots prise p4-haut A'];
    // lingots : ligne nord prolongee (J, prises des colonnes A et B) ; ligne sud : S1 (vers le nord), S2 (descente), D1, D2
    await poser('J', REC.merger, { x: XJ, y: YN, z: ZN }, yawOf(X));
    for (const c of ['A', 'B']) await poser('prise ' + c, REC.splitter, { x: XT + COL[c], y: YN, z: ZN }, yawOf(X));
    await poser('S1', REC.merger, { x: XJ, y: YS, z: ZS }, yawOf(nF));
    const zd = [ZS, Math.round(ZS - (ZS - ZN) / 3), Math.round(ZS - 2 * (ZS - ZN) / 3)];
    await poser('S2', REC.merger, { x: XJ, y: YN, z: zd[0] }, yawOf(nF));
    await poser('D1', REC.merger, { x: XJ, y: YN, z: zd[1] }, yawOf(F));
    await poser('D2', REC.merger, { x: XJ, y: YN, z: zd[2] }, yawOf(nF));
    // toles : T0 (+65 m, avant vers le sud), T1 (+97 m, avant vers le nord, recoit la sortie de l'etage 4), T2, T3, sommet
    // T4 (avant vers l'est), U (avant vers le nord) devant le pied de la colonne des toles
    const zt = [6500, 9700];
    for (let i = 1; i <= 3; i++) zt.push(Math.round(9700 + (ZT - 9700) * i / 3));
    for (let i = 0; i < 5; i++) await poser('T' + i, REC.merger, { x: XS, y: YSR, z: zt[i] }, yawOf(i === 4 ? X : i % 2 ? nF : F));
    // V : 27 m au sud de l'axe, au droit de la colonne des toles ; un relais a 20 m (U, 17/11/2026) faisait passer le
    // convoyeur venant de T4 contre l'ascenseur W > Rw du module 0 (encombrement doux)
    await poser('V', REC.merger, { x: XT + 400, y: Y0 + 2700, z: ZT }, yawOf(nF));
    if (DRY) return;
    const a = st.actors;
    // lingots
    await relier('ligne nord > J', 'belt', lastN, X, a['J'], nX);
    await relier('J > prise A', 'belt', a['J'], X, a['prise A'], nX);
    await relier('prise A > prise B', 'belt', a['prise A'], X, a['prise B'], nX);
    for (const c of ['A', 'B']) await relier('prise ' + c + ' > pied', 'belt', a['prise ' + c], F, a['m0 ' + c + ' ing 0'], nF);
    await relier('ligne sud > S1', 'belt', lastS, X, a['S1'], nX);
    await relier('S1 > S2', 'belt', a['S1'], nF, a['S2'], F);
    await relier('S2 > D1', 'lift', a['S2'], nF, a['D1'], nF);
    await relier('D1 > D2', 'lift', a['D1'], F, a['D2'], F);
    await relier('D2 > J', 'lift', a['D2'], nF, a['J'], nF);
    // toles
    await relier('toles e3 > T0', 'belt', cu['b1 e3 toles 0'], nX, a['T0'], X);
    await relier('toles e4 > T1', 'belt', cu['b1 e4 toles 0'], nX, a['T1'], X);
    for (let i = 0; i < 4; i++) { const d = i % 2 ? nF : F; await relier('T' + i + ' > T' + (i + 1), 'lift', a['T' + i], d, a['T' + (i + 1)], d); }
    await relier('T4 > V', 'belt', a['T4'], X, a['V'], nX);
    await relier('V > colonne', 'belt', a['V'], nF, a['m0 Rp'], F);
  },

  // Mesure du debit reel (utilisateur, 18/11/2026 : « on va commencer par collecter les rotors dans une broyeuse, afin de
  // mesurer le debit reel ») : broyeur en l'air 18 m au nord de la sortie de la colonne des rotors, base a +206 m (au-dessus
  // de la ligne de lingots a +191 m), entree vers le sud ; moniteur sur le convoyeur ; courant par le poteau du module 0.
  // Provisoire : a remplacer par la sortie vers la gare de chargement.
  async broyeur() {
    etiquettes('circuit:rotors-e126', 'role:mesure');
    const b = await poser('broyeur', 'Recipe_ResourceSink_C', { x: XT, y: Y0 - 3300, z: Z0 + 1600 }, 0, AIR);
    if (DRY) return;
    await relier('Rout > broyeur', 'belt', st.actors['m0 Rout'], nF, b, 'Input0');
    if (!st.actors['moniteur']) {
      const cs = await call('connections', st.links['Rout > broyeur']);
      const mid = { x: (cs[0].location.x + cs[1].location.x) / 2, y: (cs[0].location.y + cs[1].location.y) / 2, z: (cs[0].location.z + cs[1].location.z) / 2 };
      const r = await call('buildAim', 'Recipe_ConveyorMonitor_C', { x: mid.x, y: mid.y, z: mid.z + 800 }, mid, { onActor: st.links['Rout > broyeur'], ignore: ['FGCDEncroachingSoftClearance'] });
      report('moniteur', r);
      if (r.built) { st.actors['moniteur'] = r.actor; save(); }
    }
    const key = short(st.actors['m0 poteau']) + '>' + short(b);
    if (!st.wires[key]) { const r = await call('wire', st.actors['m0 poteau'], b, {}); report('cable ' + key, r); if (r.built) { st.wires[key] = r.actor; save(); } }
  },

  async verifie() {
    const problems = [];
    for (let m = 0; m < N; m++) {
      for (const [key, p] of Object.entries(pieces(m))) {
        const a = st.actors['m' + m + ' ' + key];
        if (!a) { problems.push('m' + m + ' ' + key + ' : absent'); continue; }
        if (!p.machine) continue;
        const ms = await call('machine', a);
        if (ms.recipe !== p.recette) problems.push('m' + m + ' ' + key + ' : recette ' + ms.recipe);
        if (!ms.power || !ms.power.hasPower) problems.push('m' + m + ' ' + key + ' : sans courant');
        const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
        if (free.length) problems.push('m' + m + ' ' + key + ' : libres ' + free.join(' '));
      }
      for (const l of liaisons(m)) if (!st.links[l[0]]) problems.push(l[0] + ' : liaison absente');
    }
    for (const [k, b] of Object.entries(st.links)) {
      const free = (await call('connections', b)).filter((c) => !c.connected).map((c) => c.name);
      if (free.length) problems.push(k + ' : bout libre ' + free.join(' '));
    }
    console.log(Object.keys(st.actors).length + ' pieces, ' + Object.keys(st.links).length + ' convoyeurs et ascenseurs ;', problems.length ? 'PROBLEMES\n  ' + problems.join('\n  ') : 'tout est pose et raccorde');
  },

  async tout() {
    for (const p of ['machines', 'raccords', 'branches', 'ascenseurs', 'courant']) { console.log('--- ' + p); await PHASES[p](); }
    if (DRY) return;
    console.log('--- recettes'); await PHASES.recettes();
  },
};

(async () => {
  const phase = process.argv[2];
  if (!PHASES[phase]) throw new Error('phase inconnue : ' + phase + ' (' + Object.keys(PHASES).join(' | ') + ')');
  await PHASES[phase]();
})().catch((e) => { console.error('ERREUR', e.message); process.exit(1); });
