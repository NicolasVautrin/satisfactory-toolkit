// Appoint de minerai de fer d'E102 aux raffineries des stators (utilisateur, 14/11/2026 : « j'ai l'impression qu'on manque de
// stator », « sur ce tampon j'ai du fer a plus savoir quoi en faire », « go ecris et essaie a blanc »).
// Releve du 14/11 : les quais de fer q3 et q4 de N266 E126 h0 nourrissent 96 raffineries de fer pur (4 rangees de 24, deux
// etages) ; leurs tampons sont vides, les raffineries du bout ouest (x 1 034 .. 1 070) entre 9 et 69 % ; les quais ont du
// stock (1 728 / 1 724, trains pleins) : leur debit de sortie, coupe 27 s a chaque train, ne suit pas. Le tampon de fer du
// q3 de N266 E102 h0 (x 971, 2145788161) est plein : E102 a du fer en exces (ses trains repartent avec du fer a bord).
// Etape 1 (ce script) : trop-plein du tampon de x 971 -> premier fusionneur d'une ligne du q4 d'E126 :
//  - repartiteur intelligent pose sur le convoyeur de sa sortie 2 (vers ses raffineries) : tout au centre (sa ligne),
//    trop-plein au nord ;
//  - tronc trace par routeur-air.js (relais en l'air, convoyeurs a plat, ascenseurs verticaux ; voies ferrees gardees
//    libres), releves en TRACER_AGENT=geo ;
//  - arrivee : entree ouest libre du fusionneur 2147397388 (1 193 ; -2 693 ; 14 m), premier relais de la sortie 1 du tampon
//    du q4, passe en fusionneur prioritaire (priorite a son arrivee actuelle, au sud) par fusionneur-prioritaire.js.
// node fer-appoint-e102.js trace | ligne [--dry]     etat : fer-appoint-e102-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'fer-appoint-e102-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }

const SORTIE_971 = PRE + 'Build_ConveyorBeltMk6_C_2145787589';           // convoyeur de la sortie 2 du tampon de x 971
const DEPART = { x: 96100, y: -268700, z: 800 };                          // repartiteur intelligent pose sur ce convoyeur
// relais du haut, a l'aplomb du repartiteur (utilisateur, 14/11/2026 : « sans le relais du bas ») : ascenseur direct de la
// sortie nord du repartiteur a l'entree nord de ce relais (connecteurs empiles du meme cote), sortie a l'est = depart du tronc
const HAUT = { x: DEPART.x, y: DEPART.y, z: 1400 };
// premier relais de la sortie 1 du tampon du q4 (2147397388), passe en fusionneur prioritaire : retrouve par sa position
const ARRIVEE_AT = { x: 119260, y: -269300, z: 1400 };
async function arrivee() {
  const r = await rpc('scan', 'FGBuildableConveyorAttachment', ARRIVEE_AT, 300, 4, {});
  const it = (r.items || []).find((x) => /Merger/.test(x.path));
  if (!it) throw new Error('fusionneur d\'arrivee introuvable vers ' + JSON.stringify(ARRIVEE_AT));
  return it.path;
}
const REC = { merger: 'Recipe_ConveyorAttachmentMerger_C', belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', smart: 'Recipe_ConveyorAttachmentSplitterSmart_C' };
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };

// --- pieces (memes regles que soufre-g-carburant.js) ----------------------------------------------------------------------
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
  return st.actors[key] || (DRY ? 'PLAN:' + key : null);
}
async function link(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to || String(from).startsWith('PLAN:') || String(to).startsWith('PLAN:')) { console.log(key.padEnd(30), 'a construire'); return null; }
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
async function port(actor, direction, d) {
  const v = CARD[d];
  const list = (await rpc('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function lien(key, from, fromDir, to, toDir, lift, fromName) {
  if (st.links[key]) return st.links[key];
  if (!from || !to || String(from).startsWith('PLAN:') || String(to).startsWith('PLAN:')) { console.log(key.padEnd(30), 'a construire'); return null; }
  const a = fromName || await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  return link(key, lift ? REC.lift : REC.belt, from, a, to, b, lift ? { snapTolerance: 400 } : undefined);
}
const card = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
// chemin de relais (chemin() de soufre-g-carburant.js) ; fromName : connecteur de depart impose
async function chemin(key, from, fromDir, pts, sortie, fromName) {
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
    const r = await build(key + ' ' + i, REC.merger, { x: p.x, y: p.y, z: p.z }, CAP[O[i]]);
    await lien(key + ' > ' + i, prev, pd, r, OPP[dIn], lift, i === 0 ? fromName : undefined);
    prev = r; pd = O[i];
  }
  return prev;
}

// gabarit des trains : cases a moins de 4 m d'une voie en plan, de 1 m sous elle a 7 m au-dessus (soufre-carburant.js)
async function gabaritTrains(M, B) {
  const T = require('./tracer');
  const obs = await T.obstacles({ x0: B.x0, y0: B.y0, x1: B.x1, y1: B.y1 }, new Set());
  let n = 0;
  for (const o of obs) {
    if (o.kind !== 'seg' || !/RailroadTrack/.test(o.what)) continue;
    const L = Math.hypot(o.b.x - o.a.x, o.b.y - o.a.y, o.b.z - o.a.z), steps = Math.max(1, Math.ceil(L / 200));
    for (let s = 0; s <= steps; s++) {
      const p = { x: o.a.x + (o.b.x - o.a.x) * s / steps, y: o.a.y + (o.b.y - o.a.y) * s / steps, z: o.a.z + (o.b.z - o.a.z) * s / steps };
      const i = Math.round((p.x - B.x0) / 400), j = Math.round((p.y - B.y0) / 400);
      for (let z = p.z - 100; z <= p.z + 700; z += 200) {
        const k = Math.round((z - B.z0) / 200);
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { M.reserve.add((i + di) + ',' + (j + dj) + ',' + k); n++; }
      }
    }
  }
  return n;
}

async function trace() {
  if (process.env.TRACER_AGENT !== 'geo') throw new Error('releve de terrain : lancer avec TRACER_AGENT=geo');
  const R = require('./routeur-air');
  const ARRIVEE = await arrivee();
  const a = (await rpc('connections', ARRIVEE)).find((c) => c.direction === 'input' && !c.connected && c.normal.x < -0.9);
  if (!a || a.connected) throw new Error('entree ouest du fusionneur d\'arrivee prise');
  const X = Math.round(a.location.x), Y = Math.round(a.location.y), Z = Math.round(a.location.z);
  // boite alignee sur l'entree d'arrivee (la case d'arrivee tombe sur la grille de 4 m et de 2 m)
  const box = { x0: X - 400 * Math.ceil((X - DEPART.x + 2400) / 400), y0: Y - 400 * 8, x1: X + 400, y1: Y + 400 * 3, z0: Z - 200 * 8, z1: Z + 200 * 20 };
  // le convoyeur coupe par le repartiteur de depart n'est pas un obstacle (noms courts, comme tracer.js)
  const M = await R.monde(box, new Set([short(SORTIE_971)]));
  const n = await gabaritTrains(M, box);
  const dep = Object.assign({}, HAUT, { cap: 0 });                         // sortie est du relais du haut
  const but = { x0: X - 2800, x1: X - 800, y0: Y, y1: Y, z: Z, sortie: 0, col: { x: X, y: Y, d: { x: 1, y: 0 } } };
  const r = R.route(M, dep, but);
  const pts = R.relais(M, r.path);
  st.trace = pts.map(({ x, y, z, lift }) => ({ x, y, z, lift }));
  save();
  let len = 0, prev = dep;
  for (const q of pts) { len += Math.hypot(q.x - prev.x, q.y - prev.y) + Math.abs(q.z - prev.z); prev = q; }
  console.log(pts.length + ' relais,', pts.filter((q) => q.lift).length, 'ascenseur(s),', Math.round(len / 100), 'm,', r.explores, 'cases ; gabarit des trains :', n, 'cases reservees');
  console.log(pts.map((q) => (q.lift ? '^' : '') + [q.x, q.y, q.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
}

async function ligne() {
  if (!st.trace) throw new Error('trace d\'abord');
  etiquettes('circuit:fer-appoint-e102', 'role:ligne');
  try {
    // repartiteur intelligent de coupe, pose sur le convoyeur de la sortie 2 du tampon de x 971 (le jeu le coupe en deux)
    let S = st.actors['coupe'];
    if (!S) {
      const vise = { x: DEPART.x, y: DEPART.y, z: DEPART.z + 300 };
      const pre = await rpc('buildAim', REC.smart, vise, DEPART, { onActor: SORTIE_971, dryRun: true });
      console.log('coupe (essai)'.padEnd(30), pre.blocking && pre.blocking.length ? 'BLOQUANT=' + JSON.stringify(pre.blocking) : 'valide');
      if (pre.blocking && pre.blocking.filter((b) => b !== SOFT).length) throw new Error('repartiteur de coupe refuse');
      if (!DRY) {
        const r = await rpc('buildAim', REC.smart, vise, DEPART, { onActor: SORTIE_971, ignore: [SOFT] });
        report('coupe', r);
        S = r.actor; st.actors['coupe'] = S; save();
      } else S = 'PLAN:coupe';
    }
    if (!DRY && S && !st.regles) {
      // centre (sortie 0, vers l'ouest) : tout ; trop-plein : sortie nord
      const cs = await rpc('connections', S);
      const nord = cs.find((c) => c.direction === 'output' && c.normal.y < -0.9);
      const idx = { Output1: 0, Output2: 1, Output3: 2 }[nord.name];
      console.log('regles', JSON.stringify(await rpc('smartRules', S, [{ item: 'any', output: 0 }, { item: 'overflow', output: idx }])));
      st.regles = true; st.sortieNord = nord.name; save();
    }
    // relais du haut a l'aplomb du repartiteur, ascenseur direct entre leurs connecteurs nord
    const H = await build('haut', REC.merger, HAUT, 0);
    if (!st.links['montee'] && !DRY && S && H) {
      const hin = await port(H, 'input', 'N');
      await link('montee', REC.lift, S, st.sortieNord, H, hin, { snapTolerance: 400 });
    } else if (DRY) console.log('montee'.padEnd(30), 'ascenseur de la sortie nord du repartiteur au relais du haut : pose reelle seulement');
    const last = await chemin('ligne', H, 'E', st.trace, 'E', 'Output1');
    if (DRY) { console.log('arrivee'.padEnd(30), 'entree ouest du fusionneur prioritaire de x 1 193 : pose reelle seulement'); return; }
    await lien('arrivee', last, 'E', await arrivee(), 'O');
  } finally { etiquettes(); }
}

(async () => {
  if (phase === 'trace') await trace();
  else if (phase === 'ligne') {
    // zone chargee le temps de la pose (le tronc est loin du joueur la plupart du temps)
    const src = await require('./tracer').loadArea({ x0: 94000, y0: -271000, x1: 121000, y1: -267500 });
    try { await ligne(); } finally { await call('streamingSourceRemove', src); }
  }
  else { console.error('usage : node fer-appoint-e102.js trace|ligne [--dry]'); process.exitCode = 2; }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
