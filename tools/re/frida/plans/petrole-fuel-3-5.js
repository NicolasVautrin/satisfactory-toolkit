// Petrole des modules de carburant 3, 4 et 5 (utilisateur, 13/11/2026 : « on va s'occuper des 3 autres modules de fuel »,
// « on commence par le petrole », modules « derriere les modules 1 & 2 au nord »). Besoin, recettes lues en jeu : 390 m3/min
// par module (14 raffineries de residu lourd, 30 m3/min a 100 %, a 87,5 / 93,75 %), 1 170 pour les trois ; marge du
// reseau des modules 1 et 2 ~420 (deux pompes pures, 1 200 pour 780). Pompes sur les gisements libres les plus proches,
// au sud de la zone, au ras de l'eau (extracteur : 2 m3/s a 100 % sur un gisement normal ; 250 % : impur 150, normal 300) :
//  - groupe ouest : 14_609 (normal), 25_98 (impur), 24_97 (impur) -> 600 m3/min, un tuyau Mk2 ;
//  - groupe est : 29_102 (normal), 23_96 (impur) -> 450 m3/min, un tuyau Mk2.
// Pose comme petrochimie-alu.js (puits) : visee verticale sur le gisement, zone chargee en jeu le temps de la pose (gisement
// loin du joueur), 3 eclats, 250 %.
// Lignes (meme montage que les petroles A et B des modules 1 et 2, couloir-est.js) : jonctions en relais en l'air a -3,5 m
// au-dessus de la mer, tuyaux droits de 50 m au plus :
//  - collecteurs : un par groupe (jonction a -13 m), les pompes y arrivent par le cote tourne vers elles ;
//  - C (groupe ouest) et D (groupe est) : diagonale du collecteur au coin du couloir (x 781 et 787, y -2 405), puis vers le
//    nord aux y des relais des lignes A et B, sous la voie basse (rails a +3 m), jusqu'au pied de la colonne du couloir
//    est : jonction C a l'etage 2 (+0,75 m), D a l'etage 5 (+6,75 m) ; la colonne elle-meme est la phase colonne.
//  - colonne : du pied aux supports de son etage, c0 a c6 (supports ajoutes par couloir-est.js colonnes), bout libre en c6 ;
//  - surpresseurs : pompe Mk1 sur la montee du pied de chaque ligne (comme A et B) ; relanceD : pompe Mk1 au bas de la
//    premiere montee de D, bloquee sans elle.
// node petrole-fuel-3-5.js pompes|orienter|collecteurs|lignes|colonne|surpresseurs|relanceD [--dry]
//   etat : petrole-fuel-3-5-state.json (non versionne)
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2), phase = argv[0], DRY = argv.includes('--dry');
const FILE = path.join(__dirname, 'petrole-fuel-3-5-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const own = (v) => String(v || '').slice(0, String(v || '').lastIndexOf('.'));

// cap : sortie de la pompe vers son collecteur (scrollRotation de la pose : 0 sortie au sud, 90 a l'ouest, 180 au nord,
// 270 a l'est, releve sur les puits de petrochimie-alu.js) ; poteau : celui qui l'alimente (cables du 13/11/2026)
const GISEMENTS = [
  { id: '14_609', groupe: 'ouest', cap: 180, poteau: PRE + 'Build_PowerPoleMk1_C_2146467801' },
  { id: '25_98', groupe: 'ouest', cap: 180, poteau: PRE + 'Build_PowerPoleMk1_C_2146583794' },
  { id: '24_97', groupe: 'ouest', cap: 270, poteau: 'poteau 24_97' },
  { id: '29_102', groupe: 'est', cap: 180, poteau: PRE + 'Build_PowerPoleMk1_C_2146585647' },
  { id: '23_96', groupe: 'est', cap: 180, poteau: PRE + 'Build_PowerPoleMk2_C_2146874150' },
];
const NOM_CAP = { 0: 'sud', 90: 'ouest', 180: 'nord', 270: 'est' };

// --- geometrie des lignes (uu) ------------------------------------------------------------------------------------------
const REC = { pipe: 'Recipe_PipelineMK2_C', junction: 'Recipe_PipelineJunction_Cross_C', pump2: 'Recipe_PipelinePumpMk2_C' };
const SOFT = 'FGCDEncroachingSoftClearance', AIR = 'FGCDInvalidFloor';
const PLAT = { O: 'Connection0', E: 'Connection1', S: 'Connection2', N: 'Connection3' };   // jonction a plat, cap 0
const ZJ = -1300, ZL = -350;                     // collecteurs ; lignes (au-dessus de la ligne B a -7 m, sous les rails a +3 m)
// couloir est (couloir-est.js) : colonne x 752, c0 a y -2 710 ; accroche du support d'etage e : -5 m + 2 m (e - 1) + 3,75 m
const XC = 75200, YC0 = -271000, zSup = (e) => -500 + 200 * (e - 1) + 375;
const YRELAIS = [-240500, -245000, -249500, -254000, -258500, -263000];   // relais des lignes A et B le long de x 776
const COLLECTEURS = {
  // nom : position ; arrivees : [pompe ou relais, cote de la jonction] ; relais de l'arrivee depuis la pompe
  W: { at: { x: 26598, y: -197500, z: ZJ } },
  E: { at: { x: 52471, y: -204500, z: ZJ } },
};
const ARRIVEES = [
  { pompe: '14_609', vers: 'W', cote: 'S', relais: [] },
  { pompe: '24_97', vers: 'W', cote: 'O', relais: [{ x: 21357, y: -197500 }] },
  { pompe: '25_98', vers: 'W', cote: 'E', relais: [{ x: 29991, y: -192200 }, { x: 29991, y: -197500 }] },
  { pompe: '29_102', vers: 'E', cote: 'S', relais: [] },
  { pompe: '23_96', vers: 'E', cote: 'E', relais: [{ x: 57144, y: -197000 }, { x: 57144, y: -202000 }, { x: 57144, y: -204500 }] },
];
const LIGNES = {
  C: { depuis: 'W', xc: 78100, pied: { x: 78100, y: -268000, z: zSup(2) }, etage: 2 },
  D: { depuis: 'E', xc: 78700, pied: { x: 78400, y: -267200, z: zSup(5) }, etage: 5 },
};

// --- outils ---------------------------------------------------------------------------------------------------------------
st.pieces = st.pieces || {};
function report(key, r) {
  console.log(key.padEnd(30), r.built ? 'construit ' + short(r.actor) : DRY ? 'essai' : 'NON construit',
    r.blocking && r.blocking.length ? JSON.stringify(r.blocking) : '', r.snapped && r.snapped.some((s) => s === null) ? 'BOUT NON ACCROCHE' : '');
}
const autorises = (b) => (b || []).filter((d) => d !== SOFT && d !== AIR);
async function piece(key, recipe, at, yaw) {
  if (st.pieces[key]) return st.pieces[key];
  const pre = await call('build', recipe, at, yaw, { ignore: [AIR, SOFT], dryRun: true });
  if (autorises(pre.blocking).length || DRY) { report(key, pre); if (!DRY) throw new Error(key + ' : refuse'); return 'PLAN:' + key; }
  const r = await call('build', recipe, at, yaw, { ignore: [AIR, SOFT] });
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  st.pieces[key] = r.actor; save();
  return r.actor;
}
async function lien(key, from, to) {
  if (st.links[key]) return st.links[key];
  if (!from.path || !to.path || from.path.startsWith('PLAN:') || to.path.startsWith('PLAN:')) { console.log(key.padEnd(30), 'saute (bout a poser)'); return null; }
  const pre = await call('belt', REC.pipe, from.path, from.name, to, { dryRun: true });
  if (autorises(pre.blocking).length || DRY) { report(key, pre); if (!DRY) throw new Error(key + ' : refuse'); return null; }
  const r = await call('belt', REC.pipe, from.path, from.name, to, { ignore: [SOFT] });
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit');
  if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
  st.links[key] = r.actor; save();
  await sleep(200);
  return r.actor;
}
// cote d'une jonction a plat (cap 0) tourne vers un point
const cote = (p, q) => (Math.abs(q.x - p.x) > Math.abs(q.y - p.y) ? (q.x > p.x ? 'E' : 'O') : (q.y > p.y ? 'S' : 'N'));
// zone chargee en jeu le temps de la pose (pieces loin du joueur) : sources de streaming le long des points
async function charger(pts) {
  const src = await call('streamingSourceAdd', pts.map((p) => ({ x: p.x, y: p.y, z: (p.z || ZL) + 300 })));
  for (let t = 0; t < 60; t++) { await sleep(2000); if ((await call('streamingSources', {})).every((s) => s.completed)) break; }
  return src;
}
// points de la ligne : diagonale du collecteur au coin (pas de 50 m au plus), puis le nord aux y des relais A et B
function points(L) {
  const a = COLLECTEURS[L.depuis].at, coin = { x: L.xc, y: YRELAIS[0], z: ZL };
  const dx = coin.x - a.x, dy = coin.y - a.y, len = Math.hypot(dx, dy), n = Math.ceil(len / 4800), cap = Math.atan2(dy, dx) * 180 / Math.PI;
  const pts = [];
  for (let i = 1; i < n; i++) pts.push({ x: Math.round(a.x + dx * i / n), y: Math.round(a.y + dy * i / n), z: ZL, cap, diag: true });
  pts.push(Object.assign({}, coin, { cap: 0 }));
  for (const y of YRELAIS.slice(1)) pts.push({ x: L.xc, y, z: ZL, cap: 0 });
  return pts;
}

const PHASES = {
  // collecteurs et arrivees des pompes : relais a -13 m, chaque arrivee par le cote du collecteur tourne vers elle
  async collecteurs() {
    const src = await charger([...Object.values(COLLECTEURS).map((c) => c.at), ...ARRIVEES.flatMap((a) => a.relais)]);
    try {
      etiquettes('circuit:petrole-fuel-3-5', 'role:collecteur');
      for (const [k, c] of Object.entries(COLLECTEURS)) await piece('collecteur ' + k, REC.junction, c.at, 0);
      etiquettes('circuit:petrole-fuel-3-5', 'role:arrivee');
      for (const a of ARRIVEES) {
        const pompe = st.actors['pompe ' + a.pompe];
        let prev = { path: pompe, name: 'FGPipeConnectionFactory' };
        let prevP = (await call('connections', pompe)).find((c) => /Pipe/.test(c.name)).location;
        for (const [i, r] of a.relais.entries()) {
          const at = { x: r.x, y: r.y, z: ZJ };
          const J = await piece('relais ' + a.pompe + ' ' + i, REC.junction, at, 0);
          await lien(a.pompe + ' > ' + i, prev, { path: J, name: PLAT[cote(at, prevP)] });
          const q = a.relais[i + 1] || COLLECTEURS[a.vers].at;
          prev = { path: J, name: PLAT[cote(at, q)] }; prevP = at;
        }
        await lien(a.pompe + ' > collecteur ' + a.vers, prev, { path: st.pieces['collecteur ' + a.vers] || 'PLAN:', name: PLAT[a.cote] });
      }
    } finally { etiquettes(); await call('streamingSourceRemove', src); }
  },

  // lignes C et D : diagonale (jonctions tournees dans la marche, entree Connection0, sortie Connection1), coin, nord le
  // long du couloir, jonction du pied a l'etage de la colonne (entree sud)
  async lignes() {
    const tout = Object.values(LIGNES).flatMap((L) => [COLLECTEURS[L.depuis].at, ...points(L), L.pied]);
    const src = await charger(tout.filter((_, i) => i % 4 === 0 || i === tout.length - 1));
    try {
      for (const [nom, L] of Object.entries(LIGNES)) {
        etiquettes('circuit:petrole-fuel-3-5', 'role:ligne', 'ligne:' + nom);
        const pts = points(L);
        let prev = { path: st.pieces['collecteur ' + L.depuis] || 'PLAN:', name: PLAT.N }, prevP = COLLECTEURS[L.depuis].at;
        for (const [i, p] of pts.entries()) {
          const J = await piece('ligne ' + nom + ' ' + i, REC.junction, { x: p.x, y: p.y, z: p.z }, p.cap);
          await lien(nom + ' > ' + i, prev, { path: J, name: p.diag ? PLAT.O : PLAT[cote(p, prevP)] });
          const q = pts[i + 1] || L.pied;
          prev = { path: J, name: p.diag ? PLAT.E : PLAT[cote(p, q)] }; prevP = p;
        }
        const P = await piece('pied ' + nom, REC.junction, L.pied, 0);
        await lien(nom + ' > pied', prev, { path: P, name: PLAT.S });
      }
    } finally { etiquettes(); await call('streamingSourceRemove', src); }
  },

  // colonne du couloir est : du pied (sortie nord) aux supports de son etage, c0 a c6 ; bout libre en c6, en attente des
  // modules 3 a 5 (prise devant chaque module quand il sera pose, comme les prises des modules 1 et 2)
  async colonne() {
    const ce = JSON.parse(fs.readFileSync(path.join(__dirname, 'couloir-est-state.json'), 'utf8'));
    const src = await charger([{ x: XC, y: YC0 }, { x: XC, y: YC0 - 12000 }, { x: XC, y: YC0 - 24000 }]);
    try {
      for (const [nom, L] of Object.entries(LIGNES)) {
        etiquettes('circuit:petrole-fuel-3-5', 'role:colonne', 'ligne:' + nom);
        let prev = { path: st.pieces['pied ' + nom] || 'PLAN:', name: PLAT.N };
        for (let j = 0; j <= 6; j++) {
          const s = (ce.supports['c' + j] || [])[L.etage - 1];
          if (!s) throw new Error('support c' + j + ' etage ' + L.etage + ' absent (node couloir-est.js colonnes)');
          const t = await lien(nom + ' > c' + j, prev, { path: s, name: 'SnapOnly0' });
          prev = { path: t || 'PLAN:', name: 'PipelineConnection1' };
        }
      }
    } finally { etiquettes(); await call('streamingSourceRemove', src); }
  },

  // pompes de tuyau Mk1 sur les montees du pied (de -3,5 m aux etages 2 et 5), comme les montees des petroles A et B
  // (couloir-est.js) ; courant par le poteau 2144800362 (723 ; -2 628 ; -17 m, circuit 4, 2 places libres)
  async surpresseurs() {
    const POTEAU = PRE + 'Build_PowerPoleMk1_C_2144800362';
    const src = await charger([LIGNES.C.pied, LIGNES.D.pied]);
    try {
      for (const nom of Object.keys(LIGNES)) {
        const key = 'pompe tuyau ' + nom, pipe = st.links[nom + ' > pied'];
        if (!st.pieces[key]) {
          const pose = await call('pose', pipe), pts = (await call('dump', pipe, 3, 30, ['mSplineData'])).mSplineData;
          const yaw = pose.rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = pose.location;
          const w = pts.map((p) => ({ x: o.x + p.Location.X * c - p.Location.Y * s, y: o.y + p.Location.X * s + p.Location.Y * c, z: o.z + p.Location.Z }));
          // points le long du tuyau, du milieu vers les bouts
          const cand = [];
          for (let i = 0; i < w.length - 1; i++) for (let t = 0; t < 1; t += 0.1) cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t, f: (i + t) / (w.length - 1) });
          cand.sort((a, b) => Math.abs(a.f - 0.5) - Math.abs(b.f - 0.5));
          etiquettes('circuit:petrole-fuel-3-5', 'role:pompe-tuyau', 'ligne:' + nom);
          for (const p of cand.filter((q) => q.f > 0.15 && q.f < 0.85)) {
            const pre = await call('buildAim', 'Recipe_PipelinePump_C', { x: p.x, y: p.y + 300, z: p.z + 300 }, p, { dryRun: true, onActor: pipe });
            if (pre.blocking && pre.blocking.length) continue;
            if (DRY) { console.log(key.padEnd(30), 'essai a', (p.z / 100).toFixed(1), 'm'); break; }
            const r = await call('buildAim', 'Recipe_PipelinePump_C', { x: p.x, y: p.y + 300, z: p.z + 300 }, p, { onActor: pipe });
            report(key, r);
            if (r.built) { st.pieces[key] = r.actor; save(); break; }
          }
          etiquettes();
          if (!st.pieces[key]) { if (!DRY) throw new Error(key + ' : aucun point accepte'); continue; }
        }
        const cs = await call('connections', st.pieces[key]);
        console.log(key.padEnd(30), cs.filter((x) => /Pipe/.test(x.name)).map((x) => x.name + ' z ' + Math.round(x.location.z / 10) / 10 + ' -> ' + short(String(x.to || '').split('.').slice(0, -1).join('.'))).join(' | '));
        if (st.wires[key]) continue;
        const wr = await call('wire', POTEAU, st.pieces[key], {});
        console.log('cable ' + key, wr.built ? 'ok' : 'NON ' + JSON.stringify(wr).slice(0, 150));
        if (wr.built) { st.wires[key] = wr.actor || true; save(); await call('tags', wr.actor, ['plan:petrole-fuel-3-5', 'circuit:petrole-fuel-3-5']).catch(() => {}); }
      }
    } finally { await call('streamingSourceRemove', src); }
  },

  // pompe de tuyau Mk1 au bas de la premiere montee de D (collecteur E a -13 m -> ligne a -3,5 m) : apres la pose, les
  // pompes du groupe est restaient a 0 %, tuyaux pleins jusqu'au collecteur et premier troncon de D bloque a 89 %
  // (diag-tuyaux.js, 13/11/2026) ; la ligne C, meme montee, coulait. Courant : poteau P1 de la pompe 23_96 (courant.js).
  // meme pompe sur C (utilisateur, 14/11/2026 : « je pense qu'il manque une pompe pour le petrole ») : une fois le module 3
  // raccorde, la colonne s'est videe vers lui ; tout C plein jusqu'au dernier relais (-3,5 m), montee du pied (vers la pompe
  // du pied, -1,5 m) a 38 % sans debit, pompes du groupe ouest a 0 % : la poussee des pompes de gisement ne monte pas plus
  // haut que les relais. Courant : poteau 2146467801 (8 m du collecteur W).
  async relanceC() { await PHASES.relance('C', 'W', PRE + 'Build_PowerPoleMk1_C_2146467801'); },
  async relanceD() { await PHASES.relance('D', 'E', PRE + 'Build_PowerPoleMk2_C_2146874170'); },
  async relance(nom, coll, POTEAU) {
    if (!nom) throw new Error('relance : passer par relanceC ou relanceD');
    const key = 'pompe tuyau ' + nom + ' depart', pipe = st.links[nom + ' > 0'];
    const src = await charger([COLLECTEURS[coll].at]);
    try {
      if (!st.pieces[key]) {
        const pose = await call('pose', pipe), pts = (await call('dump', pipe, 3, 30, ['mSplineData'])).mSplineData;
        const yaw = pose.rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = pose.location;
        const w = pts.map((p) => ({ x: o.x + p.Location.X * c - p.Location.Y * s, y: o.y + p.Location.X * s + p.Location.Y * c, z: o.z + p.Location.Z }));
        const cand = [];
        for (let i = 0; i < w.length - 1; i++) for (let t = 0; t < 1; t += 0.1) cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t, f: (i + t) / (w.length - 1) });
        etiquettes('circuit:petrole-fuel-3-5', 'role:pompe-tuyau', 'ligne:' + nom);
        for (const p of cand.filter((q) => q.f > 0.1 && q.f < 0.5)) {
          const pre = await call('buildAim', 'Recipe_PipelinePump_C', { x: p.x, y: p.y + 300, z: p.z + 300 }, p, { dryRun: true, onActor: pipe });
          if (pre.blocking && pre.blocking.length) continue;
          if (DRY) { console.log(key.padEnd(30), 'essai a', (p.z / 100).toFixed(1), 'm'); break; }
          const r = await call('buildAim', 'Recipe_PipelinePump_C', { x: p.x, y: p.y + 300, z: p.z + 300 }, p, { onActor: pipe });
          report(key, r);
          if (r.built) { st.pieces[key] = r.actor; save(); console.log('   a', (p.z / 100).toFixed(1), 'm'); break; }
        }
        etiquettes();
        if (!st.pieces[key]) { if (!DRY) throw new Error(key + ' : aucun point accepte'); return; }
      }
      const cs = await call('connections', st.pieces[key]);
      console.log(key.padEnd(30), cs.map((x) => x.name + ' n ' + x.normal.x.toFixed(2) + ',' + x.normal.y.toFixed(2) + ' -> ' + short(own(x.to))).join(' | '));
      if (!st.wires[key]) {
        const wr = await call('wire', POTEAU, st.pieces[key], {});
        console.log('cable ' + key, wr.built ? 'ok' : 'NON ' + JSON.stringify(wr).slice(0, 150));
        if (wr.built) { st.wires[key] = wr.actor || true; save(); await call('tags', wr.actor, ['plan:petrole-fuel-3-5', 'circuit:petrole-fuel-3-5']).catch(() => {}); }
      }
    } finally { await call('streamingSourceRemove', src); }
  },

  // pompes posees le 13/11/2026 sortie au sud (pose sans scrollRotation), a l'oppose des modules : chaque tuyau aurait fait
  // demi-tour autour de sa pompe. Demontage, pose tournee vers le collecteur, 3 eclats, 250 %, cable refait.
  async orienter() {
    st.orientees = st.orientees || {};
    const mo = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../data/mapObjects.json'), 'utf8'));
    const find = (o, d = 0) => (d > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
    const nodes = find(mo.options.find((t) => t.tabId === 'resource_nodes'));
    const pos = (g) => { const n = nodes.find((x) => x.pathName.endsWith('ResourceNode' + g.id)); return { x: Math.round(n.x), y: Math.round(n.y), z: Math.round(n.z) }; };
    const SEUL = argv.includes('--seul') ? argv[argv.indexOf('--seul') + 1] : null;   // une pompe d'abord (controle du cap)
    const reste = GISEMENTS.filter((g) => !st.orientees['pompe ' + g.id] && (!SEUL || g.id === SEUL));
    let sources = [];
    if (reste.length && !DRY) {
      sources = await call('streamingSourceAdd', reste.map((g) => { const p = pos(g); return { x: p.x, y: p.y, z: p.z + 300 }; }));
      for (let t = 0; t < 60; t++) { await sleep(2000); if ((await call('streamingSources', {})).every((s) => s.completed)) break; }
    }
    try { for (const g of reste) {
      const key = 'pompe ' + g.id;
      if (st.orientees[key]) { console.log(key.padEnd(16), 'deja tournee', short(st.actors[key])); continue; }
      const at = pos(g);
      const poteau = g.poteau.startsWith('/') ? g.poteau : st.actors[g.poteau];
      if (DRY) { console.log(key.padEnd(16), 'a tourner vers le', NOM_CAP[g.cap], '(essai : rien demonte)'); continue; }
      if (st.actors[key] && (await call('pose', st.actors[key]).then(() => true).catch(() => false))) {
        await call('dismantle', st.actors[key], true);
        console.log(key.padEnd(16), 'demontee', short(st.actors[key]));
        delete st.wires[key]; save();
        await sleep(1500);
      }
      etiquettes('circuit:petrole-fuel-3-5', 'role:pompe', 'groupe:' + g.groupe);
      const r = await call('buildAim', 'Recipe_OilPump_C', { x: at.x, y: at.y, z: at.z + 1000 }, at, { onActor: PRE + 'BP_ResourceNode' + g.id, scrollRotation: g.cap });
      etiquettes();
      if (!r.built) throw new Error(key + ' non reconstruite : ' + JSON.stringify(r.blocking || r).slice(0, 200));
      st.actors[key] = r.actor; save();
      await call('addShards', r.actor, 3);
      await call('setClock', r.actor, 2.5);
      const o = (await call('connections', r.actor)).find((c) => /Pipe/.test(c.name));
      const w = await call('wire', poteau, r.actor, {});
      if (w.built) { st.wires[key] = w.actor || true; await call('tags', w.actor, ['plan:petrole-fuel-3-5', 'circuit:petrole-fuel-3-5']).catch(() => {}); }
      st.orientees[key] = NOM_CAP[g.cap]; save();
      console.log(key.padEnd(16), 'reconstruite', short(r.actor), '| sortie', JSON.stringify(o.location), 'normale', o.normal.x.toFixed(2), o.normal.y.toFixed(2), '| cable', w.built ? 'ok' : 'NON ' + JSON.stringify(w).slice(0, 120));
    } } finally {
      if (sources.length) await call('streamingSourceRemove', sources);
    }
  },

  async pompes() {
    const mo = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../data/mapObjects.json'), 'utf8'));
    const find = (o, d = 0) => (d > 5 ? [] : o.markers ? o.markers : o.options ? o.options.flatMap((x) => find(x, d + 1)) : []);
    const nodes = find(mo.options.find((t) => t.tabId === 'resource_nodes'));
    const plan = GISEMENTS.map((g) => {
      const n = nodes.find((x) => x.pathName.endsWith('ResourceNode' + g.id));
      if (!n || n.type !== 'Desc_LiquidOil_C') throw new Error('gisement de petrole ' + g.id + ' introuvable sur la carte');
      return Object.assign({}, g, { at: { x: Math.round(n.x), y: Math.round(n.y), z: Math.round(n.z) }, purity: n.purity, node: PRE + 'BP_ResourceNode' + g.id });
    });
    const reste = plan.filter((p) => !st.actors['pompe ' + p.id]);
    let sources = [];
    if (reste.length) {
      sources = await call('streamingSourceAdd', reste.map((p) => ({ x: p.at.x, y: p.at.y, z: p.at.z + 300 })));
      for (let t = 0; t < 60; t++) { await sleep(2000); if ((await call('streamingSources', {})).every((s) => s.completed)) break; }
    }
    try {
      for (const p of plan) {
        const key = 'pompe ' + p.id;
        if (st.actors[key]) { console.log(key.padEnd(16), 'deja posee', short(st.actors[key])); continue; }
        etiquettes('circuit:petrole-fuel-3-5', 'role:pompe', 'groupe:' + p.groupe);
        const r = await call('buildAim', 'Recipe_OilPump_C', { x: p.at.x, y: p.at.y, z: p.at.z + 1000 }, p.at, { dryRun: DRY, onActor: p.node });
        etiquettes();
        console.log(key.padEnd(16), p.purity.padEnd(10), p.groupe.padEnd(6), JSON.stringify(p.at), r.built ? 'construite ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUS ' + JSON.stringify(r.blocking) : 'valide (essai)') : 'NON construite ' + JSON.stringify(r.blocking || r).slice(0, 200));
        if (!r.built) continue;
        st.actors[key] = r.actor; save();
        await call('addShards', r.actor, 3);
        const s = await call('setClock', r.actor, 2.5);
        const o = (await call('connections', r.actor)).find((c) => /Pipe|Factory/.test(c.name)) || (await call('connections', r.actor))[0];
        console.log('   cadence', s.pendingPotential, 'eclats', s.powerShards, '| sortie', o.name, JSON.stringify(o.location));
      }
    } finally {
      if (sources.length) await call('streamingSourceRemove', sources);
    }
  },
};
if (!PHASES[phase]) { console.error('usage : node petrole-fuel-3-5.js ' + Object.keys(PHASES).join('|') + ' [--dry]'); process.exit(2); }
PHASES[phase]().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
