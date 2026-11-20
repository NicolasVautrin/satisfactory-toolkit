// Atelier d'acide nitrique du puits d'azote g6 (utilisateur, 05/11/2026 : « on va s'occuper de l'acide nitrique »,
// emplacement « go » : plateau a l'est de la ligne bauxite -> terminus g, balise « atelier acide »). L'azote est
// transforme sur place, comme a l'ouest (nitrique-ouest.js), et l'acide part au quai fluide du terminus S150 O169.
// Recettes de l'optimiseur, lues en jeu : 120 azote + 30 eau + 10 toles -> 30 acide (melangeur a 100 %, regle de
// l'utilisateur du 01/11/2026 « les melangeurs c'est pas 250%, c'est 100% ») ; pressuriseur a 250 % : 7 satellites purs
// x 300 m3/min = 2 100 m3 d'azote pour 18 melangeurs (2 160, 97 %).
//
// Repere du coeur g6 (BP_FrackingCore5) : u le long de la voie vers le terminus (cap 130), v vers l'est (cote des quais),
// en metres ; plancher a 176 m (ZB), au-dessus des rochers du plateau (sol 150-155 m, bosses jusqu'a 174 m).
//  - rangee A : 8 melangeurs, centres u 70..210 (pas 20), v 30, cap 130 (entrees vers +v) ;
//  - rangee B : 10 melangeurs, centres u 50..230, v 63, cap 310 (entrees vers -v) : les deux rangees se font face ;
//  - couloir entre les faces (v 38 a 55) : toles A v 41 (+5 m), eau A v 44 (+4 m), azote v 46,5 (+2,5 m, lignes du
//    dessus en pile a +5,5 / +8,5 / +11,5 m), eau B v 49, toles B v 52 ; derivations : comme a l'ouest (9,5 m pour
//    l'azote, 7 m pour l'eau, 4 m d'ascenseur pour les toles) ;
//  - acide : derriere chaque rangee (A v 15, B v 78, 7,6 m apres la sortie), vers le bout de l'atelier (+u).
// Lignes d'azote (Mk2, 600 m3/min au plus par tuyau), par groupes de satellites proches :
//  L1 (28 + 34) -> B0 A0 B1 A1 B2 (u 52..92), par le cote de B0 ;
//  L2 (31 + 33) -> A2 B3 A3 B4, jonction debout G3 (u 140), A4 B5 A5 B6 (u 108..172), par son debut (u 108) ;
//  L3 (30, 300 m3) : complement de L2, descente verticale dans G3 (8 jonctions pour 900 m3, aucun tuyau au-dela de 600) ;
//  L4 (29 + 32) -> jonction debout G4 (u 180), A6 B7 A7 B8 B9 (u 188..232), descente verticale dans G4.
//  Extracteurs -> jonction basse -> montee (pompe Mk2) -> palier a la hauteur de sa ligne (+0 / +3 / +6 / +9 m) ->
//  couloir (u 36) -> relais tous les 40 m au plus. Jonction debout (roulis -90) : Connection0 -u, 1 +u, 2 haut, 3 bas.
// Phases : puits | machines | azote | acide | courant | verifie ; (a venir : eau (plan d'eau du sud-est), export vers le
// quai fluide, toles). usage : node nitrique-g6.js <phase>[,<phase>...] [--dry]
// Etat : nitrique-g6-state.json (non versionne).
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
  fracking: 'Recipe_FrackingExtractor_C', tank: 'Recipe_IndustrialTank_C', refinery: 'Recipe_OilRefinery_C',
  belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C',
  merger: 'Recipe_ConveyorAttachmentMerger_C', splitter: 'Recipe_ConveyorAttachmentSplitter_C',
};
const B = { recipe: REC.belt }; // link() : convoyeur au lieu d'un tuyau
// cellule de toles : v des 5 raffineries (rangee u 294) ; pieces de la pile (pile.js, etat acide-g6-toles-pile-state.json)
const RAF = [113, 124, 135, 146, 157];
const PILE_FILE = path.join(__dirname, 'acide-g6-toles-pile-state.json');
const PIECES = fs.existsSync(PILE_FILE) ? JSON.parse(fs.readFileSync(PILE_FILE, 'utf8')).parts || {} : {};
const PILE_ARRIVEE = PIECES['arrivee 0 pile 0'], PILE_COLLECTEUR = PIECES['collecteur pile 0'], PILE_POTEAU = PIECES['poteau 0'];
const ACIDE = 'Recipe_NitricAcid_C';
const CORE = PREFIX + 'BP_FrackingCore5';
const POTEAU_G6 = PREFIX + 'Build_PowerPoleMk2_C_2143186754'; // poteau alimente pose au puits g6 (circuit principal)
const LAC = PREFIX + 'FGWaterVolume88', Z_LAC = 251; // plan d'eau du sud-est, surface lue sur sa boite (z -453 + 704)
const QUAI_FLUIDE = PREFIX + 'Build_TrainDockingStationLiquid_C_2147452448'; // quai 4 du terminus S150 O169

// --- repere
const G = { x: -143896, y: 122197 }, U = { x: -0.642788, y: 0.766044 }, V = { x: 0.766044, y: 0.642788 };
const ZB = 17600;
const W = (u, v, z) => ({ x: Math.round(G.x + 100 * (u * U.x + v * V.x)), y: Math.round(G.y + 100 * (u * U.y + v * V.y)), z: Math.round(z) });
const L = (p) => { const dx = (p.x - G.x) / 100, dy = (p.y - G.y) / 100; return { u: dx * U.x + dy * U.y, v: dx * V.x + dy * V.y }; };
const CAPJ = 130; // jonctions : Connection0 -u, Connection1 +u, Connection2 -v, Connection3 +v

// --- machines
const RA = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ key: 'A' + k, u: 70 + 20 * k, v: 30, cap: 130 }));
const RB = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => ({ key: 'B' + k, u: 50 + 20 * k, v: 63, cap: 310 }));
// decalages en u des connecteurs (A : x local = +u ; B : x local = -u) : azote x -200, eau x -600, toles (Input1) x 600,
// acide x -600 (y +740)
const du = (m, xLocal) => (m.cap === 130 ? xLocal : -xLocal) / 100;
const V_AZ = 46.5, V_EAU = { A: 44, B: 49 }, V_TOLE = { A: 41, B: 52 }, V_ACIDE = { A: 15, B: 78 };
const Z_AZ = ZB + 250, Z_EAU = ZB + 400, Z_TOLE = ZB + 500, Z_ACIDE = ZB + 175;
const PILE = { L1: 0, L2: 300, L3: 600, L4: 900 }; // hauteur des lignes au-dessus de Z_AZ dans le couloir
// lignes d'azote : melangeurs servis, satellites
// chaine : jonctions du couloir dans l'ordre (G3 / G4 : jonctions debout ou descendent L3 et L4)
const LIGNES = {
  L1: { chaine: ['B0', 'A0', 'B1', 'A1', 'B2'], sats: ['28', '34'] },
  L2: { chaine: ['A2', 'B3', 'A3', 'B4', 'G3', 'A4', 'B5', 'A5', 'B6'], sats: ['31', '33'] },
  L3: { chaine: [], sats: ['30'] },
  L4: { chaine: ['G4', 'A6', 'B7', 'A7', 'B8', 'B9'], sats: ['29', '32'] },
};
const GU = { G3: 140, G4: 180 };
// jonction basse (pres de ses satellites, a la hauteur des sorties), palier de montee (12 m plus loin) et relais avant
// le couloir, en (u, v)
const MONTEE = {
  L1: { bas: [47, 4], haut: [47, 16], vers: [] },
  L2: { bas: [-29, -10], haut: [-17, -10], vers: [[10, 18]] },
  L3: { bas: [-9, -24], haut: [3, -24], vers: [[20, 11]] },
  L4: { bas: [3, 14], haut: [15, 14], vers: [] },
};
const ENTREE = 36; // u ou les lignes L2..L4 entrent dans le couloir
// relais dans le couloir ; dernier point : L2 descend sur A2 (cote -u), L3 et L4 a la verticale de G3 / G4
const COULOIR = { L2: [76, 96], L3: [76, 116, 140], L4: [76, 116, 156, 180] };
const MACH = Object.fromEntries(RA.concat(RB).map((m) => [m.key, m]));

const FILE = path.join(__dirname, 'nitrique-g6-state.json');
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
// connecteur libre d'une jonction le mieux tourne vers un point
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
// tuyau (defaut) ou convoyeur / ascenseur (opts.recipe) entre deux connecteurs
async function link(key, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(34), 'a construire'); return null; }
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
// tuyau entre deux jonctions (ou une piece et une jonction) : connecteurs choisis par la geometrie quand non donnes
async function tuyau(key, a, an, b, bn) {
  if (st.links[key]) return st.links[key];
  if (!a || !b) { console.log(key.padEnd(34), 'a construire'); return null; }
  const pa = an ? null : (await call('pose', b)).location, pb = bn ? null : (await call('pose', a)).location;
  return link(key, a, an || await vers(a, pa), b, bn || await vers(b, pb));
}
// ascenseur vertical entre deux connecteurs empiles (meme verticale ; regle de l'utilisateur : pas de raccord par tolerance
// entre connecteurs decales, un bout resterait dans le vide)
const linkLift = (key, from, fromName, to, toName) => link(key, from, fromName, to, toName, { recipe: REC.lift });
// ascenseur d'un connecteur jusqu'a l'altitude z, a sa verticale, pied tourne vers dir (unitaire) : { path, name } du pied
async function liftDown(key, from, fromName, z, dir) {
  if (!st.links[key]) {
    if (!from || DRY) { console.log(key.padEnd(34), DRY ? 'essai : a poser' : 'a construire'); return null; }
    const c = (await call('connections', from)).find((x) => x.name === fromName);
    const why = [];
    // colonne 3 m devant le connecteur (mesure en jeu, tracer.js BELT.LIFT)
    const col = { x: c.location.x + 300 * c.normal.x, y: c.location.y + 300 * c.normal.y, z };
    for (const scroll of [0, 90, 180, 270]) {
      const r = await call('belt', REC.lift, from, fromName, col, { endZ: z, snapTolerance: 400, endScroll: scroll });
      if (!r.built) { why.push(scroll + ' : ' + JSON.stringify(r.blocking || r).slice(0, 100)); continue; }
      // pied : connecteur le plus bas ; deja raccorde (le jeu accroche le connecteur en face, a la longueur du bras de
      // l'ascenseur, 3 m : repartiteur sous l'entree d'un melangeur), ou libre et tourne vers dir
      const f = (await call('connections', r.actor)).filter((x) => /ConveyorAny/.test(x.name)).sort((a, b) => a.location.z - b.location.z)[0];
      if (f && (f.connected || f.normal.x * dir.x + f.normal.y * dir.y >= 0.9)) { st.links[key] = r.actor; save(); console.log(key.padEnd(34), 'construit ' + short(r.actor) + (f.connected ? ' (pied raccorde)' : '')); break; }
      why.push(scroll + ' : pied mal tourne');
      await call('dismantle', r.actor, true);
      await new Promise((res) => setTimeout(res, 1500));
    }
    if (!st.links[key]) throw new Error(key + ' : ascenseur non pose (' + why.join(' ; ') + ')');
  }
  const f = (await call('connections', st.links[key])).filter((x) => /ConveyorAny/.test(x.name)).sort((a, b) => a.location.z - b.location.z)[0];
  return f && !f.connected ? { path: st.links[key], name: f.name } : null; // null : pied deja raccorde
}
// pompe Mk2 sur un tuyau, au premier point accepte entre zmin et zmax (nitrique-ouest.js)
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
const sat = (n) => PREFIX + 'BP_FrackingSatellite' + n;

const PHASES = {
  // pressuriseur sur le coeur (250 %, 3 eclats), puis un extracteur par satellite, sortie tournee vers la jonction basse
  // de sa ligne
  async puits() {
    if (!A('pressuriseur')) {
      const c = (await call('pose', CORE)).location;
      const r = await call('buildAim', REC.smasher, { x: c.x, y: c.y, z: c.z + 1500 }, c, { dryRun: DRY, onActor: CORE });
      report('pressuriseur', r);
      if (r.built) { st.actors.pressuriseur = r.actor; save(); }
    }
    await regle('pressuriseur', null, 2.5);
    if (DRY && !A('pressuriseur')) { console.log('extracteurs'.padEnd(34), 'apres le pressuriseur (satellites actives par lui)'); return; }
    // les satellites ne s'activent que pressuriseur en marche (Factory_TickProducing -> Factory_SetSatellitesActive,
    // lu dans Ghidra le 05/11/2026 ; sans courant : FGCDNeedsFrackingSatelliteNode) : cable d'abord, puis attente
    await cable('pressuriseur', A('pressuriseur'), POTEAU_G6);
    for (let i = 0; i < 20 && !DRY; i++) {
      if ((await call('dump', sat(LIGNES.L1.sats[0]), 1, 1, ['mState'])).mState) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    for (const [ln, l] of Object.entries(LIGNES)) {
      for (const n of l.sats) {
        const key = 'extracteur ' + n;
        if (A(key)) continue;
        const s = (await call('pose', sat(n))).location, b = W(...MONTEE[ln].bas, s.z);
        const yaw = Math.round((Math.atan2(b.y - s.y, b.x - s.x) * 180) / Math.PI);
        const r = await call('buildAim', REC.fracking, { x: s.x, y: s.y, z: s.z + 1500 }, s, { dryRun: DRY, onActor: sat(n), scrollRotation: yaw });
        report(key, r);
        if (r.built) { st.actors[key] = r.actor; save(); }
      }
    }
  },
  async machines() {
    for (const m of RA.concat(RB)) await build('melangeur ' + m.key, REC.blender, W(m.u, m.v, ZB), m.cap);
    for (const m of RA.concat(RB)) await regle('melangeur ' + m.key, ACIDE, 1);
  },
  // azote : extracteurs -> jonction basse (a la hauteur de leurs sorties) -> montee (pompe) -> palier -> couloir
  async azote() {
    for (const [ln, l] of Object.entries(LIGNES)) {
      const ex = l.sats.map((n) => A('extracteur ' + n));
      const zo = ex[0] && !DRY ? Math.round((await call('connections', ex[0]))[0].location.z) : ZB - 2000;
      const zl = Z_AZ + PILE[ln];
      const bas = await J(ln + ' bas', ...MONTEE[ln].bas, zo);
      const haut = await J(ln + ' haut', ...MONTEE[ln].haut, zl);
      for (const [i, n] of l.sats.entries()) await tuyau('extracteur ' + n + ' > ' + ln, ex[i], 'FGPipeConnectionFactory', bas);
      const mt = await tuyau(ln + ' montee', bas, null, haut, null);
      await pompe(ln + ' pompe', mt, zo + 300, zl - 300);
    }
    // couloir : jonctions des melangeurs (a Z_AZ) ; derivation -v vers A, +v vers B ; G3 / G4 debout
    const jm = {};
    for (const l of Object.values(LIGNES)) for (const k of l.chaine) {
      if (GU[k]) { jm[k] = await JD('azote ' + k, GU[k], V_AZ, Z_AZ); continue; }
      const m = MACH[k];
      jm[k] = await J('azote ' + k, m.u + du(m, -200), V_AZ, Z_AZ);
      await link('azote ' + k + ' > melangeur', jm[k], k[0] === 'A' ? 'Connection2' : 'Connection3', A('melangeur ' + k), 'PipeInputFactory');
    }
    for (const l of Object.values(LIGNES)) for (let i = 1; i < l.chaine.length; i++) {
      const a = l.chaine[i - 1], b = l.chaine[i];
      await link('azote ' + a + ' > ' + b, jm[a], 'Connection1', jm[b], 'Connection0');
    }
    // L1 : palier -> premiere jonction (B0) par son cote -v
    await tuyau('L1 haut > B0', A('L1 haut'), null, jm.B0, 'Connection2');
    // L2..L4 : palier -> relais -> entree du couloir (u 36, v 46,5) -> relais a la hauteur de la ligne -> arrivee
    for (const ln of ['L2', 'L3', 'L4']) {
      const zl = Z_AZ + PILE[ln];
      let prev = A(ln + ' haut');
      for (const [i, [u, v]] of MONTEE[ln].vers.entries()) {
        const r = await J(ln + ' vers ' + i, u, v, zl);
        await tuyau(ln + ' > vers ' + i, prev, null, r, null);
        prev = r;
      }
      const e = await J(ln + ' entree', ENTREE, V_AZ, zl);
      await tuyau(ln + ' > entree', prev, null, e, 'Connection0');
      prev = e;
      const us = COULOIR[ln];
      for (const [i, u] of us.entries()) {
        const last = i === us.length - 1 && ln !== 'L2';
        const r = await (last ? JD : J)(ln + ' relais ' + i, u, V_AZ, zl);
        await link(ln + ' > relais ' + i, prev, 'Connection1', r, 'Connection0');
        prev = r;
      }
      if (ln === 'L2') await link('L2 > A2', prev, 'Connection1', jm.A2, 'Connection0');
      else await link(ln + ' descente', prev, 'Connection3', jm[ln === 'L3' ? 'G3' : 'G4'], 'Connection2');
    }
  },
  // acide : sortie de chaque melangeur -> jonction 7,6 m derriere -> collecteur vers +u. Au bout, le collecteur A passe
  // par un relais (u 230) jusqu'a la sortie (u 256) ; le collecteur B monte a la verticale (jonctions debout, u 244) a
  // +14,5 m, traverse au-dessus du couloir (u 256) et redescend sur la sortie par son cote +v.
  async acide() {
    for (const [row, list] of [['A', RA], ['B', RB]]) {
      let prev = null;
      for (const m of list) {
        const j = await J('acide ' + m.key, m.u + du(m, -600), V_ACIDE[row], Z_ACIDE);
        await link('melangeur ' + m.key + ' > acide', A('melangeur ' + m.key), 'PipeOutputFactory', j, row === 'A' ? 'Connection3' : 'Connection2');
        if (prev) await link('acide > ' + m.key, prev, 'Connection1', j, 'Connection0');
        prev = j;
      }
    }
    const ra = await J('acide A relais', 230, V_ACIDE.A, Z_ACIDE);
    const sa = await J('acide sortie', 256, V_ACIDE.A, Z_ACIDE);
    await link('acide A7 > relais', A('acide A7'), 'Connection1', ra, 'Connection0');
    await link('acide relais > sortie', ra, 'Connection1', sa, 'Connection0');
    const b0 = await JD('acide B pied', 244, V_ACIDE.B, Z_ACIDE);
    const b1 = await JD('acide B tete', 244, V_ACIDE.B, ZB + 1450);
    const b2 = await J('acide B coin', 256, V_ACIDE.B, ZB + 1450);
    const b3 = await J('acide B travers', 256, V_AZ, ZB + 1450);
    await link('acide B9 > pied', A('acide B9'), 'Connection1', b0, 'Connection0');
    await link('acide B montee', b0, 'Connection2', b1, 'Connection3');
    await link('acide B tete > coin', b1, 'Connection1', b2, 'Connection0');
    await link('acide B coin > travers', b2, 'Connection2', b3, 'Connection3');
    await link('acide B travers > sortie', b3, 'Connection2', sa, 'Connection3');
    // montee de 12,75 m : plus que la poussee d'une sortie de machine (10 m) -> pompe Mk2 sur la verticale
    await pompe('acide B pompe', st.links['acide B montee'], Z_ACIDE + 300, ZB + 1150);
  },
  // courant : poteaux Mk3 a l'exterieur des rangees (A v 8, B v 86) et deux poteaux au puits (pressuriseur, pompes),
  // relies entre eux et au poteau alimente du puits g6 (6 cables par poteau Mk3 au plus)
  async courant() {
    const PA = [80, 140, 200].map((u) => ['poteau A ' + u, u, 8]);
    const PB = [60, 120, 180, 240].map((u) => ['poteau B ' + u, u, 86]);
    const PP = [['poteau puits 1', 20, 0], ['poteau puits 2', 40, 0]];
    for (const [k, u, v] of PA.concat(PB, PP)) await build(k, REC.pole, W(u, v, ZB), CAPJ);
    if (DRY) return;
    const near = (m, list) => list.slice().sort((a, b) => Math.abs(a[1] - m.u) - Math.abs(b[1] - m.u))[0][0];
    for (const m of RA) await cable('melangeur ' + m.key, A('melangeur ' + m.key), A(near(m, PA)));
    for (const m of RB) await cable('melangeur ' + m.key, A('melangeur ' + m.key), A(near(m, PB)));
    for (let i = 1; i < PA.length; i++) await cable(PA[i - 1][0] + ' > ' + PA[i][0], A(PA[i][0]), A(PA[i - 1][0]));
    for (let i = 1; i < PB.length; i++) await cable(PB[i - 1][0] + ' > ' + PB[i][0], A(PB[i][0]), A(PB[i - 1][0]));
    // poteau g6 : pressuriseur (phase puits), puits 1 ; puits 1 : pompes L2 et L3, puits 2 ; puits 2 : pompes L1 et
    // L4, rangees A et B
    await cable('g6 > puits 1', A('poteau puits 1'), POTEAU_G6);
    for (const ln of ['L2', 'L3']) await cable(ln + ' pompe', A(ln + ' pompe'), A('poteau puits 1'));
    await cable('puits 1 > puits 2', A('poteau puits 2'), A('poteau puits 1'));
    for (const ln of ['L1', 'L4']) await cable(ln + ' pompe', A(ln + ' pompe'), A('poteau puits 2'));
    await cable('puits 2 > A 80', A('poteau A 80'), A('poteau puits 2'));
    await cable('puits 2 > B 60', A('poteau B 60'), A('poteau puits 2'));
    await cable('acide B pompe', A('acide B pompe'), A('poteau B 240'));
  },
  // eau : plan d'eau du sud-est (FGWaterVolume88, surface +2,5 m, 300 m au-dela du bout de l'atelier, derriere un vallon
  // a 30-40 m et un plateau a 120 m qui finit en falaise sur l'eau) ; 5 extracteurs a 100 % (600 pour 540), sorties vers
  // l'atelier (-v) -> collecteur 5 m devant -> colonne montante (u 250, v 356 : 4 troncons de 45 m au plus entre
  // jonctions debout, une pompe Mk2 en bas de chacun) -> conduite a Z_EAU (180 m) le long de u 250 -> tete de la ligne B
  // (v 49, par son cote +v) -> tete de la ligne A (v 44) ; lignes vers -u, derivation de 7 m vers chaque melangeur.
  async eau() {
    const EX = [206, 228, 250, 272, 294];
    for (const [i, u] of EX.entries()) {
      const key = 'eau extracteur ' + i;
      if (A(key)) continue;
      const p = W(u, 372, 0);
      const r = await call('buildAim', 'Recipe_WaterPump_C', { x: p.x, y: p.y, z: 1000 }, { x: p.x, y: p.y, z: Z_LAC - 50 }, { dryRun: DRY, onActor: LAC, scrollRotation: 310 });
      report(key, r);
      if (r.built) { st.actors[key] = r.actor; save(); }
    }
    const zo = A('eau extracteur 0') && !DRY ? Math.round((await call('connections', A('eau extracteur 0')))[0].location.z) : Z_LAC + 240;
    let prev = null;
    for (const [i, u] of EX.entries()) {
      const j = await J('eau collecteur ' + i, u, 362, zo);
      await link('eau extracteur ' + i + ' > collecteur', A('eau extracteur ' + i), 'FGPipeConnectionFactory', j, 'Connection3');
      if (prev) await link('eau collecteur ' + (i - 1) + ' > ' + i, prev, 'Connection1', j, 'Connection0');
      prev = j;
    }
    // colonne : jonctions debout cap 220 (Connection0 +v vers le collecteur, 1 -v vers l'atelier, 2 haut, 3 bas)
    const ZS = [zo, 5000, 9500, 14000, Z_EAU];
    const col = [];
    for (const [i, z] of ZS.entries()) col.push(await build('eau colonne ' + i, REC.junction, W(250, 356, z), 220, Object.assign({ roll: -90 }, AIR)));
    await link('eau collecteur > colonne', A('eau collecteur 2'), 'Connection2', col[0], 'Connection0');
    for (let i = 1; i < col.length; i++) {
      const t = await link('eau colonne ' + (i - 1) + ' > ' + i, col[i - 1], 'Connection2', col[i], 'Connection3');
      await pompe('eau pompe ' + i, t, ZS[i - 1] + 300, ZS[i - 1] + 1500);
    }
    // conduite vers l'atelier
    prev = col[col.length - 1];
    let pn = 'Connection1';
    for (const v of [316, 276, 236, 196, 156, 116, 80]) {
      const r = await J('eau conduite ' + v, 250, v, Z_EAU);
      await link('eau > conduite ' + v, prev, pn, r, 'Connection3');
      prev = r; pn = 'Connection2';
    }
    const tB = await J('eau tete B', 250, V_EAU.B, Z_EAU), tA = await J('eau tete A', 250, V_EAU.A, Z_EAU);
    await link('eau conduite > tete B', prev, pn, tB, 'Connection3');
    await link('eau tete B > tete A', tB, 'Connection2', tA, 'Connection3');
    // lignes des rangees, du bout vers le debut (-u) ; ligne A : relais a u 227 (46 m jusqu'a A7)
    for (const [row, list, tete] of [['A', RA, tA], ['B', RB, tB]]) {
      let p = tete;
      if (row === 'A') { const r = await J('eau A relais', 227, V_EAU.A, Z_EAU); await link('eau tete A > relais', p, 'Connection0', r, 'Connection1'); p = r; }
      for (const m of list.slice().reverse()) {
        const j = await J('eau ' + m.key, m.u + du(m, -600), V_EAU[row], Z_EAU);
        await link('eau > ' + m.key, p, 'Connection0', j, 'Connection1');
        await link('eau ' + m.key + ' > melangeur', j, row === 'A' ? 'Connection2' : 'Connection3', A('melangeur ' + m.key), 'PipeInputFactory1');
        p = j;
      }
    }
  },
  // courant de l'eau : chaine de poteaux depuis le poteau B 240 jusqu'au bord de l'eau (cables de 100 m au plus)
  async courantEau() {
    const PE = [['poteau eau 1', 250, 160, ZB], ['poteau eau 2', 250, 250, ZB], ['poteau eau 3', 262, 340, ZB],
      ['poteau eau 4', 262, 356, 9000], ['poteau eau 5', 262, 356, 1000]];
    for (const [k, u, v, z] of PE) await build(k, REC.pole, W(u, v, z), CAPJ);
    if (DRY) return;
    let prev = A('poteau B 240');
    for (const [k] of PE) { await cable('vers ' + k, A(k), prev); prev = A(k); }
    for (let i = 0; i < 5; i++) await cable('eau extracteur ' + i, A('eau extracteur ' + i), A('poteau eau 5'));
    for (const i of [1, 2, 3]) await cable('eau pompe ' + i, A('eau pompe ' + i), A('poteau eau 4'));
    await cable('eau pompe 4', A('eau pompe 4'), A('poteau eau 3'));
  },
  // export : sortie de l'atelier (u 256, v 15) -> u 282 -> v 30 -> au-dessus du tampon -> tampon (cuve industrielle a la
  // hauteur du quai, 11 m devant ses entrees, comme les quais de chargement de N204 O100) -> PipeFactoryInput0 du quai
  // fluide (quai 4 du terminus S150 O169, entrees a u 309,3, v 4, 174,4 m, lues en jeu)
  async export() {
    const zq = !DRY ? Math.round((await call('connections', QUAI_FLUIDE)).find((c) => c.name === 'PipeFactoryInput0').location.z) : 17440;
    const T = await build('tampon acide', REC.tank, W(309.3, 15, zq - 175), 310);
    const e1 = await J('export 1', 282, 15, Z_ACIDE), e2 = await J('export 2', 282, 30, Z_ACIDE), e3 = await J('export 3', 309.3, 30, Z_ACIDE);
    await link('acide sortie > export 1', A('acide sortie'), 'Connection1', e1, 'Connection0');
    await link('export 1 > 2', e1, 'Connection3', e2, 'Connection2');
    await link('export 2 > 3', e2, 'Connection1', e3, 'Connection0');
    await link('export 3 > tampon', e3, 'Connection2', T, 'ConnectionAny0');
    await link('tampon > quai', T, 'ConnectionAny1', QUAI_FLUIDE, 'PipeFactoryInput0');
  },
  // Cellule de toles (utilisateur, 06/11/2026 : « go, on fait la cellule de toles ») : au-dela du bout de l'atelier, sur le
  // plateau, plancher ZB. Recettes de l'optimiseur, machines A 100 % (regle de l'utilisateur : seules foreuses,
  // pressuriseurs et generateurs a 250 %) : lingots de fer pur (raffinerie, 35 minerais + 20 eau -> 65 lingots) et toles
  // (constructeur, 30 lingots -> 20 toles) : 5 raffineries (175 minerais, 100 m3 d'eau -> 325 lingots pour 270), 9
  // constructeurs en pile (270 lingots -> 180 toles pour les 18 melangeurs).
  // Pile (pile.js, acide-g6-toles-config-state.json, 9 etages) en (266, 103), cap -140 : entrees vers +u, arrivee
  // (repartiteur, Input1 vers +v) en (278, 104) a 170 m, collecteur (Output1 vers -v) en (251, 102) a 177 m.
  // Raffineries Rk en rangee (294, 113 + 11 k), cap 40 : entrees (minerai Input0 (303, v+2), eau PipeInputFactory (303,
  // v-2)) vers +u, sortie (lingots Output1 (285, v+2)) vers -u -> fusionneur Ck (278, v+2, cap -140, Input3) ; chaine C4
  // -> C0 vers -v -> MI (278, 105) Input1 -> ascenseur vertical de 7 m jusqu'a l'arrivee de la pile.
  async tolesMachines() {
    // premieres poses (2 raffineries a 250 %, 06/11/2026) demontees
    for (const k of ['raffinerie 1', 'raffinerie 2']) {
      if (A(k) && !DRY) { await call('dismantle', A(k), true); delete st.actors[k]; delete st.links['recette ' + k]; delete st.links['place ' + k]; save(); console.log(k.padEnd(34), 'premiere pose demontee'); await new Promise((r) => setTimeout(r, 1500)); }
    }
    for (const k of RAF.keys()) await build('raffinerie R' + k, REC.refinery, W(294, RAF[k], ZB), 40);
    for (const k of RAF.keys()) await regle('raffinerie R' + k, 'Recipe_Alternate_PureIronIngot_C', 1);
  },
  // lingots : Rk -> Ck Input3, chaine Ck vers -v (Output1 -> Input1) ; C0 Output1 -> ascenseur (colonne 3 m devant, pied
  // a 170 m tourne vers -v) -> convoyeur de 6 m -> arrivee de la pile. Premier montage (fusionneur au-dessus de l'arrivee,
  // ascenseur entre sa sortie vers -v et l'entree de l'arrivee vers +v) impossible : connecteurs empiles mais de cotes
  // opposes (regle : meme verticale, MEME cote), demonte
  async tolesLingots() {
    if (A('lingots fusion') && !DRY) {
      for (const k of ['lingots C0 > fusion']) if (st.links[k]) { await call('dismantle', st.links[k], true); delete st.links[k]; }
      await call('dismantle', A('lingots fusion'), true); delete st.actors['lingots fusion']; save();
      console.log('lingots fusion'.padEnd(34), 'demonte'); await new Promise((r) => setTimeout(r, 1500));
    }
    for (const k of RAF.keys()) {
      const C = await build('lingots C' + k, REC.merger, W(278, RAF[k] + 2, ZB + 100), -140);
      await link('lingots R' + k + ' > C' + k, A('raffinerie R' + k), 'Output1', C, 'Input3', B);
    }
    for (const k of RAF.keys()) if (k) await link('lingots C' + k + ' > C' + (k - 1), A('lingots C' + k), 'Output1', A('lingots C' + (k - 1)), 'Input1', B);
    const zA = PILE_ARRIVEE && !DRY ? Math.round((await call('connections', PILE_ARRIVEE)).find((c) => c.name === 'Input1').location.z) : ZB - 600;
    const foot = await liftDown('lingots C0 > bas', A('lingots C0'), 'Output1', zA, { x: -V.x, y: -V.y });
    if (foot) await link('lingots bas > pile', foot.path, foot.name, PILE_ARRIVEE, 'Input1', B);
  },
  // toles : collecteur de la pile -> ascenseur (colonne 3 m devant, 173 m) -> le long de u 251 vers -v -> SP (251, 57) :
  // Output2 (-u) = ligne B ; Output1 (-v) -> coin (251, 36) -> ligne A. Lignes SOUS les melangeurs a 173 m (sous leur
  // plancher, rien d'autre n'y passe), repartiteurs cap -50 juste sous l'entree Input1 de chacun, sortie tournee du meme
  // cote qu'elle (A : v 36, Output2 vers +v ; B : v 57, Output3 vers -v) ; ascenseur de 4 m entre les deux connecteurs
  // empiles (meme verticale, meme cote ; colonne 3 m devant, dans le couloir).
  async tolesDistrib() {
    const ZL = ZB - 300;
    const foot = await liftDown('toles collecteur > bas', PILE_COLLECTEUR, 'Output1', ZL, { x: -V.x, y: -V.y });
    const SP = await build('toles SP', REC.splitter, W(251, 57, ZL), -140);
    if (foot) await link('toles bas > SP', foot.path, foot.name, SP, 'Input1', B);
    const C = await build('toles coin A', REC.merger, W(251, 36, ZL), -50);
    await link('toles SP > coin A', SP, 'Output1', C, 'Input2', B);
    for (const [row, list, vl, out, from, fromName] of [['B', RB, 57, 'Output3', SP, 'Output2'], ['A', RA, 36, 'Output2', C, 'Output1']]) {
      let prev = from, pn = fromName;
      for (const m of list.slice().reverse()) {
        const u = m.u + du(m, 600), S = await build('toles ' + m.key, REC.splitter, W(u, vl, ZL), -50);
        await link('toles > ' + m.key, prev, pn, S, 'Input1', B);
        // ascenseur pose depuis l'entree du melangeur (colonne 3 m devant, pied a 173 m tourne vers le repartiteur), puis
        // convoyeur de 3 m repartiteur -> pied (un ascenseur entre deux connecteurs donnes est refuse : accroche au depart
        // echouee, comme a l'arrivee de la pile)
        const toward = row === 'A' ? { x: -V.x, y: -V.y } : { x: V.x, y: V.y };
        const f = await liftDown('toles ' + m.key + ' ascenseur', A('melangeur ' + m.key), 'Input1', ZL, toward);
        if (f) await link('toles ' + m.key + ' > pied', S, out, f.path, f.name, B);
        prev = S; pn = 'Output1';
      }
    }
  },
  // eau des raffineries (la conduite des melangeurs est a 525 m3/min sur 600) : 6e extracteur (u 316, v 372) -> colonne
  // (316, 356, 4 troncons a pompe) -> conduite le long de u 316 a Z_EAU -> coin (310, 165) -> jonctions Wk (310, v-2) vers
  // -v, derivation de 7 m (Connection0, -u) vers l'entree d'eau de chaque raffinerie
  async tolesEau() {
    const key = 'eau extracteur 5';
    if (!A(key)) {
      const p = W(316, 372, 0);
      const r = await call('buildAim', 'Recipe_WaterPump_C', { x: p.x, y: p.y, z: 1000 }, { x: p.x, y: p.y, z: Z_LAC - 50 }, { dryRun: DRY, onActor: LAC, scrollRotation: 310 });
      report(key, r);
      if (r.built) { st.actors[key] = r.actor; save(); }
    }
    const zo = A(key) && !DRY ? Math.round((await call('connections', A(key)))[0].location.z) : Z_LAC + 240;
    const j0 = await J('eau 2 collecteur', 316, 362, zo);
    await link('eau extracteur 5 > collecteur', A(key), 'FGPipeConnectionFactory', j0, 'Connection3');
    const ZS = [zo, 5000, 9500, 14000, Z_EAU], col = [];
    for (const [i, z] of ZS.entries()) col.push(await build('eau 2 colonne ' + i, REC.junction, W(316, 356, z), 220, Object.assign({ roll: -90 }, AIR)));
    await link('eau 2 collecteur > colonne', j0, 'Connection2', col[0], 'Connection0');
    for (let i = 1; i < col.length; i++) {
      const t = await link('eau 2 colonne ' + (i - 1) + ' > ' + i, col[i - 1], 'Connection2', col[i], 'Connection3');
      await pompe('eau 2 pompe ' + i, t, ZS[i - 1] + 300, ZS[i - 1] + 1500);
    }
    let prev = col[col.length - 1], pn = 'Connection1';
    for (const v of [316, 276, 236, 196, 165]) {
      const r = await J('eau 2 conduite ' + v, 316, v, Z_EAU);
      await link('eau 2 > conduite ' + v, prev, pn, r, 'Connection3');
      prev = r; pn = 'Connection2';
    }
    const c = await J('eau 2 coin', 310, 165, Z_EAU);
    await link('eau 2 > coin', prev, 'Connection0', c, 'Connection1');
    prev = c;
    for (const k of [...RAF.keys()].reverse()) {
      const w = await J('eau 2 W' + k, 310, RAF[k] - 2, Z_EAU);
      await link('eau 2 > W' + k, prev, 'Connection2', w, 'Connection3');
      await link('eau 2 W' + k + ' > R' + k, w, 'Connection0', A('raffinerie R' + k), 'PipeInputFactory');
      prev = w;
    }
  },
  // minerai : repartiteurs Sk (307, v+2, cap 40, vers +v) devant chaque raffinerie (Output3, -u -> Input0, 4 m) ; S0 Input1
  // (vers -v) recoit la ligne en l'air de la prise sur la ligne de fer g4 (phase tolesPrise)
  async tolesMinerai() {
    for (const k of RAF.keys()) {
      const S = await build('minerai S' + k, REC.splitter, W(307, RAF[k] + 2, ZB + 100), 40);
      await link('minerai S' + k + ' > R' + k, S, 'Output3', A('raffinerie R' + k), 'Input0', B);
      if (k) await link('minerai S' + (k - 1) + ' > S' + k, A('minerai S' + (k - 1)), 'Output1', S, 'Input1', B);
    }
  },
  // prise : repartiteur pose sur le troncon 8 de la ligne de fer g4 (sur le replat, 126 m ; le jeu coupe le convoyeur),
  // puis ligne en l'air de sa sortie laterale tournee vers la cellule jusqu'a S0 Input1 (tracer.js --aerien, beltline.js)
  async tolesPrise() {
    if (!A('minerai prise') && !DRY) {
      // troncons 8 et 9 de la ligne g4 sur le replat ; points essayes le long de la courbe (au milieu du troncon 8 :
      // FGCDConveyorAttachmentTooSharpTurn, la courbe y tourne trop pour un repartiteur), le premier accepte a blanc
      let done = null;
      for (const b of ['Build_ConveyorBeltMk6_C_2147346912', 'Build_ConveyorBeltMk6_C_2147346658']) {
        const belt = PREFIX + b, pose = await call('pose', belt), sp = (await call('dump', belt, 3, 30, ['mSplineData'])).mSplineData;
        const yaw = (pose.rotation.yaw * Math.PI) / 180, o = pose.location, w = sp.map((p) => ({ x: o.x + p.Location.X * Math.cos(yaw) - p.Location.Y * Math.sin(yaw), y: o.y + p.Location.X * Math.sin(yaw) + p.Location.Y * Math.cos(yaw), z: o.z + p.Location.Z }));
        const a = w[0], z = w[w.length - 1];
        for (const t of [0.3, 0.7, 0.2, 0.8, 0.4, 0.6]) {
          const at = { x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t, z: a.z + (z.z - a.z) * t };
          const aim = [{ x: at.x + 300, y: at.y, z: at.z + 300 }, at];
          const d = await call('buildAim', REC.splitter, aim[0], aim[1], { dryRun: true, onActor: belt });
          if (d.blocking && d.blocking.length) { console.log('prise', b.slice(-10), 't', t, 'refus', JSON.stringify(d.blocking)); continue; }
          done = await call('buildAim', REC.splitter, aim[0], aim[1], { onActor: belt });
          break;
        }
        if (done) break;
      }
      if (!done) throw new Error('minerai prise : aucun point accepte sur les troncons 8 et 9');
      report('minerai prise', done);
      st.actors['minerai prise'] = done.actor; save();
    }
    if (DRY) return;
    const s0 = (await call('pose', A('minerai S0'))).location;
    const side = (await call('connections', A('minerai prise'))).filter((c) => !c.connected && /Output/.test(c.name))
      .sort((a, b) => (b.normal.x * (s0.x - b.location.x) + b.normal.y * (s0.y - b.location.y)) - (a.normal.x * (s0.x - a.location.x) + a.normal.y * (s0.y - a.location.y)))[0];
    console.log('prise : sortie', side.name, 'vers la cellule');
    const sh = (p) => String(p).split('.').pop();
    const env = Object.assign({}, process.env, { FG_ETIQUETTES: 'circuit:acide-g6,role:toles' });
    const run = (args) => require('child_process').execFileSync(process.execPath, args, { cwd: __dirname, encoding: 'utf8', maxBuffer: 1 << 26, env });
    if (!st.links['minerai ligne trace']) {
      console.log(run(['tracer.js', 'convoyeur', '--de', sh(A('minerai prise')) + '.' + side.name, '--a', sh(A('minerai S0')) + '.Input1', '--nom', 'acide-g6-minerai', '--frais', '--aerien']).split('\n').filter((l) => /ligne|ECHEC/.test(l)).join('\n'));
      st.links['minerai ligne trace'] = 'traces/acide-g6-minerai-ligne.json'; save();
    }
    console.log(run(['beltline.js', 'traces/acide-g6-minerai-ligne.json', 'build', '--nom', 'acide-g6-minerai']).trim().split('\n').slice(-3).join('\n'));
  },
  // courant de la cellule : poteau (312, 135) relie au poteau eau 1, raffineries ; extracteur 5 au poteau eau 5, pompes
  // aux poteaux eau 4 / 3
  async tolesCourant() {
    const P = await build('poteau toles', REC.pole, W(312, 135, ZB), CAPJ);
    if (DRY) return;
    await cable('poteau toles > eau 1', P, A('poteau eau 1'));
    for (const k of RAF.keys()) await cable('raffinerie R' + k, A('raffinerie R' + k), P);
    await cable('eau extracteur 5', A('eau extracteur 5'), A('poteau eau 5'));
    // pompe 1 (10 m) au poteau eau 5 (a 54 m) : depuis le poteau eau 4 (90 m), cable de 96 m refuse (FGCDWireTooLong)
    await cable('eau 2 pompe 1', A('eau 2 pompe 1'), A('poteau eau 5'));
    for (const i of [2, 3]) await cable('eau 2 pompe ' + i, A('eau 2 pompe ' + i), A('poteau eau 4'));
    await cable('eau 2 pompe 4', A('eau 2 pompe 4'), A('poteau eau 3'));
  },
  // controle : marche des melangeurs, azote recu par ligne
  async verifie() {
    const out = [];
    for (const m of RA.concat(RB)) {
      const a = A('melangeur ' + m.key);
      if (!a) { out.push(m.key + ' -'); continue; }
      const s = (await call('machine', a));
      out.push(m.key + ' ' + Math.round((s.productivity || 0) * 100) + '%');
    }
    console.log(out.join(' | '));
  },
};

(async () => {
  etiquettes('circuit:acide-g6');
  const which = (process.argv[2] || '').split(',').filter(Boolean);
  if (!which.length || which.some((p) => !PHASES[p])) throw new Error('phases : ' + Object.keys(PHASES).join(' | '));
  for (const p of which) { console.log('== ' + p + (DRY ? ' (essai)' : '')); await PHASES[p](); }
  if (DRY) console.log(failed ? failed + ' refus' : 'aucun refus');
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
