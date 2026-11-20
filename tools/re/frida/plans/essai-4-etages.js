// Essai d'une bande de raffineries a 4 etages (utilisateur, 16/11/2026 : « est-ce qu'on pourrait envisager d'empiler 4
// rangs de raffineries, y'aurait assez de place pour les pompes a eau ? », puis « teste directement ce layout dans le
// jeu »). Tranche d'une position au nord de la bande 4 de l'atelier de circuits (module-circuits-e126.js), a l'axe d'une
// 5e bande (y -2 919) : une raffinerie de toles (T, cap 180, eau au nord) par etage (0, +32, +64, +96 m), empilees a
// x 1 320, et ce qu'il faut verifier en jeu :
//  - 4 extracteurs cote a cote au pas de 20 m (largeur de leur boite), en un seul alignement sous l'axe ;
//  - colonnes compactes, sans relais B : du relais A (-7 m, 17 m devant l'axe) la colonne entre dans la jonction de la
//    ligne par son cote exterieur (forme en C) ; au-dela de 56 m, relais a +37 / +69 m au meme aplomb ;
//  - pompes : Mk1 basse sur le tuyau extracteur -> relais A, puis une Mk2 par tranche d'environ 45 m ;
//  - eau arrivee a chaque etage (inventaire d'entree des raffineries).
// Colonnes : etage 1 directe (x 1 310) ; etage 2 x 1 330 ; etage 3 x 1 290 ; etage 4 x 1 350.
// usage : node essai-4-etages.js <phase> [--dry]
//   phases : extracteurs | raffineries | lignes | colonnes | pompes | courant | verifie
// Etat : essai-4-etages-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const WATER_VOLUME = PREFIX + 'FGWaterVolume_7';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const REC = {
  refinery: 'Recipe_OilRefinery_C', extractor: 'Recipe_WaterPump_C', junction: 'Recipe_PipelineJunction_Cross_C',
  pipe: 'Recipe_PipelineMK2_C', pump1: 'Recipe_PipelinePump_C', pump2: 'Recipe_PipelinePumpMk2_C',
  pole: 'Recipe_PowerPoleMk3_C', T: 'Recipe_Alternate_SteamedCopperSheet_C',
};
const YT = -291900;
const ETAGES = [0, 3200, 6400, 9600];
const XR = 132000;                       // raffineries
const ZF = 500;                          // lignes d'eau au-dessus de la base de l'etage
const YL = YT - 1400, YA = YT - 1700;    // ligne d'eau (nord), relais A et relais de colonne
const COL = [131000, 133000, 129000, 135000]; // x de la colonne de chaque etage
const EXTS = [129000, 131000, 133000, 135000];

const FILE = path.join(__dirname, 'essai-4-etages-state.json');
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
// Connecteur libre d'une piece tourne vers un point cardinal (E = +X, N = -Y), vers le haut (H) ou le bas (B)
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
// haut = true : point accepte le plus haut de la tranche (pompe au bout de la poussee de l'extracteur)
async function pompe(key, recipe, pipe, zmin, zmax, haut) {
  if (st.actors[key]) return;
  if (!pipe) { console.log(key.padEnd(34), 'saute (tuyau absent)'); return; }
  const w = await pipePoints(pipe), cand = [];
  for (let i = 0; i < w.length - 1; i++) for (let t = 0.05; t < 1; t += 0.05) cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t });
  if (haut) cand.sort((a, b) => b.z - a.z);
  let r = null;
  for (const p of cand.filter((q) => q.z >= zmin && q.z <= zmax)) {
    const t = await call('buildAim', recipe, { x: p.x, y: p.y + 300, z: p.z + 300 }, p, { dryRun: true, onActor: pipe });
    if (t.blocking && t.blocking.length) continue;
    r = DRY ? t : await call('buildAim', recipe, { x: p.x, y: p.y + 300, z: p.z + 300 }, p, { onActor: pipe });
    console.log(key.padEnd(34), 'a', (p.z / 100).toFixed(1), 'm');
    break;
  }
  if (!r) throw new Error(key + ' : aucun point accepte entre ' + zmin / 100 + ' et ' + zmax / 100 + ' m');
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
}
const J = (f, x) => st.actors['etage ' + (f + 1) + ' jonction ' + x / 100];

const PHASES = {
  // pose par un point touche fabrique sur le volume d'eau, sortie au nord (molette 0), 3 m au nord de l'axe
  async extracteurs() {
    etiquettes('circuit:essai-4-etages', 'role:extracteur');
    for (const x of EXTS) {
      const key = 'extracteur ' + x / 100;
      if (st.actors[key]) continue;
      const r = await call('buildAim', REC.extractor, { x, y: YT - 300, z: 1000 }, { x, y: YT - 300, z: -1815 }, { dryRun: DRY, onActor: WATER_VOLUME, scrollRotation: 0 });
      report(key, r);
      if (r.built) { st.actors[key] = r.actor; save(); }
    }
  },

  async raffineries() {
    etiquettes('circuit:essai-4-etages', 'role:raffinerie');
    for (const [f, z] of ETAGES.entries()) {
      const a = await build('raffinerie ' + (f + 1), REC.refinery, { x: XR, y: YT, z }, 180, AIR);
      if (a && !DRY) console.log('  recette', (await call('setRecipe', a, REC.T)).recipe);
    }
  },

  // ligne d'eau de chaque etage : jonction de la colonne et jonction de la raffinerie (x + 2 m, branche au sud)
  async lignes() {
    etiquettes('circuit:essai-4-etages', 'role:eau');
    for (const [f, z] of ETAGES.entries()) {
      const xs = [COL[f], XR + 200];
      for (const x of xs) await build('etage ' + (f + 1) + ' jonction ' + x / 100, REC.junction, { x, y: YL, z: z + ZF }, 0, AIR);
      const [w, e] = xs.sort((a, b) => a - b);
      await link('etage ' + (f + 1) + ' ligne', J(f, e), 'O', J(f, w), 'E');
      await link('etage ' + (f + 1) + ' > raffinerie', J(f, XR + 200), 'S', st.actors['raffinerie ' + (f + 1)], 'PipeInputFactory');
    }
  },

  // etage 1 : colonne directe ; etages 2 a 4 : extracteur -> relais A -> colonne droite -> coude vers la jonction de la
  // ligne (cote exterieur). Relais verticaux (utilisateur, 16/11/2026 : « pourquoi tu mets tes raccords pipe a
  // l'horizontal, tu pourrais les mettre a la verticale ») : jonction inclinee de 90 degres, connecteurs en bas, en haut
  // et sur les cotes nord et sud ; l'eau de l'extracteur entre par le cote sud du relais A, la colonne sort par le haut.
  // Au-dela de 56 m (longueur maximale d'un tuyau), relais verticaux en ligne a +37 / +69 m.
  async colonnes() {
    etiquettes('circuit:essai-4-etages', 'role:eau');
    const ext = (x) => st.actors['extracteur ' + x / 100];
    const VERT = Object.assign({ pitch: 90 }, AIR);
    await link('colonne 1', ext(COL[0]), 'FGPipeConnectionFactory', J(0, COL[0]), 'S');
    for (const f of [1, 2, 3]) {
      const x = COL[f], A = await build('etage ' + (f + 1) + ' relais A', REC.junction, { x, y: YA, z: -700 }, 0, VERT);
      await link('etage ' + (f + 1) + ' extracteur > A', ext(x), 'FGPipeConnectionFactory', A, 'S');
      let bas = A, nom = 'A';
      for (const z of [3700, 6900].slice(0, f - 1)) {
        const R = await build('etage ' + (f + 1) + ' relais ' + z / 100, REC.junction, { x, y: YA, z }, 0, VERT);
        await link('colonne ' + (f + 1) + ' ' + nom + ' > ' + z / 100, bas, 'H', R, 'B');
        bas = R; nom = String(z / 100);
      }
      await link('colonne ' + (f + 1) + ' ' + nom + ' > ligne', bas, 'H', J(f, x), 'N');
    }
  },

  // Une pompe pousse l'eau a sa hauteur de refoulement au-dessus d'elle-meme (extracteur 10 m, Mk1 20 m, Mk2 50 m), sans
  // cumul : chaque pompe doit etre a portee de la precedente (utilisateur, 16/11/2026 : « t'as besoin de mettre autant de
  // pompes ? »). Etage 1 : Mk1 basse. Etages 2 a 4 : Mk2 au plus haut du tuyau extracteur -> relais A, sous -6 m (sortie
  // de l'extracteur a -14,9 m, poussee jusqu'a -4,9 m), qui monte l'eau a +43 m ; etage 3 : une Mk2 entre +25 et +32 m
  // (jusqu'a +75 / +82 m) ; etage 4 : la meme, puis une Mk2 entre +55 et +65 m (jusqu'a +105 / +115 m). 7 pompes.
  async pompes() {
    etiquettes('circuit:essai-4-etages', 'role:pompe');
    const L = (k) => st.links[k];
    await pompe('pompe colonne 1', REC.pump1, L('colonne 1'), -1300, -600);
    for (const f of [2, 3, 4]) await pompe('pompe ' + f + ' bas', REC.pump2, L('etage ' + f + ' extracteur > A'), -900, -600, true);
    for (const f of [3, 4]) await pompe('pompe ' + f + ' milieu', REC.pump2, L('colonne ' + f + ' A > 37'), 2500, 3200);
    await pompe('pompe 4 haut', REC.pump2, L('colonne 4 37 > 69'), 5500, 6500);
  },

  // poteaux Mk3 a 18 m au nord de l'axe (1 m au-dela des colonnes, entre elles), a 0 et +64 m, a x 1 300 et 1 340 ;
  // arrivee depuis le poteau Q01 de la bande 4
  async courant() {
    etiquettes('circuit:essai-4-etages', 'role:courant');
    const P = {};
    for (const x of [130000, 134000]) for (const z of [0, 6400]) P[x + ' ' + z] = await build('poteau ' + x / 100 + ' ' + z / 100, REC.pole, { x, y: YT - 1800, z }, 0, AIR);
    if (DRY) return;
    const q01 = st.q01 || (st.q01 = JSON.parse(fs.readFileSync(path.join(__dirname, 'module-circuits-e126-state.json'), 'utf8')).actors['poteau b4 Q01']);
    const conso = Object.entries(st.actors).filter(([k]) => /^(extracteur|pompe|raffinerie)/.test(k));
    const plan = [[q01, P['130000 0']], [P['130000 0'], P['134000 0']], [P['134000 0'], P['134000 6400']], [P['134000 6400'], P['130000 6400']]];
    for (const [k, a] of conso) {
      const pose = (await call('pose', a)).location, hi = pose.z >= 3000 ? 6400 : 0, xx = pose.x < XR ? 130000 : 134000;
      plan.push([P[xx + ' ' + hi], a, k]);
    }
    for (const [a, b, k] of plan) {
      const wk = short(a) + ' > ' + (k || short(b));
      if (st.wires[wk]) continue;
      const r = await call('wire', a, b, {});
      report('cable ' + wk, r);
      if (r.built) { st.wires[wk] = r.actor || true; save(); }
    }
  },

  // ecart des colonnes au-dela du relais A, et eau arrivee dans chaque raffinerie
  async verifie() {
    for (const [k, p] of Object.entries(st.links).filter(([k]) => /^colonne/.test(k))) {
      // une pompe posee sur un tuyau le remplace par deux troncons : l'ancien acteur n'existe plus
      const w = await pipePoints(p).catch(() => null);
      if (!w) { console.log(k.padEnd(24), 'coupe par sa pompe'); continue; }
      const ys = w.map((q) => q.y / 100), xs = w.map((q) => q.x / 100), zs = w.map((q) => q.z / 100);
      console.log(k.padEnd(24), 'y', Math.min(...ys).toFixed(1) + '..' + Math.max(...ys).toFixed(1), 'x', Math.min(...xs).toFixed(1) + '..' + Math.max(...xs).toFixed(1), 'z', Math.min(...zs).toFixed(0) + '..' + Math.max(...zs).toFixed(0));
    }
    for (const f of [1, 2, 3, 4]) {
      const a = st.actors['raffinerie ' + f]; if (!a) continue;
      const d = await call('dump', a, 1, 2, ['mInputInventory']);
      const inv = await call('dump', d.mInputInventory, 4, 20, ['mInventoryStacks']);
      const eau = (inv.mInventoryStacks || []).filter((s) => /Water/.test(String(s.Item && s.Item.ItemClass))).reduce((t, s) => t + s.NumItems, 0);
      console.log('raffinerie ' + f, 'eau en entree', eau / 1000, 'm3');
    }
  },
};

(async () => {
  const phase = process.argv[2];
  if (!PHASES[phase]) { console.log('phases :', Object.keys(PHASES).join(' | ')); process.exit(1); }
  await PHASES[phase]();
  process.exit(0);
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
