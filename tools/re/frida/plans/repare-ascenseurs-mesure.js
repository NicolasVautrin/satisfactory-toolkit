// Ascenseurs des chaines « trieur -> convoyeur -> ascenseur -> convoyeur + moniteur -> tampon » refaits a la bonne hauteur
// (utilisateur, 13/11/2026 : « t'as completement foire le trieur », capture des tampons du q4 de N211 O143). Poses entre
// deux bouts de convoyeur sans hauteur imposee, ils ont pris celle que le jeu deduit du rayon de visee : descentes
// posees en montee (19,5 -> 23,5 m au lieu de 18,5 -> 13,5), montees decalees d'1 m ; les raccords, inscrits de force,
// etaient bons (le debit passait) mais l'ascenseur ne rejoignait pas le convoyeur.
// Reprise, par chaine :
//  - descente (sortie haute du trieur -> entree haute du tampon) : moniteur, convoyeur du tampon et ascenseur demontes ;
//    ascenseur accroche au bout du convoyeur du trieur, hauteur imposee (endZ) a celle de l'entree du tampon ; convoyeur
//    du tampon repose depuis son bout libre ; moniteur repose (memes etiquettes) ;
//  - montee (sortie basse -> entree basse) : convoyeur du trieur et ascenseur demontes ; ascenseur accroche au debut du
//    convoyeur du tampon (garde, avec son moniteur), descendu (endZ) a la hauteur de la sortie du trieur ; convoyeur du
//    trieur repose jusqu'a son bout libre.
// Controle : hauteur des deux bouts de l'ascenseur a 50 cm pres de celle des convoyeurs, raccords pris.
// Chaines : q1 de N211 O143 (ecarte-ascenseurs-o143-state.json) et q4 de N211 O143 (trieur-quai-2145675841-state.json).
// usage : node repare-ascenseurs-mesure.js controle | repare [--chaine <nom>]
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0];
const opt = (k) => { const i = argv.indexOf('--' + k); return i < 0 ? null : argv[i + 1]; };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const REC = { belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', monitor: 'Recipe_ConveyorMonitor_C' };
const SOFT = 'FGCDEncroachingSoftClearance';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6 || /introuvable|accroche/.test(e.message)) throw e; await sleep(1500); } } }
const conn = async (a, n) => (await rpc('connections', a)).find((c) => c.name === n);

// etats et chaines
const F_Q1 = path.join(__dirname, 'ecarte-ascenseurs-o143-state.json'), F_Q4 = path.join(__dirname, 'trieur-quai-2145675841-state.json');
const S = { q1: JSON.parse(fs.readFileSync(F_Q1, 'utf8')), q4: JSON.parse(fs.readFileSync(F_Q4, 'utf8')) };
const save = (q) => fs.writeFileSync(q === 'q1' ? F_Q1 : F_Q4, JSON.stringify(S[q], null, 1) + '\n');
const Q1T = { caterium: PRE + 'Build_ConveyorAttachmentSplitterProgrammable_C_', soufre: '' };
void Q1T;
const CHAINES = [
  ...[['caterium-haute', '2140796288', '2140796227', 'Input1', 'descente'], ['caterium-basse', '2140795965', '2140796227', 'Input0', 'montee'],
    ['soufre-haute', '2140795790', '2140795762', 'Input1', 'descente'], ['soufre-basse', '2140795427', '2140795762', 'Input0', 'montee']].map(([n, t, c, e, sens]) => ({
    nom: 'q1 ' + n, q: 'q1', sens, trieur: PRE + 'Build_ConveyorAttachmentSplitterProgrammable_C_' + t, tampon: PRE + 'Build_StorageContainerMk2_C_' + c, entree: e,
    k: { b1: ['links', n + ' trieur > R1'], lift: ['links', n + ' ascenseur'], b2: ['links', n + ' R2 > tampon'], mon: ['actors', n + ' moniteur'] } })),
  ...[['P1', 'C1', 'Input1', 'descente'], ['Pb1', 'C1', 'Input0', 'montee'], ['P2', 'C2', 'Input1', 'descente'], ['Pb2', 'C2', 'Input0', 'montee']].map(([p, c, e, sens]) => ({
    nom: 'q4 ' + p, q: 'q4', sens, trieur: S.q4.actors[p], tampon: S.q4.actors[c], entree: e,
    k: { b1: ['links', p + ' > ' + c + ' convoyeur trieur'], lift: ['links', p + ' > ' + c + ' ascenseur'], b2: ['links', p + ' > ' + c + ' convoyeur tampon'], mon: ['actors', p + ' > ' + c + ' moniteur'] } })),
];
const get = (c, r) => S[c.q][c.k[r][0]][c.k[r][1]];
const set = (c, r, v) => { if (v == null) delete S[c.q][c.k[r][0]][c.k[r][1]]; else S[c.q][c.k[r][0]][c.k[r][1]] = v; save(c.q); };

// hauteurs : bouts de l'ascenseur et des convoyeurs qu'il relie
async function mesure(c) {
  const z = async (a, n) => { const x = await conn(a, n); return x ? x.location.z : NaN; };
  const L = get(c, 'lift'), b1 = get(c, 'b1'), b2 = get(c, 'b2');
  const r = { b1: await z(b1, 'ConveyorAny1'), l0: await z(L, 'ConveyorAny0'), l1: await z(L, 'ConveyorAny1'), b2: await z(b2, 'ConveyorAny0') };
  r.ok = Math.abs(r.b1 - r.l0) < 50 && Math.abs(r.b2 - r.l1) < 50;
  return r;
}
async function belt(key, from, fromName, to, toName) {
  let r;
  try { r = await rpc('belt', REC.belt, from, fromName, { path: to, name: toName }, {}); } catch (e) {
    if (!/accroche au depart/.test(e.message)) throw e;
    r = await rpc('belt', REC.belt, to, toName, { path: from, name: fromName }, {});
  }
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await rpc('belt', REC.belt, from, fromName, { path: to, name: toName }, { ignore: [SOFT] });
  if (!r.built || !r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : convoyeur non pose ' + JSON.stringify(r).slice(0, 200));
  return r.actor;
}
// ascenseur accroche au connecteur (bout de convoyeur), autre bout libre a la hauteur z ; verifie, sinon demonte
async function ascenseur(key, from, fromName, z) {
  const a = await conn(from, fromName);
  const r = await rpc('belt', REC.lift, from, fromName, { x: Math.round(a.location.x), y: Math.round(a.location.y), z: Math.round(z) }, { endZ: Math.round(z), snapTolerance: 400 });
  if (!r.built) throw new Error(key + ' : ascenseur non pose ' + JSON.stringify(r).slice(0, 200));
  const cs = await rpc('connections', r.actor), libre = cs.find((x) => !x.connected), pris = cs.find((x) => x.connected);
  if (!pris || !libre || Math.abs(libre.location.z - z) > 50 || Math.abs(pris.location.z - a.location.z) > 50) {
    await rpc('dismantle', r.actor, true);
    throw new Error(key + ' : ascenseur pose de ' + (pris && Math.round(pris.location.z)) + ' a ' + (libre && Math.round(libre.location.z)) + ' au lieu de ' + Math.round(a.location.z) + ' -> ' + Math.round(z) + ', demonte');
  }
  return { actor: r.actor, libre: libre.name };
}

async function repare(c) {
  const m = await mesure(c);
  if (m.ok) { console.log(c.nom.padEnd(12), 'deja juste'); return; }
  const tags = get(c, 'mon') ? ((await rpc('tags', get(c, 'mon'))).tags || []) : [];
  if (c.sens === 'descente') {
    for (const r of ['mon', 'b2', 'lift']) { if (get(c, r)) { await rpc('dismantle', get(c, r), true); set(c, r, null); } }
    await sleep(1500);
    const zE = (await conn(c.tampon, c.entree)).location.z;
    etiquettes('role:ascenseur', 'chaine:' + c.nom);
    const L = await ascenseur(c.nom, get(c, 'b1'), 'ConveyorAny1', zE); set(c, 'lift', L.actor);
    etiquettes('role:convoyeur', 'chaine:' + c.nom);
    set(c, 'b2', await belt(c.nom, L.actor, L.libre, c.tampon, c.entree));
    // moniteur au milieu du convoyeur du tampon, memes etiquettes
    const a = await conn(get(c, 'b2'), 'ConveyorAny0'), e = await conn(c.tampon, c.entree);
    const mid = { x: Math.round((a.location.x + e.location.x) / 2), y: Math.round((a.location.y + e.location.y) / 2), z: Math.round(e.location.z) };
    let r = await rpc('buildAim', REC.monitor, { x: mid.x, y: mid.y, z: mid.z + 800 }, mid, { onActor: get(c, 'b2') });
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await rpc('buildAim', REC.monitor, { x: mid.x, y: mid.y, z: mid.z + 800 }, mid, { onActor: get(c, 'b2'), ignore: [SOFT] });
    if (!r.built) throw new Error(c.nom + ' : moniteur non pose');
    if (tags.length) await rpc('tags', r.actor, tags);
    set(c, 'mon', r.actor);
  } else {
    for (const r of ['b1', 'lift']) { if (get(c, r)) { await rpc('dismantle', get(c, r), true); set(c, r, null); } }
    await sleep(1500);
    const zS = (await conn(c.trieur, 'Output3')).location.z;
    etiquettes('role:ascenseur', 'chaine:' + c.nom);
    const L = await ascenseur(c.nom, get(c, 'b2'), 'ConveyorAny0', zS); set(c, 'lift', L.actor);
    etiquettes('role:convoyeur', 'chaine:' + c.nom);
    set(c, 'b1', await belt(c.nom, c.trieur, 'Output3', L.actor, L.libre));
  }
  etiquettes();
  const m2 = await mesure(c);
  console.log(c.nom.padEnd(12), m2.ok ? 'refaite' : 'ENCORE FAUSSE', JSON.stringify(m2));
  if (!m2.ok) throw new Error(c.nom + ' : hauteurs encore fausses');
}

const PHASES = {
  async controle() {
    for (const c of CHAINES) { const m = await mesure(c); console.log(c.nom.padEnd(12), c.sens.padEnd(9), m.ok ? 'juste' : 'FAUSSE', '| convoyeur trieur', Math.round(m.b1), '| ascenseur', Math.round(m.l0), '->', Math.round(m.l1), '| convoyeur tampon', Math.round(m.b2)); }
  },
  async repare() {
    const only = opt('chaine');
    for (const c of CHAINES.filter((x) => !only || x.nom === only)) await repare(c);
  },
};
if (!PHASES[phase]) { console.error('usage : node repare-ascenseurs-mesure.js controle | repare [--chaine "<q1|q4> <nom>"]'); process.exit(2); }
PHASES[phase]().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
