// Soufre de N85 E78 vers le nucleaire (utilisateur, 31/10/2026 : « go », plan en 4 etapes du soufre du marqueur « sulfur
// for nuke », gisement 461 impur, 300/min a 250 %). Etape 2 : le soufre arrive melange au cuivre et au caterium au quai
// E102 h0 q2 (trieur a deux etages au nord du tampon : S1 cuivre, S2 caterium, broyeur au bout). On le sort par la
// sortie ouest, libre, des deux repartiteurs S2, et une ligne en l'air (routeur-air.js) le porte au fusionneur libre
// du tampon E126 h3 q1 (2140802811, entree nord, 29,4 m), qui charge le train de N211 O143 q1.
//  - collecte : S2 bas -> D (fusionneur, sortie au sud) -> ascenseur de 4 m -> C (fusionneur au-dessus, sortie a l'ouest)
//    <- S2 haut ; C -> BR (repartiteur intelligent : tout au centre, trop-plein au nord -> fusionneur 2143879226 de la
//    file du haut, donc au broyeur) : une ligne pleine ne bloque jamais le cuivre ni le caterium ;
//  - trace : chemin de relais de BR (sortie ouest) a l'entree nord de 2140802811, ecrit dans l'etat ;
//  - ligne : relais, convoyeurs et ascenseurs du chemin, raccord final ;
//  - regles : S2 bas et haut envoient le soufre a l'ouest (Output3), en dernier, ligne posee.
// node soufre-e102.js collecte|trace|ligne|regles [--dry] [--frais]     etat : soufre-e102-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const phase = argv[0];
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'soufre-e102-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
etiquettes('circuit:soufre-e102');

const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const S2_BAS = PRE + 'Build_ConveyorAttachmentSplitterSmart_C_2143880153';
const S2_HAUT = PRE + 'Build_ConveyorAttachmentSplitterSmart_C_2143879287';
const M_HAUT = PRE + 'Build_ConveyorAttachmentMerger_C_2143879226'; // file du haut, apres S2 : entree ouest libre
const ARRIVEE = PRE + 'Build_ConveyorAttachmentMerger_C_2140802811'; // E126 h3 q1, entree nord libre a 29,4 m
const SOUFRE = '/Game/FactoryGame/Resource/RawResources/Sulfur/Desc_Sulfur.Desc_Sulfur_C';
const CATERIUM = '/Game/FactoryGame/Resource/RawResources/OreGold/Desc_OreGold.Desc_OreGold_C';
// file du trieur en x 98701, S2 en y -271000 ; collecte a l'ouest. BR cale sur la grille du routeur (x = 60 modulo 4 m,
// comme l'entree nord de l'arrivee ; y = 200 modulo 4 m)
const XD = 98001, YS = -271000, Z_BAS = 450, Z_HAUT = 850, XBR = 97260;
// grille du routeur : 4 m en plan, 2 m en hauteur (dernier relais a 28,5 m, 0,9 m sous l'entree d'arrivee)
const BOITE = { x0: 96060, y0: -278200, x1: 129260, y1: -269400, z0: 450, z1: 4250 };
const XA = 125660, YA = -270100, ZR = 2850;

const MRG = 'Recipe_ConveyorAttachmentMerger_C', SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C';
const BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }

// --- pieces (memes regles que couloir-principal.js) ---------------------------------------------------------------------
function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  console.log(key.padEnd(30), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw) {
  if (st.actors[key]) return st.actors[key];
  let r = await rpc('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, AIR));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, AIR, { ignore: [...AIR.ignore, SOFT] });
    const t = await rpc('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(30), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('build', recipe, at, yaw, o); }
  }
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function link(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(30), 'a construire'); return null; }
  let r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {}));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || {}, { ignore: [SOFT] });
    const t = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(30), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('belt', recipe, from, fromName, { path: to, name: toName }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
// connecteur libre tourne vers un point cardinal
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
  if (!from || !to) { console.log(key.padEnd(30), 'a construire'); return null; }
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  return link(key, lift ? LIFT : BELT, from, a, to, b, lift ? { snapTolerance: 400 } : undefined);
}
const card = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
// chemin de relais (chemin() de couloir-principal.js) : fusionneur tourne vers le suivant, le dernier vers sortie ; point a
// la verticale du precedent : ascenseur vertical, connecteurs empiles du meme cote. Rend le dernier relais
async function chemin(key, from, fromDir, pts, sortie) {
  const vert = (i) => i > 0 && pts[i - 1].x === pts[i].x && pts[i - 1].y === pts[i].y && pts[i - 1].z !== pts[i].z;
  const A = [], O = [], L = [];
  for (let i = 0; i < pts.length; i++) {
    A[i] = i === 0 ? fromDir : vert(i) ? null : card(pts[i - 1], pts[i]);
    O[i] = i < pts.length - 1 ? (vert(i + 1) ? null : card(pts[i], pts[i + 1])) : sortie;
  }
  for (let i = 1; i < pts.length; i++) {
    if (!vert(i)) continue;
    if (vert(i - 1) || !A[i - 1]) throw new Error(key + ' : ascenseur vertical ' + i + ' sans sens d\'arrivee au relais du haut');
    L[i] = [A[i - 1], ...PERP[A[i - 1]]].find((d) => d !== OPP[A[i - 1]] && d !== O[i]);
    if (!L[i]) throw new Error(key + ' : pas de cote libre pour l\'ascenseur ' + i);
    O[i - 1] = L[i];
  }
  let prev = from, pd = fromDir;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], lift = vert(i), dIn = lift ? OPP[L[i]] : A[i];
    const r = await build(key + ' ' + i, MRG, { x: p.x, y: p.y, z: p.z }, CAP[O[i]]);
    await lien(key + ' > ' + i, prev, pd, r, OPP[dIn], lift);
    prev = r; pd = O[i];
  }
  return prev;
}
const sortieIndex = (name) => ({ Output1: 0, Output2: 1, Output3: 2 }[name]);

// --- phases -------------------------------------------------------------------------------------------------------------
async function collecte() {
  const D = await build('D', MRG, { x: XD, y: YS, z: Z_BAS }, CAP.S);
  const C = await build('C', MRG, { x: XD, y: YS, z: Z_HAUT }, CAP.O);
  await lien('S2 bas > D', S2_BAS, 'O', D, 'E');
  await lien('S2 haut > C', S2_HAUT, 'O', C, 'E');
  await lien('D > C', D, 'S', C, 'S', true);
  const BR = await build('BR', SMART, { x: XBR, y: YS, z: Z_HAUT }, CAP.O);
  await lien('C > BR', C, 'O', BR, 'E');
  await lien('BR trop-plein', BR, 'N', M_HAUT, 'O');
  if (!DRY && BR && !st.reglesBR) {
    const nord = await port(BR, 'output', 'N').catch(() => null);
    // trop-plein deja raccorde : sortie nord retrouvee parmi les connecteurs pris
    const cs = await rpc('connections', BR);
    const n = nord || cs.find((c) => c.direction === 'output' && c.normal.y < -0.7).name;
    const r = await rpc('smartRules', BR, [{ item: 'any', output: 0 }, { item: 'overflow', output: sortieIndex(n) }]);
    st.reglesBR = true; save();
    console.log('regles BR'.padEnd(30), JSON.stringify(r.rules));
  }
}

async function trace() {
  const R = require('./routeur-air');
  const BR = st.actors.BR;
  const M = await R.monde(BOITE, new Set());
  const dep = { x: XBR, y: YS, z: Z_HAUT, cap: 2 }; // sortie ouest du repartiteur
  const but = { x0: XA, x1: XA, y0: YA - 2500, y1: YA - 800, z: ZR, sortie: 1, col: { x: XA, y: YA, d: { x: 0, y: 1 } } };
  const r = R.route(M, dep, but);
  const pts = R.relais(M, r.path);
  st.trace = pts.map(({ x, y, z, lift }) => ({ x, y, z, lift }));
  save();
  let len = 0, prev = dep;
  for (const q of pts) { len += Math.hypot(q.x - prev.x, q.y - prev.y) + Math.abs(q.z - prev.z); prev = q; }
  console.log((BR ? '' : '(repartiteur BR pas encore pose) ') + pts.length + ' relais,', pts.filter((q) => q.lift).length, 'ascenseur(s),', Math.round(len / 100), 'm,', r.explores, 'cases');
  console.log(pts.map((q) => (q.lift ? '^' : '') + [q.x, q.y, q.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
}

async function ligne() {
  if (!st.trace) throw new Error('trace d\'abord');
  if (!st.actors.BR) throw new Error('collecte d\'abord');
  const last = await chemin('ligne', st.actors.BR, 'O', st.trace, 'S');
  await lien('arrivee', last, 'S', ARRIVEE, 'N');
}

async function regles() {
  if (!st.links.arrivee) throw new Error('ligne d\'abord (raccord final absent)');
  for (const [k, s] of [['bas', S2_BAS], ['haut', S2_HAUT]]) {
    const list = [{ item: 'undefined', output: 0 }, { item: CATERIUM, output: 1 }, { item: SOUFRE, output: 2 }];
    if (DRY) { console.log('regles S2 ' + k, '(essai)', JSON.stringify(list)); continue; }
    const r = await rpc('smartRules', s, list);
    console.log(('regles S2 ' + k).padEnd(30), JSON.stringify(r.rules));
  }
}

(async () => {
  if (phase === 'collecte') await collecte();
  else if (phase === 'trace') await trace();
  else if (phase === 'ligne') await ligne();
  else if (phase === 'regles') await regles();
  else throw new Error('phase : collecte | trace | ligne | regles');
})().catch((e) => { console.error('ECHEC :', e.message); process.exit(1); });
