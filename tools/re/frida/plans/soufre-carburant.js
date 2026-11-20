// Surplus du soufre des modules de carburant vers le nucleaire (utilisateur, 31/10/2026 : « les modules rocket fuel
// conssomme tout le souffre 1200/Min ? » ; moniteur : ~730/min pris sur les 1 200 de la foreuse 2146603280 ; « y'a plus de
// place sur les quais ? », « go »). Un repartiteur intelligent sur la ligne du carburant (y -247 468, +25 m, vers l'ouest)
// garde tout pour le carburant et n'envoie que le trop-plein au nord, par une ligne en l'air (routeur-air.js), au
// fusionneur d'arrivee du tampon E126 h3 q1 (2140802811, entree est libre, 29,4 m), qui charge le train de N211 O143 q1.
//  - repartiteur : pose sur le convoyeur 2146518859 (buildAim sur le convoyeur : le jeu le coupe et le raccorde) ;
//  - trace : chemin de relais de la sortie nord du repartiteur a l'entree est de l'arrivee ; les voies ferrees gardent
//    7 m libres au-dessus d'elles (gabarit des trains, absent des obstacles du traceur) ;
//  - ligne : relais, convoyeurs et ascenseurs du chemin, raccord final ;
//  - regles : sortie nord (vers le nucleaire) « tout », centre (vers le carburant) « trop-plein », en dernier, ligne posee
//    (priorites inversees le 13/11/2026 a la demande de l'utilisateur : avant, le carburant passait d'abord).
// node soufre-carburant.js repartiteur|trace|ligne|regles [--dry] [--frais]   etat : soufre-carburant-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const phase = argv[0];
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'soufre-carburant-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
etiquettes('circuit:soufre-carburant');

const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const LIGNE_CARBURANT = PRE + 'Build_ConveyorBeltMk6_C_2146518859'; // de x 130 100 a 125 833, y -247 468, 25 m, vers l'ouest
const ARRIVEE = PRE + 'Build_ConveyorAttachmentMerger_C_2140802811'; // E126 h3 q1, entree est libre a 29,4 m
// repartiteur sur la grille du routeur (x = 128 500) ; arrivee : dernier relais a 28,5 m, dans l'axe de l'entree est
const SX = 128500, SY = -247468, SZ = 2500;
const BOITE = { x0: 124100, y0: -272400, x1: 132100, y1: -246400, z0: 450, z1: 8450 };
const XE = 125760, YA = -270000, ZR = 2850;

const MRG = 'Recipe_ConveyorAttachmentMerger_C', SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C';
const BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }

// --- pieces (memes regles que soufre-e102.js) ---------------------------------------------------------------------------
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
// chemin de relais (chemin() de soufre-e102.js) : fusionneur tourne vers le suivant, le dernier vers sortie ; point a la
// verticale du precedent : ascenseur vertical, connecteurs empiles du meme cote. Rend le dernier relais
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
async function repartiteur() {
  if (st.actors.R) { console.log('repartiteur'.padEnd(30), 'deja pose', short(st.actors.R)); return; }
  const at = { x: SX, y: SY, z: SZ };
  const r = await rpc('buildAim', SMART, { x: SX, y: SY + 300, z: SZ + 300 }, at, { onActor: LIGNE_CARBURANT, dryRun: DRY });
  report('repartiteur', r);
  if (!r.built) return;
  st.actors.R = r.actor; save();
  for (const c of await rpc('connections', r.actor)) console.log('   ', c.name.padEnd(8), c.direction.padEnd(7), c.connected ? 'raccorde' : 'libre   ', 'n', Math.round(c.normal.x), Math.round(c.normal.y));
}

// gabarit des trains : cases a moins de 4 m d'une voie en plan, de 1 m sous elle a 7 m au-dessus
async function gabaritTrains(M) {
  const T = require('./tracer');
  const obs = await T.obstacles({ x0: BOITE.x0, y0: BOITE.y0, x1: BOITE.x1, y1: BOITE.y1 }, new Set());
  let n = 0;
  for (const o of obs) {
    if (o.kind !== 'seg' || !/RailroadTrack/.test(o.what)) continue;
    const L = Math.hypot(o.b.x - o.a.x, o.b.y - o.a.y, o.b.z - o.a.z), steps = Math.max(1, Math.ceil(L / 200));
    for (let s = 0; s <= steps; s++) {
      const p = { x: o.a.x + (o.b.x - o.a.x) * s / steps, y: o.a.y + (o.b.y - o.a.y) * s / steps, z: o.a.z + (o.b.z - o.a.z) * s / steps };
      const i = Math.round((p.x - BOITE.x0) / 400), j = Math.round((p.y - BOITE.y0) / 400);
      for (let z = p.z - 100; z <= p.z + 700; z += 200) {
        const k = Math.round((z - BOITE.z0) / 200);
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { M.reserve.add((i + di) + ',' + (j + dj) + ',' + k); n++; }
      }
    }
  }
  return n;
}

async function trace() {
  const R = require('./routeur-air');
  const M = await R.monde(BOITE, new Set());
  const n = await gabaritTrains(M);
  const dep = { x: SX, y: SY, z: SZ, cap: 3 }; // sortie nord du repartiteur
  const but = { x0: XE + 800, x1: XE + 2800, y0: YA, y1: YA, z: ZR, sortie: 2, col: { x: XE, y: YA, d: { x: -1, y: 0 } } };
  const r = R.route(M, dep, but);
  const pts = R.relais(M, r.path);
  st.trace = pts.map(({ x, y, z, lift }) => ({ x, y, z, lift }));
  save();
  let len = 0, prev = dep;
  for (const q of pts) { len += Math.hypot(q.x - prev.x, q.y - prev.y) + Math.abs(q.z - prev.z); prev = q; }
  console.log((st.actors.R ? '' : '(repartiteur pas encore pose) ') + pts.length + ' relais,', pts.filter((q) => q.lift).length, 'ascenseur(s),', Math.round(len / 100), 'm,', r.explores, 'cases ; gabarit des trains :', n, 'cases reservees');
  console.log(pts.map((q) => (q.lift ? '^' : '') + [q.x, q.y, q.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
}

async function ligne() {
  if (!st.trace) throw new Error('trace d\'abord');
  if (!st.actors.R) throw new Error('repartiteur d\'abord');
  const last = await chemin('ligne', st.actors.R, 'N', st.trace, 'O');
  await lien('arrivee', last, 'O', ARRIVEE, 'E');
}

async function regles() {
  if (!st.links.arrivee) throw new Error('ligne d\'abord (raccord final absent)');
  const cs = await rpc('connections', st.actors.R);
  const nord = cs.find((c) => c.direction === 'output' && c.normal.y < -0.7);
  if (!nord) throw new Error('sortie nord du repartiteur introuvable');
  // priorites inversees (utilisateur, 13/11/2026 : « on va inverser les prioritee le splitter pointe dirige l'overflow vers
  // le fuel ») : tout au nord (nucleaire, par le trieur du q1 de h3), le trop-plein au centre (carburant)
  const list = [{ item: 'any', output: sortieIndex(nord.name) }, { item: 'overflow', output: 0 }];
  if (DRY) { console.log('regles (essai)', JSON.stringify(list)); return; }
  const r = await rpc('smartRules', st.actors.R, list);
  console.log('regles'.padEnd(30), JSON.stringify(r.rules));
}

(async () => {
  if (phase === 'repartiteur') await repartiteur();
  else if (phase === 'trace') await trace();
  else if (phase === 'ligne') await ligne();
  else if (phase === 'regles') await regles();
  else throw new Error('phase : repartiteur | trace | ligne | regles');
})().catch((e) => { console.error('ECHEC :', e.message); process.exit(1); });
