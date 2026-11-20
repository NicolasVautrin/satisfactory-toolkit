// Petrole du module 1 de carburant (utilisateur, 31/10/2026 : « il faut comprendre pourquoi le module rocket fuel n'est
// pas a 100% », « pourquoi t'as ete chercher du petrole au sud alors qu'il y'en a a l'ouest ? ») : le module 1 n'a qu'une
// pompe (gisement pur 2146495837) au bout d'un tuyau Mk2 sature (600 m3/min) ; en bout de collecteur, les raffineries de
// residu H13-H15 manquent de petrole, puis les melangeurs de carburant dilue et nitro. Le reseau du module 2 a sa pompe
// pure (2140648995, ouest) a ~28 % : ~430 m3/min inemployes. Liaison : entree sud libre du bout ouest du collecteur du
// module 2 (« petrole 55200 », (552 ; -2 946 ; 5 m)) -> entree ouest libre du bout ouest du collecteur du module 1
// (« petrole 55200 », (552 ; -2 784 ; 5 m), devant H15). Chemin par le routeur 3D (routeur-air.js, jonctions a plat en
// relais) ; un tuyau n'a pas de limite de pente : chaque ascenseur du routeur devient un tuyau en pente.
// Jonctions a plat (cap 0) : Connection0 ouest, 1 est, 2 sud, 3 nord.
// node petrole-carburant.js trace | pose [--dry]    etat : petrole-carburant-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const phase = argv[0];
const DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'petrole-carburant-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
etiquettes('circuit:petrole-carburant', 'role:liaison-petrole');

const JUNCTION = 'Recipe_PipelineJunction_Cross_C', PIPE = 'Recipe_PipelineMK2_C';
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const PORT = { E: 'Connection1', O: 'Connection0', S: 'Connection2', N: 'Connection3' };
const OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
// boite du routeur : le bout du collecteur du module 2 sur la grille (x 55 200, y -294 600, z 500)
const BOITE = { x0: 50000, y0: -298200, x1: 58000, y1: -276400, z0: -1100, z1: 3900 };
const card = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }
const bout = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, 'carburant-fusee-m' + n + '-state.json'), 'utf8')).actors['petrole 55200'];

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  console.log(key.padEnd(28), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, at) {
  if (st.actors[key]) return st.actors[key];
  const r = await rpc('build', JUNCTION, at, 0, Object.assign({ dryRun: DRY }, AIR));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function link(key, a, an, b, bn) {
  if (st.links[key]) return st.links[key];
  if (!a || !b) { console.log(key.padEnd(28), 'a construire'); return null; }
  let r = await rpc('belt', PIPE, a, an, { path: b, name: bn }, { dryRun: DRY });
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const t = await rpc('belt', PIPE, a, an, { path: b, name: bn }, { dryRun: true, ignore: [SOFT] });
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(28), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('belt', PIPE, a, an, { path: b, name: bn }, { ignore: [SOFT] }); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}

async function trace() {
  const B2 = bout(2), B1 = bout(1);
  const sud = (await rpc('connections', B2)).find((c) => c.name === 'Connection2');
  const ouest = (await rpc('connections', B1)).find((c) => c.name === 'Connection0');
  if (sud.connected || ouest.connected) throw new Error('entree deja prise : sud du module 2 ' + sud.connected + ', ouest du module 1 ' + ouest.connected);
  const p2 = ((p) => (p[0] || p).location)(await rpc('pose', B2));
  const R = require('./routeur-air');
  const M = await R.monde(BOITE, new Set());
  const dep = { x: Math.round(p2.x), y: Math.round(p2.y), z: Math.round(p2.z), cap: 1 }; // sortie sud du bout du module 2
  const XQ = Math.round(ouest.location.x), YQ = BOITE.y0 + Math.round((ouest.location.y - BOITE.y0) / 400) * 400;
  const but = { x0: XQ - 2800, x1: XQ - 800, y0: YQ, y1: YQ, z: 500, sortie: 0, col: { x: XQ, y: YQ, d: { x: 1, y: 0 } } };
  const r = R.route(M, dep, but);
  const pts = R.relais(M, r.path);
  // ascenseur -> tuyau en pente : on saute le relais d'ou part l'ascenseur
  const q = pts.filter((p, i) => !(pts[i + 1] && pts[i + 1].x === p.x && pts[i + 1].y === p.y && pts[i + 1].z !== p.z));
  st.depart = B2; st.arrivee = B1; st.trace = q.map(({ x, y, z }) => ({ x, y, z })); st.p2 = { x: dep.x, y: dep.y, z: dep.z }; save();
  console.log(q.length, 'jonctions (', pts.filter((p) => p.lift).length, 'ascenseur(s) du routeur en pente ),', r.explores, 'cases');
  console.log(q.map((p) => [p.x, p.y, p.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
}

async function pose() {
  if (!st.trace) throw new Error('trace d\'abord');
  let prev = st.depart, prevPt = st.p2;
  for (const [i, p] of st.trace.entries()) {
    const d = card(prevPt, p);
    const Q = await build('L' + i, { x: p.x, y: p.y, z: p.z });
    await link((i ? 'L' + (i - 1) : 'module 2') + ' > L' + i, prev, i ? PORT[d] : PORT.S, Q, PORT[OPP[d]]);
    prev = Q; prevPt = p;
  }
  await link('L' + (st.trace.length - 1) + ' > module 1', prev, PORT.E, st.arrivee, 'Connection0');
}

// Tuyau de la pompe pure de l'ouest (2140648995) vers le module 2, par le couloir au sud de la voie basse (utilisateur,
// 31/10/2026 : « le pipe que je pointe va faire chier, il faut qu'il emprunte un couloir le long de la voie », « et au
// sud de la voie ») : l'ancien trace montait le long de x 122 a travers la voie basse et la mer au nord (zone des
// extensions futures) jusqu'a y -2 946. Nouveau : sortie est libre de la jonction (122 ; -2 464 ; -9 m) -> est dans le
// couloir sud de la voie jusqu'a x 530 -> nord le long de x 530 (sous la voie, bord ouest des modules de carburant)
// -> entree sud libre de la jonction (530 ; -2 946 ; 5 m) avant le collecteur du module 2 ; pompe Mk1 avant la
// remontee finale (comme l'ancien trace, pompe 2140640802). Deux troncons routes chacun dans une boite etroite (le
// routeur ne coupe pas par la mer). Puis demontage de l'ancien troncon, de la sortie nord de la jonction de depart a
// l'entree ouest de la jonction d'arrivee.
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const O_DEP = PRE + 'Build_PipelineJunction_Cross_C_2140645243', O_ARR = PRE + 'Build_PipelineJunction_Cross_C_2140644855';
async function oTrace() {
  const R = require('./routeur-air');
  const dep = ((p) => (p[0] || p).location)(await rpc('pose', O_DEP));
  const arr = (await rpc('connections', O_ARR)).find((c) => c.name === 'Connection2');
  if (arr.connected) throw new Error('entree sud de la jonction d\'arrivee deja prise');
  const XA = Math.round(arr.location.x), YA = Math.round(arr.location.y), ZD = Math.round(dep.z), YD = Math.round(dep.y);
  // troncon 1 : est, couloir sud de la voie (y de la jonction de depart a 26 m pres), a plat
  const b1 = { x0: XA - 400 * 104, y0: YD - 400 * 6, x1: XA + 1600, y1: YD + 400 * 6, z0: ZD - 400, z1: ZD + 400 };
  const M1 = await R.monde(b1, new Set());
  const r1 = R.route(M1, { x: Math.round(dep.x), y: YD, z: ZD, cap: 0 }, { x0: XA, x1: XA, y0: YD, y1: YD, z: ZD, sortie: 3, col: { x: XA, y: YD - 1200, d: { x: 0, y: -1 } } });
  const p1 = R.relais(M1, r1.path);
  // troncon 2 : nord le long de x 530, jusqu'a 8-28 m au sud de l'entree d'arrivee
  const fin1 = p1[p1.length - 1];
  const b2 = { x0: XA - 400 * 6, y0: YA - 1200, x1: XA + 400 * 6, y1: fin1.y + 400, z0: ZD - 400, z1: ZD + 2400 };
  const M2 = await R.monde(b2, new Set());
  const r2 = R.route(M2, { x: fin1.x, y: fin1.y, z: fin1.z, cap: 3 }, { x0: XA, x1: XA, y0: YA + 800, y1: YA + 2800, z: ZD, sortie: 3, col: { x: XA, y: YA, d: { x: 0, y: -1 } } });
  const p2 = R.relais(M2, r2.path);
  // verticales du routeur GARDEES (une pente a la place couperait ce qu'il a contourne : la voie basse, 31/10/2026)
  const all = p1.concat(p2);
  st.ouest = { trace: all.map(({ x, y, z }) => ({ x, y, z })), dep: { x: Math.round(dep.x), y: YD, z: ZD } }; save();
  console.log(all.length, 'jonctions,', all.filter((p, i) => i && all[i - 1].x === p.x && all[i - 1].y === p.y).length, 'verticale(s) ; cases', r1.explores, '+', r2.explores);
  console.log(all.map((p, i) => (i && all[i - 1].x === p.x && all[i - 1].y === p.y ? '^' : '') + [p.x, p.y, p.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
}
// jonctions : a plat (cap 0 : 0 ouest, 1 est, 2 sud, 3 nord) ; debout dans l'axe nord-sud (cap -90, roulis -90 : 0 sud,
// 1 nord, 2 haut, 3 bas) ou est-ouest (cap 0, roulis -90 : 0 ouest, 1 est, 2 haut, 3 bas), aux deux bouts d'une verticale
const PORTS = {
  plat: { O: 'Connection0', E: 'Connection1', S: 'Connection2', N: 'Connection3' },
  NS: { S: 'Connection0', N: 'Connection1', H: 'Connection2', B: 'Connection3' },
  EO: { O: 'Connection0', E: 'Connection1', H: 'Connection2', B: 'Connection3' },
};
async function oPose() {
  if (!st.ouest) throw new Error('ouest-trace d\'abord');
  const pts = st.ouest.trace, all = [st.ouest.dep].concat(pts);
  const vert = (i) => i > 0 && i < all.length && all[i - 1].x === all[i].x && all[i - 1].y === all[i].y; // all[i-1] -> all[i] vertical
  // sorte de chaque jonction (indices de all, 0 = depart existant)
  const sorte = all.map((p, i) => {
    if (i === 0 || !(vert(i) || vert(i + 1))) return 'plat';
    const a = vert(i) ? i - 1 : i, b = vert(i) ? i : i + 1; // la verticale a -> b
    const avant = a > 0 ? card(all[a - 1], all[a]) : 'E', apres = b + 1 < all.length ? card(all[b], all[b + 1]) : 'N';
    const axe = (d) => (d === 'N' || d === 'S' ? 'NS' : 'EO');
    if (axe(avant) !== axe(apres)) throw new Error('verticale ' + a + '-' + b + ' entre deux axes (' + avant + ' / ' + apres + ') : jonction debout impossible');
    return axe(avant);
  });
  let prev = O_DEP;
  for (let i = 1; i < all.length; i++) {
    const p = all[i], k = sorte[i];
    const Q = st.actors['O' + (i - 1)] || await (async () => {
      if (k === 'plat') return build('O' + (i - 1), { x: p.x, y: p.y, z: p.z });
      const key = 'O' + (i - 1);
      const r = await rpc('build', JUNCTION, { x: p.x, y: p.y, z: p.z }, k === 'NS' ? -90 : 0, Object.assign({ dryRun: DRY, roll: -90 }, AIR));
      report(key, r);
      if (r.built) { st.actors[key] = r.actor; save(); }
      return st.actors[key];
    })();
    let a, b;
    if (vert(i)) { const up = p.z > all[i - 1].z; a = PORTS[sorte[i - 1]][up ? 'H' : 'B']; b = PORTS[k][up ? 'B' : 'H']; }
    else { const d = card(all[i - 1], p); a = PORTS[sorte[i - 1]][d]; b = PORTS[k][OPP[d]]; }
    await link((i > 1 ? 'O' + (i - 2) : 'depart ouest') + ' > O' + (i - 1), prev, a, Q, b);
    prev = Q;
  }
  const last = await link('O' + (pts.length - 1) + ' > module 2', prev, PORTS[sorte[all.length - 1]].N, O_ARR, 'Connection2');
  // pompe Mk1 sur le dernier tuyau (remontee vers 5 m), au premier point accepte
  if (last && !st.actors['pompe ouest'] && !DRY) {
    const pose = await rpc('pose', last);
    const pts = (await rpc('dump', last, 3, 30, ['mSplineData'])).mSplineData;
    const yaw = (pose[0] || pose).rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = (pose[0] || pose).location;
    for (const t of [0.3, 0.2, 0.4, 0.15, 0.5]) {
      const i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), a = pts[i].Location, b = pts[i + 1].Location;
      const L = { x: (a.X + b.X) / 2, y: (a.Y + b.Y) / 2, z: (a.Z + b.Z) / 2 }, w = { x: o.x + L.x * c - L.y * s, y: o.y + L.x * s + L.y * c, z: o.z + L.z };
      const r = await rpc('buildAim', 'Recipe_PipelinePump_C', { x: w.x + 300, y: w.y, z: w.z + 300 }, w, { onActor: last });
      if (r.built) { st.actors['pompe ouest'] = r.actor; save(); console.log('pompe ouest'.padEnd(28), 'construit', short(r.actor)); break; }
    }
    if (!st.actors['pompe ouest']) console.log('pompe ouest'.padEnd(28), 'NON posee : a poser a la main');
  }
}
// ancien troncon : de la sortie nord de la jonction de depart jusqu'a l'entree ouest de la jonction d'arrivee
async function oDemonte() {
  const own = async (comp) => { try { const d = await rpc('dump', comp, 1, 3, ['mConnectedComponent']); const s = String(d.mConnectedComponent || ''); return s ? s.slice(0, s.lastIndexOf('.')) : null; } catch (e) { return null; } };
  const pieces = [];
  let prev = O_DEP, cur = await own(O_DEP + '.Connection3');
  while (cur && cur !== O_ARR && pieces.length < 200) {
    pieces.push(cur);
    const cs = (await rpc('connections', cur)).filter((c) => c.connected);
    let next = null;
    for (const c of cs) { const o = await own(cur + '.' + c.name); if (o && o !== prev && !pieces.includes(o)) { next = o; break; } }
    prev = cur; cur = next;
  }
  if (cur !== O_ARR) throw new Error('ancien troncon : arrivee non atteinte (' + pieces.length + ' pieces, arret sur ' + (cur ? short(cur) : 'rien') + ')');
  console.log(pieces.length, 'pieces de l\'ancien troncon :', pieces.filter((p) => /Junction/.test(p)).length, 'jonctions,', pieces.filter((p) => /PipelineMK2|Pipeline_C/.test(p)).length, 'tuyaux,', pieces.filter((p) => /PipelinePump/.test(p)).length, 'pompe(s)');
  if (DRY) return;
  for (const p of pieces) { try { await rpc('dismantle', p, true); } catch (e) { console.log('ECHEC', short(p), e.message); } }
  console.log('ancien troncon demonte');
}

(async () => {
  // REMPLACE (31/10/2026) : le petrole des modules passe par l'amenee et le couloir est (couloir-est.js) ; la liaison
  // provisoire des bouts ouest et le tuyau de l'ouest qu'elle completait sont demontes
  throw new Error('remplace par couloir-est.js (amenee du petrole et couloir est du carburant)');
  if (phase === 'trace') await trace();
  else if (phase === 'pose') await pose();
  else if (phase === 'ouest-trace') await oTrace();
  else if (phase === 'ouest-pose') await oPose();
  else if (phase === 'ouest-demonte') await oDemonte();
  else throw new Error('phase : trace | pose | ouest-trace | ouest-pose | ouest-demonte');
})().catch((e) => { console.error('ECHEC :', e.message); process.exit(1); });
