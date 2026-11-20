// Essai d'une bande de raffineries de fer sur 8 etages (utilisateur, 16/11/2026 : « tu veux dire qu'en optimisant le
// layout des extracteurs d'eau on peut monter a 8 etages de raffineries ? », puis « ok on essaye 8 »). Sous une bande,
// un seul alignement d'extracteurs (20 m de large, 120 m3/min) donne 6 m3/min par metre : 4 etages de fer pur (6,3 a
// 95 %). Deux alignements dos a dos doublent l'eau : extracteurs du nord a 14 m de l'axe, sortie au nord (corps de 0,7 a
// 19,4 m de l'axe, boite relevee en jeu) ; ceux du sud a 14 m, sortie au sud. Chaque cote nourrit 4 etages, qui
// alternent de sens : impairs (0, +64, +128, +192 m) entrees au sud (cap 0), pairs (+32, +96, +160, +224 m) entrees
// au nord (cap 180).
// Tranche d'une position au nord de l'atelier de circuits (axe y -2 840, raffinerie x 1 330, extracteurs x 1 320) :
//  - une raffinerie de lingots de fer pur par etage ;
//  - de chaque cote : extracteur -> 2,2 m -> cote du relais A vertical (z -14,9, 21,8 m de l'axe) -> colonne droite
//    (relais verticaux a chaque hauteur de ligne, +5 a +197 m) -> cote du relais vers la ligne des etages de ce cote ;
//    coude dans la jonction de la ligne du dernier etage ;
//  - pompes Mk2 en relais, chacune sous la portee de la precedente (marge 5 m), jusqu'au dernier etage du cote ;
//  - courant : 4 poteaux Mk3 dans le plan de la colonne sud (0, +64, +128, +192 m), arrivee du poteau W2 de la bande 2.
// usage : node essai-8-etages.js <phase> [--dry]
//   phases : extracteurs | raffineries | lignes | colonnes | pompes | courant | verifie
// Etat : essai-8-etages-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const WATER_VOLUME = PREFIX + 'FGWaterVolume_7';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const VERT = Object.assign({ pitch: 90 }, AIR);
const REC = {
  refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C', junction: 'Recipe_PipelineJunction_Cross_C',
  pipe: 'Recipe_PipelineMK2_C', pump2: 'Recipe_PipelinePumpMk2_C', pole: 'Recipe_PowerPoleMk3_C',
  fer: 'Recipe_Alternate_PureIronIngot_C',
};
const YT = -284000, XR = 133000, XC = 132000;
const ETAGES = [0, 3200, 6400, 9600, 12800, 16000, 19200, 22400];
const COTE = (f) => (f % 2 === 0 ? 'sud' : 'nord');            // cote des entrees de l'etage f (0 = etage 1)
const S = { sud: 1, nord: -1 };
const ZF = 500;                                                  // lignes d'eau au-dessus de la base de l'etage
const Y_LIGNE = 1400, Y_COL = 2180, Z_A = -1490;                 // ligne, colonne (relais), relais A (sortie extracteur)
const NIVEAUX = ETAGES.map((z) => z + ZF);                       // relais de colonne a chaque hauteur de ligne

const FILE = path.join(__dirname, 'essai-8-etages-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };

function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(34), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || {}));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
const CARD = { N: { x: 0, y: -1, z: 0 }, S: { x: 0, y: 1, z: 0 }, E: { x: 1, y: 0, z: 0 }, O: { x: -1, y: 0, z: 0 }, H: { x: 0, y: 0, z: 1 }, B: { x: 0, y: 0, z: -1 } };
async function libre(actor, d) {
  const v = CARD[d], list = (await call('connections', actor)).filter((c) => !c.connected && c.normal);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y + (c.normal.z || 0) * v.z;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function link(key, from, fromName, to, toName) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(34), 'saute (bout absent)'); return null; }
  const fn = CARD[fromName] ? await libre(from, fromName) : fromName, tn = CARD[toName] ? await libre(to, toName) : toName;
  const r = await call('belt', REC.pipe, from, fn, { path: to, name: tn }, { dryRun: DRY });
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
async function pipePoints(pipe) {
  const pose = await call('pose', pipe);
  const pts = (await call('dump', pipe, 3, 30, ['mSplineData'])).mSplineData;
  const yaw = pose.rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = pose.location;
  return pts.map((p) => ({ x: o.x + p.Location.X * c - p.Location.Y * s, y: o.y + p.Location.X * s + p.Location.Y * c, z: o.z + p.Location.Z }));
}
// Pompe Mk2 au point accepte le plus haut d'un tuyau entre zmin et zmax ; null si aucun
async function pompeHaut(key, pipe, zmin, zmax) {
  const w = await pipePoints(pipe), cand = [];
  for (let i = 0; i < w.length - 1; i++) for (let t = 0.05; t < 1; t += 0.05) cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t });
  cand.sort((a, b) => b.z - a.z);
  for (const p of cand.filter((q) => q.z >= zmin && q.z <= zmax)) {
    const aim = [{ x: p.x, y: p.y + 300, z: p.z + 300 }, p];
    const t = await call('buildAim', REC.pump2, aim[0], aim[1], { dryRun: true, onActor: pipe });
    if (t.blocking && t.blocking.length) continue;
    const r = DRY ? t : await call('buildAim', REC.pump2, aim[0], aim[1], { onActor: pipe });
    console.log(key.padEnd(34), 'a', (p.z / 100).toFixed(1), 'm');
    report(key, r);
    if (r.built) { st.actors[key] = r.actor; st.pompesZ = st.pompesZ || {}; st.pompesZ[key] = p.z; save(); }
    return p.z;
  }
  return null;
}
const ligne = (f) => 'etage ' + (f + 1);
const J = (f, x) => st.actors[ligne(f) + ' jonction ' + x / 100];
const colonne = (cote) => {
  const fs_ = ETAGES.map((_, f) => f).filter((f) => COTE(f) === cote);
  const top = ETAGES[fs_[fs_.length - 1]] + ZF;
  return { etages: fs_, top, niveaux: NIVEAUX.filter((z) => z < top), taps: fs_.slice(0, -1).map((f) => ETAGES[f] + ZF) };
};

const PHASES = {
  // dos a dos, meme x : nord a y -14 (sortie au nord, molette 0), sud a y +14 (sortie au sud, molette 180)
  async extracteurs() {
    etiquettes('circuit:essai-8-etages', 'role:extracteur');
    for (const cote of ['nord', 'sud']) {
      const key = 'extracteur ' + cote;
      if (st.actors[key]) continue;
      const y = YT + 1400 * S[cote];
      const r = await call('buildAim', REC.extractor, { x: XC, y, z: 1000 }, { x: XC, y, z: -1815 }, { dryRun: DRY, onActor: WATER_VOLUME, scrollRotation: cote === 'sud' ? 180 : 0 });
      report(key, r);
      if (r.built) { st.actors[key] = r.actor; save(); }
    }
  },

  async raffineries() {
    etiquettes('circuit:essai-8-etages', 'role:raffinerie');
    for (const [f, z] of ETAGES.entries()) {
      const a = await build('raffinerie ' + (f + 1), REC.refinery, { x: XR, y: YT, z }, COTE(f) === 'sud' ? 0 : 180, AIR);
      if (a && !DRY) console.log('  recette', (await call('setRecipe', a, REC.fer)).recipe);
    }
  },

  // ligne d'eau de chaque etage, du cote de ses entrees : jonction de la colonne (x 1 320) et de la raffinerie (2 m a
  // l'ouest au sud, a l'est au nord), branche vers l'axe
  async lignes() {
    etiquettes('circuit:essai-8-etages', 'role:eau');
    for (const [f, z] of ETAGES.entries()) {
      const cote = COTE(f), xr = XR + (cote === 'sud' ? -200 : 200), y = YT + Y_LIGNE * S[cote];
      for (const x of [XC, xr]) await build(ligne(f) + ' jonction ' + x / 100, REC.junction, { x, y, z: z + ZF }, 0, AIR);
      await link(ligne(f) + ' ligne', J(f, xr), 'O', J(f, XC), 'E');
      await link(ligne(f) + ' > raffinerie', J(f, xr), cote === 'sud' ? 'N' : 'S', st.actors['raffinerie ' + (f + 1)], 'PipeInputFactory');
    }
  },

  async colonnes() {
    etiquettes('circuit:essai-8-etages', 'role:eau');
    for (const cote of ['sud', 'nord']) {
      const s = S[cote], vers = s > 0 ? 'N' : 'S', dehors = s > 0 ? 'S' : 'N', { top, niveaux, taps } = colonne(cote);
      const y = YT + Y_COL * s, R = [];
      R.push(await build(cote + ' relais A', REC.junction, { x: XC, y, z: Z_A }, 0, VERT));
      await link(cote + ' extracteur > A', st.actors['extracteur ' + cote], 'FGPipeConnectionFactory', R[0], vers);
      let prec = 'A';
      for (const z of niveaux) {
        const r = await build(cote + ' relais ' + z / 100, REC.junction, { x: XC, y, z }, 0, VERT);
        await link(cote + ' ' + prec + ' > ' + z / 100, R[R.length - 1], 'H', r, 'B');
        R.push(r); prec = String(z / 100);
        if (taps.includes(z)) {
          const f = ETAGES.findIndex((e) => e + ZF === z);
          await link(cote + ' > ' + ligne(f), r, vers, J(f, XC), dehors);
        }
      }
      const f = ETAGES.findIndex((e) => e + ZF === top);
      await link(cote + ' > ' + ligne(f), R[R.length - 1], 'H', J(f, XC), dehors);
    }
  },

  // Mk2 en relais : chacune au point accepte le plus haut sous la portee de la precedente (portee = position + 50 m,
  // marge 5 m) ; la premiere sous la poussee de l'extracteur (sortie -14,9 m + 10 m), jusqu'a depasser le dernier etage
  async pompes() {
    etiquettes('circuit:essai-8-etages', 'role:pompe');
    for (const cote of ['sud', 'nord']) {
      const { top, niveaux } = colonne(cote);
      const tuyaux = [];
      let prec = 'A';
      for (const z of niveaux) { tuyaux.push({ key: cote + ' ' + prec + ' > ' + z / 100, z0: (prec === 'A' ? Z_A : Number(prec) * 100) + 100, z1: z - 100 }); prec = String(z / 100); }
      const f = ETAGES.findIndex((e) => e + ZF === top);
      tuyaux.push({ key: cote + ' > ' + ligne(f), z0: Number(prec) * 100 + 100, z1: top });
      let portee = Z_A + 1000, bas = Z_A, n = 0;
      while (portee < top + 300) {
        n++;
        const key = cote + ' pompe ' + n;
        if (st.actors[key]) { bas = st.pompesZ[key]; portee = bas + 5000; continue; }
        const zmax = portee - 500;
        let z = null;
        for (const t of [...tuyaux].reverse().filter((u) => u.z0 <= zmax && u.z1 > bas + 200)) {
          if (!st.links[t.key]) continue;
          z = await pompeHaut(key, st.links[t.key], bas + 200, zmax);
          if (z !== null) break;
        }
        if (z === null) throw new Error(key + ' : aucun point accepte sous ' + zmax / 100 + ' m');
        if (DRY) return;
        bas = z; portee = z + 5000;
      }
      console.log(cote, ':', n, 'pompes, portee', portee / 100, 'm pour une ligne a', top / 100, 'm');
    }
  },

  async courant() {
    etiquettes('circuit:essai-8-etages', 'role:courant');
    const P = [];
    for (const z of [0, 6400, 12800, 19200]) P.push(await build('poteau ' + z / 100, REC.pole, { x: XC + 2000, y: YT + Y_COL, z }, 0, AIR));
    if (DRY) return;
    const W2 = JSON.parse(fs.readFileSync(path.join(__dirname, 'module-circuits-e126-state.json'), 'utf8')).actors['poteau b2 W2'];
    const plan = [[W2, P[0], 'arrivee'], [P[0], P[1]], [P[1], P[2]], [P[2], P[3]]];
    for (const [k, a] of Object.entries(st.actors).filter(([k]) => /^(extracteur|raffinerie|.* pompe )/.test(k))) {
      const z = (await call('pose', a)).location.z;
      plan.push([P[Math.max(0, Math.min(3, Math.round(z / 6400)))], a, k]);
    }
    for (const [a, b, k] of plan) {
      const wk = short(a) + ' > ' + (k || short(b));
      if (st.wires[wk]) continue;
      const r = await call('wire', a, b, {});
      report('cable ' + wk, r);
      if (r.built) { st.wires[wk] = r.actor || true; save(); }
    }
  },

  // eau dans chaque raffinerie, et extracteurs
  async verifie() {
    for (const cote of ['nord', 'sud']) { const m = await call('machine', st.actors['extracteur ' + cote]); console.log('extracteur', cote, Math.round(m.productivity * 100) + ' %'); }
    for (const [f] of ETAGES.entries()) {
      const a = st.actors['raffinerie ' + (f + 1)]; if (!a) continue;
      const d = await call('dump', a, 1, 2, ['mInputInventory']);
      const inv = await call('dump', d.mInputInventory, 4, 20, ['mInventoryStacks']);
      const eau = (inv.mInventoryStacks || []).filter((s) => /Water/.test(String(s.Item && s.Item.ItemClass))).reduce((t, s) => t + s.NumItems, 0);
      console.log('raffinerie ' + (f + 1), '(' + COTE(f) + ', +' + ETAGES[f] / 100 + ' m)', 'eau', eau / 1000, 'm3');
    }
  },
};

(async () => {
  const phase = process.argv[2];
  if (!PHASES[phase]) { console.log('phases :', Object.keys(PHASES).join(' | ')); process.exit(1); }
  await PHASES[phase]();
  process.exit(0);
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
