// Complexe d'acide nitrique de l'ouest (utilisateur, 29/10/2026 : « on fait comme a l'est, on transforme l'azote sur place
// et c'est l'acide nitrique qu'on envoie aux modules », « go a 250% ») : sur la baie a l'est du puits d'azote « N for
// nuke » (pressuriseur 2147363664, 6 satellites purs a 250 %), au sud de la ligne de la voie basse, dans le coin du tuyau
// d'azote du carburant (y -186 450 puis x -233 500). Recettes de l'optimiseur, lues en jeu (comme le complexe de l'est) :
//  - 4 melangeurs d'acide nitrique (120 azote + 30 eau + 10 toles -> 30 acide a 100 %) : 1 200 m3 d'azote des 4
//    satellites libres (pur : 120 m3/min a 100 %, 300 a 250 %) ; rangee a -17 m (ras de l'eau),
//    x -242 000 .. -236 000, y -196 000, cap 0 (entrees au nord, sorties au sud) ; d'abord a 250 % (300 m3/min), a 100 %
//    depuis l'agrandissement du 01/11/2026 (« les melangeurs c'est pas 250%, c'est 100% ») : 14 melangeurs, 1 650 m3
//    d'azote, ~412 m3/min d'acide = rangee existante (4) + rangee nord (6, phase nord) + groupe est (4, phases estAzote,
//    est, estRaffinerie, estToles) ; chaque ligne d'azote Mk2 (F + E, B + D) sert 5 melangeurs, a 600 m3/min (plein) ;
//  - cellule d'eau et de raffinage (montage des cellules des centrales) : raffinerie de lingots de fer pur a 250 % a 0 m
//    (87,5 minerais + 50 m3 d'eau -> 162,5 lingots), 4 extracteurs en 2 x 2 dessous (480 m3 pour 350), jonctions sur l'axe ;
//  - toles : 2 constructeurs a 250 % (100 toles/min) en pile, d'abord au-dessus de la cellule (+64 m, phase toles), depuis
//    le 01/11/2026 au niveau de la raffinerie, a 0 et 7 m, 15 m a l'est (phase tolesBas).
// Lignes devant les melangeurs, comme les rangees des modules nucleaires (sans croisement) : eau a -13 m (14 m devant les
// faces, PipeInputFactory1), azote a -14,5 m (16,5 m devant, PipeInputFactory), toles a -12 m (11 m devant, Input1) ;
// acide a la sortie, 7,6 m derriere, ligne vers l'est.
// usage : node nitrique-ouest.js <phase>[,<phase>...] [--dry]   phases : machines | eau | azote | azoteBis | acide | courant | toles | export | minerai | nord | estAzote | est | estRaffinerie | estToles | verifie
// (estToles apres la pile : node pile.js tout --config nitrique-est-toles-config-state.json)
// Etat : nitrique-ouest-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const SOFT = 'FGCDEncroachingSoftClearance';
const WATER = PREFIX + 'FGWaterVolume105';
const REC = {
  blender: 'Recipe_Blender_C', refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C', junction: 'Recipe_PipelineJunction_Cross_C',
  pipe: 'Recipe_PipelineMK2_C', pump2: 'Recipe_PipelinePumpMk2_C', pole: 'Recipe_PowerPoleMk3_C',
};
const RECETTES = { mel: ['Recipe_NitricAcid_C', 2.5], raf: ['Recipe_Alternate_PureIronIngot_C', 2.5] };
// cellule d'eau et de raffinage (axe x XR) ; rangee des melangeurs
const XR = -246500, YR = -194500;
const YB = -196000, XB = [0, 1, 2, 3].map((k) => -242000 + 2000 * k);
const XE = [0, 1, 2, 3].map((k) => -230000 + 2000 * k);   // groupe est, a l'est du couloir x -233 500
const XRE = -219500, YRE = -192000;                        // cellule de l'est (raffinerie, pile de toles au-dessus)
const ZJ = -1490; // jonctions basses, a la hauteur des sorties des extracteurs (relue en jeu)
const Z = { eau: -1300, azote: -1450 };
const Y = { eau: YB - 1400, azote: YB - 1650, acide: YB + 1500 };
// azote : sorties des 4 satellites libres (lues en jeu, vers l'est ; B vers le nord-est), colonne de jonctions a x XN, -5 m
// au-dessus du sol (-18 a -8 m), puis coin et ligne le long de Y.azote
const SAT = { B: 'Build_FrackingExtractor_C_2147056867', D: 'Build_FrackingExtractor_C_2147356668', F: 'Build_FrackingExtractor_C_2147356405', E: 'Build_FrackingExtractor_C_2147356132' };
const XN = -250800, ZN = -500;
// jonction de chaque satellite sur la colonne (B 10 m au nord de sa sortie : a sa hauteur, le pressuriseur gene en
// degagement souple ; F au nord de E : son tuyau passe 10 m au nord de E)
const YSAT = { B: -188200, D: -189214, F: -190600, E: -191566 };

const FILE = path.join(__dirname, 'nitrique-ouest-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const A = (k) => st.actors[k];
function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  console.log(key.padEnd(34), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function extracteur(key, x, y, yaw) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('buildAim', REC.extractor, { x, y, z: 1000 }, { x, y, z: -1815 }, { dryRun: DRY, onActor: WATER, scrollRotation: yaw });
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function link(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(34), 'a construire'); return null; }
  let r = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {}));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || {}, { ignore: [SOFT] });
    const t = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(34), 'degagement souple seul en cause, accepte'); r = DRY ? t : await call('belt', recipe, from, fromName, { path: to, name: toName }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
// pompe Mk2 sur la partie verticale d'un tuyau, au premier point accepte entre zmin et zmax (module-nuke1.js)
async function pompe(key, pipe, zmin, zmax) {
  if (st.actors[key]) return;
  if (!pipe) { console.log(key.padEnd(34), 'a construire'); return; }
  const pose = await call('pose', pipe);
  const pts = (await call('dump', pipe, 3, 30, ['mSplineData'])).mSplineData;
  const yaw = pose.rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = pose.location;
  const w = pts.map((p) => ({ x: o.x + p.Location.X * c - p.Location.Y * s, y: o.y + p.Location.X * s + p.Location.Y * c, z: o.z + p.Location.Z }));
  const cand = [];
  for (let i = 0; i < w.length - 1; i++) for (let t = 0.05; t < 1; t += 0.05) cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t });
  for (const p of cand.filter((q) => q.z >= zmin && q.z <= zmax)) {
    const aim = [{ x: p.x, y: p.y + 300, z: p.z + 300 }, p];
    const t = await call('buildAim', REC.pump2, aim[0], aim[1], { dryRun: true, onActor: pipe });
    if (t.blocking && t.blocking.length) continue;
    const r = DRY ? t : await call('buildAim', REC.pump2, aim[0], aim[1], { onActor: pipe });
    console.log(key.padEnd(34), 'a', (p.z / 100).toFixed(1), 'm');
    report(key, r);
    if (r.built) { st.actors[key] = r.actor; save(); }
    return;
  }
  throw new Error(key + ' : aucun point accepte entre ' + zmin / 100 + ' et ' + zmax / 100 + ' m');
}
async function regle(key, recipe, clock) {
  const a = st.actors[key];
  if (!a || DRY || st.links['recette ' + key]) return;
  const r = await call('setRecipe', a, recipe);
  if (clock > 1) await call('addShards', a, Math.ceil((clock - 1) / 0.5));   // un eclat par tranche de 50 % au-dela de 100
  const m = await call('setClock', a, clock);
  st.links['recette ' + key] = r.recipe || true; save();
  console.log(('recette ' + key).padEnd(34), r.recipe, Math.round(m.pendingPotential * 1000) / 10 + ' %');
}
// courant d'une piece : cable vers un poteau donne, sinon vers le poteau alimente le plus proche qui a une place (100 m)
async function cable(key, piece, pole) {
  if (DRY || !piece || st.wires[key]) return;
  let poles = pole ? [{ path: pole }] : null;
  if (!poles) {
    // poteaux du reseau principal (celui du pressuriseur), hors poteaux du complexe
    const at = (await call('pose', piece)).location, own = new Set(Object.values(st.actors).map(short));
    const main = (await call('power', PREFIX + 'Build_FrackingSmasher_C_2147363664')).circuitId;
    poles = [];
    for (const it of (await call('scan', 'FGBuildablePowerPole', at, 10000, 30, {})).items.sort((a, b) => a.distance - b.distance)) {
      if (own.has(short(it.path))) continue;
      if ((await call('power', it.path)).circuitId === main) poles.push(it);
    }
  }
  for (const it of poles) {
    const pw = await call('power', it.path);
    // poteau neuf : 0 cable (et non pas « sans place »)
    if (pw.maxWires == null || pw.wires >= pw.maxWires) { if (pole) throw new Error(key + ' : poteau ' + short(pole) + ' plein'); continue; }
    const w = await call('wire', it.path, piece, {});
    if (w.built) { st.wires[key] = w.actor || true; save(); console.log(('cable ' + key).padEnd(34), short(it.path)); return; }
  }
  throw new Error(key + ' : aucun poteau libre');
}

// --- Convoyeurs (montage de module-nuke1.js) : relais en l'air, ascenseurs VERTICAUX entre connecteurs empiles
const K = require('./knowledge');
const SPL = 'Recipe_ConveyorAttachmentSplitter_C', MRG = 'Recipe_ConveyorAttachmentMerger_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const DIR = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };
const sens = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
let BEST = null;
async function port(actor, direction, d) {
  const v = DIR[d];
  if (!v) return d;
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function lien(key, from, fromDir, to, toDir, lift) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(34), 'a construire'); return null; }
  if (!BEST) BEST = (await K.belts()).slice(-1)[0];
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  return link(key, lift ? BEST.lift : BEST.belt, from, a, to, b, lift ? { snapTolerance: 400 } : undefined);
}
// trajet de relais : meme x et y que le point precedent = ascenseur vertical (cote L : pts[i].cote) ; sinon convoyeur
// droit, relais intermediaires tous les 46 m au plus ; dir0 : sens de la marche en sortie de la source
async function trajet(key, from, fromDir, pts, to, toDir, dir0) {
  const vert = (i) => i > 0 && pts[i - 1].x === pts[i].x && pts[i - 1].y === pts[i].y && pts[i - 1].z !== pts[i].z;
  const A0 = [], O = [], L = [];
  for (let i = 0; i < pts.length; i++) {
    A0[i] = i === 0 ? dir0 || fromDir : vert(i) ? null : sens(pts[i - 1], pts[i]);
    O[i] = i < pts.length - 1 ? sens(pts[i], pts[i + 1]) : OPP[toDir];
  }
  for (let i = 1; i < pts.length; i++) {
    if (!vert(i)) continue;
    if (vert(i - 1)) throw new Error(key + ' : deux ascenseurs verticaux de suite (' + i + ')');
    L[i] = pts[i].cote || [A0[i - 1], ...PERP[A0[i - 1]]].find((d) => d !== OPP[A0[i - 1]] && d !== O[i]);
    if (L[i] === OPP[A0[i - 1]] || L[i] === O[i]) throw new Error(key + ' : cote ' + L[i] + ' impossible a l\'ascenseur ' + i);
    O[i - 1] = L[i];
  }
  let prev = from, pd = fromDir;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], out = O[i], dIn = vert(i) ? OPP[L[i]] : A0[i], lift = vert(i);
    if (i > 0 && !lift) {
      const a = pts[i - 1], n = Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 4600) - 1, d = sens(a, p);
      for (let j = 1; j <= n; j++) {
        const r = await build(key + ' ' + i + '.' + j, MRG, { x: Math.round(a.x + (p.x - a.x) * j / (n + 1)), y: Math.round(a.y + (p.y - a.y) * j / (n + 1)), z: p.z }, CAP[d], AIR);
        await lien(key + ' > ' + i + '.' + j, prev, pd, r, OPP[d]);
        prev = r; pd = d;
      }
    }
    const r = await build(key + ' ' + i, MRG, { x: p.x, y: p.y, z: p.z }, CAP[out], AIR);
    await lien(key + ' > ' + i, prev, pd, r, OPP[dIn], lift);
    prev = r; pd = out;
  }
  await lien(key + ' > fin', prev, pd, to, toDir);
}
const PILE = path.join(__dirname, 'nitrique-ouest-toles-pile-state.json');

const PHASES = {
  // toles : pile de 2 constructeurs a 250 % (pile.js, config nitrique-ouest-toles-config-state.json, au-dessus de la
  // cellule, entree au nord a +67 m, collecteur au sud a +65 m) ; lingots : sortie nord de la raffinerie -> relais 6 m au
  // nord -> 49 m (ascenseur) -> ouest, nord -> 67 m (ascenseur) -> entree de la pile par l'ouest ; toles : sortie est du
  // collecteur -> est, nord -> descente en deux ascenseurs (25 m, puis 8 m a l'est, -12 m) -> ligne des toles 11 m devant
  // les melangeurs : repartiteur devant chaque Input1 (le dernier : fusionneur), ascenseur de 4 m (montage de la silice
  // des modules nucleaires).
  async toles() {
    const pile = JSON.parse(fs.readFileSync(PILE, 'utf8')), head = pile.parts['arrivee 0 pile 0'], col = pile.parts['collecteur pile 0'];
    const ro = (await call('connections', A('raffinerie'))).find((c) => c.name === 'Output1').location;
    const hi = (await call('connections', head)).find((c) => c.name === 'Input1').location;
    const xo = Math.round(ro.x), zh = Math.round(hi.z), yh = Math.round(hi.y);
    await trajet('lingots', A('raffinerie'), 'Output1', [
      { x: xo, y: YR - 1500, z: 100 }, { x: xo, y: YR - 1500, z: 4800 }, { x: XR - 900, y: YR - 1500, z: 4800 },
      { x: XR - 900, y: yh, z: 4800 }, { x: XR - 900, y: yh, z: zh },
    ], head, 'O', 'N');
    const YT = YB - 1100, ZT = -1200, P = [];
    for (const [k, x] of XB.entries()) P.push(await build('toles ' + k, k < 3 ? SPL : MRG, { x: x + 600, y: YT, z: ZT }, k < 3 ? 0 : 90, AIR));
    const zc = Math.round((await call('connections', col)).find((c) => c.name === 'Output1').location.z);
    await trajet('toles ligne', col, 'Output1', [
      { x: -244000, y: YR + 1500, z: zc }, { x: -244000, y: YT, z: zc }, { x: -244000, y: YT, z: 2500 },
      { x: -243200, y: YT, z: 2500 }, { x: -243200, y: YT, z: ZT, cote: 'S' },
    ], P[0], 'O', 'E');
    for (let k = 1; k < 4; k++) await lien('toles ' + (k - 1) + ' > ' + k, P[k - 1], 'E', P[k], 'O');
    for (const k of XB.keys()) await lien('toles ' + k + ' > melangeur', P[k], 'S', A('melangeur ' + k), 'Input1', true);
  },
  // machines, recettes a 250 % (3 eclats)
  async machines() {
    await extracteur('e arriere O', XR - 900, YR - 1000, 90);
    await extracteur('e arriere E', XR + 900, YR - 1000, -90);
    await extracteur('e avant O', XR - 900, YR + 1000, 90);
    await extracteur('e avant E', XR + 900, YR + 1000, -90);
    await build('raffinerie', REC.refinery, { x: XR, y: YR, z: 0 }, 0);
    for (const [k, x] of XB.entries()) await build('melangeur ' + k, REC.blender, { x, y: YB, z: -1700 }, 0);
    await regle('raffinerie', ...RECETTES.raf);
    for (const k of XB.keys()) await regle('melangeur ' + k, ...RECETTES.mel);
  },
  // eau : extracteurs -> jonctions sur l'axe (arriere au nord, avant au sud) ; avant -> jonction debout 6 m devant la
  // raffinerie -> montee verticale (pompe) -> son entree d'eau ; arriere -> coin -> ligne d'eau des melangeurs vers l'est
  async eau() {
    const ea = A('e arriere O');
    const zj = ea && !DRY ? Math.round((await call('connections', ea))[0].location.z) : ZJ;
    const JA = await build('j arriere', REC.junction, { x: XR, y: YR - 1000, z: zj }, 0);
    const JV = await build('j avant', REC.junction, { x: XR, y: YR + 1000, z: zj }, 0);
    // jonction debout (cap -90, roulis -90) : Connection0 sud, 1 nord, 2 haut
    // dans l'axe : a 2 m de cote, le tuyau de 5 m depuis la jonction avant fait un S trop serre (FGCDPipeInvalidShape)
    const JC = await build('j montee', REC.junction, { x: XR, y: YR + 1500, z: zj }, -90, Object.assign({ roll: -90 }, AIR));
    await link('arriere O > J', REC.pipe, A('e arriere O'), 'FGPipeConnectionFactory', JA, 'Connection0');
    await link('arriere E > J', REC.pipe, A('e arriere E'), 'FGPipeConnectionFactory', JA, 'Connection1');
    await link('avant O > J', REC.pipe, A('e avant O'), 'FGPipeConnectionFactory', JV, 'Connection0');
    await link('avant E > J', REC.pipe, A('e avant E'), 'FGPipeConnectionFactory', JV, 'Connection1');
    await link('J arriere > J avant', REC.pipe, JA, 'Connection2', JV, 'Connection3');
    await link('J avant > J montee', REC.pipe, JV, 'Connection2', JC, 'Connection1');
    await link('montee', REC.pipe, JC, 'Connection2', A('raffinerie'), 'PipeInputFactory');
    await pompe('pompe', st.links['montee'], -1600, -900);
    // vers les melangeurs (jonctions a plat, cap 0 : Connection0 ouest, 1 est, 2 sud, 3 nord)
    const coin = await build('eau coin', REC.junction, { x: XR, y: Y.eau, z: Z.eau }, 0);
    await link('J arriere > coin', REC.pipe, JA, 'Connection3', coin, 'Connection2');
    let prev = coin;
    for (const [k, x] of XB.entries()) {
      const J = await build('eau ' + k, REC.junction, { x: x - 600, y: Y.eau, z: Z.eau }, 0);
      await link('eau > ' + k, REC.pipe, prev, 'Connection1', J, 'Connection0');
      await link('eau ' + k + ' > melangeur', REC.pipe, J, 'Connection2', A('melangeur ' + k), 'PipeInputFactory1');
      prev = J;
    }
  },
  // azote : satellite -> jonction de la colonne (x XN) -> coin -> ligne des melangeurs vers l'est (relais a 28 m)
  async azote() {
    const ys = Object.values(YSAT).concat([-194500]);
    const keys = Object.keys(YSAT).map((s) => 'azote ' + s).concat(['azote relais colonne']);
    for (const [i, y] of ys.entries()) await build(keys[i], REC.junction, { x: XN, y, z: ZN }, 0);
    for (const s of Object.keys(SAT)) await link('satellite ' + s + ' > colonne', REC.pipe, PREFIX + SAT[s], 'FGPipeConnectionFactory', A('azote ' + s), 'Connection0');
    // colonne du sud au nord (Connection3 nord -> Connection2 sud de la suivante)
    for (let i = 1; i < keys.length; i++) await link(keys[i - 1] + ' > ' + keys[i], REC.pipe, A(keys[i - 1]), 'Connection3', A(keys[i]), 'Connection2');
    const coin = await build('azote coin', REC.junction, { x: XN, y: Y.azote, z: Z.azote }, 0);
    await link('azote colonne > coin', REC.pipe, A(keys[keys.length - 1]), 'Connection3', coin, 'Connection2');
    let prev = coin;
    for (const [i, x] of [-248000, -245300].entries()) {
      const R = await build('azote relais ' + i, REC.junction, { x, y: Y.azote, z: Z.azote }, 0);
      await link('azote > relais ' + i, REC.pipe, prev, 'Connection1', R, 'Connection0');
      prev = R;
    }
    for (const [k, x] of XB.entries()) {
      const J = await build('azote ' + k, REC.junction, { x: x - 200, y: Y.azote, z: Z.azote }, 0);
      await link('azote > ' + k, REC.pipe, prev, 'Connection1', J, 'Connection0');
      await link('azote ' + k + ' > melangeur', REC.pipe, J, 'Connection2', A('melangeur ' + k), 'PipeInputFactory');
      prev = J;
    }
  },
  // Seconde ligne d'azote (utilisateur, 30/10/2026 : « go », apres le chiffrage du module 3) : la ligne de la colonne aux
  // melangeurs plafonne a 600 m3/min (Mk2), lu en jeu (302 / 151 / 76 / 76 m3 aux 4 melangeurs, B et D en pause). B + D
  // (600) sont separes de F + E (colonne coupee entre D et F) et passent par une ligne neuve : D Connection1 (est) -> K0
  // 8 m a l'est -> nord le long de la colonne -> coin K2 -> vers l'est, 3 m au-dessus de la ligne existante (en pile) ->
  // K3 -> melangeur 2 (ligne existante coupee entre les jonctions 1 et 2) ; F + E gardent les melangeurs 0 et 1.
  async azoteBis() {
    const XK = XN + 800, ZK = -200, ZH = Z.azote + 300;
    const P = [['azote bis K0', XK, YSAT.D, ZK], ['azote bis K1', XK, -193400, ZK], ['azote bis K2', XK, Y.azote, ZH],
      ['azote bis R1', -247000, Y.azote, ZH], ['azote bis R2', -243000, Y.azote, ZH], ['azote bis K3', -239600, Y.azote, ZH]];
    for (const [k, x, y, z] of P) await build(k, REC.junction, { x, y, z }, 0);
    await link('azote D > azote bis K0', REC.pipe, A('azote D'), 'Connection1', A('azote bis K0'), 'Connection0');
    await link('azote bis K0 > K1', REC.pipe, A('azote bis K0'), 'Connection3', A('azote bis K1'), 'Connection2');
    await link('azote bis K1 > K2', REC.pipe, A('azote bis K1'), 'Connection3', A('azote bis K2'), 'Connection2');
    await link('azote bis K2 > R1', REC.pipe, A('azote bis K2'), 'Connection1', A('azote bis R1'), 'Connection0');
    await link('azote bis R1 > R2', REC.pipe, A('azote bis R1'), 'Connection1', A('azote bis R2'), 'Connection0');
    await link('azote bis R2 > K3', REC.pipe, A('azote bis R2'), 'Connection1', A('azote bis K3'), 'Connection0');
    if (DRY) return;
    // coupes (tuyaux poses lors d'une autre session de l'agent : force), puis raccord au melangeur 2 et remise en marche
    for (const k of ['azote D > azote F', 'azote > 2']) {
      if (!st.links[k] || st.links['coupe ' + k]) continue;
      await call('dismantle', st.links[k], true);
      st.links['coupe ' + k] = st.links[k]; delete st.links[k]; save();
      console.log(('coupe ' + k).padEnd(34), 'demonte');
    }
    await new Promise((r) => setTimeout(r, 1500));
    await link('azote bis K3 > 2', REC.pipe, A('azote bis K3'), 'Connection1', A('azote 2'), 'Connection0');
    for (const s of ['B', 'D']) { await call('pause', PREFIX + SAT[s], false); console.log(('satellite ' + s).padEnd(34), 'remis en marche'); }
  },
  // acide : sortie de chaque melangeur (sud, x -6 m) -> jonction 7,6 m derriere -> ligne vers l'est -> jonction de sortie
  // (vers les modules nucleaires : phase a venir)
  async acide() {
    const m0 = A('melangeur 0');
    const zo = m0 && !DRY ? Math.round((await call('connections', m0)).find((c) => c.name === 'PipeOutputFactory').location.z) : -1525;
    let prev = null;
    for (const [k, x] of XB.entries()) {
      const J = await build('acide ' + k, REC.junction, { x: x - 600, y: Y.acide, z: zo }, 0);
      await link('melangeur ' + k + ' > acide', REC.pipe, A('melangeur ' + k), 'PipeOutputFactory', J, 'Connection3');
      if (prev) await link('acide > ' + k, REC.pipe, prev, 'Connection1', J, 'Connection0');
      prev = J;
    }
    const S = await build('acide sortie', REC.junction, { x: XB[3] + 2000, y: Y.acide, z: zo }, 0);
    await link('acide > sortie', REC.pipe, prev, 'Connection1', S, 'Connection0');
  },
  // courant : poteau P1 entre la cellule et les melangeurs, P2 entre les melangeurs 1 et 2 (au sud, au-dessus de la ligne
  // d'acide), P1 relie au poteau alimente le plus proche
  async courant() {
    const P1 = await build('poteau 1', REC.pole, { x: -244600, y: -193000, z: 0 }, 0);
    const P2 = await build('poteau 2', REC.pole, { x: -239000, y: -193600, z: 0 }, 0);
    if (DRY) return;
    for (const k of ['raffinerie', 'e arriere O', 'e arriere E', 'e avant O', 'e avant E', 'pompe', 'melangeur 0', 'melangeur 1']) await cable(k, A(k), P1);
    for (const k of ['melangeur 2', 'melangeur 3']) await cable(k, A(k), P2);
    await cable('poteau 1 > poteau 2', P2, P1);
    await cable('poteau 1 > reseau', P1, null);
  },
  // Acide vers les modules (utilisateur, 29/10/2026 : « stack les pipes l'acide et l'azote entre le nuke et l'ouest ») :
  // EN PILE sous le tuyau d'azote du carburant (gares-carburant.js azoteCharge : jonctions a -12 m), 3,25 m dessous (a 1,6 m
  // deux tuyaux se genent, a 2,2 m ils passent), une jonction sous chacune des siennes : nord le long de x -233 500, est le
  // long de la cote (y -202 300), sud a x -102 500 ; puis pompe Mk2 a plat et montee jusqu'a la jonction Lh de la ligne
  // d'acide de N211 O96 (Connection0 libre, +6 m), qui mene au module 1 (par Lb) et au tampon du carburant (N204 O100).
  async export() {
    const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'gares-carburant-state.json'), 'utf8')).actors;
    const az = async (k) => { const l = (await call('pose', G['azote charge ' + k])).location; return { x: Math.round(l.x), y: Math.round(l.y) }; };
    // a la hauteur de la sortie d'acide (3,25 m sous l'azote) : 2,5 m dessous, le premier tuyau (5 m, 75 cm de denivele)
    // est refuse (FGCDPipeInvalidShape)
    const ZA = Math.round((await call('pose', A('acide sortie'))).location.z), est = Object.keys(G).filter((k) => /^azote charge e-\d+$/.test(k)).map((k) => k.split(' ').pop()).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    // sous-jonctions de la pile, dans l'ordre du flux ; [nom, position, connecteur d'entree, connecteur de sortie]
    const pts = [['pied', { x: -233500, y: YB + 1500 }, 'Connection0', 'Connection3']];
    for (const k of ['n-195070', 'n-198685']) pts.push([k, await az(k), 'Connection2', 'Connection3']);
    pts.push(['a1', await az('a1'), 'Connection2', 'Connection1']);
    for (const k of est) pts.push([k, await az(k), 'Connection0', 'Connection1']);
    pts.push(['a2', await az('a2'), 'Connection0', 'Connection2']);
    pts.push(['a3', await az('a3'), 'Connection3', 'Connection1']);
    let prev = A('acide sortie'), pout = 'Connection1';
    for (const [k, p, cin, cout] of pts) {
      const J = await build('export ' + k, REC.junction, { x: p.x, y: p.y, z: ZA }, 0);
      await link('export > ' + k, REC.pipe, prev, pout, J, cin);
      prev = J; pout = cout;
    }
    // pompe Mk2 posee seule a plat (cap = sens du debit : est ; Connection0 entree, 1 sortie), relais, jonction Lh
    const a3 = pts[pts.length - 1][1];
    const PO = await build('export pompe', REC.pump2, { x: a3.x + 1200, y: a3.y, z: ZA }, 0);
    await link('export > pompe', REC.pipe, prev, pout, PO, 'Connection0');
    const R = await build('export relais', REC.junction, { x: -99700, y: a3.y, z: -500 }, 0);
    await link('export pompe > relais', REC.pipe, PO, 'Connection1', R, 'Connection0');
    await link('export > Lh', REC.pipe, R, 'Connection1', G['acide N211 Lh'], 'Connection0');
    await cable('export pompe', A('export pompe'), null);
  },
  // Minerai de fer (utilisateur, 29/10/2026 : « un des quais a du fer amene le au gisement azote », « longe la cote comme
  // le pipe d'azote », « descend direct sous le quai ») : quai q1 de N211 O119 (fer, 1 060/min, sans sortie) -> ascenseur
  // VERTICAL de sa sortie basse (4,5 m) -> tampon SOUS le bord du quai (conteneur cap 0, -9 m : entrees au nord, sorties au
  // sud ; au nord du quai, le convoyeur du soufre de q2 passe a 4,5 m) -> sud sous la gare et les voies -> le long de la
  // cote a la hauteur de la sortie du tampon, 4 m au-dessus du tuyau d'azote (pile : acide -15 m, azote -12 m, minerai
  // -8 m) -> sud le long de x -233 500 -> ouest le long de y -192 400 -> ascenseur -> entree de la raffinerie par le sud.
  async minerai() {
    const Q = PREFIX + 'Build_TrainDockingStation_C_2145682324';
    const qo = (await call('connections', Q)).find((c) => c.name === 'Output0').location, xq = Math.round(qo.x);
    const T = await build('minerai tampon', 'Recipe_StorageContainerMk2_C', { x: xq, y: Math.round(qo.y) + 550, z: -900 }, 0, AIR);
    // a blanc, sans tampon : sorties estimees (+1 m, au sud) pour valider les relais
    const cs = T ? await call('connections', T) : [{ direction: 'output', connected: false, normal: { y: 1 }, location: { y: qo.y + 1100, z: -800 }, name: 'Output1' }, { direction: 'input', connected: false, normal: { y: -1 }, location: { z: -800 }, name: 'Input0' }];
    const bas = (dir, ny) => cs.filter((c) => c.direction === dir && !c.connected && Math.sign(Math.round(c.normal.y)) === ny).sort((a, b) => a.location.z - b.location.z)[0];
    const ti = bas('input', -1), to = bas('output', 1);
    if (!BEST) BEST = (await K.belts()).slice(-1)[0];
    await link('minerai quai > tampon', BEST.lift, Q, 'Output0', T, ti.name, { snapTolerance: 400 });
    const zo = Math.round(to.location.z), yo = Math.round(to.location.y);
    await trajet('minerai', T, to.name, [
      { x: xq, y: yo + 600, z: zo }, { x: xq, y: -202300, z: zo }, { x: -233500, y: -202300, z: zo },
      { x: -233500, y: -192400, z: zo }, { x: XR + 200, y: -192400, z: zo }, { x: XR + 200, y: -192400, z: 100, cote: 'S' },
    ], A('raffinerie'), 'S', 'S');
  },
  // Rangee nord (utilisateur, 31/10/2026 : agrandissement « go » ; « les melangeurs c'est pas 250%, c'est 100% ») : 6
  // melangeurs a 100 % en YN, cap 180 (entrees au sud, face a la rangee existante ; sorties au nord), x -246 000 ..
  // -236 000 ; lignes en miroir de celles de la rangee existante (toles 4 m devant les faces, eau 7 m, azote 9,5 m) :
  //  - azote : n0-n2 sur la ligne F + E (piquage nord du relais 1), n3-n5 sur la ligne B + D (piquage nord de K3) : chaque
  //    ligne (600 m3/min) sert 5 melangeurs a 100 % une fois les 4 existants a 100 % (phase cadence) ;
  //  - eau : piquage nord de la jonction eau 3 (bout de la ligne existante), jonctions vers l'ouest et l'est ;
  //  - toles : sortie nord du repartiteur toles 2 -> pied (repartiteur, -9 m : au-dessus des tuyaux) -> ouest (n4..n0) et
  //    est (n5), ascenseur de 7 m vers chaque Input1 ;
  //  - acide : sortie nord de chaque melangeur -> jonction 7,6 m derriere -> ligne vers l'est -> jonction a1 de la pile
  //    d'export (Connection0 libre, coin de la cote).
  async nord() {
    etiquettes('circuit:acide-nitrique-ouest', 'role:rangee-nord');
    const YN = -200000, XN6 = [0, 1, 2, 3, 4, 5].map((k) => -246000 + 2000 * k);
    const YF = YN + 700, Yn = { toles: YF + 400, eau: YF + 700, azote: YF + 950 }, ZNT = -900, YNA = YN - 1500;
    for (const [k, x] of XN6.entries()) await build('nord melangeur ' + k, REC.blender, { x, y: YN, z: -1700 }, 180);
    for (const k of XN6.keys()) await regle('nord melangeur ' + k, RECETTES.mel[0], 1);
    // azote : branches nord (Connection3) du relais 1 (F + E) et de K3 (B + D)
    const FE = await build('nord azote FE', REC.junction, { x: -245300, y: Yn.azote, z: Z.azote }, 0);
    const BD = await build('nord azote BD', REC.junction, { x: -239600, y: Yn.azote, z: Z.azote }, 0);
    await link('azote relais 1 > nord FE', REC.pipe, A('azote relais 1'), 'Connection3', FE, 'Connection2');
    await link('azote bis K3 > nord BD', REC.pipe, A('azote bis K3'), 'Connection3', BD, 'Connection2');
    const NA = [];
    for (const k of [0, 1, 2, 4, 5]) NA[k] = await build('nord azote ' + k, REC.junction, { x: XN6[k] + 200, y: Yn.azote, z: Z.azote }, 0);
    await link('nord azote FE > 0', REC.pipe, FE, 'Connection0', NA[0], 'Connection1');
    await link('nord azote FE > 1', REC.pipe, FE, 'Connection1', NA[1], 'Connection0');
    await link('nord azote 1 > 2', REC.pipe, NA[1], 'Connection1', NA[2], 'Connection0');
    await link('nord azote BD > 4', REC.pipe, BD, 'Connection1', NA[4], 'Connection0');
    await link('nord azote 4 > 5', REC.pipe, NA[4], 'Connection1', NA[5], 'Connection0');
    for (const k of [0, 1, 2, 4, 5]) await link('nord azote ' + k + ' > melangeur', REC.pipe, NA[k], 'Connection3', A('nord melangeur ' + k), 'PipeInputFactory');
    // n3 : directement sur la branche de K3 (2 m a l'ouest de sa jonction)
    await link('nord azote BD > melangeur 3', REC.pipe, BD, 'Connection3', A('nord melangeur 3'), 'PipeInputFactory');
    // eau
    const EP = await build('nord eau pied', REC.junction, { x: -236600, y: Yn.eau, z: Z.eau }, 0);
    await link('eau 3 > nord', REC.pipe, A('eau 3'), 'Connection3', EP, 'Connection2');
    const NE = [];
    for (const k of XN6.keys()) NE[k] = await build('nord eau ' + k, REC.junction, { x: XN6[k] + 600, y: Yn.eau, z: Z.eau }, 0);
    await link('nord eau pied > 5', REC.pipe, EP, 'Connection1', NE[5], 'Connection0');
    await link('nord eau pied > 4', REC.pipe, EP, 'Connection0', NE[4], 'Connection1');
    for (let k = 3; k >= 0; k--) await link('nord eau ' + (k + 1) + ' > ' + k, REC.pipe, NE[k + 1], 'Connection0', NE[k], 'Connection1');
    for (const k of XN6.keys()) await link('nord eau ' + k + ' > melangeur', REC.pipe, NE[k], 'Connection3', A('nord melangeur ' + k), 'PipeInputFactory1');
    // toles : pied sous la sortie nord de toles 2 (cap -90 : entree au sud, cotes est / ouest)
    const PT = await build('nord toles pied', SPL, { x: -237400, y: Yn.toles, z: ZNT }, -90, AIR);
    await lien('toles 2 > nord', A('toles 2'), 'N', PT, 'S');
    const NT = [];
    for (const k of XN6.keys()) {
      const x = XN6[k] - 600, last = k === 0 || k === 5;
      NT[k] = await build('nord toles ' + k, last ? MRG : SPL, { x, y: Yn.toles, z: ZNT }, last ? -90 : 180, AIR);
    }
    await lien('nord toles pied > 4', PT, 'O', NT[4], 'E');
    for (let k = 3; k >= 0; k--) await lien('nord toles ' + (k + 1) + ' > ' + k, NT[k + 1], 'O', NT[k], 'E');
    await lien('nord toles pied > 5', PT, 'E', NT[5], 'O');
    for (const k of XN6.keys()) await lien('nord toles ' + k + ' > melangeur', NT[k], 'N', A('nord melangeur ' + k), 'Input1', true);
    // acide
    const m = A('nord melangeur 0');
    const zo = m && !DRY ? Math.round((await call('connections', m)).find((c) => c.name === 'PipeOutputFactory').location.z) : -1525;
    let prev = null;
    for (const [k, x] of XN6.entries()) {
      const J = await build('nord acide ' + k, REC.junction, { x: x + 600, y: YNA, z: zo }, 0);
      await link('nord melangeur ' + k + ' > acide', REC.pipe, A('nord melangeur ' + k), 'PipeOutputFactory', J, 'Connection2');
      if (prev) await link('nord acide > ' + k, REC.pipe, prev, 'Connection1', J, 'Connection0');
      prev = J;
    }
    await link('nord acide > export a1', REC.pipe, prev, 'Connection1', A('export a1'), 'Connection0');
    // courant : poteau 2 (7 places libres), sinon le poteau du reseau le plus proche
    if (DRY) return;
    for (const k of XN6.keys()) { try { await cable('nord melangeur ' + k, A('nord melangeur ' + k), A('poteau 2')); } catch (e) { await cable('nord melangeur ' + k, A('nord melangeur ' + k), null); } }
  },
  // Azote du groupe est (utilisateur, 31/10/2026 : « tu branches un extracteur 300 m3 sur le carburant, les autres a
  // l'acide ») : le satellite 26 (2147355600, pur, 300 m3/min) quitte la jonction du carburant (le 27 lui reste) et rejoint
  // un extracteur neuf sur le satellite 25 (normal, 150 m3/min a 250 %) -> 450 m3/min -> conduite a -11,5 m vers l'est le
  // long de y -188 216 (entre l'azote du carburant au sud et le minerai au nord), au nord le long de x -232 000 (a l'est du
  // couloir x -233 500), coin a -14,5 m, ligne d'azote du groupe est (phase est).
  async estAzote() {
    etiquettes('circuit:acide-nitrique-ouest', 'role:azote-est');
    const S26 = PREFIX + 'Build_FrackingExtractor_C_2147355600', ZE = -1150;
    if (!st.actors['est extracteur 25']) {
      const sat = (await call('scan', 'FGResourceNodeFrackingSatellite', { x: -249900, y: -190400, z: -1700 }, 3000, 5, {})).items.find((it) => /Satellite25$/.test(it.path));
      if (!sat) throw new Error('satellite 25 introuvable');
      const l = sat.location, r = await call('buildAim', 'Recipe_FrackingExtractor_C', { x: l.x, y: l.y, z: l.z + 1500 }, l, { dryRun: DRY, onActor: sat.path });
      report('est extracteur 25', r);
      if (r.built) { st.actors['est extracteur 25'] = r.actor; save(); await call('addShards', r.actor, 3); console.log('cadence', Math.round((await call('setClock', r.actor, 2.5)).pendingPotential * 100) + ' %'); }
    }
    const E25 = A('est extracteur 25');
    const o26 = (await call('connections', S26)).find((c) => /Pipe/.test(c.name)).location;
    const D = await build('est azote depart', REC.junction, { x: -248000, y: Math.round(o26.y), z: Math.round(o26.z) }, 0);
    if (!DRY && !st.links['coupe satellite 26 > carburant']) {
      const c = String((await call('dump', S26 + '.FGPipeConnectionFactory', 1, 3, ['mConnectedComponent'])).mConnectedComponent || '');
      if (c) { const p = c.slice(0, c.lastIndexOf('.')); await call('dismantle', p, true); console.log('coupe satellite 26 > carburant'.padEnd(34), 'demonte', short(p)); st.links['coupe satellite 26 > carburant'] = p; save(); await new Promise((r) => setTimeout(r, 1500)); }
    }
    await link('satellite 26 > est depart', REC.pipe, S26, 'FGPipeConnectionFactory', D, 'Connection0');
    if (E25) await link('satellite 25 > est depart', REC.pipe, E25, (await call('connections', E25)).find((c) => /Pipe/.test(c.name)).name, D, 'Connection2');
    let prev = D, pout = 'Connection1';
    // le long de y -188 216 a -15,5 m : 3,5 m sous l'azote du carburant qui remonte au nord en x -233 500 (-12 m) ; au nord
    // de x -232 000 a -11,5 m : 3,75 m au-dessus de la ligne d'acide du groupe est, 3,5 m sous le minerai
    const ZS = -1550;
    for (const [k, x, y, z, cin, cout] of [['r0', -244000, o26.y, ZS, 'Connection0', 'Connection1'], ['r1', -240000, o26.y, ZS, 'Connection0', 'Connection1'], ['r2', -236000, o26.y, ZS, 'Connection0', 'Connection1'],
      ['coin sud', -232000, o26.y, ZS, 'Connection0', 'Connection3'], ['r3', -232000, -193000, ZE, 'Connection2', 'Connection3'], ['coin', -232000, -197650, Z.azote, 'Connection2', 'Connection1']]) {
      const J = await build('est azote ' + k, REC.junction, { x, y: Math.round(y), z }, 0);
      await link('est azote > ' + k, REC.pipe, prev, pout, J, cin);
      prev = J; pout = cout;
    }
    // pas de cable : les extracteurs des satellites sont alimentes par le pressuriseur
  },
  // Groupe est : 4 melangeurs a 100 % (le dernier a 75 % : 450 m3 d'azote = 3,75 melangeurs) en XE, y YB, cap 0 (montage de
  // la rangee existante, lignes devant, acide derriere) ; eau : 2 extracteurs (x -225 000 et -219 000, y -191 000) ->
  // jonction -> nord le long de x -222 000 -> coin -> ligne vers l'ouest ; acide -> export pied (Connection1 libre).
  async est() {
    etiquettes('circuit:acide-nitrique-ouest', 'role:groupe-est');
    for (const [k, x] of XE.entries()) await build('est melangeur ' + k, REC.blender, { x, y: YB, z: -1700 }, 0);
    for (const k of XE.keys()) await regle('est melangeur ' + k, RECETTES.mel[0], k === 3 ? 0.75 : 1);
    // azote : ligne depuis le coin de estAzote, vers l'est
    let prev = A('est azote coin');
    for (const [k, x] of XE.entries()) {
      const J = await build('est azote ' + k, REC.junction, { x: x - 200, y: Y.azote, z: Z.azote }, 0);
      await link('est azote > ' + k, REC.pipe, prev, 'Connection1', J, 'Connection0');
      await link('est azote ' + k + ' > melangeur', REC.pipe, J, 'Connection2', A('est melangeur ' + k), 'PipeInputFactory');
      prev = J;
    }
    // eau
    await extracteur('est e O', -225000, -191000, 90);
    await extracteur('est e E', -219000, -191000, -90);
    const eo = A('est e O');
    const zj = eo && !DRY ? Math.round((await call('connections', eo)).find((c) => /Pipe/.test(c.name)).location.z) : ZJ;
    const JE = await build('est eau J', REC.junction, { x: -222000, y: -191000, z: zj }, 0);
    await link('est e O > J', REC.pipe, A('est e O'), 'FGPipeConnectionFactory', JE, 'Connection0');
    await link('est e E > J', REC.pipe, A('est e E'), 'FGPipeConnectionFactory', JE, 'Connection1');
    // 64 m jusqu'au coin : un relais (tuyaux de 50 m au plus)
    const RE = await build('est eau relais', REC.junction, { x: -222000, y: -194300, z: Z.eau }, 0);
    const coin = await build('est eau coin', REC.junction, { x: -222000, y: Y.eau, z: Z.eau }, 0);
    await link('est eau J > relais', REC.pipe, JE, 'Connection3', RE, 'Connection2');
    await link('est eau relais > coin', REC.pipe, RE, 'Connection3', coin, 'Connection2');
    prev = coin;
    for (let k = 3; k >= 0; k--) {
      const J = await build('est eau ' + k, REC.junction, { x: XE[k] - 600, y: Y.eau, z: Z.eau }, 0);
      await link('est eau > ' + k, REC.pipe, prev, 'Connection0', J, 'Connection1');
      await link('est eau ' + k + ' > melangeur', REC.pipe, J, 'Connection2', A('est melangeur ' + k), 'PipeInputFactory1');
      prev = J;
    }
    // acide : vers l'ouest jusqu'a la jonction export pied
    const m = A('est melangeur 0');
    const zo = m && !DRY ? Math.round((await call('connections', m)).find((c) => c.name === 'PipeOutputFactory').location.z) : -1525;
    prev = null;
    for (let k = 3; k >= 0; k--) {
      const J = await build('est acide ' + k, REC.junction, { x: XE[k] - 600, y: Y.acide, z: zo }, 0);
      await link('est melangeur ' + k + ' > acide', REC.pipe, A('est melangeur ' + k), 'PipeOutputFactory', J, 'Connection3');
      if (prev) await link('est acide > ' + k, REC.pipe, prev, 'Connection0', J, 'Connection1');
      prev = J;
    }
    await link('est acide > export pied', REC.pipe, prev, 'Connection0', A('export pied'), 'Connection1');
    // courant : poteau au sud des melangeurs (au-dessus de la ligne d'acide, comme le poteau 2), relie au reseau
    const PE = await build('est poteau', REC.pole, { x: -227000, y: -193600, z: 0 }, 0);
    if (DRY) return;
    for (const k of XE.keys()) await cable('est melangeur ' + k, A('est melangeur ' + k), PE);
    for (const k of ['est e O', 'est e E']) await cable(k, A(k), PE);
    // aucun poteau du reseau libre a 100 m (poteaux 1 et 2 de l'usine pleins) : deux relais vers le poteau de la pile
    // de toles (2141393433, +64 m, place libre)
    const PR = await build('est poteau relais', REC.pole, { x: -235500, y: -193300, z: 0 }, 0);
    const PR2 = await build('est poteau relais 2', REC.pole, { x: -242000, y: -192500, z: 0 }, 0);
    await cable('est poteau > relais', PR, PE);
    await cable('est poteau relais > relais 2', PR2, PR);
    await cable('est poteau relais 2 > pile', PR2, PREFIX + 'Build_PowerPoleMk3_C_2141393433');
  },
  // Cellule de l'est (toles du groupe est, 37,5/min) : raffinerie de fer pur a 100 % (35 minerais + 20 m3 d'eau -> 65
  // lingots) en (XRE ; YRE ; 0), cap 180 (entrees au nord), au-dessus de l'extracteur est ; minerai : repartiteur pose sur
  // la ligne de minerai (convoyeur « minerai > 3 », x -233 500, vers le sud), sortie est -> vers l'est le long de y
  // -194 100 a -8 m -> ascenseur -> entree de la raffinerie (montage de la cellule de l'ouest, en miroir) ; eau : relais du
  // reseau du groupe est -> jonction debout 6 m devant -> montee verticale (pompe) -> entree d'eau.
  async estRaffinerie() {
    etiquettes('circuit:acide-nitrique-ouest', 'role:cellule-est');
    const R = await build('est raffinerie', REC.refinery, { x: XRE, y: YRE, z: 0 }, 180);
    await regle('est raffinerie', RECETTES.raf[0], 1);
    // minerai
    if (!st.actors['est minerai prise'] && !DRY) {
      const at = { x: -233500, y: -194100, z: -800 }, vise = { x: at.x + 300, y: at.y, z: at.z + 300 };
      const r = await call('buildAim', SPL, vise, at, { onActor: st.links['minerai > 3'] });
      report('est minerai prise', r);
      st.actors['est minerai prise'] = r.actor;
      for (const [n, k] of [['Input1', 'minerai > 3'], ['Output1', 'minerai prise > 3']]) {
        const s = String((await call('dump', r.actor + '.' + n, 1, 3, ['mConnectedComponent'])).mConnectedComponent || '');
        st.links[k] = s ? s.slice(0, s.lastIndexOf('.')) : null;
      }
      save();
    }
    // premier relais 8 m a l'est de la prise (trajet ne coupe que les troncons entre ses points)
    await trajet('est minerai', A('est minerai prise'), 'E', [
      { x: -232700, y: YRE - 2100, z: -800 }, { x: XRE - 200, y: YRE - 2100, z: -800 }, { x: XRE - 200, y: YRE - 2100, z: 100, cote: 'N' },
    ], R, 'N', 'E');
    // eau
    const ea = A('est e O');
    const zj = ea && !DRY ? Math.round((await call('connections', ea)).find((c) => /Pipe/.test(c.name)).location.z) : ZJ;
    const JC = await build('est j montee', REC.junction, { x: XRE, y: YRE - 1500, z: zj }, -90, Object.assign({ roll: -90 }, AIR));
    await link('est eau relais > montee', REC.pipe, A('est eau relais'), 'Connection1', JC, 'Connection1');
    await link('est montee', REC.pipe, JC, 'Connection2', R, 'PipeInputFactory');
    await pompe('est pompe', st.links['est montee'], -1600, -900);
    // poteau au pied de la cellule : relais du poteau de la pile de toles (+70 m, trop loin du poteau du groupe est)
    const PC = await build('est poteau cellule', REC.pole, { x: -221500, y: -193300, z: 0 }, 0);
    if (DRY) return;
    for (const k of ['est raffinerie', 'est pompe']) await cable(k, A(k), A('est poteau'));
    await cable('est poteau cellule > est poteau', PC, A('est poteau'));
  },
  // Toles de l'est : pile de 2 constructeurs a 100 % au-dessus de la cellule (pile.js, nitrique-est-toles-config-state.json,
  // a poser avant) ; lingots : sortie sud de la raffinerie -> 6 m au sud -> 48 m -> est -> nord -> arrivee de la pile ;
  // toles : collecteur -> x -222 000 -> descente en deux ascenseurs (25 m, puis 8 m a l'ouest, -12 m) -> ligne des toles
  // du groupe est vers l'ouest (repartiteurs cap 180, le dernier : fusionneur), ascenseur de 4 m vers chaque Input1.
  async estToles() {
    etiquettes('circuit:acide-nitrique-ouest', 'role:toles-est');
    const pile = JSON.parse(fs.readFileSync(path.join(__dirname, 'nitrique-est-toles-pile-state.json'), 'utf8')), head = pile.parts['arrivee 0 pile 0'], col = pile.parts['collecteur pile 0'];
    const ro = (await call('connections', A('est raffinerie'))).find((c) => c.name === 'Output1').location;
    const hi = (await call('connections', head)).find((c) => c.name === 'Input1').location;
    const xo = Math.round(ro.x), zh = Math.round(hi.z), yh = Math.round(hi.y);
    // arrivee de la pile dans le sens +lx : son entree regarde l'ouest, les lingots arrivent par x XRE - 900
    await trajet('est lingots', A('est raffinerie'), 'Output1', [
      { x: xo, y: YRE + 1500, z: 100 }, { x: xo, y: YRE + 1500, z: 4800 }, { x: XRE - 900, y: YRE + 1500, z: 4800 },
      { x: XRE - 900, y: yh, z: 4800 }, { x: XRE - 900, y: yh, z: zh },
    ], head, 'O', 'S');
    const YT = YB - 1100, ZT = -1200, P = [];
    for (const [k, x] of XE.entries()) P[k] = await build('est toles ' + k, k > 0 ? SPL : MRG, { x: x + 600, y: YT, z: ZT }, k > 0 ? 180 : 90, AIR);
    const co = (await call('connections', col)).find((c) => c.name === 'Output1').location, zc = Math.round(co.z);
    await trajet('est toles ligne', col, 'Output1', [
      { x: -222000, y: Math.round(co.y), z: zc }, { x: -222000, y: YT, z: zc }, { x: -222000, y: YT, z: 2500 },
      { x: -222800, y: YT, z: 2500 }, { x: -222800, y: YT, z: ZT, cote: 'S' },
    ], P[3], 'E', 'O');
    for (let k = 3; k > 0; k--) await lien('est toles ' + k + ' > ' + (k - 1), P[k], 'O', P[k - 1], 'E');
    for (const k of XE.keys()) await lien('est toles ' + k + ' > melangeur', P[k], 'S', A('est melangeur ' + k), 'Input1', true);
  },
  // Toles au niveau de la raffinerie (utilisateur, 01/11/2026, en selectionnant les deux constructeurs de la pile a +64 m :
  // « descends-les au niveau de la raffinerie », « ca se stack bcp plus serre en hauteur des constructeurs ») : pile de 2
  // constructeurs a 0 et 7 m (6 m de haut chacun), 15 m a l'est de la raffinerie et 5 m au nord (le poteau 1 reste a sa
  // place) ; lingots : un convoyeur direct de la sortie de la raffinerie a l'arrivee de la pile ; toles : collecteur ->
  // 10 m a l'est -> nord jusqu'a la ligne des toles -> ascenseur de 13 m -> toles 0. Demontes : arrivee des lingots,
  // descente des toles, ancienne pile (son poteau alimentait le groupe est : le relais 2 est recable sur le poteau neuf).
  async tolesBas() {
    etiquettes('circuit:acide-nitrique-ouest', 'role:toles');
    const CFG = path.join(__dirname, 'nitrique-ouest-toles-config-state.json'), cfg = JSON.parse(fs.readFileSync(CFG, 'utf8'));
    const pileCmd = (phase) => {
      console.log('>> node pile.js', phase);
      const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'pile.js'), phase, '--config', CFG, ...(DRY ? ['--dry'] : [])],
        { cwd: __dirname, stdio: 'inherit', env: Object.assign({}, process.env, { FG_ETIQUETTES: 'circuit:acide-nitrique-ouest,role:toles' }) });
      if (r.status !== 0) throw new Error('pile.js ' + phase + ' : echec');
    };
    if (cfg.plateforme.dessus !== 0) {
      const ks = Object.keys(st.actors).filter((k) => /^(lingots|toles ligne) /.test(k)).map((k) => ['actors', k])
        .concat(Object.keys(st.links).filter((k) => /^(lingots|toles ligne) > /.test(k)).map((k) => ['links', k]));
      console.log('arrivee des lingots et descente des toles :', ks.length, 'pieces a demonter');
      if (DRY) return;
      const pieces = ks.map(([t, k]) => st[t][k]);
      for (const p of pieces.filter((x) => !/Merger|Splitter/.test(x)).concat(pieces.filter((x) => /Merger|Splitter/.test(x)))) {
        try { await call('dismantle', p, true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; }
      }
      for (const [t, k] of ks) delete st[t][k];
      st['toles bas demontes'] = pieces; save();
      pileCmd('demonte');
      cfg.centre = [15, -5]; cfg.plateforme.dessus = 0; cfg.espacement = 7;
      fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2) + '\n');
      await new Promise((r) => setTimeout(r, 3000));
    }
    pileCmd('tout');
    if (DRY) return;
    const pile = JSON.parse(fs.readFileSync(PILE, 'utf8')), head = pile.parts['arrivee 0 pile 0'], col = pile.parts['collecteur pile 0'];
    // 250 % comme les constructeurs de la pile haute : 100 toles/min pour les 10 melangeurs de l'ouest (pile.js pose a 100 %)
    for (const a of Object.values(pile.machines || {})) {
      if ((await call('machine', a)).pendingPotential >= 2.5) continue;
      await call('addShards', a, 3);
      console.log('constructeur'.padEnd(34), Math.round((await call('setClock', a, 2.5)).pendingPotential * 100) + ' %');
    }
    await lien('toles bas lingots', A('raffinerie'), 'Output1', head, 'O');
    const yc = Math.round((await call('connections', col)).find((c) => c.name === 'Output1').location.y), zc = Math.round((await call('connections', col)).find((c) => c.name === 'Output1').location.z);
    const YT = YB - 1100, ZT = -1200;
    await trajet('toles bas ligne', col, 'Output1', [
      { x: -243800, y: yc, z: zc }, { x: -243800, y: YT, z: zc }, { x: -243800, y: YT, z: ZT, cote: 'O' },
    ], A('toles 0'), 'O', 'E');
    // courant du groupe est : relais 2 -> poteau de la nouvelle pile
    const pole = Object.values(pile.poles || {})[0];
    if (pole && st.wires['est poteau relais 2 > pile'] !== 'pile basse') {
      const w = await call('wire', pole, A('est poteau relais 2'), {});
      console.log('cable relais 2 > pile'.padEnd(34), w.built ? 'construit' : 'NON ' + JSON.stringify(w.blocking));
      if (w.built) { st.wires['est poteau relais 2 > pile'] = 'pile basse'; save(); }
    }
  },
  // Une seule pile de toles pour les deux groupes (utilisateur, 01/11/2026 : « pourquoi t'as ete foutre ces constructeurs
  // la-haut ? fais une seule stack a cote de la raffinerie », choix « une pile pour les deux ») : etape 1, demontage de la
  // cellule de l'est (pile a +64 m, raffinerie, minerai, eau, lignes de lingots et de toles, poteau de cellule) et de la
  // ligne de toles du groupe est (remontee alimentee par l'ouest, etape 4).
  async unePile1() {
    const FE = path.join(__dirname, 'nitrique-est-toles-pile-state.json'), pe = JSON.parse(fs.readFileSync(FE, 'utf8'));
    const pilePieces = ['belts', 'lifts', 'parts', 'machines', 'poles'].flatMap((s) => Object.values(pe[s] || {}));
    const re = /^est (lingots|toles ligne|minerai|toles \d)( |$)|^est (raffinerie|j montee|montee|pompe|poteau cellule)$|^est eau relais > montee$/;
    const ks = Object.keys(st.actors).filter((k) => re.test(k)).map((k) => ['actors', k]).concat(Object.keys(st.links).filter((k) => re.test(k)).map((k) => ['links', k]));
    // tuyaux de part et d'autre de la pompe de la montee (la pompe a coupe « est montee » en deux)
    const pompe = A('est pompe'), autour = [];
    if (pompe) for (const c of (await call('connections', pompe)).filter((x) => x.connected && !/Power/.test(x.name))) {
      const s = String((await call('dump', pompe + '.' + c.name, 1, 3, ['mConnectedComponent'])).mConnectedComponent || '');
      if (s) autour.push(s.slice(0, s.lastIndexOf('.')));
    }
    const pieces = [...new Set(ks.map(([t, k]) => st[t][k]).concat(autour, pilePieces))].filter(Boolean);
    console.log('cellule de l\'est :', pieces.length, 'pieces a demonter (pile', pilePieces.length + ')');
    if (DRY) { console.log('   ', ks.map(([, k]) => k).join(' | ')); return; }
    const ordre = (p) => (/Belt|Lift|Pipeline(MK2)?_C|PowerLine/.test(p) ? 0 : /Attachment|Junction|Pump/.test(p) ? 1 : 2);
    for (const p of pieces.sort((a, b) => ordre(a) - ordre(b))) { try { await call('dismantle', p, true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; } }
    for (const [t, k] of ks) delete st[t][k];
    st['une pile demontes'] = pieces; save();
    for (const s of ['belts', 'lifts', 'parts', 'machines', 'poles', 'wires']) pe[s] = {};
    delete pe.plateforme; fs.writeFileSync(FE, JSON.stringify(pe, null, 1));
    await new Promise((r) => setTimeout(r, 3000));
    // ligne de minerai : la prise retiree, le jeu doit avoir recousu 3.2 -> 3 ; sinon les deux moities sont reposees en une
    const in3 = (await call('connections', A('minerai 3'))).filter((c) => c.direction === 'input' && c.connected).length;
    console.log('ligne de minerai apres la prise :', in3 ? 'raccordee au relais 3' : 'COUPEE');
  },
  // etape 2 : pile de l'ouest a 4 constructeurs (0, 7, 14, 21 m), tous a 175 % (140 toles/min pour 137,5)
  async unePile2() {
    const CFG = path.join(__dirname, 'nitrique-ouest-toles-config-state.json'), cfg = JSON.parse(fs.readFileSync(CFG, 'utf8'));
    if (cfg.etages !== 4) { cfg.etages = 4; fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2) + '\n'); }
    if (DRY) return;
    const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'pile.js'), 'tout', '--config', CFG],
      { cwd: __dirname, stdio: 'inherit', env: Object.assign({}, process.env, { FG_ETIQUETTES: 'circuit:acide-nitrique-ouest,role:toles' }) });
    if (r.status !== 0) throw new Error('pile.js tout : echec');
    const pile = JSON.parse(fs.readFileSync(PILE, 'utf8'));
    for (const a of Object.values(pile.machines || {})) {
      const m = await call('machine', a);
      if (Math.abs(m.pendingPotential - 1.75) < 0.01) continue;
      if ((m.powerShards || 0) < 2) await call('addShards', a, 2 - (m.powerShards || 0));
      console.log('constructeur'.padEnd(34), Math.round((await call('setClock', a, 1.75)).pendingPotential * 100) + ' %');
    }
  },
  // etape 3 : 2e raffinerie de fer pur a 100 %, 20 m a l'ouest de la premiere (cap 0, entrees au sud) ; minerai : repartiteur
  // pose sur le convoyeur « minerai > 4 » (le long de y -192 400, vers l'ouest), sortie sud -> 8 m au sud -> ouest ->
  // ascenseur -> entree ; eau : jonction debout « j montee » (connecteur sud libre) -> jonction debout de la 2e raffinerie
  // (axe est-ouest) -> montee (pompe) ; lingots des deux raffineries reunis par un fusionneur devant l'arrivee de la pile.
  async unePile3() {
    etiquettes('circuit:acide-nitrique-ouest', 'role:raffinerie-2');
    const X2 = XR - 2000, R2 = await build('raffinerie 2', REC.refinery, { x: X2, y: YR, z: 0 }, 0);
    await regle('raffinerie 2', RECETTES.raf[0], 1);
    if (!st.actors['minerai prise 2'] && !DRY) {
      const at = { x: -244000, y: -192400, z: -800 };
      const r = await call('buildAim', SPL, { x: at.x, y: at.y, z: at.z + 300 }, at, { onActor: st.links['minerai > 4'] });
      report('minerai prise 2', r);
      st.actors['minerai prise 2'] = r.actor;
      for (const [n, k] of [['Input1', 'minerai > 4'], ['Output1', 'minerai prise 2 > 4']]) {
        const s = String((await call('dump', r.actor + '.' + n, 1, 3, ['mConnectedComponent'])).mConnectedComponent || '');
        st.links[k] = s ? s.slice(0, s.lastIndexOf('.')) : null;
      }
      save();
    }
    await trajet('minerai 2', A('minerai prise 2'), 'S', [
      { x: -244000, y: -191600, z: -800 }, { x: X2 + 200, y: -191600, z: -800 }, { x: X2 + 200, y: -191600, z: 100, cote: 'O' },
    ], R2, 'S', 'S');
    const ja = A('j montee'), zj = ja && !DRY ? Math.round((await call('pose', ja)).location.z) : ZJ;
    // degagement souple de l'extracteur « e avant O » (bord de sa boite) seul en cause : accepte
    const J2 = await build('j montee 2', REC.junction, { x: X2, y: YR + 1500, z: zj }, 0, { roll: -90, ignore: ['FGCDInvalidFloor', SOFT] });
    await link('j montee > 2', REC.pipe, ja, 'Connection0', J2, 'Connection1');
    await link('montee 2', REC.pipe, J2, 'Connection2', R2, 'PipeInputFactory');
    await pompe('pompe 2', st.links['montee 2'], -1600, -900);
    // lingots : fusionneur devant l'arrivee de la pile (entree sud : raffinerie 1, arriere ouest : raffinerie 2)
    const pile = DRY ? { parts: {} } : JSON.parse(fs.readFileSync(PILE, 'utf8')), head = pile.parts['arrivee 0 pile 0'];
    const M = await build('lingots fusion', MRG, { x: -247300, y: -196600, z: 300 }, CAP.E, AIR);
    if (!DRY && st.links['toles bas lingots']) {
      await call('dismantle', st.links['toles bas lingots'], true);
      st['toles bas lingots demonte'] = st.links['toles bas lingots']; delete st.links['toles bas lingots']; save();
      await new Promise((r) => setTimeout(r, 1500));
    }
    await lien('lingots 1 > fusion', A('raffinerie'), 'Output1', M, 'S');
    await lien('lingots 2 > fusion', R2, 'Output1', M, 'O');
    await lien('lingots fusion > pile', M, 'E', head, 'O');
    if (DRY) return;
    const pp = Object.values(pile.poles || {})[0];
    for (const k of ['raffinerie 2', 'pompe 2']) await cable(k, A(k), pp);
  },
  // etape 4 : toles du groupe est depuis la pile unique : le relais du haut de la descente des toles devient un
  // repartiteur (ouest : descente, inchangee ; est : ligne a +1 m le long de y -197 100, au-dessus de la ligne de toles de
  // l'ouest et du couloir, ascenseur de 13 m en x -230 600) ; ligne de toles du groupe est remontee dans l'autre sens
  // (repartiteurs cap 0, alimentes par l'ouest ; le dernier, a l'est : fusionneur).
  async unePile4() {
    etiquettes('circuit:acide-nitrique-ouest', 'role:toles-est');
    if (!st.actors['toles repartiteur est']) {
      const R1 = A('toles bas ligne 1'), at = R1 ? (await call('pose', R1)).location : null;
      const keys = [['links', 'toles bas ligne > 1'], ['links', 'toles bas ligne > 2'], ['actors', 'toles bas ligne 1']];
      console.log('haut de la descente des toles : 3 pieces a remplacer');
      if (DRY) return;
      for (const [t, k] of keys) { if (st[t][k]) { try { await call('dismantle', st[t][k], true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; } delete st[t][k]; } }
      st['toles repartiteur est position'] = { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z) }; save();
      await new Promise((r) => setTimeout(r, 2000));
    }
    const P = st['toles repartiteur est position'];
    const S1 = await build('toles repartiteur est', SPL, P, CAP.N, AIR);
    await lien('toles bas ligne 0 > repartiteur', A('toles bas ligne 0'), 'N', S1, 'S');
    await lien('toles repartiteur > descente', S1, 'O', A('toles bas ligne 2'), 'O', true);
    // ligne de toles du groupe est, dans l'autre sens
    const YT = YB - 1100, ZT = -1200, T = [];
    for (const [k, x] of XE.entries()) T[k] = await build('est toles ' + k, k < 3 ? SPL : MRG, { x: x + 600, y: YT, z: ZT }, k < 3 ? 0 : 90, AIR);
    for (let k = 0; k < 3; k++) await lien('est toles ' + k + ' > ' + (k + 1), T[k], 'E', T[k + 1], 'O');
    for (const k of XE.keys()) await lien('est toles ' + k + ' > melangeur', T[k], 'S', A('est melangeur ' + k), 'Input1', true);
    // relais du bas de la descente : degagement souple seul en cause (ligne d'azote du groupe est), accepte
    await build('toles est 2', MRG, { x: -230600, y: YT, z: ZT }, CAP.E, { ignore: ['FGCDInvalidFloor', SOFT] });
    await trajet('toles est', S1, 'E', [
      { x: P.x + 800, y: YT, z: P.z }, { x: -230600, y: YT, z: P.z }, { x: -230600, y: YT, z: ZT, cote: 'N' },
    ], T[0], 'O', 'E');
  },
  async verifie() {
    let libres = 0;
    for (const [key, a] of Object.entries(st.actors)) {
      const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
      libres += free.length;
      if (free.length) console.log(key.padEnd(34), 'libres :', free.join(' '));
    }
    console.log(Object.keys(st.actors).length, 'pieces,', Object.keys(st.links).length, 'liaisons,', libres, 'connecteurs libres');
  },
};

(async () => {
  // phases separees par des virgules, dans l'ordre (une seule mise en charge de la zone)
  const phases = (process.argv[2] || '').split(',');
  for (const p of phases) if (!PHASES[p]) throw new Error('phase inconnue : ' + p + ' (' + Object.keys(PHASES).join(' | ') + ')');
  // le complexe est a plus d'un kilometre du site nucleaire : zone chargee pendant les phases
  // export : tout le couloir de la cote jusqu'a N211 O96 (sinon : le complexe)
  const zone = phases.includes('export') ? { x0: -248000, y0: -205000, x1: -95000, y1: -190000 }
    : phases.some((p) => /^est/.test(p)) ? { x0: -256000, y0: -203000, x1: -213000, y1: -184000 } : { x0: -256000, y0: -199000, x1: -233000, y1: -186000 };
  const src = phases.every((p) => p === 'verifie') ? null : await require('./tracer').loadArea(zone);
  try { for (const p of phases) { console.log('--- ' + p); await PHASES[p](); } } finally { if (src) await call('streamingSourceRemove', src); }
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
