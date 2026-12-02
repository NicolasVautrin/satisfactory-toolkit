// Site N309 E222 (plan s-site1-cop-rf-n192f, noeud s155 : acide nitrique x4, 341,7 /min : 216 pour le nucleaire nord-est
// N254 E135, 125,7 pour S8 O1), implantation validee le 02/12/2026 (hologramme « n309 » de n309-plan.js ; utilisateur :
// « on passe aux sites », site N309 E222 choisi, puis « go »). Montage de S126 (s126.js) a l'effectif du plan, autour du puits
// d'azote BP_FrackingCore3 (77 m).
// Recettes de l'optimiseur : 120 azote + 30 eau + 10 plaques -> 30 acide (melangeur) ; pressuriseur a 250 % : 6 satellites
// du plan (15, 14, 19 purs a 300 ; 16, 23_5 normaux a 150 ; 20 pur, 166,6 au plan) = 1 366,6 m3 pour 12 melangeurs a 95 %.
//
// Repere du coeur (223 618 ; -311 503) : u vers l'est (axe 0 de l'hologramme), v vers le sud, en metres ; plancher a 112 m
// (ZB : sol 90-100 m sous l'atelier, rochers vus rouges dans l'hologramme a 103 m ; melangeurs acceptes a blanc a 112 m).
//  - rangee A : 6 melangeurs, centres u 60..160 (pas 20), v -16,5, cap 0 (entrees vers +v) ;
//  - rangee B : 6 melangeurs, centres u 60..160, v +16,5, cap 180 (entrees vers -v) : face a face ;
//  - couloir entre les faces : montage de S126 decale de -46,5 m en v (plaques A v -5,5, eau A -2,5, azote 0, eau B +2,5,
//    plaques B +5,5) ; acide derriere chaque rangee (A v -31,5, B v +31,5), vers le bout de l'atelier (+u).
// Lignes d'azote (Mk2), 4 melangeurs chacune (~456 m3/min) : L1 (14 + 23_5 : 450) -> A0 B0 A1 B1 ; L2 (15 + 16 : 450)
// -> A2 B2 A3 B3 ; L3 (19 + 20 : 466,6) -> A4 B4 A5 B5.
// Cellule de plaques : 3 raffineries de lingots de fer purs (88 %) et pile de 6 constructeurs (95 %) : 171 lingots -> 114
// plaques ; minerai de fer de N240 E241 (92 /min). Eau : lac au nord-est (FGWaterVolume147), 2 extracteurs a 250 %.
// Phases (posees dans l'ordre) : puits | machines | azote | acide | courant | eau | courantEau | tolesMachines |
//   tolesPile [etapes] | tolesLingots | tolesMinerai | tolesEau | tolesDistrib | tolesCourant | verifie
//   (a venir : ligne du minerai de N240 E241, export de l'acide)
//   usage : node n309.js <phase>[,<phase>...] [--dry]
// Etat : n309-state.json (non versionne). Etiquettes : module:n309, circuit:n309.
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const DRY = process.argv.includes('--dry');
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const SOFT = 'FGCDEncroachingSoftClearance';
const REC = {
  blender: 'Recipe_Blender_C', junction: 'Recipe_PipelineJunction_Cross_C', pipe: 'Recipe_PipelineMK2_C',
  pump2: 'Recipe_PipelinePumpMk2_C', pole: 'Recipe_PowerPoleMk3_C', smasher: 'Recipe_FrackingSmasher_C',
  fracking: 'Recipe_FrackingExtractor_C', refinery: 'Recipe_OilRefinery_C',
  belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C',
  merger: 'Recipe_ConveyorAttachmentMerger_C', splitter: 'Recipe_ConveyorAttachmentSplitter_C',
};
const B = { recipe: REC.belt }; // link() : convoyeur au lieu d'un tuyau
// pile de plaques (pile.js, etat n309-toles-pile-state.json) : arrivee, collecteur et poteau
const PILE_FILE = path.join(__dirname, 'n309-toles-pile-state.json');
const PIECES = fs.existsSync(PILE_FILE) ? JSON.parse(fs.readFileSync(PILE_FILE, 'utf8')).parts || {} : {};
const PILE_POLES = fs.existsSync(PILE_FILE) ? JSON.parse(fs.readFileSync(PILE_FILE, 'utf8')).poles || {} : {};
const PILE_ARRIVEE = PIECES['arrivee 0 pile 0'], PILE_COLLECTEUR = PIECES['collecteur pile 0'];
const ACIDE = 'Recipe_NitricAcid_C';
// cadences : 341,7 acide / 12 melangeurs ; 171 lingots / 3 raffineries ; 114 plaques / 6 constructeurs
const CAD = { melangeur: 341.7 / (12 * 30), raffinerie: 171 / (3 * 65), constructeur: 114 / (6 * 20) };
const CORE = PREFIX + 'BP_FrackingCore3';
const sat = (n) => PREFIX + 'BP_FrackingSatellite' + n;
// poteau alimente le plus proche : bout de la chaine « courant acide N309 E222 » (n192-couloirs.js, circuit principal)
const poteauChaine = () => { const a = require('./n192-couloirs-state.json').actors; const k = Object.keys(a).filter((x) => /^courant acide N309 E222 \d+$/.test(x)).sort((p, q) => Number(p.split(' ').pop()) - Number(q.split(' ').pop())).pop(); return a[k]; };

// --- repere
const G = { x: 223618, y: -311503 };
const ZB = 11200;
const W = (u, v, z) => ({ x: Math.round(G.x + 100 * u), y: Math.round(G.y + 100 * v), z: Math.round(z) });

// --- machines
// entrees du melangeur du cote -y local (lu en jeu le 02/12 : a cap 0, entrees vers -v) : A cap 180 et B cap 0 tournent
// leurs entrees vers le couloir (v 0), sorties vers l'exterieur
const RA = [0, 1, 2, 3, 4, 5].map((k) => ({ key: 'A' + k, u: 60 + 20 * k, v: -16.5, cap: 180 }));
const RB = [0, 1, 2, 3, 4, 5].map((k) => ({ key: 'B' + k, u: 60 + 20 * k, v: 16.5, cap: 0 }));
// connecteurs des melangeurs (lus en jeu) : azote x local -200, eau x -600, plaques Input1 x +600 / Input0 x +200, a
// v +-9,5 (face au couloir) ; acide x -600, a v -+23,9. A (cap 180) : x local = -u ; B (cap 0) : x local = +u
const du = (m, xLocal) => (m.cap === 0 ? xLocal : -xLocal) / 100;
// couloir central (montage de S126) : plaques A v -5,5, eau A -2,5, azote 0, eau B +2,5, plaques B +5,5 ; acide derriere
// chaque rangee, 7,6 m apres la sortie
const V_AZ = 0, V_EAU = { A: -2.5, B: 2.5 }, V_TOLE = { A: -5.5, B: 5.5 }, V_ACIDE = { A: -31.5, B: 31.5 };
const Z_AZ = ZB + 250, Z_EAU = ZB + 400, Z_TOLE = ZB + 500, Z_ACIDE = ZB + 175;
const U_SORTIE = 44, Z_TRAVERS = ZB + 1450; // sortie de l'acide (bout ouest, cote B) ; traversee du collecteur A
// eau : lac FGWaterVolume147 (150 m nord-sud x 40 m, u 33..73, v 62..212, surface 6,5 m). Essais a blanc du 02/12 (visee
// a 5 m) : eau assez profonde seulement a l'ouest du lac, u 38..48 pour v 115..136 (pointe nord et cote est :
// FGCDResourceIsTooShallow). 2 extracteurs a 250 % l'un derriere l'autre (u 43, v 114 / 137), sorties vers -u (rive
// ouest), collecteur 6 m devant chacune, colonne 6 m au nord du collecteur 1 (jonctions debout cap 270 : Connection0 +v
// vers le collecteur, 1 -v, 2 haut, 3 bas ; 3 troncons a pompe Mk2), relais, conduite a Z_EAU le long de v 50 (sol a
// 77 m au plus) jusqu'au bout est (u 172), puis vers -v jusqu'aux tetes des lignes du couloir
const LAC = PREFIX + 'FGWaterVolume147', Z_LAC = 650;
const EAU_EX = [[43, 137], [43, 114]];
const V_CONDUITE = 50, U_TETE = 172;
const CONDUITE = [64, 100, 136];           // relais le long de v 50 (u)
const V_POTEAU = { A: -38.5, B: 38.5 };
// cellule de plaques (bout est ; l'emprise de l'hologramme, rearrangee : l'arrivee de pile.js, 15 m derriere le pied,
// tombait sur la raffinerie du milieu) : pile de 6 constructeurs (pile.js) en (190, 0), entrees vers +u ; 3 raffineries
// de lingots purs au nord de l'axe (u 229, v -45 / -30 / -15, cap 270 : entrees vers +u, sorties vers -u)
const U_PILE = 190, U_RAF = 229, RAF = [-45, -30, -15];
const ZL = ZB - 300, V_TOLE_L = { A: -8.5, B: 8.5 }; // lignes de plaques sous les melangeurs
const CAPJ = 0; // jonctions : Connection0 -u, Connection1 +u, Connection2 +v, Connection3 -v (debout : 2 haut, 3 bas)
// lignes d'azote : satellites, jonction basse (u, v) pres d'eux vers laquelle tournent leurs sorties, palier (haut), relais
// vers l'entree du couloir, hauteur dans le couloir au-dessus de Z_AZ
const LIGNES = {
  L1: { sats: ['14', '23_5'], bas: [30, 12], haut: [42, 0], vers: [], pile: 0 },
  L2: { sats: ['15', '16'], bas: [-22, 20], haut: [-10, 20], vers: [[13, 10]], pile: 300 },
  L3: { sats: ['19', '20'], bas: [-8, -20], haut: [4, -20], vers: [], pile: 600 },
};
// collecteur d'azote du couloir (v 0, Z_AZ) : une jonction par melangeur, dans l'ordre des u ; G2 / G3 : jonctions debout
// ou descendent L2 et L3. Un seul collecteur alimente en trois points : le plan compte le satellite 20 a 166,6 (pur, 300
// au pressuriseur a 250 %), son surplus complete L1 et L2 (450 chacune pour 455,6).
const GU = { G2: 90, G3: 130 };
const CHAINE = ['B0', 'A0', 'B1', 'A1', 'G2', 'B2', 'A2', 'B3', 'A3', 'G3', 'B4', 'A4', 'B5', 'A5'];
const ENTREE = 36; // u ou L2 et L3 entrent dans le couloir (L1 : palier sur l'axe, u 42)
// relais dans le couloir (u, hauteur au-dessus de Z_AZ) ; le dernier, debout, a la verticale de G2 / G3. Descente verticale
// d'au moins 3 m entre connecteurs (1 m refuse, FGCDPipeTooShort) : dernier relais de L2 a +5 m, L3 a +8 m au-dessus.
// L'entree du couloir est a la hauteur du premier relais.
const COULOIR = { L2: [[63, 300], [90, 500]], L3: [[67, 800], [98, 800], [130, 800]] };

const MACH = Object.fromEntries(RA.concat(RB).map((m) => [m.key, m]));

const FILE = path.join(__dirname, 'n309-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const A = (k) => st.actors[k];
let failed = 0;
function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
  console.log(key.padEnd(34), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (r.blocking && r.blocking.length) failed++;
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
const J = (key, u, v, z) => build(key, REC.junction, W(u, v, z), CAPJ);
const JD = (key, u, v, z) => build(key, REC.junction, W(u, v, z), CAPJ, Object.assign({ roll: -90 }, AIR)); // debout
// connecteur libre d'une jonction le mieux tourne vers un point (s126.js)
async function vers(actor, p) {
  const cs = (await call('connections', actor)).filter((c) => !c.connected && /Connection\d/.test(c.name));
  let best = null;
  for (const c of cs) {
    const d = { x: p.x - c.location.x, y: p.y - c.location.y, z: p.z - c.location.z }, n = Math.hypot(d.x, d.y, d.z) || 1;
    const s = (c.normal.x * d.x + c.normal.y * d.y + c.normal.z * d.z) / n;
    if (!best || s > best.s) best = { s, name: c.name };
  }
  if (!best) throw new Error('aucun connecteur libre sur ' + short(actor));
  return best.name;
}
// tuyau entre deux connecteurs ; degagement souple seul en cause : accepte apres essai (s126.js)
async function link(key, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(34), DRY ? 'essai : apres ses bouts' : 'a construire'); return null; }
  const rec = (opts && opts.recipe) || REC.pipe;
  opts = Object.assign({}, opts || {}); delete opts.recipe;
  let r = await call('belt', rec, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts, { ignore: [SOFT] });
    const t = await call('belt', rec, from, fromName, { path: to, name: toName }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(34), 'degagement souple seul en cause, accepte'); r = DRY ? t : await call('belt', rec, from, fromName, { path: to, name: toName }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
// entree libre d'un fusionneur (ou sortie libre d'un repartiteur) la mieux tournee vers un point (s126.js)
async function cote(actor, p, direction) {
  const cs = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  let best = null;
  for (const c of cs) {
    const d = { x: p.x - c.location.x, y: p.y - c.location.y }, n = Math.hypot(d.x, d.y) || 1, s = (c.normal.x * d.x + c.normal.y * d.y) / n;
    if (!best || s > best.s) best = { s, name: c.name };
  }
  if (!best) throw new Error('aucun connecteur ' + direction + ' libre sur ' + short(actor));
  return best.name;
}
const entree = (actor, p) => cote(actor, p, 'input');
const sortieVers = (actor, p) => cote(actor, p, 'output');
// ascenseur d'un connecteur jusqu'a l'altitude z, a sa verticale (colonne 3 m devant), pied tourne vers dir (unitaire) :
// { path, name } du pied libre (s126.js)
async function liftDown(key, from, fromName, z, dir) {
  if (!st.links[key]) {
    if (!from || DRY) { console.log(key.padEnd(34), DRY ? 'essai : a poser' : 'a construire'); return null; }
    const c = (await call('connections', from)).find((x) => x.name === fromName);
    const why = [];
    const col = { x: c.location.x + 300 * c.normal.x, y: c.location.y + 300 * c.normal.y, z };
    for (const scroll of [0, 90, 180, 270]) {
      const r = await call('belt', REC.lift, from, fromName, col, { endZ: z, snapTolerance: 400, endScroll: scroll });
      if (!r.built) { why.push(scroll + ' : ' + JSON.stringify(r.blocking || r).slice(0, 100)); continue; }
      const f = (await call('connections', r.actor)).filter((x) => /ConveyorAny/.test(x.name)).sort((a, b) => a.location.z - b.location.z)[0];
      if (f && (f.connected || f.normal.x * dir.x + f.normal.y * dir.y >= 0.9)) { st.links[key] = r.actor; save(); console.log(key.padEnd(34), 'construit ' + short(r.actor) + (f.connected ? ' (pied raccorde)' : '')); break; }
      why.push(scroll + ' : pied mal tourne');
      await call('dismantle', r.actor, true);
      await new Promise((res) => setTimeout(res, 1500));
    }
    if (!st.links[key]) throw new Error(key + ' : ascenseur non pose (' + why.join(' ; ') + ')');
  }
  const f = (await call('connections', st.links[key])).filter((x) => /ConveyorAny/.test(x.name)).sort((a, b) => a.location.z - b.location.z)[0];
  return f && !f.connected ? { path: st.links[key], name: f.name } : null;
}
// tuyau dont les connecteurs non donnes sont choisis par la geometrie
async function tuyau(key, a, an, b, bn) {
  if (st.links[key]) return st.links[key];
  if (!a || !b) { console.log(key.padEnd(34), DRY ? 'essai : apres ses bouts' : 'a construire'); return null; }
  const pa = an ? null : (await call('pose', b)).location, pb = bn ? null : (await call('pose', a)).location;
  return link(key, a, an || await vers(a, pa), b, bn || await vers(b, pb));
}
// pompe Mk2 sur un tuyau, au premier point accepte entre zmin et zmax (s126.js)
async function pompe(key, pipe, zmin, zmax) {
  if (st.actors[key]) return;
  if (!pipe) { console.log(key.padEnd(34), DRY ? 'essai : apres son tuyau' : 'a construire'); return; }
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
  const r = recipe ? await call('setRecipe', a, recipe) : {};
  if (clock > 1) await call('addShards', a, Math.ceil((clock - 1) / 0.5)); // un eclat par tranche de 50 % au-dela de 100
  const m = await call('setClock', a, clock);
  st.links['recette ' + key] = r.recipe || true; save();
  console.log(('reglage ' + key).padEnd(34), r.recipe || '', Math.round(m.pendingPotential * 1000) / 10 + ' %');
}
async function cable(key, piece, pole) {
  if (DRY || !piece || !pole || st.wires[key]) return;
  const w = await call('wire', pole, piece, {});
  if (!w.built) throw new Error(key + ' : cable non pose ' + JSON.stringify(w.blocking || w));
  st.wires[key] = w.actor || true; save();
  console.log(('cable ' + key).padEnd(34), short(pole));
}

const PHASES = {
  // pressuriseur sur le coeur (250 %, 3 eclats), cable sur le bout de la chaine de courant ; puis un extracteur par
  // satellite (les satellites ne s'activent que pressuriseur en marche), sortie tournee vers la jonction basse de sa ligne
  async puits() {
    etiquettes('module:n309', 'circuit:n309', 'role:puits');
    if (!A('pressuriseur')) {
      const c = (await call('pose', CORE)).location;
      const r = await call('buildAim', REC.smasher, { x: c.x, y: c.y, z: c.z + 1500 }, c, { dryRun: DRY, onActor: CORE });
      report('pressuriseur', r);
      if (r.built) { st.actors.pressuriseur = r.actor; save(); }
    }
    await regle('pressuriseur', null, 2.5);
    if (DRY && !A('pressuriseur')) { console.log('extracteurs'.padEnd(34), 'apres le pressuriseur (satellites actives par lui)'); return; }
    await cable('pressuriseur', A('pressuriseur'), poteauChaine());
    for (let i = 0; i < 20 && !DRY; i++) {
      if ((await call('dump', sat(LIGNES.L1.sats[0]), 1, 1, ['mState'])).mState) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    for (const l of Object.values(LIGNES)) {
      for (const n of l.sats) {
        const key = 'extracteur ' + n;
        if (A(key)) continue;
        const s = (await call('pose', sat(n))).location, b = W(...l.bas, s.z);
        const yaw = Math.round((Math.atan2(b.y - s.y, b.x - s.x) * 180) / Math.PI);
        const r = await call('buildAim', REC.fracking, { x: s.x, y: s.y, z: s.z + 1500 }, s, { dryRun: DRY, onActor: sat(n), scrollRotation: yaw });
        report(key, r);
        if (r.built) { st.actors[key] = r.actor; save(); }
      }
    }
  },
  async machines() {
    etiquettes('module:n309', 'circuit:n309', 'role:melangeur');
    for (const m of RA.concat(RB)) await build('melangeur ' + m.key, REC.blender, W(m.u, m.v, ZB), m.cap);
    for (const m of RA.concat(RB)) await regle('melangeur ' + m.key, ACIDE, CAD.melangeur);
  },
  // azote (montage de S126) : extracteurs -> jonction basse (a la hauteur de leurs sorties) -> montee (pompe Mk2) ->
  // palier a la hauteur de sa ligne -> couloir ; collecteur du couloir : une jonction par melangeur
  async azote() {
    etiquettes('module:n309', 'circuit:n309', 'role:azote');
    for (const [ln, l] of Object.entries(LIGNES)) {
      const ex = l.sats.map((n) => A('extracteur ' + n));
      const zo = ex[0] && !DRY ? Math.round((await call('connections', ex[0])).find((c) => c.name === 'FGPipeConnectionFactory').location.z) : 8300;
      const zl = Z_AZ + l.pile;
      const bas = await J(ln + ' bas', ...l.bas, zo);
      const haut = await J(ln + ' haut', ...l.haut, zl);
      for (const [i, n] of l.sats.entries()) await tuyau('extracteur ' + n + ' > ' + ln, ex[i], 'FGPipeConnectionFactory', bas);
      const mt = await tuyau(ln + ' montee', bas, null, haut, null);
      await pompe(ln + ' pompe', mt, zo + 300, zl - 300);
    }
    // collecteur : derivation -v (Connection3) vers A, +v (Connection2) vers B ; G2 / G3 debout
    const jm = {};
    for (const k of CHAINE) {
      if (GU[k]) { jm[k] = await JD('azote ' + k, GU[k], V_AZ, Z_AZ); continue; }
      const m = MACH[k];
      jm[k] = await J('azote ' + k, m.u + du(m, -200), V_AZ, Z_AZ);
      await link('azote ' + k + ' > melangeur', jm[k], k[0] === 'A' ? 'Connection3' : 'Connection2', A('melangeur ' + k), 'PipeInputFactory');
    }
    for (let i = 1; i < CHAINE.length; i++) await link('azote ' + CHAINE[i - 1] + ' > ' + CHAINE[i], jm[CHAINE[i - 1]], 'Connection1', jm[CHAINE[i]], 'Connection0');
    // L1 : palier sur l'axe du couloir -> premiere jonction (B0) par son cote -u
    await link('L1 haut > B0', A('L1 haut'), 'Connection1', jm.B0, 'Connection0');
    // L2, L3 : palier -> relais -> entree du couloir (u 36, v 0) -> relais a la hauteur de la ligne -> descente dans G2 / G3
    for (const ln of ['L2', 'L3']) {
      const zl = Z_AZ + LIGNES[ln].pile, us = COULOIR[ln];
      let prev = A(ln + ' haut');
      for (const [i, [u, v]] of LIGNES[ln].vers.entries()) {
        const r = await J(ln + ' vers ' + i, u, v, zl);
        await tuyau(ln + ' > vers ' + i, prev, null, r, null);
        prev = r;
      }
      const e = await J(ln + ' entree', ENTREE, V_AZ, Z_AZ + us[0][1]);
      await tuyau(ln + ' > entree', prev, null, e, 'Connection0');
      prev = e;
      for (const [i, [u, dz]] of us.entries()) {
        const r = await (i === us.length - 1 ? JD : J)(ln + ' relais ' + i, u, V_AZ, Z_AZ + dz);
        await link(ln + ' > relais ' + i, prev, 'Connection1', r, 'Connection0');
        prev = r;
      }
      await link(ln + ' descente', prev, 'Connection3', jm[ln === 'L2' ? 'G2' : 'G3'], 'Connection2');
    }
    if (failed) console.log(failed + ' piece(s) refusee(s)');
  },
  // acide : sortie de chaque melangeur -> jonction 7,6 m derriere -> collecteur vers -u (le couloir de l'acide de
  // l'hologramme et la chaine de courant arrivent par le bout ouest, depuis le sud-est). Le collecteur B finit dans la sortie
  // (u 44, v 31,5) ; le collecteur A monte a la verticale (jonctions debout, u 52) a +14,5 m, traverse au-dessus du couloir
  // (u 44, au-dessus de L3 a +10,5 m) et redescend dans la sortie par son cote -v (montage de S126, cote B).
  async acide() {
    etiquettes('module:n309', 'circuit:n309', 'role:acide');
    for (const [row, list] of [['A', RA], ['B', RB]]) {
      let prev = null;
      for (const m of list) {
        const j = await J('acide ' + m.key, m.u + du(m, -600), V_ACIDE[row], Z_ACIDE);
        await link('melangeur ' + m.key + ' > acide', A('melangeur ' + m.key), 'PipeOutputFactory', j, row === 'A' ? 'Connection2' : 'Connection3');
        if (prev) await link('acide > ' + m.key, prev, 'Connection1', j, 'Connection0');
        prev = j;
      }
    }
    const sa = await J('acide sortie', U_SORTIE, V_ACIDE.B, Z_ACIDE);
    await link('acide B0 > sortie', A('acide B0'), 'Connection0', sa, 'Connection1');
    const a0 = await JD('acide A pied', 52, V_ACIDE.A, Z_ACIDE);
    const a1 = await JD('acide A tete', 52, V_ACIDE.A, Z_TRAVERS);
    const a2 = await J('acide A coin', U_SORTIE, V_ACIDE.A, Z_TRAVERS);
    const a3 = await J('acide A travers', U_SORTIE, V_AZ, Z_TRAVERS);
    await link('acide A0 > pied', A('acide A0'), 'Connection0', a0, 'Connection1');
    await link('acide A montee', a0, 'Connection2', a1, 'Connection3');
    await link('acide A tete > coin', a1, 'Connection0', a2, 'Connection1');
    await link('acide A coin > travers', a2, 'Connection2', a3, 'Connection3');
    await link('acide A travers > sortie', a3, 'Connection2', sa, 'Connection3');
    // montee de 12,75 m : plus que la poussee d'une sortie de machine (10 m) -> pompe Mk2 sur la verticale
    await pompe('acide A pompe', st.links['acide A montee'], Z_ACIDE + 300, Z_TRAVERS - 300);
    if (failed) console.log(failed + ' piece(s) refusee(s)');
  },
  // courant : poteaux Mk3 a l'exterieur des rangees (v -+38,5, 7 m au-dela des collecteurs d'acide), deux poteaux au bout
  // ouest (u 36, v -+26) relies au bout de la chaine « courant acide N309 E222 » ; pompes de l'azote et de l'acide.
  // 6 cables par poteau Mk3 au plus.
  async courant() {
    etiquettes('module:n309', 'circuit:n309', 'role:courant');
    const PA = [70, 150].map((u) => ['poteau A ' + u, u, V_POTEAU.A]);
    const PB = [70, 150].map((u) => ['poteau B ' + u, u, V_POTEAU.B]);
    const PO = [['poteau ouest B', 36, 26], ['poteau ouest A', 36, -26]];
    for (const [k, u, v] of PA.concat(PB, PO)) await build(k, REC.pole, W(u, v, ZB), CAPJ);
    if (DRY) return;
    const near = (m, list) => list.slice().sort((a, b) => Math.abs(a[1] - m.u) - Math.abs(b[1] - m.u))[0][0];
    for (const m of RA) await cable('melangeur ' + m.key, A('melangeur ' + m.key), A(near(m, PA)));
    for (const m of RB) await cable('melangeur ' + m.key, A('melangeur ' + m.key), A(near(m, PB)));
    await cable('poteau A 70 > A 150', A('poteau A 150'), A('poteau A 70'));
    await cable('poteau B 70 > B 150', A('poteau B 150'), A('poteau B 70'));
    // bout de la chaine (u -7, v 18) : ouest B, pompe L2 ; ouest B : ouest A, pompe L1, B 70 ; ouest A : pompe L3, A 70,
    // pompe de l'acide
    const P12 = poteauChaine();
    await cable('chaine > ouest B', A('poteau ouest B'), P12);
    await cable('L2 pompe', A('L2 pompe'), P12);
    await cable('ouest B > ouest A', A('poteau ouest A'), A('poteau ouest B'));
    await cable('L1 pompe', A('L1 pompe'), A('poteau ouest B'));
    await cable('ouest B > B 70', A('poteau B 70'), A('poteau ouest B'));
    await cable('L3 pompe', A('L3 pompe'), A('poteau ouest A'));
    await cable('ouest A > A 70', A('poteau A 70'), A('poteau ouest A'));
    await cable('acide A pompe', A('acide A pompe'), A('poteau ouest A'));
  },
  // eau : extracteurs -> collecteur -> colonne -> conduite (v 50) -> coin est (u 172) -> tete B (v 2,5) -> tete A (v -2,5) ;
  // lignes du couloir vers -u, derivation de 7 m vers l'entree d'eau de chaque melangeur (PipeInputFactory1)
  async eau() {
    etiquettes('module:n309', 'circuit:n309', 'role:eau');
    for (const [i, [u, v]] of EAU_EX.entries()) {
      const key = 'eau extracteur ' + i;
      if (A(key)) continue;
      const p = W(u, v, 0);
      // sortie vers -u (cap 180) : molette = cap + 90 (S126 : molette 310 pour des sorties au cap 220) ; visee a la
      // surface (6,5 m : visee a 10 m refusee partout, trop peu profond)
      const r = await call('buildAim', 'Recipe_WaterPump_C', { x: p.x, y: p.y, z: Z_LAC + 2000 }, { x: p.x, y: p.y, z: Z_LAC - 150 }, { dryRun: DRY, onActor: LAC, scrollRotation: 270 });
      report(key, r);
      if (r.built) { st.actors[key] = r.actor; save(); }
      await regle(key, null, 2.5);
    }
    // collecteur 6 m devant la sortie de chaque extracteur (a sa hauteur), colonne 6 m au nord du collecteur 1
    const sortie = async (i) => (A('eau extracteur ' + i) && !DRY ? (await call('connections', A('eau extracteur ' + i))).find((c) => c.name === 'FGPipeConnectionFactory') : null);
    const s0 = await sortie(0);
    if (s0 && Math.abs(s0.normal.x + 1) > 0.05) throw new Error('sortie de l\'extracteur 0 mal tournee : ' + JSON.stringify(s0.normal));
    const zo = s0 ? Math.round(s0.location.z) : Z_LAC + 240, uc = s0 ? (s0.location.x - G.x) / 100 - 6 : EAU_EX[0][0] - 16;
    let prev = null, vc = null;
    for (const [i, [, v]] of EAU_EX.entries()) {
      const s = await sortie(i), vo = s ? (s.location.y - G.y) / 100 : v;
      const j = await J('eau collecteur ' + i, uc, vo, zo);
      await link('eau extracteur ' + i + ' > collecteur', A('eau extracteur ' + i), 'FGPipeConnectionFactory', j, 'Connection1');
      if (prev) await link('eau collecteur ' + (i - 1) + ' > ' + i, prev, 'Connection3', j, 'Connection2');
      prev = j; vc = vo;
    }
    const ZS = [zo, 4500, 8100, Z_EAU], col = [];
    for (const [i, z] of ZS.entries()) col.push(await build('eau colonne ' + i, REC.junction, W(uc, vc - 6, z), 270, Object.assign({ roll: -90 }, AIR)));
    await link('eau collecteur > colonne', A('eau collecteur 1'), 'Connection3', col[0], 'Connection0');
    for (let i = 1; i < col.length; i++) {
      const t = await link('eau colonne ' + (i - 1) + ' > ' + i, col[i - 1], 'Connection2', col[i], 'Connection3');
      await pompe('eau pompe ' + i, t, ZS[i - 1] + 300, ZS[i - 1] + 1500);
    }
    // conduite : relais vers -v, coin ouest (v 50), relais vers +u, coin est (u 172), relais, tetes
    const rm = await J('eau relais montee', uc, (vc - 6 + V_CONDUITE) / 2, Z_EAU);
    await link('eau colonne > relais', col[col.length - 1], 'Connection1', rm, 'Connection2');
    const cw = await J('eau coin ouest', uc, V_CONDUITE, Z_EAU);
    await link('eau relais > coin ouest', rm, 'Connection3', cw, 'Connection2');
    prev = cw;
    for (const u of CONDUITE) {
      const r = await J('eau conduite ' + u, u, V_CONDUITE, Z_EAU);
      await link('eau > conduite ' + u, prev, 'Connection1', r, 'Connection0');
      prev = r;
    }
    const ce = await J('eau coin est', U_TETE, V_CONDUITE, Z_EAU);
    await link('eau > coin est', prev, 'Connection1', ce, 'Connection0');
    const rn = await J('eau relais nord', U_TETE, 26, Z_EAU);
    await link('eau coin est > relais nord', ce, 'Connection3', rn, 'Connection2');
    const tB = await J('eau tete B', U_TETE, V_EAU.B, Z_EAU), tA = await J('eau tete A', U_TETE, V_EAU.A, Z_EAU);
    await link('eau relais nord > tete B', rn, 'Connection3', tB, 'Connection2');
    await link('eau tete B > tete A', tB, 'Connection3', tA, 'Connection2');
    // lignes des rangees, du bout vers le debut (-u)
    for (const [row, list, tete] of [['A', RA, tA], ['B', RB, tB]]) {
      let p = tete;
      for (const m of list.slice().reverse()) {
        const j = await J('eau ' + m.key, m.u + du(m, -600), V_EAU[row], Z_EAU);
        await link('eau > ' + m.key, p, 'Connection0', j, 'Connection1');
        await link('eau ' + m.key + ' > melangeur', j, row === 'A' ? 'Connection3' : 'Connection2', A('melangeur ' + m.key), 'PipeInputFactory1');
        p = j;
      }
    }
    if (failed) console.log(failed + ' piece(s) refusee(s)');
  },
  // courant de l'eau : poteau au pied de la colonne, relie au poteau 11 de la chaine (u 59,5, v 71) ; extracteurs, pompes
  async courantEau() {
    etiquettes('module:n309', 'circuit:n309', 'role:courant');
    // entre la colonne (rive ouest) et le poteau 11 (u 59,5, v 71, 79 m), au-dessus des extracteurs
    const P = await build('poteau eau', REC.pole, W(36, 100, 5000), CAPJ);
    if (DRY) return;
    const a = require('./n192-couloirs-state.json').actors;
    await cable('chaine 11 > poteau eau', P, a['courant acide N309 E222 11']);
    for (let i = 0; i < EAU_EX.length; i++) await cable('eau extracteur ' + i, A('eau extracteur ' + i), P);
    for (const i of [1, 2, 3]) await cable('eau pompe ' + i, A('eau pompe ' + i), P);
  },
  // raffineries de lingots de fer purs (35 minerai + 20 eau -> 65 lingots), a 88 % (171 lingots pour 114 plaques)
  async tolesMachines() {
    etiquettes('module:n309', 'circuit:n309', 'role:toles');
    for (const k of RAF.keys()) await build('raffinerie R' + k, REC.refinery, W(U_RAF, RAF[k], ZB), 270);
    for (const k of RAF.keys()) await regle('raffinerie R' + k, 'Recipe_Alternate_PureIronIngot_C', CAD.raffinerie);
  },
  // pile des plaques (pile.js) : 1 pile de 6 constructeurs en (190, 0), dos vers +u (entrees face aux raffineries), etages
  // de 7 m ; arrivee 15 m derriere le pied (213, 0) a +1 m, tete vers -v ; collecteur 15 m devant (175, 0), sortie vers
  // +v ; poteau en (180, -14) relie au poteau A 150. Une etape de pile.js a la fois : node n309.js tolesPile [etapes]
  async tolesPile() {
    const { execFileSync } = require('child_process');
    const etapes = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'machines,raccords,branches,ascenseurs,arrivees,collecteur,recettes,courant').split(',');
    const o = W(U_PILE, 0, ZB);
    const cfg = {
      nom: 'n309-toles', recette: 'Recipe_IronPlate_C', plateforme: { origine: { x: o.x, y: o.y }, cap: 0, dessus: ZB },
      dos: 'x', centre: [0, 0], piles: 1, etages: 6, pas: 16, espacement: 7, enLAir: true,
      arrivees: [{ entree: 'Input0', hauteur: 1, sens: '+lx' }], collecteur: { sens: '+lx' },
      poteaux: [[-14, 10, 0]], reseau: A('poteau A 150'),
    };
    const file = path.join(__dirname, 'n309-toles-config-state.json');
    fs.writeFileSync(file, JSON.stringify(cfg, null, 1));
    const env = Object.assign({}, process.env, { FG_ETIQUETTES: 'module:n309,circuit:n309,role:pile-toles' });
    for (const s of etapes) {
      let out;
      try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), s, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
      catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); if (err.status === 9 && !/ECHEC|ERREUR|Error/.test(out)) { /* assertion libuv en fin de script */ } else { console.log(('pile ' + s).padEnd(34), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error('pile ' + s); } }
      const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
      console.log(('pile ' + s).padEnd(34), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
    }
  },
  // lingots : Rk Output1 -> fusionneur Ck (213, v-2, sortie vers +v) ; chaine C0 -> C1 -> C2 -> tete de l'arrivee (213, 0)
  async tolesLingots() {
    etiquettes('module:n309', 'circuit:n309', 'role:toles');
    for (const k of RAF.keys()) {
      const C = await build('lingots C' + k, REC.merger, W(213, RAF[k] - 2, ZB + 100), 90);
      if (C && !DRY) await link('lingots R' + k + ' > C' + k, A('raffinerie R' + k), 'Output1', C, await entree(C, W(U_RAF, RAF[k] - 2, ZB)), B);
    }
    for (const k of RAF.keys()) if (k) await link('lingots C' + (k - 1) + ' > C' + k, A('lingots C' + (k - 1)), 'Output1', A('lingots C' + k), 'Input1', B);
    await link('lingots C2 > pile', A('lingots C2'), 'Output1', PILE_ARRIVEE, 'Input1', B);
  },
  // minerai : repartiteurs Sk (242, v-2, flux vers -v) devant l'entree de chaque raffinerie ; S2 Input1 (vers +v) recoit
  // la ligne du minerai de N240 E241 (phase a venir, par le couloir de l'acide)
  async tolesMinerai() {
    etiquettes('module:n309', 'circuit:n309', 'role:toles');
    for (const k of [...RAF.keys()].reverse()) {
      const S = await build('minerai S' + k, REC.splitter, W(242, RAF[k] - 2, ZB + 100), 270);
      if (S && !DRY) await link('minerai S' + k + ' > R' + k, S, await sortieVers(S, W(U_RAF, RAF[k] - 2, ZB)), A('raffinerie R' + k), 'Input0', B);
      if (k < RAF.length - 1) await link('minerai S' + (k + 1) + ' > S' + k, A('minerai S' + (k + 1)), 'Output1', S, 'Input1', B);
    }
  },
  // eau des raffineries : prolongement de la conduite des melangeurs (coin est, u 172, v 50) vers +u, coin (248, 50),
  // jonctions Wk (248, v+2) vers -v, derivation de 10 m (Connection0, -u) vers l'entree d'eau de chaque raffinerie
  async tolesEau() {
    etiquettes('module:n309', 'circuit:n309', 'role:eau');
    let prev = A('eau coin est'), pn = 'Connection1';
    const r1 = await J('eau 2 conduite 210', 210, V_CONDUITE, Z_EAU);
    await link('eau 2 > conduite 210', prev, pn, r1, 'Connection0');
    const c = await J('eau 2 coin', 248, V_CONDUITE, Z_EAU);
    await link('eau 2 > coin', r1, 'Connection1', c, 'Connection0');
    const r2 = await J('eau 2 relais', 248, 18, Z_EAU);
    await link('eau 2 coin > relais', c, 'Connection3', r2, 'Connection2');
    prev = r2;
    for (const k of [...RAF.keys()].reverse()) {
      const w = await J('eau 2 W' + k, 248, RAF[k] + 2, Z_EAU);
      await link('eau 2 > W' + k, prev, 'Connection3', w, 'Connection2');
      await link('eau 2 W' + k + ' > R' + k, w, 'Connection0', A('raffinerie R' + k), 'PipeInputFactory');
      prev = w;
    }
  },
  // plaques : collecteur de la pile (175, 0) -> ascenseur (colonne 3 m devant, pied a 109 m vers +v) -> SP (175, 8,5) :
  // sortie -u = ligne B ; sortie +u -> coin 1 (181, 8,5) -> coin 2 (181, -8,5) -> ligne A. Lignes SOUS les melangeurs a
  // 109 m (relief a 100 m au plus), repartiteurs sous l'entree Input1 de chacun (A v -8,5, B v 8,5), sortie tournee vers
  // le couloir ; ascenseur de 4 m pose depuis l'entree du melangeur (colonne 3 m devant, dans le couloir), puis convoyeur
  // repartiteur -> pied (montage de S126)
  async tolesDistrib() {
    etiquettes('module:n309', 'circuit:n309', 'role:toles');
    const foot = await liftDown('toles collecteur > bas', PILE_COLLECTEUR, 'Output1', ZL, { x: 0, y: 1 });
    const SP = await build('toles SP', REC.splitter, W(175, V_TOLE_L.B, ZL), 90);
    if (foot && SP && !DRY) await link('toles bas > SP', foot.path, foot.name, SP, 'Input1', B);
    const C1 = await build('toles coin 1', REC.merger, W(181, V_TOLE_L.B, ZL), 270);
    const C2 = await build('toles coin 2', REC.merger, W(181, V_TOLE_L.A, ZL), 180);
    if (SP && C1 && !DRY) await link('toles SP > coin 1', SP, await sortieVers(SP, W(181, V_TOLE_L.B, ZL)), C1, await entree(C1, W(175, V_TOLE_L.B, ZL)), B);
    if (C1 && C2 && !DRY) await link('toles coin 1 > coin 2', C1, 'Output1', C2, await entree(C2, W(181, V_TOLE_L.B, ZL)), B);
    for (const [row, list, from] of [['B', RB, SP], ['A', RA, C2]]) {
      let prev = from, pn = null;
      for (const m of list.slice().reverse()) {
        const u = m.u + du(m, 600), S = await build('toles ' + m.key, REC.splitter, W(u, V_TOLE_L[row], ZL), 180);
        if (!pn && prev && !DRY) pn = row === 'B' ? await sortieVers(prev, W(u, V_TOLE_L.B, ZL)) : 'Output1';
        await link('toles > ' + m.key, prev, pn, S, 'Input1', B);
        const toward = row === 'A' ? { x: 0, y: -1 } : { x: 0, y: 1 };
        const f = await liftDown('toles ' + m.key + ' ascenseur', A('melangeur ' + m.key), 'Input1', ZL, toward);
        if (f && S) await link('toles ' + m.key + ' > pied', S, await sortieVers(S, W(u, 0, ZL)), f.path, f.name, B);
        prev = S; pn = 'Output1';
      }
    }
  },
  // courant de la cellule : poteau (229, -5) relie au poteau de la pile, raffineries ; cadence des constructeurs de la pile
  async tolesCourant() {
    etiquettes('module:n309', 'circuit:n309', 'role:courant');
    const P = await build('poteau toles', REC.pole, W(U_RAF, -5, ZB), CAPJ);
    if (DRY) return;
    await cable('poteau toles > pile', P, PILE_POLES['poteau 0']);
    for (const k of RAF.keys()) await cable('raffinerie R' + k, A('raffinerie R' + k), P);
    const PS = fs.existsSync(PILE_FILE) ? JSON.parse(fs.readFileSync(PILE_FILE, 'utf8')).machines || {} : {};
    for (const [k, a] of Object.entries(PS)) if (!st.links['cadence ' + k]) { await call('setClock', a, CAD.constructeur); st.links['cadence ' + k] = CAD.constructeur; save(); }
  },
  // controle : marche des melangeurs
  async verifie() {
    const out = [];
    for (const m of RA.concat(RB)) {
      const a = A('melangeur ' + m.key);
      if (!a) { out.push(m.key + ' -'); continue; }
      const s = await call('machine', a);
      out.push(m.key + ' ' + Math.round((s.productivity || 0) * 100) + '%');
    }
    console.log(out.join(' | '));
  },
};

(async () => {
  const noms = (process.argv[2] || '').split(',').filter(Boolean);
  if (!noms.length || noms.some((n) => !PHASES[n])) { console.error('usage : node n309.js <' + Object.keys(PHASES).join('|') + '>[,...] [--dry]'); process.exit(2); }
  for (const n of noms) { console.log('=== ' + n); await PHASES[n](); }
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
