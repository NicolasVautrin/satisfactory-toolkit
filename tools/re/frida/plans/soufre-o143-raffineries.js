// Soufre de N211 O143 vers les raffineries d'acide sulfurique (utilisateur, 13/11/2026 : « faudrait pas exploiter les 2
// sorties de ce tampon ? », « assure toi de l'approvisionnement des raffineries acide sulfurique ») : la sortie basse du
// tampon du quai q2 de N211 O143 (soufre seul ; o143-tampons.js) rejoint la ligne du soufre des 18 raffineries d'acide
// du nucleaire (tampon du quai q2 de N211 O119, presque vide le 13/11 vers 19 h : 141 a 374 pour ~1 030/min recus) au
// fusionneur 2143663581 (56,5 m, apres la montee de cette ligne, entree ouest libre). Le fusionneur alterne ses entrees :
// les raffineries recoivent le soufre d'O119 et, pour le reste, celui d'O143 (surplus ~400/min parti au broyeur avant).
// Trace par routeur-air.js (relais en l'air, convoyeurs a plat, ascenseurs verticaux), voies ferrees gardees libres sur
// 7 m (gabarit des trains, comme soufre-carburant.js). Releves en TRACER_AGENT=geo.
// node soufre-o143-raffineries.js trace|ligne|prioritaire [--dry]     etat : soufre-o143-raffineries-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const phase = argv[0];
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'soufre-o143-raffineries-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };

const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const TAMPON = PRE + 'Build_StorageContainerMk2_C_2147118168';     // tampon du quai q2 de N211 O143 (-1 457 ; -2 138 ; 3,5 m)
const ARRIVEE = PRE + 'Build_ConveyorAttachmentMerger_C_2143663581'; // ligne du soufre des raffineries (56,5 m)
const SORTIE = 'Output1';                                            // sortie basse du tampon (4,5 m), tournee au nord

const MRG = 'Recipe_ConveyorAttachmentMerger_C', BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }

// --- pieces (memes regles que soufre-carburant.js) ----------------------------------------------------------------------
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
  let r;
  try { r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {})); } catch (e) {
    // connecteurs face a face proches : la visee du depart glisse sur celui d'en face ; pose depuis l'autre bout
    if (!/accroche au depart/.test(e.message)) throw e;
    console.log(key.padEnd(30), 'accroche au depart glissee, pose depuis l\'arrivee');
    r = await rpc('belt', recipe, to, toName, { path: from, name: fromName }, Object.assign({ dryRun: DRY }, opts || {}));
  }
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
  if (!from || !to) { console.log(key.padEnd(30), 'a construire'); return null; }
  const a = fromName || await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  return link(key, lift ? LIFT : BELT, from, a, to, b, lift ? { snapTolerance: 400 } : undefined);
}
const card = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
// chemin de relais (chemin() de soufre-carburant.js) ; fromName : connecteur de depart impose (sortie basse du tampon)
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
    const r = await build(key + ' ' + i, MRG, { x: p.x, y: p.y, z: p.z }, CAP[O[i]]);
    await lien(key + ' > ' + i, prev, pd, r, OPP[dIn], lift, i === 0 ? fromName : undefined);
    prev = r; pd = O[i];
  }
  return prev;
}

// boite du trace, alignee sur l'entree d'arrivee (la case d'arrivee doit tomber sur la grille de 4 m et de 2 m)
async function geometrie() {
  const o = (await rpc('connections', TAMPON)).find((c) => c.name === SORTIE);
  const a = (await rpc('connections', ARRIVEE)).find((c) => c.direction === 'input' && !c.connected && c.normal.x < -0.7);
  if (!o || o.connected) throw new Error('sortie ' + SORTIE + ' du tampon deja prise');
  if (!a) throw new Error('entree ouest du fusionneur d\'arrivee deja prise');
  const X = Math.round(a.location.x), Y = Math.round(a.location.y), Z = Math.round(a.location.z);
  const box = { x0: X - 400 * Math.ceil((X - o.location.x + 2400) / 400), y0: Y - 400 * Math.ceil((Y - Math.min(Y, o.location.y) + 2400) / 400), x1: X + 400, y1: Math.round(Math.max(Y, o.location.y)) + 2400, z0: Z - 200 * Math.ceil((Z - Math.min(Z, o.location.z) + 1000) / 200), z1: Math.max(Z, o.location.z) + 3000 };
  return { o, a, X, Y, Z, box };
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
  const g = await geometrie();
  const M = await R.monde(g.box, new Set());
  const n = await gabaritTrains(M, g.box);
  const dep = { x: Math.round(g.o.location.x), y: Math.round(g.o.location.y), z: Math.round(g.o.location.z), cap: 3 }; // sortie nord du tampon
  const but = { x0: g.X - 2800, x1: g.X - 800, y0: g.Y, y1: g.Y, z: g.Z, sortie: 0, col: { x: g.X, y: g.Y, d: { x: 1, y: 0 } } };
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
  etiquettes('circuit:soufre-o143-raffineries', 'role:ligne');
  const last = await chemin('ligne', TAMPON, 'N', st.trace, 'E', SORTIE);
  await lien('arrivee', last, 'E', ARRIVEE, 'O');
  etiquettes();
}

// Fusionneur d'arrivee remplace par un fusionneur prioritaire, priorite a l'entree sud (soufre d'O119) (utilisateur,
// 13/11/2026 : « je voudrais remplacer ce merger par un priority merger en donnant la priorite au sud ») : les
// raffineries prennent d'abord le soufre d'O119, celui d'O143 seulement en complement. Raccords releves, fusionneur et
// ses trois convoyeurs demontes (jamais de raccord force sur un convoyeur deja pose), fusionneur prioritaire pose au meme
// endroit et au meme cap, convoyeurs refaits entre les memes connecteurs ; priorite 1 au sud, 0 ailleurs (la plus grande
// valeur passe en premier) ; moniteur remis sur l'arrivee d'O143.
async function prioritaire() {
  const own = (v) => String(v).slice(0, String(v).lastIndexOf('.')), nom = (v) => String(v).split('.').pop();
  if (!st.prio) {
    const p = await rpc('pose', ARRIVEE), cs = await rpc('connections', ARRIVEE);
    const sud = cs.find((c) => c.direction === 'input' && c.normal.y > 0.7), sortie = cs.find((c) => c.direction === 'output');
    const ouest = cs.find((c) => c.direction === 'input' && c.normal.x < -0.7);
    if (!sud || !sud.connected || !sortie || !sortie.connected || !ouest || !ouest.connected) throw new Error('raccords du fusionneur inattendus');
    const amont = async (beltConn) => { const b = own(beltConn); const a0 = (await rpc('connections', b)).find((c) => c.name === 'ConveyorAny0'); return { belt: b, de: a0.to }; };
    const aval = async (beltConn) => { const b = own(beltConn); const a1 = (await rpc('connections', b)).find((c) => c.name === 'ConveyorAny1'); return { belt: b, vers: a1.to }; };
    st.prio = { location: p.location, yaw: Math.round(p.rotation.yaw), sud: await amont(sud.to), ouest: await amont(ouest.to), sortie: await aval(sortie.to) };
    save();
  }
  const P = st.prio;
  console.log('sud <-', nom(P.sud.de), '| ouest <-', nom(P.ouest.de), '| sortie ->', nom(P.sortie.vers), '| cap', P.yaw);
  if (DRY) {
    const t = await rpc('build', 'Recipe_ConveyorAttachmentMergerPriority_C', P.location, P.yaw, { dryRun: true, ignore: ['FGCDInvalidFloor'] });
    console.log('fusionneur prioritaire (essai)', JSON.stringify(t.blocking || []), '(le fusionneur actuel est encore la)');
    return;
  }
  // demontage : moniteur de l'arrivee, convoyeurs, fusionneur
  st.demontes = st.demontes || {};
  const mons = ((await rpc('scan', 'FGBuildableConveyorMonitor', P.location, 6000, 20, {})).items || []);
  for (const m of mons) {
    const d = await rpc('dump', m.path, 1, 1, ['mConveyorBase']);
    if ([P.sud.belt, P.ouest.belt, P.sortie.belt].some((b) => String(d.mConveyorBase).endsWith(b.split('.').pop()))) { await rpc('dismantle', m.path, true); console.log('moniteur demonte', nom(m.path)); }
  }
  for (const a of [P.ouest.belt, P.sud.belt, P.sortie.belt, ARRIVEE]) {
    if (st.demontes[a]) continue;
    if (await rpc('pose', a).then(() => true).catch(() => false)) { await rpc('dismantle', a, true); console.log('demonte', nom(a)); }
    st.demontes[a] = true; save();
  }
  await sleep(1500);
  const reste = ((await rpc('scan', 'FGBuildableConveyorAttachment', P.location, 100, 5, {})).items || []).filter((it) => !/Priority/.test(it.path));
  for (const it of reste) { console.log('ENCORE LA', nom(it.path), '-> demonte'); await rpc('dismantle', it.path, true); }
  // fusionneur prioritaire au meme endroit, convoyeurs refaits
  etiquettes('circuit:soufre-o143-raffineries', 'circuit:sulfurique', 'role:relais-prioritaire');
  if (!st.actors.prioritaire) {
    let r = await rpc('build', 'Recipe_ConveyorAttachmentMergerPriority_C', P.location, P.yaw, { ignore: ['FGCDInvalidFloor'] });
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) r = await rpc('build', 'Recipe_ConveyorAttachmentMergerPriority_C', P.location, P.yaw, { ignore: ['FGCDInvalidFloor', SOFT] });
    report('fusionneur prioritaire', r);
    st.actors.prioritaire = r.actor; save();
  }
  const PM = st.actors.prioritaire;
  etiquettes('circuit:sulfurique', 'role:convoyeur');
  await link('prio sud', BELT, own(P.sud.de), nom(P.sud.de), PM, await port(PM, 'input', 'S'));
  await link('prio sortie', BELT, PM, await port(PM, 'output', 'N'), own(P.sortie.vers), nom(P.sortie.vers));
  etiquettes('circuit:soufre-o143-raffineries', 'role:ligne');
  const bw = await link('prio ouest', BELT, own(P.ouest.de), nom(P.ouest.de), PM, await port(PM, 'input', 'O'));
  etiquettes();
  // priorites : sud 1, le reste 0
  const ins = (await rpc('connections', PM)).filter((c) => c.direction === 'input');
  const prios = Object.fromEntries(ins.map((c) => [c.name, c.normal.y > 0.7 ? 1 : 0]));
  console.log('priorites', JSON.stringify((await rpc('mergerPriorities', PM, prios)).priorities), '(sud :', ins.find((c) => c.normal.y > 0.7).name + ')');
  // moniteur sur l'arrivee d'O143
  const cs = await rpc('connections', bw), a0 = cs.find((c) => c.name === 'ConveyorAny0').location, a1 = cs.find((c) => c.name === 'ConveyorAny1').location;
  const m = { x: Math.round((a0.x + a1.x) / 2), y: Math.round((a0.y + a1.y) / 2), z: Math.round((a0.z + a1.z) / 2) };
  etiquettes('circuit:soufre-o143-raffineries', 'role:moniteur', 'objet:Sulfur', 'position:arrivee-raffineries');
  const r = await rpc('buildAim', 'Recipe_ConveyorMonitor_C', { x: m.x, y: m.y, z: m.z + 800 }, m, { onActor: bw });
  etiquettes();
  console.log('moniteur', r.built ? short(r.actor) : 'NON pose');
}

(async () => {
  if (phase === 'trace') await trace();
  else if (phase === 'ligne') await ligne();
  else if (phase === 'prioritaire') await prioritaire();
  else { console.error('usage : node soufre-o143-raffineries.js trace|ligne|prioritaire [--dry]'); process.exitCode = 2; }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
