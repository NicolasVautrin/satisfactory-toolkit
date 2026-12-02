// Montage du bloc nucleaire du site S165 O195 (plan s-site1-cop-rf : 2 modules de combustible + 2 de retraitement), pose a
// l'emplacement de l'hologramme valide par l'utilisateur le 27/11/2026 (« ca me va go » ; implantation : nuke-s165-plan.js).
// Ecrit dans le repere du module nucleaire 1 (module-nuke1.js, coordonnees d'origine du module 1) : le montage valide est
// repris tel quel (« garde ton layout »), tourne et deplace par repere.js (nord d'origine -> bout nord-nord-ouest du bloc,
// est d'origine -> cote), bloc et piles remontes de 17 m (DZ) pour laisser le ras de l'eau aux extracteurs.
// Phases (une par une, a blanc d'abord avec --dry, controle du plan a blanc en fin de phase) :
//   cellules : 8 cellules de traitement (accelerateur + 2 melangeurs), en 2 colonnes de 4 ; recettes a 100 %
//   courant  : poteau Mk3 de chaque cellule (cables vers ses machines), chaine des poteaux entre eux, et ligne de poteaux
//              depuis le circuit principal (poteau Mk2 de la plaine, circuit terminus-g)
//   pilesU, pilesPu, radioactif : piles et arbres radioactifs du bloc
//   champ [R1:7]   : 29 centrales a 250 %, 5 extracteurs d'eau a 100 % chacune, jonctions, pompe
//   courantChamp   : poteau Mk3 par cellule du champ, cables, raccord au circuit du bloc
//   dechetsCollecte : collecte des dechets des centrales -> collecteur -> ascenseur -> tronc de l'arbre des dechets
//   barres [rangees|arbre] : arbre de 32 feuilles des barres d'uranium et arrivee des piles U1b / U2b
//   eauMelangeurs  : eau rendue par les melangeurs -> tampon sureleve -> reseaux d'eau des 29 centrales, clapets
// Etiquettes : module:nuke-s165, circuit:nuke-s165, role:<role>.
// usage : node nuke-s165.js <phase> [--dry] [--site=s222|n192]
// Etat : nuke-s165-state.json (non versionne).
// Second site S222 O139 (utilisateur, 30/11/2026 : « on passe a l'autre site nuke » ; hologramme s222 accepte le 29/11,
// s222-plan.js) : meme montage (regle « memes fonctions = meme montage »), --site=s222 : autre repere, etat
// nuke-s222-state.json, etiquettes module:nuke-s222 / circuit:nuke-s222, piles nuke-s222-*.
'use strict';

const path = require('path');
const { short, etiquettes } = require('./client');
const { repere } = require('./repere');
const { poseur } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
// repere : origine = centre du bloc d'origine (module 1), centre = centre de l'hologramme du bloc ; axe 338 : le nord
// d'origine (-y) va au cap 248 (u de l'hologramme, nord-nord-ouest), l'est d'origine au cap 338
const FRAME = { x: -186319.6251195969, y: 201332.79810252093 };
const O = { x: -86200, y: -254500 };
// uu : remontee du bloc et des piles (melangeurs a 0 m au lieu de -17 m) : repere.js l'ajoute (dz), les hauteurs du module 1
// sont gardees telles quelles (avant le 27/11 au soir, cellules et courant les ecrivaient + DZ : memes positions)
const DZ = 1700;
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
// sites : S222 O139 (s222-plan.js) : bloc pose au point (u -303 ; v 220) du repere du site (axe 0), cap 270 ; le nord
// d'origine du module 1 (-y) va au nord, l'est a l'est : le module 1 sans rotation (axe 0), translate. Arrivee du courant
// : poteau alimente du reseau principal le plus proche (cherche a la pose)
const SITE = (process.argv.find((a) => /^--site=/.test(a)) || '--site=s165').split('=')[1];
const SITES = {
  s165: { centre: FRAME, axe: 338, module: 'nuke-s165', nom: 'bloc nucleaire S165', arrivee: PRE + 'Build_PowerPoleMk2_C_2147301915' },
  s222: { centre: { x: -168989, y: 244393 }, axe: 0, module: 'nuke-s222', nom: 'bloc nucleaire S222', arrivee: null },
  // site nucleaire nord-est (utilisateur, 01/12/2026 : « on attaque la pose du nuke nord-est ») : hologramme n192
  // (n192-plan.js --bloc -600,-625,0 : bloc au point (u -600 ; v -625) du repere du point d'origine N192 E195, cap 0, sur
  // la mer du nord-ouest a -17 m), noeud s112 du plan s-site1-cop-rf-n192f (N254 E135) ; axe = cap + 90 comme S222
  n192: { centre: { x: 134991, y: -254223 }, axe: 90, module: 'nuke-n192', nom: 'bloc nucleaire N192', arrivee: null },
};
const S = SITES[SITE];
if (!S) throw new Error('site inconnu : ' + SITE + ' (' + Object.keys(SITES).join(', ') + ')');
const R = repere({ centre: S.centre, axe: S.axe, origine: O, dz: DZ });
const call = R.call;
const P = poseur({ fichier: path.join(__dirname, S.module + '-state.json'), dry: DRY, nom: S.nom, appel: call });
const { st, save, A } = P;
const TAG = 'module:' + S.module, CIRC = 'circuit:' + S.module;

// --- cellules (module-nuke1.js : ACC, ACC_Y, celluleAcc, RECETTES)
const ACC = { A: -91400, B: -84400 }, ACC_Y = [-247000, -250400, -253800, -257200];
const CELLS = Object.keys(ACC).flatMap((c) => ACC_Y.map((y, i) => ({ id: c + i, x: ACC[c], y })));
// 100 % : seules les foreuses, pressuriseurs, pompes, extracteurs et generateurs depassent 100 % (regle de l'utilisateur,
// gardee par client.js ; le 250 % du module 1 du 28/10/2026 lui est anterieur). 16 melangeurs x 37,5 + 8 accelerateurs x
// 25 = 800 dechets/min pour 720 produits (module 1 a 100 %, 28/10/2026 : « oui passe a 100 % »)
const RECETTES = { acc: ['Recipe_Plutonium_C', 1], mel: ['Recipe_NonFissileUranium_C', 1] };
async function regle(key, recipe, clock) {
  const a = st.actors[key];
  if (!a || DRY || st.links['recette ' + key]) return;
  const r = await call('setRecipe', a, recipe);
  if (clock > 1) {
    const m0 = await call('machine', a), manque = Math.ceil((clock - 1) / 0.5) - (m0.powerShards || 0);
    if (manque > 0) await call('addShards', a, manque);
  }
  const m = await call('setClock', a, clock);
  st.links['recette ' + key] = r.recipe || true; save();
  console.log(('recette ' + key).padEnd(44), r.recipe, Math.round(m.pendingPotential * 1000) / 10 + ' %');
}
async function cellules() {
  for (const c of CELLS) {
    etiquettes(TAG, CIRC, 'role:cellule-traitement');
    for (const s of ['O', 'E']) await P.build(c.id + ' melangeur ' + s, 'Recipe_Blender_C', { x: c.x + (s === 'O' ? -1000 : 1000), y: c.y, z: -1700 }, 0);
    await P.build(c.id + ' accelerateur', 'Recipe_HadronCollider_C', { x: c.x, y: c.y, z: 0 }, 0);
    for (const s of ['O', 'E']) await regle(c.id + ' melangeur ' + s, ...RECETTES.mel);
    await regle(c.id + ' accelerateur', ...RECETTES.acc);
  }
}

// --- courant (module-nuke1.js : XPOT, courantBloc) : un Mk3 par cellule, entre la colonne et l'intervalle ; puis la ligne
// d'arrivee : Mk3 tous les 65 m au plus du poteau Mk2 de la plaine (2147301915, 21 m, circuit principal, releve
// poteaux-proches.js le 27/11/2026) au poteau de la cellule la plus proche, a 17 m sur la mer, au sol sur la plaine
const XPOT = { A: -94500, B: -87900 };
const ARRIVEE = S.arrivee;
async function courant() {
  etiquettes(TAG, CIRC, 'role:courant');
  for (const c of CELLS) {
    const Pc = await P.build(c.id + ' poteau', 'Recipe_PowerPoleMk3_C', { x: XPOT[c.id[0]], y: c.y, z: 0 }, 0);
    await P.cables(['accelerateur', 'melangeur O', 'melangeur E'].map((n) => [Pc, A(c.id + ' ' + n)]), () => c.id + ' poteau');
  }
  // chaine des poteaux du bloc : colonne A (nord -> sud), colonne B, et la rangee 3 de A a B
  const chaine = [];
  for (const col of ['A', 'B']) for (let i = 0; i + 1 < ACC_Y.length; i++) chaine.push([A(col + i + ' poteau'), A(col + (i + 1) + ' poteau')]);
  chaine.push([A('A3 poteau'), A('B3 poteau')]);
  await P.cables(chaine, (a) => 'bloc ' + short(String(a)));
  // ligne d'arrivee (site sans poteau d'arrivee impose : poteau du reseau principal le plus proche des cellules, qui a une
  // place ; reseau principal = circuit du poteau d'arrivee de S165, lu a la pose, cf. feedback circuit : jamais >= 0)
  let arrivee = ARRIVEE || st.arrivee;
  if (!arrivee) {
    const principal = (await call('power', SITES.s165.arrivee)).circuitId, propres = new Set(Object.values(st.actors));
    const cand = [];
    for (const it of (await call('scan', 'FGBuildablePowerPole', { x: -89900, y: -252100, z: 0 }, 60000, 80, {})).items) {
      if (propres.has(it.path)) continue;
      const pw = await call('power', it.path);
      if (pw.circuitId !== principal || pw.wires >= pw.maxWires) continue;
      cand.push({ path: it.path, d: Math.min(...CELLS.map((c) => Math.hypot(XPOT[c.id[0]] - it.location.x, c.y - it.location.y))) });
    }
    if (!cand.length) throw new Error('aucun poteau du reseau principal a 600 m des cellules');
    arrivee = cand.sort((a, b) => a.d - b.d)[0].path;
    console.log('poteau d\'arrivee', short(arrivee), 'a', Math.round(cand[0].d / 100), 'm de la cellule la plus proche');
    if (!DRY) { st.arrivee = arrivee; save(); }
  }
  const dep = (await call('pose', arrivee)).location; // repere local
  const cible = CELLS.map((c) => ({ c, d: Math.hypot(XPOT[c.id[0]] - dep.x, c.y - dep.y) })).sort((a, b) => a.d - b.d)[0].c;
  // cables de 65 m au plus (controle : 70), denivele compris : poteaux en pente reguliere de la hauteur de la source a celle
  // des poteaux du bloc (S222, 30/11/2026 : source a 71 m, premier poteau au sol, cable de 96 m), jamais sous le sol
  const fin = { x: XPOT[cible.id[0]], y: cible.y }, L = Math.hypot(fin.x - dep.x, fin.y - dep.y), n = Math.ceil(Math.hypot(L, dep.z) / 6500);
  process.env.TRACER_AGENT = 'geo';
  const geo = require('./geo-agent');
  let prev = arrivee;
  for (let k = 1; k < n; k++) {
    const t = k / n, p = { x: dep.x + (fin.x - dep.x) * t, y: dep.y + (fin.y - dep.y) * t };
    const w = R.monde(p), sol = await geo.call('ground', w.x, w.y, 90000, -60000);
    const z = Math.max(sol != null && sol > -1700 ? Math.max(sol, DZ) : DZ, dep.z + DZ - dep.z * t);
    const Pk = await P.build('arrivee poteau ' + k, 'Recipe_PowerPoleMk3_C', { x: Math.round(p.x), y: Math.round(p.y), z: Math.round(z - DZ) }, 0);
    await P.cables([[prev, Pk]], () => 'arrivee ' + k);
    prev = Pk;
  }
  await P.cables([[prev, A(cible.id + ' poteau')]], () => 'arrivee bloc');
  console.log('ligne d\'arrivee :', Math.round(L / 100), 'm,', n - 1, 'poteaux, vers', cible.id);
}

// --- piles radioactives (module-nuke1.js : cfgPile, CFG_U, CFG_PU, pilesPhase) : memes configurations que le module 1, la
// plateforme (origine (0 ; YCEL), cap 0, dessus +64 m) convertie dans le repere du site et remontee de DZ ; pile.js (processus
// a part) travaille en coordonnees du monde.
//  - uranium : 2 groupes U1 / U2 ; cellules (Input1 = uranium, libre : arbre) dos au nord, barres 37 m au sud (Input2
//    directe depuis les cellules) ; 2 piles de 6 etages par configuration ;
//  - plutonium a YPU : cellules PuC (3 piles de 8 assembleuses, Input1 = granules libre ; beton) et barres PuB (2 piles de 8
//    fabricants, Input1 = cellules libre ; poutres, barres EM, dissipateurs).
const fs = require('fs');
const TOP = 6400, YCEL = -255000, YPU = -245000, PM = S.module + '-';
const GROUPES_U = { U1: -90000, U2: -83000 };
function cfgPile(nom, extra) {
  const o = R.monde({ x: 0, y: YCEL });
  return Object.assign({ nom, plateforme: { origine: { x: Math.round(o.x), y: Math.round(o.y) }, cap: ((0 + S.axe + 540) % 360) - 180, dessus: TOP + DZ },
    dos: '-y', piles: 2, etages: 6, pas: 24, espacement: 14, enLAir: true }, extra);
}
const CFG_U = Object.entries(GROUPES_U).flatMap(([g, x]) => [
  [PM + g + 'c', { recette: 'Recipe_Alternate_UraniumCell_1_C', centre: [x / 100, 0], libres: ['Input1'], sortie: 'directe',
    arrivees: [{ entree: 'Input0', hauteur: -6, sens: '+lx', mode: 'ascenseur' }, { entree: 'Input3', hauteur: 6, sens: '+lx', mode: 'ascenseur' }, { entree: 'Input2', hauteur: 6, sens: '+lx', mode: 'ascenseur' }],
    poteaux: [[-4, 12, 20], [4, 12, 20]], reseauDe: g === 'U1' ? { cle: 'B2 poteau' } : { pile: PM + 'U1c', poteau: 'poteau 1' } }],
  [PM + g + 'b', { recette: 'Recipe_Alternate_NuclearFuelRod_1_C', centre: [x / 100 + 2, 37], directes: [{ entree: 'Input2', depuis: PM + g + 'c', sortie: 'Output0' }],
    arrivees: [{ entree: 'Input0', hauteur: -6, sens: '+lx', mode: 'ascenseur' }, { entree: 'Input3', hauteur: 6, sens: '+lx', mode: 'ascenseur' }, { entree: 'Input1', hauteur: -6, sens: '+lx', mode: 'ascenseur' }],
    collecteur: { sens: '-lx' },
    poteaux: [[-4, 26, 20], [4, 26, 20]], reseauDe: g === 'U1' ? { cle: 'B1 poteau' } : { pile: PM + 'U1b', poteau: 'poteau 1' } }],
]);
const CFG_PU = [
  [PM + 'PuC', { recette: 'Recipe_PlutoniumCell_C', centre: [-882, (YPU - YCEL) / 100], dos: 'y', piles: 3, etages: 8, pas: 16, espacement: 10,
    libres: ['Input1'], arrivees: [{ entree: 'Input0', hauteur: -4, sens: '+lx' }], collecteur: { sens: '-lx' },
    poteaux: [[-16, 20, 20], [0, 20, 20], [16, 20, 20]], reseauDe: { pile: PM + 'U1b', poteau: 'poteau 0' } }],
  [PM + 'PuB', { recette: 'Recipe_PlutoniumFuelRod_C', centre: [-810, (YPU - YCEL) / 100], dos: 'y', piles: 2, etages: 8, pas: 24, espacement: 14,
    libres: ['Input1'], collecteur: { sens: '-lx' },
    arrivees: [{ entree: 'Input0', hauteur: -6, sens: '+lx', mode: 'ascenseur' }, { entree: 'Input3', hauteur: 6, sens: '+lx', mode: 'ascenseur' }, { entree: 'Input2', hauteur: 6, sens: '+lx', mode: 'ascenseur' }],
    poteaux: [[-12, 26, 20], [12, 26, 20]], reseauDe: { pile: PM + 'U2b', poteau: 'poteau 0' } }],
];
async function pilesPhase(list, steps) {
  const { execFileSync } = require('child_process');
  for (const [nom, extra0] of list) {
    const file = path.join(__dirname, nom + '-config-state.json');
    const { reseauDe, ...extra } = extra0;
    if (reseauDe && reseauDe.cle) extra.reseau = st.actors[reseauDe.cle];
    if (reseauDe && reseauDe.pile) {
      const f = path.join(__dirname, reseauDe.pile + '-pile-state.json');
      extra.reseau = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).poles[reseauDe.poteau] : undefined;
    }
    fs.writeFileSync(file, JSON.stringify(cfgPile(nom, extra), null, 1));
    const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile-' + nom.slice(PM.length)].join(',') });
    for (const s of steps) {
      let out;
      try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile.js'), s, '--config', file].concat(DRY ? ['--dry'] : []), { encoding: 'utf8', maxBuffer: 64 << 20, env }); }
      catch (err) { out = String(err.stdout || '') + String(err.stderr || ''); console.log((nom + ' ' + s).padEnd(28), 'ECHEC', out.split('\n').filter((l) => l.trim()).slice(-3).join(' / ')); throw new Error(nom + ' ' + s); }
      const bad = out.split('\n').filter((l) => /NON|ECHEC|BLOQUANT|REFUSE/.test(l));
      console.log((nom + ' ' + s).padEnd(28), bad.length ? bad.slice(0, 3).join(' / ') : 'ok');
      if (process.argv.includes('--verbose')) console.log(out);
    }
  }
}
const etapes = (def) => (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : def).split(',');
// arrivees par ascenseur : le pied est accroche sur l'ascenseur (pile.js, 27/11/2026), branches et ascenseurs relances apres
async function pilesU() { await pilesPhase(CFG_U, etapes('machines,raccords,branches,directes,ascenseurs,arrivees,branches,ascenseurs,collecteur,recettes,courant')); }
async function pilesPu() { await pilesPhase(CFG_PU, etapes('machines,raccords,branches,ascenseurs,arrivees,branches,ascenseurs,collecteur,recettes,courant')); }

// --- arbres et liaisons radioactives : repris de module-nuke1.js (module 1, DY = 0, module entier), coordonnees et hauteurs
// d'origine, dans le repere du site (repere.js, dz). En essai a blanc, les liaisons entre pieces planifiees sont sautees
// (leurs connecteurs ne se lisent qu'en jeu) ; le controle porte sur les pieces.
const K = require('./knowledge');
const SPL = 'Recipe_ConveyorAttachmentSplitter_C', MRG = 'Recipe_ConveyorAttachmentMerger_C', SPLS = 'Recipe_ConveyorAttachmentSplitterSmart_C';
const BELT6 = 'Recipe_ConveyorBeltMk6_C', LIFT6 = 'Recipe_ConveyorLiftMk6_C', SOFT = 'FGCDEncroachingSoftClearance';
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOUPLE = { ignore: ['FGCDInvalidFloor', SOFT] };
const CAP = { E: 0, S: 90, O: 180, N: -90 }, DIR = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const ZA = 100, ZL = -1000, ZM = -1600;
const XG = -87700, XGO = -88500, XGE = -86900, XC = -95600;
const pileState = (nom) => JSON.parse(fs.readFileSync(path.join(__dirname, nom + '-pile-state.json'), 'utf8'));
const cote = (from, to, X) => ((to.x - from.x) * X.x + (to.y - from.y) * X.y > 0 ? X : { x: -X.x, y: -X.y });
let BEST = null;
async function port(actor, direction, d) {
  const v = typeof d === 'object' ? d : DIR[d];
  if (!v) return d;
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + JSON.stringify(d) + ' sur ' + short(actor));
  return list[0].name;
}
const SAUTES = [];
async function lien(key, from, fromDir, to, toDir, lift) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(44), 'a construire (bout absent)'); if (!DRY) SAUTES.push(key); return null; }
  if (P.isPlan(from) || P.isPlan(to)) { console.log(key.padEnd(44), 'liaison (pose reelle)'); return null; }
  if (!BEST) BEST = (await K.belts()).slice(-1)[0];
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  return P.link(key, lift ? BEST.lift : BEST.belt, from, a, to, b, lift ? { snapTolerance: 400 } : undefined);
}
async function regles(key, outputs) {
  if (DRY || !st.actors[key] || st.links['regles ' + key]) return;
  await call('smartRules', st.actors[key], outputs.map((o) => ({ item: 'any', output: o })));
  st.links['regles ' + key] = outputs; save();
}
// Arbre etage par etage d'une pile dont l'entree radioactive est libre (module-nuke1.js arbreEtages) : rend la tete de
// chaque pile. 4 etages : 1 -> 2 -> 2 ; 6 : 1 -> 3 -> 2 ; 8 : 1 -> 2 -> 2 -> 2.
const FACT = { 4: [2, 2], 6: [2, 3], 8: [2, 2, 2] };
async function arbreEtages(tag, nomPile, entree, d1) {
  const ps = pileState(nomPile);
  const piles = [...new Set(Object.keys(ps.machines).map((k) => Number(k.split(' ')[1])))].sort((a, b) => a - b);
  const tetes = [];
  for (const s of piles) {
    const etages = Object.keys(ps.machines).filter((k) => k.startsWith('pile ' + s + ' ')).length;
    if (!FACT[etages]) throw new Error(nomPile + ' : ' + etages + ' etages non geres');
    const m0 = ps.machines['pile ' + s + ' machine 0'];
    const pose = await call('pose', m0), o = pose.location, t = pose.rotation.yaw * Math.PI / 180;
    const X = { x: Math.cos(t), y: Math.sin(t) }, Fm = { x: -Math.sin(t), y: Math.cos(t) };
    const back = { x: -Fm.x, y: -Fm.y }, px = X, mx = { x: -X.x, y: -X.y };
    const inp = (await call('connections', m0)).find((c) => c.name === entree);
    const ix = (inp.location.x - o.x) * X.x + (inp.location.y - o.y) * X.y, iz = inp.location.z - o.z;
    const W = (ly, z) => ({ x: Math.round(o.x + X.x * ix + Fm.x * ly), y: Math.round(o.y + X.y * ix + Fm.y * ly), z: Math.round(z) });
    const yawN = Math.round(pose.rotation.yaw + 90);
    const key = (n) => tag + ' p' + s + ' ' + n;
    const Q = (n, kind, ly, z) => P.build(key(n), kind === 'r' ? SPL : MRG, W(ly, z), yawN);
    const Rl = [];
    for (let i = 0; i < etages; i++) {
      const m = ps.machines['pile ' + s + ' machine ' + i];
      const h = (await call('pose', m)).location.z + iz;
      const a = await Q('R' + i, 'f', -d1, h);
      await lien(key('R' + i + ' > machine'), a, Fm, m, entree);
      Rl.push({ a, h });
    }
    let level = [];
    for (let k = 0; k < etages / 2; k++) {
      const h = (Rl[2 * k].h + Rl[2 * k + 1].h) / 2;
      const b = await Q('B' + k, 'r', -d1, h);
      await lien(key('B' + k + ' > R' + 2 * k), b, px, Rl[2 * k].a, px, true);
      await lien(key('B' + k + ' > R' + (2 * k + 1)), b, mx, Rl[2 * k + 1].a, mx, true);
      level.push({ a: b, h });
    }
    let d = d1;
    for (const [Lv, g] of FACT[etages].slice(1).entries()) {
      d += 800;
      const next = [];
      for (let j = 0; j < level.length / g; j++) {
        const kids = level.slice(j * g, j * g + g), name = 'N' + (Lv + 2) + '.' + j;
        const h = g === 3 ? kids[1].h : (kids[0].h + kids[1].h) / 2;
        const n = await Q(name, 'r', -d, h);
        const lo = kids[0], hi = kids[g - 1];
        const q0 = await Q(name + ' Q0', 'f', -d, lo.h), q1 = await Q(name + ' Q' + (g - 1), 'f', -d, hi.h);
        await lien(key(name + ' > Q0'), n, px, q0, px, true);
        await lien(key(name + ' > Q' + (g - 1)), n, mx, q1, mx, true);
        await lien(key(name + ' Q0 > 0'), q0, Fm, lo.a, back);
        await lien(key(name + ' Q' + (g - 1) + ' > ' + (g - 1)), q1, Fm, hi.a, back);
        if (g === 3) await lien(key(name + ' > 1'), n, Fm, kids[1].a, back);
        next.push({ a: n, h });
      }
      level = next;
    }
    tetes.push({ pile: s, a: level[0].a, h: level[0].h, pos: W(-d, level[0].h), d, W, Fm, X, back, yawN });
  }
  return tetes;
}
// uranium (600/min) : racine intelligente 1 -> 2 (groupes U1, U2) -> 1 -> 2 (piles) -> arbre de la pile ; l'arrivee de
// l'uranium est posee en dernier (rien de radioactif ne circule avant)
async function uranium() {
  etiquettes(TAG, CIRC, 'role:arbre-uranium');
  const G = [];
  for (const g of Object.keys(GROUPES_U)) {
    const t = await arbreEtages('uranium ' + g, PM + g + 'c', 'Input1', 2800);
    const [a, b] = t, mid = { x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 };
    const at = { x: Math.round(mid.x + a.back.x * 1200), y: Math.round(mid.y + a.back.y * 1200), z: a.h };
    const S = await P.build('uranium groupe ' + g, SPL, at, a.yawN);
    for (const tt of t) await lien('uranium groupe ' + g + ' > pile ' + tt.pile, S, cote(mid, tt.pos, a.X), tt.a, tt.back);
    G.push({ g, S, at, t: a });
  }
  const t = G[0].t, mid = { x: (G[0].at.x + G[1].at.x) / 2, y: (G[0].at.y + G[1].at.y) / 2 };
  const at = { x: Math.round(mid.x + t.back.x * 1200), y: Math.round(mid.y + t.back.y * 1200), z: t.h };
  const RU = await P.build('uranium racine', SPLS, at, t.yawN);
  if (RU && !DRY && !st.links['regles uranium racine']) { await call('smartRules', RU, [{ item: 'any', output: 1 }, { item: 'any', output: 2 }]); st.links['regles uranium racine'] = true; save(); }
  for (const g of G) await lien('uranium racine > ' + g.g, RU, cote(mid, g.at, t.X), g.S, t.back);
}
// partage des dechets devant chaque cellule (module-nuke1.js dechetsCellule) : P (intelligent) -> 1/2 -> F ; P -> SA
// (intelligent) -> 1/4 accelerateur (MA), 1/4 -> F ; F -> ascenseur -> M -> S -> les deux melangeurs
async function dechetsCellule(C) {
  etiquettes(TAG, CIRC, 'role:dechets');
  const B = C[0] === 'B', k = (n) => 'dechets cellule ' + C + ' ' + n;
  const inp = async (m) => (await call('connections', st.actors[C + ' melangeur ' + m])).find((c) => c.name === 'Input0').location;
  const e = await inp('E'), o = await inp('O');
  const XE = Math.round(e.x), YF = Math.round(e.y), XO = Math.round(o.x), XP = B ? XO - 1200 : XE + 1700, YL = YF - 600;
  const s = B ? -1 : 1;
  const MA = await P.build(k('MA'), MRG, { x: XE, y: YF - 900, z: 100 }, 90, SOUPLE);
  const M = await P.build(k('M'), MRG, { x: XP, y: YL, z: -1600 }, B ? 0 : 180);
  const S = await P.build(k('S'), SPL, { x: B ? XO : XE, y: YL, z: -1600 }, B ? 0 : 180);
  const F = await P.build(k('F'), MRG, { x: XP, y: YL, z: 100 }, B ? 180 : 0);
  const Pp = await P.build(k('P'), SPLS, { x: XP, y: YL - 700, z: 100 }, 90);
  const SA = await P.build(k('SA'), SPLS, { x: XP - s * 800, y: YL - 700, z: 100 }, B ? 0 : 180);
  if (DRY) return;
  await P.link(k('MA > accelerateur'), BELT6, MA, 'Output1', st.actors[C + ' accelerateur'], 'Input1');
  await P.link(k('F > M'), LIFT6, F, 'Output1', M, 'Input1', { snapTolerance: 400 });
  await P.link(k('P > F'), BELT6, Pp, 'Output1', F, B ? 'Input2' : 'Input3');
  await P.link(k('P > SA'), BELT6, Pp, B ? 'Output3' : 'Output2', SA, 'Input1');
  await P.link(k('SA > MA'), BELT6, SA, 'Output1', MA, B ? 'Input2' : 'Input3');
  await P.link(k('SA > F'), BELT6, SA, B ? 'Output2' : 'Output3', F, 'Input1');
  await P.link(k('M > S'), BELT6, M, 'Output1', S, 'Input1');
  const near = B ? 'O' : 'E', far = B ? 'E' : 'O';
  await P.link(k('S > melangeur ' + near), BELT6, S, B ? 'Output2' : 'Output3', st.actors[C + ' melangeur ' + near], 'Input0');
  await P.link(k('S > melangeur ' + far), BELT6, S, 'Output1', st.actors[C + ' melangeur ' + far], 'Input0');
  await regles(k('P'), [0, B ? 2 : 1]);
  await regles(k('SA'), [0, B ? 1 : 2]);
}
// arbre des dechets (module-nuke1.js dechetsArbre) : tronc depuis le collecteur du champ (pose avec les centrales) ->
// relais -> R0 (+5 m) -> S32 / S10 (+1 m) -> T par rangee -> P des cellules A et B. 1 -> 2 -> 4 -> 8.
const XD = -87450;
async function dechetsArbre() {
  etiquettes(TAG, CIRC, 'role:dechets');
  const ZH = 500, mid = (a, b) => Math.round((a + b) / 2), yT = (k) => ACC_Y[k] - 2600;
  const Pc = (c) => st.actors['dechets cellule ' + c + ' P'];
  const piece = (key, kind, y, z, cap) => P.build('dechets arbre ' + key, kind, { x: XD, y, z }, cap, SOUPLE);
  const yH = -261550, yS32 = mid(yT(3), yT(2)), yS10 = mid(yT(1), yT(0));
  const R0 = await piece('R0', SPL, yS32, ZH, CAP.S);
  const S32 = await piece('S32', SPL, yS32, ZA, CAP.E), S10 = await piece('S10', SPL, yS10, ZA, CAP.E);
  const T = {};
  for (const k of [3, 2, 1, 0]) T[k] = await piece('T' + k, SPL, yT(k), ZA, k % 2 ? CAP.N : CAP.S);
  const KT = await P.build('dechets tronc relais', MRG, { x: mid(XC, XD), y: yH, z: ZH }, CAP.E, SOUPLE);
  const K21 = await piece('K2 relais', MRG, yH, ZH, CAP.S);
  const R01 = await piece('R0 relais', MRG, mid(yS32, yS10), ZH, CAP.S);
  const K4 = await piece('K4', MRG, yS10, ZH, CAP.O);
  const L = (key, a, da, b, db, lift) => lien('dechets arbre ' + key, a, da, b, db, lift);
  await troncDechets(); // avec le champ (dechetsCollecte)
  await L('tronc > K2 relais', KT, 'E', K21, 'O');
  await L('K2 relais > R0', K21, 'S', R0, 'N');
  await L('R0 > S32', R0, 'O', S32, 'O', true);
  await L('R0 > relais', R0, 'S', R01, 'N');
  await L('R0 relais > K4', R01, 'S', K4, 'N');
  await L('K4 > S10', K4, 'O', S10, 'O', true);
  for (const [Sx, a, b] of [[S32, 3, 2], [S10, 1, 0]]) {
    await L('S' + a + b + ' > T' + a, Sx, 'N', T[a], 'S');
    await L('S' + a + b + ' > T' + b, Sx, 'S', T[b], 'N');
  }
  for (const k of [3, 2, 1, 0]) {
    await L('T' + k + ' > A' + k, T[k], 'O', Pc('A' + k), 'N');
    await L('T' + k + ' > B' + k, T[k], 'E', Pc('B' + k), 'N');
  }
}
// uranium non fissile (module-nuke1.js nonFissile) : chaque cellule boucle sur elle-meme, ses deux melangeurs alimentent son
// accelerateur
async function nonFissile() {
  etiquettes(TAG, CIRC, 'role:non-fissile');
  const ZN = -600;
  for (const C of CELLS.map((c) => c.id)) {
    const c = ACC_Y[Number(C[1])], x0 = ACC[C[0]];
    let prev = null;
    for (const s of ['O', 'E']) {
      const bx = x0 + (s === 'O' ? -1000 : 1000), id = C + ' ' + s;
      const NM = await P.build('nf NM ' + id, MRG, { x: bx - 200, y: c + 1050, z: -1600 }, 90);
      const NL = await P.build('nf NL2 ' + id, MRG, { x: bx - 200, y: c + 1050, z: ZN }, CAP.E);
      await lien('nf ' + id + ' sortie', st.actors[C + ' melangeur ' + s], 'Output1', NM, 'N');
      await lien('nf NM ' + id + ' > NL2', NM, 'S', NL, 'S', true);
      if (prev) await lien('nf NL2 ' + prev.id + ' > ' + id, prev.NL, 'E', NL, 'O');
      prev = { id, NL };
    }
    const F = await P.build('nf feuille ' + C, MRG, { x: x0 + 1600, y: c - 1000, z: ZN }, -90);
    // entree arriere (sud) de la feuille : quart de tour depuis la ligne qui file a l'est (S222, 30/11/2026 : l'entree est,
    // montage du module 1, faisait un crochet refuse par la garde de forme ; S165 l'a, pose avant la garde)
    await lien('nf NL2 ' + prev.id + ' > feuille', prev.NL, 'E', F, SITE === 's165' ? 'E' : 'S');
    await lien('nf ' + C + ' accelerateur', F, 'N', st.actors[C + ' accelerateur'], 'Input0', true);
  }
}
// granules (module-nuke1.js granules) : sortie de chaque accelerateur -> ascenseur a +45 m -> une ligne par colonne -> reunion
// -> fusionneurs empiles sous la racine -> racine 1 -> 3 des piles PuC
async function granules() {
  etiquettes(TAG, CIRC, 'role:granules');
  const t = await arbreEtages('granules', PM + 'PuC', 'Input1', 3200);
  const mid = t[1];
  const at = { x: Math.round(mid.pos.x + mid.back.x * 800), y: Math.round(mid.pos.y + mid.back.y * 800), z: mid.h };
  const RG = await P.build('granules racine', SPL, at, mid.yawN);
  await lien('granules racine > pile ' + mid.pile, RG, mid.Fm, mid.a, mid.back);
  for (const tt of [t[0], t[2]]) await lien('granules racine > pile ' + tt.pile, RG, cote(at, tt.pos, mid.X), tt.a, tt.back);
  const M45 = await P.build('granules M45', MRG, { x: at.x, y: at.y, z: 5000 }, 0);
  const M60 = await P.build('granules M60', MRG, { x: at.x, y: at.y, z: 6000 }, 90);
  await lien('granules M45 > M60', M45, 'E', M60, 'E', true);
  await lien('granules M60 > racine', M60, 'S', RG, 'S', true);
  const yMP = -241000;
  const MP = await P.build('granules MP', MRG, { x: at.x, y: yMP, z: 4500 }, 90);
  await lien('granules MP > M45', MP, 'S', M45, 'N');
  for (const c of Object.keys(ACC)) {
    // ligne a l'aplomb des fusionneurs PM (module 1 : 4 m plus a l'est, ascenseur bras opposes, refuse par client.js depuis le
    // 14/11/2026) : ascenseur bras du meme cote, 2 m a l'est, dans l'entree est des T
    const xc = ACC[c] + 1400;
    const RC = await P.build('granules R' + c, MRG, { x: xc, y: yMP, z: 4500 }, c === 'A' ? 0 : 180);
    await lien('granules R' + c + ' > MP', RC, c === 'A' ? 'E' : 'O', MP, c === 'A' ? 'O' : 'E');
    let prev = null;
    for (let i = 3; i >= 0; i--) {
      const y = ACC_Y[i];
      const PMg = await P.build('granules PM ' + c + i, MRG, { x: ACC[c] + 1400, y: y + 1410, z: ZA }, 0, SOUPLE);
      const T = await P.build('granules T ' + c + i, MRG, { x: xc, y: y + 1410, z: 4500 }, 90);
      await lien('granules acc ' + c + i, st.actors[c + i + ' accelerateur'], 'Output0', PMg, 'N');
      await lien('granules PM ' + c + i + ' > T', PMg, 'E', T, 'E', true);
      if (prev) await lien('granules T ' + c + (i + 1) + ' > ' + i, prev, 'S', T, 'N');
      prev = T;
    }
    await lien('granules T ' + c + '0 > R' + c, prev, 'S', RC, 'N');
  }
}
// cellules de plutonium (module-nuke1.js cellulesPu) : collecteur des assembleuses -> couloir -> racine 1 -> 2 des piles PuB
async function cellulesPu() {
  etiquettes(TAG, CIRC, 'role:cellules-pu');
  const t = await arbreEtages('cellules Pu', PM + 'PuB', 'Input1', 2800);
  const [a, b] = t, mid = { x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 };
  const at = { x: Math.round(mid.x + a.back.x * 1200), y: Math.round(mid.y + a.back.y * 1200), z: a.h };
  const RC = await P.build('cellules Pu racine', SPL, at, a.yawN);
  for (const tt of t) await lien('cellules Pu racine > pile ' + tt.pile, RC, cote(at, tt.pos, a.X), tt.a, tt.back);
  const M70 = await P.build('cellules Pu M70', MRG, { x: at.x, y: at.y, z: 7000 }, 90);
  await lien('cellules Pu M70 > racine', M70, 'S', RC, 'S', true);
  const last = pileState(PM + 'PuC').parts['collecteur pile 0'];
  const lz = (await call('pose', last)).location;
  const CA = await P.build('cellules Pu CA', MRG, { x: -84800, y: Math.round(lz.y), z: Math.round(lz.z) }, 90);
  const CB = await P.build('cellules Pu CB', MRG, { x: -84800, y: Math.round((lz.y + at.y) / 2), z: Math.round(lz.z) }, 90);
  const CC = await P.build('cellules Pu CC', MRG, { x: -84800, y: at.y, z: Math.round(lz.z) }, 0);
  await lien('cellules Pu collecteur > CA', last, 'E', CA, 'O');
  await lien('cellules Pu CA > CB', CA, 'S', CB, 'N');
  await lien('cellules Pu CB > CC', CB, 'S', CC, 'N');
  await lien('cellules Pu CC > M70', CC, 'E', M70, 'O');
}
// barres de plutonium (3,6/min) -> broyeur (module-nuke1.js broyeur : 40 m au nord de la rangee du plutonium, +64 m)
async function broyeur() {
  etiquettes(TAG, CIRC, 'role:broyeur');
  const ps = pileState(PM + 'PuB');
  const S = await P.build('broyeur', 'Recipe_ResourceSink_C', { x: -78600, y: YPU - 4000, z: 6400 }, 0);
  await lien('broyeur barres Pu', ps.parts['collecteur pile 0'], 'E', S, 'Input0');
  if (!DRY && S && !st.wires.broyeur) await P.cables([[ps.poles['poteau 1'], S]], () => 'broyeur');
}
async function radioactif() {
  for (const C of CELLS.map((c) => c.id)) await dechetsCellule(C);
  await dechetsArbre();
  await nonFissile();
  await uranium();
  await granules();
  await cellulesPu();
  await broyeur();
  if (SAUTES.length) console.log('liaisons sautees (bout absent) :', SAUTES.join(' | '));
}

// --- champ des centrales (module-nuke1.js : ROWS, XK, cellule, courant) : 29 centrales a 0 m (monde ; -17 m dans ce repere,
// remonte de DZ), en 4 rangees : R1 (cap 180, face au nord) et R2 (cap 0) face a face, R3 dos a R2, R4 (5 centrales a l'est).
// Eau (montage du module 1) : 5 extracteurs a 100 % par centrale (5 x 120 = 600 m3/min, ce que boit une centrale a 250 % ;
// utilisateur, 30/11/2026 : « pour les centrales tu peux utiliser des extracteurs a 100 % pas 250 % ») : 4 dessous en 2 x 2,
// sorties face a face vers deux jonctions sur l'axe (arriere puis avant), le 5e devant la face ; jonction debout 5 m devant la
// face, montee verticale (pompe Mk2 basse) jusqu'a l'entree d'eau.
// Centrales a 250 % (3 eclats).
const ROWS = {
  R1: { y: -246500, yaw: 180, f: -1, ks: [0, 1, 2, 3, 4, 5, 6, 7], s: -1 },
  R2: { y: -252515, yaw: 0, f: 1, ks: [0, 1, 2, 3, 4, 5, 6, 7], s: 1 },
  R3: { y: -256915, yaw: 180, f: -1, ks: [0, 1, 2, 3, 4, 5, 6, 7], s: -1 },
  // R4 decalee d'un cran vers l'ouest (colonnes 2 a 6 au lieu de 3 a 7 au module 1) : a la colonne 7, les extracteurs de la
  // centrale butaient sur l'extracteur d'eau des fabriques communes (100 ; -104), pose avant le champ (30/11/2026)
  R4: { y: -262930, yaw: 0, f: 1, ks: [2, 3, 4, 5, 6], s: 1 },
};
const PAS_C = 4450, XK = (k) => -98000 - PAS_C * (7 - k), ZC = -DZ; // centrales a 0 m du monde
const REC_C = { plant: 'Recipe_GeneratorNuclear_C', extractor: 'Recipe_WaterPump_C', junction: 'Recipe_PipelineJunction_Cross_C', pipe: 'Recipe_PipelineMK2_C', pump2: 'Recipe_PipelinePumpMk2_C' };
const AIR_C = { ignore: ['FGCDInvalidFloor'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// volume d'eau sous le champ (comme nuke-s165-communes.js eauVolume) : le premier volume proche ou le jeu accepte a blanc un
// extracteur de la cellule visee ; garde dans l'etat
async function eauChamp(x, y) {
  if (st.eauChamp) return st.eauChamp;
  const r = await call('scan', 'FGWaterVolume', { x, y, z: -3400 }, 300000, 40, {});
  for (const it of r.items || []) {
    const t = await call('buildAim', REC_C.extractor, { x, y, z: -700 }, { x, y, z: -3515 }, { dryRun: true, onActor: it.path });
    if (t.blocking && t.blocking.length) continue;
    st.eauChamp = it.path; save();
    console.log('volume d\'eau du champ :', short(it.path));
    return it.path;
  }
  throw new Error('aucun volume d\'eau n\'accepte d\'extracteur sous le champ');
}
// extracteur a 250 %, sortie tournee vers (sx, sy) du repere : la molette agit en cap du monde ; l'ecart entre la molette et le
// cap obtenu dans le repere est releve sur le premier extracteur pose (st.moletteExtracteur), puis applique
async function extracteurC(key, x, y, sx, sy) {
  if (st.actors[key]) return st.actors[key];
  const W = await eauChamp(x, y), voulu = (((Math.atan2(sy, sx) * 180) / Math.PI) + 360) % 360;
  if (DRY) { const t = await call('buildAim', REC_C.extractor, { x, y, z: -700 }, { x, y, z: -3515 }, { dryRun: true, onActor: W }); P.report(key, t); return null; }
  const m360 = (v) => ((v % 360) + 360) % 360;
  let sr = st.moletteExtracteur != null ? m360(voulu - st.moletteExtracteur) : 0;
  const vus = [];
  for (let i = 0; i < 3; i++) {
    const t = await call('buildAim', REC_C.extractor, { x, y, z: -700 }, { x, y, z: -3515 }, { onActor: W, scrollRotation: Math.round(sr), ignore: ['FGCDEncroachingSoftClearance'] });
    // fond trop haut (refuse aux 4 molettes : haut-fonds du champ de S222, 30/11/2026) : extracteur saute, les autres de la
    // cellule montent en cadence (celluleC)
    if (!t.built && (t.blocking || []).length && t.blocking.every((b) => b === 'FGCDResourceIsTooShallow')) {
      st.sansExtracteur = st.sansExtracteur || {}; st.sansExtracteur[key] = 'fond trop haut'; save();
      console.log(key.padEnd(44), 'saute : fond trop haut');
      return null;
    }
    if (!t.built) throw new Error(key + ' : molette ' + Math.round(sr) + ' refusee ' + JSON.stringify(t.blocking || []));
    const out = (await call('connections', t.actor)).find((c) => /Factory/.test(c.name) || c.direction === 'output');
    const a = m360((Math.atan2(out.normal.y, out.normal.x) * 180) / Math.PI);
    const decal = m360(a - Math.round(sr));
    if (st.moletteExtracteur == null) { st.moletteExtracteur = decal; save(); }
    const ecart = Math.abs(m360(a - voulu + 180) - 180);
    vus.push(Math.round(sr) + ' -> ' + Math.round(a));
    if (ecart < 3) {
      st.actors[key] = t.actor; save();
      console.log(key.padEnd(44), 'construit', short(t.actor), 'molette', Math.round(sr));
      return t.actor;
    }
    await call('dismantle', t.actor, true);
    await sleep(800);
    sr = m360(voulu - decal);
  }
  throw new Error(key + ' : sortie jamais tournee vers (' + sx + ', ' + sy + ') ; molette -> cap : ' + vus.join(', '));
}
async function celluleC(r, k) {
  const R = ROWS[r], x = XK(k), y = R.y, f = R.f, p = r + ' ' + k + ' ';
  etiquettes(TAG, CIRC, 'role:centrale');
  // extracteurs dessous : colonne ouest sortie vers l'est (+x), colonne est vers l'ouest ; le 5e devant la face, dans la
  // colonne ouest (R1, R3) ou est (R2, R4), tourne comme elle
  await extracteurC(p + 'e avant O', x - 900, y + 1000 * f, 1, 0);
  await extracteurC(p + 'e avant E', x + 900, y + 1000 * f, -1, 0);
  await extracteurC(p + 'e arriere O', x - 900, y - 1000 * f, 1, 0);
  await extracteurC(p + 'e arriere E', x + 900, y - 1000 * f, -1, 0);
  await extracteurC(p + 'e couloir', x + (R.s < 0 ? -900 : 930), y + 3000 * f, R.s < 0 ? 1 : -1, 0);
  // extracteur saute (fond trop haut) : les autres a 5/n x 100 % pour garder 600 m3/min (centrale a 250 %)
  const ext = ['e avant O', 'e avant E', 'e arriere O', 'e arriere E', 'e couloir'].filter((n) => A(p + n));
  if (!DRY && ext.length < 5 && st.links['cadence extracteurs ' + p] == null) {
    const c = Math.min(2.5, Math.ceil((5 / ext.length) * 100) / 100);
    for (const n of ext) {
      let m = await call('setClock', A(p + n), c);
      if (m.pendingPotential < c - 0.001) { await call('addShards', A(p + n), Math.ceil((c - 1) / 0.5) - (m.powerShards || 0)); m = await call('setClock', A(p + n), c); }
    }
    st.links['cadence extracteurs ' + p] = c; save();
    console.log((p + 'extracteurs').padEnd(44), ext.length, 'sur 5, cadence', Math.round(c * 100) + ' %');
  }
  const C = await P.build(p + 'centrale', REC_C.plant, { x, y, z: ZC }, R.yaw, AIR_C);
  if (C && !DRY && st.links['regime ' + p + 'centrale'] !== 2.5) {
    let m = await call('setClock', C, 2.5);
    if (m.pendingPotential < 2.499) { await call('addShards', C, 3 - (m.powerShards || 0)); m = await call('setClock', C, 2.5); }
    st.links['regime ' + p + 'centrale'] = 2.5; save();
  }
  if (DRY) return;
  // jonctions a la hauteur reelle des sorties
  const zj = Math.round((await call('connections', A(p + 'e avant O'))).find((c) => /Factory/.test(c.name) || c.direction === 'output').location.z);
  const JA = await P.build(p + 'j arriere', REC_C.junction, { x, y: y - 1000 * f, z: zj }, 0, AIR_C);
  const JV = await P.build(p + 'j avant', REC_C.junction, { x, y: y + 1000 * f, z: zj }, 0, AIR_C);
  const JC = await P.debout(p + 'j couloir', { x, y: y + 2678 * f, z: zj }, 'NS');
  const VERS_AVANT = f < 0 ? 'Connection3' : 'Connection2', VERS_ARRIERE = f < 0 ? 'Connection2' : 'Connection3';
  const DEBOUT_ARRIERE = f < 0 ? 'Connection0' : 'Connection1', DEBOUT_AVANT = f < 0 ? 'Connection1' : 'Connection0';
  await P.link(p + 'avant O > J', REC_C.pipe, A(p + 'e avant O'), 'FGPipeConnectionFactory', JV, 'Connection0');
  await P.link(p + 'avant E > J', REC_C.pipe, A(p + 'e avant E'), 'FGPipeConnectionFactory', JV, 'Connection1');
  await P.link(p + 'arriere O > J', REC_C.pipe, A(p + 'e arriere O'), 'FGPipeConnectionFactory', JA, 'Connection0');
  await P.link(p + 'arriere E > J', REC_C.pipe, A(p + 'e arriere E'), 'FGPipeConnectionFactory', JA, 'Connection1');
  await P.link(p + 'J arriere > J avant', REC_C.pipe, JA, VERS_AVANT, JV, VERS_ARRIERE);
  await P.link(p + 'J avant > J couloir', REC_C.pipe, JV, VERS_AVANT, JC, DEBOUT_ARRIERE);
  await P.link(p + 'couloir > J couloir', REC_C.pipe, A(p + 'e couloir'), 'FGPipeConnectionFactory', JC, DEBOUT_AVANT);
  await P.link(p + 'montee', REC_C.pipe, JC, 'Connection2', C, 'FGPipeConnectionFactory');
  if (!st.actors[p + 'pompe']) await P.pompeHaut(p + 'pompe', REC_C.pump2, A(p + 'montee') || st.links[p + 'montee'], -3300, -2600, true);
}
// courant du champ (module-nuke1.js courant) : un Mk3 par cellule au milieu de l'intervalle a l'est de la centrale (rien
// au-dessus d'elle), cables vers la centrale (qui livre sa production), les 5 extracteurs et la pompe ; raccord au poteau de
// cellule deja relie le plus proche (95 m au plus), sinon au poteau alimente du reseau le plus proche qui a une place
async function courantChamp() {
  etiquettes(TAG, CIRC, 'role:courant-champ');
  // passes de raccord tant qu'une cellule de plus se raccroche (S222, 30/11/2026 : cablees d'ouest en est, les cellules de
  // l'ouest n'avaient aucun voisin encore raccorde : 18 cellules isolees, chacune sur son circuit)
  for (let passe = 1; passe <= 12; passe++) {
  let progres = false;
  const seuls = [];
  for (const [r, R] of Object.entries(ROWS)) for (const k of R.ks) {
    const p = r + ' ' + k + ' ', dernier = k === Math.max(...R.ks);
    const Pc = await P.build(p + 'poteau', 'Recipe_PowerPoleMk3_C', { x: XK(k) + (dernier ? 2000 : PAS_C / 2), y: R.y, z: ZC }, 0, AIR_C);
    if (DRY || !Pc) continue;
    await P.cables(['centrale', 'e avant O', 'e avant E', 'e arriere O', 'e arriere E', 'e couloir', 'pompe'].filter((n) => A(p + n)).map((n) => [Pc, A(p + n)]), () => p + 'poteau');
    if (st.wires[p + 'reseau']) continue;
    const at = (await call('pose', Pc)).location;
    const own = [];
    for (const [key, a] of Object.entries(st.actors)) {
      if (!/^R\d \d poteau$/.test(key) || a === Pc || !st.wires[key.replace(/poteau$/, 'reseau')]) continue;
      const l = (await call('pose', a)).location;
      own.push([a, Math.hypot(l.x - at.x, l.y - at.y, l.z - at.z)]);
    }
    let fait = false;
    for (const [a, d] of own.sort((u, w) => u[1] - w[1])) {
      if (d > 9500) break;
      const pw = await call('power', a);
      if (pw.wires >= pw.maxWires) continue;
      const w = await call('wire', a, Pc, {});
      if (w.built) { st.wires[p + 'reseau'] = w.actor || true; save(); console.log((p + 'reseau').padEnd(44), 'poteau de cellule a', Math.round(d / 100), 'm'); fait = true; break; }
    }
    if (fait) { progres = true; continue; }
    // circuit du bloc (relie au reseau principal) : un poteau tout juste cable a ses machines a deja son propre circuit
    // (30/11/2026 : R1 0 pris pour un poteau alimente, champ entier isole en circuit 1), le test circuitId >= 0 ne suffit pas
    const principal = (await call('power', A('A0 poteau'))).circuitId;
    for (const it of (await call('scan', 'FGBuildablePowerPole', at, 10000, 40, {})).items) {
      if (it.path === Pc) continue;
      const pw = await call('power', it.path);
      if (pw.wires >= pw.maxWires || pw.circuitId !== principal) continue;
      const w = await call('wire', it.path, Pc, {});
      if (w.built) { st.wires[p + 'reseau'] = w.actor || true; save(); console.log((p + 'reseau').padEnd(44), short(it.path), Math.round(it.distance / 100), 'm'); fait = true; break; }
    }
    if (fait) progres = true; else seuls.push(p.trim());
  }
  if (DRY || !seuls.length) break;
  if (!progres) { console.log('cellules sans raccord au reseau :', seuls.join(', ')); break; }
  console.log('passe', passe, ':', seuls.length, 'cellule(s) encore sans raccord, nouvelle passe');
  }
  // raccord du champ au bloc : la paire (poteau de cellule, poteau du bloc) la plus courte qui a une place des deux cotes
  if (DRY) return;
  const principal = (await call('power', A('A0 poteau'))).circuitId;
  const champ = Object.keys(st.actors).filter((key) => /^R\d \d poteau$/.test(key));
  if ((await call('power', A(champ[0]))).circuitId === principal) { console.log('champ deja sur le circuit', principal); return; }
  const bloc = CELLS.map((c) => c.id + ' poteau').filter((key) => A(key));
  const pos = {};
  for (const key of champ.concat(bloc)) pos[key] = (await call('pose', A(key))).location;
  const paires = [];
  for (const a of champ) for (const b of bloc) paires.push([a, b, Math.hypot(pos[a].x - pos[b].x, pos[a].y - pos[b].y, pos[a].z - pos[b].z)]);
  for (const [a, b, d] of paires.sort((u, w) => u[2] - w[2])) {
    const pa = await call('power', A(a)), pb = await call('power', A(b));
    if (pa.wires >= pa.maxWires || pb.wires >= pb.maxWires) continue;
    const w = await call('wire', A(b), A(a), {});
    if (!w.built) continue;
    st.wires['champ > bloc'] = w.actor || true; save();
    console.log('champ > bloc'.padEnd(44), a, '->', b, Math.round(d / 100), 'm, circuit', (await call('power', A(a))).circuitId);
    return;
  }
  throw new Error('champ : aucun raccord possible au bloc');
}
// --- collecte des dechets du champ (module-nuke1.js dechetsCollecte) : un fusionneur 3,4 m devant la sortie de chaque
// centrale, a sa hauteur (+1 m), une ligne par rangee vers l'est, collecteur nord-sud a x -95 600 entre le champ et le bloc
// (R1 -> R2 -> relais -> R3 -> R4, vers le nord). R4 commence a la colonne 2 : de sa derniere centrale (colonne 6) au
// collecteur, 66 m, plus que la portee d'un convoyeur (56 m) : un relais a la place de la colonne 7 des autres rangees.
// Le champ est 17 m sous le bloc (DZ ; module 1 : 4 m de montee en convoyeur) : le tronc monte du bout nord du collecteur
// par un ascenseur accroche a sa sortie, bras vers l'est, jusqu'au relais du tronc de l'arbre (dechetsArbre, +5 m).
const LIGNE = { R1: -248838, R2: -250177, R3: -259253, R4: -260592 };
const T = require('./trajet-lib')({ P, call, REC: { merger: MRG, splitter: SPL } });
async function troncDechets() {
  const CR4 = st.actors['dechets collecteur R4'], KT = st.actors['dechets tronc relais'];
  if (!CR4 || !KT) { console.log('dechets tronc'.padEnd(44), 'a construire (bout absent)'); return; }
  await T.trajet('dechets tronc', CR4, 'N', [{ col: true, z: 500 }], KT, 'O');
}
async function dechetsCollecte() {
  etiquettes(TAG, CIRC, 'role:dechets');
  const ZD = ZC + ZA;
  const piece = (key, x, y, cap, souple) => P.build('dechets ' + key, MRG, { x, y, z: ZD }, cap, souple ? SOUPLE : AIR);
  const CR = {};
  for (const r of Object.keys(ROWS)) CR[r] = await piece('collecteur ' + r, XC, LIGNE[r], CAP.N);
  const CRm = await piece('collecteur relais', XC, -254700, CAP.N);
  for (const [r, R] of Object.entries(ROWS)) {
    const sx = R.yaw === 180 ? -200 : 200, cote = R.f < 0 ? 'S' : 'N';
    let prev = null;
    for (const k of R.ks) {
      const M = await piece(r + ' ' + k, XK(k) + sx, LIGNE[r], CAP.E, true);
      await lien('dechets ' + r + ' ' + k + ' sortie', A(r + ' ' + k + ' centrale'), 'Output0', M, cote);
      if (prev) await lien('dechets ' + r + ' ' + prev.k + '>' + k, prev.M, 'E', M, 'O');
      prev = { k, M };
    }
    if (prev.k < 7) {
      const M = await piece(r + ' relais', XK(7) + sx, LIGNE[r], CAP.E, true);
      await lien('dechets ' + r + ' ' + prev.k + '>relais', prev.M, 'E', M, 'O');
      prev = { k: 'relais', M };
    }
    await lien('dechets ' + r + ' > collecteur', prev.M, 'E', CR[r], 'O');
  }
  const chain = [CR.R1, CR.R2, CRm, CR.R3, CR.R4];
  for (let i = 1; i < chain.length; i++) await lien('dechets collecteur ' + i, chain[i - 1], 'N', chain[i], 'S');
  await troncDechets();
}
// --- barres d'uranium vers le champ (module-nuke1.js barres) : arbre de 32 feuilles a 45 m au-dessus des centrales (ZB),
// 3 rebouclees ; arrivee des collecteurs de U1b / U2b a +65 m (ZBF) -> MD -> MW -> ligne le long de R1 vers l'ouest -> MX
// (a l'ouest du champ) -> nord -> MF -> ascenseur -> FR (reunit l'arrivee et les boucles) -> G0 : couloir C34 ; colonne
// W1 -> W2 a l'ouest, puis couloir C12 -> chaque G1 -> racine des deux rangees du couloir -> arbre a plat par rangee
// 1 -> 2 -> 4 -> 8 (feuilles et L2 au-dessus des faces, L1 6 m plus loin, racine 12 m plus loin), ascenseur droit de
// 44 m de chaque feuille a l'entree des barres de sa centrale. Chaque repartiteur a exactement deux sorties raccordees.
// Ecart au module 1 : R4 a ses centrales aux colonnes 2 a 6 (3 a 7 au module 1). Son arbre est decale d'une colonne vers
// l'ouest (place s -> colonne s - 1) : les places vides restent 0, 1, 2, rebouclees a l'ouest comme au module 1 (paire 0-1
// par la ligne L1, place 2 par la ligne des feuilles). Sa racine est au milieu de ses places (colonnes 2,5) ; le G1 du
// couloir C34, a la colonne 3, alimente les deux racines par deux convoyeurs en diagonale qui traversent les lignes de R3
// et de R4 dans leurs intervalles (entre les feuilles des colonnes 3 et 4 de R3, 2 et 3 de R4).
const ZB = ZC + 4500, ZBF = 6500, XGB = -131000, XRB = Math.round((XK(3) + XK(4)) / 2);
const DECALE = { R4: -1 };
async function barres() {
  etiquettes(TAG, CIRC, 'role:barres');
  const big = (key, x, y, z, yaw) => P.build('barres ' + key, MRG, { x: Math.round(x), y: Math.round(y), z }, yaw, AIR);
  const spl = (key, x, y, z, yaw) => P.build('barres ' + key, SPL, { x: Math.round(x), y: Math.round(y), z }, yaw, AIR);
  const L = (key, a, da, b, db, lift) => lien('barres ' + key, a, da, b, db, lift);
  const OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
  async function ligne(key, from, fromDir, p0, p1, z, to, toDir) {
    const dir = Math.abs(p1.x - p0.x) > Math.abs(p1.y - p0.y) ? (p1.x < p0.x ? 'O' : 'E') : (p1.y < p0.y ? 'N' : 'S');
    const n = Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y) / 4600) - 1;
    let prev = from, pd = fromDir;
    for (let j = 1; j <= n; j++) {
      const r = await big(key + ' relais ' + j, p0.x + (p1.x - p0.x) * j / (n + 1), p0.y + (p1.y - p0.y) * j / (n + 1), z, CAP[dir]);
      await L(key + ' ' + j, prev, pd, r, OPP[dir]);
      prev = r; pd = dir;
    }
    await L(key + ' fin', prev, pd, to, toDir);
  }
  const face = (r) => ROWS[r].y + 1988 * ROWS[r].f;
  const Y = (r, i) => face(r) - ROWS[r].f * (100 + 600 * i);
  const yC = { C12: (face('R1') + face('R2')) / 2, C34: (face('R3') + face('R4')) / 2 };
  const XG1 = { C12: XRB, C34: XK(3) };
  const boucles = {};
  async function rangee(r) {
    const R = ROWS[r], OUT = R.f < 0 ? 'N' : 'S', IN = OPP[OUT];
    const slots = [];
    for (let s = 0; s < 8; s++) {
      const k = s + (DECALE[r] || 0), C = A(r + ' ' + k + ' centrale');
      if (!R.ks.includes(k) || !C) { slots.push({ x: XK(k) + (R.yaw === 180 ? 200 : -200), fantome: true }); continue; }
      const c = (await call('connections', C)).find((q) => q.name === 'Input0');
      slots.push({ k, C, x: c.location.x - c.normal.x * 100, y: c.location.y - c.normal.y * 100 });
    }
    const xm = [0, 1, 2, 3].map((j) => (slots[2 * j].x + slots[2 * j + 1].x) / 2);
    const xh = [0, 1].map((h) => (xm[2 * h] + xm[2 * h + 1]) / 2);
    const relaisL1 = [];
    for (let j = 0; j < 4; j++) {
      const a = slots[2 * j], b = slots[2 * j + 1];
      if (a.fantome && b.fantome) { relaisL1.push(null); continue; }
      const S2 = await spl(r + ' L2.' + j, xm[j], Y(r, 0), ZB, CAP[OUT]);
      for (const [s, d] of [[a, 'O'], [b, 'E']]) {
        if (s.fantome) { boucles[r + ' ' + j] = { a: S2, dir: d, x: xm[j], y: Y(r, 0) }; continue; }
        const F = await big(r + ' feuille ' + s.k, s.x, s.y, ZB, CAP[OUT]);
        await L(r + ' L2.' + j + ' > ' + s.k, S2, d, F, OPP[d]);
        await L(r + ' ascenseur ' + s.k, F, OUT, s.C, 'Input0', true);
      }
      const M1 = await big(r + ' L1 relais ' + j, xm[j], Y(r, 1), ZB, CAP[OUT]);
      await L(r + ' L1 relais ' + j + ' > L2', M1, OUT, S2, IN);
      relaisL1.push(M1);
    }
    const relaisL0 = [];
    for (let h = 0; h < 2; h++) {
      const S1 = await spl(r + ' L1.' + h, xh[h], Y(r, 1), ZB, CAP[OUT]);
      for (const [j, d] of [[2 * h, 'O'], [2 * h + 1, 'E']]) {
        if (relaisL1[j]) await L(r + ' L1.' + h + ' > ' + j, S1, d, relaisL1[j], OPP[d]);
        else boucles[r + ' ' + j] = { a: S1, dir: d, x: xh[h], y: Y(r, 1) };
      }
      const M0 = await big(r + ' L0 relais ' + h, xh[h], Y(r, 2), ZB, CAP[OUT]);
      await L(r + ' L0 relais ' + h + ' > L1', M0, OUT, S1, IN);
      relaisL0.push(M0);
    }
    const xr = DECALE[r] ? Math.round(XRB + DECALE[r] * PAS_C) : XRB;
    const RR = await spl(r + ' racine', xr, Y(r, 2), ZB, CAP[IN]);
    await ligne(r + ' racine > 0', RR, 'O', { x: xr, y: Y(r, 2) }, { x: xh[0], y: Y(r, 2) }, ZB, relaisL0[0], 'E');
    await ligne(r + ' racine > 1', RR, 'E', { x: xr, y: Y(r, 2) }, { x: xh[1], y: Y(r, 2) }, ZB, relaisL0[1], 'O');
    return RR;
  }
  const only = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : null;
  const RR = {};
  for (const r of Object.keys(ROWS)) RR[r] = await rangee(r);
  if (only && only.includes('rangees')) return;
  const FR = await big('FR', XGB, Y('R4', 0), ZB, CAP.S);
  const LA = await big('boucle relais', XGB, Y('R4', 1), ZB, CAP.S);
  const b0 = boucles['R4 0'], b1 = boucles['R4 1'];
  await ligne('boucle 0', b0 && b0.a, b0 && b0.dir, b0 || {}, { x: XGB, y: Y('R4', 1) }, ZB, LA, 'E');
  await L('boucle relais > FR', LA, 'S', FR, 'N');
  await ligne('boucle 1', b1 && b1.a, b1 && b1.dir, b1 || {}, { x: XGB, y: Y('R4', 0) }, ZB, FR, 'E');
  const G0 = await spl('G0', XGB, yC.C34, ZB, CAP.S);
  await L('FR > G0', FR, 'S', G0, 'N');
  const G1 = { C12: await spl('G1 C12', XG1.C12, yC.C12, ZB, CAP.E), C34: await spl('G1 C34', XG1.C34, yC.C34, ZB, CAP.E) };
  await ligne('G0 > C34', G0, 'E', { x: XGB, y: yC.C34 }, { x: XG1.C34, y: yC.C34 }, ZB, G1.C34, 'O');
  const W1 = await big('W1', XGB - 600, yC.C34, ZB, CAP.S), W2 = await big('W2', XGB - 600, yC.C12, ZB, CAP.E);
  await L('G0 > W1', G0, 'O', W1, 'E');
  await ligne('W1 > W2', W1, 'S', { x: XGB - 600, y: yC.C34 }, { x: XGB - 600, y: yC.C12 }, ZB, W2, 'N');
  await ligne('W2 > C12', W2, 'E', { x: XGB - 600, y: yC.C12 }, { x: XG1.C12, y: yC.C12 }, ZB, G1.C12, 'O');
  for (const [c, rs] of [['C12', ['R1', 'R2']], ['C34', ['R3', 'R4']]]) {
    for (const r of rs) { const d = Y(r, 2) > yC[c] ? 'S' : 'N'; await L(c + ' > ' + r, G1[c], d, RR[r], OPP[d]); }
  }
  if (only && only.includes('arbre')) return;
  // arrivee a +65 m, au-dessus de tout l'arbre (collecteurs de U1b / U2b a y -249 300, +65 m, comme au module 1)
  const u1 = pileState(PM + 'U1b'), u2 = pileState(PM + 'U2b');
  await L('U2 > U1', u2.parts['collecteur pile 0'], 'O', u1.parts['collecteur pile 1'], 'E');
  const yMD = Math.round((await call('pose', u1.parts['collecteur pile 0'])).location.y);
  const MD = await big('MD', -93400, yMD, ZBF, 90);
  await L('U1 > MD', u1.parts['collecteur pile 0'], 'O', MD, 'E');
  const YA = -248700;
  const MW = await big('MW', -93400, YA, ZBF, CAP.O), MX = await big('MX', XGB, YA, ZBF, CAP.N);
  const MF = await big('MF', XGB, Y('R4', 0), ZBF, CAP.O);
  await L('MD > MW', MD, 'S', MW, 'N');
  await ligne('arrivee ouest', MW, 'O', { x: -93400, y: YA }, { x: XGB, y: YA }, ZBF, MX, 'E');
  await ligne('arrivee nord', MX, 'N', { x: XGB, y: YA }, { x: XGB, y: Y('R4', 0) }, ZBF, MF, 'S');
  await L('MF > FR', MF, 'O', FR, 'O', true);
}
// --- eau rendue par les melangeurs (240 m3/min) versee dans les reseaux des centrales : montage final des modules 1 a 3
// (module-nuke1.js eauMelangeurs, eauTamponVanne, eauTamponHaut, eauTamponModule, eauTamponClapets).
//  - sortie de chaque melangeur -> jonction 7,6 m au sud -> ligne de sa rangee vers l'ouest -> collecteur x -95 000 -> J1
//    (bout sud) -> pompe Mk2 (entree du tampon seulement) -> tampon industriel sureleve, au sud du bloc -> vanne (rien ne
//    reflue dans le tampon) -> tronc a la hauteur des connecteurs du tampon, a l'aplomb du collecteur, vers le nord ;
//  - du tronc : lignes basses 1,5 m sous les centrales, au-dela des jonctions arriere de R1 et entre celles de R2 et R3 (une
//    descente par centrale, un clapet sur chacune) ; au bout nord, collecteur haut 25,7 m au-dela de l'axe de R4 (une
//    descente par centrale).
// Ecarts au module 1, ou tampon et collecteur haut etaient au nord de R4 et le tronc a x -94 000 : ici le nord de R4 est
// pris par les fabriques communes, la place du tampon par l'ascenseur du tronc des dechets, et x -93 900 par le tronc de
// l'acide nitrique a 9 m (acide-s165.js). Tampon au sud du bloc (rien sous les piles en l'air), tronc a l'aplomb du
// collecteur d'eau ; base du tampon a +9 m (monde), connecteurs 12,25 m au-dessus des lignes basses (utilisateur,
// 28/11/2026 : « il faut qu'ils soient a 12 m ou plus au-dessus des lignes qu'ils servent ») ; relais du collecteur haut
// a la colonne 7 (pas de centrale R4 7). Clapets poses avec les descentes (pose reelle seulement).
const REC_E = { tank: 'Recipe_IndustrialTank_C', valve: 'Recipe_Valve_C' };
const XCOL = -95000, XT = XCOL, XTK = -93500, YT = -242000, YCOIN = -239500;
async function eauMelangeurs() {
  etiquettes(TAG, CIRC, 'role:eau-melangeurs');
  const E = { x: 1, y: 0 }, W = { x: -1, y: 0 }, S = { x: 0, y: 1 }, N = { x: 0, y: -1 };
  // connecteur libre le plus tourne vers d ; une piece planifiee (essai a blanc) n'en a pas encore
  const libre = async (a, d) => {
    if (!a || P.isPlan(a)) return 'Connection0';
    const at = (await call('pose', a)).location, sc = (c) => (c.location.x - at.x) * d.x + (c.location.y - at.y) * d.y;
    return (await call('connections', a)).filter((c) => /Connection/.test(c.name) && !c.connected).sort((p, q) => sc(q) - sc(p)).map((c) => c.name)[0];
  };
  const J = (key, x, y, z) => P.build('eau ' + key, REC_C.junction, { x: Math.round(x), y: Math.round(y), z: Math.round(z) }, 0);
  const T = (key, a, da, b, db) => P.link('eau ' + key, REC_C.pipe, a, da, b, db);
  // lignes des rangees de cellules et collecteur
  const zw = Math.round((await call('connections', A('A0 melangeur O'))).find((c) => c.name === 'PipeOutputFactory').location.z);
  const col = [];
  for (const [i, y] of ACC_Y.entries()) {
    const yl = y + 1500, Jr = [];
    for (const c of ['B', 'A']) for (const s of ['E', 'O']) {
      const x = ACC[c] + (s === 'O' ? -1000 : 1000) - 600;
      Jr.push([c + i + ' melangeur ' + s, await J('rangee ' + i + ' ' + x, x, yl, zw)]);
    }
    const Jc = await J('collecteur ' + i, XCOL, yl, zw);
    col.push(Jc);
    for (const [m, j] of Jr) await T(m + ' > ligne', A(m), 'PipeOutputFactory', j, 'Connection3');
    const chain = Jr.map((q) => q[1]).concat([Jc]);
    for (let n = 1; n < chain.length; n++) await T('rangee ' + i + ' ' + n, chain[n - 1], 'Connection0', chain[n], 'Connection1');
  }
  for (let i = col.length - 1; i > 0; i--) await T('collecteur ' + i + ' > ' + (i - 1), col[i], 'Connection2', col[i - 1], 'Connection3');
  // pompe, tampon, vanne (au sud du bloc)
  const N1 = await J('sud J1', XCOL, -244300, zw);
  await T('collecteur 0 > J1', col[0], 'Connection2', N1, 'Connection3');
  const PO = await P.build('eau pompe tampon', REC_C.pump2, { x: XCOL, y: -243700, z: zw }, 90);
  await T('J1 > pompe', N1, 'Connection2', PO, 'Connection0');
  const ZT = ZC + 900;
  const B = await P.build('eau tampon', REC_E.tank, { x: XTK, y: YT, z: ZT }, 0);
  // connecteurs du tampon, du nord (entree, cote pompe) au sud (sortie)
  const tb = B && !P.isPlan(B) ? (await call('connections', B)).filter((c) => /Pipe|Connection/.test(c.name)).sort((a, b) => a.location.y - b.location.y) : [];
  await T('pompe > tampon', PO, 'Connection1', B, tb[0] ? tb[0].name : 'nord');
  const sud = tb[tb.length - 1], zh = sud ? Math.round(sud.location.z) : ZT + 175;
  const V = await P.build('eau vanne tampon', REC_E.valve, sud ? { x: Math.round(sud.location.x), y: Math.round(sud.location.y) + 600, z: zh } : { x: XTK, y: YT + 1300, z: zh }, 90);
  await T('tampon > vanne', B, sud ? sud.name : 'sud', V, 'Connection0');
  const C = await J('coin', XTK, YCOIN, zh);
  await T('vanne > coin', V, 'Connection1', C, await libre(C, N));
  // tronc vers le nord : R1, R2 / R3, puis le collecteur haut de R4
  const jarr = (r) => ROWS[r].y - 1000 * ROWS[r].f;
  const Y23 = Math.round((jarr('R2') + jarr('R3')) / 2), Y1 = jarr('R1') - 1500 * ROWS.R1.f;
  const Yh = ROWS.R4.y - 2570 * ROWS.R4.f;
  const relais = [YCOIN, Y1];
  for (const [a, b, n] of [[Y1, Y23, 2], [Y23, Yh, 2]]) for (let i = 1; i <= n; i++) relais.push(Math.round(a + (b - a) * i / n));
  const nomT = (i) => (i === 0 ? 'tronc coin' : relais[i] === Y23 ? 'tronc R2R3' : relais[i] === Y1 ? 'tronc R1' : relais[i] === Yh ? 'tronc R4' : 'tronc ' + i);
  const TR = [];
  for (const [i, y] of relais.entries()) TR.push(await J(nomT(i), XT, y, zh));
  await T('coin > tronc coin', C, await libre(C, W), TR[0], await libre(TR[0], E));
  for (let i = 1; i < TR.length; i++) await T(nomT(i - 1) + ' > ' + nomT(i), TR[i - 1], await libre(TR[i - 1], N), TR[i], await libre(TR[i], S));
  // collecteur haut le long de R4
  const HR = await J('haut relais', XK(7), Yh, zh);
  await T('tronc R4 > haut relais', TR[TR.length - 1], await libre(TR[TR.length - 1], W), HR, await libre(HR, E));
  let prev = HR, prevNom = 'haut relais';
  for (const k of ROWS.R4.ks.slice().sort((a, b) => b - a)) {
    const H = await J('haut R4 ' + k, XK(k), Yh, zh);
    await T(prevNom + ' > haut R4 ' + k, prev, await libre(prev, W), H, await libre(H, E));
    const ja = A('R4 ' + k + ' j arriere');
    await T('haut R4 ' + k + ' > J arriere', H, await libre(H, S), ja, await libre(ja, N));
    prev = H; prevNom = 'haut R4 ' + k;
  }
  const ZL = ZC - 150, descentes = [];
  for (const [nom, Y, rangs] of [['ligne R2R3', Y23, ['R2', 'R3']], ['ligne R1', Y1, ['R1']]]) {
    let p = TR[relais.indexOf(Y)], pNom = nomT(relais.indexOf(Y));
    for (const k of [7, 6, 5, 4, 3, 2, 1, 0]) {
      const L = await J(nom + ' ' + k, XK(k), Y, ZL);
      await T(pNom + ' > ' + nom + ' ' + k, p, await libre(p, W), L, await libre(L, E));
      for (const r of rangs) {
        const ja = A(r + ' ' + k + ' j arriere'), d = jarr(r) > Y ? S : N, lk = nom + ' ' + k + ' > ' + r + ' ' + k + ' J arriere';
        await T(lk, L, await libre(L, d), ja, await libre(ja, { x: -d.x, y: -d.y }));
        descentes.push(['eau ' + lk, r + ' ' + k]);
      }
      p = L; pNom = nom + ' ' + k;
    }
  }
  if (DRY) return;
  // courant de la pompe : poteau du champ ou du bloc le plus proche qui a une place
  if (PO && !st.wires['eau pompe tampon']) {
    const at = (await call('pose', PO)).location, poles = [];
    for (const [key, a] of Object.entries(st.actors)) if (/ poteau$/.test(key)) { const l = (await call('pose', a)).location; poles.push([key, a, Math.hypot(l.x - at.x, l.y - at.y, l.z - at.z)]); }
    for (const [key, a, d] of poles.sort((u, w) => u[2] - w[2])) {
      const pw = await call('power', a);
      if (pw.wires >= pw.maxWires) continue;
      const w = await call('wire', a, PO, {});
      if (w.built) { st.wires['eau pompe tampon'] = w.actor || true; save(); console.log('cable eau pompe tampon'.padEnd(44), key, Math.round(d / 100), 'm'); break; }
    }
  }
  // clapets : une vanne sur chaque descente basse, dans son sens (ligne -> jonction arriere) ; le jeu coupe le tuyau en
  // deux, l'etat garde les deux moities
  for (const [lk, cell] of descentes) {
    const key = 'eau clapet ' + cell;
    if (!st.actors[key] && st.links[lk]) await P.pompeHaut(key, REC_E.valve, st.links[lk], ZC - 1300, ZC - 400);
    const Vc = st.actors[key];
    if (!Vc || !st.links[lk]) continue;
    const c = await call('connections', Vc), c0 = c.find((x) => x.name === 'Connection0'), c1 = c.find((x) => x.name === 'Connection1');
    console.log(key.padEnd(44), c0.location.z > c1.location.z ? 'sens ligne -> centrale' : 'SENS INVERSE (entree plus basse que la sortie)');
    const moitie = (q) => String(q.to || '').replace(/\.[^.]+$/, '');
    st.links[lk + ' haut'] = moitie(c0); st.links[lk + ' bas'] = moitie(c1); delete st.links[lk]; save();
  }
}
async function champ() {
  const vise = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : null; // ex. R1:7,R2:7
  for (const [r, R] of Object.entries(ROWS)) for (const k of R.ks) {
    if (vise && !vise.includes(r + ':' + k)) continue;
    await celluleC(r, k);
  }
}

const PHASES = { cellules, courant, pilesU, pilesPu, radioactif, champ, courantChamp, dechetsCollecte, barres, eauMelangeurs, dechetsCellule: async () => { for (const C of CELLS.map((c) => c.id)) await dechetsCellule(C); }, dechetsArbre, nonFissile, uranium, granules, cellulesPu, broyeur };
const ph = process.argv[2];
if (!PHASES[ph]) { console.error('usage : node nuke-s165.js <' + Object.keys(PHASES).join('|') + '> [--dry]'); process.exit(2); }
PHASES[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
