// Atelier de stators au-dessus du rang 1 du fer de N266 E126 (utilisateur, 17/11/2026 : « ok fait moi 9 modules de
// stators sur le rang 1 fer », « fais 5 rangs 4 x 2 + 1, comme ca je verrais la gueule que ca a », « tu mets la pile de
// 1 cote cuivre comme ca le reste ira aux rotors »).
//
// Module (montage de l'utilisateur : « 2 stacks de 6 constructeurs avec au dessus 5 assembleuses ») : 412,5 lingots de
// fer -> 25 stators / min.
//  - pile A (lx -5 m) : 6 constructeurs de fil de fer ; pile B (lx +5 m) : 3 de fil de fer (etages 0-2) puis 3 de tuyaux
//    en fer (etages 3-5) ; etages de 10 m depuis le pied du module ;
//  - au-dessus (+60 m), centree : pile de 5 assembleuses de stators, tournees a l'oppose des constructeurs (entrees du cote
//    des sorties des constructeurs) ;
//  - lingots : une colonne de repartiteurs derriere chaque pile de constructeurs (5 m derriere l'entree, quart de tour a
//    chaque etage, comme pile.js), alimentee au pied par une branche droite depuis la ligne de lingots, 19 m derriere
//    l'axe ;
//  - produits : une colonne de fusionneurs devant chaque pile (6 m devant la sortie), qui MONTE : fil de A (6 etages) et
//    fil de B (etages 0-2, relais Qw) reunis en W (+51 m), tuyaux de B (etages 3-5) en W2 (+51 m) ; W et W2 montent par un
//    ascenseur aux relais Rw et Rp (+61 m), qui alimentent le pied des deux colonnes d'entree des assembleuses ;
//  - stators : colonne de fusionneurs devant les assembleuses, qui descend au pied de leur pile (+60 m), sortie libre en
//    attendant la gare de chargement.
// Piles : 5 au pas de 26 m sur le rang (x 1 096 a 1 200), pied a +190 m (au-dessus du rang, haut a 175 m) ; P1 a P4 portent
// 2 modules (le module du haut, a +300 m, est retourne : lingots par le sud), P5 (cote cuivre) un seul.
// Repere d'un module : origine au centre de la pile, au pied du module ; F = avant des constructeurs (sud pour un module
// du bas, nord pour un module du haut), X = +x local des constructeurs ; unites uu.
//
// usage : node atelier-stators-e126.js <phase> [--module p1-bas|p1-haut|r2-p1-bas|...] [--rang 1|2] [--niveau bas|haut] [--dry]
//   phases : plan | machines | raccords | branches | ascenseurs | courant | recettes | verifie | tout
//            lingots (collecteurs | montees | cascades) | verifieLingots   (--rang, defaut 1)
// Etat : atelier-stators-e126-state.json (non versionne).
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const LOG = { debug: (...a) => { if (process.env.DEBUG) console.log(...a); } };
const DRY = process.argv.includes('--dry');
const opt = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const AIR = { ignore: ['FGCDInvalidFloor'] };
// machines empilees : la cheminee de l'assembleuse (encombrement doux jusqu'a 10,75 m) deborde dans la machine du dessus,
// comme dans les piles de l'utilisateur (pile.js)
const STACKED = { ignore: ['FGCDInvalidFloor', 'FGCDEncroachingSoftClearance'] };
const LIFT = { snapTolerance: 400 };
const REC = {
  constructor: 'Recipe_ConstructorMk1_C', assembler: 'Recipe_AssemblerMk1_C',
  splitter: 'Recipe_ConveyorAttachmentSplitter_C', merger: 'Recipe_ConveyorAttachmentMerger_C',
  belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C', pole: 'Recipe_PowerPoleMk3_C',
  fil: 'Recipe_Alternate_Wire_1_C', tuyau: 'Recipe_Alternate_SteelPipe_Iron_C', stator: 'Recipe_Stator_C',
};

// --- Geometrie --------------------------------------------------------------------------------------------
const RANGS = { 1: -272700, 2: -277100 };              // axes des rangs du fer (module-fer-e126.js)
const XP = [109600, 112200, 114800, 117400, 120000];    // centres des piles P1 a P5 (P5 cote cuivre)
const Z0 = 19000, HM = 11000;                           // pied des modules du bas ; hauteur d'un module
// Rang 2 (utilisateur, 17/11/2026 : « fais une rangee sur le rang 2 de fer pour voir ») : modules dos a ceux du rang 1
// (lignes de lingots a 6 m l'une de l'autre, entre les deux rangs), avant au nord. Un module fait 44 m de profondeur
// (ligne de lingots a 19 m derriere l'axe, relais des produits jusqu'a 24 m devant), l'ecart entre deux rangs.
const MODULES = [];
for (const r of [1, 2]) {
  for (let p = 0; p < 5; p++) MODULES.push({ r, p, m: 0 });
  for (let p = 0; p < 4; p++) MODULES.push({ r, p, m: 1 });
}
const idOf = (md) => (md.r === 1 ? '' : 'r' + md.r + '-') + 'p' + (md.p + 1) + (md.m ? '-haut' : '-bas');
const SEL = MODULES.filter((md) => (!opt('module') || idOf(md) === opt('module')) && (!opt('rang') || md.r === Number(opt('rang')))
  && (!opt('niveau') || (md.m ? 'haut' : 'bas') === opt('niveau')));
if (!SEL.length) throw new Error('aucun module ne correspond a la selection');

const neg = (v) => ({ x: -v.x, y: -v.y });
const yawOf = (v) => Math.round(Math.atan2(v.y, v.x) * 180 / Math.PI);
function frame(md) {
  // avant des constructeurs : rang 1 au sud en bas, rang 2 au nord en bas ; le module du haut est retourne
  const sud = (md.r % 2 === 1) !== (md.m === 1);
  const F = sud ? { x: 0, y: 1 } : { x: 0, y: -1 };
  const X = { x: F.y, y: -F.x };
  const zm = Z0 + HM * md.m, xp = XP[md.p], Y0 = RANGS[md.r];
  const W = (lx, ly, dz) => ({ x: Math.round(xp + X.x * lx + F.x * ly), y: Math.round(Y0 + X.y * lx + F.y * ly), z: zm + dz });
  return { md, id: idOf(md), F, X, nF: neg(F), nX: neg(X), zm, xp, Y0, W };
}

// Pieces d'un module : cle -> { rec, at: [lx, ly, dz], fwd (direction de la sortie / de l'avant), opts, recette }
const COL_A = -500, COL_B = 500;
const B_PROD = ['F', 'X', 'F', 'F', 'X', 'F'];           // avant des fusionneurs de B (voir montees ci-dessous)
function pieces(fr) {
  const d = { F: fr.F, X: fr.X, nF: fr.nF, nX: fr.nX };
  const P = {};
  const cy = yawOf(fr.F) - 90, ay = yawOf(fr.nF) - 90;  // constructeurs : sortie vers F ; assembleuses : vers -F
  for (let i = 0; i < 6; i++) {
    P['A ' + i] = { rec: REC.constructor, at: [COL_A, 0, 1000 * i], yaw: cy, opts: STACKED, recette: REC.fil, machine: true };
    P['B ' + i] = { rec: REC.constructor, at: [COL_B, 0, 1000 * i], yaw: cy, opts: STACKED, recette: i < 3 ? REC.fil : REC.tuyau, machine: true };
    // colonnes de lingots : repartiteur 5 m derriere l'entree (entree a -3 m) ; pair : avant F, impair : avant X
    for (const [s, col] of [['A', COL_A], ['B', COL_B]]) P[s + ' ing ' + i] = { rec: REC.splitter, at: [col, -800, 1000 * i + 100], fwd: i % 2 ? d.X : d.F };
    // produits, colonnes montantes, 6 m devant la sortie (+3 m) : A pair -X / impair F (ascenseurs a l'exterieur, a -9 m) ;
    // B : fil 0-2 puis tuyaux 3-5, chaque colonne commence par un fusionneur tourne vers F
    P['A prod ' + i] = { rec: REC.merger, at: [COL_A, 900, 1000 * i + 100], fwd: i % 2 ? d.F : d.nX };
    P['B prod ' + i] = { rec: REC.merger, at: [COL_B, 900, 1000 * i + 100], fwd: d[B_PROD[i]] };
  }
  // relais des produits (+21, +51, +61 m), 20 m devant l'axe, a 5 m l'un de l'autre (a 3 m, W2 empietait sur W :
  // encombrement doux, 17/11/2026) ; Rw et Rp au droit des colonnes d'entree des assembleuses (lx -2 / +2 m)
  P['Qw'] = { rec: REC.merger, at: [-200, 2000, 2100], fwd: d.nX };
  P['W'] = { rec: REC.merger, at: [-200, 2000, 5100], fwd: d.F };
  P['W2'] = { rec: REC.merger, at: [300, 2000, 5100], fwd: d.F };
  P['Rw'] = { rec: REC.merger, at: [-200, 2000, 6100], fwd: d.nF };
  P['Rp'] = { rec: REC.merger, at: [300, 2000, 6100], fwd: d.nF };
  // assembleuses (avant -F, +x local = -X) : entree 0 (x local +2 m) a lx -2 m, entree 1 a lx +2 m ; repartiteurs 5 m
  // derriere les entrees (ly +11 m) ; pile.js : pair avant = avant de la machine, impair avant = -x local (entree 0) ou +x
  // local (entree 1) ; stators : fusionneur 6 m devant la sortie (ly -11 m), pair avant = avant, impair = +x local
  for (let j = 0; j < 5; j++) {
    P['S ' + j] = { rec: REC.assembler, at: [0, 0, 6000 + 1000 * j], yaw: ay, opts: STACKED, recette: REC.stator, machine: true };
    P['S ing0 ' + j] = { rec: REC.splitter, at: [-200, 1100, 6000 + 1000 * j + 100], fwd: j % 2 ? d.X : d.nF };
    P['S ing1 ' + j] = { rec: REC.splitter, at: [200, 1100, 6000 + 1000 * j + 100], fwd: j % 2 ? d.nX : d.nF };
    P['S out ' + j] = { rec: REC.merger, at: [0, -1100, 6000 + 1000 * j + 100], fwd: j % 2 ? d.nX : d.nF };
  }
  return P;
}

// Liaisons : [cle, recette, de, direction de sortie, vers, direction (ou nom) d'entree, options]
function liaisons(fr) {
  const d = { F: fr.F, X: fr.X, nF: fr.nF, nX: fr.nX };
  const L = [];
  for (let i = 0; i < 6; i++) {
    for (const s of ['A', 'B']) {
      L.push([s + ' ing ' + i + ' > ' + s + ' ' + i, 'belt', s + ' ing ' + i, d.F, s + ' ' + i, 'Input0']);
      L.push([s + ' ' + i + ' > ' + s + ' prod ' + i, 'belt', s + ' ' + i, 'Output0', s + ' prod ' + i, d.nF]);
      if (i < 5) L.push([s + ' ing ' + i + '>' + (i + 1), 'lift', s + ' ing ' + i, i % 2 ? d.nF : d.nX, s + ' ing ' + (i + 1), i % 2 ? d.nF : d.nX]);
    }
    if (i < 5) L.push(['A prod ' + i + '>' + (i + 1), 'lift', 'A prod ' + i, i % 2 ? d.F : d.nX, 'A prod ' + (i + 1), i % 2 ? d.F : d.nX]);
    if (i < 5 && i !== 2) L.push(['B prod ' + i + '>' + (i + 1), 'lift', 'B prod ' + i, d[B_PROD[i]], 'B prod ' + (i + 1), d[B_PROD[i]]]);
  }
  L.push(['B prod 2 > Qw', 'belt', 'B prod 2', d.F, 'Qw', d.X]);
  L.push(['Qw > W', 'lift', 'Qw', d.nX, 'W', d.nX]);
  L.push(['A prod 5 > W', 'belt', 'A prod 5', d.F, 'W', d.nF]);
  L.push(['B prod 5 > W2', 'belt', 'B prod 5', d.F, 'W2', d.nF]);
  L.push(['W > Rw', 'lift', 'W', d.F, 'Rw', d.F]);
  L.push(['W2 > Rp', 'lift', 'W2', d.F, 'Rp', d.F]);
  L.push(['Rw > S ing0 0', 'belt', 'Rw', d.nF, 'S ing0 0', d.F]);
  L.push(['Rp > S ing1 0', 'belt', 'Rp', d.nF, 'S ing1 0', d.F]);
  for (let j = 0; j < 5; j++) {
    L.push(['S ing0 ' + j + ' > S ' + j, 'belt', 'S ing0 ' + j, d.nF, 'S ' + j, 'Input0']);
    L.push(['S ing1 ' + j + ' > S ' + j, 'belt', 'S ing1 ' + j, d.nF, 'S ' + j, 'Input1']);
    L.push(['S ' + j + ' > S out ' + j, 'belt', 'S ' + j, 'Output0', 'S out ' + j, d.F]);
    if (j < 4) {
      // pile.js : sortie pair par le cote exterieur (entree 0 : -X ; entree 1 : +X), impair par l'arriere (F)
      L.push(['S ing0 ' + j + '>' + (j + 1), 'lift', 'S ing0 ' + j, j % 2 ? d.F : d.nX, 'S ing0 ' + (j + 1), j % 2 ? d.F : d.nX]);
      L.push(['S ing1 ' + j + '>' + (j + 1), 'lift', 'S ing1 ' + j, j % 2 ? d.F : d.X, 'S ing1 ' + (j + 1), j % 2 ? d.F : d.X]);
      // stators : descente, sortie impaire par -X (+x local), paire par l'avant (-F)
      L.push(['S out ' + (j + 1) + '>' + j, 'lift', 'S out ' + (j + 1), (j + 1) % 2 ? d.nX : d.nF, 'S out ' + j, (j + 1) % 2 ? d.nX : d.nF]);
    }
  }
  return L;
}

// Courant : un poteau Mk3 derriere les constructeurs pour les etages 0-2, un pour 3-5, un derriere les assembleuses ;
// module du bas de P1 relie au poteau de l'etage 6 du rang (x 1 120), les autres au module voisin ou a celui du dessous
const POTEAUX = { pc1: [0, -1400, 1500], pc2: [0, -1400, 4500], pa: [0, -2000, 8000] };
const ALIM = { pc1: ['A 0', 'A 1', 'A 2', 'B 0', 'B 1', 'B 2'], pc2: ['A 3', 'A 4', 'A 5', 'B 3', 'B 4', 'B 5'], pa: ['S 0', 'S 1', 'S 2', 'S 3', 'S 4'] };

// --- Lingots (utilisateur, 17/11/2026 : « ok go pour les lignes de lingots ») -----------------------------
// Rang 1 : 6 etages de 715 lingots / min (module-fer-e126.js : 11 raffineries au pas de 12 m, sorties au nord pour les
// etages impairs, au sud pour les pairs, a 9 m de l'axe et +1 m).
//  - collecteur par etage : fusionneurs a 14 m de l'axe devant chaque sortie, vers l'ouest ; au bout ouest (x 1 078,
//    5 m apres la derniere raffinerie), un fusionneur T tourne vers l'exterieur et un convoyeur rejoint le pied de la
//    montee ;
//  - montees groupees au bout ouest (utilisateur, 17/11/2026 : « est ce qu'il y a une facon de ne pas deborder autant »,
//    apres trois montees espacees de 8 m vers l'ouest, jusqu'a 24 m hors du rang) : meme x 1 078, a 19, 24 et 29 m de
//    l'axe pour les etages bas, milieu, haut de chaque cote ; relais (fusionneurs) tournes alternativement vers l'ouest
//    et vers l'est, ascenseurs a 4 m de part et d'autre (debord d'une dizaine de metres) ; nombre impair de troncons de
//    48 m au plus (le relais du haut regarde l'est) ; aucun relais a la hauteur des collecteurs qui passent dessous ;
//  - lignes de lingots (« cascade ») : nord a +191 m pour les modules du bas, sud a +301 m pour ceux du haut, 19 m de
//    l'axe ; la montee de l'etage bas en est la tete ; celles du milieu et du haut arrivent 4 et 8 m plus haut, filent
//    tout droit vers l'est a 24 et 29 m de l'axe, reviennent a angle droit au-dessus de la ligne et y descendent
//    (ascenseur cote interieur) entre P1 et P2 (x 1 106) et entre P3 et P4 (x 1 164) : debit au plus 715 + 302,5 =
//    1 017,5 / min ; un repartiteur par colonne de module (x de la colonne), branche droite vers le pied ; bout est libre
//    (rotors : 82,5 au nord, 495 au sud).
const XK = (k) => 108800 + 1200 * k;                      // raffinerie k du rang (module-fer-e126.js)
const ETAGES_FER = [0, 3200, 6400, 9600, 12800, 16000];
const XRM = 107800;                                       // x des montees
const YRM = (j) => 1900 + 500 * j;                        // distance a l'axe des montees : etage bas, milieu, haut
const XM = [null, 110600, 116400];                        // entree des etages du milieu et du haut dans la ligne
const ZC = { nord: Z0 + 100, sud: Z0 + HM + 100 };
const COTES_L = { nord: [0, 2, 4], sud: [1, 3, 5] };      // etages (index) sortant de chaque cote
const OUT = { nord: { x: 0, y: -1 }, sud: { x: 0, y: 1 } };   // exterieur du rang
const EST = { x: 1, y: 0 }, OUEST = { x: -1, y: 0 };
const lingotsKey = (r, k) => 'r' + r + ' lingots ' + k;

async function poserW(key, rec, pos, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  const r = await call('build', rec, pos, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function relierW(key, kind, A, da, B, db) {
  if (st.links[key]) return;
  if (!A || !B) { console.log(key.padEnd(34), 'en attente'); return; }
  if (DRY) { console.log(key.padEnd(34), 'a poser'); return; }
  const ca = await conn(A, 'output', da), cb = await conn(B, 'input', db);
  const r = await call('belt', kind === 'lift' ? REC.lift : REC.belt, A, ca, { path: B, name: cb }, kind === 'lift' ? LIFT : {});
  report(key, r);
  if (r.built) { st.links[key] = r.actor; save(); }
}
// Relais d'une montee : pied (etage + 1 m) au sommet (ligne de lingots + 4 m x rang), troncons impairs <= 48 m ; relais
// pairs tournes vers l'ouest, impairs vers l'est (le suivant recoit par l'arriere). Aucun relais a moins de 3 m d'un
// collecteur d'un autre etage qui traverse la colonne (convoyeur du T vers sa montee) : on ajoute un troncon au besoin.
function montee(r, cote, j) {
  const f = COTES_L[cote][j], z0 = ETAGES_FER[f] + 100, z1 = ZC[cote] + 400 * j;
  const passages = COTES_L[cote].slice(j + 1).map((g) => ETAGES_FER[g] + 100);
  const y = RANGS[r] + YRM(j) * OUT[cote].y;
  for (let n = Math.ceil((z1 - z0) / 4800); n < 40; n++) {
    if (n % 2 === 0) continue;
    const zs = Array.from({ length: n + 1 }, (_, i) => Math.round(z0 + (z1 - z0) * i / n));
    if (zs.some((z) => passages.some((zp) => Math.abs(z - zp) < 300))) continue;
    return zs.map((z, i) => ({ i, at: { x: XRM, y, z }, fwd: i % 2 ? EST : OUEST, top: i === n }));
  }
  throw new Error('montee ' + cote + ' ' + j + ' : aucun decoupage');
}
// Elements de la ligne de lingots d'un cote, d'ouest en est : tete, prises des colonnes, entrees des montees
function cascade(r, cote) {
  const y = RANGS[r] + 1900 * OUT[cote].y, z = ZC[cote], els = [];
  const mods = MODULES.filter((md) => md.r === r && md.m === (cote === 'nord' ? 0 : 1));
  for (const md of mods) {
    const fr = frame(md);
    for (const s of ['A', 'B']) els.push({ k: 'prise ' + fr.id + ' ' + s, x: fr.W(s === 'A' ? COL_A : COL_B, 0, 0).x, rec: REC.splitter, fr, s });
  }
  for (const j of [1, 2]) els.push({ k: 'entree ' + cote + ' ' + j, x: XM[j], rec: REC.merger, j });
  els.sort((a, b) => a.x - b.x);
  return { y, z, els };
}

const LINGOTS = {
  async collecteurs(r) {
    etiquettes('circuit:stators-e126', 'role:lingots');
    const fer = JSON.parse(fs.readFileSync(path.join(__dirname, 'module-fer-e126-state.json'), 'utf8')).actors;
    for (const cote of ['nord', 'sud']) for (const [j, f] of COTES_L[cote].entries()) {
      const y = RANGS[r] + 1400 * OUT[cote].y, z = ETAGES_FER[f] + 100, dxo = cote === 'nord' ? 200 : -200;
      const e = 'e' + (f + 1);
      for (let k = 10; k >= 0; k--) await poserW(lingotsKey(r, e + ' collecteur ' + k), REC.merger, { x: XK(k) + dxo, y, z }, yawOf(OUEST));
      await poserW(lingotsKey(r, e + ' T'), REC.merger, { x: XRM, y, z }, yawOf(OUT[cote]));
      if (DRY) continue;
      for (let k = 10; k >= 0; k--) {
        const m = st.actors[lingotsKey(r, e + ' collecteur ' + k)];
        await relierW(lingotsKey(r, e + ' raffinerie ' + k + ' > collecteur'), 'belt', fer['r' + r + ' ' + e + ' raffinerie ' + k], 'Output1', m, neg(OUT[cote]));
        const next = k ? st.actors[lingotsKey(r, e + ' collecteur ' + (k - 1))] : st.actors[lingotsKey(r, e + ' T')];
        await relierW(lingotsKey(r, e + ' collecteur ' + k + ' > ' + (k ? k - 1 : 'T')), 'belt', m, OUEST, next, EST);
      }
    }
  },

  async montees(r) {
    etiquettes('circuit:stators-e126', 'role:lingots');
    for (const cote of ['nord', 'sud']) for (const [j, f] of COTES_L[cote].entries()) {
      const e = 'e' + (f + 1), rel = montee(r, cote, j);
      for (const p of rel) await poserW(lingotsKey(r, e + ' montee ' + p.i), REC.merger, p.at, yawOf(p.fwd));
      if (DRY) continue;
      await relierW(lingotsKey(r, e + ' T > montee'), 'belt', st.actors[lingotsKey(r, e + ' T')], OUT[cote], st.actors[lingotsKey(r, e + ' montee 0')], neg(OUT[cote]));
      for (const p of rel.slice(0, -1)) await relierW(lingotsKey(r, e + ' montee ' + p.i + '>' + (p.i + 1)), 'lift', st.actors[lingotsKey(r, e + ' montee ' + p.i)], p.fwd, st.actors[lingotsKey(r, e + ' montee ' + (p.i + 1))], p.fwd);
    }
  },

  async cascades(r) {
    etiquettes('circuit:stators-e126', 'role:lingots');
    for (const cote of ['nord', 'sud']) {
      const { y, z, els } = cascade(r, cote), inward = neg(OUT[cote]);
      for (const el of els) await poserW(lingotsKey(r, el.k), el.rec, { x: el.x, y, z }, yawOf(EST));
      // montees du milieu et du haut : ligne droite a leur distance de l'axe, relais a mi-chemin au-dela de 56 m ; au droit de
      // leur entree, relais d'arrivee tourne vers l'interieur, convoyeur jusqu'au relais de descente au-dessus de la ligne,
      // ascenseur jusqu'a l'entree
      for (const j of [1, 2]) {
        const zf = z + 400 * j, yj = RANGS[r] + YRM(j) * OUT[cote].y;
        await poserW(lingotsKey(r, 'arrivee ' + cote + ' ' + j), REC.merger, { x: XM[j], y: yj, z: zf }, yawOf(inward));
        await poserW(lingotsKey(r, 'descente ' + cote + ' ' + j), REC.merger, { x: XM[j], y, z: zf }, yawOf(inward));
        if (XM[j] - XRM > 5600) await poserW(lingotsKey(r, 'mi ' + cote + ' ' + j), REC.merger, { x: Math.round((XM[j] + XRM) / 2), y: yj, z: zf }, yawOf(EST));
      }
      if (DRY) continue;
      const head = st.actors[lingotsKey(r, 'e' + (COTES_L[cote][0] + 1) + ' montee ' + (montee(r, cote, 0).length - 1))];
      let prev = head;
      for (const el of els) {
        const a = st.actors[lingotsKey(r, el.k)];
        await relierW(lingotsKey(r, 'ligne ' + cote + ' > ' + el.k), 'belt', prev, EST, a, OUEST);
        prev = a;
        if (el.fr) {
          const fr = el.fr;
          await relierW(lingotsKey(r, el.k + ' > pied'), 'belt', a, inward, st.actors[fr.id + ' ' + el.s + ' ing 0'], OUT[cote]);
        }
      }
      for (const j of [1, 2]) {
        const top = st.actors[lingotsKey(r, 'e' + (COTES_L[cote][j] + 1) + ' montee ' + (montee(r, cote, j).length - 1))];
        const mid = st.actors[lingotsKey(r, 'mi ' + cote + ' ' + j)], arr = st.actors[lingotsKey(r, 'arrivee ' + cote + ' ' + j)];
        if (mid) { await relierW(lingotsKey(r, 'haut ' + cote + ' ' + j + ' > mi'), 'belt', top, EST, mid, OUEST); await relierW(lingotsKey(r, 'mi ' + cote + ' ' + j + ' > arrivee'), 'belt', mid, EST, arr, OUEST); }
        else await relierW(lingotsKey(r, 'haut ' + cote + ' ' + j + ' > arrivee'), 'belt', top, EST, arr, OUEST);
        const des = st.actors[lingotsKey(r, 'descente ' + cote + ' ' + j)];
        await relierW(lingotsKey(r, 'arrivee ' + cote + ' ' + j + ' > descente'), 'belt', arr, inward, des, OUT[cote]);
        await relierW(lingotsKey(r, 'descente ' + cote + ' ' + j + ' > entree'), 'lift', des, inward, st.actors[lingotsKey(r, 'entree ' + cote + ' ' + j)], inward);
      }
    }
  },
};

// --- Etat -------------------------------------------------------------------------------------------------
const STATE = path.join(__dirname, 'atelier-stators-e126-state.json');
const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
const save = () => { if (!DRY) fs.writeFileSync(STATE, JSON.stringify(st, null, 1)); };

function report(label, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  const extra = (r.disqualifiers && r.disqualifiers.length ? ' disq=' + JSON.stringify(r.disqualifiers) : '') + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : '');
  console.log(label.padEnd(34), what + extra);
  if (!DRY && !r.built) throw new Error(label + ' : non construit');
}

// connecteur libre de `actor` dont la normale est la plus proche de `dir` (pile.js), ou connecteur nomme
async function conn(actor, direction, dir) {
  if (typeof dir === 'string') return dir;
  const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * dir.x + c.normal.y * dir.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + JSON.stringify(dir) + ' sur ' + short(actor));
  return list[0].name;
}

async function poser(fr, key, p) {
  const k = fr.id + ' ' + key;
  if (st.actors[k]) return st.actors[k];
  const yaw = p.yaw != null ? p.yaw : yawOf(p.fwd);
  const r = await call('build', p.rec, fr.W(...p.at), yaw, Object.assign({ dryRun: DRY }, p.opts || AIR));
  report(k, r);
  if (r.built) { st.actors[k] = r.actor; save(); }
  return st.actors[k];
}

async function relier(fr, [key, kind, a, da, b, db]) {
  const k = fr.id + ' ' + key;
  if (st.links[k]) return;
  const A = st.actors[fr.id + ' ' + a], B = st.actors[fr.id + ' ' + b];
  if (!A || !B) { console.log(k.padEnd(34), 'en attente (' + (!A ? a : b) + ' absent)'); return; }
  if (DRY) { console.log(k.padEnd(34), 'a poser'); return; }
  const ca = await conn(A, 'output', da), cb = await conn(B, 'input', db);
  const r = await call('belt', kind === 'lift' ? REC.lift : REC.belt, A, ca, { path: B, name: cb }, kind === 'lift' ? LIFT : {});
  report(k, r);
  if (r.built) { st.links[k] = r.actor; save(); }
}

// --- Phases -----------------------------------------------------------------------------------------------
const PHASES = {
  async plan() {
    for (const md of SEL) {
      const fr = frame(md);
      console.log(fr.id, 'centre', fr.xp, fr.Y0, 'pied', fr.zm, 'avant', JSON.stringify(fr.F), 'X', JSON.stringify(fr.X));
      for (const [key, p] of Object.entries(pieces(fr))) LOG.debug('  ', key.padEnd(12), JSON.stringify(fr.W(...p.at)), 'cap', p.yaw != null ? p.yaw : yawOf(p.fwd));
    }
    console.log('lingots :', SEL.length * 412.5, '/ min ; stators :', SEL.length * 25, '/ min');
  },

  async machines() {
    etiquettes('circuit:stators-e126', 'role:machine');
    for (const md of SEL) {
      const fr = frame(md);
      for (const [key, p] of Object.entries(pieces(fr))) if (p.machine) await poser(fr, key, p);
    }
  },

  async raccords() {
    etiquettes('circuit:stators-e126', 'role:raccord');
    for (const md of SEL) {
      const fr = frame(md);
      for (const [key, p] of Object.entries(pieces(fr))) if (!p.machine) await poser(fr, key, p);
    }
  },

  async branches() {
    etiquettes('circuit:stators-e126', 'role:convoyeur');
    for (const md of SEL) { const fr = frame(md); for (const l of liaisons(fr)) if (l[1] === 'belt') await relier(fr, l); }
  },

  async ascenseurs() {
    etiquettes('circuit:stators-e126', 'role:ascenseur');
    for (const md of SEL) { const fr = frame(md); for (const l of liaisons(fr)) if (l[1] === 'lift') await relier(fr, l); }
  },

  async courant() {
    etiquettes('circuit:stators-e126', 'role:courant');
    for (const md of SEL) {
      const fr = frame(md);
      for (const [key, at] of Object.entries(POTEAUX)) await poser(fr, key, { rec: REC.pole, at, yaw: yawOf(fr.F) - 90 });
      if (DRY) continue;
      const pole = (k) => st.actors[fr.id + ' ' + k];
      const plan = [];
      for (const [k, ms] of Object.entries(ALIM)) for (const m of ms) plan.push([pole(k), st.actors[fr.id + ' ' + m]]);
      plan.push([pole('pc1'), pole('pc2')], [pole('pc2'), pole('pa')]);
      // reseau : P1 bas -> poteau de l'etage 6 du rang (x 1 120) ; bas -> bas de la pile voisine a l'ouest ; haut -> pa du bas
      const idm = (p, m) => idOf({ r: md.r, p, m });
      const prev = md.m ? st.actors[idm(md.p, 0) + ' pa'] : md.p ? st.actors[idm(md.p - 1, 0) + ' pc1'] : await reseauRang(md.r);
      if (prev) plan.push([pole('pc1'), prev]); else console.log(fr.id, ': voisin pas encore pose, cable du reseau a faire plus tard');
      for (const [a, b] of plan) {
        if (!a || !b) continue;
        const key = short(a) + '>' + short(b);
        if (st.wires[key]) continue;
        const r = await call('wire', a, b, { dryRun: DRY });
        report('cable ' + key, r);
        if (r.built) { st.wires[key] = r.actor; save(); }
      }
    }
  },

  async recettes() {
    for (const md of SEL) {
      const fr = frame(md);
      for (const [key, p] of Object.entries(pieces(fr))) {
        if (!p.machine || !st.actors[fr.id + ' ' + key]) continue;
        const r = await call('setRecipe', st.actors[fr.id + ' ' + key], p.recette);
        console.log((fr.id + ' ' + key).padEnd(20), r.recipe, 'courant', r.power && r.power.hasPower);
      }
    }
  },

  async verifie() {
    for (const md of SEL) {
      const fr = frame(md);
      const problems = [];
      for (const [key, p] of Object.entries(pieces(fr))) {
        const a = st.actors[fr.id + ' ' + key];
        if (!a) { problems.push(key + ' : absent'); continue; }
        if (!p.machine) continue;
        const ms = await call('machine', a);
        if (ms.recipe !== p.recette) problems.push(key + ' : recette ' + ms.recipe);
        if (!ms.power || !ms.power.hasPower) problems.push(key + ' : sans courant');
        const free = (await call('connections', a)).filter((c) => !c.connected).map((c) => c.name);
        if (free.length) problems.push(key + ' : libres ' + free.join(' '));
      }
      for (const l of liaisons(fr)) if (!st.links[fr.id + ' ' + l[0]]) problems.push(l[0] + ' : liaison absente');
      console.log(fr.id + ' :', problems.length ? 'PROBLEMES\n  ' + problems.join('\n  ') : 'tout est pose et raccorde');
    }
  },

  // lignes de lingots d'un rang (--rang, defaut 1) : collecteurs, montees, cascades, ou les trois (lingots)
  async collecteurs() { await LINGOTS.collecteurs(Number(opt('rang') || 1)); },
  async montees() { await LINGOTS.montees(Number(opt('rang') || 1)); },
  async cascades() { await LINGOTS.cascades(Number(opt('rang') || 1)); },
  async lingots() {
    for (const p of ['collecteurs', 'montees', 'cascades']) { console.log('--- ' + p); await LINGOTS[p](Number(opt('rang') || 1)); }
    if (!DRY) await PHASES.verifieLingots();
  },
  async verifieLingots() {
    const r = Number(opt('rang') || 1), pre = 'r' + r + ' lingots ';
    const fer = JSON.parse(fs.readFileSync(path.join(__dirname, 'module-fer-e126-state.json'), 'utf8')).actors;
    const problems = [];
    for (let f = 0; f < 6; f++) for (let k = 0; k <= 10; k++) {
      const ref = fer['r' + r + ' e' + (f + 1) + ' raffinerie ' + k];
      const c = (await call('connections', ref)).find((x) => x.name === 'Output1');
      if (!c || !c.connected) problems.push('e' + (f + 1) + ' raffinerie ' + k + ' : sortie libre');
    }
    for (const [k, b] of Object.entries(st.links)) {
      if (!k.startsWith(pre)) continue;
      const free = (await call('connections', b)).filter((c) => !c.connected).map((c) => c.name);
      if (free.length) problems.push(k + ' : bout libre ' + free.join(' '));
    }
    for (const md of MODULES.filter((m) => m.r === r)) {
      const fr = frame(md);
      for (const s of ['A', 'B']) {
        const a = st.actors[fr.id + ' ' + s + ' ing 0'];
        if (!a) continue;
        const free = (await call('connections', a)).filter((c) => c.direction === 'input' && !c.connected);
        if (free.length) problems.push(fr.id + ' ' + s + ' ing 0 : pied non alimente');
      }
    }
    const n = Object.keys(st.actors).filter((k) => k.startsWith(pre)).length, l = Object.keys(st.links).filter((k) => k.startsWith(pre)).length;
    console.log('rang ' + r + ' : ' + n + ' pieces, ' + l + ' convoyeurs et ascenseurs ;', problems.length ? 'PROBLEMES\n  ' + problems.join('\n  ') : 'tout est raccorde');
  },

  // Mesure du debit reel (utilisateur, 18/11/2026 : « on va commencer par collecter les rotors dans une broyeuse, afin de
  // mesurer le debit reel », « les stators aussi ») : collecteur des sorties des modules du bas (+251 m, 17 m au nord de
  // l'axe) et des modules du haut (+361 m, 16 m au sud), vers l'ouest ; au bout ouest (x 1 074), celui du haut traverse
  // vers le nord et descend (3 ascenseurs) dans celui du bas ; broyeur au bout, moniteur sur le convoyeur, courant par le
  // poteau pa de P1 bas. Provisoire : a remplacer par la sortie vers la gare de chargement.
  async broyeur() {
    etiquettes('circuit:stators-e126', 'role:mesure');
    const Y1 = RANGS[1], NORD = { x: 0, y: -1 }, SUD = { x: 0, y: 1 };
    const YB = Y1 - 1700, ZB = Z0 + 6100, YH = Y1 + 1600, ZH = Z0 + HM + 6100, XQ = 107400;
    const k = (s) => 'r1 stators ' + s;
    for (let p = 4; p >= 0; p--) await poserW(k('bas ' + p), REC.merger, { x: XP[p], y: YB, z: ZB }, yawOf(OUEST));
    for (let p = 3; p >= 0; p--) await poserW(k('haut ' + p), REC.merger, { x: XP[p], y: YH, z: ZH }, yawOf(OUEST));
    const zd = [ZH, Math.round(ZH - (ZH - ZB) / 3), Math.round(ZH - 2 * (ZH - ZB) / 3)];
    await poserW(k('Q1'), REC.merger, { x: XQ, y: YH, z: ZH }, yawOf(NORD));
    await poserW(k('Q2'), REC.merger, { x: XQ, y: YB, z: zd[0] }, yawOf(NORD));
    await poserW(k('D1'), REC.merger, { x: XQ, y: YB, z: zd[1] }, yawOf(SUD));
    await poserW(k('D2'), REC.merger, { x: XQ, y: YB, z: zd[2] }, yawOf(NORD));
    await poserW(k('M'), REC.merger, { x: XQ, y: YB, z: ZB }, yawOf(OUEST));
    // broyeur, entree vers l'est (cap -90 : entree a 5 m a l'est du centre, +1 m)
    await poserW(k('broyeur'), 'Recipe_ResourceSink_C', { x: XQ - 2400, y: YB, z: ZB - 600 }, -90);
    if (DRY) return;
    const a = (s) => st.actors[k(s)];
    for (let p = 4; p >= 0; p--) {
      await relierW(k('p' + (p + 1) + '-bas > collecteur'), 'belt', st.actors['p' + (p + 1) + '-bas S out 0'], NORD, a('bas ' + p), SUD);
      await relierW(k('bas ' + p + ' > ' + (p ? p - 1 : 'M')), 'belt', a('bas ' + p), OUEST, p ? a('bas ' + (p - 1)) : a('M'), EST);
    }
    for (let p = 3; p >= 0; p--) {
      await relierW(k('p' + (p + 1) + '-haut > collecteur'), 'belt', st.actors['p' + (p + 1) + '-haut S out 0'], SUD, a('haut ' + p), NORD);
      await relierW(k('haut ' + p + ' > ' + (p ? p - 1 : 'Q1')), 'belt', a('haut ' + p), OUEST, p ? a('haut ' + (p - 1)) : a('Q1'), EST);
    }
    await relierW(k('Q1 > Q2'), 'belt', a('Q1'), NORD, a('Q2'), SUD);
    await relierW(k('Q2 > D1'), 'lift', a('Q2'), NORD, a('D1'), NORD);
    await relierW(k('D1 > D2'), 'lift', a('D1'), SUD, a('D2'), SUD);
    await relierW(k('D2 > M'), 'lift', a('D2'), NORD, a('M'), NORD);
    await relierW(k('M > broyeur'), 'belt', a('M'), OUEST, a('broyeur'), 'Input0');
    if (!a('moniteur')) {
      const cs = await call('connections', st.links[k('M > broyeur')]);
      const mid = { x: (cs[0].location.x + cs[1].location.x) / 2, y: (cs[0].location.y + cs[1].location.y) / 2, z: (cs[0].location.z + cs[1].location.z) / 2 };
      const r = await call('buildAim', 'Recipe_ConveyorMonitor_C', { x: mid.x, y: mid.y, z: mid.z + 800 }, mid, { onActor: st.links[k('M > broyeur')], ignore: ['FGCDEncroachingSoftClearance'] });
      report(k('moniteur'), r);
      if (r.built) { st.actors[k('moniteur')] = r.actor; save(); }
    }
    const pole = st.actors['p1-bas pa'], key = short(pole) + '>' + short(a('broyeur'));
    if (!st.wires[key]) { const r = await call('wire', pole, a('broyeur'), {}); report('cable ' + key, r); if (r.built) { st.wires[key] = r.actor; save(); } }
  },

  async tout() {
    for (const p of ['machines', 'raccords', 'branches', 'ascenseurs', 'courant']) { console.log('--- ' + p); await PHASES[p](); }
    if (DRY) return;
    console.log('--- recettes'); await PHASES.recettes();
    console.log('--- verifie'); await PHASES.verifie();
  },
};

// Poteau de l'etage 6 du rang a x 1 120 (module-fer-e126.js, POTEAUX_E), lu dans son etat
async function reseauRang(r) {
  const fer = JSON.parse(fs.readFileSync(path.join(__dirname, 'module-fer-e126-state.json'), 'utf8')).actors;
  const k = Object.keys(fer).find((n) => n === 'poteau r' + r + ' e6 P0');
  if (!k) { console.log('poteau de l\'etage 6 du rang ' + r + ' introuvable dans module-fer-e126-state.json'); return null; }
  LOG.debug('reseau', k, fer[k]);
  return fer[k];
}

(async () => {
  const phase = process.argv[2];
  if (!PHASES[phase]) throw new Error('phase inconnue : ' + phase + ' (' + Object.keys(PHASES).join(' | ') + ')');
  await PHASES[phase]();
})().catch((e) => { console.error('ERREUR', e.message); process.exit(1); });
