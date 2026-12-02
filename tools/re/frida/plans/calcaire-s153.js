// Calcaire de S153 O89 vers S165 O195 (ligne du plan Stone:S153O89>S165O195, 135,2 /min ; chemin du plan S153 -> S166 ->
// S227 -> S181 -> S165). Utilisateur, 30/11/2026 : « go pose la ligne de calcaire ». La ligne est posee de S181 a S165
// (s181-s227, tronc de S165) ; il manquait la foreuse et le trajet jusqu'a la tete sud de s181-s227.
//  - foreuse Mk3 a 250 % sur le gisement (BP_ResourceNode512, calcaire normal, replat sec a -30 m), sous la colonne 19 de
//    la pile 6 du couloir sud (118 m) ; sortie perpendiculaire au couloir, du cote oppose a ses poteaux electriques ;
//    courant par le poteau Mk1 voisin (reseau principal, 6 m) ;
//  - colonne de 4 ascenseurs bras contre bras accrochee a la sortie, jusqu'a l'etage 3 de la pile (125 m), a cote de la
//    pile (le charbon compacte passe a l'etage 1 dans l'axe) ; bras du dernier vers la colonne 20 ;
//  - ligne « calcaire » de la pile 6, etage 3, des colonnes 20 a 36 (pile-convoyeurs.js) ; a S222, la pile tourne vers
//    l'est (boucle du couloir) : la ligne en sort par un ascenseur pose seul (liftFree) 20 m apres la colonne 36, du cote
//    ouest, qui descend a 87 m (hauteur de la tete) ;
//  - deux relais a 87 m (M a mi-chemin, P dans l'axe de l'entree arriere de la tete, comme l'arrivee du charbon compacte
//    4 m plus haut) -> tete calcaire de s181-s227 (relais 2145985929, Input1).
// Usage : node calcaire-s153.js foreuse|colonne|descente|pile|sortie|verifie [--dry]. Etat : calcaire-s153-state.json
// (non versionne). Etiquettes : module:couloir-sud, circuit:calcaire-s153, ligne:Stone:S153O89>S165O195.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { call, short, etiquettes } = require('./client');
const { poseur, REC } = require('./pose-lib');
const TR = require('./tracer');

const DRY = process.argv.includes('--dry');
const phase = process.argv[2];
const P = poseur({ fichier: path.join(__dirname, 'calcaire-s153-state.json'), dry: DRY, nom: 'calcaire S153', appel: call });
const { st } = P;
const T = require('./trajet-lib')({ P, call, REC });
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const LIGNE = 'Stone:S153O89>S165O195';
const tags = (role) => etiquettes('module:couloir-sud', 'circuit:calcaire-s153', 'role:' + role, 'ligne:' + LIGNE);
const SOFT = 'FGCDEncroachingSoftClearance';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rad = (d) => (d * Math.PI) / 180;
const dir = (yaw) => ({ x: Math.cos(rad(yaw)), y: Math.sin(rad(yaw)) });
const yawOf = (v) => (Math.atan2(v.y, v.x) * 180) / Math.PI;

const NODE = 'BP_ResourceNode512', MK1 = PRE + 'Build_PowerPoleMk1_C_2147071742';
const PILE6 = 'layouts/pile-couloir-sud-6.json', PILE6_ST = 'pile-couloir-sud-6-state.json';
const TETE = PRE + 'Build_ConveyorAttachmentMerger_C_2145985929';
const E_IN = 20, E_OUT = 36, ETAGE = 3;
const J = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const lay = J(PILE6), col = (j) => lay.colonnes[j];
const zEtage = (j) => (col(j).base || 0) + 300 + 200 * (ETAGE - 1);
// sens de la pile a la colonne 19 (vers la colonne 20) ; sortie de la foreuse un quart de tour a gauche (cote oppose aux
// poteaux du couloir, a 7 m a droite de l'axe)
const SENS20 = yawOf({ x: col(E_IN).x - col(19).x, y: col(E_IN).y - col(19).y });
const CAP_FOREUSE = SENS20 - 90;
// sortie : ascenseur 20 m apres la colonne 36 dans le sens de la pile, 5 m a l'ouest de son axe ; relais M et P a 87 m
const S36 = yawOf({ x: col(E_OUT + 1).x - col(E_OUT).x, y: col(E_OUT + 1).y - col(E_OUT).y });
const d36 = dir(S36), g36 = dir(S36 + 90);
const LD = { x: Math.round(col(E_OUT).x + 2000 * d36.x + 500 * g36.x), y: Math.round(col(E_OUT).y + 2000 * d36.y + 500 * g36.y) };
const Z_TETE = 8700;

// zone chargee par une source de streaming le temps d'une pose (loin du joueur, la visee ne touche rien), essai compris
async function zone(x, y, r) { return TR.loadArea({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }); }
async function port(actor, direction, v) {
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const sc = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => sc(b) - sc(a));
  if (!list.length || sc(list[0]) < 0.5) throw new Error('aucun connecteur ' + direction + ' libre vers ' + JSON.stringify(v) + ' sur ' + short(actor));
  return list[0].name;
}

async function foreuse() {
  tags('foreuse');
  if (st.actors.foreuse) { console.log('foreuse deja posee :', short(st.actors.foreuse)); }
  else {
    const node = (await call('scan', 'FGResourceNode', { x: -89046, y: 153285, z: -3020 }, 2000, 5, {})).items.find((it) => it.path.endsWith(NODE));
    if (!node) throw new Error(NODE + ' introuvable');
    const N = (await call('pose', node.path)).location;
    const aim = [{ x: N.x, y: N.y, z: N.z + 1000 }, { x: N.x, y: N.y, z: N.z - 1000 }];
    const src = await zone(N.x, N.y, 3000);
    try {
      const pre = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { dryRun: true, scrollRotation: CAP_FOREUSE - 90 });
      console.log('foreuse cap', CAP_FOREUSE.toFixed(1), ': essai', JSON.stringify(pre.blocking || []));
      if ((pre.blocking || []).length || DRY) return;
      const r = await call('buildAim', 'Recipe_MinerMk3_C', ...aim, { scrollRotation: CAP_FOREUSE - 90 });
      if (!r.built) throw new Error('foreuse non construite ' + JSON.stringify(r.blocking || r));
      st.actors.foreuse = r.actor; P.save();
      await call('addShards', r.actor, 3);
      const s = await call('setClock', r.actor, 2.5);
      console.log('foreuse', short(r.actor), 'cadence', s.pendingPotential);
    } finally { if (src.length) await call('streamingSourceRemove', src); }
  }
  if (!DRY && !st.wires.foreuse) {
    const w = await call('wire', MK1, st.actors.foreuse, {});
    if (!w.built) throw new Error('cable foreuse refuse ' + JSON.stringify(w.blocking || w));
    st.wires.foreuse = w.actor || true; P.save();
    console.log('cable foreuse > poteau Mk1 du reseau principal', short(w.actor || ''));
  }
  const o = (await call('connections', st.actors.foreuse)).find((c) => /Output/.test(c.name));
  console.log('sortie', o.name, '(' + Math.round(o.location.x) + ' ; ' + Math.round(o.location.y) + ' ; ' + (o.location.z / 100).toFixed(1) + ' m), cap', yawOf(o.normal).toFixed(1));
}

async function colonne() {
  tags('colonne');
  const F = st.actors.foreuse;
  if (!F) throw new Error('foreuse a poser d\'abord');
  if (DRY) { console.log('colonne : pas d\'essai a blanc (accroches en jeu) ; jusqu\'a', zEtage(19) / 100, 'm, bras vers', SENS20.toFixed(1)); return; }
  const o = (await call('connections', F)).find((c) => /Output/.test(c.name));
  const src = await zone(o.location.x, o.location.y, 3000);
  try {
    const last = await T.colonne('calcaire colonne', F, o.name, o.location.z, zEtage(E_IN), dir(SENS20));
    st.actors['colonne haut'] = last; P.save();
    const f = (await call('connections', last)).find((c) => c.direction === 'output' && !c.connected);
    console.log('haut de la colonne', short(last), f.name, '(' + Math.round(f.location.x) + ' ; ' + Math.round(f.location.y) + ' ; ' + (f.location.z / 100).toFixed(1) + ' m), bras', yawOf(f.normal).toFixed(1));
  } finally { if (src.length) await call('streamingSourceRemove', src); }
}

// ascenseur de descente pose seul : entree en haut (down), bras du haut vers la colonne 36, bras du bas un quart de tour a
// droite (vers l'ouest, la tete)
async function descente() {
  tags('descente');
  if (st.actors.descente) { console.log('descente deja posee :', short(st.actors.descente)); return; }
  const haut = ((S36 + 180) % 360 + 360) % 360, bas = ((haut - 90) % 360 + 360) % 360;
  const opts = { topZ: zEtage(E_OUT), down: true, startScroll: bas, endScroll: 90, ignore: ['FGCDInvalidFloor'] };
  const src = await zone(LD.x, LD.y, 3000);
  try {
    const pre = await call('liftFree', REC.lift, { x: LD.x, y: LD.y, z: Z_TETE }, Object.assign({ dryRun: true }, opts));
    const autres = (pre.blocking || []).filter((d) => d !== SOFT);
    console.log('descente (' + LD.x + ' ; ' + LD.y + ') bras haut', haut.toFixed(1), 'bas', bas.toFixed(1), ': essai', JSON.stringify(pre.blocking || []));
    if (autres.length || DRY) return;
    const r = await call('liftFree', REC.lift, { x: LD.x, y: LD.y, z: Z_TETE }, Object.assign({}, opts, { ignore: ['FGCDInvalidFloor', SOFT] }));
    if (!r.built) throw new Error('descente non construite ' + JSON.stringify(r.blocking || r));
    const cs = await call('connections', r.actor), hz = Math.max(...cs.map((c) => c.location.z));
    const h = cs.find((c) => c.location.z === hz), b = cs.find((c) => c !== h);
    const ok = (c, y) => c.normal.x * dir(y).x + c.normal.y * dir(y).y > 0.9;
    if (!ok(h, haut) || !ok(b, bas) || h.direction !== 'input') {
      await call('dismantle', r.actor, true);
      throw new Error('descente : bras ou sens faux (haut ' + h.direction + ' ' + JSON.stringify(h.normal) + ', bas ' + JSON.stringify(b.normal) + '), demontee');
    }
    st.actors.descente = r.actor; P.save();
    console.log('descente', short(r.actor), 'haut', h.name, (h.location.z / 100).toFixed(1), 'm, bas', b.name, (b.location.z / 100).toFixed(1), 'm');
  } finally { if (src.length) await call('streamingSourceRemove', src); }
}

// ligne de la pile 6 : declaree dans le plan de pile (raccords en jeu), puis colonnes, convoyeurs et verification
async function pile() {
  const haut = st.actors['colonne haut'], D = st.actors.descente;
  if (!haut || !D) throw new Error('colonne et descente a poser d\'abord');
  const out = (await call('connections', haut)).find((c) => c.direction === 'output' && !c.connected);
  const inp = (await call('connections', D)).find((c) => c.direction === 'input');
  const l = { id: 'calcaire', etage: ETAGE, de: short(haut) + '.' + (out ? out.name : 'Output'), entree: E_IN, sortie: E_OUT, a: short(D) + '.' + inp.name, plan: [LIGNE] };
  const i = lay.lignes.findIndex((x) => x.id === 'calcaire');
  if (i < 0) lay.lignes.push(l); else lay.lignes[i] = l;
  if (!DRY) fs.writeFileSync(path.join(__dirname, PILE6), JSON.stringify(lay, null, 1) + '\n');
  const pc = (step, extra = []) => {
    const args = [path.join(__dirname, 'pile-convoyeurs.js'), PILE6, step].concat(DRY ? ['--dry'] : [], extra);
    const outp = execFileSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 << 20, cwd: __dirname });
    const lines = outp.split('\n').filter((x) => x.trim() && !/Assertion failed/.test(x));
    console.log(('pile 6 ' + step).padEnd(24), lines.slice(-4).join(' / '));
  };
  if (DRY) { console.log('ligne a declarer :', JSON.stringify(l)); return; }
  pc('colonnes');
  pc('convoyeurs', ['--ligne', 'calcaire']);
  pc('verifie', ['--ligne', 'calcaire']);
}

// descente -> M -> P -> tete calcaire de s181-s227 (entree arriere, Input1, tournee au SSE)
async function sortie() {
  tags('sortie');
  const D = st.actors.descente;
  const tin = (await call('connections', TETE)).find((c) => c.name === 'Input1');
  if (tin.connected && !st.links['P > tete']) throw new Error('entree arriere de la tete deja prise');
  const nIn = tin.normal;
  const Pp = { x: Math.round(tin.location.x + 2000 * nIn.x), y: Math.round(tin.location.y + 2000 * nIn.y), z: Z_TETE };
  const b = D && !P.isPlan(D) ? (await call('connections', D)).find((c) => c.direction === 'output') : null;
  const from = b ? b.location : { x: LD.x, y: LD.y, z: Z_TETE };
  const Mp = { x: Math.round((from.x + Pp.x) / 2), y: Math.round((from.y + Pp.y) / 2), z: Z_TETE };
  const capM = yawOf({ x: Pp.x - Mp.x, y: Pp.y - Mp.y }), capP = yawOf({ x: -nIn.x, y: -nIn.y });
  const src = await zone(Mp.x, Mp.y, 6000);
  try {
    const M = await P.build('relais M', REC.merger, Mp, Math.round(capM), { ignore: ['FGCDInvalidFloor'] });
    const Pr = await P.build('relais P', REC.merger, Pp, Math.round(capP), { ignore: ['FGCDInvalidFloor'] });
    if (DRY) return;
    const vM = dir(capM), vP = dir(capP);
    await P.link('descente > M', REC.belt, D, b.name, M, await port(M, 'input', { x: -vM.x, y: -vM.y }));
    await P.link('M > P', REC.belt, M, await port(M, 'output', vM), Pr, await port(Pr, 'input', { x: -vM.x, y: -vM.y }));
    await P.link('P > tete', REC.belt, Pr, await port(Pr, 'output', vP), TETE, 'Input1');
  } finally { if (src.length) await call('streamingSourceRemove', src); }
}

async function verifie() {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'plan.js'), 'ligne', 'Stone:S153O89'], { encoding: 'utf8', cwd: __dirname });
  console.log(out.split('\n').filter((x) => x.trim() && !/Assertion failed/.test(x)).join('\n'));
  if (st.actors.foreuse) { const m = await call('machine', st.actors.foreuse); console.log('foreuse : productivite', m.productivity, 'regime', m.currentPotential, JSON.stringify(m.power)); }
}

const PHASES = { foreuse, colonne, descente, pile, sortie, verifie };
(async () => {
  if (!PHASES[phase]) throw new Error('usage : node calcaire-s153.js ' + Object.keys(PHASES).join('|') + ' [--dry]');
  await PHASES[phase]();
  if (DRY && ['sortie'].includes(phase)) await P.controle();
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
